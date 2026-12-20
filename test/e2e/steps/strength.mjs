/**
 * Strength (U6; plan-redesign §3.7, docs/spec/redesign/U6.md):
 * - the Ṣaḍbala bars: 7 rows, each with one required tick and a ratio written `1.14×`, whose totals, requirements and
 *   ratios are the engine's (virūpa ÷ 60, truncated to 2 decimals on the value's decimal text);
 * - every Viṃśopaka cell is the engine's score at its decimal value, truncated (Ma Ṣaḍvarga 8.80, Ve 9.95, Mo
 *   Ṣoḍaśavarga 7.75 on this chart, whose doubles sit a hair under), the Vargas view's figure;
 * - the ranks follow the engine's unrounded ratios (Ṣaḍbala) and totals (Bhāva bala), competition-ranked here from the
 *   engine's values; rows that print alike and rank apart (Chennai 1980: Jupiter 0.868 above Mars 0.860, both 0.86×)
 *   are named under the table with the decimals that tell them apart, and only then;
 * - every bar part is drawn at its full length (the engine's component ÷ 60 on the axis, less the 2 px gap), a
 *   deduction lies in its lane under the track and never over a part, from the net total to the stack's end, and the
 *   net mark stands at the engine's total, its cap above the track (Ṣaḍbala and Bhāva bala); the required minimum is a
 *   caret above the track at the engine's requirement, never inside the track;
 * - in pixels, light and dark, at 1440 and 1280: no part of a bar is cut by a column of the surface colour inside the
 *   track (the net mark's surface halo split the part it fell in into two outlined boxes, QA round 2);
 * - Bhāva bala totals are the engine's in rūpas;
 * - every card title is set in the UI face (Inter), 500, as every screen's panel titles (cross-screen cohesion: the
 *   display face is for identity only), an IAST name with English words ("Kāla bala context") in that one face;
 * - the lead title Ṣaḍbala is set exactly as the Daśā lanes title (cohesion QA: one lead-title treatment): the title box
 *   (UI face, 500 19/24, −0.012em), the IAST name's run (UI face), the gloss, and the name's baseline in the box; and it
 *   stands where the Daśā title stands, at 1440 and at 1280 (the wide tier's 12 / 16 card inset had moved it 2 px right
 *   and down at 1440); every title with a gloss parts the name from it by a space in its text ("Ṣaḍbala षड्बल", not
 *   "Ṣaḍbalaषड्बल");
 * - one card inset at 1440 and 1280, in the label mode and in Devanagari: every card on whole pixels, every title 10 px
 *   under its card's top and 14 px in (the Components title, under its taller control, stood 2.5 px lower);
 * - no element of any strength bar, mini bar or legend swatch computes a fill or background equal to --positive,
 *   --negative or the accent (bars are never red or green);
 * - the ratios keep one right edge whether a check symbol follows or not, and are all in --text-1: a ratio under the
 *   minimum is not red (values never take a state colour; the ✓ is the signal, cross-screen cohesion);
 * - the conventions strip names the Moon's Pakṣa mode with the Disputed tag, Settings' own: title case, sunken, 600
 *   10.5, radius 3, --text-2 (not an uppercase DISPUTED); each chip is a disclosure button whose region gives the full
 *   convention;
 * - one spelling of a term on one screen: no word with IAST marks writes च as an English ch ("cheṣṭā" in the Moon pakṣa
 *   region beside the legend's "Ceṣṭā", U6 QA), and every apostrophe and quote is typographic, as Settings shows the
 *   catalogue's words ("the Moon's" was straight): over each convention's chip and open region, and over the whole
 *   view's text, titles and accessible names in the All profile, in the English and IAST label modes;
 * - a chip and a Kāla context key name a graha as the rows under them do (cohesion QA: under Devanagari labels the strip
 *   wrote "Ra Ke not rated", "Ju Me full" and "Candra pakṣa" over rows reading "राहु", "चन्द्र"): the abbreviation in
 *   the Latin modes ("Ra Ke not rated", "Candra pakṣa" in IAST), the name in Devanagari ("राहु केतु not rated", "गुरु बुध
 *   full", "चन्द्र pakṣa"), with no Latin graha code or name left in a chip or key; in every chip the key and the value
 *   stand on one baseline, Devanagari or Latin;
 * - in the Devanagari mode each graha and sign is written once, by its name, as on Jaimini (W2 QA: "श शनि", "सू सूर्य"):
 *   no Devanagari short form anywhere in the view (the graha buttons, the Kāla context's lords and natures, the
 *   Components heads and the Bhāva bala signs read "शनि", "मीन");
 * - every components, Iṣṭa / Kaṣṭa and Viṃśopaka row is 24 px (DESIGN rows 24: the graha buttons made them 25), and a
 *   row's graha button sets its name on the baseline of the row's figures;
 * - layout, at 1440 × 900 and 1280 × 800: the default chips sit on one row, in the Devanagari mode too; every
 *   Viṃśopaka bar track has one width (the last column's included); the Iṣṭa / Kaṣṭa heads start on their bars' x; the
 *   Ṣaḍbala and Bhāva bala names start on one x; and each Kāla bala context rule meets an Iṣṭa / Kaṣṭa row rule across
 *   the gutter;
 * - the components profile changes the rows shown, never a number;
 * - the Kāla bala context states how the Moon's Pakṣa bala is counted under the setting in force, and under the default
 *   (BPHS) the All profile shows her Ceṣṭā bala equal to her Pakṣa bala;
 * - in the IAST and Devanagari label modes every word with IAST marks sits under lang="sa-Latn" and every Devanagari
 *   word under lang="sa-Deva" (DESIGN I8, the titles' glosses too);
 * - with Devanagari numerals every figure of the view is in Devanagari digits (ranks, scheme counts, axis labels
 *   without trailing ".००", notes); only source citations ("BPHS 27") and varga keys ("D9") keep Latin digits; at 1440
 *   and 1280, light and dark, the view sets the document's own type stacks (its digits are base.css's app-wide 117 %
 *   faces, one scale with the status bar and the time bar), and every bar axis keeps its labels inside it, in order,
 *   with clear space between neighbours (`axisFit`); the Ṣaḍbala and Bhāva bala cards are shot whole;
 * - at 150 % and 200 % zoom (1280 × 800) the view neither overflows nor cuts a text to an ellipsis, and the Iṣṭa / Kaṣṭa
 *   and Kāla context pair is one column wherever the view is 760 px or narrower (200 %), two beside each other above;
 * - SCOPE C151: under the UNVERIFIED Viṃśopaka settings (the dignity mode alone, then all three; saved through the app's
 *   channel, restored after) the Viṃśopaka bala panel names the rules in force under its head, each its words and the
 *   Unverified Badge, titled with why; none under the defaults (shots at 1440 and 1280, light and dark);
 * - S6 (U6 QA): under the Phaladīpikā Dīptādi scheme (saved through the app's channel, restored after) every state,
 *   clause and verse is the engine's, and the scheme chip's region lists only the disputes of the scheme in force: no
 *   BPHS Khala or Kopa reading under Phaladīpikā, no Phaladīpikā-only reading under BPHS (shots at 1440 and 1280, light
 *   and dark, the chip closed and open);
 * - W8 / I7, an unknown birth time (a chart made through the birth form, deleted again): at 1440 and 1280, in English and
 *   Devanagari, light and dark, the Ṣaḍbala, Components, Avasthā and Viṃśopaka cards are shot, and every varies mark is
 *   the engine's own key (`variesOffences`, W14): each Ṣaḍbala total, ratio and rank (a marked ratio says no verdict
 *   and each bar's title, the working chart's parts, ends in the unknown-time title, SCOPE C143), each Components value (every row,
 *   in the "All" profile: Naisargika and Required plain), each Iṣṭa / Kaṣṭa figure and each Kāla context fact by its own
 *   key, in the varies look (--text-3, dotted underline), a card's tag only over marked values (QA: one tag from the
 *   whole `strength` key stood over constants and marked nothing); Bhāva bala by the record's key, the only one it has;
 *   a Viṃśopaka score the engine lists prints VA2's day range plain with its dotted span, or `undetermined` in the mark
 *   where VA2 gives none, never the working moment's score (ruling C7); one it does not list prints its score unmarked
 *   (QA: the coarse `vargas.vimshopaka` had greyed the Saptavarga Su and Ve and the Ṣaḍvarga Su, Me and Ve scores, which
 *   the day cannot move); each Avasthā state (Bālādi, Dīptādi with the clause that decides it, Jāgradādi) is marked
 *   exactly when the engine lists that graha's key (the final check of Wave 2A: the Dīptādi, Decided by and Jāgradādi column
 *   heads were marked for every graha when the engine leaves only Saturn's states open); a column head only for a
 *   record key without any graha's own; under every marked Avasthā value, read in pixels in both themes, the dotted
 *   rule runs whole across the text, and in Devanagari stands clear of the matras (U6 QA: it ran through the ु / ू
 *   matras and skip-ink cut it into stray dots; `checkVariesRule`); rows 24 px, no overflow, nothing cut;
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark (the Moon pakṣa convention open in each), and at 200 % (the
 *   bars table, then the Kāla card, each at the workspace's top); every shot waits for the overlay scrollbar to fade
 *   after a scroll.
 */
import { viewTabStep } from '../lib/harness.mjs'
import { decodePng, readRule, ruleFaults, ruleSaid } from '../lib/varies.mjs'
import { CARD_INSET, GRAHA_HI, SHORT_ONLY_HI, SIGN_HI, cardFrames, checkLeadAtSize, frameOffences, leadTitle, sameLead, shortFormsIn, textOffences, viewWords } from './jaimini.mjs'
import { INPUT } from './new-chart.mjs'

/** The renderer's key for the chart the app reopens on (as dashas.mjs and saved-chart.mjs reopen on the e2e chart). */
const LAST_KEY = 'jyotish.ui.lastChartId.v1'

/**
 * The Moon's Pakṣa key in any label mode: "Moon pakṣa" (English), "Candra pakṣa" (IAST), "चन्द्र pakṣa" (Devanagari: a
 * chip names its graha as the rows do; the Latin "Candra pakṣa" in Devanagari was the stale form, cohesion QA).
 */
const MOON_PAKSHA = /^(Moon|Candra|चन्द्र) pakṣa/

/** Latin graha codes and names, English and IAST: none may stand in a Devanagari-mode chip or Kāla context key. */
const GRAHA_LATIN = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Sūrya', 'Candra', 'Maṅgala', 'Budha', 'Guru', 'Śukra', 'Śani', 'Rāhu']

/**
 * In the page: each convention chip's text, and the baselines of its key and its value (a zero-size inline block at the
 * end of each, whose bottom is its line's baseline), to 0.01 px.
 */
function chipBaselines() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const base = (host) => {
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    host.appendChild(m)
    const b = m.getBoundingClientRect().bottom
    m.remove()
    return Math.round(b * 100) / 100
  }
  return [...(panel?.querySelectorAll('.view-strength .st-conv .cv') ?? [])].map((cv) => ({
    text: cv.textContent.replace(/\s+/g, ' ').trim(),
    k: base(cv.querySelector('.k')),
    v: base(cv.querySelector('b')),
  }))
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
 * The view's last act in the harness's `viewTabStep`: scroll the workspace to its end and wait out the overlay
 * scrollbar. The harness then scrolls to the end and shoots `<slug>-bottom` 250 ms later, inside the thumb's fade (QA
 * round 2: the thumb in the Strength and Jaimini bottom shots); its scroll now moves nothing, so no thumb shows. The
 * harness itself should wait as `shotSettled` does (requested of INT, test/e2e/lib/harness.mjs `viewTabStep`).
 */
async function settleAtBottom(ctx) {
  await ctx.page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await ctx.page.waitForTimeout(900)
}

/** Competition ranks (1, 2, =3, =3, 5) of the engine's values, highest first; equal within floating-point noise. */
function engineRanks(values) {
  const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
  return values.map((v) => `${values.filter((w) => same(w, v)).length > 1 ? '=' : ''}${values.filter((w) => w > v && !same(w, v)).length + 1}`)
}

/** Truncation to `d` decimals on the value's decimal text at 12 significant digits (as `t2`). */
const tN = (x, d) => {
  const [i = '0', f = ''] = Math.abs(Number(x.toPrecision(12))).toString().split('.')
  return `${i}.${f.padEnd(d, '0').slice(0, d)}`
}

/**
 * The pairs of rows that print alike at 2 decimals and rank apart, each with the fewest decimals that print them apart:
 * what the note under the table must name.
 */
function collisions(values, ranks) {
  const out = []
  for (let i = 0; i < values.length; i++)
    for (let j = 0; j < values.length; j++) {
      if (i === j || tN(values[i], 2) !== tN(values[j], 2) || ranks[i] === ranks[j] || values[i] < values[j]) continue
      let d = 3
      while (d < 8 && tN(values[i], d) === tN(values[j], d)) d += 1
      out.push({ hi: i, lo: j, d })
    }
  return out
}

/**
 * In the page: the bars of a strength table ('sb' or 'bb'), row by row: the track, its axis ticks with their labels'
 * values, each part's box, each deduction's, the net mark's and the required tick's (CSS px).
 */
function barGeometry(kind) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const t = panel?.querySelector(`.view-strength table.st-bars.${kind}`)
  if (!t) return null
  const R = (el) => {
    const r = el.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom }
  }
  const labels = [...t.querySelectorAll('thead .sbar-axis span')].map((x) => Number(x.textContent.trim().replace('−', '-')))
  return [...t.querySelectorAll('tbody tr')].map((tr) => {
    const tk = tr.querySelector('.sbar-track')
    return {
      track: R(tk),
      ticks: [...tk.querySelectorAll(':scope > s')].map((x, i) => ({ v: labels[i], x: (R(x).l + R(x).r) / 2 })),
      segs: [...tk.querySelectorAll('.seg')].map((x) => ({ key: x.dataset.part, ...R(x) })),
      ded: [...tk.querySelectorAll('.ded')].map((x) => ({ key: x.dataset.part, ...R(x) })),
      net: [...tk.querySelectorAll('.net')].map((x) => ({ ...R(x), c: (R(x).l + R(x).r) / 2 })),
      req: [...tk.querySelectorAll('.req')].map((x) => ({ ...R(x), c: (R(x).l + R(x).r) / 2 })),
    }
  })
}

/**
 * The bars' geometry against the engine (independent of the view's layout code): the axis scale from the first and
 * last tick, each part's drawn width = value × scale − 2 px (± 0.6), every deduction in the lane under the track (its
 * top ≥ the track's bottom + 2) spanning the net total to the stack's end less the gap, the net mark at the total with
 * its cap 3 px above the track, and (Ṣaḍbala: `required`) the required caret at the requirement, wholly above the track.
 */
function barOffences(rows, engineRows, keys, required = false) {
  const off = []
  rows.forEach((row, i) => {
    const e = engineRows[i]
    if (!e) return off.push(`row ${i + 1}: no engine row`)
    const [a, z] = [row.ticks[0], row.ticks.at(-1)]
    if (!a || !z || !(z.v > a.v)) return off.push(`row ${i + 1}: no axis`)
    const k = (z.x - a.x) / (z.v - a.v)
    const X = (v) => a.x + (v - a.v) * k
    const vals = keys.map((key) => ({ key, v: e[key] / 60 }))
    const pos = vals.filter((p) => p.v > 0).reduce((s, p) => s + p.v, 0)
    const net = vals.reduce((s, p) => s + p.v, 0)
    for (const p of vals.filter((q) => q.v > 0)) {
      const seg = row.segs.find((x) => x.key === p.key)
      const want = p.v * k - 2
      if (want > 0.6 && (!seg || Math.abs(seg.r - seg.l - want) > 0.6)) off.push(`row ${i + 1} ${p.key}: drawn ${seg ? (seg.r - seg.l).toFixed(2) : 'none'} px for ${want.toFixed(2)}`)
    }
    if (vals.some((p) => p.v < 0)) {
      if (row.ded.some((d) => d.t < row.track.b + 2)) off.push(`row ${i + 1}: a deduction over the track (${row.ded.map((d) => d.t.toFixed(1)).join(', ')} against ${row.track.b.toFixed(1)})`)
      const lo = Math.min(...row.ded.map((d) => d.l))
      const hi = Math.max(...row.ded.map((d) => d.r))
      if (Math.abs(lo - X(net)) > 0.6 || Math.abs(hi - (X(pos) - 2)) > 0.6) off.push(`row ${i + 1}: the deduction spans ${lo.toFixed(2)}–${hi.toFixed(2)}, want ${X(net).toFixed(2)}–${(X(pos) - 2).toFixed(2)}`)
      if (row.net.length !== 1 || Math.abs(row.net[0].c - X(net)) > 0.6) off.push(`row ${i + 1}: net mark at ${row.net[0]?.c.toFixed(2)}, total at ${X(net).toFixed(2)}`)
      else if (Math.abs(row.track.t - row.net[0].t - 3) > 0.6 || row.net[0].b < row.track.b + 6.4) off.push(`row ${i + 1}: the net mark runs ${row.net[0].t.toFixed(1)}–${row.net[0].b.toFixed(1)}, want 3 px above the track's ${row.track.t.toFixed(1)} to the lane's foot`)
    } else if (row.ded.length || row.net.length) off.push(`row ${i + 1}: a deduction drawn with no negative part`)
    if (required) {
      const want = X(e.required / 60)
      const q = row.req[0]
      if (row.req.length !== 1) off.push(`row ${i + 1}: ${row.req.length} required marks`)
      else if (Math.abs(q.c - want) > 0.6 || q.b > row.track.t - 0.5 || q.r - q.l > 8) off.push(`row ${i + 1}: required caret ${q.l.toFixed(1)}–${q.r.toFixed(1)} × ${q.t.toFixed(1)}–${q.b.toFixed(1)}, want centred on ${want.toFixed(2)} above the track's ${row.track.t.toFixed(1)}`)
    } else if (row.req.length) off.push(`row ${i + 1}: a required mark on a table without one`)
  })
  return off
}

/**
 * The shared PNG reader (lib/varies.mjs), re-exported for dashas.mjs and vargas.mjs, which import it from here until they
 * import it from the shared module themselves; this step keeps no copy of its own.
 */
export { decodePng }

/**
 * Pixels (QA round 2): no part of a bar is cut by a column of the surface colour inside the track. The net mark's 1 px
 * --bg-surface halo split the part the total fell in into two outlined boxes, so a five-part bar read as six. Each
 * row's track is captured in device pixels and read along its middle line across every part's inside (its 1 px
 * outline and the anti-aliased edge left out; the 2 px gaps between parts lie outside the parts' boxes): a pixel within
 * 8 of --bg-surface on every channel is a gap. Returns the offences and the number of parts read.
 */
async function partGaps(ctx, kind) {
  const { page } = ctx
  const table = ctx.panel().locator(`.view-strength table.st-bars.${kind}`)
  await table.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(150)
  const g = await table.evaluate((t) => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--bg-surface)'
    t.appendChild(probe)
    const surf = getComputedStyle(probe).color
    probe.remove()
    const ws = t.closest('.workspace')?.getBoundingClientRect()
    return {
      surf: (surf.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number),
      dpr: devicePixelRatio,
      ws: ws ? { t: ws.top, b: ws.bottom } : null,
      rows: [...t.querySelectorAll('tbody tr')].map((tr) => {
        const tk = tr.querySelector('.sbar-track')
        const r = tk.getBoundingClientRect()
        return {
          g: tr.querySelector('th')?.textContent.replace(/\s+/g, ' ').trim(),
          track: { l: r.left, t: r.top, r: r.right, b: r.bottom },
          segs: [...tk.querySelectorAll('.seg')].map((x) => ({ key: x.dataset.part, l: x.getBoundingClientRect().left, r: x.getBoundingClientRect().right })),
        }
      }),
    }
  })
  const off = []
  let parts = 0
  // Each drawn part's ink as rendered (the commonest device pixel along its inside: the net rule, 2 px, may cross it)
  // and the empty track's, for the ink check (`inkSpread`).
  const inks = []
  for (const row of g.rows) {
    if (g.ws && (row.track.t < g.ws.t || row.track.b > g.ws.b)) {
      off.push(`${row.g}: track outside the workspace's view`)
      continue
    }
    const clip = { x: Math.floor(row.track.l), y: Math.floor(row.track.t), width: Math.ceil(row.track.r) - Math.floor(row.track.l), height: Math.ceil(row.track.b) - Math.floor(row.track.t) }
    const img = decodePng(await page.screenshot({ clip }))
    const k = img.w / clip.width
    const y = Math.round(((row.track.t + row.track.b) / 2 - clip.y) * k)
    const drawn = []
    for (const s of row.segs) {
      const x0 = Math.ceil((s.l + 1 - clip.x) * k) + 1
      const x1 = Math.floor((s.r - 1 - clip.x) * k) - 1
      if (x1 <= x0) continue
      parts += 1
      const hits = []
      const seen = new Map()
      for (let x = x0; x <= x1; x++) {
        const px = img.px(x, y)
        if (px.every((v, i) => Math.abs(v - g.surf[i]) <= 8)) hits.push(x)
        const key = px.join(',')
        seen.set(key, (seen.get(key) ?? 0) + 1)
      }
      if (hits.length) off.push(`${row.g} ${s.key}: ${hits.length} surface-coloured device px inside the part, from ${(hits[0] / k + clip.x).toFixed(1)}`)
      drawn.push({ key: s.key, rgb: [...seen].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number) })
    }
    // The track's own ink: right of the last part when the stack stops short of the track's end, else not read.
    const end = Math.max(...row.segs.map((s) => s.r))
    const tx0 = Math.ceil((end + 3 - clip.x) * k)
    const tx1 = Math.floor((row.track.r - 2 - clip.x) * k)
    inks.push({ g: row.g, parts: drawn, track: tx1 - tx0 >= 4 ? img.px(Math.round((tx0 + tx1) / 2), y) : null })
  }
  return { off, parts, inks }
}

/** CIELAB L* of an 8-bit sRGB colour (D65), from its relative luminance; independent of the view's code. */
function lstar([r, g, b]) {
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y
}

/**
 * U6 QA round 3 (161-strength-1440-dark.png): the dark Ceṣṭā, Naisargika and Dṛk parts were rgb(74,77,85), (52,55,63)
 * and (35,38,46) on a (18,23,37) track, told apart by their outlines alone. From the rendered pixels of every row: each
 * pair of neighbouring parts, and the last part against the empty track beside it, differ by at least 8 in L*. Returns
 * the offences and the smallest difference read.
 */
function inkSpread(inks) {
  const off = []
  let min = Infinity
  let pairs = 0
  for (const row of inks) {
    const ls = row.parts.map((p) => lstar(p.rgb))
    for (let i = 1; i < ls.length; i++) {
      const d = Math.abs(ls[i] - ls[i - 1])
      pairs += 1
      min = Math.min(min, d)
      if (d < 8) off.push(`${row.g} ${row.parts[i - 1].key}/${row.parts[i].key}: L* ${ls[i - 1].toFixed(1)} / ${ls[i].toFixed(1)} (rgb ${row.parts[i - 1].rgb} / ${row.parts[i].rgb})`)
    }
    if (row.track && ls.length) {
      const d = Math.abs(ls.at(-1) - lstar(row.track))
      pairs += 1
      min = Math.min(min, d)
      if (d < 8) off.push(`${row.g} ${row.parts.at(-1).key}/track: L* ${ls.at(-1).toFixed(1)} / ${lstar(row.track).toFixed(1)}`)
    }
  }
  return { off, min, pairs }
}

/**
 * In the page (cohesion QA): the Components head as it stands, its height, and below its card's top the baselines of
 * its title, its note and each of its profile control's labels, and the control's top and bottom edges.
 */
function compHead() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const card = panel?.querySelector('.view-strength section.st-comp')
  const head = card?.querySelector('.st-head')
  const seg = head?.querySelector('.segmented')
  if (!card || !head || !seg) return null
  const top = card.getBoundingClientRect().top
  const r2 = (v) => Math.round(v * 100) / 100
  const base = (el) => {
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    el.appendChild(m)
    const b = m.getBoundingClientRect().bottom
    m.remove()
    return r2(b - top)
  }
  const sr = seg.getBoundingClientRect()
  return {
    h: r2(head.getBoundingClientRect().height),
    title: base(head.querySelector('h2')),
    note: base(head.querySelector('.h-note')),
    labels: [...seg.querySelectorAll('label > span')].map(base),
    segTop: r2(sr.top - top),
    segBottom: r2(sr.bottom - top),
  }
}

/**
 * In the page: the Avasthā card head (S6) as compHead reads the Components head: its height, and the baselines of its
 * title, its note and its convention chip's key and value, from the card's top.
 */
function avHead() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const card = panel?.querySelector('.view-strength section.st-av')
  const head = card?.querySelector('.st-head')
  const cv = head?.querySelector('.st-conv .cv')
  if (!card || !head || !cv) return null
  const top = card.getBoundingClientRect().top
  const r2 = (v) => Math.round(v * 100) / 100
  const base = (el) => {
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    el.appendChild(m)
    const b = m.getBoundingClientRect().bottom
    m.remove()
    return r2(b - top)
  }
  const cr = cv.getBoundingClientRect()
  return { h: r2(head.getBoundingClientRect().height), title: base(head.querySelector('h2')), note: base(head.querySelector('.h-note')), k: base(cv.querySelector('.k')), v: base(cv.querySelector('b')), chipTop: r2(cr.top - top), chipBottom: r2(cr.bottom - top) }
}

/** In the page: the measures behind the layout checks (DETAIL QA, U6.md). */
function layoutFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-strength')
  if (!root) return null
  const box = (el) => el.getBoundingClientRect()
  const textLeft = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    return Math.round(rg.getBoundingClientRect().left * 10) / 10
  }
  // the conventions strip under the lead (`.st-convs`): the Avasthā card's own chip stands in its head (S6)
  const chips = [...root.querySelectorAll('.st-convs .st-conv .cv')]
  const vst = root.querySelector('table.st-vst')
  const ik = root.querySelector('table.st-ikt')
  const kv = [...root.querySelectorAll('.st-kv .kv')]
  const ikRules = ik ? [...ik.querySelectorAll('tr')].map((tr) => Math.round(box(tr).bottom * 10) / 10) : []
  return {
    chipRows: new Set(chips.map((c) => Math.round(box(c).top))).size,
    tracks: vst ? [...new Set([...vst.querySelectorAll('tbody .mb')].map((m) => Math.round(box(m).width * 100) / 100))] : [],
    ikHeads: ik ? [...ik.querySelectorAll('thead th span')].map(textLeft) : [],
    ikBars: ik ? [...ik.querySelectorAll('tbody tr:first-child .mb')].map((m) => Math.round(box(m).left * 10) / 10) : [],
    names: [...new Set([...root.querySelectorAll('table.st-bars tbody th .gname')].map(textLeft))],
    // every Kāla row rule (the last row has none) against the nearest Iṣṭa / Kaṣṭa rule
    kalaMiss: kv.slice(0, -1).map((r) => Math.min(...ikRules.map((y) => Math.abs(y - box(r).bottom)))),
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

async function engineStrength(page) {
  return page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    const place = places.value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    return { shadbala: r.value.strength.shadbala, bhavaBala: r.value.strength.bhavaBala, vimshopaka: r.value.vargas.vimshopaka, avasthas: r.value.avasthas }
  })
}

/**
 * Truncate to 2 decimals as the view prints (display §4: cut, never rounded), done on the value's decimal text at 12
 * significant digits, so a score whose double sits a hair under its value (8.7999…) is read as that value (8.80).
 * Independent of the view's code. U+2212 for a negative value that does not print as zero.
 */
const t2 = (x) => {
  const [i = '0', f = ''] = Math.abs(Number(x.toPrecision(12))).toString().split('.')
  const t = `${i}.${f.padEnd(2, '0').slice(0, 2)}`
  return `${x < 0 && Number(t) !== 0 ? '−' : ''}${t}`
}

/**
 * In the page: every card title of the view whose text (the Devanagari gloss and tags aside) is set in more than one
 * face (`mixed`), and every title not in the UI face (Inter) at 500 (`off`): one rule for every screen's panel titles,
 * the display face being for identity only (chart names, sheet titles, dates).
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
      if (!t.textContent.trim() || !el || el.closest('.deva-gloss, .tag')) continue
      faces.add(getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim())
    }
    for (const x of faces) all.add(x)
    if (faces.size > 1) mixed.push(`"${h.textContent.trim()}": ${[...faces].join(' + ')}`)
    const weight = getComputedStyle(h).fontWeight
    if ([...faces].some((x) => x !== 'Inter') || weight !== '500') off.push(`"${h.textContent.trim()}": ${[...faces].join(' + ')} ${weight}`)
  }
  return { n: heads.length, mixed, off, faces: [...all] }
}

/**
 * In the page: the height of every body row of the view's tables matching `sel` (DESIGN rows 24), and, for each graha
 * button in a row, its name's text box against a figure of the row in the same size (the bottoms of two text boxes in
 * one face and size meet when their baselines do).
 */
function rowFacts({ cls, sel }) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  const tables = [...(root?.querySelectorAll(sel) ?? [])]
  const off = []
  const base = []
  const baseOff = []
  // A cell's first text outside buttons and drawings, and the bottom of its glyph box (a range on the text node alone:
  // a cell's own box takes in its bar, the mini bars' grid). Words only a screen reader hears (`.visually-hidden`: the
  // empty value's "none", W15) are no figure of the row: their 1 px box is clipped, not set on the line.
  const firstText = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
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
    const name = t.className.replace('ptable ', '')
    for (const tr of t.querySelectorAll('tbody tr')) {
      n += 1
      const h = Math.round(tr.getBoundingClientRect().height * 100) / 100
      if (h !== 24) off.push(`${name} row ${n}: ${h} px`)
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
      if (Math.abs(d) > 0.01) baseOff.push(`${name} "${btn.textContent}" ${d > 0 ? '+' : ''}${d} px`)
    }
  }
  return { n, off, base, baseOff, tables: tables.map((t) => t.className.replace('ptable ', '')) }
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
 * ChartView's), leaving out source citations ("BPHS 27", "BPHS 72.3–5", and, since the Avasthā card (S6) cites its
 * verses and scheme, "BPHS 45.8", "BPHS ch. 45", "Phaladīpikā 3.18") and varga keys ("D9"), which keep Latin digits
 * across the app; and how many texts carry Devanagari digits.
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
    const rest = t.replace(/(?:\bBPHS|Phaladīpikā)(?: ch\.)? \d+(?:\.\d+)?(?:[–-]\d+)?/gu, '').replace(/\bD\d{1,2}\b/g, '')
    if (/[0-9]/.test(rest)) latin.add(t.slice(0, 48))
  }
  return { deva, latin: [...latin] }
}

/**
 * In the page: every bar axis on screen (`.sbar-axis`: Ṣaḍbala, Bhāva bala), its labels as written, the least clear
 * space between neighbouring labels (their boxes, left to right; negative where two overlap) and whether every label is
 * inside the axis; and the `--font-ui` / `--font-display` stacks at the view's root against the document's: the view
 * sets none of its own, so its Devanagari digits are base.css's app-wide faces (one scale, 117 %; a view face at 115 %
 * drew them 2 % smaller than the status bar's, test/ui/tokens.test.ts).
 */
function axisFit() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-strength')
  if (!root) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const axes = [...root.querySelectorAll('.sbar-axis')]
    .filter((a) => a.getClientRects().length)
    .map((a) => {
      const box = a.getBoundingClientRect()
      const spans = [...a.children].map((x) => ({ t: x.textContent.trim(), b: x.getBoundingClientRect() }))
      const gaps = spans.slice(1).map((x, i) => r2(x.b.left - spans[i].b.right))
      return { labels: spans.map((x) => x.t), gap: gaps.length ? Math.min(...gaps) : null, inside: spans.every((x) => x.b.left >= box.left - 0.5 && x.b.right <= box.right + 0.5) }
    })
  const stack = (el) => ['--font-ui', '--font-display'].map((v) => getComputedStyle(el).getPropertyValue(v).trim()).join(' | ')
  return { axes, view: stack(root), doc: stack(document.documentElement) }
}

/**
 * In the page: the Avasthā card's rows (S6: Dīptādi on the Strength surface): each row's graha, its Dīptādi state as
 * written and the state's other script (the tooltip), the deciding clause and its verse, the clause's Unverified tag
 * (`uv`: its word, the tooltip it sits under, whether it is drawn in --caution, its height and font; null without
 * one), the Bālādi and Jāgradādi states; the card's head note and its convention chip.
 */
function avasthaRows() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const sec = panel?.querySelector('.view-strength section.st-av')
  if (!sec) return null
  // The text as seen: without the words a screen reader hears in place of a glyph (`.sr-text`: the empty value's
  // "none", W15), so a node's state reads "—" as drawn; `none` says whether each "—" is spoken "none".
  const seen = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('.sr-text')) x.remove()
    return c.textContent
  }
  const tx = (el) => seen(el).replace(/\s+/g, ' ').trim()
  const none = (td) =>
    (tx(td).match(/—/g) ?? []).length === [...(td?.querySelectorAll('[aria-hidden="true"]') ?? [])].filter((x) => x.textContent === '—' && x.nextElementSibling?.classList.contains('sr-text') && x.nextElementSibling.textContent === 'none').length
  const probe = document.createElement('i')
  probe.style.color = 'var(--caution)'
  sec.appendChild(probe)
  const caution = getComputedStyle(probe).color
  probe.remove()
  const uvOf = (td) => {
    const b = td?.querySelector('.badge-unverified')
    if (!b) return null
    const cs = getComputedStyle(b)
    return { text: tx(b), tip: b.closest('[title]')?.getAttribute('title') ?? '', caution: cs.color === caution, h: b.getBoundingClientRect().height, font: `${cs.fontWeight} ${cs.fontSize}` }
  }
  return {
    heads: [...sec.querySelectorAll('table.st-avt thead th')].map(tx),
    rows: [...sec.querySelectorAll('table.st-avt tbody tr')].map((tr) => {
      const td = tr.querySelectorAll('td')
      return {
        g: tx(tr.querySelector('th')),
        state: tx(td[0]),
        stateTip: td[0]?.getAttribute('title') ?? '',
        why: tx(td[1]),
        verse: tx(td[1]?.querySelector('.t3')),
        uv: uvOf(td[1]),
        baladi: tx(td[2]),
        jagrat: tx(td[3]),
        jagratTip: td[3]?.getAttribute('title') ?? '',
        // every drawn "—" in the row is the one empty value, spoken "none" (W15)
        spokenNone: [...td].every(none),
      }
    }),
    // the chip's key and value as read: two flex items, so one space between them (as the chips' own check reads them)
    chip: [sec.querySelector('.st-conv button.cv .k'), sec.querySelector('.st-conv button.cv b')].map(tx).join(' '),
    disputed: Boolean(sec.querySelector('.st-conv .badge')),
    // the chip's Unverified tag (`uvOf`), and its vertical centre against the Disputed tag's beside it
    chipUv: (() => {
      const cv = sec.querySelector('.st-conv button.cv')
      const u = uvOf(cv)
      const mid = (el) => (el ? (el.getBoundingClientRect().top + el.getBoundingClientRect().bottom) / 2 : null)
      return u && { ...u, dy: Math.round((mid(cv.querySelector('.badge-unverified')) - mid(cv.querySelector('.badge-disputed'))) * 100) / 100 }
    })(),
  }
}

const BALADI = { BALA: 'Bāla', KUMARA: 'Kumāra', YUVA: 'Yuvā', VRIDDHA: 'Vṛddha', MRITA: 'Mṛta' }
const JAGRAT = { JAGRAT: 'Jāgrat', SWAPNA: 'Svapna', SUSHUPTI: 'Suṣupti', UNDEFINED: '—' }
const AV_IDS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

/** A Dīptādi rule id's verse in words, independent of the view (`BPHS45.8/…` → "BPHS 45.8", `PD3.18/…` → "Phaladīpikā 3.18"). */
function verseOf(id) {
  const m = /^(BPHS|PD)(\d+)\.(\d+)\//.exec(id ?? '')
  return m ? `${m[1] === 'PD' ? 'Phaladīpikā' : 'BPHS'} ${m[2]}.${m[3]}` : null
}

/**
 * A Dīptādi rule id whose clause no source holds, independent of the view: Phaladīpikā's varga test for a neutral's sign
 * (Śānta `PD3.18/saumya-varga`, Khala `PD3.19/papa-varga`; jaimini-misc §11.3.9 Q6, the engine's "UNVERIFIED, held by no
 * source").
 */
const isVargaClause = (id) => /^PD3\.1[89]\/(saumya|papa)-varga$/.test(id ?? '')

/**
 * Whether a Dīptādi state rests on that unverified test, by the engine's own fields: its clause is the test (Śānta,
 * Khala), or the engine marks it `restsOnVargaTest` (jaimini-misc §11.3.1: a Śakta raised from Khala, a Nipīḍita lowered
 * from Śānta; the reference chart's Ma and Ju).
 */
const restsOnTest = (d) => d !== null && d !== undefined && (isVargaClause(d.ruleId) || d.restsOnVargaTest === true)

/** The scheme chip's Unverified reason as the check reads it (W6): the varga test, and the states that rest on it. */
const SCHEME_UV = /^Unverified: Śānta and Khala rest on a varga test, .*name no vargas, weights or signs\. A Śakta raised from Khala, or a Nipīḍita lowered from Śānta, in a neutral’s sign rests on it too\.$/

/**
 * The Avasthā rows as read (`avasthaRows`, in a Latin label mode) against the engine's avasthās: each graha's Dīptādi
 * state (IAST shown, Devanagari in the tooltip; the nodes a dash with the reason), the clause in words cited to its own
 * verse (never the engine's id), the shared Unverified tag after the verse on exactly the states that rest on a clause
 * no source holds (`restsOnTest`; W6: the word, the clause's or the scheme's reason in its tooltip, --caution, the
 * DESIGN tag's 17 px and 600 10.5 px), and the Bālādi and Jāgradādi states.
 */
function avasthaOffences(av, avasthas) {
  const dp = avasthas?.deeptadi
  return (av?.rows ?? []).flatMap((r, i) => {
    const p = AV_IDS[i]
    const d = dp?.byPlanet[p] ?? null
    const out = []
    if (d ? r.state !== d.iast || r.stateTip !== d.devanagari : r.state !== '—' || !/has no Dīptādi state: both lists rate the seven grahas only\.$/.test(r.stateTip)) out.push(`${p} Dīptādi "${r.state}" (${r.stateTip}) for ${d?.iast ?? '—'}`)
    if (d ? r.verse !== verseOf(d.ruleId) || r.why.length <= r.verse.length + 3 || /[A-Z]{2,}\d|\//.test(r.why) : r.why !== '—') out.push(`${p} basis "${r.why}" for ${d?.ruleId ?? '—'}`)
    // W6 (Wave 2A residue): tagged exactly where the state rests on the unverified test; the clause's own reason on the
    // test's clauses, the scheme's (the chip's) on a state the engine marks `restsOnVargaTest`.
    const uvWant = restsOnTest(d)
    const tipOk = (t) => (isVargaClause(d?.ruleId) ? /^Unverified: .*ṣaḍvarga test.*no source states\.$/.test(t) : SCHEME_UV.test(t))
    if (uvWant !== (r.uv !== null)) out.push(`${p} ${uvWant ? 'no' : 'an'} Unverified tag on ${d?.ruleId ?? '—'}${d?.restsOnVargaTest ? ' (restsOnVargaTest)' : ''}`)
    else if (r.uv && !(r.uv.text === 'Unverified' && tipOk(r.uv.tip) && r.uv.caution && Math.abs(r.uv.h - 17) < 0.5 && r.uv.font === '600 10.5px' && r.why.endsWith(`${r.verse} Unverified`)))
      out.push(`${p} Unverified tag "${r.uv.text}" (tip "${r.uv.tip}", ${r.uv.caution ? '' : 'not '}--caution, ${r.uv.h} px, ${r.uv.font}; cell "${r.why}")`)
    if (!r.spokenNone) out.push(`${p}: a "—" a screen reader does not hear as "none" (W15)`)
    if (r.baladi !== BALADI[avasthas.baladi[p]]) out.push(`${p} Bālādi "${r.baladi}" for ${avasthas.baladi[p]}`)
    const j = avasthas.jagradadi[p]
    if (r.jagrat !== JAGRAT[j] || (j === 'UNDEFINED' && !/no Jāgradādi state/.test(r.jagratTip))) out.push(`${p} Jāgradādi "${r.jagrat}" for ${j}`)
    return out
  })
}

/**
 * The schemes a Dīptādi source line names in its subject, the words before its first colon: the check's own reading of
 * the shown lines, independent of the view (`deeptadiDisputes` sorts them by the catalogue's `disputed.options`, never
 * by their words): `bphs` and `pd`, each true when the subject names BPHS or Phaladīpikā as a whole word.
 */
function sourceNames(line) {
  const subject = line.split(':')[0] ?? ''
  return { bphs: /(?<![\p{L}\p{N}])BPHS(?![\p{L}\p{N}])/u.test(subject), pd: /(?<![\p{L}\p{N}])Phaladīpikā(?![\p{L}\p{N}])/u.test(subject) }
}

/** In the page: the Avasthā card's convention chip and its region: aria-expanded, the region's text and its source lines. */
function avasthaSources() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const cv = panel?.querySelector('.view-strength section.st-av .st-conv button.cv')
  const region = cv ? document.getElementById(cv.getAttribute('aria-controls') ?? '') : null
  const tx = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  return {
    expanded: cv?.getAttribute('aria-expanded') ?? null,
    shown: Boolean(region && !region.hidden && region.getClientRects().length > 0),
    chip: tx(cv),
    text: tx(region),
    items: [...(region?.querySelectorAll('li') ?? [])].map(tx),
  }
}

function barFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const t = panel?.querySelector('.view-strength table.st-bars.sb')
  if (!t) return null
  const rows = [...t.querySelectorAll('tbody tr')].map((tr) => {
    const td = tr.querySelectorAll('td')
    return {
      g: tr.querySelector('th .gab')?.textContent.trim(),
      req: tr.querySelectorAll('.sbar .req').length,
      segs: tr.querySelectorAll('.sbar .seg').length,
      total: td[1]?.textContent.trim(),
      required: td[2]?.textContent.trim(),
      ratio: td[3]?.querySelector('.v')?.textContent.trim(),
      rank: td[4]?.textContent.trim(),
    }
  })
  // Every painted part of the bars against the tokens they must never use.
  const probe = document.createElement('i')
  panel.appendChild(probe)
  const tok = {}
  for (const name of ['--positive', '--negative', '--accent']) {
    probe.style.backgroundColor = `var(${name})`
    tok[name] = getComputedStyle(probe).backgroundColor
  }
  probe.remove()
  const hits = []
  let painted = 0
  for (const el of panel.querySelectorAll('.view-strength .sbar *, .view-strength .mb, .view-strength .mb *, .view-strength .sbar-legend .sw')) {
    const cs = getComputedStyle(el)
    for (const v of [cs.backgroundColor, cs.fill]) {
      if (!v || v === 'rgba(0, 0, 0, 0)') continue
      painted += 1
      for (const [name, c] of Object.entries(tok)) if (v === c) hits.push(`${el.className} ${name}`)
    }
    if (/(positive|negative|accent)/.test(cs.backgroundImage)) hits.push(`${el.className} gradient`)
  }
  const conv = [...panel.querySelectorAll('.view-strength .st-conv .cv')].map((li) => li.textContent.replace(/\s+/g, ' ').trim())
  // The ratios' ink against --text-1, and the Disputed tag's look against Settings' tag (settings.css .view-settings
  // .badge: sunken, --text-2, 600 10.5, height 17, radius 3, no case change).
  probe.style.color = 'var(--text-1)'
  probe.style.backgroundColor = 'var(--bg-sunken)'
  panel.appendChild(probe)
  const text1 = getComputedStyle(probe).color
  const sunken = getComputedStyle(probe).backgroundColor
  probe.style.color = 'var(--text-2)'
  const text2 = getComputedStyle(probe).color
  probe.remove()
  const inks = [...t.querySelectorAll('td.ratio .v')].map((el) => getComputedStyle(el).color)
  const badges = [...panel.querySelectorAll('.view-strength .st-conv .badge')].map((b) => {
    const cs = getComputedStyle(b)
    return {
      text: b.textContent.trim(),
      ok: cs.fontSize === '10.5px' && cs.fontWeight === '600' && cs.color === text2 && cs.backgroundColor === sunken && Math.round(b.getBoundingClientRect().height) === 17 && cs.borderTopLeftRadius === '3px' && cs.textTransform === 'none',
      look: `${cs.fontWeight} ${cs.fontSize} ${cs.color} on ${cs.backgroundColor}, h ${b.getBoundingClientRect().height}, r ${cs.borderTopLeftRadius}, ${cs.textTransform}`,
    }
  })
  return { rows, hits, painted, tok, conv, inks, text1, badges }
}

/** The Viṃśopaka card's scheme columns, in its order (Strength.tsx `SCHEMES`). */
const VS_SCHEMES = ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga']

/** What a screen reader hears after a marked value (the Vargas view's words; planetFacts `VARIES_SR`). */
const VARIES_SR = ', varies with birth time'

/** The title every mark ends with (planetFacts `VARIES_TITLE`, W16: the dotted rule plus the unknown-time title). */
const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'

/** The title of a value an unknown time leaves with none to show (vargaView `UNDETERMINED_TITLE`, R-U). */
const UNDETERMINED_TITLE = 'The birth time is unknown: this changes within the birth day, so no value is shown.'

/**
 * A card head's tag over values marked one by one: the one sentence of the Jaimini, Strength and Aṣṭakavarga views
 * (jaiminiView `VARIES_MARKED`, W17; Strength's own said "Values in grey … change within the birth day").
 */
const VARIES_MARKED = 'The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.'

/**
 * In the page, on an unknown-time chart: the Strength view's varies marks as drawn. Each card head's "varies with birth
 * time" tag (its tooltip, or null); each Ṣaḍbala and Bhāva bala figure's mark (the shared `.st-varies` / `.vy`) and its
 * look (--text-3 with a dotted underline, the Vargas view's `.vg-varies`; the mark's own text in that grey), and the
 * Bhāva bala row head's sign; each Components cell by row label and graha (in the profile shown); each Iṣṭa and Kaṣṭa
 * figure and whether its bar reads in --text-3; each Kāla context row by its label (its marks, their looks, and the
 * spoken words); each Viṃśopaka cell (its score's mark, its look and spoken words, the cell's class, its bar in
 * --text-3, its tooltip); each Avasthā row's marks (Dīptādi, clause, Bālādi, Jāgradādi), each with its look and its
 * cell's tooltip, and whether the Dīptādi state's own text reads in --text-3 (its emphasis is dropped under the mark);
 * the Avasthā column heads' marks, looks and tooltips.
 */
function variesMarks() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const v = panel?.querySelector('.view-strength')
  if (!v) return null
  const probe = document.createElement('i')
  probe.style.color = 'var(--text-3)'
  probe.style.backgroundColor = 'var(--text-3)'
  v.appendChild(probe)
  const grey = getComputedStyle(probe).color
  const greyBg = getComputedStyle(probe).backgroundColor
  probe.remove()
  const looks = (el) => {
    if (!el) return false
    const cs = getComputedStyle(el)
    return cs.color === grey && cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted'
  }
  const mark = (el) => el?.querySelector('.st-varies') ?? null
  // a mark as drawn: there, in the look, every text inside it in the mark's grey (a name's own ink would leave only the
  // rule grey), and the words a screen reader hears after it
  const markOf = (el) => {
    const m = mark(el)
    if (!m) return { marked: false, looks: false, sr: '', title: '' }
    const inner = [...m.querySelectorAll('*')].filter((e) => !e.classList.contains('visually-hidden') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    return { marked: true, looks: looks(m) && inner.every((e) => getComputedStyle(e).color === grey), sr: [...m.querySelectorAll(':scope > .visually-hidden')].map((e) => e.textContent).join(''), title: m.getAttribute('title') ?? '' }
  }
  const tag = (cls) => {
    const t = v.querySelector(`section.${cls} > .st-head .tag.varies`)
    return t ? (t.getAttribute('title') ?? '') : null
  }
  const rows = (sel) => [...v.querySelectorAll(`${sel} tbody tr`)]
  // what a pointer over a row shows (SCOPE C143): the bar's title, the rank cell's own, and (Bhāva bala) the row head's
  const titles = (tr, td, rank) => ({ bar: td[0]?.querySelector('.sbar')?.getAttribute('title') ?? null, rankTip: td[rank]?.getAttribute('title') ?? null })
  return {
    tags: Object.fromEntries(['st-sb', 'st-comp', 'st-ik', 'st-ctx', 'st-av', 'st-bb', 'st-vs'].map((c) => [c, tag(c)])),
    sb: rows('table.st-bars.sb').map((tr) => {
      const td = tr.querySelectorAll('td')
      // the ratio's verdict as a screen reader hears it: its hidden words and its check's name
      const verdict = [...(td[3]?.querySelectorAll('.visually-hidden, [aria-label]') ?? [])].map((e) => e.getAttribute('aria-label') ?? e.textContent).join(' ')
      return { total: markOf(td[1]), required: markOf(td[2]), ratio: markOf(td[3]), rank: markOf(td[4]), check: Boolean(td[3]?.querySelector('.ck svg')), verdict, ...titles(tr, td, 4) }
    }),
    bb: rows('table.st-bars.bb').map((tr) => {
      const td = tr.querySelectorAll('td')
      return { sign: markOf(tr.querySelector('th')), total: markOf(td[1]), rank: markOf(td[2]), head: tr.querySelector('th')?.getAttribute('title') ?? null, ...titles(tr, td, 2) }
    }),
    comp: rows('table.st-ct').map((tr) => ({ label: tr.querySelector('th')?.textContent.trim() ?? '', cells: [...tr.querySelectorAll('td')].map(markOf) })),
    ik: rows('table.st-ikt').map((tr) => {
      const td = tr.querySelectorAll('td')
      const bar = (c) => Boolean(c?.querySelector('.mb > i')) && getComputedStyle(c.querySelector('.mb > i')).backgroundColor === greyBg
      return { ishta: markOf(td[1]), kashta: markOf(td[3]), bars: [bar(td[0]), bar(td[2])] }
    }),
    ctx: [...v.querySelectorAll('section.st-ctx .st-kv .kv')].map((kv) => {
      const ms = [...kv.querySelectorAll('dd .st-varies')]
      return {
        k: kv.querySelector('dt')?.textContent.trim() ?? '',
        n: ms.length,
        looks: ms.every((m) => looks(m)),
        text: [...kv.querySelectorAll('dd .st-varies')].map((m) => m.textContent.trim()).join(' | '),
        sr: [...kv.querySelectorAll('dd .st-varies > .visually-hidden')].map((e) => e.textContent).join(''),
        // what a hover over a marked fact shows: the mark's title, or that of a titled name inside it
        titles: ms.flatMap((m) => [m, ...m.querySelectorAll('[title]')].map((e) => e.getAttribute('title') ?? '')),
      }
    }),
    vs: rows('table.st-vst').map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => {
        const m = mark(td)
        const fig = td.querySelector('.vb .v')
        const span = td.querySelector('.mb > i.mb-span')
        const rng = td.querySelector('.vb .v .st-rng')
        const und = td.querySelector('.vb .v .st-undet')
        return {
          has: Boolean(td.querySelector('.vb')),
          marked: Boolean(m),
          cls: td.classList.contains('is-varies'),
          looks: looks(m),
          sr: m?.querySelector('.visually-hidden')?.textContent ?? '',
          title: m?.getAttribute('title') ?? '',
          // the printed figure without its hidden words, the range's title and hidden words, the bar's solid and span
          fig: fig ? [...fig.querySelectorAll('*')].filter((e) => e.classList.contains('visually-hidden')).reduce((t, e) => t.replace(e.textContent, ''), fig.textContent).trim() : null,
          rngTitle: rng?.getAttribute('title') ?? null,
          undet: Boolean(und) && looks(und) && und.classList.contains('vy') ? und.getAttribute('title') : null,
          rngSr: rng?.querySelector('.visually-hidden')?.textContent ?? null,
          fill: Boolean(td.querySelector('.mb > i:not(.mb-span)')),
          span: Boolean(span),
          spanLooks: Boolean(span) && getComputedStyle(span).borderTopStyle === 'dotted',
          fits: !fig || fig.scrollWidth <= fig.clientWidth + 0.5,
          tip: td.querySelector('.vb')?.getAttribute('title') ?? '',
        }
      }),
    ),
    av: rows('table.st-avt').map((tr) => {
      const td = tr.querySelectorAll('td')
      const cell = (el) => ({ marked: Boolean(mark(el)), looks: looks(mark(el)), tip: el?.getAttribute('title') ?? '', title: mark(el)?.getAttribute('title') ?? '' })
      const state = td[0]?.querySelector('.st-state')
      return { deeptadi: cell(td[0]), stateGrey: Boolean(state) && getComputedStyle(state).color === grey, why: cell(td[1]), baladi: cell(td[2]), jagrat: cell(td[3]) }
    }),
    avHeads: [...v.querySelectorAll('table.st-avt thead th')].map((th) => ({ text: th.textContent.replace(/\s+/g, ' ').trim(), marked: Boolean(mark(th)), looks: looks(mark(th)), tip: th.getAttribute('title') ?? '' })),
  }
}

/** The Components rows by label, each to its engine key family (Strength.tsx `COMPONENT_ROWS`; strength keys, UT-7.2). */
const COMP_KEY = {
  'Sthāna bala': 'sthana',
  Ucca: 'uchcha',
  Saptavargaja: 'saptavargaja',
  D1: 'saptavargaja.D1',
  D2: 'saptavargaja.D2',
  D3: 'saptavargaja.D3',
  D7: 'saptavargaja.D7',
  D9: 'saptavargaja.D9',
  D12: 'saptavargaja.D12',
  D30: 'saptavargaja.D30',
  Ojayugma: 'ojayugma',
  Kendrādi: 'kendradi',
  Drekkāṇa: 'drekkana',
  'Dig bala': 'dig',
  'Kāla bala': 'kala',
  Natonnata: 'natonnata',
  Pakṣa: 'paksha',
  Tribhāga: 'tribhaga',
  Abda: 'abda',
  Māsa: 'masa',
  Vāra: 'vara',
  Horā: 'hora',
  Ayana: 'ayana',
  Yuddha: 'yuddha',
  'Ceṣṭā bala': 'cheshta',
  'Naisargika bala': 'naisargika',
  'Dṛk bala': 'drik',
  Total: 'total',
  Required: 'required',
}

/**
 * The Kāla context rows by label, in the card's row order, each to the engine key that judges it (W14; Strength.tsx
 * `strengthMarks`): the birth's part by the Tribhāga row, a lord by its row's key, the Ahargaṇa by `strength.ahargana`
 * (the local mean date of strength §B3.4 turns inside every Chennai day, at 00:08:53 IST: the engine lists the key on
 * the unknown-time chart, and the count is marked); the Natures row by `natures.<P>` and the Moon's own pakṣa value by
 * `natures.Mo` under `byNature` only, read in `variesOffences`.
 */
const CTX_KEY = { Birth: 'strength.shadbala.tribhaga', 'Abda lord': 'strength.shadbala.abda', 'Māsa lord': 'strength.shadbala.masa', 'Vāra lord': 'strength.shadbala.vara', 'Horā lord': 'strength.shadbala.hora', Ahargaṇa: 'strength.ahargana' }

/**
 * The Strength view's varies marks (`variesMarks`) against the engine's own keys (`ChartResult.indeterminate`, W8,
 * W14): every value by its own key, in the look with its text in the grey, and a card's tag exactly when some value on
 * it is marked, with the sentence that says which (never a card-wide tag over values the day cannot move). Ṣaḍbala: a
 * total and its ratio by `strength.shadbala.total.<P>` (no check symbol beside a marked ratio), a rank by the row's
 * `strength.shadbala.total`, the requirement by `strength.shadbala.required.<P>`. Components: each cell by
 * `strength.shadbala.<C>.<P>` (a Saptavargaja varga row by `strength.shadbala.saptavargaja.<V>.<P>`), so Naisargika and
 * Required are plain while the record holds all day. Iṣṭa / Kaṣṭa: both figures, and their bars in the varies ink, by
 * `strength.ishtaKashta.<P>`. Kāla context: each row by its key (`CTX_KEY`), the Natures row's grahas by `natures.<P>`,
 * the varies words said once per row. Bhāva bala (the record's key `strength`, the only one it has): each total, rank
 * and the row head's sign. A Viṃśopaka score is read against the engine (ruling C7): a score the engine does not list
 * (`vargas.vimshopaka.<scheme>.<P>`) prints the record's score, truncated, unmarked; a listed score prints VA2's day range
 * (`unknownTime.vimshopakaDayRange`) where that range holds the record's score and spans more than a point, plain,
 * `lo–hi`, titled `Over the birth day: lo to hi (the birth time is unknown).`, its bar solid to lo with the dotted span to
 * hi; a listed score with no such range prints `undetermined` in the mark (titled so, no fill, the cell's class), and
 * the card's tag only when some score is undetermined; every figure fits its cell. An Avasthā state exactly when its graha's own key is listed (`avasthas.baladi.<P>`;
 * `avasthas.deeptadi.<P>` for the Dīptādi state and the clause deciding it, the key covering the state and its rule;
 * `avasthas.jagradadi.<P>`), in the look, with the varies words in a state's tooltip; a column head only where the
 * engine lists the record's key (`avasthas.deeptadi`, `avasthas.jagradadi`) and no graha's own of that kind; the card's
 * tag when anything on it is marked.
 */
/**
 * SCOPE C143, read from the marks (`variesMarks`) against the engine's keys: a Ṣaḍbala bar's title (the working chart's
 * parts, total and requirement) ends in the unknown-time title exactly when the engine lists a value it states (the
 * total, the requirement or one of the six parts), a rank cell's title when the rank is marked; a marked ratio says no
 * verdict (neither `meets` nor `below the required minimum`) and an unmarked one says one; every Bhāva bala bar, row
 * head and rank title ends in it exactly when the record's key `strength` is listed. The bars keep their ink.
 */
const SB_BAR_PARTS = ['sthana', 'dig', 'kala', 'cheshta', 'naisargika', 'drik']
const VERDICT = /meets the required minimum|below the required minimum/g
function rowTitleOffences(m, eng) {
  const keys = new Set(eng.indeterminate ?? [])
  const out = []
  if (!m) return ['no Strength view']
  const SEVEN = AV_IDS.slice(0, 7)
  const sbKey = (c, p) => keys.has(p ? `strength.shadbala.${c}.${p}` : `strength.shadbala.${c}`)
  const ends = (t) => t.endsWith(` ${VARIES_TITLE}`) || t === VARIES_TITLE
  const title = (t, want, what, need = true) => {
    if (t === null) return void (need && out.push(`${what}: no title`))
    if (ends(t) !== want) out.push(`${what}: title "${t}" for the engine's ${want}`)
    else if (!want && t.includes(VARIES_TITLE)) out.push(`${what}: title "${t}" holds the unknown-time title`)
  }
  m.sb.forEach((r, i) => {
    const p = SEVEN[i]
    title(r.bar, sbKey('total', p) || sbKey('required', p) || SB_BAR_PARTS.some((c) => sbKey(c, p)), `Ṣaḍbala ${p} bar`)
    title(r.rankTip, sbKey('total'), `Ṣaḍbala ${p} rank cell`, false)
    const said = r.verdict.match(VERDICT)?.length ?? 0
    if (said !== (sbKey('total', p) ? 0 : 1)) out.push(`Ṣaḍbala ${p} ratio: says "${r.verdict}" for the engine's ${sbKey('total', p)}`)
  })
  const bbAll = keys.has('strength')
  m.bb.forEach((r, i) => {
    title(r.bar, bbAll, `Bhāva bala ${i + 1} bar`)
    title(r.head, bbAll, `Bhāva bala ${i + 1} row head`)
    title(r.rankTip, bbAll, `Bhāva bala ${i + 1} rank cell`, false)
  })
  return out
}

function variesOffences(m, eng) {
  const keys = new Set(eng.indeterminate ?? [])
  const out = []
  if (!m) return ['no Strength view']
  const SEVEN = AV_IDS.slice(0, 7)
  const sbKey = (c, p) => keys.has(p ? `strength.shadbala.${c}.${p}` : `strength.shadbala.${c}`)
  // one marked value as drawn against the engine's answer: marked exactly then, in the look, titled (the host's own
  // words, then the unknown-time title, W16), saying the varies words
  const cell = (c, want, what, spoken = true) => {
    if (!c) return void out.push(`${what}: no cell`)
    if (c.marked !== want) out.push(`${what}: ${c.marked ? 'marked' : 'unmarked'} for the engine's ${want}`)
    else if (want && !(c.looks && c.title.endsWith(VARIES_TITLE) && c.sr === (spoken ? VARIES_SR : ''))) out.push(`${what}: look ${c.looks}, title "${c.title}", spoken "${c.sr}"`)
  }
  const tag = (cls, any, what) => {
    if ((m.tags[cls] !== null) !== any) out.push(`${what} tag ${m.tags[cls] !== null ? 'shown' : 'absent'} with ${any ? 'some' : 'no'} value marked`)
    else if (any && m.tags[cls] !== VARIES_MARKED) out.push(`${what} tag tip "${m.tags[cls]}"`)
  }
  let any = false
  m.sb.forEach((r, i) => {
    const p = SEVEN[i]
    const t = sbKey('total', p)
    any ||= t || sbKey('required', p) || sbKey('total')
    cell(r.total, t, `Ṣaḍbala ${p} total`)
    cell(r.ratio, t, `Ṣaḍbala ${p} ratio`)
    cell(r.rank, sbKey('total'), `Ṣaḍbala ${p} rank`)
    cell(r.required, sbKey('required', p), `Ṣaḍbala ${p} required`)
    if (t && r.check) out.push(`Ṣaḍbala ${p}: a check symbol beside a ratio the day moves`)
  })
  if (m.sb.length !== 7) out.push(`Ṣaḍbala: ${m.sb.length} rows`)
  tag('st-sb', any, 'Ṣaḍbala')
  any = false
  for (const r of m.comp) {
    const k = COMP_KEY[r.label]
    if (!k) {
      out.push(`Components row "${r.label}" has no key family`)
      continue
    }
    if (r.cells.length !== 7) out.push(`Components ${r.label}: ${r.cells.length} cells`)
    r.cells.forEach((c, j) => {
      const want = sbKey(k, SEVEN[j])
      any ||= want
      cell(c, want, `Components ${r.label} ${SEVEN[j]}`)
    })
  }
  if (m.comp.length < 8) out.push(`Components: ${m.comp.length} rows`)
  tag('st-comp', any, 'Components')
  any = false
  m.ik.forEach((r, i) => {
    const want = keys.has(`strength.ishtaKashta.${SEVEN[i]}`)
    any ||= want
    cell(r.ishta, want, `Iṣṭa ${SEVEN[i]}`)
    cell(r.kashta, want, `Kaṣṭa ${SEVEN[i]}`)
    if (r.bars.some((b) => b !== want)) out.push(`Iṣṭa / Kaṣṭa ${SEVEN[i]}: bars in the varies ink ${r.bars.join(' / ')} for the engine's ${want}`)
  })
  tag('st-ik', any, 'Iṣṭa and Kaṣṭa')
  any = false
  for (const r of m.ctx) {
    let want
    if (r.k in CTX_KEY) want = CTX_KEY[r.k] !== null && keys.has(CTX_KEY[r.k])
    else if (r.k === 'Natures') want = SEVEN.some((p) => keys.has(`natures.${p}`))
    else if (/pakṣa$/.test(r.k)) want = eng.context?.moonPakshaMode === 'byNature' && keys.has('natures.Mo')
    else if (r.k === 'Yuddha') want = (eng.context?.yuddha ?? []).some((y) => sbKey('yuddha', y.victor) || sbKey('yuddha', y.loser))
    else {
      out.push(`Kāla context row "${r.k}" unknown here`)
      continue
    }
    any ||= want
    // the varies words once per row (the Natures row: once per marked graha); every mark, and every titled name inside
    // one, ends with the unknown-time title
    if ((r.n > 0) !== want || (want && !(r.looks && r.sr === VARIES_SR.repeat(r.k === 'Natures' ? r.n : 1) && r.titles.every((t) => t.endsWith(VARIES_TITLE)))))
      out.push(`Kāla context ${r.k}: ${r.n} marks "${r.text}" (look ${r.looks}, spoken "${r.sr}", titles ${JSON.stringify(r.titles)}) for the engine's ${want}`)
  }
  tag('st-ctx', any, 'Kāla bala context')
  const bbAll = keys.has('strength')
  m.bb.forEach((r, i) => {
    cell(r.sign, bbAll, `Bhāva bala ${i + 1} sign`)
    cell(r.total, bbAll, `Bhāva bala ${i + 1} total`)
    cell(r.rank, bbAll, `Bhāva bala ${i + 1} rank`)
  })
  tag('st-bb', bbAll && m.bb.length > 0, 'Bhāva bala')
  out.push(...rowTitleOffences(m, eng))
  const grahas = AV_IDS.filter((p) => VS_SCHEMES.some((s) => eng.vimshopaka[s][p]))
  if (m.vs.length !== grahas.length) out.push(`Viṃśopaka: ${m.vs.length} rows for ${grahas.length} grahas`)
  any = false
  m.vs.forEach((row, i) =>
    row.forEach((c, j) => {
      const p = grahas[i]
      const s = VS_SCHEMES[j]
      const rec = eng.vimshopaka[s]?.[p]
      if (c.has !== Boolean(rec)) return out.push(`Viṃśopaka ${s} ${p}: ${c.has ? 'drawn' : 'no score'} for ${rec ? 'a score' : 'none'}`)
      if (!rec) return
      const listed = keys.has(`vargas.vimshopaka.${s}.${p}`)
      const r = eng.dayRange?.[s]?.[p]?.score
      const ranged = listed && r && r.lo <= rec.score + 1e-9 && rec.score <= r.hi + 1e-9 && r.lo < r.hi
      const undetermined = listed && !ranged
      any ||= undetermined
      const at = `Viṃśopaka ${s} ${p} (engine ${rec.score}${listed ? `, listed, VA2 ${r ? `${r.lo} to ${r.hi}` : 'none'}` : ''})`
      const drawn = `"${c.fig}", marked ${c.marked}, cell ${c.cls}, fill ${c.fill}, span ${c.span}, title "${c.title || c.rngTitle}", fits ${c.fits}`
      if (!c.fits) out.push(`${at}: the figure overflows its cell (${drawn})`)
      if (undetermined) {
        if (!(c.fig === 'undetermined' && !c.marked && c.undet === UNDETERMINED_TITLE && c.cls && !c.fill && !c.span)) out.push(`${at}: drawn ${drawn}, undetermined mark ${c.undet} for undetermined`)
      } else if (ranged) {
        const want = `${t2(r.lo)}–${t2(r.hi)}`
        if (!(c.fig === want && !c.marked && !c.cls && c.fill && c.span && c.spanLooks && c.rngTitle === `Over the birth day: ${t2(r.lo)} to ${t2(r.hi)} (the birth time is unknown).` && c.rngSr === ' over the birth day' && c.tip.includes(`${t2(r.lo)} to ${t2(r.hi)} of 20 over the birth day`)))
          out.push(`${at}: drawn ${drawn} for the day's ${want}`)
      } else if (!(c.fig === t2(rec.score) && !c.marked && !c.cls && c.fill && !c.span && !c.tip.includes('varies'))) out.push(`${at}: drawn ${drawn} for ${t2(rec.score)}`)
    }),
  )
  if ((m.tags['st-vs'] !== null) !== any) out.push(`Viṃśopaka tag ${m.tags['st-vs'] !== null ? 'shown' : 'absent'} with ${any ? 'some' : 'no'} score undetermined`)
  if (any && m.tags['st-vs'] !== VARIES_MARKED) out.push(`Viṃśopaka tag tip "${m.tags['st-vs']}"`)
  const own = (kind) => AV_IDS.filter((p) => keys.has(`avasthas.${kind}.${p}`))
  const whole = (kind) => own(kind).length === 0 && keys.has(`avasthas.${kind}`)
  const dW = whole('deeptadi')
  const jW = whole('jagradadi')
  let avCell = false
  m.av.forEach((r, i) => {
    const p = AV_IDS[i]
    const dP = keys.has(`avasthas.deeptadi.${p}`)
    const want = { deeptadi: dP, why: dP, baladi: keys.has(`avasthas.baladi.${p}`), jagrat: keys.has(`avasthas.jagradadi.${p}`) }
    for (const [k, w] of Object.entries(want)) {
      avCell ||= w
      const c = r[k]
      // the clause cell has no tooltip of its own (its relation names carry theirs); a state's cell ends with the
      // unknown-time title exactly when it is marked, its own words first (W16: it ended ", varies with birth time" or
      // "This may change within the birth day."); every mark carries that title
      const tipOk = k === 'why' || (c.tip.endsWith(`. ${VARIES_TITLE}`) === w && !c.tip.includes(VARIES_SR))
      if (c.marked !== w || (w && !(c.looks && c.title.endsWith(VARIES_TITLE))) || !tipOk) out.push(`Avasthā ${p} ${k}: marked ${c.marked}, look ${c.looks}, tip "${c.tip}", title "${c.title}" for the engine's ${w}`)
    }
    if (want.deeptadi && !r.stateGrey) out.push(`Avasthā ${p}: the marked Dīptādi state keeps its ink (the varies look reaches only its underline)`)
  })
  const headWant = [false, dW, dW, false, jW]
  m.avHeads.forEach((h, i) => {
    if (h.marked !== headWant[i] || (h.marked && !(h.looks && /may change within the birth day: the engine judges this column for the day as a whole/.test(h.tip)))) out.push(`Avasthā head "${h.text}": marked ${h.marked}, look ${h.looks}, tip "${h.tip}" for ${headWant[i]}`)
  })
  const avAny = dW || jW || avCell
  if ((m.tags['st-av'] !== null) !== avAny) out.push(`Avasthā tag ${m.tags['st-av'] !== null ? 'shown' : 'absent'} for ${avAny}`)
  return out
}

/**
 * In the page: each marked Avasthā value (`.st-varies`), in table order (row index into AV_IDS, column key as
 * `variesMarks`): its text without the visually hidden words, whether it holds Devanagari (a `sa-Deva` / `hi` run), the
 * box of that text (left, right), its baseline (a zero-size inline-block set on it and removed at once), the inner
 * bottom of its cell (above the row's rule: the line the rule must stay inside), the mark's ink (its colour: the dotted
 * rule is currentColor), the surface under it and the rule's computed offset: the box lib/varies.mjs `readRule` reads.
 */
function variesRuleBoxes() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const v = panel?.querySelector('.view-strength')
  if (!v) return null
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  const cols = ['deeptadi', 'why', 'baladi', 'jagrat']
  const out = []
  ;[...v.querySelectorAll('table.st-avt tbody tr')].forEach((tr, i) =>
    [...tr.querySelectorAll('td')].forEach((td, j) => {
      const m = td.querySelector('.st-varies')
      if (!m) return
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
      const cell = td.getBoundingClientRect()
      out.push({
        row: i,
        col: cols[j],
        text: rg.toString().replace(/\s+/g, ' ').trim(),
        deva: Boolean(m.querySelector(':is([lang="sa-Deva"], [lang="hi"])')),
        l: b.left,
        r: b.right,
        base,
        lineBottom: cell.bottom - parseFloat(getComputedStyle(td).borderBottomWidth || '0'),
        ink: rgb(getComputedStyle(m).color),
        surf: surface(td),
        offset: getComputedStyle(m).textUnderlineOffset,
      })
    }),
  )
  return out
}

/**
 * Every marked Avasthā value has its dotted rule whole (U6 QA: in Devanagari the rule ran through the matras and
 * skip-ink cut it into stray dots), read by the shared reader (lib/varies.mjs `readRule`, `ruleFaults`, W18): three dots
 * or more, no gap between two dots wider than one pattern gap (a dotted 1 px rule's gaps are 1 px; skip-ink's cut around
 * a matra is 4 px or more), the first dot within 1.5 px of the text's left edge and the last within 2.5 px of its right
 * (a dot's pitch and its phase), and its foot inside the cell, above the row's rule. A value with Devanagari in it has,
 * besides, at least one pixel row of clear surface between the letters' lowest ink (the ु / ू / ृ, a subscript र) and
 * the rule: the matras' ink would otherwise fill the cuts on the row the dots are read on and hide them. Latin keeps
 * the Vargas view's 3 px rule, which the descenders of p and g end just above, so its clear rows are reported, not
 * required. Saturn's Jāgradādi state (सुषुप्ति / Suṣupti on the test chart, the QA's case) must be among the values, in
 * Devanagari when `deva`.
 */
async function checkVariesRule(ctx, label, deva) {
  const boxes = (await ctx.page.evaluate(variesRuleBoxes)) ?? []
  const off = []
  const seen = []
  for (const b of boxes) {
    const who = `${AV_IDS[b.row]} ${b.col} "${b.text}"`
    if (!b.surf) {
      off.push(`${who}: no surface under it`)
      continue
    }
    const r = await readRule(ctx.page, b)
    const bad = ruleFaults(b, r, { inLine: true })
    seen.push(`${AV_IDS[b.row]} ${b.col} ${ruleSaid(b, r)}`)
    if (bad.length) off.push(`${who}: ${bad.join(', ')}${r ? ` [${r.runs.map(([s, e]) => `${s}–${e}`).join(' ')}]` : ''}`)
  }
  const sa = boxes.some((b) => AV_IDS[b.row] === 'Sa' && b.col === 'jagrat' && b.deva === deva)
  if (!sa) off.push(`Saturn's Jāgradādi state is not among the marked values${deva ? ' in Devanagari' : ''}`)
  ctx.check(
    boxes.length > 0 && off.length === 0,
    `${label}: under every marked Avasthā value the dotted rule runs whole across the text${deva ? ', clear of the matras' : ''}, inside its cell (${off.join('; ') || seen.join('; ')})`,
  )
}

export async function run(ctx) {
  const { page } = ctx
  await viewTabStep(ctx, 'Strength', 'strength', async () => {
    // T-TRAD (S16): the view's segments are Ṣaḍbala · Aṣṭakavarga · Gati, Ṣaḍbala the one shown (the Sūryāntara Dial's
    // own step, instruments/suryantara.mjs, opens a new chart's Strength without picking one)
    const segs = page.getByRole('radiogroup', { name: 'Strength view' })
    const segNames = await segs.getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    const onSb = await segs.getByRole('radio', { name: 'Ṣaḍbala', exact: true }).isChecked()
    ctx.check(segNames.join(' · ') === 'Ṣaḍbala · Aṣṭakavarga · Gati' && onSb, `Strength: the segments ${segNames.join(' · ')}, on Ṣaḍbala (${onSb})`)
    const eng = await engineStrength(page)
    const sb = eng.shadbala
    const f = await page.evaluate(barFacts)
    const ids = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
    const wrong = f
      ? f.rows.flatMap((r, i) => {
          const s = sb?.[ids[i]]
          if (!s) return [`${r.g}: no engine row`]
          const out = []
          if (r.req !== 1) out.push(`${r.g} has ${r.req} required ticks`)
          if (!/^\d+\.\d\d×$/.test(r.ratio ?? '')) out.push(`${r.g} ratio "${r.ratio}"`)
          if (r.total !== t2(s.rupas)) out.push(`${r.g} total ${r.total} ≠ ${t2(s.rupas)}`)
          if (r.required !== t2(s.required / 60)) out.push(`${r.g} required ${r.required} ≠ ${t2(s.required / 60)}`)
          if (r.ratio !== `${t2(s.ratio)}×`) out.push(`${r.g} ratio ${r.ratio} ≠ ${t2(s.ratio)}×`)
          return out
        })
      : ['no bars table']
    ctx.check(f && f.rows.length === 7 && wrong.length === 0, `Strength: 7 Ṣaḍbala bars, each with one required tick and a ratio, figures from the engine (${wrong.slice(0, 4).join('; ') || f.rows.map((r) => `${r.g} ${r.total}/${r.required} ${r.ratio} #${r.rank}`).join(', ')})`)
    // Ranks: the engine's unrounded ratios, competition-ranked here; rows printed alike and ranked apart are named.
    const ratios = ids.map((p) => sb?.[p]?.ratio ?? Number.NaN)
    const wantRanks = engineRanks(ratios)
    const sbNote = await page.evaluate(() => [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelector('.view-strength section.st-sb .rank-note')?.textContent.trim() ?? '')
    const sbColl = collisions(ratios, wantRanks)
    const sbMissing = sbColl.filter((c) => !(sbNote.includes(`(${tN(ratios[c.hi], c.d)}×)`) && sbNote.includes(`(${tN(ratios[c.lo], c.d)}×)`) && sbNote.indexOf(`(${tN(ratios[c.hi], c.d)}×)`) < sbNote.indexOf(`(${tN(ratios[c.lo], c.d)}×)`)))
    ctx.check(
      f && f.rows.map((r) => r.rank).join(' ') === wantRanks.join(' ') && sbMissing.length === 0 && (sbColl.length > 0) === /^Ranks follow the unrounded ratios: /.test(sbNote),
      `Strength: the Ṣaḍbala ranks follow the engine's unrounded ratios (${f?.rows.map((r, i) => `${r.g} ${tN(ratios[i], 4)} #${r.rank}`).join(', ')}; want ${wantRanks.join(' ')}), and the rows printed alike are named: "${sbNote}"`,
    )
    // Every part drawn at its full length; a deduction under the track, from the net total to the stack's end.
    const SB_KEYS = ['sthana', 'dig', 'kala', 'cheshta', 'naisargika', 'drik']
    const sbGeo = await page.evaluate(barGeometry, 'sb')
    const sbOff = sbGeo ? barOffences(sbGeo, ids.map((p) => sb?.[p]), SB_KEYS, true) : ['no bars']
    const sbDed = sbGeo?.filter((r) => r.ded.length).length ?? 0
    ctx.check(
      sbGeo && sbDed > 0 && sbOff.length === 0,
      `Strength: every Ṣaḍbala part is drawn at its full length, each of the ${sbDed} deductions lies under its track, from the net total (the mark, capped 3 px above the track) to the stack's end, and each required caret stands on the requirement above the track${sbOff.length ? ` (${sbOff.slice(0, 4).join('; ')})` : ''}`,
    )
    ctx.check(f && f.hits.length === 0 && f.painted > 40, `Strength: no bar element paints --positive, --negative or the accent (${f?.painted} painted parts${f?.hits.length ? `; found ${f.hits.slice(0, 4).join(', ')}` : ''})`)
    // Settings' Disputed tag in title case (the uppercase DISPUTED span was a second tag style).
    ctx.check(f && f.conv.some((c) => MOON_PAKSHA.test(c) && /Disputed$/.test(c)), `Strength: the conventions strip names the Moon's Pakṣa mode with the Disputed tag (${f?.conv.join(' | ')})`)
    ctx.check(
      f && f.badges.length >= 2 && f.badges.every((b) => b.ok && b.text === 'Disputed'),
      `Strength: each of the ${f?.badges.length} Disputed tags is Settings' tag, title case, sunken, 600 10.5, h 17, r 3, --text-2 (${[...new Set(f?.badges.map((b) => `"${b.text}" ${b.look}`))].join('; ')})`,
    )
    ctx.check(f && f.inks.length === 7 && f.inks.every((c) => c === f.text1), `Strength: every Ṣaḍbala ratio is in --text-1, over the minimum or under it (${[...new Set(f?.inks)].join(', ')}; --text-1 ${f?.text1})`)

    const ratioEdges = await page.evaluate(rightEdges, '.view-strength table.st-bars.sb td.ratio .v')
    ctx.check(ratioEdges.n === 7 && ratioEdges.edges.length === 1, `Strength: the 7 ratios share one right edge, check symbol or not (${ratioEdges.edges.join(', ')})`)

    // Viṃśopaka: each cell is the engine's score at its decimal value, truncated (the Vargas view prints the same).
    const SCHEMES = ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga']
    const vsRows = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-strength table.st-vst tbody tr')].map((tr) => ({ g: tr.querySelector('.gab')?.textContent.trim(), v: [...tr.querySelectorAll('td')].map((td) => td.querySelector('.vb .v')?.textContent.trim() ?? null) }))
    })
    const vsOff = []
    let vsN = 0
    for (const r of vsRows)
      r.v.forEach((t, i) => {
        const e = eng.vimshopaka[SCHEMES[i]][r.g]
        if (!e) return
        vsN += 1
        if (t !== t2(e.score)) vsOff.push(`${r.g} ${SCHEMES[i]}: ${t} for ${e.score}`)
      })
    const cell = (g, scheme) => vsRows.find((r) => r.g === g)?.v[SCHEMES.indexOf(scheme)]
    const named = [
      ['Ma', 'shadvarga'],
      ['Ve', 'shadvarga'],
      ['Mo', 'shodasavarga'],
    ].map(([g, k]) => `${g} ${k} ${cell(g, k)} (engine ${eng.vimshopaka[k][g]?.score})`)
    ctx.check(vsN >= 28 && vsOff.length === 0, `Strength: the ${vsN} Viṃśopaka cells are the engine's scores at their decimal values, truncated (${vsOff.slice(0, 4).join('; ') || named.join(', ')})`)

    // Bhāva bala: totals in rūpas, ranked on the engine's unrounded totals; rows printed alike and ranked apart named.
    const bb = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const sec = panel.querySelector('.view-strength section.st-bb')
      return {
        rows: [...sec.querySelectorAll('table.st-bars.bb tbody tr')].map((tr) => ({ total: tr.querySelectorAll('td')[1]?.textContent.trim(), rank: tr.querySelectorAll('td')[2]?.textContent.trim() })),
        note: sec.querySelector('.rank-note')?.textContent.trim() ?? '',
      }
    })
    const bbTotals = (eng.bhavaBala ?? []).map((r) => r.total / 60)
    const bbRanks = engineRanks(bbTotals)
    const bbOff = bb.rows.flatMap((r, i) => (r.total === t2(bbTotals[i] ?? Number.NaN) ? [] : [`bhāva ${i + 1} ${r.total}`]))
    const bbColl = collisions(bbTotals, bbRanks)
    const bbMissing = bbColl.filter((c) => !(bb.note.includes(`(${tN(bbTotals[c.hi], c.d)})`) && bb.note.includes(`(${tN(bbTotals[c.lo], c.d)})`)))
    ctx.check(
      bb.rows.length === 12 && bbOff.length === 0 && bb.rows.map((r) => r.rank).join(' ') === bbRanks.join(' ') && bbMissing.length === 0 && (bbColl.length > 0) === /^Ranks follow the unrounded totals: /.test(bb.note),
      `Strength: Bhāva bala totals are the engine's in rūpas, ranked on its unrounded totals (${[...bbOff].slice(0, 4).join('; ') || bb.rows.map((r) => `${r.total} #${r.rank}`).join(', ')}; want ${bbRanks.join(' ')})${bb.note ? `; "${bb.note}"` : ''}`,
    )
    const BB_KEYS = ['adhipati', 'dig', 'dayNight', 'occupation', 'drishti']
    const bbGeo = await page.evaluate(barGeometry, 'bb')
    const bbGeoOff = bbGeo ? barOffences(bbGeo, eng.bhavaBala ?? [], BB_KEYS) : ['no bars']
    const bbDed = bbGeo?.filter((r) => r.ded.length).length ?? 0
    ctx.check(bbGeo && bbGeoOff.length === 0, `Strength: every Bhāva bala part is drawn at its full length, and each of the ${bbDed} deductions lies under its track, from the net total (the mark) to the stack's end${bbGeoOff.length ? ` (${bbGeoOff.slice(0, 4).join('; ')})` : ''}`)

    // S6 (plan-final §6): the Dīptādi avasthā on a U6 surface, beside the Bālādi and Jāgradādi states. Each state is
    // the engine's, in the IAST of the label mode (the names module's Sanskrit mode), the nodes a dash with the reason;
    // the clause that decided it in words, never the engine's id, cited to its own verse (BPHS45.8/… to "BPHS 45.8");
    // the scheme in force a disputed convention chip in the card's head.
    const av = await page.evaluate(avasthaRows)
    const avOff = avasthaOffences(av, eng.avasthas)
    ctx.check(
      av && av.rows.length === 9 && avOff.length === 0 && av.heads.join(' | ') === 'Graha | Dīptādi | Decided by | Bālādi | Jāgradādi' && /^Dīptādi (BPHS ch\. 45|Phaladīpikā ch\. 3)$/.test(av.chip) && av.disputed && (av.chip === 'Dīptādi BPHS ch. 45') === (av.chipUv === null),
      `Strength: the Avasthā card gives each graha its Dīptādi state, the clause that decided it with its verse, and its Bālādi and Jāgradādi states, the engine's (${avOff.slice(0, 4).join('; ') || av?.rows.map((r) => `${r.g} ${r.state} · ${r.why} · ${r.baladi} · ${r.jagrat}`).join(' | ')}); scheme chip "${av?.chip}"${av?.disputed ? ', disputed' : ''}${av?.chipUv ? ', unverified' : ''} (BPHS ch. 45 rests on no unverified clause)`,
    )

    const faces = await page.evaluate(titleFaces, 'view-strength')
    ctx.check(
      faces.n >= 6 && faces.mixed.length === 0 && faces.off.length === 0,
      `Strength: each of the ${faces.n} card titles is set in the UI face, 500, as every screen's panel titles${faces.mixed.length || faces.off.length ? ` (${[...faces.mixed, ...faces.off].join('; ')})` : ` (${faces.faces.join(', ')})`}`,
    )
    // One lead-title treatment (cohesion QA): Ṣaḍbala as the Daśā lanes title, the prototype's `.dx-head h2`.
    const sbLead = await page.evaluate(leadTitle, '.view-strength section.st-sb .st-head h2')
    const glossed = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-strength .st-head h2')].filter((h) => h.querySelector('.deva-gloss')).map((h) => h.textContent.replace(/\s+/g, ' ').trim())
    })
    await ctx.openTab('Daśās')
    await ctx.panel().locator('.view-dashas .dx-head h2').waitFor()
    const dxLead = await page.evaluate(leadTitle, '.view-dashas .dx-head h2')
    await ctx.openTab('Strength')
    await ctx.panel().locator('.view-strength section.st-sb').waitFor()
    ctx.check(
      sameLead(sbLead, dxLead) && sbLead.boxFace === 'Inter' && /^500 19px\/24px /.test(sbLead.box) && /^Inter 500 19px /.test(sbLead.name) && Math.abs(sbLead.base - 19) < 0.05 && sbLead.parted,
      `Strength: the lead title is set, and stands, as the Daśā lanes title (Ṣaḍbala: ${sbLead?.boxFace} box ${sbLead?.box}, name ${sbLead?.name}, gloss ${sbLead?.gloss}, baseline ${sbLead?.base}, at ${sbLead?.x} / ${sbLead?.y}; Daśā: ${dxLead?.boxFace} box ${dxLead?.box}, name ${dxLead?.name}, gloss ${dxLead?.gloss}, baseline ${dxLead?.base}, at ${dxLead?.x} / ${dxLead?.y}), its text "${sbLead?.text}"`,
    )
    ctx.check(
      glossed.length >= 4 && glossed.every((t) => /\S [\u0900-\u097F]/.test(t)),
      `Strength: each of the ${glossed.length} titles with a gloss parts the name from it by a space (${glossed.join(' | ')})`,
    )
    // DESIGN rows 24, and a row's graha button names on its row's baseline.
    const rowsF = await page.evaluate(rowFacts, { cls: 'view-strength', sel: 'table.st-ct, table.st-ikt, table.st-vst, table.st-avt' })
    ctx.check(rowsF.off.length === 0 && rowsF.n >= 30, `Strength: every one of the ${rowsF.n} components, Iṣṭa / Kaṣṭa, Viṃśopaka and Avasthā rows is 24 px (${rowsF.off.slice(0, 6).join('; ') || rowsF.tables.join(', ')})`)
    ctx.check(rowsF.base.length >= 14 && rowsF.baseOff.length === 0, `Strength: each of the ${rowsF.base.length} graha buttons in those rows sets its name on its row's baseline${rowsF.baseOff.length ? ` (${rowsF.baseOff.slice(0, 4).join('; ')})` : ''}`)

    // A convention chip is a disclosure: it opens a region with the full convention, and closes it again.
    const chip = ctx.panel().locator('.view-strength .st-conv button.cv', { hasText: /(Moon|Candra|चन्द्र) pakṣa/ })
    await chip.click()
    const region = ctx.panel().getByRole('region', { name: MOON_PAKSHA })
    const open = { expanded: await chip.getAttribute('aria-expanded'), text: (await region.textContent()) ?? '' }
    await shotSettled(ctx, 'strength-convention-open')
    await chip.click()
    const closed = { expanded: await chip.getAttribute('aria-expanded'), hidden: await region.count() }
    ctx.check(
      open.expanded === 'true' && /Sources disagree/.test(open.text) && closed.expanded === 'false' && closed.hidden === 0,
      `Strength: the Moon pakṣa chip opens its region (aria-expanded ${open.expanded}: "${open.text.slice(0, 80)}…") and closes it (aria-expanded ${closed.expanded})`,
    )
    // Every convention, its chip and its open region (the Moon pakṣa's sources included): one spelling of a term on one
    // screen, so no hybrid "cheṣṭā" beside the view's "Ceṣṭā" (`hybridCh`), and the catalogue's words with typographic
    // apostrophes and quotes, as Settings shows the same words ("the Moon's" printed straight here, U6 QA).
    const chips = ctx.panel().locator('.view-strength .st-conv button.cv')
    const convs = []
    for (let i = 0; i < (await chips.count()); i += 1) {
      const c = chips.nth(i)
      await c.click()
      const chipText = ((await c.textContent()) ?? '').replace(/\s+/g, ' ').trim()
      const id = await c.getAttribute('aria-controls')
      const regionText = await page.evaluate((x) => document.getElementById(x ?? '')?.textContent?.replace(/\s+/g, ' ').trim() ?? '', id)
      convs.push({ chip: chipText, text: `${chipText} · ${regionText}`, region: regionText.length })
      await c.click()
    }
    const convOff = convs.flatMap((c) => textOffences(c.text).map((o) => `${c.chip}: ${o}`))
    const moonConv = convs.find((c) => MOON_PAKSHA.test(c.chip))
    ctx.check(
      convs.length >= 4 && convs.every((c) => c.region > 0) && /Sources disagree/.test(moonConv?.text ?? '') && convOff.length === 0,
      `Strength: the ${convs.length} conventions (${convs.map((c) => c.chip).join(' | ')}), each chip with its open region, the Moon pakṣa's sources included, write च as IAST c (no hybrid ch) and apostrophes and quotes typographic${convOff.length ? ` (${convOff.slice(0, 4).join('; ')})` : ''}`,
    )

    // The profile is visibility only: the summary rows keep their numbers in every profile.
    const tableText = () =>
      page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        return [...panel.querySelectorAll('.view-strength table.st-ct tbody tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim())
      })
    const summary = await tableText()
    await ctx.panel().getByRole('radio', { name: 'All' }).check()
    const all = await tableText()
    await shotSettled(ctx, 'strength-components-all')
    // The whole view in the All profile, its titles and accessible names too: the same two rules as the conventions.
    const viewText = await page.evaluate(viewWords, 'view-strength')
    const viewOff = textOffences(viewText)
    ctx.check(viewText.length > 2000 && viewOff.length === 0, `Strength in the All profile: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${viewText.length} characters of its text, titles and accessible names${viewOff.length ? ` (${viewOff.slice(0, 4).join('; ')})` : ''}`)
    // The Moon's Pakṣa bala: under BPHS (the default) it counts again as her Ceṣṭā bala; under Raman it is doubled and
    // her Ceṣṭā bala is 0. The Kāla bala context says which, and the components show it.
    const moon = await page.evaluate(async () => {
      const s = await window.jyotish.getSettings()
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const row = (label) => [...panel.querySelectorAll('.view-strength table.st-ct tbody tr')].find((tr) => tr.querySelector('th')?.textContent.trim() === label)
      const mo = (tr) => tr?.querySelectorAll('td')[1]?.textContent.trim() ?? null
      const kv = [...panel.querySelectorAll('.view-strength .st-kv .kv')].find((d) => /^(Moon|Candra|चन्द्र) pakṣa$/.test(d.querySelector('dt')?.textContent.trim() ?? ''))
      return { mode: s.value.calc.strength?.shadbala?.sunMoonCheshta ?? 'bphs', paksha: mo(row('Pakṣa')), cheshta: mo(row('Ceṣṭā bala')), said: kv?.querySelector('dd')?.textContent.replace(/\s+/g, ' ').trim() ?? '' }
    })
    const raman = moon.mode === 'raman'
    ctx.check(
      raman ? /doubled in Pakṣa bala, Ceṣṭā bala 0$/.test(moon.said) && Number(moon.cheshta) === 0 : /counted again as Ceṣṭā bala$/.test(moon.said) && moon.paksha !== null && moon.paksha === moon.cheshta,
      `Strength: the Kāla bala context says how the Moon's Pakṣa bala counts (${moon.mode}: "${moon.said}"), and her Ceṣṭā bala is ${moon.cheshta} against Pakṣa ${moon.paksha}`,
    )
    await ctx.panel().getByRole('radio', { name: 'Summary' }).check()
    ctx.check(all.length > summary.length && summary.every((row) => all.includes(row)), `Strength: the All profile shows ${all.length} component rows against ${summary.length}, every summary row unchanged`)

    // Iṣṭa / Kaṣṭa and the Kāla bala context sit between the components and Bhāva bala: look at them too.
    await ctx.panel().locator('.view-strength .st-pair').scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await shotSettled(ctx, 'strength-ishta-kala')

    // The label languages: every IAST word and every Devanagari word carries its lang.
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    for (const m of ['IAST', 'hi']) {
      await ctx.openTab('Overview')
      await ctx.setMode(m)
      await ctx.openTab('Strength')
      await ctx.panel().locator('.view-strength').waitFor()
      await ctx.panel().getByRole('radio', { name: 'All' }).check()
      const bad = await page.evaluate(untagged, 'view-strength')
      ctx.check(bad.length === 0, `Strength in the ${m === 'hi' ? 'Devanagari' : 'IAST'} mode: every IAST and Devanagari word carries its lang${bad.length ? ` (untagged: ${bad.slice(0, 6).join('; ')})` : ''}`)
      // The chips and the Kāla context keys in this mode, and each chip's key and value baselines.
      const keys = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        return {
          // a chip's key and value as read: two flex items, so one space between them
          chips: [...panel.querySelectorAll('.view-strength .st-conv .cv')].map((el) => [el.querySelector('.k'), el.querySelector('b')].map((x) => x?.textContent.replace(/\s+/g, ' ').trim() ?? '').join(' ')),
          dts: [...panel.querySelectorAll('.view-strength .st-kv dt')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
        }
      })
      const lines = await page.evaluate(chipBaselines)
      const offLine = lines.filter((c) => Math.abs(c.k - c.v) > 0.05)
      ctx.check(
        lines.length >= 4 && offLine.length === 0,
        `Strength in the ${m === 'hi' ? 'Devanagari' : 'IAST'} mode: in each of the ${lines.length} chips the key and the value stand on one baseline${offLine.length ? ` (${offLine.map((c) => `"${c.text}": key ${c.k}, value ${c.v}`).join('; ')})` : ` (${[...new Set(lines.map((c) => c.k))].join(', ')})`}`,
      )
      if (m === 'IAST') {
        const want = ['Ra Ke not rated', 'Ju Me full', 'Candra pakṣa']
        const all = [...keys.chips, ...keys.dts].join(' | ')
        ctx.check(
          want.every((w) => all.includes(w)) && keys.dts.includes('Candra pakṣa'),
          `Strength in the IAST mode: the chips and the Kāla context name their grahas by abbreviation, the Moon by her name ("Ra Ke not rated", "Ju Me full", "Candra pakṣa": ${all})`,
        )
        const words = await page.evaluate(viewWords, 'view-strength')
        const wordsOff = textOffences(words)
        ctx.check(words.length > 2000 && wordsOff.length === 0, `Strength in the IAST mode, All profile: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${words.length} characters of its text, titles and accessible names${wordsOff.length ? ` (${wordsOff.slice(0, 4).join('; ')})` : ''}`)
      }
      if (m === 'hi') {
        // A chip or a Kāla context key names its grahas as the rows do: by name, in Devanagari, and no Latin graha code
        // or name stays ("Ra Ke not rated", "Candra pakṣa" stood over rows reading "राहु", "चन्द्र"; cohesion QA).
        const all = [...keys.chips, ...keys.dts]
        const latin = all.filter((k) => k.split(/[\s,·]+/u).some((t) => GRAHA_LATIN.includes(t)))
        const want = ['राहु केतु not rated', 'गुरु बुध full', 'चन्द्र pakṣa']
        ctx.check(
          all.length >= 6 && latin.length === 0 && want.every((w) => all.join(' | ').includes(w)) && keys.dts.includes('चन्द्र pakṣa'),
          `Strength in the Devanagari mode: the chips and the Kāla context keys name their grahas in Devanagari, by name ("राहु केतु not rated", "गुरु बुध full", "चन्द्र pakṣa"), with no Latin graha code or name (${latin.join(' | ') || all.join(' | ')})`,
        )
        // W2 QA: one form per graha and sign, as on Jaimini (the view wrote "सू सूर्य", "श शनि" where Jaimini writes "शनि").
        const strays = await page.evaluate(shortFormsIn, ['view-strength', SHORT_ONLY_HI, []])
        const forms = await page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const root = panel?.querySelector('.view-strength')
          const words = (sel) => [...(root?.querySelectorAll(sel) ?? [])].map((x) => x.textContent.replace(/\s+/g, ' ').trim())
          return {
            buttons: words('button.st-g'),
            lords: words('.st-kv .gref'),
            natures: words('.st-kv .glist').flatMap((t) => t.split(' ')),
            heads: words('table.st-ct thead th').slice(1),
            signs: words('table.bb tbody th .gname'),
          }
        })
        ctx.check(
          strays &&
            strays.length === 0 &&
            forms.buttons.length >= 21 &&
            forms.buttons.every((b) => GRAHA_HI.includes(b)) &&
            forms.lords.length >= 4 &&
            forms.lords.every((g) => GRAHA_HI.includes(g)) &&
            forms.natures.length >= 1 &&
            forms.natures.every((g) => GRAHA_HI.includes(g)) &&
            forms.heads.length === 7 &&
            forms.heads.every((g) => GRAHA_HI.includes(g)) &&
            forms.signs.length === 12 &&
            forms.signs.every((x) => SIGN_HI.includes(x)),
          `Strength in Devanagari: every graha and sign is written once, by name (short forms: ${strays?.slice(0, 6).join('; ') || 'none'}; buttons ${[...new Set(forms.buttons)].join(' ')}; lords ${forms.lords.join(' ')}; natures ${forms.natures.join(' ')}; components heads ${forms.heads.join(' ')}; bhāva signs ${forms.signs.join(' ')})`,
        )
        // S6: the Avasthā states in Devanagari, the IAST their tooltip; the clause stays in words (English, with its verse).
        const avH = await page.evaluate(avasthaRows)
        const avHOff = (avH?.rows ?? []).flatMap((r, i) => {
          const d = eng.avasthas?.deeptadi?.byPlanet[AV_IDS[i]] ?? null
          return (d ? r.state === d.devanagari && r.stateTip === d.iast : r.state === '—') && GRAHA_HI.includes(r.g) ? [] : [`${r.g} "${r.state}" (${r.stateTip}) for ${d?.devanagari ?? '—'}`]
        })
        ctx.check(avH && avH.rows.length === 9 && avHOff.length === 0, `Strength in Devanagari: the Avasthā rows name each graha and its Dīptādi state in Devanagari, the IAST in the tooltip (${avHOff.slice(0, 4).join('; ') || avH?.rows.map((r) => `${r.g} ${r.state} ${r.baladi} ${r.jagrat}`).join(' | ')})`)
        await shotSettled(ctx, 'strength-devanagari')
      }
      await ctx.panel().getByRole('radio', { name: 'Summary' }).check()
    }
    await ctx.openTab('Overview')
    await ctx.setMode(was)
    await ctx.openTab('Strength')
    await settleAtBottom(ctx)
  })

  await ctx.step('Strength: Devanagari numerals', async () => {
    await setNumerals(ctx, 'devanagari')
    await ctx.openTab('Strength')
    await ctx.panel().getByRole('radio', { name: 'All' }).check()
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const got = await page.evaluate(latinDigits, 'view-strength')
    const axis = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-strength .sbar-axis span')].map((x) => x.textContent.trim())
    })
    const ranks = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-strength td.rank')].map((x) => x.textContent.trim())
    })
    ctx.check(
      got.deva > 100 && got.latin.length === 0 && axis.length > 0 && axis.every((a) => /^−?[०-९]+(\.[०-९]*[१-९])?$/.test(a)) && ranks.length === 19 && ranks.every((r) => /^=?[०-९]+$/.test(r)),
      `Strength with Devanagari numerals: every figure is in Devanagari digits (${got.deva} texts; axis ${axis.join(' ')}; ranks ${ranks.slice(0, 7).join(' ')}${got.latin.length ? `; Latin: ${got.latin.slice(0, 6).join(' | ')}` : ''})`,
    )
    await shotSettled(ctx, 'strength-devanagari-numerals')
    await page.locator('.view-strength .st-vs').scrollIntoViewIfNeeded()
    await shotSettled(ctx, 'strength-devanagari-numerals-vimshopaka')
    // At both sizes and in both schemes (the blocker of Wave 2A: a view face drew these digits at 115 %, the status bar's
    // at 117 %): the document's stacks, every axis label inside its axis with clear space to the next (4 px at least:
    // labels never touch), and the two bar cards shot whole for a 2x read of the axis.
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        const fit = await page.evaluate(axisFit)
        const t = theme.replace('parchment-', '')
        ctx.check(
          fit !== null && fit.view === fit.doc && fit.axes.length >= 2 && fit.axes.every((a) => a.inside && a.gap !== null && a.gap >= 4 && a.labels.every((l) => /^−?[०-९]+(\.[०-९]*[१-९])?$/.test(l))),
          `Strength ${w} ${t}, Devanagari numerals: the view sets the document's type stacks (${fit?.view === fit?.doc ? 'the same' : `${fit?.view} against ${fit?.doc}`}), so its digits are base.css's 117 % faces; every axis label is inside its axis with at least 4 px to the next (${fit?.axes.map((a) => `${a.labels.join(' ')}: least gap ${a.gap} px${a.inside ? '' : ', a label outside'}`).join('; ')})`,
        )
        await shotSettled(ctx, `strength-${w}-${t}-devanagari-numerals-shadbala`, ctx.panel().locator('.view-strength section.st-sb'))
        await shotSettled(ctx, `strength-${w}-${t}-devanagari-numerals-bhavabala`, ctx.panel().locator('.view-strength section.st-bb'))
      }
      await ctx.verifyNoOverflow(`Strength ${w}, Devanagari numerals`)
      await ctx.verifyNoClipping(`Strength ${w}, Devanagari numerals`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1440, 900)
    await ctx.panel().getByRole('radio', { name: 'Summary' }).check()
    await setNumerals(ctx, 'latin')
    await ctx.openTab('Strength')
  })

  await ctx.step('Strength: 1440 / 1280, light and dark', async () => {
    // The label language to come back to after each size's Devanagari shots (the radio group is on Overview).
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    await ctx.openTab('Strength')
    await ctx.panel().locator('.view-strength').waitFor()
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}`)
        for (const [kind, name] of [
          ['sb', 'Ṣaḍbala'],
          ['bb', 'Bhāva bala'],
        ]) {
          const gaps = await partGaps(ctx, kind)
          ctx.check(gaps.parts >= 30 && gaps.off.length === 0, `Strength ${w} ${theme.replace('parchment-', '')}: no ${name} part is cut by a surface-coloured column inside its track (${gaps.parts} parts read${gaps.off.length ? `; ${gaps.off.slice(0, 4).join('; ')}` : ''})`)
          const ink = inkSpread(gaps.inks)
          ctx.check(
            ink.pairs >= 20 && ink.off.length === 0,
            `Strength ${w} ${theme.replace('parchment-', '')}: every two neighbouring ${name} parts, and the last part against its track, differ by at least 8 in L* as rendered (${ink.pairs} pairs, smallest ${ink.min.toFixed(1)}${ink.off.length ? `; ${ink.off.slice(0, 4).join('; ')}` : ''})`,
          )
        }
        // The Bhāva bala table as partGaps left it (centred): the net rule on the ink-8 Adhipati part in each theme.
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-bhava`)
        // S6: the Avasthā card (Dīptādi with its deciding clause), at the workspace's top.
        await ctx.panel().locator('.view-strength section.st-av').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-avastha`)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        // The Moon pakṣa convention open at this size and theme: its sources' words as the reader sees them (U6 QA).
        const moonChip = ctx.panel().locator('.view-strength .st-conv button.cv', { hasText: /(Moon|Candra|चन्द्र) pakṣa/ })
        await moonChip.click()
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-convention`)
        await moonChip.click()
      }
      const L = await page.evaluate(layoutFacts)
      ctx.check(L && L.chipRows === 1, `Strength ${w}: the default conventions sit on one row (${L?.chipRows} rows)`)
      ctx.check(L && L.tracks.length === 1, `Strength ${w}: every Viṃśopaka bar track is one width, the last column's included (${L?.tracks.join(', ')} px)`)
      ctx.check(
        L && L.ikHeads.length === 2 && L.ikHeads.every((x, i) => Math.abs(x - L.ikBars[i]) < 0.5),
        `Strength ${w}: the Iṣṭa and Kaṣṭa heads start on their bars' x (heads ${L?.ikHeads.join(', ')}; bars ${L?.ikBars.join(', ')})`,
      )
      ctx.check(L && L.names.length === 1, `Strength ${w}: the Ṣaḍbala and Bhāva bala names start on one x (${L?.names.join(', ')})`)
      ctx.check(
        L && L.kalaMiss.length >= 6 && L.kalaMiss.every((d) => d < 1),
        `Strength ${w}: each Kāla bala context rule meets an Iṣṭa / Kaṣṭa row rule (off by ${L?.kalaMiss.map((d) => d.toFixed(1)).join(', ')} px)`,
      )
      // One card inset in both tiers (cohesion QA): every card on whole pixels, every title, Components' under its
      // control included, 10 px under its card's top and 14 px in; the lead where the Daśā lead stands at this size.
      const frames = await page.evaluate(cardFrames, 'view-strength')
      const framesOff = frameOffences(frames)
      ctx.check(frames && frames.length >= 6 && framesOff.length === 0, `Strength ${w}: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      // The Components head is one 24 px row like the others: its 28 px control reaches over it on negative margins,
      // the title, the note and the control's labels on one baseline (it had been a 28 px head, its title 2.5 px down).
      // The Avasthā head (S6) is one 24 px row too: its convention chip on the title's baseline (it hung under the title,
      // a 38 px head).
      const ah = await page.evaluate(avHead)
      ctx.check(
        ah && ah.h === 24 && [ah.note, ah.k, ah.v].every((b) => Math.abs(b - ah.title) < 0.5),
        `Strength ${w}: the Avasthā head is a 24 px row (${ah?.h}), its title, note and chip on one baseline (title ${ah?.title}, note ${ah?.note}, chip ${ah?.k} / ${ah?.v}; chip ${ah?.chipTop} to ${ah?.chipBottom} px under the card's top)`,
      )
      const ch = await page.evaluate(compHead)
      ctx.check(
        ch && ch.h === 24 && ch.labels.length === 4 && [ch.note, ...ch.labels].every((b) => Math.abs(b - ch.title) < 0.5),
        `Strength ${w}: the Components head is a 24 px row (${ch?.h}), its title, note and profile labels on one baseline (title ${ch?.title}, note ${ch?.note}, labels ${ch?.labels.join(' ')}; control ${ch?.segTop} to ${ch?.segBottom} px under the card's top)`,
      )
      await checkLeadAtSize(ctx, 'Strength', '.view-strength section.st-sb .st-head h2', '.view-strength section.st-sb', w)
      await ctx.verifyNoOverflow(`Strength ${w}`)
      await ctx.verifyNoClipping(`Strength ${w}`)
      // The Devanagari label mode at this size, in both themes (W2 QA: one form per graha and sign, "शनि" for "श शनि"):
      // the names keep every row one line (the Kāla context's rules still meet the Iṣṭa / Kaṣṭa rows), then back.
      await ctx.setMode('hi')
      await ctx.panel().locator('.view-strength').waitFor()
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-devanagari`)
        await ctx.panel().locator('.view-strength .st-pair').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-devanagari-lower`)
        await ctx.panel().locator('.view-strength section.st-av').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-devanagari-avastha`)
      }
      const LH = await page.evaluate(layoutFacts)
      // the chips name their grahas in Devanagari here ("राहु केतु", "गुरु बुध", "चन्द्र", cohesion QA): still one row
      ctx.check(LH && LH.chipRows === 1, `Strength ${w}, Devanagari: the default conventions, graha names and all, sit on one row (${LH?.chipRows} rows)`)
      ctx.check(
        LH && LH.kalaMiss.length >= 6 && LH.kalaMiss.every((d) => d < 1),
        `Strength ${w}, Devanagari: each Kāla bala context rule meets an Iṣṭa / Kaṣṭa row rule, every row one line (off by ${LH?.kalaMiss.map((d) => d.toFixed(1)).join(', ')} px)`,
      )
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      const framesH = await page.evaluate(cardFrames, 'view-strength')
      const framesHOff = frameOffences(framesH)
      ctx.check(framesH && framesH.length >= 6 && framesHOff.length === 0, `Strength ${w}, Devanagari: each of the ${framesH?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesHOff.slice(0, 4).join('; ') || framesH?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      await ctx.verifyNoOverflow(`Strength ${w}, Devanagari`)
      await ctx.verifyNoClipping(`Strength ${w}, Devanagari`)
      await ctx.setMode(was)
      await ctx.panel().locator('.view-strength').waitFor()
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1440, 900)
  })

  await ctx.step('Strength: 150 % and 200 % zoom', async () => {
    await setWindow(ctx, 1280, 800)
    for (const z of [1.5, 2]) {
      await setZoom(ctx, z)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await ctx.verifyNoOverflow(`Strength at ${z * 100} %`)
      const cut = await page.evaluate(clippedIn, 'view-strength')
      ctx.check(cut.length === 0, `Strength at ${z * 100} %: no text of the view is cut, the workspace does not scroll sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
      // The Iṣṭa / Kaṣṭa and Kāla context pair: one column when the view is 760 px or narrower (U6.md §2.3), two above.
      const pair = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const p = panel?.querySelector('.view-strength .st-pair')
        const v = panel?.querySelector('.view-strength')
        return p && v ? { cols: getComputedStyle(p).gridTemplateColumns.split(' ').length, vw: Math.round(v.getBoundingClientRect().width * 10) / 10 } : null
      })
      ctx.check(pair && pair.cols === (pair.vw <= 760 ? 1 : 2) && (z !== 2 || pair.cols === 1), `Strength at ${z * 100} %: the Iṣṭa / Kaṣṭa and Kāla context pair is ${pair?.cols} column(s) in a ${pair?.vw} px view (one at 760 px or less)`)
      if (z === 2) {
        // Each shot frames its subject at the workspace's top: the bars table itself (its head, then the rows; the card's
        // head and chips fill a 200 % workspace on their own), then the Kāla card.
        await ctx.panel().locator('.view-strength table.st-bars.sb').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'strength-zoom200-bars', 'window')
        await ctx.panel().locator('.view-strength section.st-ctx').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'strength-zoom200-kala', 'window')
      }
    }
    await setZoom(ctx, 1)
    await setWindow(ctx, 1440, 900)
  })

  // W8, I7 (QA): an unknown birth time, which no pass here exercised (the Viṃśopaka card's coarse marking greyed five
  // scores the day cannot move, unseen). A chart made through the birth form and deleted again: at 1440 and 1280, in
  // English and Devanagari, light and dark, the Ṣaḍbala, Avasthā and Viṃśopaka cards are shot at the workspace's top,
  // and every mark is held to the engine's own keys (`variesOffences`): per graha for Viṃśopaka and every Avasthā state,
  // the Su / Ve Saptavarga and Su / Me / Ve Ṣaḍvarga scores unmarked, Saturn's Dīptādi (with its clause) and Jāgradādi
  // and the Moon's Bālādi the only marked states, no column head; under each marked state the dotted rule is whole, and
  // in Devanagari clear of the matras (`checkVariesRule`); the rows stay 24 px; nothing overflows or is cut.
  await ctx.step('Strength: an unknown birth time', async () => {
    const UT = 'E2E Strength unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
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
      await ctx.openTab('Strength')
      await ctx.panel().locator('.view-strength section.st-vs').waitFor()
      // no toast of the save in the shots: the pointer off the stack, then wait for it to go
      await page.mouse.move(2, 2)
      await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 })
      // The engine's own answer for the saved chart under the settings in force (as the Aṣṭakavarga step reads it).
      const eng = await page.evaluate(async (name) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
        const f = await api.loadChart(id)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
        return r.ok ? { indeterminate: r.value.indeterminate ?? null, vimshopaka: r.value.vargas.vimshopaka, dayRange: r.value.unknownTime?.vimshopakaDayRange ?? null, avasthas: r.value.avasthas, context: r.value.strength.context } : null
      }, UT)
      const keys = new Set(eng?.indeterminate ?? [])
      ctx.check(
        Boolean(eng) && Array.isArray(eng.indeterminate) && keys.has('strength') && keys.has('vargas.vimshopaka'),
        `Strength, unknown birth time: the engine leaves the Ṣaḍbala and the Viṃśopaka scores open (strength ${keys.has('strength')}, vargas.vimshopaka ${keys.has('vargas.vimshopaka')})`,
      )
      // QA's five: scores the day cannot move on this chart, which the coarse key had greyed (the engine lists no key
      // for them, and each is drawn unmarked).
      const held = [
        ['saptavarga', 'Su'],
        ['saptavarga', 'Ve'],
        ['shadvarga', 'Su'],
        ['shadvarga', 'Me'],
        ['shadvarga', 'Ve'],
      ]
      const m0 = await page.evaluate(variesMarks)
      const grahas = AV_IDS.filter((p) => VS_SCHEMES.some((s) => eng?.vimshopaka[s][p]))
      const heldOff = held.flatMap(([s, p]) => {
        const c = m0?.vs[grahas.indexOf(p)]?.[VS_SCHEMES.indexOf(s)]
        return keys.has(`vargas.vimshopaka.${s}.${p}`) || !c?.has || c.marked || c.span ? [`${s} ${p}: engine ${keys.has(`vargas.vimshopaka.${s}.${p}`)}, drawn ${c?.has} "${c?.fig}", marked ${c?.marked}, span ${c?.span}`] : []
      })
      // the scores the engine lists print the day's range (VA2) or `undetermined`, never the working moment's score (C7)
      const dayN = (m0?.vs ?? []).flat().filter((c) => c.span || c.fig === 'undetermined').length
      ctx.check(
        heldOff.length === 0 && dayN > 0,
        `Strength, unknown birth time: the Saptavarga Su and Ve and the Ṣaḍvarga Su, Me and Ve scores hold all day and print their score unmarked, while ${dayN} scores the engine lists print the day's range or undetermined (${heldOff.join('; ') || 'as the engine says'})`,
      )
      // ruling C7: what the panel prints, read against the birth day's known-time charts too, as the Vargas step reads its
      // own (vargas.mjs vimDaySamples), never against the renderer's rule: the same input with the time known at nine
      // hours of the day; a range holds every hour's score, and a score printed alone is every hour's
      const hours = await page.evaluate(
        async ([name, schemes]) => {
          const api = window.jyotish
          const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
          const input = (await api.loadChart(id)).value.input
          const settings = (await api.getSettings()).value.calc
          const out = Object.fromEntries(schemes.map((s) => [s, {}]))
          for (const [hour, minute] of [[0, 0], [3, 0], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [21, 0], [23, 59]]) {
            const r = await api.computeChart({ input: { ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings })
            if (!r.ok) return `${hour}:${minute}: ${r.error.message}`
            for (const s of schemes) for (const [p, v] of Object.entries(r.value.vargas.vimshopaka[s] ?? {})) (out[s][p] ??= []).push(v.score)
          }
          return out
        },
        [UT, VS_SCHEMES],
      )
      const known = typeof hours === 'object' && hours !== null ? hours : null
      let ranges = 0
      const dayOff = grahas.flatMap((p, i) =>
        VS_SCHEMES.flatMap((s, j) => {
          const c = m0?.vs[i]?.[j]
          const sc = known?.[s]?.[p] ?? []
          if (!c?.has || c.fig === 'undetermined') return []
          if (sc.length !== 9) return [`${s} ${p}: ${sc.length} known-time scores of the day`]
          const r = /^(\d+\.\d\d)–(\d+\.\d\d)$/.exec(c.fig ?? '')
          if (r) {
            ranges++
            return sc.every((x) => Number(t2(x)) >= Number(r[1]) && Number(t2(x)) <= Number(r[2])) ? [] : [`${s} ${p}: ${c.fig} leaves out the day's ${sc.map(t2).join(', ')}`]
          }
          return sc.every((x) => t2(x) === c.fig) ? [] : [`${s} ${p}: ${c.fig} printed alone, the day's ${[...new Set(sc.map(t2))].join(', ')}`]
        }),
      )
      ctx.check(
        known !== null && ranges > 0 && dayOff.length === 0,
        `Strength, unknown birth time (C7): each Viṃśopaka score printed is read against the birth day's known-time charts at nine hours: ${ranges} ranges hold every hour's score and every score printed alone is every hour's (${known === null ? `no charts: ${hours}` : dayOff.join('; ') || 'all agree'})`,
      )
      // The final check of Wave 2A (W8): the Dīptādi, Decided by and Jāgradādi heads were marked for every graha. The
      // engine leaves open the Moon's Bālādi state and Saturn's Dīptādi and Jāgradādi states on this chart, no other.
      const avOpen = ['baladi', 'deeptadi', 'jagradadi'].map((k) => AV_IDS.filter((p) => keys.has(`avasthas.${k}.${p}`)).join(' ')).join(' / ')
      const avMarked = (m0?.av ?? []).flatMap((r, i) => ['deeptadi', 'why', 'baladi', 'jagrat'].filter((k) => r[k].marked).map((k) => `${AV_IDS[i]} ${k}`))
      const avHeadsMarked = (m0?.avHeads ?? []).filter((h) => h.marked).map((h) => h.text)
      ctx.check(
        avOpen === 'Mo / Sa / Sa' && avMarked.join(', ') === 'Mo baladi, Sa deeptadi, Sa why, Sa jagrat' && avHeadsMarked.length === 0,
        `Strength, unknown birth time: the Avasthā card marks the Moon's Bālādi state and Saturn's Dīptādi state (with the clause deciding it) and Jāgradādi state, the ones the engine leaves open (Bālādi / Dīptādi / Jāgradādi keys: ${avOpen}), and no column head (marked ${avMarked.join(', ') || 'none'}; heads ${avHeadsMarked.join(', ') || 'none'})`,
      )
      // W14 (QA): the Components, Iṣṭa / Kaṣṭa and Kāla context cards each carried one tag from the whole `strength` key
      // and marked no value, so the tag stood over Naisargika bala and Required, constants per graha, while every moving
      // figure was plain. Every row of the Components card ("All") is now held to its own key; on this chart the engine
      // lists every Sthāna, Dig, Kāla, Ceṣṭā, Dṛk and total key and no Naisargika or Required one. The Kāla context marks
      // are the rows whose keys the engine lists, in row order (`CTX_KEY`): the birth's part, the Vāra and Horā lords
      // (Śukravāra before the sunrise, Śanivāra after) and the Ahargaṇa (`strength.ahargana`: the local mean date turns
      // at 00:08:53 IST, 714,404,152,474 before and …475 after). This check had the list typed as "Birth, Vāra lord,
      // Horā lord" from before the engine listed the Ahargaṇa's key; it is now read from the engine.
      const profile = ctx.panel().getByRole('radiogroup', { name: 'Components shown' })
      await profile.getByRole('radio', { name: 'All' }).click()
      const mAll = await page.evaluate(variesMarks)
      await profile.getByRole('radio', { name: 'Summary' }).click()
      const compOff = variesOffences(mAll, eng).filter((x) => /^(Components|Iṣṭa|Kaṣṭa|Kāla)/.test(x))
      const plainRows = (mAll?.comp ?? []).filter((r) => r.cells.every((c) => !c.marked)).map((r) => r.label)
      const ctxMarked = (mAll?.ctx ?? []).filter((r) => r.n > 0).map((r) => r.k)
      const ctxWant = Object.entries(CTX_KEY)
        .filter(([, k]) => keys.has(k))
        .map(([l]) => l)
      ctx.check(
        compOff.length === 0 &&
          mAll?.comp.length === 29 &&
          ['Naisargika bala', 'Required'].every((x) => plainRows.includes(x)) &&
          !['Sthāna bala', 'Dig bala', 'Kāla bala', 'Ceṣṭā bala', 'Dṛk bala', 'Total'].some((x) => plainRows.includes(x)) &&
          keys.has('strength.ahargana') &&
          ctxMarked.join(', ') === ctxWant.join(', ') &&
          ['Birth', 'Vāra lord', 'Horā lord', 'Ahargaṇa'].every((x) => ctxWant.includes(x)) &&
          mAll?.tags['st-comp'] !== null,
        `Strength, unknown birth time: every Components value (All, ${mAll?.comp.length} rows), Iṣṭa / Kaṣṭa figure and Kāla context fact is marked by its own engine key, the tags only over marks; plain rows ${plainRows.join(', ') || 'none'}; context marked ${ctxMarked.join(', ') || 'none'} (the engine's keys: ${ctxWant.join(', ') || 'none'}; strength.ahargana listed ${keys.has('strength.ahargana')})${compOff.length ? ` (${compOff.slice(0, 5).join('; ')})` : ''}`,
      )
      // SCOPE C143: the bars keep their ink, and their words take the mark (detail-QA round 1: each bar's title gave the
      // working chart's parts and total as plain fact, `Guru: … total 6.53 of 6.50 required`; each Bhāva bala row head's
      // named the noon sign plainly; a marked ratio said `below the required minimum` to a screen reader)
      const titleOff = rowTitleOffences(mAll, eng)
      const tipped = [...(mAll?.sb ?? []), ...(mAll?.bb ?? [])].filter((r) => r.bar?.endsWith(VARIES_TITLE)).length
      ctx.check(
        titleOff.length === 0 && mAll?.sb.length === 7 && mAll?.bb.length === 12 && tipped === 19,
        `Strength, unknown birth time (C143): every Ṣaḍbala and Bhāva bala bar title in a marked row ends in the unknown-time title (${tipped} of ${(mAll?.sb.length ?? 0) + (mAll?.bb.length ?? 0)}; Sūrya's “${mAll?.sb[0]?.bar}”), so do the Bhāva bala row heads' and every marked rank cell's, and no marked ratio says a verdict (Candra's “${mAll?.sb[1]?.verdict}”)${titleOff.length ? ` (${titleOff.slice(0, 5).join('; ')})` : ''}`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const md of ['English', 'hi']) {
          await ctx.setMode(md)
          await ctx.panel().locator('.view-strength section.st-vs').waitFor()
          const label = `Strength ${w}${md === 'hi' ? ', Devanagari' : ''}, unknown birth time`
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            const at = `strength-${w}-${theme.replace('parchment-', '')}${md === 'hi' ? '-devanagari' : ''}-unknown`
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            await shotSettled(ctx, at)
            await ctx.panel().locator('.view-strength section.st-comp').evaluate((el) => el.scrollIntoView({ block: 'start' }))
            await shotSettled(ctx, `${at}-components`)
            await ctx.panel().locator('.view-strength section.st-av').evaluate((el) => el.scrollIntoView({ block: 'start' }))
            await shotSettled(ctx, `${at}-avastha`)
            await checkVariesRule(ctx, `${label}, ${theme.replace('parchment-', '')}`, md === 'hi')
            await ctx.panel().locator('.view-strength section.st-vs').evaluate((el) => el.scrollIntoView({ block: 'start' }))
            await shotSettled(ctx, `${at}-vimshopaka`)
            const off = variesOffences(await page.evaluate(variesMarks), eng)
            ctx.check(off.length === 0, `${label}, ${theme.replace('parchment-', '')}: every varies mark is the engine's own key (each Ṣaḍbala, Components, Iṣṭa / Kaṣṭa and Kāla context value, per graha for Viṃśopaka and every Avasthā state), a card's tag only over marked values, a column head only for a record key without a graha's own${off.length ? ` (${off.slice(0, 5).join('; ')})` : ''}`)
          }
          await ctx.setTheme('parchment-light')
          const rows = await page.evaluate(rowFacts, { cls: 'view-strength', sel: 'table.st-avt, table.st-vst' })
          ctx.check(rows.n >= 15 && rows.off.length === 0, `${label}: the Avasthā and Viṃśopaka rows are 24 px with their marks (${rows.off.slice(0, 4).join('; ') || `${rows.n} rows`})`)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          const frames = await page.evaluate(cardFrames, 'view-strength')
          const framesOff = frameOffences(frames)
          ctx.check(frames && frames.length >= 6 && framesOff.length === 0, `${label}: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
          await ctx.verifyNoOverflow(label)
          // The view's own text (the page-wide check reads the toolbar's tab strip too, which shortens the chart names
          // at 1280 by its own design once this step's extra tab is open; ashtakavarga.mjs `clippedButTabs`).
          const cut = await page.evaluate(clippedIn, 'view-strength')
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
      ctx.check(left === 0, `Strength: the unknown-time chart is deleted again (${left} left)`)
      await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await ctx.openTab('Strength')
    }
  })

  // S6 (U6 QA): the Phaladīpikā Dīptādi scheme, which the default settings never show. Saved through the app's own
  // channel, as Settings saves it, and the app reopened on the e2e chart: each state, clause and verse is the engine's
  // under Phaladīpikā ch. 3, the chip names that scheme, and its region lists only the disputes of the scheme in force
  // (the BPHS Khala and Kopa readings, one tagged "the default", were listed under the Phaladīpikā chip); under BPHS, no
  // Phaladīpikā-only reading. Shots at 1440 and 1280, light and dark, the chip closed and open; the setting restored.
  await ctx.step('Strength: the Phaladīpikā Dīptādi scheme (S6 settings)', async () => {
    const before = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.jaimini.avastha.deeptadiScheme)
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, INPUT.name)
    ctx.check(!!id, `the e2e chart is in the library (${id})`)
    const reopen = async (scheme) => {
      await page.evaluate(
        async ({ id, scheme, key }) => {
          const r = await window.jyotish.saveSettings({ calc: { jaimini: { avastha: { deeptadiScheme: scheme } } } })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, scheme, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
      await ctx.openTab('Strength')
      await ctx.panel().locator('.view-strength section.st-av table.st-avt').waitFor()
    }
    const chip = () => ctx.panel().locator('.view-strength section.st-av .st-conv button.cv')
    const sources = async () => {
      await chip().click()
      const open = await page.evaluate(avasthaSources)
      await chip().click()
      const closed = await page.evaluate(avasthaSources)
      return { ...open, closes: closed.expanded === 'false' && !closed.shown }
    }
    // The lines of the other scheme alone (the subject names it and not the scheme in force), and of the scheme in force.
    const only = (items, k) => items.filter((x) => sourceNames(x)[k] && !sourceNames(x)[k === 'bphs' ? 'pd' : 'bphs'])
    const naming = (items, k) => items.filter((x) => sourceNames(x)[k])
    try {
      await ctx.openTab('Strength')
      await ctx.panel().locator('.view-strength section.st-av').waitFor()
      const cur = await sources()
      if (before === 'bphs45')
        ctx.check(
          cur.expanded === 'true' && cur.shown && cur.closes && /Sources disagree/.test(cur.text) && naming(cur.items, 'bphs').length > 0 && only(cur.items, 'pd').length === 0 && cur.items.some((x) => /^BPHS Khala /.test(x)),
          `Strength, Dīptādi BPHS ch. 45: the chip's region lists the BPHS disputes and the shared ones, no Phaladīpikā-only reading (${cur.items.length} lines; Phaladīpikā-only: ${only(cur.items, 'pd').join(' | ') || 'none'})`,
        )
      await reopen('phaladeepika3')
      const eng = await engineStrength(page)
      const av = await page.evaluate(avasthaRows)
      const avOff = avasthaOffences(av, eng.avasthas)
      const pdVerses = (av?.rows ?? []).slice(0, 7).every((r) => /^Phaladīpikā \d+\.\d+$/.test(r.verse))
      ctx.check(
        eng.avasthas?.deeptadi?.scheme === 'phaladeepika3' && av && av.rows.length === 9 && avOff.length === 0 && pdVerses && av.chip === 'Dīptādi Phaladīpikā ch. 3' && av.disputed,
        `Strength, Dīptādi Phaladīpikā ch. 3: each graha's state, clause and verse are the engine's under that scheme (engine ${eng.avasthas?.deeptadi?.scheme}; ${avOff.slice(0, 4).join('; ') || av?.rows.map((r) => `${r.g} ${r.state} · ${r.why}`).join(' | ')}); chip "${av?.chip}"${av?.disputed ? ', disputed' : ''}`,
      )
      // W6: a state resting on the varga test (the reference chart's Su, Śānta by PD3.18/saumya-varga; Ma and Ju,
      // Śakta raised from Khala, which the engine marks `restsOnVargaTest`) is never a plain fact credited to the verse:
      // the shared Unverified tag follows the verse, on those rows and no other. Updated (Wave 2A residue): the rows were
      // the varga clauses' alone while the engine did not name the others; the inspector tags all three (jaimini-misc
      // §11.3.1).
      const vargaRows = AV_IDS.filter((p) => restsOnTest(eng.avasthas?.deeptadi?.byPlanet[p]))
      const taggedRows = AV_IDS.filter((_, i) => av?.rows[i]?.uv)
      const suTag = av?.rows[0]?.uv
      const chipUv = av?.chipUv
      ctx.check(
        Boolean(chipUv) && chipUv.text === 'Unverified' && SCHEME_UV.test(chipUv.tip) && chipUv.caution && Math.abs(chipUv.h - 17) < 0.5 && Math.abs(chipUv.dy) < 0.5,
        `Strength, Dīptādi Phaladīpikā ch. 3: the scheme chip carries the Unverified tag beside Disputed, centred with it (${chipUv ? `"${chipUv.text}", ${chipUv.caution ? '--caution' : 'not --caution'}, ${chipUv.h} px, ${chipUv.dy} px off the Disputed tag's centre; tip "${chipUv.tip}"` : 'none'}): the scheme rests on the varga test, and its reason names what rests on it`,
      )
      ctx.check(
        ['Su', 'Ma', 'Ju'].every((p) => vargaRows.includes(p)) && taggedRows.join(' ') === vargaRows.join(' ') && avOff.length === 0,
        `Strength, Dīptādi Phaladīpikā ch. 3: the rows resting on the varga test (engine: ${vargaRows.join(', ') || 'none'}; Su, Ma and Ju on the e2e chart) carry the shared Unverified tag after the verse, and no other row does (tagged: ${taggedRows.join(', ') || 'none'}; Su "${av?.rows[0]?.why}", tip "${suTag?.tip ?? ''}", ${suTag?.caution ? '--caution' : 'not --caution'}, ${suTag?.h} px, ${suTag?.font}; Ma "${av?.rows[2]?.why}", tip "${av?.rows[2]?.uv?.tip ?? ''}")`,
      )
      const pd = await sources()
      ctx.check(
        pd.expanded === 'true' && pd.shown && pd.closes && /Sources disagree/.test(pd.text) && naming(pd.items, 'pd').length > 0 && only(pd.items, 'bphs').length === 0 && !pd.items.some((x) => /\b(Khala|Kopa)\b/.test(x)) && pd.items.some((x) => /Śakta/.test(x)),
        `Strength, Dīptādi Phaladīpikā ch. 3: the chip's region lists the Phaladīpikā disputes and the shared ones, no BPHS Khala or Kopa reading (${pd.items.length} lines; BPHS-only: ${only(pd.items, 'bphs').join(' | ') || 'none'})`,
      )
      const pdOff = textOffences(`${pd.chip} · ${pd.text}`)
      ctx.check(pdOff.length === 0, `Strength, Dīptādi Phaladīpikā ch. 3: the chip and its region write च as IAST c and apostrophes and quotes typographic${pdOff.length ? ` (${pdOff.slice(0, 4).join('; ')})` : ''}`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.panel().locator('.view-strength section.st-av').evaluate((el) => el.scrollIntoView({ block: 'start' }))
          await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-pd3-avastha`)
          await chip().click()
          await shotSettled(ctx, `strength-${w}-${theme.replace('parchment-', '')}-pd3-avastha-open`)
          await chip().click()
        }
        const ah = await page.evaluate(avHead)
        ctx.check(
          ah && ah.h === 24 && [ah.note, ah.k, ah.v].every((b) => Math.abs(b - ah.title) < 0.5),
          `Strength ${w}, Phaladīpikā ch. 3: the Avasthā head is a 24 px row (${ah?.h}), its title, note and chip on one baseline (title ${ah?.title}, note ${ah?.note}, chip ${ah?.k} / ${ah?.v})`,
        )
        // In the dark theme (the loop's last): the tagged rows keep DESIGN's 24 px, and the tag its --caution word.
        const avRowsF = await page.evaluate(rowFacts, { cls: 'view-strength', sel: 'table.st-avt' })
        const avDark = await page.evaluate(avasthaRows)
        const avDarkOff = avasthaOffences(avDark, eng.avasthas)
        ctx.check(
          avRowsF.n === 9 && avRowsF.off.length === 0 && avDarkOff.length === 0 && avDark?.rows.some((r) => r.uv?.caution),
          `Strength ${w} dark, Phaladīpikā ch. 3: the Avasthā rows are 24 px with the Unverified tag on the rows resting on the varga test (${avRowsF.off.join('; ') || `${avRowsF.n} rows`}), the tag in --caution after its verse (${avDarkOff.slice(0, 3).join('; ') || avDark?.rows.filter((r) => r.uv).map((r) => `${r.g}: ${r.uv.text}, ${r.uv.caution ? '--caution' : 'not --caution'}`).join(', ')})`,
        )
        await chip().click()
        await ctx.verifyNoOverflow(`Strength ${w}, Phaladīpikā ch. 3, its sources open`)
        await ctx.verifyNoClipping(`Strength ${w}, Phaladīpikā ch. 3, its sources open`)
        await chip().click()
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await reopen(before)
    }
    const after = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.jaimini.avastha.deeptadiScheme)
    const back = await page.evaluate(avasthaRows)
    ctx.check(after === before && (before !== 'bphs45' || back?.chip === 'Dīptādi BPHS ch. 45'), `Strength: the Dīptādi scheme is restored (${after}; chip "${back?.chip}")`)
  })

  await ctx.step('Strength: SCOPE C151, the Viṃśopaka bala panel names the UNVERIFIED rules in force with their Badges, under the dignity mode alone and under all three; none under the defaults', async () => {
    // detail-QA round 1: the panel prints the Vargas view's four scores; under these settings it printed the moved
    // scores (the Moon's Ṣoḍaśavarga 7.75 → 6.12 under the dignity mode alone) with no rule and no Badge (U6 §2.3)
    const was = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.vargas.vimshopaka)
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, INPUT.name)
    const reopen = async (vim) => {
      await page.evaluate(
        async ({ id, vim, key }) => {
          const r = await window.jyotish.saveSettings({ calc: { vargas: { vimshopaka: vim } } })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, vim, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
      await ctx.openTab('Strength')
      await ctx.panel().locator('.view-strength section.st-vs table.st-vst').waitFor()
    }
    const read = () =>
      page.evaluate(() => {
        const sec = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelector('.view-strength section.st-vs')
        const flat = (s) => (s ?? '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim()
        const line = sec?.querySelector(':scope > p.st-vs-rules') ?? null
        const head = sec?.querySelector(':scope > header.st-head')?.getBoundingClientRect()
        const table = sec?.querySelector(':scope > table')?.getBoundingClientRect()
        const lr = line?.getBoundingClientRect() ?? null
        const sr = sec?.getBoundingClientRect()
        // the Moon's Ṣoḍaśavarga score, the last cell of its row
        const moon = flat([...(sec?.querySelectorAll('table.st-vst tbody tr') ?? [])][1]?.querySelector('td:last-child .v')?.textContent)
        return {
          line: line ? flat(line.textContent) : null,
          // under the head, above the table, inside the panel's width
          placed: !!line && !!head && !!table && !!sr && lr.top >= head.bottom - 0.5 && lr.bottom <= table.top + 0.5 && lr.left >= sr.left && lr.right <= sr.right,
          gaps: lr && head && table ? [Math.round((lr.top - head.bottom) * 100) / 100, Math.round((table.top - lr.bottom) * 100) / 100] : null,
          moon,
          items: [...(line?.querySelectorAll('.vg-rule') ?? [])].map((i) => {
            const b = i.querySelector('.badge')
            const words = document.createRange()
            words.selectNodeContents(i)
            if (b) words.setEndBefore(b)
            // the words' ink ends at their last letter, the space before the Badge left out
            const texts = []
            const walk = document.createTreeWalker(i, NodeFilter.SHOW_TEXT)
            while (walk.nextNode()) if (!b?.contains(walk.currentNode) && walk.currentNode.textContent.trim()) texts.push(walk.currentNode)
            const last = texts[texts.length - 1]
            const ink = document.createRange()
            ink.selectNodeContents(i)
            if (last) ink.setEnd(last, last.textContent.trimEnd().length)
            const wr = ink.getBoundingClientRect()
            const br = b?.getBoundingClientRect() ?? null
            return {
              words: flat(words.toString()),
              badge: !!b && b.matches('.badge-unverified') && b.textContent === 'Unverified' && b === i.lastElementChild,
              title: i.getAttribute('title') ?? '',
              gap: br ? Math.round((br.left - wr.right) * 100) / 100 : null,
              apart: br ? Math.round(Math.abs((br.top + br.bottom) / 2 - (wr.top + wr.bottom) / 2) * 100) / 100 : null,
            }
          }),
        }
      })
    const DIGNITY = 'exalted, mūlatrikoṇa or own: full'
    const cases = [
      ['the dignity mode alone', 'dignity', { dignityMode: 'exaltMtOwnFull' }, [DIGNITY]],
      ['all three', 'all', { dignityMode: 'exaltMtOwnFull', saptavargaWeights: 'chapter6Order', horaSpecial: true }, ['Saptavarga weights BPHS ch. 6 order', DIGNITY, 'special horā']],
    ]
    try {
      for (const [name, tag, vim, words] of cases) {
        await reopen({ ...was, ...vim })
        const bad = []
        const seen = []
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ])
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await setWindow(ctx, w, h)
            await ctx.setTheme(theme)
            const at = `${w} ${theme.replace('parchment-', '')}`
            const r = await read()
            if (r.line !== `Rules in force: ${words.map((x) => `${x} Unverified`).join(' · ')}.`) bad.push(`${at}: the line reads “${r.line}”`)
            if (!r.placed) bad.push(`${at}: the line is not under the head and above the table, inside the panel (${JSON.stringify(r.gaps)})`)
            if (r.items.map((i) => i.words).join(' · ') !== words.join(' · ')) bad.push(`${at}: the items ${JSON.stringify(r.items.map((i) => i.words))}`)
            for (const i of r.items) if (!(i.badge && i.title.startsWith('Unverified') && i.gap !== null && i.gap >= 4 && i.gap <= 8 && i.apart <= 2)) bad.push(`${at}: “${i.words}” ${JSON.stringify(i)}`)
            seen.push(`${at}: “${r.line}”, ${r.gaps?.join(' and ')} px from the head and the table, ${r.items.map((i) => `its Badge ${i.gap} px after “${i.words}”, ${i.apart} px off level`).join('; ')}; the Moon's Ṣoḍaśavarga score ${r.moon}`)
            await ctx.panel().locator('.view-strength section.st-vs').evaluate((el) => el.scrollIntoView({ block: 'start' }))
            await shotSettled(ctx, `strength-c151-${tag}-${w}-${theme.replace('parchment-', '')}`, ctx.panel().locator('.view-strength section.st-vs'))
          }
        await ctx.verifyNoOverflow(`Strength, C151, ${name}`)
        await ctx.verifyNoClipping(`Strength, C151, ${name}`)
        ctx.check(bad.length === 0, `Strength, C151, ${name}: the Viṃśopaka bala panel names the rules in force under its head, each its words and the Unverified Badge 4 to 8 px after them, level within 2 px, titled with why: ${seen.join('; ')}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await reopen(was)
    }
    const plain = await read()
    ctx.check(plain.line === null && plain.items.length === 0, `Strength, C151, the defaults restored: no rules line in the Viṃśopaka bala panel (${plain.line === null ? 'none' : `“${plain.line}”`}; the Moon's Ṣoḍaśavarga score ${plain.moon})`)
  })
}
