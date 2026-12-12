/**
 * Daśā explorer (U4; DESIGN §5 Daśā explorer, docs/spec/redesign/U4.md):
 * - the lanes (life, the zoomed MD and AD) pass their own §4.7 audit (`data-lanes`: no stroke through text, no
 *   overlapping text, no pin on a label), every lane that holds now has a pin, no segment is drawn under 2 px, and in
 *   every system every segment carries its key or a `+n` / `•` run mark (Yoginī's 1-year Maṅgalā and 2-year Piṅgalā);
 *   the deepest lane keeps a time scale (≥ 3 ticks, distinct tick and date labels: `mm-dd` in a lane of days);
 * - the focused period is marked in every lane (`data-lanes` selected: the accent wash, the accent key and a 2 px bar
 *   under it), the outline and the pin staying for now only; after the time bar's → the Pratyantar segment titled as
 *   the inspector's period is the one marked;
 * - the tree opens on the running path with the running MD and AD pinned, the next row flush under them; its twisties
 *   are 24 × 24; it drills to level 5; no duration reads "0y 0m 0d"; each sibling group reads to one unit pair
 *   (`2y 3m 4d`, `0d 12h`, `0h 42m`, `0m 18s`, `20s`), chosen by its longest member;
 * - the tree's box holds whole rows under its header, then either 4 … 7 px of the panel's surface or a band of 8 … 23 px
 *   the box runs into, where the next row fades out (never a blank band under the last row, never a whole row in the
 *   band), in every system at 1440 × 900, 1280 × 800, 1280 × 900 and 200 %; its scroll offset survives a section
 *   switch; its scroll bar is drawn in a gutter, so a row's focus ring is whole also while a thumb shows;
 * - the period inspector: every derivation line inside it at level 5 (1440 and 1280), wrapping only between terms, a
 *   shared date written once; no subtitle line starts with `/` or `·`; each Between-the-lords value is one line or
 *   its halves one under the other with no dot at a line's end or start; a yoginī's ancestors shortened only to her
 *   graha's key;
 * - the Seed chip, the chart header and the inspector spell the nakṣatra by the label mode (names.ts nakshatraName);
 *   with a period focused the inspector is the period inspector (DashaInspector), and with none its hint is Daśā's;
 * - the view bar's system control is a radio group, and its Sibling / Level / Now keys move the focused period (the
 *   selected row and the time bar follow; the polite live region names the period); stepping keeps the selected row
 *   whole inside the tree at 1440 × 900 and 1280 × 800;
 * - the fact line, the running MD and AD rows (start, end, duration, lord natal) agree with the engine's own record of
 *   the chart (D24: the view only formats it), through the bridge, with small formatters of this file;
 * - at 150 % and 200 % zoom nothing scrolls sideways but the tree, and the pinned rows still cover what scrolls under;
 *   the keyboard's row in the tree (Tab in, Home, End, ↑ × 10, ↓ × 10) is whole inside the content region and on top
 *   (WCAG 2.4.11);
 * - the time bar's ← → (Viṃśottarī) while Yoginī shows: the explorer follows to the period's system, and the tree's
 *   selected row, the lanes and the inspector name one period;
 * - a chart whose daśās have all run out (Kolkata 1863): on open the last periods take the focus (the funnel lanes
 *   show), nothing is announced, a note says the daśās ended; Sibling / Level move; Now says why, visibly;
 * - a calendar-year tree's lazy children through the bridge equal its eager ones (the request carries calendarZone);
 * - an unknown birth time (S4; unknown-time UT-6, NORTH-STAR UX-011): each system lists the engine's 1–3 seeds (their
 *   lord, the Moon's nakṣatras over their span, the first MD's end over it, the working moment marked) and draws no
 *   lanes and no tree until one is picked; Cara and a lagna seed say why there are none; a picked seed draws its tree
 *   (its first MD the seed's lord), names the birth it assumes, and the view bar's Seed button returns to the list;
 *   the Aṣṭottarī note says its applicability depends on the birth time and gives that birth's flag (the engine's) in
 *   the shared Varies mark, its rule whole and inside the note's line, in IAST and Devanagari, light and dark, 1440 and
 *   1280; a known time keeps the plain sentence, unmarked (QA w2r U4);
 * - under a picked seed the fact line's elapsed share and Birth balance, which move with the birth over the seed's span
 *   (the first MD's end over it, as the note gives it), are each in the shared Varies mark, titled with the birth and
 *   that range, their rules whole, in one phase, at one depth with the nakṣatra's and inside the chips' line; the
 *   sensitivity stays plain; a known time marks nothing on the line (W8, W14; QA w2r finU4-q1);
 * - the Year chip under calendar years (`Year calendar years (birth anniversaries)`, the Settings option's words, its
 *   rule in the title) and Cara's inherited year (`…, inherited`, the setting named in the title), with calendar years
 *   and with the default year (E14), whole at 1440 and 1280 in both themes;
 * - W6: each engine warning is one note under the lanes header, and exactly the rules the engine flags unverified
 *   (calendar and true solar years, the lagna seed's balance, Pakṣa + day/night, Cara's BPHS readings, Ketu in the seed,
 *   the repeated second cycle) carry the shared Unverified tag after their sentence, on its last word's line, in the
 *   caution ink; the Derivation's year line carries it exactly under a non-linear year; at 1440 and 1280, both themes;
 * - Yoginī lane keys step down to the graha's key (never a cut name), and a zoomed lane's gutter names its period
 *   by the key the lane above draws and the yoginī's name (`Me · Bhadrikā MD`); Cara's life lane marks birth;
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark, with the running period in the inspector (one shot of
 *   the empty inspector), for each system at 1440 light.
 * - W18: in Devanagari, under an unknown birth time, every marked value of the period inspector with Devanagari in it
 *   (the Moon's open sign in Lords in the natal chart first) has its dotted rule whole under the text, clear of the
 *   letters and inside its row (`devaVariesBoxes`, `ruleUnder`), at 1440 and 1280, light and dark.
 */
import { decodePng } from './strength.mjs'
import { readRule, ruleFaults, ruleSaid, varyMarks } from '../lib/varies.mjs'

const JD_UNIX = 2440587.5
const MS_DAY = 86_400_000
const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const GRAHA_KEYS = new Set(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
/** The shared Varies mark's words for the working chart's value (components/planetFacts `VARIES_TITLE`). */
const VARIES_WORDS = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
const pad2 = (n) => String(n).padStart(2, '0')
/** display §9.6.0: the instant to the nearest millisecond, the zone's (fixed, IST) offset added; `yyyy-mm-dd hh:mm`. */
const wallText = (jd, offMin) => {
  const d = new Date(Math.floor((jd - JD_UNIX) * MS_DAY + 0.5) + offMin * 60_000)
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}
/** display §9.6.1 `ymdFromYears` + compact `formatYmd` (ε = 1e-6 d). */
const ymdText = (L, Y) => {
  const Lp = L + 1e-6 / Y
  const y = Math.floor(Lp)
  const r = (Lp - y) * 12
  const m = Math.floor(r)
  const d = Math.floor((r - m) * (Y / 12))
  return y > 0 ? `${y}y ${m}m ${d}d` : m > 0 ? `${m}m ${d}d` : `${d}d`
}
/** Truncated to k decimals (formatTruncated / formatPercent). */
const trunc = (x, k) => {
  const n = Math.floor(x * 10 ** k + 1e-9)
  return `${Math.floor(n / 10 ** k)}.${String(n % 10 ** k).padStart(k, '0')}`
}

/** The engine's own record of the open chart (new-chart.mjs: Chennai 1980-03-15 06:45), through the bridge. */
async function engineDashas(page) {
  return page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const place = (await api.searchPlaces({ query: 'Chennai', limit: 5 })).value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    const c = r.value
    const t = c.dashas.vimshottari
    const now = Date.now() / 86_400_000 + 2440587.5
    const runs = (p) => !p.zeroLength && p.startJdUt <= now && now < p.endJdUt
    const span = (p) => p && { key: p.key, start: p.startJdUt, end: p.endJdUt, years: p.endYearsFromBirth - p.startYearsFromBirth, sign: c.bodies[p.key]?.sign, house: c.houses.houseOf[p.key] }
    const md = t.periods.find(runs)
    const ad = md?.children?.find(runs)
    return {
      elapsed: t.elapsedAtBirth,
      balance: t.balanceYears,
      yearDays: t.yearDays,
      first: t.periods.find((p) => !p.zeroLength)?.key,
      dpm: t.seedSensitivity?.daysPerMinute ?? null,
      seed: t.seedNakshatra,
      md: span(md),
      ad: span(ad),
      display: s.value.display.format,
    }
  })
}

const W0 = { w: 1440, h: 900 }

/**
 * In the page: every marked value (`.vy`) of the shown period inspector with Devanagari in it, and every other marked
 * value of a Lords row that holds one (`deva` false: `6°35′`, `H5`, the houses owned `8`, which share its line), inside
 * the inspector's scrolled view: its text runs (left out: the words for a screen reader and a state tag's own box, which
 * draws its own rule), its baseline (a zero-size inline block's top), the row it sits in (Lords in the natal chart's
 * `.lord-r`, its index `line`; Between the lords' `.pr-r` or `.pr-h`), its ink, the surface under it, its underline
 * offset and the first sign code of Lords in the natal chart it holds, if any.
 */
function devaVariesBoxes() {
  const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
  const body = ins?.querySelector('.ins-body') ?? ins
  if (!ins || !body) return null
  const view = body.getBoundingClientRect()
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  const deva = (m) => !!m.querySelector(':is([lang="hi"], [lang="sa-Deva"])')
  const lines = [...ins.querySelectorAll('.dx-ins .lord-r')]
  return [...ins.querySelectorAll('.dx-ins .vy')]
    .filter((m) => !m.closest('.tag') && !m.querySelector('.tag') && (deva(m) || [...(m.closest('.lord-r')?.querySelectorAll('.vy') ?? [])].some((x) => !x.closest('.tag') && deva(x))))
    .map((m) => {
      const hidden = m.querySelector(':scope > .visually-hidden')
      const rg = document.createRange()
      rg.setStart(m, 0)
      if (hidden) rg.setEndBefore(hidden)
      else rg.setEnd(m, m.childNodes.length)
      const b = rg.getBoundingClientRect()
      const z = document.createElement('i')
      Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
      m.insertBefore(z, hidden)
      const base = z.getBoundingClientRect().top
      z.remove()
      const row = m.closest('.lord-r, .pr-r, .pr-h')
      // A half of Between the lords is its own line of its row (`.nw`, a flex item one line high): the rule stays in it,
      // clear of the half wrapped under it.
      const rb = (m.closest('.nw') ?? row)?.getBoundingClientRect()
      const lord = m.closest('.lord-r')
      return {
        text: rg.toString().replace(/\s+/g, ' ').trim(),
        where: lord ? `Lords ${(lord.querySelector(':scope > b')?.textContent ?? '').trim()}` : (row?.querySelector(':scope > .t3')?.textContent ?? 'pair').trim(),
        deva: deva(m),
        line: lord ? lines.indexOf(lord) : null,
        sign: !!lord && m.parentElement?.matches('.lord-r > .num') === true && m === m.parentElement.children[0],
        l: b.left,
        r: b.right,
        base,
        bottom: rb?.bottom ?? null,
        shown: b.top >= view.top && b.bottom <= view.bottom,
        ink: rgb(getComputedStyle(m).color),
        surf: surface(m),
        offset: getComputedStyle(m).textUnderlineOffset,
        fs: parseFloat(getComputedStyle(m).fontSize),
      }
    })
}

/**
 * In the page: a state tag of a lord's row in Lords in the natal chart (`.rt > .tag[data-tag]`; open when it carries its
 * own mark, `.tag.vy`, W14), read as `devaVariesBoxes` reads a mark: its code's text and baseline, the band under it
 * ending at the frame's inside (the tag's 1 px inset frame left out), its ink and the tag's fill; `grey` when its ink is
 * the third text ink (`--text-3`); `decoration` the code's and the tag's own text-decoration lines.
 */
function stateTagBox({ key, tag: which }) {
  const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
  const row = [...(ins?.querySelectorAll('.dx-ins .lord-r') ?? [])].find((r) => (r.querySelector(':scope > b')?.textContent ?? '').trim() === key)
  const tag = row?.querySelector(`:scope > .rt > .tag[data-tag="${which}"]`)
  const code = tag?.querySelector(':scope > [aria-hidden="true"]')
  if (!tag || !code) return null
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const rg = document.createRange()
  rg.selectNodeContents(code)
  const b = rg.getBoundingClientRect()
  const z = document.createElement('i')
  Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
  code.appendChild(z)
  const base = z.getBoundingClientRect().top
  z.remove()
  const probe = document.createElement('span')
  probe.style.color = 'var(--text-3)'
  tag.appendChild(probe)
  const text3 = rgb(getComputedStyle(probe).color)
  probe.remove()
  const ink = rgb(getComputedStyle(code).color)
  const decoration = [getComputedStyle(tag).textDecorationLine, getComputedStyle(code).textDecorationLine]
  return { code: (code.textContent ?? '').trim(), open: tag.classList.contains('vy'), l: b.left, r: b.right, base, bottom: tag.getBoundingClientRect().bottom - 1, ink, surf: rgb(getComputedStyle(tag).backgroundColor), grey: ink.join() === text3.join(), text3, decoration }
}

/**
 * A marked value's dotted rule as drawn (W18; strength.mjs `variesRule`'s reading, on a band that ends at the row's own
 * bottom): the band from the baseline to the bottom of the value's row is captured in device pixels; a pixel is ink past
 * halfway from the surface toward the mark's ink (past a fifth for "any ink"). The rule is the lowest pixel row a quarter
 * or more ink across the text, so a rule drawn below the row is not found; the clear rows are the rows over it with no
 * ink at all (between the letters' lowest ink and the rule); the dots are read along its densest row. Null when no rule
 * lies in the band.
 */
async function ruleUnder(page, b) {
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
  const w = Math.round((b.r - b.l) * 100) / 100
  const cssRuns = runs.map(([s, e]) => [css(s), css(e)]).filter(([s, e]) => e > 0 && s < w)
  const gaps = cssRuns.slice(1).map(([s], i) => Math.round((s - cssRuns[i][1]) * 100) / 100)
  return {
    clearPx: Math.round((clear / k) * 100) / 100,
    runs: cssRuns,
    maxGap: gaps.length ? Math.max(...gaps) : null,
    w,
    depth: Math.round((top / k + clip.y - b.base) * 100) / 100,
    // the rule's lowest device row, in CSS px above the row's bottom (≥ 0: inside the row)
    room: Math.round((b.bottom - ((low + 1) / k + clip.y)) * 100) / 100,
  }
}

/**
 * W18: every marked Devanagari value in the period inspector's view has its dotted rule whole (three dots or more, no
 * gap over 2 px: skip-ink's cut around a matra is 4 px or more; the first dot within 1.5 px of the text's left edge,
 * the last within 2.5 px of its right), at least one clear pixel row between the letters' lowest ink and the rule, and
 * the rule inside its row (the band read ends at the row's bottom); so has every other marked value of a Lords row that
 * holds one, and all the rules of one Lords row lie at one depth on the page, on one device pixel row (QA w2r U4-q1, 84:
 * the rule under `8` of `owns 8` stood 3 px over the rules under `मे 6°35′ · H5`; U4-f2b: 0.5 px, one device row, over
 * them at a per-mark 0.42em; a 2x read quantizes to 0.5 CSS px, so anything over 0 is two depths). `needSign`: the Moon's open sign in Lords
 * in the natal chart must be among them. Returns the offences and what was read.
 */
async function checkDevaRules(page, needSign) {
  const boxes = ((await page.evaluate(devaVariesBoxes)) ?? []).filter((b) => b.shown)
  const off = []
  const seen = []
  /** Per Lords row, the page y of each rule's top (CSS px). */
  const lineRules = new Map()
  for (const b of boxes) {
    const who = `${b.where} “${b.text}”`
    if (!b.surf || b.bottom === null) {
      off.push(`${who}: no surface or row under it`)
      continue
    }
    const r = await ruleUnder(page, b)
    if (!r) {
      off.push(`${who}: no dotted rule inside its row (its box ends ${Math.round((b.bottom - b.base) * 100) / 100} px under the baseline; offset ${b.offset} and a 1 px stroke)`)
      continue
    }
    const first = r.runs.find(([, e]) => e > 0)
    const last = r.runs.filter(([s]) => s < r.w).at(-1)
    const bad = []
    if (r.clearPx < 0.5) bad.push('touches the letters')
    if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
    if (r.maxGap !== null && r.maxGap > 2) bad.push(`a ${r.maxGap} px gap`)
    if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
    if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
    if (r.room < 0) bad.push(`${-r.room} px below its row`)
    seen.push(`${who} ${r.depth} px under the baseline (offset ${b.offset}), ${r.clearPx} px clear, ${r.room} px above the row's bottom, ${r.runs.length} dots, widest gap ${r.maxGap} px over ${r.w} px`)
    if (bad.length) off.push(`${who}: ${bad.join(', ')} [${r.runs.map(([s, e]) => `${s}–${e}`).join(' ')}]`)
    if (b.line !== null) lineRules.set(b.line, [...(lineRules.get(b.line) ?? []), { who, y: Math.round((b.base + r.depth) * 100) / 100 }])
  }
  for (const rules of lineRules.values()) {
    const ys = rules.map((x) => x.y)
    const spread = Math.round((Math.max(...ys) - Math.min(...ys)) * 100) / 100
    const where = rules.map((x) => `${x.who} at ${x.y}`).join(', ')
    if (rules.length > 1 && spread > 0) off.push(`one Lords row draws its rules at depths ${spread} px apart (${where})`)
    else seen.push(`one depth across ${rules.length} rules (${spread} px: ${where})`)
  }
  if (needSign && !boxes.some((b) => b.sign)) off.push('the Moon’s open sign is not among the marked Devanagari values in view')
  return { ok: boxes.length > 0 && off.length === 0, text: off.join('; ') || seen.join('; ') }
}

/**
 * In the page: every open Lord natal sign of the Daśā tree in its scrolled view (`td.natal > .vy`, W16), read as
 * `devaVariesBoxes` reads a mark, its band ending at its row's bottom.
 */
function treeVariesBoxes() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const box = panel?.querySelector('.tree-scroll')?.getBoundingClientRect()
  if (!panel || !box) return null
  // The band under the last whole row, where the next row fades out (`.tree-end`): not a place a row is shown in.
  const end = panel.querySelector('.tree-end')?.getBoundingClientRect()
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  return [...panel.querySelectorAll('[role="treegrid"] td.natal > .vy')].map((m) => {
    const hidden = m.querySelector(':scope > .visually-hidden')
    const rg = document.createRange()
    rg.setStart(m, 0)
    if (hidden) rg.setEndBefore(hidden)
    else rg.setEnd(m, m.childNodes.length)
    const b = rg.getBoundingClientRect()
    const z = document.createElement('i')
    Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
    m.insertBefore(z, hidden)
    const base = z.getBoundingClientRect().top
    z.remove()
    const tr = m.closest('tr')
    return {
      text: rg.toString().trim(),
      where: `tree ${(tr?.querySelector('td b')?.textContent ?? '').trim()} ${(tr?.children[1]?.textContent ?? '').trim()}`,
      l: b.left,
      r: b.right,
      base,
      // the row's own box less its 1 px bottom border
      bottom: (tr?.getBoundingClientRect().bottom ?? 0) - 1,
      // whole above the fade band and not under a pinned row (the mark itself is what the page shows at its centre)
      shown:
        (tr?.getBoundingClientRect().bottom ?? Infinity) <= (end ? end.top : box.bottom) + 0.5 &&
        b.top >= box.top &&
        m.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)),
      ink: rgb(getComputedStyle(m).color),
      surf: surface(m),
      offset: getComputedStyle(m).textUnderlineOffset,
    }
  })
}

/**
 * W16 / W18 in the tree: every open Lord natal sign in view has its dotted rule whole (as `checkDevaRules`), clear of the
 * letters and inside its row. Returns the offences and what was read; `n` the marks checked.
 */
async function checkTreeRules(page) {
  const boxes = ((await page.evaluate(treeVariesBoxes)) ?? []).filter((b) => b.shown)
  const off = []
  const seen = []
  for (const b of boxes) {
    const who = `${b.where} “${b.text}”`
    // The surface as painted beside the mark (a selected or running row lays its tint over the panel's fill as a
    // background image, which no computed colour names): in the column gap left of the cell, at the rule's height.
    const probe = decodePng(await page.screenshot({ clip: { x: Math.floor(b.l) - 7, y: Math.floor(b.base) + 3, width: 2, height: 2 } }))
    b.surf = probe.px(0, 0)
    const r = await ruleUnder(page, b)
    if (!r) {
      off.push(`${who}: no dotted rule inside its row (offset ${b.offset})`)
      continue
    }
    const first = r.runs.find(([, e]) => e > 0)
    const last = r.runs.filter(([x]) => x < r.w).at(-1)
    const bad = []
    if (r.clearPx < 0.5) bad.push('touches the letters')
    if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
    if (r.maxGap !== null && r.maxGap > 2) bad.push(`a ${r.maxGap} px gap`)
    if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
    if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
    if (r.room < 0) bad.push(`${-r.room} px below its row`)
    seen.push(`${who} ${r.depth} px under the baseline (offset ${b.offset}), ${r.clearPx} px clear, ${r.room} px above the row's border, ${r.runs.length} dots`)
    if (bad.length) off.push(`${who}: ${bad.join(', ')}`)
  }
  return { ok: boxes.length > 0 && off.length === 0, n: boxes.length, text: off.join('; ') || seen.join('; ') || 'no open sign in view' }
}

/**
 * In the page: the Aṣṭottarī applicability note under the lanes header (Dashas.tsx `useNotes`, model/dasha
 * `ashtottariApplicabilityNote`): its drawn words (a screen reader's left out), the birth the seed note says the periods
 * assume, and the note's Varies marks (their drawn words, title, spoken words, decoration and ink beside the note's).
 */
function ashNoteFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const lis = [...(panel?.querySelectorAll('.dx-notes li') ?? [])]
  const drawn = (e) => {
    const c = e.cloneNode(true)
    c.querySelectorAll('.visually-hidden, .sr-text').forEach((x) => x.remove())
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const li = lis.find((l) => /Aṣṭottarī/.test(l.textContent ?? '') && / under the rule “/.test(l.textContent ?? ''))
  const seed = lis.map((l) => /These periods are for a birth at (.+?), the (?:working moment|middle of that span)/.exec(drawn(l))?.[1]).find(Boolean) ?? null
  if (!li) return { text: null, seed, marks: [] }
  return {
    text: drawn(li),
    seed,
    marks: [...li.querySelectorAll('.vy')].map((m) => {
      const cs = getComputedStyle(m)
      return {
        text: drawn(m),
        title: m.getAttribute('title'),
        sr: (m.querySelector(':scope > .sr-text')?.textContent ?? '').trim(),
        deco: `${cs.textDecorationLine} ${cs.textDecorationStyle}`,
        grey: cs.color !== getComputedStyle(li).color,
      }
    }),
  }
}

/**
 * QA w2r U4 (major; W8, W10, W14, W16): while the birth time is unknown the Aṣṭottarī note says its applicability
 * depends on the birth time and gives the engine's flag for the birth the periods assume, in the shared Varies mark:
 * that one value marked (greyed over the dotted rule, `, varies with birth time` spoken), its title naming that birth
 * as the seed note does; the rule names Rāhu in the label mode (`ra`). The rule is read from device pixels
 * (lib/varies.mjs): whole under the words and inside the note's line. Returns [ok, what] pairs.
 */
async function ashNoteChecks(page, where, applicable, ra) {
  const a = await page.evaluate(ashNoteFacts)
  const value = applicable ? 'applies' : 'does not apply'
  const want = a.seed && `Whether Aṣṭottarī applies under the rule “${ra} from the Lagna lord” depends on the birth time; for a birth at ${a.seed} it ${value}.${applicable ? '' : ' The periods are shown regardless.'}`
  const title = `The birth time is unknown: this is the value for a birth at ${a.seed}, the birth these periods assume, and it changes with the birth time.`
  const m = a.marks[0]
  const out = [
    [
      !!want && a.text === want && a.marks.length === 1 && m.text === value && m.title === title && m.sr === ', varies with birth time' && m.deco === 'underline dotted' && m.grey,
      `${where}: the Aṣṭottarī note says the applicability depends on the birth time and gives the engine's flag for the birth the periods assume (${a.seed}) in the shared Varies mark (“${a.text}”; ${a.marks.map((x) => `“${x.text}” ${x.deco}${x.grey ? ' grey' : ''}, “${x.title}”, “${x.sr}”`).join(' | ') || 'no mark'})`,
    ],
  ]
  const boxes = await page.evaluate(varyMarks, { marks: '.dx-notes li .vy', line: 'li' })
  const reads = []
  const faults = []
  for (const b of boxes) {
    const r = await readRule(page, b)
    reads.push(ruleSaid(b, r))
    faults.push(...ruleFaults(b, r, { inLine: true }).map((f) => `“${b.text}”: ${f}`))
  }
  out.push([boxes.length === 1 && faults.length === 0, `${where}: the note's dotted rule is whole under “${value}” and inside its line (${faults.join('; ') || reads.join('; ') || 'no mark on screen'})`])
  return out
}

/**
 * In the page: the Daśā view's Seed chip (the header's fact line, `li[data-k="seed"]`): its drawn words, its title,
 * whether the line dropped it (`.gone`), and the shared Varies mark over its nakṣatra (W16), if any: its drawn words,
 * title, spoken words, decoration, whether its ink is not the chip's and whether it sits in the chip's bold value. Also
 * the marks over the chip's elapsed share and the Birth balance chip's duration (`share`, `balance`: W8, W14), every
 * other mark on the line (`others`), and the note naming a picked seed (`seedNote`).
 */
function seedChipFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const li = panel?.querySelector('.dx-head .factline li[data-k="seed"]')
  if (!li) return null
  const drawn = (e) => {
    const c = e.cloneNode(true)
    c.querySelectorAll('.visually-hidden, .sr-text').forEach((x) => x.remove())
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const b = li.querySelector(':scope > b')
  const said = (m) => {
    if (!m) return null
    const cs = getComputedStyle(m)
    return {
      text: drawn(m),
      title: m.getAttribute('title'),
      sr: (m.querySelector(':scope > .sr-text')?.textContent ?? '').trim(),
      deco: `${cs.textDecorationLine} ${cs.textDecorationStyle}`,
      grey: !!b && cs.color !== getComputedStyle(b).color,
      inValue: m.parentElement === b,
    }
  }
  const nak = li.querySelector(':scope > b .vy')
  const share = li.querySelector(':scope > .vy')
  const bal = li.parentElement.querySelector(':scope > .f[data-k="balance"]')
  const balance = bal?.querySelector(':scope > .vy') ?? null
  const others = [...li.parentElement.querySelectorAll('.vy')].filter((m) => m !== nak && m !== share && m !== balance).map((m) => `${m.closest('.f')?.dataset.k}: “${drawn(m)}”`)
  // Each shown chip's baseline (a 0×0 inline-block's top sits on it) and the rule left of it (its `::before`: the chip's
  // height less the rule's top and bottom insets; a marked chip's box reaches 3 px lower, its rule does not).
  const chips = [...li.parentElement.querySelectorAll(':scope > .f:not(.gone)')].map((f) => {
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    f.append(probe)
    const base = probe.getBoundingClientRect().top
    probe.remove()
    const r = f.getBoundingClientRect()
    const rule = getComputedStyle(f, '::before')
    return { k: f.dataset.k, base: Math.round(base * 100) / 100, top: Math.round((r.top + parseFloat(rule.top)) * 100) / 100, h: Math.round((r.height - parseFloat(rule.top) - parseFloat(rule.bottom)) * 100) / 100 }
  })
  return {
    text: drawn(li),
    title: li.getAttribute('title') ?? '',
    gone: li.classList.contains('gone'),
    balanceText: bal ? drawn(bal) : null,
    chips,
    mark: said(nak),
    share: said(share),
    balance: said(balance),
    others,
    seedNote: [...(panel.querySelectorAll('.dx-notes li') ?? [])].map((l) => l.textContent.replace(/\s+/g, ' ').trim()).find((t) => t.startsWith('The birth time is unknown. Seed picked: ')) ?? null,
  }
}

/**
 * The title of the elapsed share and the Birth balance in the Varies mark under a picked seed (components/Dasha
 * `seedRangeTitle`), from the seed note beside them: the seed, the birth its periods assume and where it lies in the
 * span, and the first mahādaśā's end over the span, in the note's words. Null when the note is not a seed's.
 */
function rangeTitleOf(note) {
  const m = /^The birth time is unknown\. Seed picked: (.+?), the Moon in .+\. These periods are for a birth at (.+?), (the working moment|the middle of that span); over that span the first mahādaśā ends (between .+ and .+|on .+)\.$/.exec(note ?? '')
  if (!m) return null
  const where = m[3] === 'the working moment' ? `the working moment, in the span of seed ${m[1]}` : `the middle of the span of seed ${m[1]}`
  return `The birth time is unknown: this is the value for a birth at ${m[2]}, ${where}, and it changes with the birth time; over that span the first mahādaśā ends ${m[4]}.`
}

/**
 * W16 (QA w2r reqU4-q1): under a picked seed whose span holds more than one nakṣatra (the Aṣṭottarī group: Revatī,
 * Aśvinī and Bharaṇī all day on New Delhi 2025-10-08) the Seed chip's nakṣatra is the birth's the periods assume, in the
 * shared Varies mark: grey over the dotted rule, `title` its words, `, varies with birth time` spoken; its rule whole
 * under the name, clear of the matras and inside the chip's line (lib/varies.mjs, device pixels). `open` false: a seed
 * of one nakṣatra, plain.
 * W8, W14 (QA w2r finU4-q1, major: under seed Budha the chips read `96.54% elapsed` and `Birth balance Me 7m 1d` as
 * certain beside the marked nakṣatra, while the note under them gives the first mahādaśā's end as a range): `seeded`
 * true, a picked seed whose first MD's end moves over its span (the note's `ends between … and …`), so the elapsed
 * share and the balance's duration are each in the shared Varies mark, titled with the birth and that range as the note
 * words them (`rangeTitleOf`), spoken `, varies with birth time`, their rules whole, in one phase and inside their chips'
 * line, and the chip's title speaks of `the birth these periods assume`; the sensitivity stays plain (the engine gives
 * no range of it). `seeded` false, a known time: no mark anywhere on the line, and the share is `at birth`. Returns
 * [ok, what] pairs.
 */
async function seedChipChecks(page, where, open, title, seeded) {
  const c = await page.evaluate(seedChipFacts)
  // The chips share one baseline and their rules one top and length, whatever script a chip's name is in (a Devanagari
  // name's 1.5 line had drawn the Latin chips 2.3 px higher: dashas.css `.factline:has(...) > .f::after`).
  const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0)
  const out = [
    [
      !!c && c.chips.length >= 3 && spread(c.chips.map((x) => x.base)) <= 0.5 && spread(c.chips.map((x) => x.top)) <= 0.5 && spread(c.chips.map((x) => x.h)) <= 0.5,
      `${where}: the fact line's chips share one baseline, and the rules between them one top and length (${c?.chips.map((x) => `${x.k} base ${x.base}, rule ${x.top} +${x.h}`).join(' | ')})`,
    ],
  ]
  if (!open) out.push([!!c && !c.gone && c.mark === null, `${where}: the Seed chip's nakṣatra, which the seed fixes, is plain (“${c?.text}”${c?.mark ? `; marked “${c.mark.text}”` : ''})`])
  else {
    const m = c?.mark
    out.push([
      !!c && !c.gone && !!m && m.inValue && m.title === title && m.sr === ', varies with birth time' && m.deco === 'underline dotted' && m.grey && c.text.startsWith(`Seed ${m.text} `),
      `${where}: the Seed chip's nakṣatra, which the birth time decides under this seed, is in the shared Varies mark (“${c?.text}”; ${m ? `“${m.text}” ${m.deco}${m.grey ? ' grey' : ''}, “${m.title}”, “${m.sr}”` : 'no mark'})`,
    ])
  }
  const said = (m) => (m ? `“${m.text}” ${m.deco}, “${m.title}”, “${m.sr}”` : 'plain')
  if (!seeded) {
    out.push([
      !!c && c.share === null && c.balance === null && c.others.length === 0 && / had passed at birth( \(|$)/.test(c.title),
      `${where}: a known birth time marks nothing on the fact line, and the share is the one at birth (share ${said(c?.share)}; balance ${said(c?.balance)}${c?.others.length ? `; ${c.others.join(', ')}` : ''}; title “${c?.title}”)`,
    ])
  } else {
    const range = rangeTitleOf(c?.seedNote)
    const ok = (m, re) => !!m && re.test(m.text) && m.title === range && m.sr === ', varies with birth time' && m.deco === 'underline dotted' && !m.inValue
    out.push([
      !!c && !!range && ok(c.share, /^\d+\.\d\d%$/) && ok(c.balance, /^(\d+y )?(\d+m )?\d+d$/) && c.others.length === 0 && / had passed at the birth these periods assume( \(|$)/.test(c.title),
      `${where}: the elapsed share and the Birth balance, which move with the birth over the seed's span, are each in the shared Varies mark, titled with the birth and the first MD's range as the note gives them; the sensitivity stays plain (share ${said(c?.share)}; balance ${said(c?.balance)}; expected “${range}”${c?.others.length ? `; also marked: ${c.others.join(', ')}` : ''}; chip title “${c?.title}”)`,
    ])
  }
  const marks = [...(open ? ['li[data-k="seed"] > b .vy'] : []), ...(seeded ? ['li[data-k="seed"] > .vy', 'li[data-k="balance"] > .vy'] : [])]
  if (!marks.length) return out
  const boxes = await page.evaluate(varyMarks, { marks: marks.map((m) => `.tab-panel .dx-head .factline > ${m}`).join(', '), line: 'li' })
  const reads = []
  const faults = []
  for (const b of boxes) {
    const r = await readRule(page, b)
    reads.push(ruleSaid(b, r))
    faults.push(...ruleFaults(b, r, { inLine: true, continuous: true }).map((f) => `“${b.text}”: ${f}`))
  }
  out.push([boxes.length === marks.length && faults.length === 0, `${where}: each marked value's dotted rule (${marks.length}) is whole under its text, in one phase, and inside its chip's line (${faults.join('; ') || reads.join('; ') || 'no mark on screen'})`])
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

/** In the page: the lanes' audit, the segments under 2 px, and the tree's pins and scroll. */
function explorerFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const svg = panel?.querySelector('.view-dashas svg.tl[data-lanes]')
  const audit = svg ? JSON.parse(svg.getAttribute('data-lanes')) : null
  const thin = svg ? [...svg.querySelectorAll('rect.seg-a, rect.seg-b')].filter((r) => !r.classList.contains('pin-ko') && r.getBBox().width < 2).length : -1
  const box = panel?.querySelector('.tree-scroll')
  const pin1 = panel?.querySelector('tr.pin1')
  const pin2 = panel?.querySelector('tr.pin2')
  const rows = panel ? [...panel.querySelectorAll('[role="treegrid"] tbody tr')] : []
  const twisties = panel ? [...panel.querySelectorAll('button.twisty')].map((b) => b.getBoundingClientRect()).map((r) => [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]) : []
  // The pinned rows stuck under the header (28 / 52 from the tree's top), and the first row below them flush.
  let flush = null
  let stuck = null
  if (box && pin1 && pin2) {
    const top = box.getBoundingClientRect().top
    stuck = [Math.round(pin1.getBoundingClientRect().top - top), Math.round(pin2.getBoundingClientRect().top - top)]
    const pinsBottom = pin2.getBoundingClientRect().bottom
    const after = rows[rows.indexOf(pin2) + 1]
    flush = after ? Math.round((after.getBoundingClientRect().top - pinsBottom) * 10) / 10 : null
  }
  // The first list row under whatever covers the top (the header, and each pinned row that is stuck at its place):
  // its top against the cover's bottom. 0 = whole; negative = half hidden under the pins.
  let underPins = null
  if (box) {
    const top = box.getBoundingClientRect().top
    const covers = [[panel.querySelector('[role="treegrid"] thead'), 0], [pin1, 28], [pin2, 52]]
    const cover = Math.max(...covers.filter(([el, at]) => el && el.getBoundingClientRect().top - top <= at + 0.5).map(([el]) => el.getBoundingClientRect().bottom))
    const first = rows.find((r) => !r.classList.contains('pin') && r.getBoundingClientRect().bottom > cover + 0.5)
    underPins = first ? Math.round((first.getBoundingClientRect().top - cover) * 10) / 10 : null
  }
  const text = panel?.querySelector('[role="treegrid"]')?.textContent ?? ''
  const cells = (tr) => (tr ? [...tr.querySelectorAll('td')].map((td) => td.textContent.replace(/\s+/g, ' ').trim()) : null)
  const sel = panel?.querySelector('tr[aria-selected="true"]')
  // The selected row whole inside the tree's viewport (below whatever is stuck at the top, above the bottom edge).
  let inView = null
  if (box && sel) {
    const r = sel.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const top = b.top
    const covers = sel.classList.contains('pin') ? [[panel.querySelector('[role="treegrid"] thead'), 0]] : [[panel.querySelector('[role="treegrid"] thead'), 0], [pin1, 28], [pin2, 52]]
    const cover = Math.max(...covers.filter(([el, at]) => el && el.getBoundingClientRect().top - top <= at + 0.5).map(([el]) => el.getBoundingClientRect().bottom))
    inView = { top: Math.round((r.top - cover) * 10) / 10, bottom: Math.round((b.top + box.clientHeight - r.bottom) * 10) / 10 }
  }
  return {
    audit,
    thin,
    pins: [pin1?.getAttribute('aria-level') ?? null, pin2?.getAttribute('aria-level') ?? null],
    flush,
    rows: rows.length,
    twisties,
    zeroDur: /\b0y 0m 0d\b/.test(text),
    stuck,
    underPins,
    scrolled: box ? Math.round(box.scrollTop) : null,
    factline: panel ? [...panel.querySelectorAll('.factline > .f:not(.gone)')].map((f) => f.textContent.replace(/\s+/g, ' ').trim()).join(' | ') : '',
    gone: panel ? [...panel.querySelectorAll('.factline > .f.gone')].map((f) => f.dataset.k) : [],
    // Each chip on one line: the chips' heights (a chip that breaks inside itself is taller than the others).
    chipH: panel ? [...panel.querySelectorAll('.factline > .f:not(.gone)')].map((f) => Math.round(f.getBoundingClientRect().height * 10) / 10) : [],
    // Space between the title and the fact line (≥ 16 px gap), and the lanes panel's own overflow.
    factFits: (() => {
      const h2 = panel?.querySelector('.dx-head h2')
      const fl = panel?.querySelector('.factline')
      const lanes = panel?.querySelector('.panel.lanes')
      if (!h2 || !fl || !lanes) return null
      const over = lanes.scrollWidth - lanes.clientWidth
      return over > 0 ? -over : Math.round(fl.getBoundingClientRect().left - h2.getBoundingClientRect().right)
    })(),
    selected: panel?.querySelector('tr[aria-selected="true"] td')?.textContent?.trim() ?? null,
    selCells: cells(sel),
    inView,
    pinCells: [cells(pin1), cells(pin2)],
    live: document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '',
    // Lane keys (with the label's title; not the run marks `+n` / `•`, which name their members in the title) and the
    // life axis' birth mark.
    keys: svg ? [...svg.querySelectorAll('g')].filter((g) => g.querySelector(':scope > text.seg-t:not(.mark)')).map((g) => [g.querySelector(':scope > text.seg-t:not(.mark)').textContent, g.querySelector(':scope > title')?.textContent ?? '']) : [],
    birthMark: svg ? ([...svg.querySelectorAll('text.tick-t')].map((t) => t.textContent).find((t) => /^birth /.test(t)) ?? null) : null,
    lanesOver: (() => {
      const lanes = panel?.querySelector('.panel.lanes')
      return lanes ? lanes.scrollWidth - lanes.clientWidth : null
    })(),
    wsOverX: (() => {
      const ws = panel?.querySelector('.view-dashas.dx-root')?.closest('.workspace')
      return ws ? ws.scrollWidth - ws.clientWidth : null
    })(),
    headWrap: !!panel?.querySelector('.dx-head.wrap'),
    // The point at the tree's right edge, halfway down the pinned MD row: the pinned row (not a row scrolled under it).
    pinCover: (() => {
      if (!box || !pin1) return null
      const b = box.getBoundingClientRect()
      const r = pin1.getBoundingClientRect()
      const x = b.left + box.clientWidth - 4
      const el = document.elementFromPoint(x, r.top + r.height / 2)
      return el?.closest('tr') === pin1 ? 'pin1' : (el?.closest('tr')?.className ?? el?.tagName ?? 'nothing')
    })(),
    selectedNow: !!panel?.querySelector('tr[aria-selected="true"] .nowtag'),
    // The view fits the content region (the tree takes what the lanes leave and scrolls itself): how far the region
    // would scroll, and the tree's own height.
    wsOver: (() => {
      const ws = panel?.querySelector('.view-dashas.dx-root')?.closest('.workspace')
      return ws ? ws.scrollHeight - ws.clientHeight : null
    })(),
    treeH: box ? Math.round(box.getBoundingClientRect().height) : null,
    // The deepest lane's time scale: its axis tick labels (the lowest row of ticks) and the dates on line 2 of its labels.
    deep: (() => {
      if (!svg) return null
      const ticks = [...svg.querySelectorAll('text.tick-t')].map((t) => [Number(t.getAttribute('y')), t.textContent])
      const yt = Math.max(...ticks.map(([y]) => y))
      const dates = [...svg.querySelectorAll('text.seg-d')].map((t) => [Number(t.getAttribute('y')), t.textContent])
      const yd = Math.max(...dates.map(([y]) => y))
      const lanes = [...svg.querySelectorAll('text.lane-l')].map((t) => t.textContent)
      // Only the lanes below the life lane have dates; a drawing of the life lane alone has none.
      return { ticks: ticks.filter(([y]) => y === yt).map(([, t]) => t), dates: lanes.length > 1 ? dates.filter(([y]) => y === yd).map(([, t]) => t) : [] }
    })(),
    gutters: svg ? [...svg.querySelectorAll('text.lane-l')].map((t) => t.textContent) : [],
    selLevel: sel ? Number(sel.getAttribute('aria-level')) : null,
    selKey: sel?.querySelector('td b')?.textContent?.trim() ?? null,
    // The inspector's path: the period inspector's keys (`data-k`), else the text.
    insPath: (() => {
      const t = document.querySelector('.inspector .ins-title')
      const ks = t ? [...t.querySelectorAll('[data-k]')].map((k) => k.dataset.k) : []
      return ks.length ? ks : t ? t.textContent.split('›').map((k) => k.trim().split(/[\s(]/)[0]) : null
    })(),
    notes: panel ? [...panel.querySelectorAll('.dx-notes li')].map((l) => l.textContent.replace(/\s+/g, ' ').trim()) : [],
    toasts: [...document.querySelectorAll('.toasts .toast')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
    system: document.querySelector('[role="radiogroup"][aria-label="Daśā system"] input:checked')?.closest('label')?.textContent?.trim() ?? null,
    // The tree's viewport holds whole rows under its header (28 + n × 24 px) and above its band (`.tree-end`, where
    // the next row fades out): how much of a row the band's top (or the box's bottom) cuts.
    rowsPart: box ? Math.round((((box.clientHeight - 28 - (box.querySelector('.tree-end')?.getBoundingClientRect().height ?? 0)) % 24) + 24) % 24 * 10) / 10 : null,
    // The Status column as read (a countdown for a period to come).
    statuses: rows.map((tr) => tr.children[7]?.textContent.replace(/\s+/g, ' ').trim() ?? ''),
    // Age at start: how far its text runs past its track at worst, and the least room left before the Status text.
    age: (() => {
      let over = -Infinity
      let gap = Infinity
      let at = ''
      for (const tr of rows) {
        const td = tr.children[6]
        const st = tr.children[7]
        if (!td || !st) continue
        const a = document.createRange()
        a.selectNodeContents(td)
        const b = document.createRange()
        b.selectNodeContents(st)
        const ar = a.getBoundingClientRect()
        const o = ar.right - td.getBoundingClientRect().right
        const g = b.getBoundingClientRect().left - ar.right
        if (o > over) [over, at] = [o, td.textContent]
        if (st.textContent.trim()) gap = Math.min(gap, g)
      }
      return rows.length ? { over: Math.round(over * 10) / 10, gap: Math.round(gap * 10) / 10, at } : null
    })(),
    // The sensitivity number's tracking (none: Inter's contextual alternates raise its sign to the figures' middle).
    sensLs: (() => {
      const b = panel?.querySelector('.factline .f[data-k="sens"] b.num')
      return b ? getComputedStyle(b).letterSpacing : null
    })(),
    seedName: panel?.querySelector('.factline .f[data-k="seed"] b')?.textContent?.trim() ?? null,
    headerNak: [...document.querySelectorAll('.chart-header')].find((h) => h.getClientRects().length > 0)?.textContent.match(/Moon\s+(\S+)\s+\d/)?.[1] ?? null,
    // Absolutely placed texts of the explorer and its inspector section (visually hidden words) that have no placed
    // ancestor: placed against the window, outside every scroller, they make the whole document scroll.
    escapes: [...document.querySelectorAll('.view-dashas *')]
      .filter((el) => getComputedStyle(el).position === 'absolute')
      .filter((el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position !== 'static') return false
        return true
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className} “${el.textContent.slice(0, 24)}”`),
    docOver: document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight,
    // The tree panel's bottom: flush with the content region's bottom (its gutter below it constant, as the
    // reference's), the panel's surface under the tree's box, the box's band (`.tree-end`: its height, its fade, the
    // row whose top is at the band's top), the tree's scroll, and the gap down to the time bar.
    bottom: (() => {
      const tree = panel?.querySelector('.view-dashas .panel.tree')
      const ws = tree?.closest('.workspace')
      const bar = document.querySelector('.timebar')
      if (!tree || !ws || !box) return null
      const t = tree.getBoundingClientRect()
      const cs = getComputedStyle(ws)
      const content = ws.getBoundingClientRect().top + ws.clientTop + ws.clientHeight - parseFloat(cs.paddingBottom)
      const inner = t.bottom - parseFloat(getComputedStyle(tree).borderBottomWidth)
      const r10 = (x) => Math.round(x * 10) / 10
      const end = box.querySelector('.tree-end')
      const band = end ? r10(end.getBoundingClientRect().height) : 0
      const bandTop = box.getBoundingClientRect().top + box.clientTop + box.clientHeight - band
      const next = rows.find((r) => Math.abs(r.getBoundingClientRect().top - bandTop) <= 1)
      const part = Math.round((((box.clientHeight - 28 - band) % 24) + 24) % 24 * 10) / 10
      return {
        flush: r10(content - t.bottom),
        under: r10(inner - box.getBoundingClientRect().bottom),
        toBar: bar ? r10(bar.getBoundingClientRect().top - t.bottom) : null,
        band,
        part,
        fade: end ? /gradient/.test(getComputedStyle(end).backgroundImage) : false,
        next: next ? (next.querySelector('td b')?.textContent?.trim() ?? '?') : null,
        top: Math.round(box.scrollTop),
        max: box.scrollHeight - box.clientHeight,
      }
    })(),
    // Each lane's keyed labels (not the run marks), lane by lane, top to bottom.
    laneKeys: (() => {
      if (!svg) return []
      const lanes = [...svg.querySelectorAll('rect.lane-o')].map((r) => [Number(r.getAttribute('y')), Number(r.getAttribute('y')) + Number(r.getAttribute('height'))])
      const keys = [...svg.querySelectorAll('g > text.seg-t:not(.mark):first-of-type')]
      return lanes.map(([a, b]) => keys.filter((t) => Number(t.getAttribute('y')) >= a && Number(t.getAttribute('y')) <= b).map((t) => t.textContent))
    })(),
    // The labels drawn with the selection's key colour (`text.seg-t.sel`), lane by lane: [text, the label's title].
    selLabels: (() => {
      if (!svg) return []
      const lanes = [...svg.querySelectorAll('rect.lane-o')].map((r) => [Number(r.getAttribute('y')), Number(r.getAttribute('y')) + Number(r.getAttribute('height'))])
      const keys = [...svg.querySelectorAll('g > text.seg-t.sel:first-of-type')]
      return lanes.map(([a, b]) => keys.filter((t) => Number(t.getAttribute('y')) >= a && Number(t.getAttribute('y')) <= b).map((t) => [t.textContent, t.parentElement.querySelector(':scope > title')?.textContent ?? '']))
    })(),
    // The selection's fill and its bar under the segment (the colour is not the only signal).
    selMarks: svg ? { wash: svg.querySelectorAll('rect.sel-w:not(.pin-ko)').length, bar: svg.querySelectorAll('rect.sel-bar').length } : null,
    // The inspector: the period inspector (DashaInspector's own sections), its text, and the empty state's hint.
    ins: (() => {
      const i = document.querySelector('.inspector')
      if (!i) return null
      return {
        period: !!i.querySelector('.dx-ins'),
        heads: [...i.querySelectorAll('.ins-h3')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()),
        text: i.innerText,
        hint: i.querySelector('.empty-well')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
      }
    })(),
    // The Times chip (also while it is left out of a narrow fact line), and its title.
    times: (() => {
      const t = panel?.querySelector('.factline .f[data-k="times"]')
      return t ? { text: t.textContent.replace(/\s+/g, ' ').trim(), title: t.getAttribute('title') ?? '' } : null
    })(),
  }
}

/**
 * In the page: the keyboard focus ring of the view-bar key that has the focus. It rings the cap (`kbd`), keeps clear of
 * the neighbouring cap, and no ancestor that clips cuts it.
 */
function capRing() {
  const a = document.activeElement
  const k = a?.querySelector('kbd')
  if (!a || !k || !a.classList.contains('kcap-btn')) return { ok: false, why: `focus on ${a?.tagName ?? 'nothing'}` }
  const cs = getComputedStyle(k)
  const w = parseFloat(cs.outlineWidth) || 0
  const off = parseFloat(cs.outlineOffset) || 0
  const r = k.getBoundingClientRect()
  const ring = [r.left - w - off, r.top - w - off, r.right + w + off, r.bottom + w + off]
  const sib = [...a.parentElement.querySelectorAll('.kcap-btn kbd')].filter((x) => x !== k).map((x) => x.getBoundingClientRect())
  const clear = Math.min(...sib.map((s) => (s.left >= r.right ? s.left - ring[2] : ring[0] - s.right)))
  let cut = null
  for (let el = a.parentElement; el && el !== document.body; el = el.parentElement) {
    const st = getComputedStyle(el)
    if (st.overflowX === 'visible' && st.overflowY === 'visible') continue
    const b = el.getBoundingClientRect()
    if (ring[0] < b.left - 0.01 || ring[1] < b.top - 0.01 || ring[2] > b.right + 0.01 || ring[3] > b.bottom + 0.01) cut = el.className || el.tagName
  }
  return {
    ok: a.matches(':focus-visible') && getComputedStyle(a).outlineStyle === 'none' && cs.outlineStyle === 'solid' && w === 2 && clear >= 0.5 && cut === null,
    why: `button outline ${getComputedStyle(a).outlineStyle}; cap outline ${cs.outlineStyle} ${w}px offset ${off}px; ${Math.round(clear * 10) / 10} px clear of the other cap; ${cut ? `cut by ${cut}` : 'not clipped'}`,
  }
}

/**
 * The keyboard focus ring of the tree row that has the focus, as the window draws it (Electron's capturePage, device
 * pixels): the accent pixels around the row's visible part form a ring closed on all four sides (each side ≥ 90 %
 * accent between its corners), inside the tree's visible box and ≥ 0.5 px clear of its edges (never cut by the box or
 * the panel's rounded corner), and ≥ 3 px above the panel's bottom border. The row must not be the selected one (its
 * accent bar on the left is not the ring).
 */
async function rowRing(ctx) {
  const g = await ctx.page.evaluate(() => {
    const el = document.activeElement
    if (!el || el.tagName !== 'TR' || !el.matches(':focus-visible')) return { why: `focus on ${el?.tagName ?? 'nothing'}` }
    if (el.getAttribute('aria-selected') === 'true') return { why: 'the focused row is the selected one' }
    const box = el.closest('.tree-scroll')
    const panel = el.closest('.panel')
    const r = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const probe = document.createElement('i')
    probe.style.color = 'var(--accent)'
    document.body.appendChild(probe)
    const accent = getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number)
    probe.remove()
    const vb = [b.left, b.top, b.left + box.clientWidth, b.top + box.clientHeight]
    return {
      row: `${el.getAttribute('aria-level')}:${el.querySelector('td b')?.textContent}`,
      vis: [Math.max(r.left, vb[0]), Math.max(r.top, vb[1]), Math.min(r.right, vb[2]), Math.min(r.bottom, vb[3])],
      box: vb,
      panelBottom: panel.getBoundingClientRect().bottom - parseFloat(getComputedStyle(panel).borderBottomWidth),
      accent,
    }
  })
  if (!g.vis) return { ok: false, why: g.why }
  const zoom = await ctx.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed()).webContents.getZoomFactor())
  const x0 = Math.floor((g.vis[0] - 4) * zoom)
  const y0 = Math.floor((g.vis[1] - 4) * zoom)
  const rect = { x: x0, y: y0, width: Math.ceil((g.vis[2] + 4) * zoom) - x0, height: Math.ceil((g.vis[3] + 4) * zoom) - y0 }
  const img = await ctx.app.evaluate(async ({ BrowserWindow, screen }, rc) => {
    const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
    const im = await win.webContents.capturePage(rc)
    const sf = screen.getDisplayMatching(win.getBounds()).scaleFactor
    const size = im.getSize()
    return { w: size.width, h: size.height, data: im.toBitmap({ scaleFactor: sf }).toString('base64') }
  }, rect)
  const buf = Buffer.from(img.data, 'base64')
  const sf = img.w / rect.width
  /** CSS px of the page to device px of the capture. */
  const dx = (x) => (x * zoom - rect.x) * sf
  const dy = (y) => (y * zoom - rect.y) * sf
  const isAcc = (x, y) => {
    const i = (y * img.w + x) * 4
    return Math.max(Math.abs(buf[i + 2] - g.accent[0]), Math.abs(buf[i + 1] - g.accent[1]), Math.abs(buf[i] - g.accent[2])) <= 40
  }
  // The ring's box: the extreme accent pixels over the row's visible part (a neighbouring row's accents stay outside).
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let y = Math.max(0, Math.floor(dy(g.vis[1]))); y < Math.min(img.h, Math.ceil(dy(g.vis[3]))); y++)
    for (let x = Math.max(0, Math.floor(dx(g.vis[0]))); x < Math.min(img.w, Math.ceil(dx(g.vis[2]))); x++)
      if (isAcc(x, y)) {
        l = Math.min(l, x)
        t = Math.min(t, y)
        r = Math.max(r, x)
        b = Math.max(b, y)
      }
  if (!Number.isFinite(l)) return { ok: false, why: `${g.row}: no ring drawn` }
  const corner = Math.ceil(4 * zoom * sf)
  const share = (pts) => pts.filter(([x, y]) => isAcc(x, y)).length / Math.max(1, pts.length)
  const span = (a, z) => Array.from({ length: Math.max(0, z - a + 1) }, (_, k) => a + k)
  const sides = {
    top: share(span(l + corner, r - corner).map((x) => [x, t + 1])),
    bottom: share(span(l + corner, r - corner).map((x) => [x, b - 1])),
    left: share(span(t + corner, b - corner).map((y) => [l + 1, y])),
    right: share(span(t + corner, b - corner).map((y) => [r - 1, y])),
  }
  const css = (d, o) => d / sf / zoom + o / zoom
  const clear = Math.min(css(l, rect.x) - g.box[0], g.box[2] - css(r + 1, rect.x), css(t, rect.y) - g.box[1], g.box[3] - css(b + 1, rect.y))
  const aboveBorder = g.panelBottom - css(b + 1, rect.y)
  const closed = Object.values(sides).every((v) => v >= 0.9)
  const ok = closed && clear >= 0.5 && aboveBorder >= 3
  const pc = (v) => `${Math.round(v * 100)}%`
  return { ok, why: `${g.row}: sides top ${pc(sides.top)} right ${pc(sides.right)} bottom ${pc(sides.bottom)} left ${pc(sides.left)}; ${Math.round(clear * 10) / 10} px clear of the tree's box; ${Math.round(aboveBorder * 10) / 10} px above the panel's border` }
}

/** In the page: the row the keyboard is on, whole inside the content region and on top at its middle (WCAG 2.4.11). */
function keyRowShown() {
  const el = document.activeElement
  if (!el || el.tagName !== 'TR') return { ok: false, row: el ? el.tagName : 'none' }
  const ws = el.closest('.workspace')
  const w = ws.getBoundingClientRect()
  const top = w.top + ws.clientTop
  const bottom = top + ws.clientHeight
  const r = el.getBoundingClientRect()
  const box = el.closest('.tree-scroll').getBoundingClientRect()
  const hit = document.elementFromPoint(Math.max(r.left, box.left) + 40, (r.top + r.bottom) / 2)?.closest('tr') === el
  const inside = r.top >= top - 0.5 && r.bottom <= bottom + 0.5
  return { ok: inside && hit, row: `${el.getAttribute('aria-level')}:${el.querySelector('td b')?.textContent}`, rowTop: Math.round(r.top), rowBottom: Math.round(r.bottom), region: [Math.round(top), Math.round(bottom)], hit }
}

/**
 * The deepest lane keeps its time scale: at least three ticks, and distinct tick and date labels, each read with the
 * year its row has named before it (a lane of days over a year reads `11-01 … 2027-01-01 … 11-01`).
 */
function timeScaleOk(deep) {
  const resolve = (xs) => {
    let y = ''
    return xs.map((t) => {
      const m = /^(\d{4})-\d\d-\d\d/.exec(t)
      if (m) y = m[1]
      return /^\d\d-\d\d/.test(t) ? `${y}-${t}` : t
    })
  }
  const distinct = (xs) => new Set(resolve(xs)).size === xs.length
  return !!deep && deep.ticks.length >= 3 && distinct(deep.ticks) && distinct(deep.dates)
}

/**
 * A lane's keys are on one rung (DESIGN §4.7 rule 8's one label size, per lane): all graha keys or all names. Never `Ju`
 * among yoginī names, and never a cut name (`Bhr.`). Updated (U4-cf2): a lane of cut names was accepted; the cut is no
 * longer a rung (QA: Yoginī short forms: one short form for a yoginī, her graha's key, everywhere).
 */
function oneRung(keys) {
  const kind = (k) => (GRAHA_KEYS.has(k) ? 'key' : k.endsWith('.') ? 'cut' : 'name')
  const kinds = new Set(keys.map(kind))
  return !kinds.has('cut') && kinds.size <= 1
}

/**
 * The tree panel's bottom (QA: never a blank band under the last row). The panel is flush with the content region's
 * bottom, and its tree's box holds whole rows under the header, then either
 * - a remainder under 8 px: 4 … 7 px of the panel's surface under the box (the last row's rule never meets the
 *   border), or
 * - a band of ≥ 8 px that the box runs into (the panel's surface under the box ≤ 0.5 px): a `.tree-end` of the band's
 *   height, fading to the surface, with the next row's top at the band's top while rows remain below (at the list's end
 *   the band is the surface under the last row).
 * Updated (U4-cf1): this was "4 … 27 px of surface under the last whole row", which let a 27 px blank band stand under
 * the last row while rows remained (QA: Tree panel bottom).
 */
function bottomOk(b) {
  if (!b || Math.abs(b.flush) > 1 || b.part !== 0) return false
  if (b.band === 0) return b.under >= 4 - 0.25 && b.under < 8
  // Updated (U4-cf2): the band is under a row's height, 8 … 23 px (1280 × 800 had a 24 px band holding a legible row,
  // QA: Tree panel bottom); with only 0 … 3 px over the whole rows it is 20 … 23 px over the reference's 4 px of surface.
  const under = b.under <= 0.5 || (b.band >= 20 && Math.abs(b.under - 4) <= 0.25)
  return b.band >= 8 && b.band < 24 && under && b.fade && (b.top >= b.max - 1 || b.next !== null)
}
/** The facts bottomOk weighs, as a sentence. */
function bottomText(b) {
  if (!b) return 'no tree'
  const tail = `flush ${b.flush} px; ${b.toBar} px to the time bar`
  if (b.band === 0) return `${b.under} px of the panel's surface under the last whole row (4 … 7); ${b.part} px of a row cut; ${tail}`
  return `a ${b.band} px band${b.fade ? ' fading out' : ' without its fade'}, ${b.top >= b.max - 1 ? 'at the list’s end' : b.next !== null ? `the next row (${b.next}) under it` : 'no row under it'} (scrollTop ${b.top} of ${b.max}); ${b.under} px of surface under the box; ${b.part} px of a row cut; ${tail}`
}

/**
 * Nakṣatra 23 by label mode (names.ts `nakshatraName`); the test chart's Moon and seed. English mode writes a Sanskrit
 * proper name in IAST as IAST mode does (names.ts, `sanskritMode`); the ASCII spelling is a search alias only.
 */
const NAK_23 = { English: 'Dhaniṣṭhā', IAST: 'Dhaniṣṭhā', hi: 'धनिष्ठा' }
/** Spellings of nakṣatra 23 that no label mode shows now (the display §2.3 simple form is a search alias). */
const NAK_23_NEVER = ['Dhanishtha']

/** A duration's unit pair (display §9.6.1; model/dasha.ts periodDuration). */
function unitPair(d) {
  if (/^(\d+y )?(\d+m )?\d+d$/.test(d)) return 'ymd'
  if (/^(\d+y )?(\d+m )?\d+d \d+h$/.test(d)) return 'dh'
  if (/^\d+h \d{2}m$/.test(d)) return 'hm'
  if (/^\d+m \d{2}s$/.test(d)) return 'ms'
  if (/^\d+s$/.test(d)) return 's'
  return `? ${d}`
}

/** In the page: the tree's sibling groups (rows of one level under one parent row), each with its durations. */
function siblingGroups() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const rows = [...panel.querySelectorAll('[role="treegrid"] tbody tr')]
  const parents = []
  const groups = new Map()
  for (const tr of rows) {
    const lvl = Number(tr.getAttribute('aria-level'))
    parents[lvl] = tr
    const parent = lvl > 1 ? parents[lvl - 1] : null
    const id = parent ? `${parents.slice(1, lvl).map((r) => r.querySelector('td b')?.textContent?.trim()).join('›')}#${rows.indexOf(parent)}` : 'MD'
    const g = groups.get(id) ?? { id, level: lvl, running: !!parent?.classList.contains('pin2'), durs: [] }
    g.durs.push(tr.children[5]?.textContent.trim() ?? '')
    groups.set(id, g)
  }
  return [...groups.values()]
}

/**
 * In the page: the period inspector's lines as drawn (QA: Derivation at level 5, Yoginī short forms, subtitle and star
 * lords line breaks).
 * - `eqs`: each derivation equation (`.why-step .eq`), how far it runs past its own box (scrollWidth over clientWidth)
 *   and its terms' ink past the inspector section's content edge (px), and a date written twice in it;
 * - `keys`: the title's and Next changes' path keys as shown (`text`) with their full key (`data-k` / the row's title);
 * - `seps`: each ` / ` and ` · ` of the subtitle that starts a line (its glyph at the paragraph's left edge);
 * - `halves`: each Between-the-lords value, its lines, and any half that starts a line with its separator drawn or
 *   runs past the value's column.
 */
function inspectorFacts() {
  const ins = document.querySelector('.inspector .dx-ins')
  if (!ins) return null
  const r1 = (x) => Math.round(x * 10) / 10
  const inkRight = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    return Math.max(...[...rg.getClientRects()].map((r) => r.right))
  }
  const eqs = [...ins.querySelectorAll('.why-step .eq')].map((eq) => {
    const sec = eq.closest('.ins-sec')
    const edge = sec.getBoundingClientRect().left + sec.clientLeft + sec.clientWidth - parseFloat(getComputedStyle(sec).paddingRight)
    const text = eq.textContent.replace(/\s+/g, ' ').trim()
    const dates = text.match(/\d{4}-\d\d-\d\d/g) ?? []
    return { text, over: eq.scrollWidth - eq.clientWidth, past: r1(Math.max(...[...eq.querySelectorAll('.tm')].map(inkRight), inkRight(eq)) - edge), twice: dates.length !== new Set(dates).size }
  })
  const titleKeys = [...ins.querySelectorAll('.ptitle [data-k]')].map((k) => ({ text: k.textContent.replace(/[›\s]/g, ''), full: k.dataset.k }))
  const nextKeys = [...ins.querySelectorAll('.nx-r .dpath')].flatMap((d) => {
    const full = (d.getAttribute('title') ?? d.textContent).split('›').map((x) => x.trim())
    return [...d.children].map((k, i) => ({ text: k.textContent.replace(/[›\s]/g, ''), full: full[i] ?? '' }))
  })
  const sub = ins.querySelector('.ins-sub')
  const seps = []
  if (sub) {
    const left = sub.getBoundingClientRect().left + 0.5
    const walk = document.createTreeWalker(sub, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode())
      for (let i = 0; i < n.data.length; i++) {
        if (n.data[i] !== '/' && n.data[i] !== '·') continue
        const rg = document.createRange()
        rg.setStart(n, i)
        rg.setEnd(n, i + 1)
        if (rg.getBoundingClientRect().left <= left + 1) seps.push(n.data[i])
      }
  }
  const halves = [...ins.querySelectorAll('.pr-r .halves')].map((h) => {
    const box = h.getBoundingClientRect()
    const sep = parseFloat(getComputedStyle(h).getPropertyValue('--sep'))
    const items = [...h.querySelectorAll('.hv > .nw')].map((it) => it.getBoundingClientRect())
    const lines = new Set(items.map((r) => Math.round(r.top))).size
    // A half that starts a line (the first, or below the one before) has its separator in the clipped strip.
    const shown = items.filter((r, i) => (i === 0 || r.top > items[i - 1].top + 1) && r.left > box.left - sep + 0.5).length
    const over = items.filter((r) => r.right > box.right + 0.5).length
    return { text: h.textContent.replace(/\s+/g, ' ').trim(), lines, shown, over }
  })
  return { eqs, keys: [...titleKeys, ...nextKeys], seps, halves }
}

/**
 * In the page: what the cross-screen cohesion review compared (QA cohesion, cohfix-U4): the lanes' gutter lines, the
 * source note in the header and in the inspector's Derivation, the inspector's Starts / Ends countdowns, % elapsed and
 * Remaining, the Next changes countdowns, and the notes under the header with the graha names the tree writes.
 */
function cohesionFacts() {
  const panel = document.querySelector('.view-dashas.dx-root')
  const ins = document.querySelector('.inspector .dx-ins')
  const svg = panel?.querySelector('svg.tl[data-lanes]')
  const t = (el) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null
  const kv = {}
  if (ins) {
    const dl = ins.querySelector('.ins-kv')
    for (const dt of dl ? [...dl.querySelectorAll('dt')] : []) {
      const dd = dt.nextElementSibling
      kv[t(dt)] = { value: t(dd?.querySelector('.num')), note: [...(dd?.querySelectorAll('.t3') ?? [])].map(t) }
    }
  }
  return {
    gutterSubs: svg ? [...svg.querySelectorAll('text.lane-s')].map(t) : [],
    srcHead: t(panel?.querySelector('.factline .f[data-k="src"]')),
    srcIns: t(ins ? [...ins.querySelectorAll('.ins-h3')].find((h) => h.textContent.startsWith('Derivation'))?.querySelector('.h-note') : null),
    kv,
    next: ins ? [...ins.querySelectorAll('.nx-r')].map((r) => t(r.lastElementChild)) : [],
    nextOver: ins ? [...ins.querySelectorAll('.nx-r > *')].filter((c) => c.scrollWidth > c.clientWidth + 0.5 || c.getBoundingClientRect().right > ins.getBoundingClientRect().right + 0.5).map(t) : [],
    notes: panel ? [...panel.querySelectorAll('.dx-notes li')].map(t) : [],
    // The names the tree writes beside each key (`Ra Rahu`): key → name.
    names: panel ? Object.fromEntries([...panel.querySelectorAll('tr[aria-level] td.lordc')].map((td) => [t(td.querySelector('b')), t(td.querySelector('.path'))?.split(' · ')[0]])) : {},
  }
}

/** The countdown grammar of display §9.6.3 (formatCountdown with yearsMonths): `in 41 d`, `in 3y 10m`, `in 2h 36m`. */
const COUNTDOWN = /^(in (\d+ d|\d+y \d+m|\d+h \d\dm|\d+m|<1m)|(\d+ d|\d+y \d+m|\d+h \d\dm|\d+m|<1m) ago)$/
/** The source note's grammar (model/dasha.ts sourceNote): `MD · AD engine, PD–PrD derived`; the header and the Derivation print the same string (QA cohesion fix: one string for both, not one grammar over two scopes). */
/** display §9.6.3 formatLeft: compact calDiff (`1y 10m 19d`, `3m 9d`, `1d`) from a day on to a later date, else the clock form (`13h 42m`, `49m`, `<1m`). */
const REMAINING = /^(\d+y \d+m \d+d|\d+m \d+d|\d+d|\d+h \d\dm|\d+m|<1m)$/
const SOURCE_NOTE = /^MD( · (AD|PD|SD|PrD|DeD))* engine(, (AD|PD|SD|PrD|DeD)(–(PD|SD|PrD|DeD))? derived)?$/

/** The cohesion facts that hold in every system, as [ok, sentence] pairs. */
function cohesionChecks(where, c) {
  const ends = c.kv.Ends?.note ?? []
  const starts = c.kv.Starts?.note ?? []
  const dur = c.kv.Duration?.note ?? []
  return [
    [c.gutterSubs.length > 0 && c.gutterSubs.every((g, i) => g === ['Mahādaśā', 'Antardaśā', 'Pratyantardaśā'][i]), `${where}: the lanes' second gutter lines name each level in full, as the inspector does (${c.gutterSubs.join(' / ')})`],
    [SOURCE_NOTE.test(c.srcHead ?? '') && c.srcIns === c.srcHead, `${where}: the header and the Derivation write the one source string (“${c.srcHead}” / “${c.srcIns}”)`],
    [[...ends, ...starts].every((x) => COUNTDOWN.test(x)) && c.next.length > 0 && c.next.every((x) => COUNTDOWN.test(x)), `${where}: the inspector's countdowns read as formatCountdown writes them (Starts ${starts.join(' ') || '—'}; Ends ${ends.join(' ') || '—'}; Next changes ${c.next.join(', ')})`],
    [dur.every((x) => /^\d+% elapsed$/.test(x)), `${where}: a period's share reads in whole percent (${dur.join(' ') || 'not running'})`],
    [!c.kv.Remaining || /^((\d+y )?(\d+m )?\d+d|\d+h \d\dm|\d+m|<1m)$/.test(c.kv.Remaining.value ?? ''), `${where}: Remaining reads compact y m d (${c.kv.Remaining?.value ?? 'not running'} ${c.kv.Remaining?.note.join(' ') ?? ''})`],
    [c.nextOver.length === 0, `${where}: every Next changes cell fits its column and the inspector (${c.nextOver.join(', ') || 'all fit'})`],
  ]
}

/** The inspector facts that hold everywhere, as [ok, sentence] pairs (the caller checks each). */
function inspectorChecks(where, g) {
  if (!g) return [[false, `${where}: no period inspector`]]
  const bad = g.eqs.filter((e) => e.over > 0.5 || e.past > 0.5)
  const twice = g.eqs.filter((e) => e.twice)
  const badHalves = g.halves.filter((h) => h.shown > 0 || h.over > 0 || h.lines > 2)
  return [
    [g.eqs.length > 0 && bad.length === 0, `${where}: every derivation line fits the inspector, wrapping only between terms (${g.eqs.length} lines${bad.length ? `; past it: ${bad.map((e) => `“${e.text}” ${e.over} px over, ink ${e.past} px past`).join('; ')}` : ''})`],
    [twice.length === 0, `${where}: a step whose instants share a date writes it once (${twice.map((e) => `“${e.text}”`).join('; ') || g.eqs.map((e) => `“${e.text}”`).join('; ')})`],
    [g.seps.length === 0, `${where}: no line of the subtitle starts with “/” or “·” (${g.seps.join(' ') || 'none'})`],
    [badHalves.length === 0, `${where}: each Between-the-lords value is one line or its two halves one under the other, never a dot at a line's start or end (${(badHalves.length ? badHalves : g.halves).map((h) => `“${h.text}” ${h.lines} line(s)${h.shown ? `, ${h.shown} separator(s) drawn at a line start` : ''}${h.over ? ', past the column' : ''}`).join('; ') || 'no pairs'})`],
  ]
}

/**
 * In the page (W6, QA U4-q1): the shared Unverified tag on the notes under the lanes header and on the Derivation's year
 * line. Per note: the engine warning it words (`data-code`, `data-src`; none for the view's own notes) and its tag; the
 * year line's text and tag. A tag: its classes and word, its ink against `--caution`, its font size, whether it sits on
 * the line of the statement's last word (never a line of its own) and how far after that word's last glyph, whether it
 * stays inside its row, the reason in a title around it, and whether its row's lines keep their height (`lineH`).
 */
function unverifiedFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const ins = document.querySelector('.inspector .dx-ins')
  const t = (el) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  const probe = document.createElement('span')
  probe.style.color = 'var(--caution)'
  document.body.append(probe)
  const caution = getComputedStyle(probe).color
  probe.remove()
  const tag = (host) => {
    const b = host?.querySelector('.badge')
    if (!b) return null
    const br = b.getBoundingClientRect()
    const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    let last = null
    for (let n = walk.nextNode(); n && !b.contains(n); n = walk.nextNode()) if (n.data.trim()) last = n
    let lr = null
    if (last) {
      const i = last.data.trimEnd().length - 1
      const rg = document.createRange()
      rg.setStart(last, i)
      rg.setEnd(last, i + 1)
      lr = rg.getBoundingClientRect()
    }
    const hr = host.getBoundingClientRect()
    const cs = getComputedStyle(b)
    const lh = parseFloat(getComputedStyle(host).lineHeight)
    return {
      kind: [...b.classList].filter((c) => c.startsWith('badge-')).join(' '),
      text: t(b),
      ink: cs.color === caution,
      fs: parseFloat(cs.fontSize),
      withWord: !!lr && Math.abs((lr.top + lr.bottom) / 2 - (br.top + br.bottom) / 2) <= 4 && br.left > lr.right,
      gap: lr ? Math.round((br.left - lr.right) * 100) / 100 : null,
      inside: br.left >= hr.left - 0.5 && br.right <= hr.right + 0.5,
      title: b.closest('[title]')?.getAttribute('title') ?? null,
      lineH: Math.abs(hr.height / lh - Math.round(hr.height / lh)) < 0.05,
    }
  }
  const notes = [...(panel?.querySelectorAll('.dx-notes li') ?? [])].map((li) => ({ text: t(li), code: li.dataset.code ?? null, src: li.dataset.src ?? null, tag: tag(li), tags: li.querySelectorAll('.badge').length }))
  const yl = ins ? [...ins.querySelectorAll('.why-step .eq.note')].find((e) => /^year\b/.test(t(e))) : null
  // The year line's unbreakable tail (the tag and what it travels with) and how many lines that line takes.
  const lines = (el) => (el ? Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) : 0)
  return { notes, year: yl ? { text: t(yl), tag: tag(yl), tags: yl.querySelectorAll('.badge').length, tail: t(yl.querySelector('.uv-tail')), lines: lines(yl) } : null, focus: !!ins }
}

/** The engine's record of the chart (D24), through the bridge: per system, its year length and its warnings in order. */
async function engineDashaWarnings(page, name) {
  return page.evaluate(async (name) => {
    const api = window.jyotish
    const s = (await api.getSettings()).value.calc
    const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
    const input = id ? (await api.loadChart(id)).value?.input : null
    const c = input ? await api.computeChart({ input, settings: s }) : null
    if (!c?.ok) return null
    const out = {}
    for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara']) {
      const tree = c.value.dashas[sys]
      out[sys] = { yearLength: tree.yearLength, warnings: tree.warnings.map((w) => ({ code: w.code, source: w.source, unverified: w.code === 'UNVERIFIED_RULE' || /UNVERIFIED/.test(w.message) })) }
    }
    return out
  }, name)
}

/**
 * The year lengths whose rule for boundaries inside a year is unverified (dashas §8 items 3 and 15: true solar and
 * calendar years); every other year length is linear and has no such rule.
 */
const UNVERIFIED_YEARS = new Set(['trueSolarSidereal', 'calendarYear'])

/**
 * W6 as [ok, sentence] pairs: the notes that word the engine's warnings are those warnings, in order; a note carries the
 * one shared Unverified tag exactly when the engine flags its rule unverified (UNVERIFIED_RULE, or `UNVERIFIED` in the
 * message), the view's own notes none; each tag in the caution ink, ≥ 10 px (SCOPE I4), on its last word's line 4 … 6 px
 * after it (never alone on a line), inside its row, its reason in the title, the row's lines unstretched. The
 * Derivation's year line carries the tag exactly when the tree's year length has an unverified sub-year rule, and the
 * engine raised that rule's warning (dashas §1.2, §1.2.2) for that year length and no other.
 */
function unverifiedChecks(where, f, eng) {
  const own = f.notes.filter((n) => n.code)
  const view = f.notes.filter((n) => !n.code)
  const tagOk = (g) => !!g && g.kind === 'badge-unverified' && g.text === 'Unverified' && g.ink && g.fs >= 10 && g.withWord && g.gap >= 4 && g.gap <= 6 && g.inside && g.lineH
  const tagText = (g) => (g ? `${g.kind} “${g.text}”${g.ink ? '' : ', not the caution ink'}, ${g.fs} px, ${g.withWord ? `${g.gap} px after its last word` : 'not on its last word’s line'}${g.inside ? '' : ', past its row'}${g.lineH ? '' : ', a line stretched'}` : 'no tag')
  const yearRule = (eng?.warnings ?? []).some((w) => w.code === 'UNVERIFIED_RULE' && /^dashas §1\.2(\.2)?(,|$)/.test(w.source))
  const nonLinear = UNVERIFIED_YEARS.has(eng?.yearLength)
  const bad = own.filter((n, i) => {
    const w = eng?.warnings[i]
    return !w || w.code !== n.code || w.source !== n.src || (w.unverified ? !(n.tags === 1 && tagOk(n.tag) && n.tag.title === 'Unverified: no source settles this rule') : n.tags !== 0)
  })
  return [
    [!!eng && own.length === eng.warnings.length && bad.length === 0, `${where}: each engine warning is one note, and exactly the unverified rules carry the shared Unverified tag after their sentence (${own.map((n) => `“${n.text}” [${n.src}] ${n.tag ? tagText(n.tag) : 'untagged'}`).join('; ') || 'no warnings'}${eng && own.length !== eng.warnings.length ? `; the engine raised ${eng.warnings.length}` : ''})`],
    [view.every((n) => n.tags === 0), `${where}: the view's own notes carry no tag (${view.map((n) => `“${n.text}”`).join('; ') || 'none'})`],
    [yearRule === nonLinear, `${where}: the engine flags the sub-year rule exactly for a non-linear year (${eng?.yearLength}: ${yearRule ? 'flagged' : 'not flagged'})`],
    [
      !!f.year && (nonLinear ? f.year.tags === 1 && tagOk(f.year.tag) && /Unverified: no source settles this rule\.$/.test(f.year.tag.title ?? '') : f.year.tags === 0),
      `${where}: the Derivation's year line ${nonLinear ? 'carries the Unverified tag, the rule in its title' : 'carries no tag'} (“${f.year?.text ?? 'no year line'}”; ${tagText(f.year?.tag)}; “${f.year?.tag?.title ?? ''}”)`,
    ],
  ]
}

/**
 * display §2.5's dignity table, typed from the spec: a relation's English, IAST and Devanagari names by the engine's key
 * (jaimini-misc §3). Between the lords names a relation as the Dignity column does (model/dasha.ts relationName).
 */
const REL_NAMES = {
  greatFriend: ['Great friend', 'Adhimitra', 'अधिमित्र'],
  friend: ['Friend', 'Mitra', 'मित्र'],
  neutral: ['Neutral', 'Sama', 'सम'],
  enemy: ['Enemy', 'Śatru', 'शत्रु'],
  greatEnemy: ['Great enemy', 'Adhiśatru', 'अधिशत्रु'],
}

/**
 * In the page: Between the lords' relation words (`[data-rel]`: the engine's key, the word drawn, its lang and title),
 * whether the period inspector draws U+2192 as text anywhere, and its SVG arrows in the Derivation and the pairs.
 */
function relationFacts() {
  const ins = document.querySelector('.inspector .dx-ins')
  if (!ins) return null
  const rels = [...ins.querySelectorAll('.pr-r [data-rel]')].map((el) => {
    const nm = el.querySelector('[lang], span') ?? el
    return { key: el.dataset.rel, text: el.textContent.trim(), lang: nm.getAttribute('lang'), title: nm.getAttribute('title'), deva: nm.classList.contains('deva') }
  })
  const walk = document.createTreeWalker(ins, NodeFilter.SHOW_TEXT)
  let textArrows = 0
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.includes('\u2192') && n.parentElement.getClientRects().length) textArrows++
  return { rels, textArrows, svgArrows: ins.querySelectorAll('.why-step svg.op-ico, .pr-r svg.op-ico').length, pairs: ins.querySelectorAll('.pr-r').length }
}

/** Spellings of the anusvāra with `m` (SCOPE port deltas: always `ṃ` in displayed text). */
const IAST_M = /Vim[śs]ottar|Navām[śs]|Ayanām[śs]|Vim[śs]opaka|Samvatsar/

/** In the page: the explorer's and the inspector's visible text, and the accessible names and titles around them. */
function iastScan(re) {
  const rx = new RegExp(re)
  const vis = (el) => el.getClientRects().length > 0
  const roots = [...document.querySelectorAll('.view-dashas, .inspector, .timebar, .viewbar')].filter(vis)
  const text = roots.map((r) => r.innerText).join('\n')
  const hits = (t) => [...new Set((t.match(new RegExp(rx.source, 'g')) ?? []).map((m) => m))]
  const attrs = roots.flatMap((r) => [...r.querySelectorAll('[aria-label], [title]')].flatMap((el) => [el.getAttribute('aria-label'), el.getAttribute('title')]).filter(Boolean))
  const inAttrs = [...new Set(attrs.filter((a) => rx.test(a)))]
  return { visible: hits(text), named: inAttrs, focus: document.querySelector('.inspector .ins-h .v')?.textContent?.trim() ?? null, sub: document.querySelector('.inspector .ins-sub')?.textContent?.trim() ?? null }
}

export async function run(ctx) {
  const { page } = ctx
  /** The gap from the tree panel's bottom edge to the time bar at 1440, per system. */
  const bottoms = []
  const facts = () => page.evaluate(explorerFacts)
  const top = () => page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))

  await ctx.step('Dashas: the explorer opens on the running path (lanes, pinned rows, view-bar keys)', async () => {
    // The chart these checks compare with the engine (new-chart.mjs), also when an earlier step left another tab showing.
    const own = page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980', exact: true })
    if ((await own.count()) && (await own.getAttribute('aria-selected')) !== 'true') {
      await own.click()
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
    }
    await ctx.openTab('Daśās')
    const grid = ctx.panel().getByRole('treegrid')
    await grid.waitFor()
    await ctx.panel().locator('tr.pin2').waitFor()
    await ctx.panel().locator('svg.tl[data-lanes]').waitFor()
    await page.waitForTimeout(600)
    await top()
    const f = await facts()
    ctx.check(f.audit && f.audit.errors.length === 0, `lanes audit: no stroke through text, no overlap, no pin on a label (${f.audit ? f.audit.errors.join('; ') || 'clean' : 'no drawing'})`)
    ctx.check(f.audit && f.audit.pins === 3, `a now pin in each of the three lanes (${f.audit?.pins})`)
    ctx.check(f.audit && f.audit.unlabeled.length === 0, `every Mahādaśā and sub-period carries its key or a run mark (${f.audit?.unlabeled.join(', ') || 'all'})`)
    ctx.check(f.thin === 0, `no lane segment is drawn under 2 px (${f.thin})`)
    ctx.check(timeScaleOk(f.deep), `the deepest lane keeps a time scale: ticks ${f.deep?.ticks.join(' ')}; dates ${f.deep?.dates.join(' ')}`)
    ctx.check(f.pins[0] === '1' && f.pins[1] === '2', `the running MD and AD rows are pinned (${f.pins.join(', ')})`)
    ctx.check(f.stuck?.[0] === 28 && f.stuck?.[1] === 52 && f.scrolled > 0, `on open the tree is scrolled to the running path, the MD and AD stuck under the header (${f.stuck?.join(' / ')} px; scrollTop ${f.scrolled})`)
    ctx.check(f.flush !== null && Math.abs(f.flush) <= 1, `the row after the pinned AD sits flush under the pins (${f.flush} px)`)
    ctx.check(f.twisties.length > 0 && f.twisties.every(([w, h]) => w >= 24 && h >= 24), `every twisty is a 24 × 24 target (${[...new Set(f.twisties.map((t) => t.join('×')))].join(', ')})`)
    ctx.check(!f.zeroDur, 'no duration reads 0y 0m 0d')
    // Updated (INT-R cohesion): the zone fact reads `Times in IST · UTC+05:30`, in the words and order of the Pañcāṅga
    // and Transit zone lines (Dashas.tsx `useTimesFact`); it read `Times IST UTC+05:30`.
    ctx.check(
      /^Seed .+ \d+\.\d\d% elapsed \| Birth balance \S+ (\d+y )?(\d+m )?\d+d \| Birth \+1 min moves every date by [−+]\d+\.\d\d d \|/.test(f.factline) && /\| Times in [A-Z]{2,5} · UTC[+−]\d\d:\d\d$/.test(f.factline),
      `fact line: ${f.factline}${f.gone.length ? ` (stated elsewhere, left out: ${f.gone.join(', ')})` : ''}`,
    )
    // The engine's own numbers, formatted here (D24: the explorer only looks them up and formats them).
    const eng = await engineDashas(page)
    const latin = eng.display.date === 'iso' && eng.display.clock === '24h' && eng.display.numerals === 'latin'
    ctx.check(latin, `display formats are the defaults this comparison writes (${JSON.stringify(eng.display)})`)
    const seedPct = `${trunc(100 * Math.min(1, Math.max(0, eng.elapsed)), 2)}% elapsed`
    const bal = `Birth balance ${eng.first} ${ymdText(eng.balance, eng.yearDays)}`
    const sens = eng.dpm === null ? null : `Birth +1 min moves every date by ${eng.dpm < 0 ? '−' : '+'}${trunc(Math.abs(eng.dpm), 2)} d`
    ctx.check(f.factline.includes(seedPct), `fact line seed share = engine elapsedAtBirth (${seedPct})`)
    // W8, W14 (QA w2r finU4-q1): a known birth time is one birth; nothing on the line is marked, and the share is at birth.
    for (const [ok, what] of await seedChipChecks(page, 'known time', false, undefined, false)) ctx.check(ok, what)
    ctx.check(f.factline.includes(`| ${bal} |`), `fact line balance = engine balanceYears (${bal})`)
    ctx.check(sens !== null && f.factline.includes(`| ${sens} |`), `fact line sensitivity = engine seedSensitivity.daysPerMinute (${sens}; ${eng.dpm} d/min)`)
    // The arrow between the two signed numbers is drawn (an icon: the bundled faces have no → glyph); the words are for
    // assistive technology only.
    const rel = await ctx.panel().locator('.factline .f[data-k="sens"]').evaluate((li) => {
      const c = li.cloneNode(true)
      for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
      return { icon: !!li.querySelector('svg.rel'), seen: c.textContent.replace(/\s+/g, ' ').trim() }
    })
    ctx.check(rel.icon && /^Birth \+1 min [−+]\d+\.\d\d d$/.test(rel.seen), `the sensitivity chip reads “Birth +1 min → N d” (arrow drawn: ${rel.icon}; visible text “${rel.seen}”)`)
    for (const [i, lvl, p] of [
      [0, 'MD', eng.md],
      [1, 'AD', eng.ad],
    ]) {
      const c = f.pinCells[i]
      const want = p && [`${SIGN_ABBR[p.sign]} · H${p.house}`, wallText(p.start, 330), wallText(p.end, 330), ymdText(p.years, eng.yearDays)]
      const got = c && [c[2], c[3], c[4], c[5]]
      ctx.check(!!want && !!got && c[0].startsWith(String(p.key)) && JSON.stringify(got) === JSON.stringify(want), `running ${lvl} row = engine (${p?.key}: ${JSON.stringify(got)} vs ${JSON.stringify(want)})`)
    }
    ctx.check(f.factFits !== null && f.factFits >= 16, `the fact line fits its header, one row (${f.factFits} px from the title)`)
    ctx.check(f.chipH.length > 0 && Math.max(...f.chipH) - Math.min(...f.chipH) <= 1, `every fact chip is one line (heights ${f.chipH.join(' / ')} px)`)
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    const radios = await sys.getByRole('radio').evaluateAll((els) => els.map((e) => e.closest('label')?.textContent?.trim()))
    ctx.check(radios.join(',') === 'Viṃśottarī,Yoginī,Aṣṭottarī,Cara', `system control: ${radios.join(', ')}`)
    ctx.check(f.selected !== null, `the running period is focused on open (${f.selected})`)
    ctx.check(f.rowsPart === 0, `the tree's viewport holds whole rows under its header (${f.rowsPart} px of a row cut at its bottom)`)
    const cds = f.statuses.filter((t) => /^in |ago$/.test(t))
    // Updated (cohfix-U4): the explorer wrote `in 41d` (the unit against the number) while Home wrote `in 1 mo 10 d` for
    // the same change; display §9.6.3 and DESIGN §2 write `in 41 d`, and every screen now calls formatCountdown.
    ctx.check(cds.length > 0 && cds.every((t) => COUNTDOWN.test(t)) && cds.some((t) => /^in \d+ d$/.test(t)), `Status countdowns read as formatCountdown writes them, “in 41 d” / “in 3y 10m” (${[...new Set(cds)].slice(0, 6).join(', ')})`)
    {
      const c = await page.evaluate(cohesionFacts)
      for (const [ok, what] of cohesionChecks('Viṃśottarī', c)) ctx.check(ok, what)
      // The running PD: its share in whole percent, its time left on the calendar in the compact form. Updated (U4/S4):
      // this read /^(\d+y )?(\d+m )?\d+d$/, which refused the clock form formatLeft writes under a day or when the end
      // is on today's date (`13h 42m`, `49m`, `<1m`; display §9.6.3) and took `1y 3d`, which formatYmd never writes
      // (a year is always followed by its months). Exactly formatLeft's forms now.
      ctx.check(/^\d+% elapsed$/.test(c.kv.Duration?.note?.[0] ?? '') && REMAINING.test(c.kv.Remaining?.value ?? ''), `the running period: “${c.kv.Duration?.note?.[0]}”, Remaining “${c.kv.Remaining?.value} ${c.kv.Remaining?.note?.join(' ')}”`)
    }
    ctx.check(f.sensLs === 'normal' || f.sensLs === '0px', `the sensitivity number is not tracked, so its sign sits at the figures' middle (letter-spacing ${f.sensLs})`)
    // The nakṣatra follows the label mode wherever it is written (names.ts nakshatraName): the Seed chip, the chart
    // header and the inspector, English first, then IAST. Updated (U4-cf1): this compared the chip with the header,
    // which both wrote IAST in every mode while the inspector followed the mode (QA: Nakṣatra transliteration).
    // Updated (cohfix-U4): names.ts now writes every Sanskrit proper name in IAST in English mode too (one
    // transliteration per word in the app), so both modes expect `Dhaniṣṭhā`, and `Dhanishtha` is shown nowhere.
    {
      const was = await page.evaluate(async () => {
        const d = (await window.jyotish.getSettings()).value.display
        return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
      })
      const seen = []
      try {
        for (const m of ['English', 'IAST']) {
          await ctx.setMode(m)
          await page.waitForTimeout(300)
          const g = await facts()
          const other = [...Object.values(NAK_23).filter((v) => v !== NAK_23[m]), ...NAK_23_NEVER]
          const insOther = other.filter((v) => g.ins?.text.includes(v))
          seen.push({ m, ok: g.seedName === NAK_23[m] && g.headerNak === NAK_23[m] && insOther.length === 0, text: `${m}: Seed “${g.seedName}”, header “${g.headerNak}”${insOther.length ? `, inspector also “${insOther.join('”, “')}”` : ''}` })
        }
      } finally {
        await ctx.setMode(was)
        await page.waitForTimeout(300)
      }
      ctx.check(eng.seed === 22 && seen.length === 2 && seen.every((x) => x.ok), `the Seed chip, the chart header and the inspector spell the seed nakṣatra (engine index ${eng.seed}) by the label mode: ${seen.map((x) => x.text).join('; ')}`)
    }
    // Between the lords names a relation as the Dignity column does, in the label mode (display §2.5; model/dasha.ts
    // relationName): QA cohesion found `enemy` / `great enemy` in the IAST and Devanagari modes beside the Dignity
    // column's `Śatru` / `Adhiśatru` / `अधिशत्रु`, one relation with two names. A Sanskrit word is tagged with its
    // language (and set in the Devanagari face) and titled with its English; the arrows of the Derivation and of the pairs
    // are SVG, never U+2192 text (no bundled face has it; display §9.6). The running chain names a pair of the seven
    // grahas while it runs under Saturn's MD; should it not, the first AD of the open MD that does is focused instead.
    {
      const was = await page.evaluate(async () => {
        const d = (await window.jyotish.getSettings()).value.display
        return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
      })
      let r = await page.evaluate(relationFacts)
      const ads = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="2"]')
      for (let i = 0; r && r.rels.length === 0 && i < (await ads.count()); i++) {
        await ads.nth(i).click()
        await page.waitForTimeout(250)
        r = await page.evaluate(relationFacts)
      }
      const seenRel = []
      try {
        for (const [m, col] of [
          ['English', 0],
          ['IAST', 1],
          ['hi', 2],
        ]) {
          await ctx.setMode(m)
          await page.waitForTimeout(300)
          const g = await page.evaluate(relationFacts)
          const h = await page.evaluate(inspectorFacts)
          const wrong = (g?.rels ?? []).filter((x) => {
            const names = REL_NAMES[x.key]
            if (!names || x.text !== names[col]) return true
            if (m === 'English') return x.title !== null
            return x.title !== names[0] || x.lang !== (m === 'hi' ? 'sa-Deva' : 'sa-Latn') || x.deva !== (m === 'hi')
          })
          const badHalves = (h?.halves ?? []).filter((x) => x.shown > 0 || x.over > 0 || x.lines > 2)
          seenRel.push({
            ok: !!g && g.rels.length >= 2 && wrong.length === 0 && g.textArrows === 0 && g.svgArrows >= g.rels.length && badHalves.length === 0,
            text: `${m}: ${(g?.rels ?? []).map((x) => `${x.key} “${x.text}”${x.lang ? ` ${x.lang}` : ''}${x.title ? ` (${x.title})` : ''}`).join(', ') || 'no relation'}${wrong.length ? ` [wrong: ${wrong.map((x) => x.key).join(', ')}]` : ''}; ${g?.svgArrows} SVG arrows, ${g?.textArrows} → in text${badHalves.length ? `; halves broken: ${badHalves.map((x) => `“${x.text}”`).join('; ')}` : ''}`,
          })
          if (m === 'English') continue
          for (const [w, hh] of [
            [1440, 900],
            [1280, 800],
          ]) {
            await setWindow(ctx, w, hh)
            for (const theme of ['parchment-light', 'parchment-dark']) {
              await ctx.setTheme(theme)
              await page.waitForTimeout(200)
              await page.evaluate(() => {
                const h3 = [...document.querySelectorAll('.inspector .dx-ins .ins-h3')].find((x) => x.textContent.startsWith('Between the lords'))
                h3?.scrollIntoView({ block: 'center' })
              })
              await ctx.shot(`dashas-between-lords-${m === 'hi' ? 'devanagari' : 'iast'}-${w}-${theme.replace('parchment-', '')}`, page.locator('.inspector'))
            }
          }
          await ctx.setTheme('parchment-light')
          await setWindow(ctx, W0.w, W0.h)
        }
      } finally {
        await ctx.setMode(was)
        await ctx.setTheme('parchment-light')
        await setWindow(ctx, W0.w, W0.h)
        await page.locator('.dx-vb .dx-now:visible').click()
        await page.waitForTimeout(300)
      }
      ctx.check(
        seenRel.length === 3 && seenRel.every((x) => x.ok),
        `Between the lords names each relation by the Dignity column's word in the label mode, a Sanskrit one tagged and titled with its English, between SVG arrows: ${seenRel.map((x) => x.text).join(' | ')}`,
      )
    }
    ctx.check(bottomOk(f.bottom), `the tree panel ends at the content region's bottom: ${bottomText(f.bottom)}`)
    // The focused period is marked in each lane (the wash, the accent key, the bar under it), not only the running one's
    // outline (QA: Lanes). On open the running period is focused: its MD, AD and PD.
    ctx.check(
      f.audit?.selected?.length === 3 && f.selLabels.length === 3 && f.selLabels.every((l) => l.length === 1) && f.selMarks?.wash === 3 && f.selMarks?.bar === 3,
      `the focused period is marked in each lane (${f.audit?.selected?.join(' / ') || 'none'}; keys ${f.selLabels.map((l) => l.map(([k]) => k).join(',') || '–').join(' / ')}; ${f.selMarks?.wash} washes, ${f.selMarks?.bar} bars)`,
    )
    // With a period focused the inspector is the period inspector (DashaInspector: its derivation, the lords, the next
    // changes), not a stub (QA 0).
    ctx.check(!!f.ins?.period && ['Derivation', 'Next changes'].every((h) => f.ins.heads.some((x) => x.startsWith(h))), `with a period focused the inspector is the period inspector (${f.ins?.period ? 'DashaInspector' : 'not rendered'}: ${f.ins?.heads.join(', ') || 'no sections'})`)
    // IAST with a period in the inspector (not after Escape has cleared it): the anusvāra is ṃ in every displayed word.
    const iast = await page.evaluate(iastScan, IAST_M.source)
    ctx.check(
      iast.focus === 'Period' && iast.visible.length === 0,
      `with a period focused (inspector “${iast.focus}”: “${iast.sub}”) the explorer, inspector, view bar and time bar write the anusvāra ṃ (with m: ${iast.visible.join(', ') || 'none'})`,
    )
    ctx.check(iast.named.length === 0, `their accessible names and titles write ṃ too (with m: ${iast.named.join(' | ') || 'none'})`)
    await ctx.shot('dashas-vimshottari')

    // View-bar keys: Sibling → moves the focus to the next period at its level; Level ↑ to its parent; Now back.
    const before = f.selected
    await page.getByRole('button', { name: 'Next period at this level' }).click()
    await page.waitForTimeout(300)
    const next = (await facts()).selected
    ctx.check(next !== null && next !== before, `Sibling → focuses the next period (${before} → ${next})`)
    const said = await facts()
    ctx.check(
      !!said.selCells && /^(Mahādaśā|Antardaśā|Pratyantardaśā|Sūkṣmadaśā|Prāṇadaśā|Dehadaśā) .+: \d{4}-\d\d-\d\d \d\d:\d\d to \d{4}-\d\d-\d\d \d\d:\d\d$/.test(said.live) && said.live.endsWith(`${said.selCells[3]} to ${said.selCells[4]}`),
      `the polite live region names the period Sibling → moved to (“${said.live}”)`,
    )
    await page.getByRole('button', { name: /^Up a level/ }).click()
    await page.waitForTimeout(300)
    const up = await ctx.panel().locator('tr[aria-selected="true"]').getAttribute('aria-level')
    ctx.check(up === '2', `Level ↑ focuses the parent (level ${up})`)
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(300)
    const back = await facts()
    ctx.check(back.selected === before, `Now returns to the running period (${back.selected})`)
    ctx.check(back.stuck?.[0] === 28 && back.stuck?.[1] === 52, `after the keys the running MD and AD are still stuck under the header (${back.stuck?.join(' / ')} px)`)
    // The keyboard focus ring of each view-bar key is on its cap, whole and clear of the other cap.
    for (const name of ['Previous period at this level', 'Next period at this level', /^Up a level/, /^Down a level/]) {
      await page.getByRole('button', { name }).focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await page.waitForTimeout(120)
      const ring = await page.evaluate(capRing)
      ctx.check(ring.ok, `${String(name).replace(/[/^]/g, '')}: the focus ring is on the cap (${ring.why})`)
    }
    await page.keyboard.press('Escape')
    // With no period focused the inspector says how to focus one here (the tree, the lanes, the view bar's keys), not
    // Overview's grahas and bhāvas (QA 10).
    await page.waitForTimeout(300)
    const empty = await facts()
    ctx.check(!!empty.ins?.hint && /\btree\b/i.test(empty.ins.hint) && /\blanes?\b/i.test(empty.ins.hint) && !/\bbhāva\b/.test(empty.ins.hint), `with no period focused the inspector's hint is the Daśā view's (“${empty.ins?.hint}”)`)
    await ctx.shot('dashas-no-focus')
    const tbText = ((await page.locator('.timebar').textContent()) ?? '').replace(/\s+/g, ' ')
    ctx.check(/MD\s*\S+.*until\s*\d{4}-\d\d-\d\d/.test(tbText), `the time bar still states the running chain (${tbText.slice(0, 60)}…)`)
    await ctx.verifyNoDevStrings('dashas explorer')
    await ctx.verifyTabularNums('dashas explorer')
    await ctx.verifyTypeAudit('dashas explorer')
    await ctx.verifyNoClipping('dashas explorer')
    await ctx.verifyFonts('dashas explorer')
    await ctx.verifyHitTargets('dashas explorer')
    await ctx.verifyIast('dashas explorer')
  })

  await ctx.step('Dashas: 1440 / 1280, light and dark', async () => {
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        // The running period in the inspector, as the reference shows it (04).
        await page.locator('.dx-vb .dx-now:visible').click()
        await page.waitForTimeout(400)
        await top()
        const f = await facts()
        ctx.check(f.audit && f.audit.errors.length === 0 && f.thin === 0, `${w}×${h} ${theme}: lanes audit clean (${f.audit?.errors.join('; ') || 'clean'})`)
        ctx.check(f.factFits !== null && f.factFits >= 16 && Math.max(...f.chipH) - Math.min(...f.chipH) <= 1, `${w}×${h}: the fact line fits in one row, each chip on one line (${f.factline}; left out: ${f.gone.join(', ') || 'none'}; heights ${f.chipH.join(' / ')})`)
        ctx.check(f.wsOver !== null && f.wsOver <= 1 && f.treeH >= 150, `${w}×${h}: the view fits the content region, only the tree scrolls (region overflow ${f.wsOver} px; tree ${f.treeH} px)`)
        ctx.check(f.rowsPart === 0, `${w}×${h}: the tree's viewport holds whole rows (${f.rowsPart} px of a row cut)`)
        ctx.check(bottomOk(f.bottom), `${w}×${h} ${theme}: the tree panel ends at the content region's bottom: ${bottomText(f.bottom)}`)
        // QA (Tree panel bottom): at 1280 × 800 a 24 px band held a whole legible row under a fade that missed its text.
        ctx.check(!!f.bottom && f.bottom.band < 24, `${w}×${h} ${theme}: no row stands whole in the band under the last row (band ${f.bottom?.band} px < 24)`)
        ctx.check(f.audit?.selected?.length === 3 && f.selMarks?.bar === 3, `${w}×${h} ${theme}: the focused period is marked in each lane (${f.audit?.selected?.join(' / ') || 'none'})`)
        if (w === 1440 && theme === 'parchment-light') bottoms.push(['Viṃśottarī', f.bottom?.toBar])
        ctx.check(f.escapes.length === 0, `${w}×${h}: every hidden text of the explorer and its inspector section is placed inside it, never against the window (${f.escapes.join('; ') || 'none'}; document overflow ${f.docOver} px)`)
        ctx.check(!!f.age && f.age.over <= 0 && f.age.gap >= 10, `${w}×${h}: every Age at start fits its column, ≥ 10 px before Status (worst “${f.age?.at}” ${f.age?.over} px past; gap ${f.age?.gap} px)`)
        if (theme === 'parchment-light') for (const [ok, what] of inspectorChecks(`${w}×${h} running period`, await page.evaluate(inspectorFacts))) ctx.check(ok, what)
        await ctx.shot(`dashas-${w}-${theme.replace('parchment-', '')}`)
      }
      await ctx.verifyNoOverflow(`dashas ${w}`)
      await ctx.verifyNoClipping(`dashas ${w}`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, W0.w, W0.h)
  })

  await ctx.step('Dashas: stepping keeps the selected row whole in the tree (1440 / 1280)', async () => {
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.waitForTimeout(300)
      const bad = []
      for (let k = 1; k <= 14; k++) {
        await page.getByRole('button', { name: 'Next period at this level' }).click()
        await page.waitForTimeout(220)
        const f = await facts()
        if (!f.inView || f.inView.top < -0.5 || f.inView.bottom < -0.5) bad.push(`${k}: ${f.selected} top ${f.inView?.top} bottom ${f.inView?.bottom}`)
      }
      ctx.check(bad.length === 0, `${w}×${h}: after each of 14 Sibling → steps the selected row is whole below the pins and above the tree's bottom (${bad.join('; ') || 'all 14'})`)
      await page.locator('.dx-vb .dx-now:visible').click()
    }
    await setWindow(ctx, W0.w, W0.h)
  })

  await ctx.step('Dashas: the tree keeps its scroll offset across a section switch', async () => {
    // The tree scrolls inside its own panel (the view fits the content region), so the shell's per-section memory of the
    // content region's offset does not hold it: leave the tree at 60 %, visit Vargas, Strength and Pañcāṅga by their
    // digits, come back by 3, and the same rows are in view (within 1 px).
    const box = ctx.panel().locator('.view-dashas .tree-scroll')
    const left = await box.evaluate(async (el) => {
      el.scrollTop = Math.round((el.scrollHeight - el.clientHeight) * 0.6)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      await new Promise((r) => setTimeout(r, 300)) // past scroll-snap's settle
      return { top: Math.round(el.scrollTop), max: el.scrollHeight - el.clientHeight }
    })
    const shown = () => page.evaluate(() => document.querySelector('[role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? '')
    const visits = []
    await page.locator('.chart-header .chart-name').click()
    for (const d of ['2', '5', '8', '3']) {
      const was = await shown()
      await page.keyboard.press(d)
      await page.waitForFunction((w) => (document.querySelector('[role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? '') !== w, was, { timeout: 5_000 }).catch(() => undefined)
      await page.waitForTimeout(250)
      visits.push(await shown())
    }
    const back = await ctx.panel().locator('.view-dashas .tree-scroll').evaluate((el) => Math.round(el.scrollTop))
    ctx.check(left.max > 100 && left.top > 0 && /Daśā/.test(visits[3] ?? '') && Math.abs(back - left.top) <= 1, `the tree comes back at the offset it was left at (${left.top} of ${left.max}; back at ${back}; visited ${visits.map((v) => v.replace(/^\d/, '')).join(', ')})`)
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(300)
  })

  await ctx.step('Dashas: 150 % and 200 % zoom (fact line wraps, nothing scrolls sideways but the tree)', async () => {
    const zoom = (z) => ctx.app.evaluate(({ BrowserWindow }, zf) => BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed()).webContents.setZoomFactor(zf), z)
    // The focus ring of the first and the last row (Home, End), closed on four sides and clear of the tree's box and the
    // panel's border; at 150 % and 200 % also with the tree scrolled sideways (the ring stays over its visible width).
    const rings = async (z) => {
      const seen = []
      const bad = []
      const ring = async (what, settle = 400) => {
        await page.waitForTimeout(settle)
        const r = await rowRing(ctx)
        seen.push(`${what} ${r.why}`)
        if (!r.ok) bad.push(`${what} ${r.why}`)
      }
      // Updated (U4-cf2): each ring was measured 2 s after its key, past the fade of macOS's overlay scroll bar, whose
      // thumb (shown for about a second after a scroll) covered the last row's ring on its right (QA: Tree row focus
      // ring at 150 % / 200 %). The tree's bars are now drawn in a gutter beside the rows, so the ring is whole at once:
      // measured right after the key, while a thumb shows, and again at rest.
      await page.keyboard.press('Home')
      await ring('Home, at once', 120)
      await ring('Home')
      await page.keyboard.press('End')
      await ring('End, at once', 120)
      await ring('End', 2000)
      const gutter = await ctx.panel().locator('.tree-scroll').evaluate((el) => {
        const cs = getComputedStyle(el)
        return { bar: el.offsetWidth - el.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth), scrolls: el.scrollHeight > el.clientHeight }
      })
      ctx.check(gutter.scrolls && gutter.bar >= 5.5, `${z * 100} %: the tree's scroll bar is drawn in its own ${gutter.bar} px gutter, never over the rows (a focus ring keeps its right side)`)
      if (z === 1) {
        // The ring stays inside the row's box: at 100 % the focused row never makes the tree scroll sideways.
        const over = await ctx.panel().locator('.tree-scroll').evaluate((el) => el.scrollWidth - el.clientWidth)
        ctx.check(over <= 0, `100 %: a focused row does not make the tree scroll sideways (${over} px)`)
      }
      if (z > 1) {
        for (const [what, at] of [
          ['End, tree scrolled halfway right', 0.5],
          ['End, tree scrolled fully right', 1],
        ]) {
          await ctx.panel().locator('.tree-scroll').evaluate((el, k) => el.scrollTo({ left: Math.round((el.scrollWidth - el.clientWidth) * k) }), at)
          await ring(what)
        }
        await ctx.panel().locator('.tree-scroll').evaluate((el) => el.scrollTo({ left: 0 }))
      }
      ctx.check(seen.length > 0 && bad.length === 0, `${z * 100} %: the focused row's ring is closed and clear of the tree's edges and the panel's border (${(bad.length ? bad : seen).join('; ')})`)
    }
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(300)
    for (let k = 0; k < 6 && !(await page.evaluate(() => document.activeElement?.tagName === 'TR')); k++) await page.keyboard.press('Tab')
    await rings(1)
    for (const z of [1.5, 2]) {
      await zoom(z)
      await page.waitForTimeout(700)
      await top()
      const f = await facts()
      ctx.check(f.lanesOver !== null && f.lanesOver <= 0, `${z * 100} %: the lanes panel does not scroll sideways (${f.lanesOver} px; fact line ${f.headWrap ? 'wrapped' : 'one row'}: ${f.factline})`)
      ctx.check(f.chipH.length > 0 && Math.max(...f.chipH) - Math.min(...f.chipH) <= 1, `${z * 100} %: every fact chip is one line (heights ${f.chipH.join(' / ')} px)`)
      ctx.check(f.wsOverX !== null && f.wsOverX <= 1, `${z * 100} %: the workspace does not scroll sideways (${f.wsOverX} px)`)
      ctx.check(f.audit && f.audit.errors.length === 0, `${z * 100} %: lanes audit clean (${f.audit?.errors.join('; ') || 'clean'})`)
      ctx.check(f.rowsPart === 0, `${z * 100} %: the tree's viewport holds whole rows (${f.rowsPart} px of a row cut)`)
      if (z === 1.5) {
        await ctx.panel().locator('.tree-scroll').evaluate((el) => el.scrollTo({ left: 0, top: el.scrollTop + 7 * 24 }))
        // The tree's top in the content region (at 150 % with a two-line banner the lanes fill it at scrollTop 0).
        await ctx.panel().locator('.tree-scroll').evaluate((el) => {
          const ws = el.closest('.workspace')
          ws.scrollTop += el.getBoundingClientRect().top - ws.getBoundingClientRect().top
        })
        await page.waitForTimeout(200)
        const g = await facts()
        ctx.check(g.pinCover === 'pin1', `150 %: at the tree's right edge the pinned MD row covers the rows scrolled under it (${g.pinCover})`)
      }
      // The keyboard in the tree: after Tab in and each of Home, End, ↑ × 10 and ↓ × 10, the row it is on is whole inside
      // the content region and nothing (the header, a pinned row, the view bar) lies over its middle.
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.waitForTimeout(300)
      for (let k = 0; k < 6 && !(await page.evaluate(() => document.activeElement?.tagName === 'TR')); k++) await page.keyboard.press('Tab')
      const hidden = []
      const look = async (what) => {
        await page.waitForTimeout(120)
        const r = await page.evaluate(keyRowShown)
        if (!r.ok) hidden.push(`${what}: ${r.row} ${r.rowTop}–${r.rowBottom} in ${r.region?.join('–')}${r.hit === false ? ' covered' : ''}`)
      }
      await look('Tab')
      for (const [key, n] of [
        ['Home', 1],
        ['End', 1],
        ['ArrowUp', 10],
        ['ArrowDown', 10],
      ]) {
        for (let k = 1; k <= n; k++) {
          await page.keyboard.press(key)
          await look(`${key}${n > 1 ? ` ×${k}` : ''}`)
        }
      }
      ctx.check(hidden.length === 0, `${z * 100} %: the tree row the keyboard is on stays whole in the content region and uncovered (Tab, Home, End, ↑ × 10, ↓ × 10: ${hidden.join('; ') || 'all 23'})`)
      await ctx.shot(`dashas-zoom-${z * 100}`, 'window') // Playwright's capture clips a zoomed page
      await rings(z)
    }
    await zoom(1)
    await page.waitForTimeout(500)
    await page.locator('.dx-vb .dx-now:visible').click()
  })

  await ctx.step('Dashas: Viṃśottarī to level 5', async () => {
    const grid = ctx.panel().getByRole('treegrid')
    // Drill the first mahādaśā down to level 5 through the twisties (not the auto-opened running path).
    for (let level = 1; level <= 4; level++) {
      const row = grid.locator(`tr[aria-level="${level}"][aria-expanded]`).first()
      if ((await row.getAttribute('aria-expanded')) !== 'true') await row.locator('button.twisty').click()
      await grid.locator(`tr[aria-level="${level + 1}"]`).first().waitFor()
    }
    const l5 = await grid.locator('tr[aria-level="5"]').count()
    ctx.check(l5 >= 9, `level-5 (prāṇa) rows visible: ${l5}`)
    ctx.check((await grid.locator('tr[aria-level="5"][aria-expanded]').count()) === 0, 'level 5 is the last level (not expandable)')
    const derived = await grid.locator('tr[aria-level="5"] .src.d').count()
    ctx.check(derived === l5, `level-5 rows are tagged derived (${derived} of ${l5})`)
    await grid.locator('tr[aria-level="5"]').first().click()
    await page.waitForTimeout(300)
    const f = await facts()
    ctx.check(!f.zeroDur, 'no duration reads 0y 0m 0d at level 5')
    // A row's precision is its sibling group's, one unit pair for the whole group chosen by its longest member (QA:
    // Duration precision): `2y 3m 4d` to the day, `0d 12h` when a member under a day stands among longer ones, else
    // `0h 42m`, `0m 18s` or `20s`. With the 1973 branch open to its periods of minutes, the running antardaśā's
    // pratyantardaśās still read to the day. Updated (U4-cf1): the level-5 check accepted `2h 01m` beside `42m 10s`
    // in one group; each group now names one pair.
    const groups = await page.evaluate(siblingGroups)
    const mixed = groups.filter((g) => new Set(g.durs.map(unitPair)).size !== 1 || g.durs.some((d) => unitPair(d).startsWith('?')))
    ctx.check(groups.length > 0 && mixed.length === 0, `every sibling group reads to one unit pair (${groups.length} groups${mixed.length ? `; mixed: ${mixed.map((g) => `${g.id} ${g.durs.join(', ')}`).join(' | ')}` : ''})`)
    const running = groups.filter((g) => g.level === 3 && g.running).flatMap((g) => g.durs)
    ctx.check(running.length > 0 && running.every((d) => unitPair(d) === 'ymd'), `the running antardaśā's pratyantardaśās read to the day whatever else is open (${running.join(', ')})`)
    const deep = groups.filter((g) => g.level === 5)
    ctx.check(deep.length > 0 && deep.every((g) => ['dh', 'hm', 'ms', 's'].includes(unitPair(g.durs[0]))), `the level-5 periods read to the hour or finer, one pair per group (${deep.map((g) => `${unitPair(g.durs[0])}: ${g.durs.slice(0, 4).join(', ')}`).join(' | ')})`)
    ctx.check(f.audit && f.audit.errors.length === 0 && f.thin === 0, `lanes for a focused pre-birth period: audit clean (${f.audit?.errors.join('; ') || 'clean'})`)
    await ctx.shot('dashas-vimshottari-level5')
    await ctx.verifyNoDevStrings('dashas vimshottari level 5')
    await ctx.verifyTabularNums('dashas vimshottari level 5')
    await ctx.verifyNoClipping('dashas vimshottari level 5')
    await ctx.verifyHitTargets('dashas vimshottari level 5')
    // The derivation of a prāṇa (QA: its Sūkṣmadaśā step, two instants with times, ran past the inspector and lost
    // ` 10m` of `12h 10m`): every line inside the inspector at 1440 and 1280, its terms whole, a shared date once.
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      const g = await page.evaluate(inspectorFacts)
      for (const [ok, what] of inspectorChecks(`level 5 at ${w}×${h}`, g)) ctx.check(ok, what)
      const sd = g?.eqs.find((e) => /\d\d:\d\d .*=/.test(e.text))
      // Its text as a screen reader has it: `1973-04-22 10:10 to 22:21=12h 10m` (the arrow is drawn, the = spaced by margins).
      ctx.check(!!sd && /^\d{4}-\d\d-\d\d \d\d:\d\d to (\d{4}-\d\d-\d\d )?\d\d:\d\d ?= ?\d+h \d\dm$/.test(sd.text), `level 5 at ${w}×${h}: the Sūkṣmadaśā step reads its instants and its whole length (“${sd?.text}”)`)
      if (w === 1280) await ctx.shot('dashas-vimshottari-level5-1280')
      else {
        // The other theme at 2× for the QA re-check of the derivation.
        await ctx.setTheme('parchment-dark')
        await page.waitForTimeout(300)
        await ctx.shot('dashas-vimshottari-level5-dark')
        await ctx.setTheme('parchment-light')
      }
    }
    await setWindow(ctx, W0.w, W0.h)
    // Back to the running period, so later steps see the default focus.
    await page.locator('.dx-vb .dx-now:visible').click()
  })

  await ctx.step('Dashas: Yoginī, Aṣṭottarī and Cara', async () => {
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    for (const name of ['Yoginī', 'Aṣṭottarī', 'Cara']) {
      await sys.getByRole('radio', { name, exact: true }).click()
      await ctx.panel().getByRole('treegrid', { name: `${name} periods` }).waitFor()
      await page.waitForTimeout(500)
      await top()
      const f = await facts()
      ctx.check(f.audit && f.audit.errors.length === 0 && f.thin === 0, `${name}: lanes audit clean (${f.audit?.errors.join('; ') || 'clean'})`)
      ctx.check(f.audit && f.audit.unlabeled.length === 0, `${name}: every Mahādaśā and sub-period carries its key or a run mark (${f.audit?.marks.length ? `marks ${f.audit.marks.join('; ')}` : 'no runs'}${f.audit?.unlabeled.length ? `; unlabelled ${f.audit.unlabeled.join(', ')}` : ''})`)
      ctx.check(timeScaleOk(f.deep), `${name}: the deepest lane keeps a time scale (ticks ${f.deep?.ticks.join(' ')}; dates ${f.deep?.dates.join(' ')})`)
      ctx.check(!f.zeroDur && f.rows > 0, `${name}: ${f.rows} rows, no 0y 0m 0d`)
      ctx.check(f.selected !== null && f.selectedNow, `${name}: its running period takes the focus, not the last system's (${f.selected})`)
      ctx.check(f.underPins !== null && Math.abs(f.underPins) <= 1, `${name}: the first row under the pins is whole (${f.underPins} px; scrollTop ${f.scrolled}; pins ${f.stuck?.join(' / ')})`)
      ctx.check(f.factFits !== null && f.factFits >= 16 && Math.max(...f.chipH) - Math.min(...f.chipH) <= 1, `${name}: fact line fits, each chip on one line (${f.factline}; left out: ${f.gone.join(', ') || 'none'}; heights ${f.chipH.join(' / ')})`)
      ctx.check(bottomOk(f.bottom), `${name}: the tree panel ends at the content region's bottom: ${bottomText(f.bottom)}`)
      bottoms.push([name, f.bottom?.toBar])
      const nLanes = f.gutters.length
      ctx.check(f.audit?.selected?.length === nLanes && f.selMarks?.bar === nLanes, `${name}: its focused period is marked in each of its ${nLanes} lanes (${f.audit?.selected?.join(' / ') || 'none'})`)
      const g = await page.evaluate(inspectorFacts)
      for (const [ok, what] of inspectorChecks(name, g)) ctx.check(ok, what)
      // Updated (cohfix-U4): the inspector's paths wrote a yoginī's ancestors by their graha's key (`Me › Mo › Siddhā`)
      // beside the lanes' `Me · Bhadrikā MD` and the tree's names, one period named three ways (QA cohesion). Every key
      // of the title and of Next changes is now written whole; a path that does not fit wraps between keys.
      const short = (g?.keys ?? []).filter((k) => k.text !== k.full)
      ctx.check(!!g && g.keys.length > 0 && short.length === 0 && g.keys.every((k) => !k.text.endsWith('.')), `${name}: the inspector's title and Next changes write every key whole (${short.map((k) => `${k.text} for ${k.full}`).join(', ') || `all whole: ${g?.keys.map((k) => k.text).join(' ')}`})`)
      const coh = await page.evaluate(cohesionFacts)
      for (const [ok, what] of cohesionChecks(name, coh)) ctx.check(ok, what)
      // A note names a graha as the tree beside it does (QA cohesion: `Rāhu from lagna lord` over rows reading `Ra Rahu`).
      const SPELL = { Ra: ['Rahu', 'Rāhu', 'राहु'], Ke: ['Ketu', 'केतु'] }
      const misnamed = coh.notes.flatMap((n) =>
        Object.entries(SPELL).flatMap(([k, alts]) => {
          const nm = coh.names[k]
          return nm ? alts.filter((v) => v !== nm && n.includes(v)).map((v) => `“${v}” where the tree writes “${nm}”`) : []
        }),
      )
      ctx.check(misnamed.length === 0, `${name}: the notes name Rāhu and Ketu as the tree does (${misnamed.join('; ') || `tree ${['Ra', 'Ke'].map((k) => `${k} ${coh.names[k] ?? '—'}`).join(', ')}; notes ${coh.notes.join(' | ') || 'none'}`})`)
      if (name === 'Aṣṭottarī') {
        // A known birth time: the applicability is the chart's own fact, a plain sentence with no Varies mark (the
        // unknown-time step below marks it; QA w2r U4).
        const an = await page.evaluate(ashNoteFacts)
        ctx.check(
          /^Aṣṭottarī (applies to this chart under the rule “(Rāhu|राहु) from the Lagna lord”\.|does not apply to this chart under the rule “(Rāhu|राहु) from the Lagna lord”; the periods are shown regardless\.)$/.test(an.text ?? '') && an.marks.length === 0,
          `Aṣṭottarī, a known birth time: the applicability note is the chart's plain fact, unmarked (“${an.text}”; ${an.marks.length} marks)`,
        )
      }
      if (name === 'Yoginī') {
        // The ladder's last rung is the yoginī's graha key; a two-letter cut of a name would read as another graha.
        const two = f.keys.filter(([k]) => [...new Intl.Segmenter().segment(k)].length <= 2)
        ctx.check(two.every(([k]) => GRAHA_KEYS.has(k)), `Yoginī: every short lane key is a graha key (${two.map(([k, t]) => `${k} = ${t.split(' · ')[0]}`).join(', ') || 'none needed'})`)
        // One rung per lane: never `Ju` (Dhānyā's graha) among yoginī names, nor `Bhr.` beside `Siddha`.
        ctx.check(f.laneKeys.length === 3 && f.laneKeys.every(oneRung), `Yoginī: each lane labels every segment on one rung (${f.laneKeys.map((ks) => ks.join(' ')).join(' | ')})`)
        // A zoomed lane's gutter names its period by the key the lane above draws it with (its selected label), then
        // the yoginī's name: `Me · Bhadrikā MD` where the lane above shows `Me`, `Bhadrikā MD` where it shows the name
        // or its cut (QA: Yoginī gutters).
        const gut = []
        for (const [i, lvl] of [
          [1, 'MD'],
          [2, 'AD'],
        ]) {
          const g = f.audit?.gutters?.[i] ?? ''
          const drawn = f.selLabels[i - 1]?.[0]?.[0] ?? null
          const m = /^(?:(\S+) · )?(.+) (MD|AD)$/.exec(g)
          const name = m?.[2] ?? ''
          const cut = !!drawn && drawn.endsWith('.') && name.startsWith(drawn.slice(0, -1))
          const ok = !!m && m[3] === lvl && drawn !== null && (m[1] ? m[1] === drawn && GRAHA_KEYS.has(drawn) : drawn === name || cut)
          gut.push({ ok, text: `“${g}” under “${drawn}”` })
        }
        ctx.check(gut.every((x) => x.ok), `Yoginī: each zoomed lane's gutter names the key drawn above it and the yoginī (${gut.map((x) => x.text).join(', ')})`)
        // The yoginīs' names follow the label mode wherever they are written (the tree, the gutters, the inspector, the
        // lanes), as every other name does: IAST in the IAST mode, Maṅgalā … Saṅkaṭā, and plain in the English mode.
        // Updated (INT-R): this checked IAST in whatever mode the run was in (English here) while the names ignored the
        // mode; they follow it now (U3 name rule), so each mode is checked for its own spelling, IAST first.
        const ASCII_YOGINI = '\\b(Mangala|Pingala|Dhanya|Bhramari|Bhadrika|Ulka|Siddha|Sankata)\\b'
        const IAST_YOGINI = '(Maṅgalā|Piṅgalā|Dhānyā|Bhrāmarī|Bhadrikā|Ulkā|Siddhā|Saṅkaṭā)'
        const was = await page.evaluate(async () => {
          const r = await window.jyotish.getSettings()
          if (!r.ok) throw new Error(r.error.message)
          const d = r.value.display
          return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
        })
        const scanIn = async (m, re) => {
          await ctx.setMode(m)
          await page.waitForTimeout(300)
          return page.evaluate(iastScan, re)
        }
        try {
          const ascii = await scanIn('IAST', ASCII_YOGINI)
          const marked = await page.evaluate(iastScan, IAST_YOGINI)
          ctx.check(
            ascii.visible.length === 0 && marked.visible.length > 0,
            `Yoginī, IAST mode: the yoginīs' names are written Maṅgalā … Saṅkaṭā (${marked.visible.join(', ') || 'none seen'}; without their marks: ${ascii.visible.join(', ') || 'none'})`,
          )
          await ctx.shot('dashas-yogini-iast')
          // The inspector's Next changes in view (a yoginī path of names on each row, every key whole), then back.
          const scrolled = await page.evaluate(() => {
            const h = [...document.querySelectorAll('.inspector .dx-ins .ins-h3')].find((x) => x.textContent.startsWith('Next changes'))
            let box = h?.parentElement ?? null
            while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
            if (!h || !box) return null
            const was = box.scrollTop
            box.scrollTop += h.getBoundingClientRect().top - box.getBoundingClientRect().top - 120
            return was
          })
          await page.waitForTimeout(200)
          await ctx.shot('dashas-yogini-iast-next-changes')
          if (scrolled !== null)
            await page.evaluate((was) => {
              const h = [...document.querySelectorAll('.inspector .dx-ins .ins-h3')].find((x) => x.textContent.startsWith('Next changes'))
              let box = h?.parentElement ?? null
              while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
              if (box) box.scrollTop = was
            }, scrolled)
          // Updated (cohfix-U4): English mode wrote the yoginīs without their marks (`Mangala`); names.ts now writes every
          // Sanskrit proper name in IAST in English mode too (`sanskritMode`: yoginīs, nakṣatras), so it reads as IAST.
          const plain = await scanIn('English', ASCII_YOGINI)
          const markedEn = await page.evaluate(iastScan, IAST_YOGINI)
          ctx.check(plain.visible.length === 0 && markedEn.visible.length > 0, `Yoginī, English mode: the yoginīs' names are written in IAST, as the nakṣatras are (${markedEn.visible.join(', ') || 'none seen'}; without their marks: ${plain.visible.join(', ') || 'none'})`)
        } finally {
          await ctx.setMode(was)
        }
      }
      if (name === 'Cara') ctx.check(/^birth \d{4}$/.test(f.birthMark ?? ''), `Cara: the life lane marks birth at its left edge (${f.birthMark})`)
      await ctx.shot(`dashas-${name.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}`)
      await ctx.verifyNoDevStrings(`dashas ${name}`)
      await ctx.verifyFonts(`dashas ${name}`)
    }
    await ctx.verifyNoOverflow('dashas')
    // The card's bottom edge stays put when the system changes (the reference's constant gutter).
    const bars = bottoms.map(([, v]) => v).filter((v) => typeof v === 'number')
    ctx.check(bars.length === 4 && Math.max(...bars) - Math.min(...bars) <= 0.5, `at 1440 the tree panel's bottom edge is where it was in every system (${bottoms.map(([n, v]) => `${n} ${v} px`).join(', ')} to the time bar)`)
    await sys.getByRole('radio', { name: 'Viṃśottarī', exact: true }).click()
  })

  await ctx.step('Dashas: the tree panel’s bottom in every system (1440 × 900, 1280 × 800, 1280 × 900, 200 %)', async () => {
    // QA (Tree panel bottom): a blank band of up to 27 px stood under the last row. Whole rows under the header, then
    // 4 … 7 px of surface or a band of ≥ 8 px the box runs into, where the next row fades out (bottomOk), measured in
    // each system at each size. At 200 % the view is taller than the content region (which scrolls), so the panel's
    // flush with the region's bottom is not asked there; the rest is.
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    const zoom = (z) => ctx.app.evaluate(({ BrowserWindow }, zf) => BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed()).webContents.setZoomFactor(zf), z)
    for (const [w, h, z] of [
      [1440, 900, 1],
      [1280, 800, 1],
      [1280, 900, 1],
      [1440, 900, 2],
    ]) {
      await setWindow(ctx, w, h)
      if (z !== 1) {
        await zoom(z)
        await page.waitForTimeout(700)
      }
      const seen = []
      for (const name of ['Viṃśottarī', 'Yoginī', 'Aṣṭottarī', 'Cara']) {
        await sys.getByRole('radio', { name, exact: true }).click()
        await ctx.panel().getByRole('treegrid', { name: `${name} periods` }).waitFor()
        await page.waitForTimeout(400)
        await top()
        const b = (await facts()).bottom
        const ok = z === 1 ? bottomOk(b) : bottomOk(b && { ...b, flush: 0 })
        seen.push({ ok, text: `${name}: ${bottomText(b)}` })
      }
      ctx.check(seen.every((x) => x.ok), `${w}×${h}${z === 1 ? '' : ` at ${z * 100} %`}: the tree panel's bottom in every system (${seen.map((x) => x.text).join(' | ')})`)
      if (z !== 1) {
        await zoom(1)
        await page.waitForTimeout(500)
      }
    }
    await setWindow(ctx, W0.w, W0.h)
    await sys.getByRole('radio', { name: 'Viṃśottarī', exact: true }).click()
    await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
  })

  await ctx.step('Dashas: the time bar’s → from the Yoginī explorer (the tree, the lanes and the inspector name one period)', async () => {
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    await sys.getByRole('radio', { name: 'Yoginī', exact: true }).click()
    await ctx.panel().getByRole('treegrid', { name: 'Yoginī periods' }).waitFor()
    await page.waitForTimeout(500)
    // The time bar steps through Viṃśottarī's changes: the explorer follows to the period's system.
    await page.getByRole('button', { name: 'Next daśā change' }).click()
    await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
    await page.waitForTimeout(700)
    const f = await facts()
    const path = f.insPath ?? []
    const [, mdLane, adLane] = f.gutters
    ctx.check(f.system === 'Viṃśottarī', `the system control follows to the focused period's system (${f.system})`)
    ctx.check(path.length > 0 && path.length === f.selLevel && path[path.length - 1] === f.selKey, `the tree's selected row is the inspector's period (row level ${f.selLevel} ${f.selKey}; inspector ${path.join(' › ')})`)
    ctx.check(mdLane === `${path[0]} MD` && (path.length < 2 || adLane === `${path[1]} AD`), `the lanes zoom into the same chain (${f.gutters.join(' / ')}; inspector ${path.join(' › ')})`)
    // The Pratyantar segment of the inspector's period is the one marked (QA: Lanes): the audit names its path, its key
    // has the selection's class, and its title is the period's (`… PD · from <the row's start date>`).
    const pd = f.selLabels[2] ?? []
    const from = (f.selCells?.[3] ?? '').slice(0, 10)
    ctx.check(
      path.length === 3 && f.audit?.selected?.[2] === path.join('›') && pd.length === 1 && pd[0][1].split('\n').some((t) => / PD · from /.test(t) && t.endsWith(`from ${from}`)),
      `after the time bar's → the inspector's Pratyantar is marked in the AD lane (inspector ${path.join(' › ')}; marked ${f.audit?.selected?.join(' / ') || 'none'}; key ${pd.map(([k, t]) => `“${k}” titled “${t.replace(/\n/g, ' | ')}”`).join(', ') || 'none'}; row from ${from})`,
    )
    await ctx.shot('dashas-timebar-from-yogini')
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(300)
  })

  await ctx.step('Dashas: the selection and the Yoginī gutters at 1280 × 800, dark, in IAST', async () => {
    // Shots for the QA re-check at 2× in the other theme and width: the focused period apart from the running one (the
    // time bar's →), and Yoginī's names and gutters in the IAST mode.
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    const was = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    })
    try {
      await setWindow(ctx, 1280, 800)
      await ctx.setTheme('parchment-dark')
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.getByRole('button', { name: 'Next daśā change' }).click()
      await page.waitForTimeout(600)
      await top()
      const f = await facts()
      ctx.check(f.audit?.selected?.length === 3 && f.selMarks?.bar === 3 && f.audit.errors.length === 0, `1280×800 dark: after the time bar's → the focused period is marked in each lane (${f.audit?.selected?.join(' / ')}; ${f.audit?.errors.join('; ') || 'clean'})`)
      await ctx.shot('dashas-timebar-1280-dark')
      await sys.getByRole('radio', { name: 'Yoginī', exact: true }).click()
      await ctx.panel().getByRole('treegrid', { name: 'Yoginī periods' }).waitFor()
      await ctx.setMode('IAST')
      await page.waitForTimeout(500)
      await top()
      const g = await facts()
      ctx.check(g.audit?.errors.length === 0 && /^\S+ · \S+ MD$|^\S+ MD$/.test(g.audit?.gutters?.[1] ?? ''), `1280×800 dark, IAST: Yoginī lanes audit clean, gutters ${g.audit?.gutters?.join(' / ')}`)
      const gi = await page.evaluate(inspectorFacts)
      for (const [ok, what] of inspectorChecks('1280×800 dark, IAST, Yoginī', gi)) ctx.check(ok, what)
      const shortI = (gi?.keys ?? []).filter((k) => k.text !== k.full)
      ctx.check(!!gi && shortI.every((k) => GRAHA_KEYS.has(k.text)) && gi.keys.every((k) => !k.text.endsWith('.')), `1280×800 dark, IAST, Yoginī: the inspector's paths write a yoginī whole or by her graha's key (${shortI.map((k) => `${k.text} = ${k.full}`).join(', ') || 'all whole'})`)
      await ctx.shot('dashas-yogini-iast-1280-dark')
    } finally {
      await ctx.setMode(was)
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      await sys.getByRole('radio', { name: 'Viṃśottarī', exact: true }).click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.waitForTimeout(300)
    }
  })

  await ctx.step('Dashas: a chart whose daśās have all run out (Kolkata 1863)', async () => {
    const NAME = 'E2E Kolkata 1863'
    const SHEET = '.view-birthform .bf-sheet'
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(NAME)
    await page.locator('#bf-date').fill('12 jan 1863')
    await page.locator('#bf-time').fill('6:33 am')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Kolkata', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    // Indian historical time (astro-core §4.5) may ask about the offset: keep the zone's.
    const keep = page.getByRole('button', { name: /^Keep / })
    await Promise.race([page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor(), keep.waitFor().then(() => keep.click())])
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    await ctx.openTab('Daśās')
    await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
    await ctx.panel().locator('tr[aria-selected="true"]').waitFor()
    await page.waitForTimeout(800)
    const f = await facts()
    ctx.check(f.notes.some((n) => /^No period runs now: the Viṃśottarī daśās of this chart ended on \d{4}-\d\d-\d\d \d\d:\d\d\. The last periods are shown\.$/.test(n)), `a note says the daśās have ended (${f.notes.join(' | ')})`)
    ctx.check(f.selLevel === 3 && !!f.selCells && /^past$/.test(f.selCells[7] ?? ''), `on open the last pratyantardaśā takes the focus (${f.selLevel}: ${f.selected})`)
    ctx.check(f.gutters.length === 3 && f.audit && f.audit.errors.length === 0 && f.audit.pins === 0, `the funnel lanes show the last periods, no now pin (${f.gutters.join(' / ')}; pins ${f.audit?.pins}; ${f.audit?.errors.join('; ') || 'clean'})`)
    ctx.check(!/No period/.test(f.live), `nothing is announced on open (“${f.live}”)`)
    ctx.check(f.pins[0] === '1' && f.pins[1] === '2' && f.stuck?.[0] === 28 && (f.stuck?.[1] ?? 0) >= 52, `the last MD and AD are pinned as the running ones would be (${f.pins.join(', ')}; ${f.stuck?.join(' / ')} px)`)
    // Updated (INT-R cohesion): `Times in Kolkata, offset varies` (Dashas.tsx `useTimesFact`, the zone lines' words); it
    // read `Times Kolkata local, offset varies`.
    ctx.check(f.times?.text === 'Times in Kolkata, offset varies' && /^Asia\/Kolkata: /.test(f.times?.title ?? ''), `the Times chip names the place, the zone id is its title (“${f.times?.text}”; “${f.times?.title}”)`)
    ctx.check(f.rowsPart === 0, `the tree's viewport holds whole rows (${f.rowsPart} px of a row cut)`)
    // The time bar after the last MD (q3 U4-0): no now pin clamped to the ribbon's end and no now year there (it read
    // `2026` at a 1987 end), no `+1` beside the birth MD, and the empty 24-month strip says why in a sentence.
    const tb = await page.evaluate(() => {
      const strip = document.querySelector('.tb-events svg')
      const none = document.querySelector('.tb-events .none-t')
      const sw = Number(strip?.getAttribute('width') ?? 0)
      const nb = none?.getBBox()
      return {
        pin: document.querySelectorAll('.tb-ribbon .now-pin').length,
        nowYear: [...document.querySelectorAll('.tb-ribbon .now-t')].map((t) => t.textContent),
        years: [...document.querySelectorAll('.tb-ribbon .tick-t')].map((t) => t.textContent),
        marks: [...document.querySelectorAll('.tb-ribbon .seg-more > text')].map((t) => t.lastChild?.textContent ?? ''),
        none: none?.textContent ?? '',
        fits: !!nb && nb.x >= -0.5 && nb.x + nb.width <= sw + 0.5,
        diamonds: document.querySelectorAll('.tb-events .mkg').length,
        chain: (document.querySelector('.timebar .chain-none')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }
    })
    ctx.check(
      tb.pin === 0 && tb.nowYear.length === 0 && !tb.marks.some((m) => /^\+1$/.test(m)),
      `the life ribbon has no now pin and no now year after the last MD, no \`+1\` mark (pins ${tb.pin}; years ${tb.years.join(' ')}${tb.nowYear.length ? `; now ${tb.nowYear.join(' ')}` : ''}; marks ${tb.marks.join(' ') || 'none'})`,
    )
    ctx.check(
      /^(No daśā changes: the Viṃśottarī daśās ended|No changes: the daśās ended|Daśās ended) \d{4}-\d\d-\d\d$/.test(tb.none) && tb.fits && tb.diamonds === 0,
      `the empty 24-month strip says why in one sentence inside the strip (“${tb.none}”; ${tb.fits ? 'fits' : 'cut'})`,
    )
    // Added (INT-R): the chain beside the strip states the same fact in the same tense ("Daśās end" read as if the end
    // were still to come, beside the strip's "ended" and the view note's "ended on").
    ctx.check(
      /^Daśās ended \d{4}-\d\d-\d\d$/.test(tb.chain) && tb.none.endsWith(tb.chain.slice(-10)),
      `the time bar's chain says the daśās ended, on the strip's date (“${tb.chain}”)`,
    )
    await ctx.shot('dashas-ended-kolkata-1863-timebar', page.locator('.timebar'))
    await ctx.shot('dashas-ended-kolkata-1863')
    await setWindow(ctx, 1280, 800)
    const narrow = await facts()
    ctx.check(!!narrow.age && narrow.age.over <= 0 && narrow.age.gap >= 10, `1280: ages over 100 fit the compact Age column, ≥ 10 px before Status (worst “${narrow.age?.at}” ${narrow.age?.over} px past; gap ${narrow.age?.gap} px)`)
    await ctx.shot('dashas-ended-kolkata-1863-1280')
    await setWindow(ctx, W0.w, W0.h)
    await page.getByRole('button', { name: 'Previous period at this level' }).click()
    await page.waitForTimeout(400)
    const back = await facts()
    ctx.check(back.selected !== f.selected && back.selLevel === 3 && /^Pratyantardaśā .+: \d{4}-\d\d-\d\d \d\d:\d\d to /.test(back.live), `Sibling ← moves to the previous pratyantardaśā and says it (${back.selected}; “${back.live}”)`)
    await page.getByRole('button', { name: /^Up a level/ }).click()
    await page.waitForTimeout(300)
    ctx.check((await facts()).selLevel === 2, 'Level ↑ moves to its antardaśā')
    await page.getByRole('button', { name: /^Down a level/ }).click()
    await page.waitForTimeout(300)
    ctx.check((await facts()).selLevel === 3, 'Level ↓ moves back down a level')
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(500)
    const now = await facts()
    ctx.check(now.toasts.some((t) => /^No Viṃśottarī period runs now: its daśās ended on \d{4}-\d\d-\d\d \d\d:\d\d\.$/.test(t)) && now.selected === f.selected, `Now says why, visibly (a notice: ${now.toasts.join(' | ') || 'none'}) and returns to the last period (${now.selected})`)
    await ctx.verifyNoDevStrings('dashas ended')
    // Close the temporary chart and delete it (the library step counts the saved charts), as a user would.
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    await tabs.getByRole('tab', { name: NAME }).locator('.tab-x').click()
    await ctx.home()
    const row = page.locator('.view-library .chart-list li', { hasText: NAME })
    await row.locator('.lm').click({ button: 'right' })
    await page.getByRole('menu', { name: `Actions for ${NAME}` }).getByRole('menuitem', { name: 'Delete…' }).click()
    await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
    await row.waitFor({ state: 'detached' })
    await tabs.getByRole('tab', { name: 'E2E Chennai 1980', exact: true }).click()
    await page.locator('.viewbar').waitFor()
    await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
    await ctx.openTab('Daśās')
    await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  await ctx.step('Dashas: an unknown birth time lists its seeds and draws no periods until one is picked (UX-011)', async () => {
    // New Delhi 2025-10-08, time unknown (vector E15-V02: the Moon in Revatī, Aśvinī and Bharaṇī that day, so three
    // Viṃśottarī and Yoginī seeds; one Aṣṭottarī seed, its Rāhu group wrapping 0°). A past day, so a picked seed's
    // tree has a running period now.
    const UT = 'E2E Delhi UT'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(UT)
    await page.locator('#bf-date').fill('8 oct 2025')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('New Delhi', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    // The elevation left blank (QA U4-f2 blocker: a place of unknown elevation saves `elevation: null`, which the
    // explorer's sub-period request sent as is, and the bridge refused: every lazy twisty failed). Sea level is used.
    await page.locator(SHEET).locator('.bf-more button[aria-controls="bf-details"]').click()
    await page.locator('#bf-elev').fill('')
    await page.locator('#bf-elev').blur()
    const elevEcho = (await page.locator('#bf-elev-echo').innerText()).replace(/\s+/g, ' ').trim()
    ctx.check(/sea level used$/.test(elevEcho), `the elevation left blank: “${elevEcho}”`)
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
    /** In the page: the chooser's seeds, what the view draws, its view bar and notes. */
    const seen = () =>
      page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
        const svg = panel?.querySelector('.view-dashas svg.tl[data-lanes]')
        return {
          choosing: !!panel?.querySelector('.view-dashas.dx-choosing'),
          cands: [...(panel?.querySelectorAll('.dx-cand') ?? [])].map((b) => ({
            id: b.dataset.cand,
            key: t(b.querySelector('.k')),
            text: t(b),
            basis: t(b.querySelector('.basis')),
            md1: t(b.querySelector('.md1')),
            working: !!b.querySelector('.nowtag'),
            h: Math.round(b.getBoundingClientRect().height),
          })),
          why: t(panel?.querySelector('.dx-why')),
          trees: panel?.querySelectorAll('[role="treegrid"]').length ?? 0,
          lanes: panel?.querySelectorAll('svg.tl').length ?? 0,
          audit: svg ? JSON.parse(svg.getAttribute('data-lanes')) : null,
          firstMd: t(panel?.querySelector('[role="treegrid"] tbody tr[aria-level="1"] td b')),
          rows: panel?.querySelectorAll('[role="treegrid"] tbody tr').length ?? 0,
          notes: [...(panel?.querySelectorAll('.dx-notes li') ?? [])].map(t),
          // The view bar of the shown view only: every open chart keeps its views mounted, their bars hidden.
          seed: t([...document.querySelectorAll('.dx-vb .dx-seed')].find((e) => e.getClientRects().length > 0)),
          keys: [...document.querySelectorAll('.dx-vb .kcap-btn')].filter((e) => e.getClientRects().length > 0).length,
          over: panel ? [...panel.querySelectorAll('.dx-cand > span, .dx-cand > b')].filter((e) => e.scrollWidth > e.clientWidth + 0.5).map(t) : [],
        }
      })
    /**
     * In the page: what the rest of the screen says about the pick (QA U4-q1: the inspector's empty state pointed at a
     * tree and keys the chooser does not draw, and the time bar asked for a pick already made). The inspector's no-focus
     * hint (null while something is in focus), and the time bar's unknown-time chain: its second line, its title,
     * whether it is the button to the Daśā view, and any of its lines wider than its box or past the chain's column.
     */
    const aside = () =>
      page.evaluate(() => {
        const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
        const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
        const well = ins?.querySelector('.empty-well')
        const col = document.querySelector('.timebar .chain')
        const unk = col?.querySelector('.chain-unk')
        const right = col ? col.getBoundingClientRect().right : 0
        return {
          hint: well ? t(well.querySelector('p')) : null,
          chain: unk ? t(unk.querySelector('.cu-2')) : null,
          title: unk?.getAttribute('title') ?? '',
          button: unk?.tagName === 'BUTTON',
          cut: unk ? [...unk.querySelectorAll(':scope > span')].filter((e) => e.scrollWidth > e.clientWidth + 0.5 || e.getBoundingClientRect().right > right + 0.5).map(t) : [],
        }
      })
    /** The inspector's empty state over the chooser, and over a system with no seeds (model/dashaCandidates `dashaChooserHint`). */
    const PICK_HINT = 'Pick a seed to draw its periods; then select a period in the tree.'
    const NO_SEED_HINT = 'While the birth time is unknown this system has no periods to draw. Choose another daśā system in the view bar.'
    /**
     * The time bar's line once a Viṃśottarī seed is picked, and its title (model/dashaCandidates `pickedSeedChain`).
     * Updated (W10; INT-R residue: `Seed Sa picked · periods in Daśā` beside the view's own Aṣṭottarī `Seed रा` said
     * nothing of whose each seed was): the line names the seed's system.
     */
    const seedChainLine = (key) => `Viṃśottarī seed ${key} · periods in Daśā`
    const seedChainTitle = (name, at, of, working) =>
      `Birth time unknown: the Daśā view draws seed ${name}, one of ${of} Viṃśottarī seeds, for a birth at ${at}, ${working ? 'the working moment' : 'the middle of its span'}. Open the Daśā view to read its periods or to pick another seed.`
    /** In the page: the words of an element's lines, by their line box (its last line's words). */
    const lastLine = (sel) =>
      page.evaluate((sel) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const el = panel?.querySelector(sel)
        if (!el) return null
        const words = []
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const re = /\S+/g
          for (let m = re.exec(n.textContent); m; m = re.exec(n.textContent)) {
            const r = document.createRange()
            r.setStart(n, m.index)
            r.setEnd(n, m.index + m[0].length)
            const b = r.getClientRects()[0]
            if (b) words.push({ w: m[0], top: Math.round(b.top) })
          }
        }
        const tops = [...new Set(words.map((x) => x.top))].sort((a, b) => a - b)
        return { lines: tops.length, last: words.filter((x) => x.top === tops[tops.length - 1]).map((x) => x.w) }
      }, sel)
    /** In the page: the inspector's focus, its Starts and Ends, its derivation, and the selected row's Start and End. */
    const inspected = () =>
      page.evaluate(() => {
        const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
        const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
        const kv = Object.fromEntries([...(ins?.querySelectorAll('.ins-kv dt') ?? [])].map((dt) => [t(dt), t(dt.nextElementSibling?.querySelector('.num'))]))
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const heads = [...(panel?.querySelectorAll('[role="treegrid"] thead th') ?? [])].map(t)
        const row = panel?.querySelector('[role="treegrid"] tbody tr[aria-selected="true"]')
        const cell = (h) => t(row?.children[heads.indexOf(h)])
        return {
          focus: t(ins?.querySelector('.ins-h .v')),
          title: t(ins?.querySelector('.ins-title')),
          starts: kv.Starts ?? '',
          ends: kv.Ends ?? '',
          steps: ins?.querySelectorAll('ol.why > li').length ?? 0,
          seed: ins?.querySelector('.ins-seed') ? t(ins.querySelector('.ins-seed')) : null,
          row: row ? { start: cell('Start'), end: cell('End'), period: t(row.children[0]) } : null,
        }
      })
    /**
     * In the page: the Lord natal cell of every Candra row of the tree: its visible text (the words for a screen reader
     * left out), its title, the note it says to a screen reader (its own `.visually-hidden` after the value), and the
     * shared Varies mark over an open sign (W16: `.vy`, its title, its `, varies with birth time`), null when certain.
     */
    const moonCells = () =>
      page.evaluate(() => {
        const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const heads = [...(panel?.querySelectorAll('[role="treegrid"] thead th') ?? [])].map(t)
        const k = heads.indexOf('Lord natal')
        return [...(panel?.querySelectorAll('[role="treegrid"] tbody tr') ?? [])]
          .filter((r) => t(r.querySelector('td b')) === 'Mo')
          .map((r) => {
            const c = r.children[k]
            const shown = c?.cloneNode(true)
            shown?.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            const vy = c?.querySelector(':scope > .vy')
            // The graha's name as the row writes it in the label mode (`Candra`, `Moon`), which the cell's words use.
            return {
              name: t(r.querySelector('td [data-part="n"]')),
              text: t(shown),
              title: c?.getAttribute('title') ?? '',
              sr: t(c?.querySelector(':scope > .visually-hidden')),
              mark: vy ? { title: vy.getAttribute('title') ?? '', sr: t(vy.querySelector('.visually-hidden')) } : null,
            }
          })
      })
    /**
     * In the page: the inspector's title, its Between the lords (per pair: the count, whether it is marked open and its
     * title; per row its words and open marks; the star lords' halves) and its Candra row of Lords in the natal chart (the
     * sign and the degree, each with its mark and title).
     */
    const moonInspector = () =>
      page.evaluate(() => {
        const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
        const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
        const sec = (h) => [...(ins?.querySelectorAll('.ins-sec') ?? [])].find((s) => t(s.querySelector('.ins-h3')).startsWith(h))
        const pairs = [...(sec('Between the lords')?.querySelectorAll('.pair') ?? [])].map((p) => {
          const nm = p.querySelector('.pr-nm')
          return {
            keys: [...p.querySelectorAll('.pr-h > b')].map(t),
            count: t(nm),
            countOpen: !!nm?.closest('.vy'),
            countTitle: nm?.parentElement?.getAttribute('title') ?? '',
            // The room between the count's box and its name (the header's 6 px gap, open or certain).
            gap: nm?.nextElementSibling ? nm.nextElementSibling.getBoundingClientRect().left - nm.getBoundingClientRect().right : null,
            rows: [...p.querySelectorAll('.pr-r')].map((r) => ({ label: t(r.querySelector(':scope > .t3')), halves: [...r.querySelectorAll('.hv > .nw')].map((h) => ({ text: t(h), open: !!h.querySelector('.vy'), title: h.firstElementChild?.getAttribute('title') ?? '' })) })),
          }
        })
        /** A row of Lords in the natal chart: its sign, degree and bhāva (each with its mark and title; a fact certain
         * under the seed though the day leaves it open is plain in `.fx`, its title naming the seed), its houses owned
         * (`.t3 > .ow`: the visible text, its mark's title), its state tags (each tag's own mark and title, the one a
         * pointer reads), and the title of every open mark in it. A plain degree certain all day is bare text (no
         * element of its own), so the degree and the bhāva are found by their text, not by their place. */
        const lordRow = (r) => {
          const num = r.querySelector(':scope > .num')
          const kids = [...(num?.children ?? [])]
          const sign = kids[0]
          const deg = kids.find((e) => /°/.test(e.textContent ?? ''))
          const bhava = kids.find((e) => /^H/.test((e.textContent ?? '').trim()))
          // What is seen of a mark (its `, varies with birth time` for a screen reader left out).
          const seen = (e) => {
            const c = e?.cloneNode(true)
            c?.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
            return t(c)
          }
          const ow = r.querySelector(':scope > .t3 > .ow')
          const owns = ow?.querySelector(':scope > .vy')
          return {
            sign: seen(sign),
            signOpen: sign?.classList.contains('vy') ?? false,
            signTitle: sign?.getAttribute('title') ?? '',
            deg: /\d+°\d+′/.exec(seen(num))?.[0] ?? '',
            degOpen: deg?.classList.contains('vy') ?? false,
            degFixed: deg?.classList.contains('fx') ?? false,
            degTitle: deg?.getAttribute('title') ?? '',
            bhava: /^H(\d+)/.exec(t(bhava))?.[1] ?? '',
            bhavaOpen: bhava?.classList.contains('vy') ?? false,
            bhavaTitle: bhava?.getAttribute('title') ?? '',
            owns: seen(ow).replace(/^owns /, ''),
            ownsOpen: !!owns,
            ownsTitle: owns?.getAttribute('title') ?? '',
            tags: [...r.querySelectorAll(':scope > .rt [data-tag]')].map((e) => ({ key: e.dataset.tag, open: e.classList.contains('vy'), title: e.getAttribute('title') ?? '' })),
            // The state's own words where a tag it does not show may come at another birth time (the Grahas table's
            // State cell's): its title, what it says to a screen reader, and the box a pointer finds it in.
            stateTitle: r.querySelector(':scope > .rt')?.getAttribute('title') ?? null,
            stateSr: t(r.querySelector(':scope > .rt > .sr-text')) || null,
            stateBox: (() => {
              const b = r.querySelector(':scope > .rt')?.getBoundingClientRect()
              return b ? { w: Math.round(b.width * 100) / 100, h: Math.round(b.height * 100) / 100 } : null
            })(),
            // No mark wraps a group of tags (W14: each tag carries its own).
            groupMark: !!r.querySelector(':scope > .rt > .vy:not(.tag)'),
            titles: [...r.querySelectorAll('.vy:not(.tag)')].map((e) => e.getAttribute('title') ?? ''),
          }
        }
        const rows = Object.fromEntries([...(sec('Lords in the natal chart')?.querySelectorAll('.lord-r') ?? [])].map((r) => [t(r.querySelector(':scope > b')), lordRow(r)]))
        return { title: t(ins?.querySelector('.ins-title')), pairs, moon: rows.Mo ?? null, lords: rows }
      })
    const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
    try {
      const eng = await page.evaluate(async (name) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
        const f = await api.loadChart(id)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc, opts: { sensitivity: false } })
        if (!r.ok) return null
        const u = r.value.unknownTime
        // The Aṣṭottarī flag of the working chart (the one seed's tree is the chart's own) and whether the engine lists it
        // open: `dashas.ashtottari.applicable` (W14), else the tree's own key (unknown-time UT-6.1 item 3).
        const ash = { applicable: r.value.dashas.ashtottari.applicable, open: ['dashas.ashtottari.applicable', 'dashas.ashtottari'].some((k) => r.value.indeterminate?.includes(k)) }
        return { cands: u.dashaCandidates.map((c) => ({ system: c.system, lord: String(c.seedLord) })), unavailable: u.unavailable.map((x) => x.system), elevation: f.value.input.place.elevation, ash }
      }, UT)
      ctx.check(!!eng && eng.unavailable.join(',') === 'chara', `the engine offers no Cara seed for an unknown time (${eng?.unavailable.join(', ')})`)
      ctx.check(eng?.elevation === null, `the chart is saved with its elevation unknown (${JSON.stringify(eng?.elevation)})`)
      await ctx.openTab('Daśās')
      await ctx.panel().locator('.view-dashas.dx-choosing').waitFor()
      // The time bar is always Viṃśottarī: before a pick it offers that system's seeds, whichever system the view shows.
      const vimSeeds = (eng?.cands ?? []).filter((x) => x.system === 'vimshottari').length
      const inviteLine = `${vimSeeds} Viṃśottarī seeds · pick one in Daśā`
      for (const [label, id] of [
        ['Viṃśottarī', 'vimshottari'],
        ['Yoginī', 'yogini'],
        ['Aṣṭottarī', 'ashtottari'],
      ]) {
        await sys.getByRole('radio', { name: label }).check()
        await page.waitForTimeout(300)
        const c = await seen()
        const want = (eng?.cands ?? []).filter((x) => x.system === id)
        const max = id === 'ashtottari' ? 2 : 3
        ctx.check(
          c.choosing && c.cands.length === want.length && want.length >= 1 && want.length <= max && c.cands.every((x, i) => x.id?.startsWith(`${id}:${want[i].lord}@`)),
          `${label}: the chooser lists the engine's ${want.length} seed${want.length === 1 ? '' : 's'} (${c.cands.map((x) => x.text).join(' | ')})`,
        )
        ctx.check(c.trees === 0 && c.lanes === 0 && c.keys === 0, `${label}: no tree, no lanes and no Sibling / Level keys before a seed is picked (${c.trees} trees, ${c.lanes} lanes, ${c.keys} keys)`)
        // QA U4-q1: so the inspector's empty state is the chooser's, never the explorer's “Select a period in the tree, or
        // start from Now and step with the Sibling and Level keys”, whose tree, Now and keys are not on screen.
        const a = await aside()
        ctx.check(a.hint === PICK_HINT, `${label}: the inspector's empty state asks for a seed, as the chooser does (“${a.hint}”)`)
        ctx.check(a.button && a.chain === inviteLine, `${label}: the time bar offers the Viṃśottarī seeds, none picked yet (“${a.chain}”)`)
        ctx.check(c.cands.filter((x) => x.working).length === 1, `${label}: the seed holding the working moment is marked (${c.cands.filter((x) => x.working).map((x) => x.key).join(', ')})`)
        ctx.check(
          c.cands.every((x) => /^the Moon in \S.* · (until \d\d:\d\d|\d\d:\d\d–\d\d:\d\d|from \d\d:\d\d|all day)$/.test(x.basis) && /^, the first mahādaśā ends \d{4}-\d\d-\d\d – \d{4}-\d\d-\d\d$/.test(x.md1)),
          `${label}: each seed gives its basis (the Moon's nakṣatras over its span) and its first MD's end over that span (${c.cands.map((x) => `${x.basis} ${x.md1}`).join(' | ')})`,
        )
        ctx.check(c.over.length === 0 && c.cands.every((x) => x.h <= 40), `${label}: each seed is one line, nothing cut (${c.over.join('; ') || 'whole'}; heights ${c.cands.map((x) => x.h).join(' / ')} px)`)
        // E15-V02's seeds, in time order (the vector's lords: Me Ke Ve; Ulka Bhramari Bhadrika; Ra all day).
        if (id === 'vimshottari') ctx.check(c.cands.map((x) => x.key).join(',') === 'Me,Ke,Ve' && c.cands[1]?.working === true, `Viṃśottarī: Budha, Ketu and Śukra, the lords of Revatī, Aśvinī and Bharaṇī, Ketu's span holding the working moment (E15-V02: ${c.cands.map((x) => x.key).join(', ')})`)
        // A yoginī's key is her graha's short key, as the lanes and the path give her (Ulkā Śani, Bhrāmarī Maṅgala, Bhadrikā Budha).
        if (id === 'yogini') ctx.check(c.cands.map((x) => x.key).join(',') === 'Sa,Ma,Me' && c.cands.every((x) => / \(.+\) · \d+ y/.test(x.text)), `Yoginī: each seed keyed by her graha, named with it (${c.cands.map((x) => x.key).join(', ')})`)
        if (id === 'ashtottari') ctx.check(c.cands.length === 1 && / · all day$/.test(c.cands[0].basis) && c.cands[0].working && /the Moon gives 1 seed/.test(c.why) && !/is open/.test(c.why), `Aṣṭottarī: one seed all day, still picked before its periods are drawn, and the reason says the seed is not open (“${c.cands[0]?.basis}”; “${c.why}”)`)
      }
      await sys.getByRole('radio', { name: 'Cara' }).check()
      await page.waitForTimeout(300)
      const cara = await seen()
      // Updated (Cohesion #23): the reason wrote the lower-case `the lagna sign`; the Lagna is written as the proper term
      // every other surface uses (`Lagna Karka 19°24′`), so the check now requires `the Lagna sign`.
      ctx.check(cara.cands.length === 0 && cara.trees === 0 && cara.lanes === 0 && /Cara starts from the Lagna sign.*no Cara periods to draw/.test(cara.why), `Cara: no seeds and no periods, and it says why (“${cara.why}”)`)
      const caraAside = await aside()
      ctx.check(caraAside.hint === NO_SEED_HINT, `Cara: the inspector's empty state sends the reader to another system, not to a tree (“${caraAside.hint}”)`)
      await sys.getByRole('radio', { name: 'Viṃśottarī' }).check()
      await page.waitForTimeout(300)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.waitForTimeout(200)
          const c = await seen()
          ctx.check(c.over.length === 0, `${w}×${h} ${theme}: the chooser's seeds are whole (${c.over.join('; ') || 'whole'})`)
          // QA U4-f2: at 1280 the reason's last line held one word (`pick.`); it wraps with no orphan (text-wrap: pretty).
          const why = await lastLine('.dx-why')
          ctx.check(!!why && (why.lines === 1 || why.last.length >= 2), `${w}×${h} ${theme}: the chooser's reason ends on more than one word (${why?.lines} lines; last “${why?.last.join(' ')}”)`)
          const a = await aside()
          ctx.check(a.hint === PICK_HINT && a.chain === inviteLine && a.cut.length === 0, `${w}×${h} ${theme}: beside the chooser the inspector asks for a seed and the time bar offers them, whole (“${a.hint}”; “${a.chain}”${a.cut.length ? `; cut: ${a.cut.join(' | ')}` : ''})`)
          await ctx.shot(`dashas-unknown-chooser-${w}-${theme.replace('parchment-', '')}`)
        }
        await ctx.verifyNoOverflow(`dashas unknown-time chooser ${w}`)
        await ctx.verifyNoClipping(`dashas unknown-time chooser ${w}`)
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      // Pick a seed away from the working moment: its tree is a birth at the middle of its span.
      const first = (await seen()).cands.find((x) => !x.working)
      await ctx.panel().locator(`.dx-cand[data-cand="${first.id}"]`).click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      await ctx.panel().locator('tr[aria-selected="true"]').waitFor()
      await page.waitForTimeout(600)
      const picked = await seen()
      ctx.check(!picked.choosing && picked.rows > 0 && picked.lanes === 1 && !!picked.audit && picked.audit.errors.length === 0, `a picked seed draws its lanes and tree (${picked.rows} rows; lanes ${picked.audit?.errors.join('; ') || 'clean'})`)
      ctx.check(picked.notes.some((n) => /^The birth time is unknown\. Seed picked: .+, the Moon in .+\. These periods are for a birth at \d{4}-\d\d-\d\d \d\d:\d\d, the middle of that span; over that span the first mahādaśā ends between \d{4}-\d\d-\d\d and \d{4}-\d\d-\d\d\.$/.test(n)), `the note names the seed, the birth its periods assume and the first MD's end over the span (${picked.notes.join(' | ')})`)
      ctx.check(picked.seed === `Seed ${first.key}` && picked.keys === 4, `the view bar names the seed and has its Sibling / Level keys (“${picked.seed}”, ${picked.keys} keys)`)
      // W16: a Viṃśottarī seed is one nakṣatra's span (Budha: Revatī), so the Seed chip's nakṣatra is certain, plain.
      // W8, W14 (QA w2r finU4-q1): its elapsed share and Birth balance move over that span (93.10 % to 100 %, 1y 2m to
      // 0d, the first MD ending between 2025-10-08 and 2026-12-09), so each is in the shared Varies mark.
      for (const [ok, what] of await seedChipChecks(page, `seed ${first.key}`, false, undefined, true)) ctx.check(ok, what)
      // The seed and the birth its periods assume, as the view's note names them (the inspector and the time bar say the same).
      const pickedName = picked.notes.map((n) => /Seed picked: (.+?), the Moon in /.exec(n)?.[1]).find(Boolean)
      const pickedAt = picked.notes.map((n) => /These periods are for a birth at (\d{4}-\d\d-\d\d \d\d:\d\d), the middle of that span/.exec(n)?.[1]).find(Boolean)
      // QA U4-q1: the time bar's chain follows the pick (components/Dasha `usePickedSeedChain`): it names the seed the view
      // draws and the birth its periods assume, and no longer asks for the pick the view has made (`pick one in Daśā`).
      const pickedLine = seedChainLine(first.key)
      const pickedTitle = seedChainTitle(pickedName, pickedAt, vimSeeds, false)
      const pa = await aside()
      ctx.check(
        !!pickedName && !!pickedAt && pa.button && pa.chain === pickedLine && pa.title === pickedTitle,
        `the time bar names the picked seed and no longer asks for a pick (“${pa.chain}”; title “${pa.title}”)`,
      )
      // QA U4-f2: the Seed control reads as the view bar's chooser (`Scheme Parāśara ⌄`): a chevron, a name that says
      // what it does.
      const seedBtn = await page.evaluate(() => {
        const b = [...document.querySelectorAll('.dx-vb .dx-seed')].find((e) => e.getClientRects().length > 0)
        return b ? { tag: b.tagName, icon: !!b.querySelector('svg'), name: b.getAttribute('aria-label') ?? '', cursor: getComputedStyle(b).cursor } : null
      })
      ctx.check(seedBtn?.tag === 'BUTTON' && seedBtn.icon && seedBtn.name === `Seed ${first.key}: choose another seed`, `the Seed control is a button with its chevron, named for what it does (“${seedBtn?.name}”)`)
      // QA U4-f2: the inspector discusses the picked seed's period (it read `Focus None`), dated as the tree dates it.
      const ins = await inspected()
      ctx.check(ins.focus === 'Period' && !!ins.row && ins.starts === ins.row.start && ins.ends === ins.row.end && ins.steps > 0, `a picked seed's selected period is in the inspector, its Starts and Ends the row's, with its derivation (Focus ${ins.focus}; ${ins.starts} – ${ins.ends} vs ${ins.row?.start} – ${ins.row?.end}; ${ins.steps} steps)`)
      // The blank elevation: the seed's sub-periods load through the bridge (a pratyantardaśā row, no failed twisty).
      const ad = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="2"]').first()
      if (!(await ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="3"]').count())) await ad.locator('button.twisty').click()
      await ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="3"]').first().waitFor({ timeout: 5000 }).catch(() => {})
      const lazy = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        return { pd: panel?.querySelectorAll('[role="treegrid"] tbody tr[aria-level="3"]').length ?? 0, failed: panel?.querySelectorAll('button.twisty.failed').length ?? 0 }
      })
      ctx.check(lazy.pd > 0 && lazy.failed === 0, `elevation unknown: the picked seed's sub-periods load (${lazy.pd} pratyantardaśā rows, ${lazy.failed} failed)`)
      // W10 (updated, QA U4 pass f2): the Moon changes sign that day (Mīna to Meṣa at 01:28), but seed Budha holds it to
      // Revatī, wholly in Mīna, so every Candra row's Lord natal reads Pi, certain, with the seed in its title and to a
      // screen reader. It read `—`, titled with the day's two signs (QA U4-f2's check of an open sign, which the pick had
      // settled); the open form is checked under the Aṣṭottarī seed below, whose group holds both signs.
      const budhaMoon = await moonCells()
      const BUDHA_MOON = `With seed ${pickedName} picked: the Moon in Revatī (Pi) until 01:28.`
      ctx.check(
        first.key === 'Me' && budhaMoon.length > 0 && budhaMoon.every((c) => c.text === 'Pi' && c.mark === null && c.title === `${BUDHA_MOON} Its bhāva depends on the birth time.` && c.sr === `, ${c.title}`),
        `seed ${pickedName}'s Candra rows read the sign its span fixes, Pi, saying why (${budhaMoon.length} rows: ${budhaMoon.map((c) => `${c.text} “${c.title}”`).join(' | ')})`,
      )
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          await top()
          const f = await facts()
          ctx.check(f.audit && f.audit.errors.length === 0 && f.rowsPart === 0, `${w}×${h} ${theme}, picked seed: lanes audit clean, whole rows (${f.audit?.errors.join('; ') || 'clean'}; ${f.rowsPart} px cut)`)
          const a = await aside()
          ctx.check(a.chain === pickedLine && a.cut.length === 0, `${w}×${h} ${theme}, picked seed: the time bar names it, its lines whole (“${a.chain}”${a.cut.length ? `; cut: ${a.cut.join(' | ')}` : ''})`)
          for (const [ok, what] of await seedChipChecks(page, `${w}×${h} ${theme}, seed ${first.key}`, false, undefined, true)) ctx.check(ok, what)
          await ctx.shot(`dashas-unknown-picked-${w}-${theme.replace('parchment-', '')}`)
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      // Another row of the seed's tree (after the shots, which keep the running period in the inspector).
      const other = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="1"]:not([aria-selected="true"])').first()
      await other.click()
      await page.waitForTimeout(300)
      const ins2 = await inspected()
      ctx.check(ins2.focus === 'Period' && !!ins2.row && ins2.row.period !== ins.row?.period && ins2.starts === ins2.row.start && ins2.ends === ins2.row.end, `another row of the seed's tree moves the inspector with it (${ins2.title}: ${ins2.starts} – ${ins2.ends})`)
      // QA: a seed's period stays in the tab's focus in every section, while the note naming the seed is the Daśā view's;
      // the inspector read `Ke › Ve › Ve NOW · Starts 2026-10-06 …` in Overview as if those were the chart's daśā dates.
      // It names the seed and the birth its dates assume, as the note does, in the Daśā view and in Overview alike.
      const seedLine = `Birth time unknown. Seed ${pickedName}: these periods are for a birth at ${pickedAt}, the middle of its span.`
      ctx.check(!!pickedName && !!pickedAt && ins2.seed === seedLine, `the inspector names the seed whose birth the period's dates assume (“${ins2.seed}”)`)
      // W10: a Candra period of seed Budha's tree. Its pair with the lord above it counts from the Moon's Mīna and names
      // its star lord Revatī (Budha), both certain, the seed in their titles; Lords in the natal chart reads Candra in Pi,
      // certain, its degree the seed's birth's (open, in Revatī: 26°40′ or more). Never the working moment's Moon in
      // Aśvinī (Ketu), counted from Meṣa and marked open (QA: the pick had ruled it out).
      const moPd = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="3"]').filter({ has: page.locator('td b', { hasText: /^Mo$/ }) }).first()
      await moPd.click()
      await page.waitForTimeout(300)
      const SIGN_CODES = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
      const natalOf = (key) =>
        page.evaluate((key) => {
          const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const heads = [...(panel?.querySelectorAll('[role="treegrid"] thead th') ?? [])].map(t)
          const row = [...(panel?.querySelectorAll('[role="treegrid"] tbody tr') ?? [])].find((r) => t(r.querySelector('td b')) === key)
          return t(row?.children[heads.indexOf('Lord natal')]).slice(0, 2)
        }, key)
      const mi = await moonInspector()
      const moPair = mi.pairs.find((x) => x.keys[0] === 'Mo')
      const partner = moPair?.keys[1]
      const ps = SIGN_CODES.indexOf(partner ? await natalOf(partner) : '')
      const wantCount = ps < 0 ? null : `${((11 - ps + 12) % 12) + 1}/${((ps - 11 + 12) % 12) + 1}`
      const star = moPair?.rows.find((r) => r.label === 'star lords')?.halves.find((h) => h.text.startsWith('Mo '))
      ctx.check(
        !!moPair && moPair.count === wantCount && !moPair.countOpen && moPair.countTitle === BUDHA_MOON && moPair.gap !== null && moPair.gap >= 5.5 && !moPair.rows.some((r) => r.label === 'compound' && r.halves.some((h) => h.open)),
        `seed Budha, ${mi.title}: the count from ${partner} reads from the Moon's Mīna, certain, its name 6 px from its box (${moPair?.count} vs ${wantCount}; ${moPair?.countOpen ? 'marked open' : 'unmarked'}; “${moPair?.countTitle}”; gap ${moPair?.gap?.toFixed(1)} px)`,
      )
      ctx.check(
        !!star && star.text === 'Mo in Revatī (Me)' && !star.open && star.title === BUDHA_MOON && !mi.pairs.some((x) => x.rows.some((r) => r.halves.some((h) => /Aśvinī/.test(h.text)))),
        `seed Budha: the Moon's star lord is Revatī's, certain (“${star?.text}”, ${star?.open ? 'marked open' : 'unmarked'}, “${star?.title}”)`,
      )
      const moDeg = /^(\d+)°(\d+)′/.exec(mi.moon?.deg ?? '')
      ctx.check(
        !!mi.moon && mi.moon.sign === 'Pi' && !mi.moon.signOpen && mi.moon.signTitle === BUDHA_MOON && mi.moon.degOpen && mi.moon.degTitle === `The birth time is unknown: this is the value for a birth at ${pickedAt}, the birth these periods assume, and it changes with the birth time.` && !!moDeg && Number(moDeg[1]) * 60 + Number(moDeg[2]) >= 26 * 60 + 40,
        `seed Budha: Lords in the natal chart reads Candra in Pi, certain, its degree the seed's birth's (${JSON.stringify(mi.moon)})`,
      )
      // QA w2r #8: the rest of Candra's row is the seed's birth's too, never the working moment's houses beside the seed's
      // sign (it read `Pi 29°32′ · H5 owns 8` with no Vg). The engine's chart of a birth at the seed's instant (the
      // explorer's candidate birth, model/dashaCandidates `candidateInput`), and hand-worked from pyswisseph (Lahiri): the
      // Lagna at 00:44 is Karka (97.30°; Dhanus, 244.12°, at the 12:00 working moment), so Mīna is the 9th and Karka the
      // 1st; the Moon at 359.54° is in Revatī's last pāda, navāṃśa Mīna: vargottama. The bhāva and the houses owned open,
      // as the seed's birth's (the span moves the Lagna); the vargottama certain over the span (below).
      // QA w2r U4-q1 (shots 73-79): so is every other row of the card, one birth per card. It read `Ke Le · H9` and `Ve Le
      // · H9 owns 6, 11` (the working moment's Dhanus Lagna) beside `Mo Pi · H9 owns 1` (the seed's Karka Lagna): at
      // 00:44 Leo is the 2nd (pyswisseph: Ketu 142.46°, Śukra 148.24°) and Śukra owns the 4th and 11th.
      const seedFacts = await page.evaluate(
        async ({ name, at }) => {
          const api = window.jyotish
          const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
          const f = await api.loadChart(id)
          const st = await api.getSettings()
          const work = await api.computeChart({ input: f.value.input, settings: st.value.calc, opts: { sensitivity: false } })
          const [, y, mon, d, h, min] = /^(\d+)-(\d+)-(\d+) (\d+):(\d+)$/.exec(at).map(Number)
          const zoned = f.value.input.timeMode === 'zone' || f.value.input.timeMode === 'ishtakala'
          const input = {
            ...f.value.input,
            timeKnown: true,
            timeMode: f.value.input.timeMode === 'ishtakala' ? 'zone' : f.value.input.timeMode,
            dateTime: { year: y, month: mon, day: d, hour: h, minute: min, second: 0 },
            offsetChoice: zoned ? { offsetMinutes: work.value.time.offsetMinutes } : (f.value.input.offsetChoice ?? null),
          }
          delete input.ishtakala
          delete input.pinnedResolution
          const r = await api.computeChart({ input, settings: st.value.calc, opts: { sensitivity: false } })
          if (!r.ok || !work.ok) return null
          // Each graha's own signs (the classical table, 0 = Meṣa): the houses it owns are their places from the Lagna.
          const OWN = { Su: [4], Mo: [3], Ma: [0, 7], Me: [2, 5], Ju: [8, 11], Ve: [1, 6], Sa: [9, 10], Ra: [], Ke: [] }
          const lord = (c, p) => ({
            bhava: String(c.houses.houseOf[p]),
            owns:
              OWN[p]
                .map((x) => c.houses.wholeSign.cuspSigns.indexOf(x) + 1)
                .sort((a, b) => a - b)
                .join(', ') || '—',
            vg: c.vargas.vargottama.D9?.[p] === true,
          })
          const facts = (c) => lord(c, 'Mo')
          const all = (c) => Object.fromEntries(Object.keys(OWN).map((p) => [p, lord(c, p)]))
          // The engine's facts over seed Budha's span (unknown-time UT-6.4: the candidate's own keys and arcs) beside the
          // day's: which Moon keys each lists, and Ketu's arc ends.
          const ut = work.value.unknownTime
          const budha = ut?.dashaCandidates.find((c) => c.system === 'vimshottari' && c.seedLord === 'Me')
          const MOON_KEYS = ['bodies.Mo.sign', 'bodies.Mo.nakshatra', 'vargas.vargottama.D9.Mo']
          const span = budha?.indeterminate
            ? {
                day: MOON_KEYS.filter((k) => work.value.indeterminate?.includes(k)),
                span: MOON_KEYS.filter((k) => budha.indeterminate.includes(k)),
                houses: ['lagna', 'houses'].every((k) => budha.indeterminate.includes(k)),
                ke: [budha.arcs.Ke.lo, budha.arcs.Ke.hi],
                keDay: [ut.arcs.Ke.lo, ut.arcs.Ke.hi],
              }
            : null
          return { seed: facts(r.value), working: facts(work.value), seedAll: all(r.value), workingAll: all(work.value), span }
        },
        { name: UT, at: pickedAt },
      )
      const AT_SEED = `The birth time is unknown: this is the value for a birth at ${pickedAt}, the birth these periods assume, and it changes with the birth time.`
      ctx.check(
        !!seedFacts &&
          JSON.stringify(seedFacts.seed) === JSON.stringify({ bhava: '9', owns: '1', vg: true }) &&
          JSON.stringify(seedFacts.working) === JSON.stringify({ bhava: '5', owns: '8', vg: false }) &&
          !!mi.moon &&
          mi.moon.bhava === seedFacts.seed.bhava &&
          mi.moon.bhavaOpen &&
          mi.moon.bhavaTitle === AT_SEED &&
          mi.moon.owns === seedFacts.seed.owns &&
          mi.moon.ownsTitle === AT_SEED &&
          mi.moon.tags.map((x) => x.key).join(',') === 'Vg',
        `seed Budha: Candra's bhāva, houses owned and state are the seed's birth's, the bhāva and houses owned open with the seed's birth in their titles (H${mi.moon?.bhava} owns ${mi.moon?.owns} [${mi.moon?.tags.map((x) => x.key).join(' ')}]; engine at ${pickedAt}: ${JSON.stringify(seedFacts?.seed)}, working moment ${JSON.stringify(seedFacts?.working)})`,
      )
      // W14 (updated, reopened U4 item 2; QA w2r U4 r3q, crop 73-vg-8x): under a seed a fact is marked by what the engine
      // leaves open over the seed's span (unknown-time UT-6.4, the candidate's own keys and arcs), not over the day. The
      // check asked for Candra's Vg open, the day's reading: over Budha's span (00:00–01:28:12) the Moon stays in
      // Revatī's last pāda, Mīna in D1 and D9 (pyswisseph 2.10, Lahiri: 359.08° at 00:00, 359.54° at 00:44, 359.999° at
      // 01:28), and the engine leaves `vargas.vargottama.D9.Mo` out of the span's keys, so the tag keeps its ink and its own
      // words. No mark wraps the group. (The open tag's drawing, the shared `.tag.vy`, is shell.mjs's fixture check.)
      const moVg = mi.moon?.tags.find((x) => x.key === 'Vg')
      ctx.check(
        !!seedFacts?.span &&
          seedFacts.span.day.join(',') === 'bodies.Mo.sign,bodies.Mo.nakshatra,vargas.vargottama.D9.Mo' &&
          seedFacts.span.span.length === 0 &&
          seedFacts.span.houses &&
          !!moVg &&
          !moVg.open &&
          moVg.title === 'Vargottama (same sign in D1 and D9)' &&
          !mi.moon.groupMark,
        `seed Budha: Candra's Vg is certain over the seed's span, plain, its own words (the engine lists ${seedFacts?.span?.day.join(', ')} over the day, ${seedFacts?.span?.span.join(', ') || 'none of them'} over the span; “${moVg?.title}”, ${moVg?.open ? 'marked open' : 'unmarked'}; ${mi.moon?.groupMark ? 'a mark wraps the tags' : 'no group mark'})`,
      )
      // Ketu's degree (mean node) is the same at both ends of the span, 142.4654° to 142.4621° (`Le 22°27′`; pyswisseph:
      // Le 22°27′ at 00:00, 00:44 and 01:28 IST), though the day moves it to `22°24′`: plain, the seed named in its title
      // (`.fx`); Śukra's (`28°12′` to `28°16′` over the span) and Candra's stay open.
      const SPAN_BUDHA = `With seed ${pickedName} picked: this holds for every birth until 01:28.`
      const dm = (x) => `${Math.floor(x % 30)}°${String(Math.floor(((x % 30) % 1) * 60)).padStart(2, '0')}′`
      ctx.check(
        !!seedFacts?.span &&
          seedFacts.span.ke.map(dm).join(',') === '22°27′,22°27′' &&
          seedFacts.span.keDay.map(dm).join(',') === '22°24′,22°27′' &&
          mi.lords.Ke?.deg === '22°27′' &&
          !mi.lords.Ke.degOpen &&
          mi.lords.Ke.degFixed &&
          mi.lords.Ke.degTitle === SPAN_BUDHA &&
          !!mi.lords.Ve?.degOpen &&
          !!mi.lords.Mo?.degOpen,
        `seed Budha: Ketu's degree, the same over the span, is plain with the seed named; Śukra's and Candra's open (Ke ${mi.lords.Ke?.deg} ${mi.lords.Ke?.degOpen ? 'open' : mi.lords.Ke?.degFixed ? 'certain' : 'unmarked'} “${mi.lords.Ke?.degTitle}”; span ${seedFacts?.span?.ke.map(dm).join(' – ')}, day ${seedFacts?.span?.keDay.map(dm).join(' – ')}; Ve ${mi.lords.Ve?.deg} ${mi.lords.Ve?.degOpen ? 'open' : 'certain'}; Mo ${mi.lords.Mo?.deg} ${mi.lords.Mo?.degOpen ? 'open' : 'certain'})`,
      )
      // One birth per card: every lord's row reads the seed's birth (its bhāva and houses owned the engine's at the
      // seed's instant), every open fact of it titled so, its open state tags included (their titles close with the
      // seed's sentence); the working moment's houses differ (Leo the 9th there).
      const lordKeys = Object.keys(mi.lords ?? {})
      const offRows = lordKeys.filter((k) => {
        const r = mi.lords[k]
        const want = seedFacts?.seedAll[k]
        return (
          !want ||
          r.bhava !== want.bhava ||
          r.owns !== want.owns ||
          !r.bhavaOpen ||
          r.titles.some((x) => x !== AT_SEED) ||
          r.tags.some((x) => x.open && !x.title.endsWith(`. ${AT_SEED}`)) ||
          r.groupMark
        )
      })
      ctx.check(
        lordKeys.join(',') === 'Ke,Ve,Mo' &&
          offRows.length === 0 &&
          seedFacts?.seedAll.Ke.bhava === '2' &&
          seedFacts?.seedAll.Ve.owns === '4, 11' &&
          seedFacts?.workingAll.Ve.bhava === '9' &&
          seedFacts?.workingAll.Ve.owns === '6, 11' &&
          mi.lords.Ve?.deg === '28°14′',
        `seed Budha, ${mi.title}: every row of Lords in the natal chart is the seed's birth's, its open facts titled so (${lordKeys.map((k) => `${k} ${mi.lords[k].sign} ${mi.lords[k].deg} · H${mi.lords[k].bhava} owns ${mi.lords[k].owns}`).join(' | ')}; engine at ${pickedAt}: ${JSON.stringify(seedFacts?.seedAll ? { Ke: seedFacts.seedAll.Ke, Ve: seedFacts.seedAll.Ve, Mo: seedFacts.seedAll.Mo } : null)}${offRows.length ? `; off: ${offRows.join(', ')}` : ''})`,
      )
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          await page.waitForTimeout(200)
          await ctx.shot(`dashas-unknown-picked-candra-${w}-${theme.replace('parchment-', '')}`)
          // The inspector's last section, Lords in the natal chart (Candra's certain sign beside its open degree).
          await page.evaluate(() => {
            const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
            const sec = [...(ins?.querySelectorAll('.ins-sec') ?? [])].find((x) => (x.querySelector('.ins-h3')?.textContent ?? '').startsWith('Lords in the natal chart'))
            sec?.scrollIntoView({ block: 'end' })
          })
          await page.waitForTimeout(150)
          // Candra's Vg (QA w2r #8: it was not drawn) is certain over seed Budha's span (W14, UT-6.4; updated from the
          // day's reading, which drew it grey and dotted: reopened U4 item 2, crop 73-vg-8x): drawn as every certain tag
          // is, its code in the row's ink, not the third ink, with no text decoration and no dotted rule in its frame (a
          // dotted rule reads as three or more runs along its row; the g's tail, the lowest ink without one, as one). The
          // open tag's grey and its whole, clear rule are base.css's `.tag.vy`, checked on shell.mjs's fixture.
          const vg = await page.evaluate(stateTagBox, { key: 'Mo', tag: 'Vg' })
          const vgRule = vg ? await ruleUnder(page, vg) : null
          ctx.check(
            !!vg && vg.code === 'Vg' && !vg.open && !vg.grey && vg.decoration.every((x) => x === 'none') && (vgRule === null || vgRule.runs.length < 3),
            `${w}×${h} ${theme}, seed Budha: Candra's Vg, certain over the span, keeps its ink and carries no rule (${vg ? `“${vg.code}” ${vg.open ? 'marked open' : 'unmarked'}, ink ${vg.ink.join(',')}${vg.grey ? ' = text-3' : ` ≠ text-3 ${vg.text3.join(',')}`}, decoration ${vg.decoration.join(' / ')}` : 'no Vg tag'}; ${vgRule ? `lowest dense ink: ${vgRule.runs.length} run(s) ${vgRule.runs.map(([s, e]) => `${s}–${e}`).join(' ')} over ${vgRule.w} px` : 'no rule inside the frame'})`,
          )
          await ctx.shot(`dashas-unknown-picked-candra-lords-${w}-${theme.replace('parchment-', '')}`)
          await page.evaluate(() => [...document.querySelectorAll('.inspector .ins-title')].find((e) => e.getClientRects().length > 0)?.scrollIntoView({ block: 'start' }))
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      const pdRow = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="3"]').first()
      await pdRow.click()
      await page.waitForTimeout(300)
      const insPd = await inspected()
      ctx.check(insPd.focus === 'Period' && !!insPd.row && insPd.title.split('›').length === 3 && insPd.starts === insPd.row.start && insPd.seed === seedLine, `a PD of the seed's tree: the inspector dates it as its row and names the seed (${insPd.title}: ${insPd.starts} – ${insPd.ends}; “${insPd.seed}”)`)
      await ctx.openTab('Overview')
      await page.waitForTimeout(400)
      const insOv = await inspected()
      ctx.check(
        insOv.focus === 'Period' && insOv.title === insPd.title && insOv.starts === insPd.starts && insOv.ends === insPd.ends && insOv.seed === seedLine,
        `in Overview the seed's PD stays in the inspector, its dates its tree's, and the seed is named (${insOv.title}: ${insOv.starts} – ${insOv.ends}; “${insOv.seed}”)`,
      )
      // QA U4-q1: the time bar beside it says the same seed, in every section (it said `pick one in Daśā` in Overview).
      const ov = await aside()
      ctx.check(ov.chain === pickedLine && ov.title === pickedTitle, `in Overview the time bar names the picked seed, as the inspector does (“${ov.chain}”)`)
      // The Grahas table's State cell of the Moon (the working chart, Ar 6°35′ at 12:00 in the Vṛṣabha navāṃśa, so no Vg;
      // vargottama at other hours): the words a tag it does not show may come with, which Lords in the natal chart says too.
      const tableState = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const td = panel?.querySelector('button.row-btn[data-graha="Mo"]')?.closest('tr')?.querySelector('td.state')
        return td ? { title: td.getAttribute('title'), sr: (td.querySelector(':scope > .sr-text')?.textContent ?? '').trim(), tags: td.querySelectorAll('[data-tag]').length } : null
      })
      const STATE_MAY = 'The birth time is unknown: at another birth time this graha may carry a state tag it does not carry here.'
      ctx.check(tableState?.title === STATE_MAY && tableState.tags === 0 && tableState.sr === ', varies with birth time', `in Overview the Grahas table's State cell of the Moon says a tag it does not show may come (${JSON.stringify(tableState)})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          await page.waitForTimeout(200)
          const ln = await page.evaluate(() => {
            const el = [...document.querySelectorAll('.inspector .ins-seed')].find((e) => e.getClientRects().length > 0)
            if (!el) return null
            const r = el.getBoundingClientRect()
            const box = el.closest('.ins-body')?.getBoundingClientRect()
            const fs = parseFloat(getComputedStyle(el).fontSize)
            return { inside: !!box && r.left >= box.left - 0.5 && r.right <= box.right + 0.5, over: el.scrollWidth > el.clientWidth + 0.5, fs }
          })
          ctx.check(!!ln && ln.inside && !ln.over && ln.fs >= 10, `${w}×${h} ${theme}: the inspector's seed line is whole, inside the inspector, ${ln?.fs} px`)
          const a = await aside()
          ctx.check(a.chain === pickedLine && a.cut.length === 0, `${w}×${h} ${theme}, Overview: the time bar names the picked seed, its lines whole (“${a.chain}”${a.cut.length ? `; cut: ${a.cut.join(' | ')}` : ''})`)
          await ctx.shot(`dashas-unknown-seed-overview-${w}-${theme.replace('parchment-', '')}`)
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      await ctx.openTab('Daśās')
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      // W10: the bar is always Viṃśottarī, so its chain opens the Daśā view on the Viṃśottarī seed it names, whichever
      // system the view showed last: from Overview after the Yoginī view (Yoginī has no pick: her chooser), and inside
      // the Daśā view while it shows the Yoginī seeds. The view draws the picked seed's tree, not its chooser.
      /** In the page: the Daśā system the view bar has checked, and what the Daśā view draws. */
      const opened = () =>
        page.evaluate(() => {
          const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const on = [...document.querySelectorAll('[role="radiogroup"][aria-label="Daśā system"] input:checked')].find((e) => e.closest('label')?.getClientRects().length)
          return {
            system: t(on?.closest('label')),
            tree: panel?.querySelector('[role="treegrid"]')?.getAttribute('aria-label') ?? null,
            choosing: !!panel?.querySelector('.view-dashas.dx-choosing'),
            seed: t([...document.querySelectorAll('.dx-vb .dx-seed')].find((e) => e.getClientRects().length > 0)),
          }
        })
      for (const from of ['Overview', 'Daśās']) {
        await ctx.openTab('Daśās')
        await sys.getByRole('radio', { name: 'Yoginī', exact: true }).check()
        await ctx.panel().locator('.view-dashas.dx-choosing').waitFor()
        if (from === 'Overview') await ctx.openTab('Overview')
        await page.locator('.timebar .chain button.chain-unk').click()
        await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor({ timeout: 5_000 }).catch(() => undefined)
        const o = await opened()
        const sel = await ctx.tab('Daśās').getAttribute('aria-selected')
        ctx.check(
          sel === 'true' && o.system === 'Viṃśottarī' && o.tree === 'Viṃśottarī periods' && !o.choosing && o.seed === `Seed ${first.key}`,
          `from ${from === 'Overview' ? 'Overview after the Yoginī view' : 'the Daśā view showing the Yoginī seeds'}, the time bar's chain opens the Viṃśottarī system on the seed it names (section ${sel === 'true' ? 'Daśā' : 'not Daśā'}; system ${o.system}; ${o.tree ?? (o.choosing ? 'the chooser' : 'nothing')}; “${o.seed}”)`,
        )
      }
      // Its first MD (the one running at the birth it assumes) is the seed's lord; the Seed button goes back to the list.
      const firstMd = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const rows = [...panel.querySelectorAll('[role="treegrid"] tbody tr[aria-level="1"]')]
        return rows.map((r) => (r.querySelector('td b')?.textContent ?? '').trim())
      })
      ctx.check(firstMd[0] === first.key, `the picked seed's tree starts with its lord's mahādaśā (${firstMd.slice(0, 3).join(', ')})`)
      await page.locator('.dx-vb .dx-seed').click()
      await ctx.panel().locator('.view-dashas.dx-choosing').waitFor()
      const back = await seen()
      ctx.check(back.choosing && back.trees === 0 && back.lanes === 0 && back.cands.length === 3, `the Seed button returns to the seeds, no tree (${back.cands.length} seeds, ${back.trees} trees)`)
      // Back at the chooser the rest of the screen asks for a seed again: the inspector (the period went with the tree) and
      // the time bar.
      const unpicked = await aside()
      ctx.check(unpicked.hint === PICK_HINT && unpicked.chain === inviteLine, `back at the seeds the inspector and the time bar ask for one again (“${unpicked.hint}”; “${unpicked.chain}”)`)
      // The seed holding the working moment: the chart's own tree.
      const working = back.cands.find((x) => x.working)
      await ctx.panel().locator(`.dx-cand[data-cand="${working.id}"]`).click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      await page.waitForTimeout(500)
      const own = await seen()
      ctx.check(own.notes.some((n) => /These periods are for a birth at \d{4}-\d\d-\d\d 12:00, the working moment;/.test(n)) && own.firstMd === working.key, `the working moment's seed draws the chart's own tree (${own.firstMd}; ${own.notes.join(' | ')})`)
      // The chart's own tree is the working moment's seed's: the inspector says so too (its dates assume 12:00).
      const insOwn = await inspected()
      const ownName = own.notes.map((n) => /Seed picked: (.+?), the Moon in /.exec(n)?.[1]).find(Boolean)
      const ownAt = own.notes.map((n) => /These periods are for a birth at (\d{4}-\d\d-\d\d \d\d:\d\d), the working moment/.exec(n)?.[1]).find(Boolean)
      ctx.check(
        insOwn.focus === 'Period' && insOwn.seed === `Birth time unknown. Seed ${ownName}: these periods are for a birth at ${ownAt}, the working moment.`,
        `the working seed's period names its seed and the working moment in the inspector (“${insOwn.seed}”)`,
      )
      const ownBar = await aside()
      ctx.check(
        ownBar.chain === seedChainLine(working.key) && ownBar.title === seedChainTitle(ownName, ownAt, vimSeeds, true),
        `the time bar names the working moment's seed, its birth the working moment (“${ownBar.chain}”; title “${ownBar.title}”)`,
      )
      // The working seed, Ketu: the Moon in Aśvinī, wholly in Meṣa, so its Candra rows read Ar, certain, the seed in the title.
      const ketuMoon = await moonCells()
      const KETU_MOON = new RegExp(`^With seed ${ownName} picked: the Moon in Aśvinī \\(Ar\\) from 01:28 to \\d\\d:\\d\\d\\. Its bhāva depends on the birth time\\.$`)
      ctx.check(
        working.key === 'Ke' && ketuMoon.length > 0 && ketuMoon.every((c) => c.text === 'Ar' && c.mark === null && KETU_MOON.test(c.title) && c.sr === `, ${c.title}`),
        `the working seed ${ownName}'s Candra rows read Ar, saying why (${ketuMoon.length} rows: ${ketuMoon.map((c) => `${c.text} “${c.title}”`).join(' | ')})`,
      )
      // QA w2r reqU4-q1 (minor): Lords in the natal chart says where a state tag it does not show may come at another
      // birth time, in the Grahas table's words (above), where the table says it. Under seed Ketu (01:28:12–22:45:00) the
      // Moon is vargottama from 01:28 to 06:47:53 IST (pyswisseph 2.10, Lahiri: Ar 0° at 01:28:12, the Meṣa navāṃśa to
      // Ar 3°20′, 3.3346° at 06:48; the engine's D9 spans: Meṣa to 06:47:53.48), not at the 12:00 working moment, and the
      // engine leaves `vargas.vargottama.D9.Mo` open over Ketu's span: no Vg shown, the state titled and spoken so, its
      // box a pointer target (24 px or more, the row's height) though it shows no tag.
      await ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="2"]').filter({ has: page.locator('td b', { hasText: /^Mo$/ }) }).first().click()
      await page.waitForTimeout(300)
      const ketuIns = await moonInspector()
      const km = ketuIns.moon
      ctx.check(
        !!km && km.tags.length === 0 && km.stateTitle === STATE_MAY && km.stateTitle === tableState?.title && km.stateSr === ', a state not shown varies with birth time' && (km.stateBox?.w ?? 0) >= 24 && (km.stateBox?.h ?? 0) >= 24,
        `seed ${ownName}, ${ketuIns.title}: Lords in the natal chart says a state tag Candra does not show may come, in the table's words (tags ${km?.tags.map((x) => x.key).join(' ') || 'none'}; “${km?.stateTitle}”; spoken “${km?.stateSr}”; box ${km?.stateBox?.w}×${km?.stateBox?.h} px)`,
      )
      await ctx.verifyNoDevStrings('dashas unknown time')
      // The seed's period in the inspector (SeedLine, Derivation, Between the lords): every glyph from a bundled face, its
      // arrows SVG (display §9.6).
      await ctx.verifyFonts('dashas unknown time')
      // With a seed's tree drawn and nothing in focus, the inspector's empty state is the explorer's own again (its tree,
      // Now and keys are on screen), and the time bar still names the seed.
      await page.locator('.inspector .ins-clear:visible').click()
      await page.waitForTimeout(300)
      const cleared = await aside()
      ctx.check(
        /^Select a period in the tree, or start from Now and step with the Sibling and Level keys\./.test(cleared.hint ?? '') && cleared.chain === seedChainLine(working.key),
        `a picked seed with nothing in focus: the inspector's hint is the explorer's, the time bar still names the seed (“${cleared.hint}”; “${cleared.chain}”)`,
      )
      // QA w2r reqU4-q1 (major; W14): seed Śukra (Bharaṇī, 22:45:00.6–24:00). The Lagna stays in Mithuna all along
      // (pyswisseph 2.10, Lahiri, mean node, the place of E15-V02: Ge 12°20′ at 22:45:01, Ge 20°37′ at 23:22:30, Ge 28°44′
      // at 24:00, in Mithuna at every minute between), so no graha's whole-sign house can change over the span: Su 4,
      // Mo 11, Ma 5, Me 5, Ju 1, Ve 3, Sa 10, Ra 9, Ke 3. The tree's Lord natal and Lords in the natal chart read a lord's
      // bhāva and houses owned by their own keys over the span (the Grahas table's, planetFacts `cellVaryKeys`), never by
      // the whole `lagna` record, and agree: a bhāva the engine fixes over the span is shown, plain, with the seed named;
      // one it leaves open is left out of the tree and marked open in the inspector, the seed's birth in its title. The
      // engine's per-item key for the whole-sign placement is requested of the engine (it lists the whole `houses` record
      // on every span); the renderer's reading of a span that leaves it out is test/ui/dasha-s4 `under seed Śukra`.
      await page.locator('.dx-vb .dx-seed').click()
      await ctx.panel().locator('.view-dashas.dx-choosing').waitFor()
      const sukra = (await seen()).cands.find((x) => x.key === 'Ve')
      await ctx.panel().locator(`.dx-cand[data-cand="${sukra?.id}"]`).click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      await page.waitForTimeout(500)
      const sukraNotes = (await seen()).notes
      const sukraName = sukraNotes.map((n) => /Seed picked: (.+?), the Moon in /.exec(n)?.[1]).find(Boolean)
      const sukraAt = sukraNotes.map((n) => /These periods are for a birth at (\d{4}-\d\d-\d\d \d\d:\d\d), the middle of that span/.exec(n)?.[1]).find(Boolean)
      const HOUSES = { Su: '4', Mo: '11', Ma: '5', Me: '5', Ju: '1', Ve: '3', Sa: '10', Ra: '9', Ke: '3' }
      const sukraEng = await page.evaluate(
        async ({ name }) => {
          const api = window.jyotish
          const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
          const f = await api.loadChart(id)
          const st = await api.getSettings()
          const work = await api.computeChart({ input: f.value.input, settings: st.value.calc, opts: { sensitivity: false } })
          const c = work.value.unknownTime?.dashaCandidates.find((x) => x.system === 'vimshottari' && x.seedLord === 'Ve')
          if (!work.ok || !c) return null
          // A birth at `jd` on the chart's clock (IST, UTC+05:30 at every instant of the day).
          const at = async (jd) => {
            const d = new Date((jd - 2440587.5) * 86_400_000 + 330 * 60_000)
            const input = { ...f.value.input, timeKnown: true, dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() }, offsetChoice: { offsetMinutes: 330 } }
            const r = await api.computeChart({ input, settings: st.value.calc, opts: { sensitivity: false } })
            return r.ok ? { lagna: r.value.lagna.sign, houses: Object.fromEntries(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'].map((p) => [p, String(r.value.houses.houseOf[p])])) } : null
          }
          const s1 = 1 / 86_400
          return { ends: [await at(c.utWindow.start + s1), await at((c.utWindow.start + c.utWindow.end) / 2), await at(c.utWindow.end - s1)], keys: c.indeterminate }
        },
        { name: UT },
      )
      ctx.check(
        !!sukraEng && sukraEng.ends.every((e) => e?.lagna === 2 && JSON.stringify(e.houses) === JSON.stringify(HOUSES)),
        `seed Śukra: the engine places the Lagna in Mithuna and every graha in one house over the span, as pyswisseph does (${JSON.stringify(sukraEng?.ends)})`,
      )
      /** In the page: every row's Lord natal cell of the tree (its lord, drawn words, title, mark). */
      const natalCells = () =>
        page.evaluate(() => {
          const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const heads = [...(panel?.querySelectorAll('[role="treegrid"] thead th') ?? [])].map(t)
          const k = heads.indexOf('Lord natal')
          return [...(panel?.querySelectorAll('[role="treegrid"] tbody tr') ?? [])].map((r) => {
            const c = r.children[k]
            const shown = c?.cloneNode(true)
            shown?.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            return { lord: t(r.querySelector('td b')), text: t(shown), title: c?.getAttribute('title') ?? '', marked: !!c?.querySelector(':scope > .vy') }
          })
        })
      const sCells = await natalCells()
      const shownH = sCells.filter((c) => / · H\d+$/.test(c.text))
      const decided = sCells.length > 0 && shownH.length === sCells.length
      const SUKRA_SPAN = `With seed ${sukraName} picked: this holds for every birth from 22:45 to the day’s end.`
      const SUKRA_MOON = `With seed ${sukraName} picked: the Moon in Bharaṇī (Ar) from 22:45 to the day’s end.`
      const SUKRA_AT = `The birth time is unknown: this is the value for a birth at ${sukraAt}, the birth these periods assume, and it changes with the birth time.`
      const cellOk = (c) =>
        !c.marked &&
        (decided
          ? c.text.endsWith(` · H${HOUSES[c.lord]}`) && c.title === (c.lord === 'Mo' ? `${SUKRA_MOON} Its bhāva holds for every birth in that span.` : SUKRA_SPAN)
          : !/ · H/.test(c.text) && c.title === (c.lord === 'Mo' ? `${SUKRA_MOON} Its bhāva depends on the birth time.` : 'Its bhāva depends on the birth time.'))
      ctx.check(
        !!sukraName && !!sukraAt && (decided || shownH.length === 0) && sCells.every(cellOk),
        `seed ${sukraName}: the tree's Lord natal reads every lord's bhāva one way over the span, ${decided ? 'shown, plain, the seed named' : 'left out, said open (the engine lists the whole houses record over the span)'} (${sCells.map((c) => `${c.lord} ${c.text} “${c.title}”`).join(' | ')})`,
      )
      // The inspector agrees, AD Candra in MD Śukra: Śukra's and Candra's bhāva and houses owned shown as the tree does.
      await ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="2"]').filter({ has: page.locator('td b', { hasText: /^Mo$/ }) }).first().click()
      await page.waitForTimeout(300)
      const sIns = await moonInspector()
      const lordOk = (r, k, owns) =>
        !!r &&
        r.bhava === HOUSES[k] &&
        r.owns === owns &&
        (decided ? !r.bhavaOpen && !r.ownsOpen && r.titles.length === r.titles.filter((x) => x === SUKRA_AT).length && !r.titles.length === !r.degOpen : r.bhavaOpen && r.bhavaTitle === SUKRA_AT && r.ownsOpen && r.ownsTitle === SUKRA_AT)
      ctx.check(
        Object.keys(sIns.lords).join(',') === 'Ve,Mo' && lordOk(sIns.lords.Ve, 'Ve', '5, 12') && lordOk(sIns.lords.Mo, 'Mo', '2') && sIns.lords.Mo.sign === 'Ar' && !sIns.lords.Mo.signOpen && sIns.lords.Mo.signTitle === SUKRA_MOON,
        `seed ${sukraName}, ${sIns.title}: Lords in the natal chart reads each bhāva and houses owned as the tree does (${Object.entries(sIns.lords).map(([k, r]) => `${k} ${r.sign} ${r.deg} · H${r.bhava}${r.bhavaOpen ? ' open' : ''} owns ${r.owns}${r.ownsOpen ? ' open' : ''}`).join(' | ')})`,
      )
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          await page.waitForTimeout(200)
          await ctx.shot(`dashas-unknown-sukra-${w}-${theme.replace('parchment-', '')}`)
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      // QA U4-f2: a lord whose sign the seed still leaves open says why in its title and to a screen reader: the Moon's
      // signs over the day. The one Aṣṭottarī seed, Rāhu's group (Uttarabhādrapadā to Bharaṇī), holds the whole day,
      // across Mīna and Meṣa; its Candra rows stay open, and so do its inspector's Moon facts (the working chart's).
      // W15 / W16 (updated, QA w2r U4-q1, 84): the open sign read a bare `—`, which is "none", while the inspector's
      // Lords row for the same period read the working chart's sign, marked; the cell now reads that sign, Ar, in the
      // shared Varies mark (the dotted rule, the reason as its title, `, varies with birth time` to a screen reader).
      await sys.getByRole('radio', { name: 'Aṣṭottarī', exact: true }).check()
      await ctx.panel().locator('.view-dashas.dx-choosing').waitFor()
      const astSeeds = (await seen()).cands
      ctx.check(astSeeds.length === 1 && astSeeds[0].working, `one Aṣṭottarī seed, holding the working moment (${astSeeds.map((x) => x.text).join(' | ')})`)
      await ctx.panel().locator(`.dx-cand[data-cand="${astSeeds[0]?.id}"]`).click()
      await ctx.panel().getByRole('treegrid', { name: 'Aṣṭottarī periods' }).waitFor()
      await page.waitForTimeout(300)
      // QA w2r U4 (major; W8, W14, W16): the Aṣṭottarī note read `Aṣṭottarī applies to this chart under the rule “राहु
      // from the Lagna lord”.` as a plain fact under the seed note, though the rule reads the Lagna and its lord's sign,
      // which the birth time moves (on this day it does not apply from 00:10 to 04:48 or from 13:46 to 16:56 IST, worked
      // by hand in test/ui/dasha-s4). The engine lists it open; the note gives the flag of the birth the periods assume
      // (the working moment's: the one seed holds it) in the shared Varies mark. IAST here, Devanagari below; light and
      // dark, 1440 and 1280.
      ctx.check(eng?.ash?.open === true && typeof eng?.ash?.applicable === 'boolean', `the engine lists the Aṣṭottarī applicability open on the unknown-time chart (${JSON.stringify(eng?.ash)})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          for (const [ok, what] of await ashNoteChecks(page, `${w}×${h} ${theme}`, eng?.ash?.applicable, 'Rāhu')) ctx.check(ok, what)
          for (const [ok, what] of await seedChipChecks(page, `${w}×${h} ${theme}, the Aṣṭottarī seed`, true, VARIES_WORDS, true)) ctx.check(ok, what)
          await ctx.shot(`dashas-unknown-ashtottari-note-${w}-${theme.replace('parchment-', '')}`)
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      const astMoon = await moonCells()
      const SPANS = (name) => `The sign of ${name} depends on the birth time: Pi until 01:28, Ar from 01:28. Its bhāva depends on the birth time.`
      ctx.check(
        astMoon.length > 0 && astMoon.every((c) => c.text === 'Ar' && c.title === SPANS(c.name) && c.sr === `, ${c.title}` && c.mark?.title === c.title && c.mark?.sr === ', varies with birth time'),
        `under the Aṣṭottarī seed Candra's sign stays open, the working chart's Ar in the Varies mark, and says why (${astMoon.length} rows: ${astMoon.map((c) => `${c.text} ${c.mark ? 'marked' : 'unmarked'} “${c.title}”`).join(' | ')})`,
      )
      const astMo = ctx.panel().locator('[role="treegrid"] tbody tr[aria-level="2"]').filter({ has: page.locator('td b', { hasText: /^Mo$/ }) }).first()
      if (await astMo.count()) {
        await astMo.click()
        await page.waitForTimeout(300)
        const am = await moonInspector()
        const amPair = am.pairs.find((x) => x.keys[0] === 'Mo')
        const amStar = amPair?.rows.find((r) => r.label === 'star lords')?.halves.find((h) => h.text.startsWith('Mo '))
        ctx.check(
          !!amPair && amPair.countOpen && !!amStar && amStar.open && !!am.moon && am.moon.signOpen && am.moon.degOpen && am.moon.sign === astMoon[0]?.text,
          `under the Aṣṭottarī seed the inspector's Moon stays open: count, star lord, sign and degree, its sign the tree's (${am.title}: ${amPair?.count} ${amPair?.countOpen ? 'open' : 'certain'}; “${amStar?.text}”; tree ${astMoon[0]?.text}; ${JSON.stringify(am.moon)})`,
        )
        // The group's span is the whole day, over which the Moon is vargottama to 06:47:53 IST: her state says a tag may
        // come, in the Grahas table's words (QA w2r reqU4-q1, shot 88).
        ctx.check(
          !!am.moon && am.moon.tags.length === 0 && am.moon.stateTitle === STATE_MAY && am.moon.stateSr === ', a state not shown varies with birth time',
          `under the Aṣṭottarī seed Lords in the natal chart says a state tag Candra does not show may come (“${am.moon?.stateTitle}”; spoken “${am.moon?.stateSr}”)`,
        )
        // W18: the same inspector in Devanagari. The dotted rule under a marked value with Devanagari in it (the Moon's
        // open sign मे in Lords in the natal chart, the open star lord's half, an open relation) runs whole under the
        // text, clear of the letters' lowest ink and inside its row: at the 3 px of Latin text, skip-ink cut it around the
        // matras (ु of कुं, ृ of वृश्चि).
        const wasMode = await page.evaluate(async () => {
          const d = (await window.jyotish.getSettings()).value.display
          return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
        })
        try {
          await ctx.setMode('hi')
          await page.waitForTimeout(300)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            for (const [w, h] of [
              [1440, 900],
              [1280, 800],
            ]) {
              await setWindow(ctx, w, h)
              await page.evaluate(() => {
                const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
                const sec = [...(ins?.querySelectorAll('.ins-sec') ?? [])].find((x) => (x.querySelector('.ins-h3')?.textContent ?? '').startsWith('Lords in the natal chart'))
                sec?.scrollIntoView({ block: 'end' })
              })
              // The overlay scrollbar fades about 0.8 s after a scroll (strength.mjs `shotSettled`).
              await page.waitForTimeout(900)
              const dr = await checkDevaRules(page, true)
              ctx.check(dr.ok, `${w}×${h} ${theme}, Devanagari, unknown time (W18): under every marked value with Devanagari in the period inspector's view the dotted rule runs whole, clear of the letters and inside its row, one depth across a Lords row (${dr.text})`)
              // The tree beside it: Candra's open sign (`चं … मे`, the same reading as the inspector's Lords row) in the
              // shared Varies mark, its rule whole and inside its row (W16, W18; it read a bare `—`).
              const tr = await checkTreeRules(page)
              ctx.check(tr.ok, `${w}×${h} ${theme}, Devanagari, unknown time (W16, W18): the tree's open Lord natal signs in view are marked, their dotted rules whole, clear of the letters and inside their rows (${tr.n} marks: ${tr.text})`)
              // The Aṣṭottarī note above the lanes in Devanagari: Rāhu as the tree names him, the open flag marked (QA w2r U4).
              for (const [ok, what] of await ashNoteChecks(page, `${w}×${h} ${theme}, Devanagari`, eng?.ash?.applicable, 'राहु')) ctx.check(ok, what)
              // QA w2r reqU4-q1 (shot 88): the Seed chip's अश्विनी is the working moment's, the group's three nakṣatras open.
              for (const [ok, what] of await seedChipChecks(page, `${w}×${h} ${theme}, Devanagari, the Aṣṭottarī seed`, true, VARIES_WORDS, true)) ctx.check(ok, what)
              await ctx.shot(`dashas-unknown-devanagari-lords-${w}-${theme.replace('parchment-', '')}`)
            }
          }
        } finally {
          await ctx.setMode(wasMode)
          await ctx.setTheme('parchment-light')
          await setWindow(ctx, W0.w, W0.h)
          await page.waitForTimeout(300)
        }
      } else ctx.check(false, 'the Aṣṭottarī seed’s tree shows an antardaśā of Candra to inspect')
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      await tabs.getByRole('tab', { name: UT }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: UT })
      await row.locator('.lm').click({ button: 'right' })
      await page.getByRole('menu', { name: `Actions for ${UT}` }).getByRole('menuitem', { name: 'Delete…' }).click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: 'E2E Chennai 1980', exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
      await ctx.openTab('Daśās')
      await ctx.panel().getByRole('treegrid').waitFor()
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, UT)
    ctx.check(left === 0, `the temporary unknown-time chart is deleted again (${left} left)`)
    // A known birth time: the period inspector names no seed (the running period in focus).
    await page.locator('.dx-vb .dx-now:visible').click()
    await page.waitForTimeout(300)
    const known = await page.evaluate(() => {
      const ins = [...document.querySelectorAll('.inspector')].find((e) => e.getClientRects().length > 0)
      return { focus: (ins?.querySelector('.ins-h .v')?.textContent ?? '').trim(), seed: ins?.querySelectorAll('.ins-seed').length ?? 0 }
    })
    ctx.check(known.focus === 'Period' && known.seed === 0, `a known birth time's period names no seed in the inspector (Focus ${known.focus}; ${known.seed} seed lines)`)
  })

  await ctx.step('Dashas: calendar-year trees expand through the bridge bit for bit', async () => {
    // The explorer's request (test/ui/dasha.test.ts: expandRequest) carries the tree's calendarZone; through the IPC
    // validator the engine must get it too, so lazy children equal the eager ones (dashas §1.2.2, §2.4).
    const r = await page.evaluate(async () => {
      const api = window.jyotish
      const s = (await api.getSettings()).value.calc
      const settings = { ...s, dasha: { ...s.dasha, dasha: { ...s.dasha.dasha, yearLength: 'calendarYear' } } }
      const place = (await api.searchPlaces({ query: 'Chennai', limit: 5 })).value.find((p) => p.name === 'Chennai')
      const c = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings })
      if (!c.ok) return [{ sys: 'chart', ok: false, err: c.error.code }]
      const out = []
      for (const sys of ['vimshottari', 'yogini', 'ashtottari']) {
        const tree = c.value.dashas[sys]
        const md = tree.periods.find((p) => !p.zeroLength && p.children)
        const { children, ...parent } = md
        const req = { parent, depth: 1, jdBirthUt: c.value.time.jdUt, settings: c.value.settings, geo: { lat: place.lat, lon: place.lon, elevation: place.elevation }, ...(tree.calendarZone ? { calendarZone: tree.calendarZone } : {}) }
        const e = await api.expandDasha(req)
        out.push({ sys, zone: !!tree.calendarZone, ok: e.ok && JSON.stringify(e.value) === JSON.stringify(children), err: e.ok ? null : e.error.code })
      }
      return out
    })
    ctx.check(
      r.every((x) => x.zone && x.ok),
      `calendar-year: an MD's children through expandDasha equal its eager children (${r.map((x) => `${x.sys} ${x.ok ? 'identical' : x.err ? `refused ${x.err}` : x.zone ? 'differ' : 'no calendarZone'}`).join(', ')})`,
    )
  })

  await ctx.step('Dashas: the Year chip under calendar years, and Cara inheriting the daśā year (E14)', async () => {
    // The year settings are saved through the app's own channel, as Settings saves them, and the app reopened on the
    // chart; restored at the end. The chip names calendar years in the Settings option's words (model/format.ts
    // YEAR_NAMES, settingsMeta/dasha.ts `Calendar years (birth anniversaries)`: one name for the model).
    const NAME = 'E2E Chennai 1980'
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const before = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.dasha)
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, NAME)
    const reopen = async (dasha) => {
      await page.evaluate(
        async ({ id, dasha, key }) => {
          const r = await window.jyotish.saveSettings({ calc: { dasha } })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, dasha, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
      await ctx.openTab('Daśās')
      await ctx.panel().getByRole('treegrid').waitFor()
    }
    const year = async (label) => {
      await page.getByRole('radiogroup', { name: 'Daśā system' }).getByRole('radio', { name: label }).check()
      await ctx.panel().getByRole('treegrid', { name: `${label} periods` }).waitFor()
      await page.waitForTimeout(300)
      return page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const f = panel?.querySelector('.factline .f[data-k="year"]')
        const fr = f?.getBoundingClientRect()
        const lr = f?.closest('.factline')?.getBoundingClientRect()
        return {
          text: (f?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          title: f?.getAttribute('title') ?? '',
          rows: panel?.querySelectorAll('[role="treegrid"] tbody tr').length ?? 0,
          bound: !!panel?.querySelector('.banner.error[role="alert"]'),
          // The chip whole: not cut by its own box, inside its fact line.
          whole: !!f && !!fr && !!lr && f.scrollWidth <= f.clientWidth + 0.5 && fr.right <= lr.right + 0.5 && fr.left >= lr.left - 0.5,
        }
      })
    }
    ctx.check(!!id, `the chart is in the library (${id})`)
    try {
      await reopen({ dasha: { yearLength: 'calendarYear' }, chara: { yearLength: 'inherit' } })
      const CAL = 'calendar years (birth anniversaries)'
      const v = await year('Viṃśottarī')
      ctx.check(v.text === `Year ${CAL}` && v.whole && /^Calendar years: each daśā year runs from one birth anniversary to the next, at the birth time\.$/.test(v.title), `calendar years: the Viṃśottarī Year chip names the model alone in the Settings words, whole, its rule in the title (“${v.text}”; “${v.title}”)`)
      // W6 (QA U4-q1): the calendar-year rule is unverified (dashas §1.2.2, §8 item 15); its note and the Derivation's
      // year line carry the shared Unverified tag, never a plain fact with the status in a hover title only.
      let eng = await engineDashaWarnings(page, NAME)
      const calNote = (f) => f.notes.find((n) => n.src === 'dashas §1.2.2, §8 item 15')
      const vu = await page.evaluate(unverifiedFacts)
      for (const [ok, what] of unverifiedChecks('calendar years, Viṃśottarī', vu, eng?.vimshottari)) ctx.check(ok, what)
      ctx.check(
        /^Calendar years: whole years fall on the birth anniversary; boundaries inside a year are linear fractions of that civil year\. Unverified$/.test(calNote(vu)?.text ?? '') && vu.year?.text === `year · ${CAL} Unverified`,
        `calendar years, Viṃśottarī: the note and the year line read with the tag after them (“${calNote(vu)?.text ?? 'no calendar-year note'}”; “${vu.year?.text ?? 'no year line'}”)`,
      )
      // The year line is too wide for the inspector with its tag: it breaks before the parenthetical, never inside it
      // (U4-f2: `year · calendar years (birth` / `anniversaries) Unverified`).
      ctx.check(vu.year?.tail === '(birth anniversaries) Unverified' && vu.year.lines <= 2, `calendar years, Viṃśottarī: the year line keeps “(birth anniversaries)” whole with its tag (tail “${vu.year?.tail}”, ${vu.year?.lines} line(s))`)
      const c = await year('Cara')
      ctx.check(c.text === `Year ${CAL}, inherited` && c.title.endsWith('Cara takes the daśā year length (Cara daśā year length: “Same as the daśā year”).') && c.rows > 0 && !c.bound, `calendar years, Cara inheriting: “${c.text}” (“${c.title}”; ${c.rows} rows)`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.waitForTimeout(200)
          const f = await facts()
          const cc = await year('Cara')
          ctx.check(cc.whole && f.audit && f.audit.errors.length === 0, `${w}×${h} ${theme}, calendar years, Cara inheriting: the Year chip whole, lanes audit clean (${f.audit?.errors.join('; ') || 'clean'})`)
          // QA U4-f2: at 1280 a one-year sign took Mithuna's labelled segment into `+2`. Every sign is keyed or in a mark
          // of signs too narrow for their key (the audit's “takes in” error otherwise), none left unlabelled.
          ctx.check(!!f.audit && f.audit.unlabeled.length === 0 && !f.audit.errors.some((e) => /takes in/.test(e)), `${w}×${h} ${theme}, calendar years, Cara: no mark takes in a keyed sign, none unlabelled (marks ${f.audit?.marks.join(' | ') || 'none'})`)
          const cu = await page.evaluate(unverifiedFacts)
          ctx.check(!!calNote(cu)?.tag, `${w}×${h} ${theme}, calendar years, Cara: the calendar-year note carries the Unverified tag (“${calNote(cu)?.text ?? 'no calendar-year note'}”)`)
          ctx.check(cu.year?.tail === '(birth anniversaries) Unverified' && cu.year.lines <= 2, `${w}×${h} ${theme}, calendar years, Cara: the year line keeps “(birth anniversaries)” whole with its tag (tail “${cu.year?.tail}”, ${cu.year?.lines} line(s))`)
          for (const [ok, what] of unverifiedChecks(`${w}×${h} ${theme}, calendar years, Cara`, cu, eng?.chara)) ctx.check(ok, what)
          await ctx.shot(`dashas-calendar-year-cara-${w}-${theme.replace('parchment-', '')}`)
        }
        await ctx.verifyNoOverflow(`dashas calendar-year Cara ${w}`)
        await ctx.verifyNoClipping(`dashas calendar-year Cara ${w}`)
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      await reopen({ dasha: { yearLength: 'calendarYear' }, chara: { yearLength: 'sidereal' } })
      const own = await year('Cara')
      ctx.check(/^Year 365\.256363 d sidereal$/.test(own.text) && own.title.endsWith('Cara’s own year length (Cara daśā year length).'), `Cara with its own year: no “inherited” (“${own.text}”; “${own.title}”)`)
      // QA U4-f2 under Cara's own sidereal year, at 1280 × 800: the lanes' audit clean, no mark takes in a keyed sign.
      await setWindow(ctx, 1280, 800)
      await page.waitForTimeout(200)
      const fs = await facts()
      ctx.check(!!fs.audit && fs.audit.errors.length === 0 && fs.audit.unlabeled.length === 0, `1280×800, Cara sidereal: lanes audit clean, no mark takes in a keyed sign (${fs.audit?.errors.join('; ') || 'clean'}; marks ${fs.audit?.marks.join(' | ') || 'none'})`)
      await ctx.shot('dashas-cara-sidereal-1280')
      await setWindow(ctx, W0.w, W0.h)
      // W6 over every unverified daśā rule the engine raises for a known birth time: true solar years (dashas §1.2), the
      // lagna seed with the time balance (§2.6), the Pakṣa + day/night rule (§4.4, §8 item 9), Cara's BPHS readings
      // (§5.3), Ketu in the seed (§5.9) and the repeated second cycle (§5.5); each note and the year line tagged, at 1440
      // and 1280 in both themes.
      await reopen({
        dasha: { yearLength: 'trueSolarSidereal', balanceMethod: 'time' },
        vimshottari: { seed: 'lagna' },
        ashtottari: { applicability: 'pakshaDayNight' },
        chara: { yearLength: 'inherit', variant: 'bphs', ketuInSeedReverses: true, secondCycle: 'repeatSame' },
      })
      eng = await engineDashaWarnings(page, NAME)
      const seen = new Set()
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          for (const [label, sys] of [
            ['Viṃśottarī', 'vimshottari'],
            ['Aṣṭottarī', 'ashtottari'],
            ['Cara', 'chara'],
          ]) {
            await year(label)
            const u = await page.evaluate(unverifiedFacts)
            for (const n of u.notes) if (n.tag) seen.add(n.src)
            for (const [ok, what] of unverifiedChecks(`${w}×${h} ${theme}, every unverified rule, ${label}`, u, eng?.[sys])) ctx.check(ok, what)
            if (sys !== 'vimshottari' || theme === 'parchment-light') await ctx.shot(`dashas-unverified-${sys}-${w}-${theme.replace('parchment-', '')}`)
          }
        }
        await ctx.verifyNoOverflow(`dashas unverified rules ${w}`)
        await ctx.verifyNoClipping(`dashas unverified rules ${w}`)
      }
      const RULES = ['dashas §1.2', 'dashas §2.6', 'dashas §4.4, §8 item 9', 'dashas §5.3, §8 item 8', 'dashas §5.9', 'dashas §5.5']
      ctx.check(RULES.every((r) => seen.has(r)), `every unverified daśā rule of a known birth time was shown tagged (${RULES.map((r) => `${r} ${seen.has(r) ? 'tagged' : 'not seen'}`).join(', ')})`)
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, W0.w, W0.h)
      await reopen({ dasha: { yearLength: before.dasha.yearLength }, chara: { yearLength: 'inherit' } })
      const lin = await year('Cara')
      ctx.check(/^Year \d+(\.\d+)? d \S+, inherited$/.test(lin.text), `the default year, Cara inheriting it: “${lin.text}”`)
    } finally {
      // Every daśā setting this step changed, back to what it was.
      await reopen(before)
      await page.getByRole('radiogroup', { name: 'Daśā system' }).getByRole('radio', { name: 'Viṃśottarī' }).check()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
    }
    const after = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.dasha)
    // Compared key by key in a fixed order (a saved patch may reorder the keys, never change a value).
    const canon = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? `{${Object.keys(x).sort().map((k) => `${k}:${canon(x[k])}`).join(',')}}` : JSON.stringify(x))
    ctx.check(canon(after) === canon(before), `the daśā settings are restored (${after.dasha.yearLength}, Cara ${after.chara.yearLength}; ${canon(after) === canon(before) ? 'every key as before' : `now ${canon(after)}`})`)
  })
}
