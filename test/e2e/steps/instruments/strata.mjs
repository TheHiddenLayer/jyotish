/**
 * T1-04 Varga Strata (S9; docs/spec/redesign/IN-strata.md; INSTRUMENTS-PORT §6.1): the Vargas view's third layout, on
 * charts made through the intake sheet (the reference Chennai chart, the same date with the time unknown, the Tromsø
 * chart). Grid stays the default (T-TRAD, the inspector the companion that stays on screen, the Viṃśopaka bala table
 * unchanged under it); Strata by the segment, the palette and ⇧S; T-EQ with the Matrix (every sign, same-sign ring,
 * arrow where the sign holds, lord and score, the node rows' too; on the reference, unknown-time and Tromsø charts) and
 * with the Viṃśopaka bala table (one set per tab, either control); T-COUNT; T-LINK with the table's graha buttons; the
 * inspector's section; the cell keys, Enter's enlarged chart and `v` with a varga's number; the set and the cell cursor
 * kept per tab (R-Q); the unknown time (R-K; the grade plain where it holds); S09-A1 (the Matrix loaded and waived);
 * then the kit's audits, Copy as text, T-IDLE, T-PERF, the cold view switch; Increase Contrast (the High contrast
 * themes and the OS setting); the Devanagari labels a column cannot hold, counted and named; the UNVERIFIED Viṃśopaka
 * rules beside their Badges on every surface that prints a score (SCOPE C118, C142); and state coverage.
 */
import { readFileSync } from 'node:fs'
import { auditInstrument, axTree, copyEqualsSpoken, countMarks, devStrings, eqCompanion, framesSince, freshTab, hostBLoad, idle, linkBothWays, matrixWaiver, noNoonValues, p95, perf, PERF_BUDGET, PERF_WIDTHS, registry, settled, stateCoverage, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { startTab } from './sandhi.mjs'

export const ID = 'strata'
export const CARD = `[data-inst="${ID}"]`
// the showing tab's Vargas view (a view switched away stays in the DOM, hidden by its Activity)
export const VIEW = '.tab-panel:not([style*="none"]) .view-vargas.vg-root'
const SVG = `${VIEW} ${CARD} svg.inst-svg`
const TABLE = `${VIEW} .vg-vim .vg-vtable`
const INSPECTOR = 'aside.inspector'
const SHEET = '.view-birthform .bf-sheet'
export const REF = 'E2E Strata Chennai 1987'
export const UNKNOWN = 'E2E Strata Chennai, time unknown'
export const POLAR = 'E2E Strata Tromso 1995'
/**
 * S9 lane review 1's unknown-time dates (IN-strata §4): over 4 May 1987 Jupiter's D45 viśva is 10 or 18 and over
 * 7 January 1987 Mars's D2 viśva is 10 or 18, each under a sign the day holds.
 */
const MAY = 'E2E Strata May 1987, time unknown'
const JAN = 'E2E Strata January 1987, time unknown'
/**
 * S9 wave 3 review 2 (IN-strata §3, `exaltOpen`): over 6 March 1987 the Moon in Taurus is exalted at midnight and in its
 * mūlatrikoṇa degrees after, so the working moment has no arrow while the day decides one: the engine lists
 * `dignity.Mo.exalted` and both surfaces draw the open exaltation arrow (SCOPE C98).
 */
const MARCH = 'E2E Strata March 1987, time unknown'
/**
 * S9 wave 3 review 2 (IN-strata §3, An unscored row's arrows): over 23 January 2001 Rāhu's and Ketu's D16 signs change
 * within the day while each draws an arrow under `markers.nodesDignity`.
 */
const NODES_OPEN = 'E2E Strata January 2001, time unknown'
/**
 * S9 wave 4 review 2 (IN-strata §4, The view's note): over 8 September 1987 the Sun's D40, the Moon's D45 and Mercury's
 * D4 are the D1 sign at noon under a dotted outline, each in a column too narrow for its Devanagari sign at 1280.
 */
const SEPT8 = 'E2E Strata September 1987, time unknown'
/** The kit's second chart (test/fixtures/instrument-states.json `secondChart`, IK.md §16, ruling I7), saved under this lane's name. */
const SECOND = 'E2E Strata second chart'
/**
 * The phrases a strata cell's name and the Matrix's cell share after the sign (IN-strata §8): `sign varies with birth
 * time`, the arrow's (`exalted`, `debilitated`, each with `(varies with birth time)`, or `whether it is exalted varies
 * with birth time` where the working moment has none and the day decides one) and the same-sign ring's (`same sign as D1`, `vargottama` on the D9, each with
 * `(varies with birth time)`, or `whether it is the D1 sign / vargottama varies with birth time`).
 */
const SHARED = /^(?:sign varies with birth time|(?:exalted|debilitated|same sign as D1|vargottama)(?: \(varies with birth time\))?|whether it is (?:exalted|the D1 sign|vargottama) varies with birth time)$/
const EXALT_OPEN = /, whether it is exalted varies with birth time/
/**
 * A cell's shared phrases in their order, its sign (in the label mode in the strata, in English in the Matrix) and the
 * strata's own words (the lord, a VA1 change, the viśva, weight and points) left out: the two surfaces say them alike,
 * in one order, compared as said (W17; S9 wave 4 review 1: the strata said the ring before the arrow, and this
 * compared presence only; SCOPE C107: an arrow on a sign the day decides is `(varies with birth time)` on both, which
 * this read as the Matrix's plain `exalted` until the ruling).
 */
const said = (label) =>
  label
    .slice(label.indexOf(': ') + 2)
    .split(', ')
    .slice(1)
    .filter((p) => SHARED.test(p))
    .join(', ')
/** `str` split at `sep` outside parentheses (a sign's notes hold `; ` and `, ` inside their parenthesis). */
const splitTop = (str, sep) => {
  const out = []
  let depth = 0
  let from = 0
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '(') depth++
    else if (str[i] === ')') depth--
    else if (depth === 0 && str.startsWith(sep, i)) {
      out.push(str.slice(from, i))
      from = i + sep.length
    }
  }
  return [...out, str.slice(from)]
}
/**
 * A sign's notes, as an unscored line or an item of what was left out says them inside its parenthesis, in a cell's
 * name's form for `said`: `Sign, note, note`, each `, varies with birth time` the cell's ` (varies with birth time)`
 * (IN-strata §3, One fact, one form; §8).
 */
const notesAsName = (sign, inner) => [sign, ...(inner ? inner.split('; ').map((n) => n.replace(/, varies with birth time$/, ' (varies with birth time)')) : [])].join(', ')
/** The arrow's phrases, which a scored row's left-out sign does not carry (its arrow is its column's mark, IN-strata §3). */
const ARROW_SAID = /^(?:exalted|debilitated|whether it is exalted)/
const SCHEMES = [
  ['Ṣaḍ', 'shadvarga'],
  ['Sapta', 'saptavarga'],
  ['Daśa', 'dasavarga'],
  ['Ṣoḍaśa', 'shodasavarga'],
]
/** Each set's full name, as both set controls, the Viṃśopaka bala table and the inspector's section write it. */
const SET_NAMES = { shadvarga: 'Ṣaḍvarga', saptavarga: 'Saptavarga', dasavarga: 'Daśavarga', shodasavarga: 'Ṣoḍaśavarga' }
const SET_COUNT = { shadvarga: 6, saptavarga: 7, dasavarga: 10, shodasavarga: 16 }
/** The words before the list of what the drawing left out for want of room (kit/leftOut `LEFT_LEAD`, every instrument's; SCOPE C21, C64). */
const LEFT_LEAD = 'Not drawn for want of room'
const SHORT_ID = Object.fromEntries(SCHEMES)
/** A set's full name by the short name the steps use (`Ṣaḍ` … `Ṣoḍaśa`). */
export const setName = (short) => SET_NAMES[SHORT_ID[short]]
/** The card's set control and the table's (both `Varga set`, one value per tab: IN-strata §7; one option list). */
export const CARD_SET = `${VIEW} ${CARD} [role="radiogroup"][aria-label="Varga set"]`
const TABLE_SET = `${VIEW} .vg-vim [role="radiogroup"][aria-label="Varga set"]`
/** A set control's radio by the set's short name: its accessible name is the set's full name, then its count. */
export const setRadio = (page, control, short) => page.locator(control).getByRole('radio', { name: new RegExp(`^${setName(short)}\\b`) })
/** The set a control shows checked, by its full name (its count is spoken after it, visually hidden). */
export const setOn = (page, control) => page.evaluate((c) => document.querySelector(`${c} label.on span[lang]`)?.textContent ?? null, control)
/** The English sign names the Matrix's cell names use (model/names `signEnglish`), by sign index. */
const SIGNS_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
/** A graha's English word (vargaView `pointWord`), as the Matrix's row heads and the cell names say it. */
const WORD = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rāhu', Ke: 'Ketu' }
const NO_PROBE = 'the strata have no probe: their cells are their targets (IN-strata §7)'
/**
 * The T-A11Y audit's options (IN-strata §7): the switch away (the Overview) and back, and the walk at the reduced heights,
 * whose ring is the cursor cell's column, `.st-ring`. The switch back puts the cursor on the Sun's D1 (a click: the Sun
 * the focus graha, its first cell the cursor) and reads the shown set's columns from the drawing; the walk then goes
 * `End`, `Home`, one `→` for each column after the first, `↓`, `Home`, `↑`, so every key moves the cursor (the kit's
 * sweep fails a key that does nothing: S9 close-out, IK's run `IK-w4-r2fix-r1`, where `Home` at a row's D1, a `→` past
 * a smaller set's last column, `↓` on Saturn's row and an `End` at the D60 did nothing), the ring is read on every
 * column of the row, the narrow D20, D24 and D40 among them (S9 wave 3 review 1), and the walk ends on the Sun's D1,
 * where the next height's walk starts. The kit reads `keys` after the switch back (instruments.mjs `auditInstrument`).
 */
function walkAudit(ctx) {
  const audit = {
    away: () => ctx.openTab('Overview'),
    back: async () => {
      await toStrata(ctx, null)
      await ctx.page.locator(`${SVG} [data-hit="Su:D1"]`).click()
      await settled(ctx, ID)
      const cols = await ctx.page.locator(`${SVG} [data-hit^="Su:"]`).count()
      audit.keys = ['End', 'Home', ...Array(Math.max(0, cols - 1)).fill('ArrowRight'), 'ArrowDown', 'Home', 'ArrowUp']
    },
    keys: [],
    ring: '.st-ring',
    noProbe: NO_PROBE,
  }
  return audit
}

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

/** The chart tab of a name. */
export const chartTab = (ctx, name) => ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()

/** The Vargas view's layout segment checked now. */
async function layoutNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Vargas view' })
  for (const name of ['Grid', 'Matrix', 'Strata']) if (await g.getByRole('radio', { name, exact: true }).isChecked()) return name
  return null
}

/** The Vargas view's layout by its segment. */
async function pickLayout(ctx, name) {
  await ctx.page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name, exact: true }).click()
}

/** The chart tab of a name (or the showing one), then its Vargas view in the strata, audited. */
export async function toStrata(ctx, name = null) {
  const page = ctx.page
  if (name) {
    await chartTab(ctx, name).click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Vargas')
  await page.locator(VIEW).waitFor()
  if ((await layoutNow(ctx)) !== 'Strata') await pickLayout(ctx, 'Strata')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
}

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7; IN-strata §8): test/fixtures/instrument-states.json
 * `secondChart`'s input, saved through the API under this lane's name once a run and opened afresh on the Vargas view
 * through the app's open hook (`freshTab`; the palette's list does not hold a chart saved through the API), so the
 * active tab's chart is at the fixture's instant and place. Its open tab is reused. Returns its name.
 */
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
  ctx.check(err === null, `the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'vargas' })
  return SECOND
}

/**
 * The card's spoken list once the drawing is at rest: audited, and two reads 300 ms apart alike (a face that arrives
 * late lays the drawing out again, and the list names what it left out for want of room, SCOPE C21).
 */
async function spokenAtRest(ctx) {
  let was = null
  for (let i = 0; i < 10; i++) {
    await settled(ctx, ID)
    const now = await ctx.page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
    if (was !== null && now.join('\n') === was.join('\n')) return now
    was = now
    await ctx.page.waitForTimeout(300)
  }
  return was
}

/** A set by the card's control (`Ṣaḍ` … `Ṣoḍaśa`), the drawing settled after its MORPH. */
export async function pickScheme(ctx, short) {
  const page = ctx.page
  await setRadio(page, CARD_SET, short).click()
  await page.waitForFunction(([sel, s]) => document.querySelector(`${sel} label.on span[lang]`)?.textContent === s, [CARD_SET, setName(short)])
  await page.waitForTimeout(400)
  await settled(ctx, ID)
}

/** The set each control shows checked, by its full name: the card's and the table's. */
const setsNow = async (ctx) => [await setOn(ctx.page, CARD_SET), await setOn(ctx.page, TABLE_SET)]

/** The inspector docked, or hidden with `on` false (the vargas step leaves it hidden for its comparison shots). */
async function showInspector(ctx, on = true) {
  const page = ctx.page
  if ((await page.locator(`${INSPECTOR}:visible`).count()) > 0 === on) return
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('Alt+Meta+KeyI')
  await page.locator(INSPECTOR).first().waitFor({ state: on ? 'visible' : 'hidden' })
}

/**
 * The engine's Viṃśopaka tables, varga signs and lords, open keys, viśva day ranges (VA2) and varga cell sign changes
 * within the time's uncertainty (VA1: `sens`, its keys `graha:varga`, under a known time) for a saved chart under the
 * settings in force.
 */
async function engine(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
    if (!r.ok) return null
    const signs = {}
    const lords = {}
    for (const [k, c] of Object.entries(r.value.vargas.charts))
      for (const [p, pos] of Object.entries(c.positions)) {
        signs[`${p}:${k}`] = pos.sign
        if (pos.lord) lords[`${p}:${k}`] = pos.lord
      }
    const vc = r.value.sensitivity?.vargaCells
    const sens = vc ? { u: r.value.sensitivity.uncertaintySec, source: r.value.sensitivity.uncertaintySource, cells: Object.fromEntries(vc.map((x) => [`${x.body}:${x.varga}`, x.changes.length])) } : null
    return { vimshopaka: r.value.vargas.vimshopaka, signs, lords, indeterminate: r.value.indeterminate ?? [], d2Method: r.value.vargas.charts.D2?.method ?? null, dayRange: r.value.unknownTime?.vimshopakaDayRange ?? null, sens }
  }, name)
}

/** The birth day's clock times (local) the known-time charts of `daySamples` stand at: every 3 hours and its last minute. */
const DAY_TIMES = [
  [0, 0],
  [3, 0],
  [6, 0],
  [9, 0],
  [12, 0],
  [15, 0],
  [18, 0],
  [21, 0],
  [23, 59],
]

/**
 * The unknown-time oracle, independent of the strata's rule and of the engine's day range: for a saved unknown-time
 * chart, the values each set's scores and columns' viśva take over the known-time charts of its birth day (its input
 * with the time known at DAY_TIMES, the settings in force), as `{ [set]: { [graha]: { score: Set, vishwa: Set[] } } }`
 * in the record's column order.
 */
async function daySamples(ctx, name) {
  const days = await ctx.page.evaluate(
    async ([n, times]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const input = (await api.loadChart(s.id)).value.input
      const settings = (await api.getSettings()).value.calc
      const out = []
      for (const [hour, minute] of times) {
        const r = await api.computeChart({ input: { ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings })
        if (!r.ok) return null
        out.push(Object.fromEntries(Object.entries(r.value.vargas.vimshopaka).map(([id, t]) => [id, Object.fromEntries(Object.entries(t).map(([p, v]) => [p, { score: v.score, vishwa: v.contributions.map((c) => c.vishwa) }]))])))
      }
      return out
    },
    [name, DAY_TIMES],
  )
  if (!days) return null
  const over = {}
  for (const day of days)
    for (const [id, t] of Object.entries(day))
      for (const [p, v] of Object.entries(t)) {
        const o = (over[id] ??= {})[p] ??= { score: new Set(), vishwa: v.vishwa.map(() => new Set()) }
        o.score.add(v.score)
        v.vishwa.forEach((x, j) => o.vishwa[j].add(x))
      }
  return over
}

/** IN-strata §2: the level line breaks over a column whose step top stands within 3 px clear of it (|Δy| < 4.25 px). */
const LEVEL_NEAR = 4.25
/** IN-strata §2: a step edge touches the level line where their inks stand under 1 px apart (|Δy| < 2.25 px). */
const LEVEL_TOUCH = 2.25

/** IN-strata §2: a piece over a notch shorter than this (two 24 px targets) between touching edges is not drawn. */
const NOTCH_W = 48

/**
 * Whether a row's level line at `v` runs over some column (IN-strata §2): it breaks over each column whose step top
 * (`lows`, viśva, in column order; `widths`, px) stands within LEVEL_NEAR of it, and leaves out each run of columns
 * between two such columns whose edges touch it where the run's columns all rise over it (there it would close their
 * feet into a box) or all fall under it and the run is under NOTCH_W wide (a lid over the notch).
 */
function levelRuns(bandH, lows, widths, v) {
  const off = lows.map((l) => (bandH * Math.abs(l - v)) / 20)
  for (let a = 0; a < lows.length; a++) {
    if (off[a] < LEVEL_NEAR - 1e-9) continue
    let b = a
    while (b + 1 < lows.length && off[b + 1] >= LEVEL_NEAR - 1e-9) b++
    const run = lows.slice(a, b + 1)
    const notch = run.every((l) => l < v) && widths.slice(a, b + 1).reduce((x, w) => x + w, 0) < NOTCH_W - 1e-9
    const lid = a > 0 && b + 1 < lows.length && off[a - 1] < LEVEL_TOUCH - 1e-9 && off[b + 1] < LEVEL_TOUCH - 1e-9 && (run.every((l) => l > v) || notch)
    if (!lid) return true
    a = b
  }
  return false
}

/** The level lines a row draws at `values` (IN-strata §2, §4): each that runs over some column. `bandH` is the drawing's. */
const levelsDrawn = (bandH, lows, widths, values) => values.filter((v) => levelRuns(bandH, lows, widths, v))

/**
 * A row's column widths, px (IN-strata §2: w_j = S·weight/20), S the strip its cells' targets span (`readStrata`'s
 * `cellGeo`: the targets run from the first column's left to the last one's right).
 */
function columnWidths(s, p, weights) {
  const g = Object.entries(s.cellGeo).filter(([k]) => k.startsWith(`${p}:`)).map(([, x]) => x)
  const S = Math.max(...g.map((x) => x.x1)) - Math.min(...g.map((x) => x.x0))
  return weights.map((w) => (S * w) / 20)
}

/**
 * The rows of a set's table (`t`, a known time) that draw a level line (IN-strata §2): each of `known` whose line runs
 * over some column (`levelRuns`). The band heights and widths are the drawing's (`readStrata`'s `bandH`, `cellGeo`).
 */
function levelRows(s, t, known) {
  return known.filter((p) => levelsDrawn(s.bandH[p], t[p].contributions.map((c) => c.vishwa), columnWidths(s, p, t[p].contributions.map((c) => c.weight)), [t[p].score]).length > 0).sort()
}

/** The engine's score as the app writes it: truncated to 2 decimals, never rounded up (vargaView `truncFixed`). */
const trunc2 = (x) => {
  const t = Math.trunc(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100
  return t.toFixed(2)
}

/**
 * The unscored rows' cells as drawn (IN-strata §3, An unscored row's arrows): each cell's dotted rules (`st-ul`, their
 * depths), whether its sign is one the day decides, and its arrow; `stepped` names a cell whose rules stand at two
 * depths, `overOpen` each arrow over a sign the day decides.
 */
function nodeRules(svg) {
  const el = document.querySelector(svg)
  const cells = new Map()
  const at = (d) => {
    const key = `${d.graha}:${d.varga}`
    if (!cells.has(key)) cells.set(key, { key, ys: [], open: false, arrow: null })
    return cells.get(key)
  }
  const nodes = (sel) => [...(el?.querySelectorAll(['Ra', 'Ke'].map((g) => `${sel}[data-graha="${g}"][data-varga]`).join(', ')) ?? [])]
  for (const t of nodes('text.st-lab')) at(t.dataset).open = t.classList.contains('st-vary')
  for (const l of nodes('line.st-ul')) at(l.dataset).ys.push(Math.round(l.getBBox().y * 1000) / 1000)
  for (const a of nodes('path.st-ar')) at(a.dataset).arrow = { dir: a.dataset.dir, grey: a.classList.contains('st-arv') }
  const all = [...cells.values()]
  return {
    cells: all.length,
    stepped: all.filter((c) => new Set(c.ys).size > 1).map((c) => `${c.key} at ${c.ys.join(', ')}`),
    overOpen: all.filter((c) => c.open && c.arrow).map((c) => ({ key: c.key, dir: c.arrow.dir, grey: c.arrow.grey, rules: c.ys.length, ys: c.ys })),
  }
}

/**
 * The drawing as read from the page: each cell (its hit, and its column and stratum: `cellGeo`), each label and glyph
 * label (its sign, `data-same`, its drawn ring: solid or dotted, its title (a glyph row's alone), and its caution rule where its sign changes
 * within the time's uncertainty: `sens`), each arrow (an open one too) and lord, each score block and grade, each
 * row's level lines (`levelsBy`: `lo` and `hi` where the day decides the score, else `one`), each caution band, marks.
 */
function readStrata(svg) {
  const el = document.querySelector(svg)
  if (!el) return null
  const cells = [...el.querySelectorAll('rect.inst-hit[data-hit]')].map((h) => ({ key: h.dataset.hit, graha: h.dataset.graha, varga: h.dataset.varga, sign: Number(h.dataset.sign), name: h.getAttribute('aria-label') ?? '', tip: h.querySelector('title')?.textContent ?? null }))
  const rings = {}
  // a ring is a rect, or a three-sided path over a dotted foot where the sign varies and the comparison holds
  for (const r of el.querySelectorAll('.st-ol[data-graha][data-varga]')) rings[`${r.dataset.graha}:${r.dataset.varga}`] = r.classList.contains('st-olv') ? 'dotted' : 'solid'
  const labels = {}
  for (const t of el.querySelectorAll('text.st-lab[data-graha][data-varga]')) {
    const k = `${t.dataset.graha}:${t.dataset.varga}`
    labels[k] = { text: t.firstChild?.nodeValue ?? '', sign: Number(t.dataset.sign), same: t.dataset.same === '1', ring: rings[k] ?? null, title: t.querySelector('title')?.textContent ?? null }
  }
  const sens = [...el.querySelectorAll('line.st-sens[data-graha][data-varga]')].map((l) => `${l.dataset.graha}:${l.dataset.varga}`)
  const arrows = {}
  const arrowTitles = {}
  const greyArrows = new Set()
  for (const a of el.querySelectorAll('path.st-ar[data-graha][data-varga]')) {
    arrows[`${a.dataset.graha}:${a.dataset.varga}`] = a.dataset.dir
    arrowTitles[`${a.dataset.graha}:${a.dataset.varga}`] = a.querySelector('title')?.textContent ?? null
    if (a.classList.contains('st-arv')) greyArrows.add(`${a.dataset.graha}:${a.dataset.varga}`)
  }
  const lords = {}
  const greyLords = new Set()
  for (const t of el.querySelectorAll('text.st-lord[data-graha][data-varga]')) {
    lords[`${t.dataset.graha}:${t.dataset.varga}`] = t.firstChild?.nodeValue ?? ''
    if (t.classList.contains('st-vary')) greyLords.add(`${t.dataset.graha}:${t.dataset.varga}`)
  }
  const scores = {}
  for (const t of el.querySelectorAll('text.st-sc[data-graha]')) scores[t.dataset.graha] = t.firstChild?.nodeValue ?? ''
  const grades = {}
  for (const t of [...el.querySelectorAll('text.st-gr[data-graha]')].sort((a, b) => a.getBBox().y - b.getBBox().y)) grades[t.dataset.graha] = [grades[t.dataset.graha], t.firstChild?.nodeValue ?? ''].filter(Boolean).join(' ')
  const bands = {}
  for (const t of el.querySelectorAll('text.st-bd[data-graha]')) bands[t.dataset.graha] = t.firstChild?.nodeValue ?? ''
  const levelsBy = {}
  for (const l of el.querySelectorAll('path.st-lvl[data-graha]')) (levelsBy[l.dataset.graha] ??= []).push(l.dataset.level ?? 'one')
  const keys = [...el.querySelectorAll('text.st-hk')].map((t) => t.firstChild?.nodeValue ?? '')
  // each graha's abbreviation as its row key writes it, in the label script
  const rowKeys = Object.fromEntries([...el.querySelectorAll('text.st-rk[data-graha]')].map((t) => [t.dataset.graha, t.firstChild?.nodeValue ?? '']))
  // each stratum's band height (its top rule to its base), by the graha whose cells' targets hold it
  const tops = [...el.querySelectorAll('.st-top')].map((l) => l.getBBox().y)
  const bases = [...el.querySelectorAll('.st-base')].map((l) => l.getBBox().y)
  const bandH = {}
  const cellGeo = {}
  for (const h of el.querySelectorAll('rect.inst-hit[data-hit]')) {
    const b = h.getBBox()
    const i = bases.findIndex((y, k) => tops[k] >= b.y - 1 && y <= b.y + b.height + 1)
    if (i >= 0) {
      bandH[h.dataset.graha] = bases[i] - tops[i]
      cellGeo[h.dataset.hit] = { x0: b.x, x1: b.x + b.width, top: tops[i], base: bases[i] }
    }
  }
  // each band's wash, and whether its dotted outline (drawn after it) keeps its top or leaves it to a line (IN-strata §4)
  const cau = [...el.querySelectorAll('rect.st-cau')].map((r) => {
    const b = r.getBBox()
    const o = r.nextElementSibling
    return { x: b.x + b.width / 2, y0: b.y, y1: b.y + b.height, key: `${r.dataset.graha}:${r.dataset.varga}`, titled: !!r.querySelector('title'), top: o?.classList.contains('st-cauo') ? o.dataset.top !== 'none' : null }
  })
  return {
    cells,
    labels,
    arrows,
    arrowTitles,
    greyArrows: [...greyArrows],
    lords,
    greyLords: [...greyLords],
    scores,
    grades,
    bandTexts: bands,
    keys,
    rowKeys,
    fills: el.querySelectorAll('path.st-f').length,
    levels: el.querySelectorAll('path.st-lvl').length,
    levelRows: [...el.querySelectorAll('path.st-lvl[data-graha]')].map((l) => l.dataset.graha),
    levelsBy,
    bandH,
    cellGeo,
    cau,
    sens,
    bands: cau.length,
    tabStop: el.querySelector('[data-hit][tabindex="0"]')?.getAttribute('data-hit') ?? null,
    name: el.getAttribute('aria-label') ?? '',
  }
}

/**
 * The Matrix as read from the page: each cell's sign (its English name), same-sign mark (its ring, solid or dotted:
 * `.same`, `.ovar`), drawn sign and arrow, each score.
 */
function readMatrix(view) {
  const t = document.querySelector(`${view} table.vmatrix`)
  if (!t) return null
  const cells = {}
  const scores = {}
  for (const tr of t.querySelectorAll('tbody tr')) {
    const word = tr.querySelector('th .visually-hidden')?.textContent?.trim() ?? ''
    for (const td of tr.querySelectorAll('td.vm-c[data-varga]')) {
      const label = td.getAttribute('aria-label') ?? ''
      const after = label.slice(label.indexOf(': ') + 2)
      const arrow = td.querySelector('.vm-arrow')
      cells[`${word}:${td.dataset.varga}`] = {
        english: after.split(',')[0].trim(),
        label,
        same: /, (?:same sign as D1|vargottama)\b/.test(label),
        ring: td.classList.contains('ovar') ? 'dotted' : td.classList.contains('same') ? 'solid' : null,
        text: td.querySelector('.vm-s')?.textContent ?? '',
        arrow: arrow ? (arrow.classList.contains('up') ? 'up' : 'down') : null,
        // its arrow drawn open on a held sign (`.avar`: the arrow the day decides, the third case's too)
        open: td.classList.contains('avar'),
      }
    }
    const vim = tr.querySelector('td.vm-vim')
    if (vim) scores[word] = (vim.querySelector('.vg-varies')?.firstChild?.nodeValue ?? vim.textContent ?? '').trim()
  }
  return { cells, scores }
}

/**
 * T-EQ with the Viṃśopaka bala table (the tab's one set): each graha's score and grade as both write them. Under an
 * unknown time a score the day changes is its range (the table's `vg-rng`, its words after it visually hidden), and a
 * grade it changes is the bands the range spans, which the strata print where they print no grade word (IN-strata §4).
 */
const strataScores = (svg) => {
  const el = document.querySelector(svg)
  const out = {}
  for (const t of el?.querySelectorAll('text.st-sc[data-graha]') ?? []) out[`${t.dataset.graha} score`] = t.firstChild?.nodeValue ?? ''
  for (const t of [...(el?.querySelectorAll('text.st-gr[data-graha]') ?? [])].sort((a, b) => a.getBBox().y - b.getBBox().y)) out[`${t.dataset.graha} grade`] = [out[`${t.dataset.graha} grade`], t.firstChild?.nodeValue ?? ''].filter(Boolean).join(' ')
  for (const t of el?.querySelectorAll('text.st-bd[data-graha]') ?? []) if (!(`${t.dataset.graha} grade` in out)) out[`${t.dataset.graha} grade`] = t.firstChild?.nodeValue ?? ''
  return out
}
const tableScores = (table) => {
  const out = {}
  for (const tr of document.querySelectorAll(`${table} > tbody > tr:not(.vg-detail)`)) {
    const g = tr.querySelector('button.vg-gsel')?.getAttribute('data-graha')
    const td = tr.querySelector('td.num')
    if (g && td) out[`${g} score`] = (td.querySelector('.vg-rng, .vg-varies, .vy')?.firstChild?.nodeValue ?? td.textContent ?? '').trim()
    // the Grade column: the third cell (after the score and its bar)
    const grade = tr.querySelectorAll('td')[2]
    if (g && grade) out[`${g} grade`] = (grade.querySelector('.vg-rng')?.firstChild?.nodeValue ?? grade.textContent ?? '').replace(/\s+/g, ' ').trim()
  }
  return out
}

/** Whether the engine's keys leave a varga sign open (vargaView `signVaries`): the sign-only key (or, from an engine that lists none, the sign-and-part key), D1's key. */
function signOpen(vr, varga, p) {
  const signKeyed = [...vr].some((k) => /^vargas\.D\d+\.[A-Za-z]+\.sign$/.test(k))
  return varga === 'D1' ? vr.has(`vargas.D1.${p}`) : vr.has(signKeyed ? `vargas.${varga}.${p}.sign` : `vargas.${varga}.${p}`)
}

/**
 * Whether the engine's keys leave the contributions' Lord open (Vargas.tsx; IN-strata §4, The host surfaces): in the D30
 * and the Parāśara D2 the strata's lord, the engine's part key; elsewhere the lord of the sign, its sign-lord key
 * (unknown-time UT-7.2 `vargas.<K>.<P>.signLord`), which a lord two of the day's signs share leaves unlisted (W8).
 */
function lordOpen(vr, varga, p, d2Method) {
  return varga === 'D30' || (varga === 'D2' && d2Method === 'parashara') ? vr.has(`vargas.${varga}.${p}.amsa`) : vr.has(`vargas.${varga}.${p}.signLord`)
}

/** In the page: a graha's contributions table, one row per varga (its key, viśva, points, and whether its sign and lord carry the varies mark). */
function contribRead(trs) {
  return trs.map((tr) => {
    const tds = [...tr.querySelectorAll('td')]
    return { varga: tr.querySelector('th')?.textContent?.trim().split(/\s/)[0] ?? '', vishwa: tds.at(-2)?.textContent?.trim() ?? '', points: tds.at(-1)?.textContent?.trim() ?? '', sign: !!tr.querySelector('td.vg-sname .vy'), lord: !!tds.at(-3)?.querySelector('.vy') }
  })
}

/**
 * The strata of an unknown-time chart in each set against the engine's day range (VA2) and the day's known-time charts
 * (R-K, IN-strata §4). A score the day decides (its key listed, VA2's `lo < hi`) reads `lo–hi` between two level lines
 * (`lo`, `hi`), its grade word only where the day takes one grade, else `bands a–b of n` and no word; every other score
 * the engine's on one line, its grade the table's. A column whose viśva VA2 gives as a range is a dotted band from its
 * step at the lowest viśva to the highest, named `viśva lo to hi over the birth day` with no points; every other its
 * step at the day's one viśva. Against `daySamples` (independent of both): every score and viśva of the day's
 * known-time charts lies within the range drawn, and a single value drawn is the day's only one. With `named`, that
 * cell's facts too. Leaves the Ṣoḍaśavarga showing.
 */
async function unknownDrawing(ctx, name, named = null) {
  const page = ctx.page
  await toStrata(ctx, name)
  const u = await engine(ctx, name)
  const day = await daySamples(ctx, name)
  const vr = new Set(u.indeterminate)
  const seen = []
  const bad = day ? [] : ['no known-time chart of the birth day']
  if (!u.dayRange) bad.push('no day range (VA2)')
  let plain = 0
  let multi = 0
  let held = 0
  let varied = 0
  let ranged = 0
  let cell = null
  // the dotted same-sign rings each set draws, and the view's note at each set (IN-strata §4: one text for the chart)
  let dotted = 0
  const notes = new Set()
  for (const [short, id] of SCHEMES) {
    await pickScheme(ctx, short)
    const s = await page.evaluate(readStrata, SVG)
    dotted += Object.values(s.labels).filter((l) => l.ring === 'dotted').length
    notes.add(await noteNow(ctx))
    const t = u.vimshopaka[id]
    const tb = await page.evaluate(tableScores, TABLE)
    let open = 0
    let listedN = 0
    for (const p of Object.keys(t)) {
      const r = u.dayRange?.[id]?.[p]
      if (!r) {
        bad.push(`${short} ${p}: no day range`)
        continue
      }
      const listed = vr.has(`vargas.vimshopaka.${id}.${p}`)
      const gradeListed = vr.has(`vargas.vimshopaka.${id}.${p}.grade`)
      if (listed) listedN++
      if (r.score.lo < r.score.hi !== listed) bad.push(`${short} ${p}: VA2's score ${r.score.lo}–${r.score.hi} with its key ${listed ? '' : 'not '}listed`)
      // the score: the day's range between two level lines, or the engine's on one
      const want = listed ? `${trunc2(r.score.lo)}–${trunc2(r.score.hi)}` : trunc2(t[p].score)
      if (s.scores[p] !== want) bad.push(`${short} ${p}: the score “${s.scores[p]}” for “${want}”`)
      const lows = r.contributions.map((c) => c.vishwa.lo)
      const widths = columnWidths(s, p, r.contributions.map((c) => c.weight))
      const lv = listed ? levelsDrawn(s.bandH[p], lows, widths, [r.score.lo, r.score.hi]).map((v) => (v === r.score.lo ? 'lo' : 'hi')) : levelsDrawn(s.bandH[p], lows, widths, [t[p].score]).map(() => 'one')
      if ((s.levelsBy[p] ?? []).sort().join(' ') !== lv.sort().join(' ')) bad.push(`${short} ${p}: level lines ${(s.levelsBy[p] ?? []).join(' ')} for ${lv.join(' ')}`)
      if (listed && lv.length === 2) ranged++
      const sc = [...(day?.[id]?.[p]?.score ?? [])]
      if (sc.some((x) => x < r.score.lo - 1e-9 || x > r.score.hi + 1e-9)) bad.push(`${short} ${p}: the day's score ${sc.join(', ')} outside ${r.score.lo}–${r.score.hi}`)
      if (!listed && sc.length > 1) bad.push(`${short} ${p}: the score ${s.scores[p]} is printed, the day's ${sc.join(', ')}`)
      // the grade: one the day keeps reads as known (the table's); several, their bands and no word
      if (r.grades.length > 1 !== gradeListed) bad.push(`${short} ${p}: VA2's grades ${r.grades.join(', ')} with the grade key ${gradeListed ? '' : 'not '}listed`)
      if (r.grades.length > 1) {
        if (s.grades[p] || !/^bands \d–\d of \d$/.test(s.bandTexts[p] ?? '')) bad.push(`${short} ${p}: grades ${r.grades.join(', ')} drawn “${s.grades[p]}”, “${s.bandTexts[p]}”`)
        else multi++
      } else if (!s.grades[p] || s.grades[p] !== tb[`${p} grade`] || !/^band \d of \d$/.test(s.bandTexts[p] ?? '')) bad.push(`${short} ${p}: the grade “${s.grades[p]}”, “${s.bandTexts[p]}” vs the table's “${tb[`${p} grade`]}”`)
      else if (listed) plain++
      for (const [j, c] of t[p].contributions.entries()) {
        const key = `${p}:${c.varga}`
        const said = s.cells.find((x) => x.key === key)?.name ?? ''
        const vals = [...(day?.[id]?.[p]?.vishwa[j] ?? [])].sort((a, b) => a - b)
        const v = r.contributions[j]?.varga === c.varga ? r.contributions[j].vishwa : null
        if (!v) {
          bad.push(`${short} ${key}: VA2 out of the record's order`)
          continue
        }
        if (vals.some((x) => x < v.lo || x > v.hi)) bad.push(`${short} ${key}: the day's viśva ${vals.join(', ')} outside ${v.lo}–${v.hi}`)
        const g = s.cellGeo[key]
        if (v.lo < v.hi) {
          open++
          // a dotted band from its step at the lowest viśva to the highest, named so, no points
          const band = g && s.cau.find((x) => x.x >= g.x0 && x.x <= g.x1 && x.y0 >= g.top - 0.01 && x.y1 <= g.base + 0.01)
          const h = g ? g.base - g.top : 0
          // its top at the highest viśva where its dotted top is drawn; where a line touching it stands for it (a level
          // line or the stratum's top, under 1 px clear), never under the highest viśva and never over it but to close on
          // a line just over it at its near edge, at most 1.5 px (IN-strata §4, SCOPE C67, S9-VA review 3)
          const yHi = g ? g.base - (h * v.hi) / 20 : 0
          const topOk = !!band && (band.top === true ? Math.abs(band.y0 - yHi) <= 0.01 : band.top === false && band.y0 <= yHi + 0.01 && yHi - band.y0 <= 1.51)
          // untitled: the cell's target over it says the day's viśva (IN-strata §7, No title under a target)
          if (!band || !topOk || Math.abs(band.y1 - (g.base - (h * v.lo) / 20)) > 0.01 || band.key !== key || band.titled) bad.push(`${short} ${key}: the band ${band ? `${band.key} ${band.y0}–${band.y1} (top ${band.top})${band.titled ? ', titled' : ''}` : 'missing'} for viśva ${v.lo}–${v.hi} (SCOPE C67)`)
          if (!said.includes(`viśva ${v.lo} to ${v.hi} over the birth day, weight `) || / points$/.test(said)) bad.push(`${short} ${key}: “${said}”`)
          varied += vals.length > 1 ? 1 : 0
        } else if (vals.length !== 1 || vals[0] !== v.lo || !said.includes(`viśva ${vals[0]} of 20`)) bad.push(`${short} ${key}: drawn as “${said}”, the day's viśva ${vals.join(', ')}`)
        else held++
        if (named && named.set === id && named.graha === p && named.varga === c.varga) cell = { open: v.lo < v.hi, signOpen: signOpen(vr, c.varga, p), day: vals, range: v, name: said }
      }
    }
    if (s.bands !== open) bad.push(`${short}: ${s.bands} dotted bands for ${open} open cells`)
    seen.push(`${short}: ${listedN} scores the day decides, ${open} open cells`)
  }
  await pickScheme(ctx, 'Ṣoḍaśa')
  return { ok: bad.length === 0 && held > 0 && varied > 0 && (!named || cell !== null), bad, seen, plain, multi, held, varied, ranged, named: cell, eng: u, dotted, notes: [...notes] }
}

/** The Matrix's sentence for its dotted same-sign outline, which the strata's note says where a set draws one (IN-strata §4, W17). */
const OUTLINE_NOTE = 'So does a dotted outline: whether the sign is the D1 sign.'
/** The strata's own sentence, after the Matrix's note (IN-strata §4). */
const STRATA_MARKS = 'In the strata, a score’s range stands between two level lines, and a varga whose viśva the birth time decides rises from its lowest viśva to its highest in a dotted band.'

/**
 * The view's note keys the dotted outline exactly where some set of the chart draws one, in the Matrix's sentence and
 * one text at every set (IN-strata §4; S9 wave 4 review 1: the strata's note never said what a dotted outline meant;
 * review 2: it called the mark a `dotted ring`, added a D9 clause the Matrix's does not say, and keyed the data).
 */
const ringNoteLine = (name, d) => [
  d.notes.length === 1 && d.notes[0].includes(OUTLINE_NOTE) === d.dotted > 0 && !/dotted ring|vargottama on the D9/.test(d.notes[0]),
  `on ${name} the view's note ${d.notes[0]?.includes(OUTLINE_NOTE) ? 'keys' : 'does not key'} the dotted same-sign outline, ${d.dotted} drawn over the four sets, in ${d.notes.length} text(s) at the four sets${d.notes.length > 1 ? ` (${d.notes.map((n) => `“${n.slice(-120)}”`).join(' | ')})` : ''}`,
]

/** The view's note as read (its badge, the visually hidden `. ` and its text). */
const noteNow = async (ctx) => (await ctx.page.locator(`${VIEW} .vg-ut`).textContent())?.replace(/\s+/g, ' ').trim() ?? ''

/**
 * In each set: the dotted same-sign outlines the strata draw (by `graha:varga`), what the drawing left out for want of
 * room (its name's list), and the view's note; the Ṣoḍaśavarga shown after (IN-strata §4).
 */
async function outlinesAndNotes(ctx) {
  const drawn = new Set()
  const left = []
  const notes = new Set()
  let dotted = 0
  for (const [short] of SCHEMES) {
    await pickScheme(ctx, short)
    const s = await ctx.page.evaluate(readStrata, SVG)
    for (const [k, l] of Object.entries(s.labels))
      if (l.ring === 'dotted') {
        dotted++
        drawn.add(k)
      }
    const at = s.name.indexOf(`. ${LEFT_LEAD}: `)
    if (at >= 0) left.push(...splitTop(s.name.slice(at + LEFT_LEAD.length + 4), '; '))
    notes.add(await noteNow(ctx))
  }
  await pickScheme(ctx, 'Ṣoḍaśa')
  return { dotted, drawn, left, notes: [...notes] }
}

/**
 * T-A11Y's record for IQ's VoiceOver pass (INSTRUMENTS-PORT §4.12, §7.1; IN-strata §8): the card's accessibility tree
 * (`axTree`, which also reaches each line of the spoken list), logged, and the drawing as Chromium computes it: a group
 * named `Varga Strata, <set>` in the tree, its role description `viṃśopaka strata`, its details the spoken list (no
 * description); its one Tab stop a cell named by its cell name and described by its row's name, a line of the spoken
 * list (S9 wave 4 review 1: the step recorded no tree).
 */
async function axRecord(ctx, what) {
  const page = ctx.page
  const ax = await axTree(ctx, ID)
  console.log(`S9 axTree ${what}:\n${ax}`)
  const dom = await page.evaluate((sel) => {
    const svg = document.querySelector(sel)
    const list = svg?.closest('[data-inst]')?.querySelector('.inst-spoken')
    const stop = svg?.querySelector('[tabindex="0"]')
    return {
      label: svg?.getAttribute('aria-label') ?? '',
      roleDesc: svg?.getAttribute('aria-roledescription') ?? '',
      details: !!list?.id && svg?.getAttribute('aria-details') === list.id,
      described: svg?.getAttribute('aria-describedby') ?? null,
      stops: svg?.querySelectorAll('[tabindex="0"]').length ?? 0,
      stop: stop?.getAttribute('data-hit') ?? null,
      lines: [...(list?.querySelectorAll('li') ?? [])].map((li) => li.textContent),
    }
  }, SVG)
  const cdp = await page.context().newCDPSession(page)
  const [group, cell] = await (async () => {
    try {
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
      const at = async (selector) => {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
        return nodeId ? ((await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0] ?? null) : null
      }
      return [await at(SVG), await at(`${SVG} [tabindex="0"]`)]
    } finally {
      await cdp.detach().catch(() => undefined)
    }
  })()
  const name = group?.name?.value ?? ''
  const cellName = cell?.name?.value ?? ''
  const cellDesc = cell?.description?.value ?? ''
  const [g, v] = (dom.stop ?? ':').split(':')
  ctx.check(
    group?.role?.value === 'group' &&
      name === dom.label &&
      /^Varga Strata, /.test(name) &&
      ax.includes(`group "${name}`) &&
      dom.roleDesc === 'viṃśopaka strata' &&
      dom.details &&
      dom.described === null &&
      dom.stops === 1 &&
      cellName.startsWith(`${WORD[g]} in ${v}: `) &&
      cellDesc.startsWith(`${WORD[g]}: `) &&
      dom.lines.includes(cellDesc),
    `T-A11Y's record ${what}: the card's accessibility tree logged (${ax.split('\n').length} lines); the drawing a ${group?.role?.value ?? 'missing'} (“${dom.roleDesc}”) named “${name.slice(0, 60)}”, its details the spoken list (${dom.details ? 'wired' : 'not wired'}; aria-describedby ${dom.described ?? 'none'}); ${dom.stops} Tab stop, ${dom.stop}, a ${cell?.role?.value ?? 'missing'} named “${cellName}”, described “${cellDesc}”${dom.lines.includes(cellDesc) ? ', its row line of the spoken list' : ', no line of the spoken list'}`,
  )
}

/** The unknown-time drawing line of a chart. */
const unknownLine = (name, d) =>
  `unknown time on ${name}: ${d.seen.join('; ')}; ${d.ranged} scores the day decides between two level lines, ${d.plain} grades the day keeps under them shown plain, ${d.multi} spanning bands; against the day's known-time charts every 3 hours, ${d.held} steps drawn at the day's one viśva and ${d.varied} dotted bands whose viśva the day changes, every value within the range drawn${d.named ? `; ${d.named.name} (the day's viśva ${d.named.day.join(', ')}, VA2's ${d.named.range.lo}–${d.named.range.hi}, its sign ${d.named.signOpen ? 'varies' : 'holds'})` : ''}${d.bad.length ? ` (${d.bad.slice(0, 6).join('; ')})` : ''}`

/**
 * T-EQ with the Matrix on a chart (the Ṣoḍaśavarga, the Matrix's columns; IN-strata §3): every cell's sign and
 * same-sign mark; every drawn sign's text and ring (the nodes' rows too); every arrow the Matrix draws for a scored
 * graha, in its direction (the lord columns' too, beside the lord); every arrow it draws for an unscored graha (a node's
 * under `markers.nodesDignity`), drawn in its direction and titled, or listed as left out for want of room (SCOPE C21);
 * every lord the engine's (Parāśara's D2 and the D30), named in its cell; every score the engine does not leave open.
 * Leaves the strata showing.
 */
async function teqMatrix(ctx, name) {
  const page = ctx.page
  await toStrata(ctx, name)
  await pickScheme(ctx, 'Ṣoḍaśa')
  const e = await engine(ctx, name)
  const vr = new Set(e.indeterminate)
  const strata = await page.evaluate(readStrata, SVG)
  const spoken = await spokenAtRest(ctx)
  await pickLayout(ctx, 'Matrix')
  await page.locator(`${VIEW} table.vmatrix`).waitFor()
  const matrix = await page.evaluate(readMatrix, VIEW)
  await toStrata(ctx, null)
  const bad = []
  let phrases = 0
  let exaltOpen = 0
  // the third case's arrows drawn (SCOPE C98): open, on both surfaces
  let exaltDrawn = 0
  // each unscored line's signs and each item of what the drawing left out say a sign's notes as its Matrix cell, phrase
  // by phrase in order (W17; IN-strata §3, §8; S9 wave 4 review 2: they said a working-moment D1 sign under a dotted
  // outline `whether it is the D1 sign varies …` where the cell said `same sign as D1 (varies …)`)
  let lineSigns = 0
  let leftSigns = 0
  const sayAlike = (what, word, varga, sign, inner, scored) => {
    const m = matrix.cells[`${word}:${varga}`]
    if (!m) return bad.push(`${what}: no Matrix cell ${word} ${varga}`)
    const ours = said(`${word} in ${varga}: ${notesAsName(sign, inner)}`)
    const theirs = said(m.label)
      .split(', ')
      .filter((x) => x && !(scored && ARROW_SAID.test(x)))
      .join(', ')
    if (ours !== theirs) bad.push(`${what}: ${word} ${varga} says “${ours}” where the Matrix says “${theirs}”`)
  }
  for (const line of spoken.filter((l) => / not scored in the /.test(l))) {
    const word = line.slice(0, line.indexOf(', not scored'))
    for (const item of splitTop(line.slice(line.indexOf(': ') + 2), ', ')) {
      const m = /^(D\d+) (\S+)(?: \((.*)\))?$/.exec(item)
      if (!m) bad.push(`the unscored line “${line}”: “${item}” read as no sign`)
      else {
        sayAlike('an unscored line', word, m[1], m[2], m[3], false)
        lineSigns++
      }
    }
  }
  const leadAt = strata.name.indexOf(`. ${LEFT_LEAD}: `)
  const scoredWords = new Set(strata.cells.map((c) => WORD[c.graha]))
  for (const item of leadAt < 0 ? [] : splitTop(strata.name.slice(leadAt + LEFT_LEAD.length + 4), '; ')) {
    const m = /^(\S+) (D\d+) (\S+)(?: \((.*)\))?$/.exec(item)
    if (!m) continue
    sayAlike('left out', m[1], m[2], m[3], m[4], scoredWords.has(m[1]))
    leftSigns++
  }
  for (const c of strata.cells) {
    const m = matrix.cells[`${WORD[c.graha]}:${c.varga}`]
    if (!m) bad.push(`${c.key}: no Matrix cell`)
    else {
      if (SIGNS_EN[c.sign] !== m.english) bad.push(`${c.key}: ${SIGNS_EN[c.sign]} vs ${m.english}`)
      if (/, (?:same sign as D1|vargottama)\b/.test(c.name) !== m.same) bad.push(`${c.key}: same sign as D1 ${!m.same} vs ${m.same}`)
      // the ring's words and the third arrow case's, as the Matrix says them (W17)
      if (said(c.name) !== said(m.label)) bad.push(`${c.key}: says “${said(c.name)}” where the Matrix says “${said(m.label)}”`)
      if (c.varga === 'D9' && /same sign as D1|the D1 sign/.test(c.name)) bad.push(`${c.key}: the D9's ring not said vargottama (“${c.name}”)`)
      if (said(c.name) !== '') phrases++
      if (EXALT_OPEN.test(c.name)) exaltOpen++
    }
  }
  // every drawn sign, the nodes' rows too: its text, its same-sign mark and its ring (solid, dotted or none)
  let rings = 0
  for (const [k, l] of Object.entries(strata.labels)) {
    const [g, v] = k.split(':')
    const m = matrix.cells[`${WORD[g]}:${v}`]
    if (!m || m.text !== l.text) bad.push(`${k}: label “${l.text}” vs the Matrix's “${m?.text}”`)
    else {
      if (l.same !== m.same) bad.push(`${k}: same sign as D1 ${l.same} vs the Matrix's ${m.same}`)
      if (l.ring !== m.ring) bad.push(`${k}: ring ${l.ring} vs the Matrix's ${m.ring}`)
      if (l.ring) rings++
    }
  }
  // every arrow the Matrix draws and every lord, the engine's, named in the cell; where the day decides the sign, the
  // arrow grey (the Matrix greys the arrow of its open sign: one rule on both surfaces), and the lord where it varies
  let arrows = 0
  let lords = 0
  let grey = 0
  const greyArrows = new Set(strata.greyArrows)
  const greyLords = new Set(strata.greyLords)
  for (const c of strata.cells) {
    const open = signOpen(vr, c.varga, c.graha)
    const m = matrix.cells[`${WORD[c.graha]}:${c.varga}`]
    const want = m?.arrow ?? null
    const a = strata.arrows[c.key] ?? null
    if (want !== a) bad.push(`${c.key}: arrow ${a} vs the Matrix's ${want}`)
    // the third case's arrow is said `whether it is exalted varies …`, never `exalted` (SCOPE C98, IN-strata §3)
    const third = a === 'up' && EXALT_OPEN.test(c.name)
    if (a && !third && !c.name.includes(a === 'up' ? ', exalted' : ', debilitated')) bad.push(`${c.key}: its name “${c.name}” lacks the arrow`)
    if (a && open && !greyArrows.has(c.key)) bad.push(`${c.key}: the arrow of a sign the day decides is not grey`)
    // on a held sign, grey exactly where the Matrix draws it open (its `.avar`, the third case's too)
    if (a && !open && m && m.open !== greyArrows.has(c.key)) bad.push(`${c.key}: arrow ${greyArrows.has(c.key) ? 'grey' : 'plain'} where the Matrix's is ${m.open ? 'open' : 'plain'}`)
    if (third) exaltDrawn++
    if (a) arrows++
    const lordCol = c.varga === 'D30' || (c.varga === 'D2' && e.d2Method === 'parashara')
    const lord = lordCol ? (e.lords[c.key] ?? null) : null
    const drawn = strata.lords[c.key] ?? null
    // the lord in the label script: the abbreviation the strata's own row key writes for that graha (Devanagari under
    // Devanagari labels; the Latin abbreviation is the engine's code)
    if ((lord === null ? null : (strata.rowKeys[lord] ?? `no row key of ${lord}`)) !== drawn) bad.push(`${c.key}: lord ${drawn} for the engine's ${lord} (${strata.rowKeys[lord] ?? '—'})`)
    if (lord && !c.name.includes(`, lord ${WORD[lord]}`)) bad.push(`${c.key}: its name “${c.name}” lacks the lord`)
    // the lord grey where the engine's part key says it varies (in the D2 and the D30 the lord's own walk), which a sign
    // the day decides need not raise: two of its signs can share the lord (IN-strata §3)
    const lordOpen = vr.has(`vargas.${c.varga}.${c.graha}.amsa`)
    if (drawn && lordOpen !== greyLords.has(c.key)) bad.push(`${c.key}: lord grey ${greyLords.has(c.key)} where the engine's lord key is ${lordOpen ? '' : 'not '}listed`)
    if (drawn) lords++
    if ((open && a) || (drawn && lordOpen)) grey++
  }
  // the unscored grahas' arrows (IN-strata §3, An unscored row's arrows; S9 wave 3 review 1): each the Matrix draws is
  // drawn beside its sign, in its direction, titled with its cell's words and grey where the day decides its sign, or
  // left out for want of room and listed in the drawing's name; none the Matrix does not draw
  const scored = new Set(strata.cells.map((c) => c.graha))
  const lead = strata.name.indexOf(`. ${LEFT_LEAD}: `)
  const left = lead < 0 ? '' : strata.name.slice(lead + 2)
  let glyphArrows = 0
  let glyphLeft = 0
  for (const g of Object.keys(WORD).filter((x) => !scored.has(x)))
    for (const [mk, m] of Object.entries(matrix.cells)) {
      if (!mk.startsWith(`${WORD[g]}:`)) continue
      const v = mk.slice(WORD[g].length + 1)
      const k = `${g}:${v}`
      const want = m.arrow
      const a = strata.arrows[k] ?? null
      const word = want === 'up' ? 'exalted' : 'debilitated'
      // the words its title says: the third case's arrow `whether it is exalted varies …` (SCOPE C98)
      const said = want === 'up' ? '(?:exalted|whether it is exalted)' : word
      if (a !== null && a !== want) bad.push(`${k}: arrow ${a} vs the Matrix's ${want}`)
      else if (want && a === null) {
        // left out alone (`Rāhu D7 debilitated arrow`) or with its sign (`Rāhu D7 Vṛścika (debilitated)`)
        if (left.includes(`${WORD[g]} ${v} ${word} arrow`) || new RegExp(`${WORD[g]} ${v} \\S+ \\([^()]*\\b${word}(, varies with birth time)?\\)`).test(left)) glyphLeft++
        else bad.push(`${k}: the Matrix's ${want} arrow neither drawn nor listed`)
      } else if (a) {
        glyphArrows++
        if (!new RegExp(`^${WORD[g]} in ${v}: [^,]+, ${said}`).test(strata.arrowTitles[k] ?? '')) bad.push(`${k}: its arrow titled “${strata.arrowTitles[k]}”`)
        if (signOpen(vr, v, g) && !greyArrows.has(k)) bad.push(`${k}: the arrow of a sign the day decides is not grey`)
      }
    }
  let scores = 0
  for (const [g, sc] of Object.entries(strata.scores)) {
    if (vr.has(`vargas.vimshopaka.shodasavarga.${g}`)) continue
    scores++
    if (matrix.scores[WORD[g]] !== sc) bad.push(`${g}: score ${sc} vs the Matrix's ${matrix.scores[WORD[g]]}`)
  }
  return { ok: Object.keys(matrix.cells).length > 0 && bad.length === 0, bad, cells: strata.cells.length, labels: Object.keys(strata.labels).length, rings, arrows, lords, grey, scores, glyphArrows, glyphLeft, phrases, exaltOpen, exaltDrawn, lineSigns, leftSigns }
}

/** The T-EQ line of a chart. */
const teqLine = (name, t) =>
  `T-EQ with the Matrix on ${name}: ${t.cells} cells' signs and same-sign marks (${t.phrases} said alike, ${t.exaltOpen} with no arrow at the working moment while the day decides one, ${t.exaltDrawn} of them drawn open on both surfaces), ${t.labels} drawn signs (the nodes' rows too) with ${t.rings} rings, ${t.arrows} arrows, ${t.lords} lords (${t.grey} cells' marks grey on a sign the day decides), the unscored rows' arrows ${t.glyphArrows} drawn and ${t.glyphLeft} listed, ${t.lineSigns} signs of the unscored lines and ${t.leftSigns} left-out signs said as their cells, and ${t.scores} scores${t.bad.length ? ` (${t.bad.slice(0, 6).join('; ')})` : ''}`

/** The Viṃśopaka bala section as the reader meets it: its regions, headers and graha column (T-TRAD below the card). */
async function tableManifest(ctx) {
  return ctx.page.evaluate((view) => {
    const sec = document.querySelector(`${view} .vg-vim`)
    if (!sec) return null
    const t = sec.querySelector('.vg-vtable')
    return {
      head: sec.querySelector('h2')?.textContent?.trim() ?? '',
      headers: [...(t?.querySelectorAll('thead th') ?? [])].map((th) => th.textContent?.trim() ?? ''),
      rows: [...(t?.querySelectorAll(':scope > tbody > tr:not(.vg-detail)') ?? [])].map((tr) => tr.querySelector('th')?.textContent?.trim() ?? ''),
      rowH: [...(t?.querySelectorAll(':scope > tbody > tr:not(.vg-detail)') ?? [])].map((tr) => Math.round(tr.getBoundingClientRect().height * 100) / 100),
      w: Math.round(sec.getBoundingClientRect().width * 100) / 100,
    }
  }, VIEW)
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

/**
 * T-PERF's cold mount: a fresh mount of the card (G to the Grid unmounts it and its registry entry goes; ⇧S mounts it
 * again), so its first paint measures the data, the layout and the paint (INSTRUMENTS §1.11); it returns once the
 * new mount is audited, so the node figure read after it is the drawing's (a fresh entry has none before its audits).
 */
async function freshMount(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('g')
  await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
  await page.keyboard.press('Shift+S')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
  return page
}

/** A setting by its row (Settings, Find a setting), a box checked or an option chosen, then back to the chart. */
async function setSetting(ctx, find, key, value) {
  const page = ctx.page
  await ctx.openSettings()
  const box = page.getByRole('searchbox', { name: 'Find a setting' })
  await box.fill(find)
  const row = page.locator(`.view-settings .st-results .st-row[data-key="${key}"]`)
  await row.waitFor()
  if (typeof value === 'boolean') await row.locator('input[type="checkbox"]').setChecked(value)
  else await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await box.fill('')
  await ctx.toWorkspace()
}

/**
 * Shots of the whole card at width `w`, no bar over it: in the tallest window the screen allows (940), its top scrolled
 * to the canvas's top; where the canvas is still shorter than the card (a chart with a banner), a second shot with its
 * foot scrolled to the canvas's bottom (`-foot`).
 */
async function shotCard(ctx, name, w) {
  await ctx.setWindow(w, 940)
  const card = ctx.page.locator(`${VIEW} ${CARD}`)
  const fits = await card.evaluate((el) => el.getBoundingClientRect().height <= (el.closest('.workspace')?.clientHeight ?? 0))
  for (const [part, block] of fits ? [['', 'start']] : [['', 'start'], ['-foot', 'end']]) {
    await card.evaluate((el, b) => el.scrollIntoView({ block: b }), block)
    await settled(ctx, ID)
    await ctx.shot(`${name}${part}`, card)
  }
}

/** The focused cell's description (its row's name) and the spoken list's line for that row, which it must equal. */
const rowDescription = (ctx) =>
  ctx.page.evaluate((card) => {
    const el = document.activeElement
    const desc = el?.closest('svg.inst-svg') ? el.getAttribute('aria-description') : null
    const word = desc?.slice(0, desc.indexOf(':')) ?? null
    const line = [...document.querySelectorAll(`${card} ul.inst-spoken li`)].map((li) => li.textContent ?? '').find((t) => word !== null && t.startsWith(`${word}:`)) ?? null
    return { desc, line }
  }, `${VIEW} ${CARD}`)

/** The focused element of the drawing: its hit key, or null outside it. */
const focusedHit = (ctx) => ctx.page.evaluate(() => (document.activeElement?.closest('svg.inst-svg') ? document.activeElement.getAttribute('data-hit') : null))

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)
  const inspectorWas = (await page.locator(`${INSPECTOR}:visible`).count()) > 0
  let eng = null

  await ctx.step('Varga Strata: Grid stays the default; T-TRAD; Strata by the segment, the palette and ⇧S', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await ctx.openTab('Vargas')
    await page.locator(VIEW).waitFor()
    const first = await layoutNow(ctx)
    ctx.check(first === 'Grid' && (await page.locator(`${VIEW} [data-layout-part="grid"]`).count()) > 0 && !(await page.locator(`${VIEW} ${CARD}`).count()), `a new chart's Vargas view opens on the Grid, no strata card (${first})`)
    const order = await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    ctx.check(order.join(' · ') === 'Grid · Matrix · Strata', `the view's segments read ${order.join(' · ')}`)
    // the third segment keeps the view bar on one line (U8 §1.3: the sixteen tiles fit 1440 × 900 under it), measured
    // with the inspector hidden, as there, so the bar holds the Inspector toggle too
    await showInspector(ctx, false)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      const bar = await page.locator('.viewbar:visible').evaluate((vb) => {
        const kids = [...vb.children].filter((k) => !k.classList.contains('sp') && k.getClientRects().length > 0).map((k) => k.getBoundingClientRect())
        const secs = vb.querySelector(':scope > .secs')?.getBoundingClientRect()
        const next = kids.find((k) => secs && k.left >= secs.right)
        return { wrapped: kids.filter((k) => k.top >= kids[0].bottom - 1).length, room: secs && next ? Math.round((next.left - secs.right) * 10) / 10 : null }
      })
      ctx.check(bar.wrapped === 0 && bar.room !== null && bar.room >= 0, `at ${w} × ${h} the view bar holds Grid · Matrix · Strata on its one line (${bar.wrapped} item(s) on a second line; ${bar.room} px between the sections and the right side)`)
    }
    await ctx.setWindow(1440, 900)
    // the companion that stays on screen: the inspector on Jupiter, selected from the Viṃśopaka bala table's graha
    await showInspector(ctx)
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"]`).click()
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const record = await traditionManifest(ctx, 'capture', { companion: INSPECTOR, instrument: null })
    const tableGrid = await tableManifest(ctx)
    await pickLayout(ctx, 'Strata')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    await traditionManifest(ctx, 'assert', { companion: INSPECTOR, instrument: `${VIEW} ${CARD}` }, record)
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: INSPECTOR, instrument: `${VIEW} ${CARD}` }, record)
    const collapsedH = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => c.getBoundingClientRect().height)
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    await settled(ctx, ID)
    const tableStrata = await tableManifest(ctx)
    ctx.check(!!tableGrid && JSON.stringify(tableGrid) === JSON.stringify(tableStrata), `T-TRAD: the Viṃśopaka bala table under the strata is the Grid's, headers, rows, 24 px rows and width (${JSON.stringify(tableStrata).slice(0, 220)})`)
    const card = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => {
      const b = c.querySelector('.inst-b').getBoundingClientRect()
      return { h: Math.round(c.getBoundingClientRect().height * 100) / 100, body: Math.round(b.height * 100) / 100, w: Math.round(b.width * 100) / 100, minW: Number(c.getAttribute('data-min-w')) }
    })
    ctx.check(card.h === 683 && card.body === 607 && card.minW === 929 && collapsedH < 683, `the card is 683 px tall, its body 607 × ${card.w}, its least width ${card.minW}; collapsed it gives its height back (${collapsedH.toFixed(1)} px)`)
    // the three ways in: the segment (above), the palette command and ⇧S; G back to the Grid between them
    const way = async (label, act) => {
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      await page.keyboard.press('g')
      await page.locator(`${VIEW} [data-layout-part="grid"]`).first().waitFor()
      await act()
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      ctx.check((await layoutNow(ctx)) === 'Strata', `${label} shows the strata`)
    }
    await way('the palette command “Vargas: Varga Strata (Viṃśopaka)”', () => ctx.palette('strata', 'Vargas: Varga Strata (Viṃśopaka)'))
    await way('⇧S', () => page.keyboard.press('Shift+S'))
    // focus in a strata cell moves to the Matrix's cell of its varga on M, and back to the strata cell on ⇧S
    await settled(ctx, ID)
    await page.locator(`${SVG} [data-hit="Ju:D9"]`).focus()
    await page.keyboard.press('m')
    await page.locator(`${VIEW} table.vmatrix`).waitFor()
    const inMatrix = await page.evaluate(() => document.activeElement?.getAttribute('data-varga'))
    await page.keyboard.press('Shift+S')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    await page.waitForFunction(() => !!document.activeElement?.closest('svg.inst-svg'))
    const back = await focusedHit(ctx)
    ctx.check(inMatrix === 'D9' && back === 'Ju:D9', `focus follows the layout: a strata cell's varga to the Matrix (${inMatrix}), the Matrix's cell back to the strata cell (${back})`)
  })

  await ctx.step('Varga Strata: T-COUNT and the engine; T-EQ with the Matrix and with the Viṃśopaka bala table', async () => {
    await toStrata(ctx, REF)
    eng = await engine(ctx, REF)
    const s = await page.evaluate(readStrata, SVG)
    const table = eng.vimshopaka.shodasavarga
    const scored = Object.keys(table)
    const cols = table[scored[0]].contributions
    const lv = levelRows(s, table, scored)
    ctx.check(s.cells.length === scored.length * cols.length && s.fills === scored.length && s.levelRows.sort().join(' ') === lv.join(' ') && s.keys.join(' ') === cols.map((c) => c.varga).join(' '), `T-COUNT: ${s.cells.length} cells (${scored.length} grahas × ${cols.length} vargas), ${s.fills} fills, ${s.levels} level lines (of ${lv.length} rows not flat at their score), header keys ${s.keys.join(' ')}`)
    const e = await registry(ctx, ID)
    ctx.check(e.nodes <= 900, `the drawing has ${e.nodes} nodes (≤ 900, INSTRUMENTS-PORT §6.1)`)
    const role = await page.locator(SVG).getAttribute('aria-roledescription')
    ctx.check(role === 'viṃśopaka strata', `the drawing's role description is “${role}” (IN-strata §8)`)
    const strataN = await countMarks(ctx, ID, 'strata', 'path.st-f')
    ctx.check(strataN.registered === scored.length && strataN.drawn === scored.length, `T-COUNT: ${strataN.registered} strata registered, ${strataN.drawn} fills drawn`)
    // every cell's sign and every score is the engine's
    const signOff = s.cells.filter((c) => eng.signs[`${c.graha}:${c.varga}`] !== c.sign).map((c) => c.key)
    const scoreOff = scored.filter((p) => s.scores[p] !== trunc2(table[p].score)).map((p) => `${p} ${s.scores[p]} for ${table[p].score}`)
    ctx.check(signOff.length === 0 && scoreOff.length === 0, `every cell's sign and every score is the engine's${signOff.length || scoreOff.length ? ` (${[...signOff, ...scoreOff].slice(0, 6).join('; ')})` : ''}`)
    // VA1 (IN-strata §4a): each drawn sign the engine's varga cells change within the time's uncertainty, and no other,
    // carries the dotted caution rule; each such cell is named with its change, its target titled so, and the label under
    // the target untitled (IN-strata §7: a glyph row's label, which no target covers, alone carries the title)
    const moving = Object.keys(s.labels).filter((k) => (eng.sens?.cells[k] ?? 0) > 0).sort()
    const scoredKeys = new Set(s.cells.map((c) => c.key))
    const titled = Object.entries(s.labels).filter(([, l]) => l.title !== null)
    // W9: a span the Settings assume is written `the assumed ±5 min`, one the chart records plainly
    const within = eng.sens?.source === 'settings' ? 'within the assumed ±' : 'within ±'
    const titleRe = new RegExp(`^D\\d+ sign changes ${within}\\d+\u00a0min: .+ (before|after) the recorded time$`)
    const tipRe = new RegExp(`, sign changes ${within}\\d+\u00a0min: .+ (before|after) the recorded time, `)
    const namedMoving = s.cells.filter((c) => c.name.includes(`, sign changes ${within}`)).map((c) => c.key).sort()
    const movingScored = moving.filter((k) => scoredKeys.has(k))
    const tipped = movingScored.filter((k) => tipRe.test(s.cells.find((c) => c.key === k)?.tip ?? ''))
    const glyphTitled = titled.filter(([k]) => !scoredKeys.has(k))
    ctx.check(
      eng.sens !== null &&
        movingScored.length > 0 &&
        s.sens.sort().join(' ') === moving.join(' ') &&
        titled.every(([k]) => !scoredKeys.has(k)) &&
        glyphTitled.length === moving.length - movingScored.length &&
        glyphTitled.every(([k, l]) => moving.includes(k) && titleRe.test(l.title)) &&
        tipped.length === movingScored.length &&
        namedMoving.join(' ') === movingScored.join(' '),
      `VA1 at ±${eng.sens ? eng.sens.u : '?'} s: the engine's changing cells drawn (${moving.join(', ')}) each carry the caution rule (${s.sens.join(', ')}), named in the cell (${namedMoving.join(', ')}) and its target titled with the change (${tipped.join(', ')}); no label under a target titled (${titled.filter(([k]) => scoredKeys.has(k)).map(([k]) => k).join(', ') || 'none'}), a glyph row's titled (${glyphTitled.map(([k, l]) => `${k} “${l.title}”`).join('; ') || 'none'})`,
    )
    // the pointer over a ruled sign meets its cell's target, whose tooltip says the change (S9-VA review 1: the label's
    // own title lay under the target, so no pointer reached it)
    const atLabel = movingScored.length
      ? await page.evaluate(
          ([svg, k]) => {
            const [g, v] = k.split(':')
            const t = document.querySelector(svg)?.querySelector(`text.st-lab[data-graha="${g}"][data-varga="${v}"]`)
            if (!t) return null
            t.scrollIntoView({ block: 'center' })
            const b = t.getBoundingClientRect()
            const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
            return { key: k, hit: hit?.matches('rect.inst-hit') ? hit.dataset.hit : (hit?.tagName ?? null), tip: hit?.querySelector('title')?.textContent ?? null }
          },
          [SVG, movingScored[0]],
        )
      : null
    ctx.check(!!atLabel && atLabel.hit === atLabel.key && tipRe.test(atLabel.tip ?? ''), `the pointer at ${atLabel?.key ?? 'a ruled sign'}'s label meets its cell's target (${atLabel?.hit ?? 'none'}), its tooltip saying the change (“${atLabel?.tip ?? ''}”)`)
    // each cell's target carries its name as its tooltip (IN-strata §7), the marks under it no title of their own; the
    // view keys the caution rule in a note (IN-strata §4a)
    const untipped = s.cells.filter((c) => c.tip !== c.name)
    ctx.check(s.cells.length > 0 && untipped.length === 0, `each of the ${s.cells.length} cells' targets is titled with its name${untipped.length ? ` (not: ${untipped.slice(0, 4).map((c) => `${c.key} “${c.tip}”`).join('; ')})` : ` (${moving[0] ?? 'none'}: “${s.cells.find((c) => c.key === moving[0])?.tip ?? ''}”)`}`)
    // read as written: the span's no-break space kept (a \s collapse would turn it into a space)
    const noteText = async () => (await page.locator(`${VIEW} .vg-sens`).textContent())?.trim() ?? ''
    const sensNote = await noteText()
    const noteAt = page.locator(`${VIEW} .vg-sens`)
    await noteAt.scrollIntoViewIfNeeded()
    const noteBox = await noteAt.evaluate((n) => ({ h: n.getBoundingClientRect().height, clipped: n.scrollWidth > n.clientWidth + 0.5, color: getComputedStyle(n).color }))
    ctx.check(noteBox.h > 0 && !noteBox.clipped, `the note is shown whole above the card (${noteBox.h.toFixed(1)} px tall, ${noteBox.color})`)
    // its lines balanced: no line of a word or two left alone (S9-VA review 3: `say when.` alone on the second line)
    // each line's drawn length, from its text's boxes (a box whose middle lies in a line's height is on that line: a
    // run in another face, the IAST set name, stands a little higher or lower on it)
    const noteLines = await noteAt.evaluate((n) => {
      const lines = []
      const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const r = document.createRange()
        r.selectNodeContents(t)
        for (const b of r.getClientRects()) {
          if (b.width <= 0) continue
          const mid = (b.top + b.bottom) / 2
          const l = lines.find((x) => mid >= x.top && mid <= x.bottom)
          if (l) l.right = Math.max(l.right, b.right)
          else lines.push({ top: b.top, bottom: b.bottom, right: b.right })
        }
      }
      const left = n.getBoundingClientRect().left
      return lines.sort((p, q) => p.top - q.top).map((l) => l.right - left)
    })
    const shortest = Math.min(...noteLines)
    const longest = Math.max(...noteLines)
    ctx.check(noteLines.length === 1 || shortest >= longest / 2, `the note's ${noteLines.length} line(s) balanced, the shortest ${shortest.toFixed(0)} px of the longest ${longest.toFixed(0)} (IN-strata §4a)`)
    await ctx.shot('strata-sens-note-1440', noteAt)
    // T-EQ with the Viṃśopaka bala table below, at every set: one set per tab, so the table follows the card's control.
    // At each set: the cells it draws over the caution rule, the note's text and the card's and table control's tops
    const cardTop = async () => page.evaluate(([c, t]) => [c, t].map((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top * 100) / 100).join(' '), [`${VIEW} ${CARD}`, TABLE_SET])
    const perSet = []
    for (const [short, id] of SCHEMES) {
      await pickScheme(ctx, short)
      const [onCard, onTable] = await setsNow(ctx)
      ctx.check(onCard === SET_NAMES[id] && onTable === SET_NAMES[id], `one set per tab: the card's control reads ${onCard}, the table's ${onTable}`)
      await eqCompanion(ctx, `T-EQ with the Viṃśopaka bala table under ${short} (scores and grades)`, `(${strataScores.toString()})(${JSON.stringify(SVG)})`, `(${tableScores.toString()})(${JSON.stringify(TABLE)})`)
      perSet.push({ id, sens: (await page.evaluate(readStrata, SVG)).sens, note: await noteText(), tops: await cardTop() })
    }
    // IN-strata §4a: one note per chart, whichever set is shown, so a set change never moves the card; it names the sets
    // whose strata draw a sign over the caution rule (every set when all four do), `such signs` for more than one cell
    const ruled = perSet.filter((x) => x.sens.length > 0)
    const cellsRuled = new Set(ruled.flatMap((x) => x.sens))
    const where = ruled.length === SCHEMES.length ? 'every set' : ruled.map((x, i) => `${i === 0 ? '' : i === ruled.length - 1 ? ' and ' : ', '}the ${SET_NAMES[x.id]}`).join('')
    const wantNote = `In the strata, a sign over a dotted rule in the caution colour changes ${within}${Math.round((eng.sens?.u ?? 0) / 60)}\u00a0min of the recorded time; this chart has ${cellsRuled.size > 1 ? 'such signs' : 'such a sign'} in ${where}. The cell’s tooltip and name say when.`
    ctx.check(
      ruled.length > 0 && sensNote === wantNote && perSet.every((x) => x.note === sensNote),
      `the view keys the caution rule in one note at every set (${perSet.map((x) => `${SET_NAMES[x.id]}: ${x.sens.length} ruled${x.note === sensNote ? '' : `, “${x.note}”`}`).join('; ')}): “${sensNote}”${sensNote === wantNote ? '' : ` (want “${wantNote}”)`}`,
    )
    ctx.check(new Set(perSet.map((x) => x.tops)).size === 1, `a set change never moves the card or the table's control (tops ${perSet.map((x) => x.tops).join(' | ')})`)
    // one option list in both controls: each set's full name, its count spoken after it (visually hidden)
    const snapCard = await page.locator(CARD_SET).ariaSnapshot()
    const snapTable = await page.locator(TABLE_SET).ariaSnapshot()
    ctx.check(
      SCHEMES.every(([, id]) => snapCard.includes(`radio "${SET_NAMES[id]}, ${SET_COUNT[id]} vargas"`)) && snapCard === snapTable,
      `both set controls read one option list, each set's full name with its count spoken (card: ${snapCard.replace(/\s*\n\s*/g, ' ')}; table the same: ${snapCard === snapTable})`,
    )
    // and the strata follow the table's control, at once (the verb is not the instrument's: no MORPH)
    await setRadio(page, TABLE_SET, 'Daśa').click()
    await settled(ctx, ID)
    const [cardSet, tableSet] = await setsNow(ctx)
    const snapped = await page.evaluate(readStrata, SVG)
    ctx.check(cardSet === 'Daśavarga' && tableSet === 'Daśavarga' && snapped.keys.join(' ') === eng.vimshopaka.dasavarga[scored[0]].contributions.map((c) => c.varga).join(' '), `the table's control sets the strata too: the card reads ${cardSet}, the table ${tableSet}, the header keys ${snapped.keys.join(' ')}`)
    await eqCompanion(ctx, 'T-EQ with the Viṃśopaka bala table after its own control', `(${strataScores.toString()})(${JSON.stringify(SVG)})`, `(${tableScores.toString()})(${JSON.stringify(TABLE)})`)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // T-EQ with the Matrix (the Ṣoḍaśavarga: the Matrix's columns and score)
    const t = await teqMatrix(ctx, REF)
    ctx.check(t.ok && t.rings > 0 && t.arrows > 0 && t.lords > 0, teqLine(REF, t))
    // the nodes' arrows under `markers.nodesDignity` (off by default): the Matrix draws Rāhu's and Ketu's, and the strata's
    // node rows draw each beside its sign or list it left out (IN-strata §3, An unscored row's arrows; S9 wave 3 review 1)
    await setSetting(ctx, 'Dignity markers for Rāhu', 'display.markers.nodesDignity', true)
    try {
      const tn = await teqMatrix(ctx, REF)
      ctx.check(tn.ok && tn.glyphArrows > 0 && tn.glyphLeft > 0, `node dignity markers on: ${teqLine(REF, tn)}`)
    } finally {
      await setSetting(ctx, 'Dignity markers for Rāhu', 'display.markers.nodesDignity', false)
    }
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setTheme(th)
      await shotCard(ctx, `strata-card-${w}-${th}`, w)
      // the body the app gives the card, the inspector docked and the canvas's scroll bar taken (IN-strata §1)
      const bodyW = await page.locator(`${VIEW} ${CARD} .inst-b`).evaluate((b) => Math.round(b.getBoundingClientRect().width * 100) / 100)
      ctx.check(bodyW === { 1440: 1057, 1280: 897 }[w], `at ${w} the card's body is ${bodyW} px wide (IN-strata §1: S = ${bodyW - 192})`)
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      await ctx.shot(`strata-view-${w}-${th}`)
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Varga Strata: T-LINK with the Viṃśopaka bala table; the cell keys, Enter and Space', async () => {
    await toStrata(ctx, REF)
    await showInspector(ctx)
    const key = (await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"] .graha-full`).first().textContent())?.trim() ?? ''
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    // nothing selected before the hovers (a hover must select nothing)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('Escape')
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="Ju:D1"]`,
      companion: `${TABLE} button.vg-gsel[data-graha="Ju"]`,
      linked: '[data-linked]',
      selected: '[data-selected]',
      inspector: INSPECTOR,
      key,
    })
    // the inspector's section (R9, IN-strata §10): the tab's set and the focus graha's contributions, following the set
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Escape')
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"]`).click()
    const section = () =>
      page.evaluate((ins) => {
        const s = document.querySelector(`${ins} .st-ins`)
        return s ? { set: s.getAttribute('data-scheme'), focus: s.querySelector('dl[aria-label]')?.getAttribute('aria-label') ?? null, vargas: s.querySelectorAll('dl[aria-label] dt').length } : null
      }, INSPECTOR)
    const sec1 = await section()
    await pickScheme(ctx, 'Daśa')
    const sec2 = await section()
    await pickScheme(ctx, 'Ṣoḍaśa')
    ctx.check(
      sec1?.set === 'shodasavarga' && sec1.focus === 'Jupiter: contributions in the Ṣoḍaśavarga' && sec1.vargas === 16 && sec2?.set === 'dasavarga' && sec2.focus === 'Jupiter: contributions in the Daśavarga' && sec2.vargas === 10,
      `the inspector's section shows the strata's set and Jupiter's contributions (${JSON.stringify(sec1)}; under Daśa ${JSON.stringify(sec2)})`,
    )
    // a hover washes the column across the strata; it goes with the pointer
    await page.locator(`${SVG} rect.inst-hit[data-hit="Sa:D9"]`).hover()
    const washed = await page.locator(`${SVG} rect.st-colh`).count()
    await page.mouse.move(2, 2)
    ctx.check(washed === 1 && (await page.locator(`${SVG} rect.st-colh`).count()) === 0, `a hover on a cell washes its column (${washed}), and the wash goes with the pointer`)
    // the cells: one Tab stop; ← → ↑ ↓ Home End move cell by cell and make the row's graha the focus object
    await page.keyboard.press('Escape')
    await page.locator(`${SVG} [data-hit="Su:D1"]`).focus()
    const walk = []
    for (const [press, want] of [
      ['ArrowRight', 'Su:D2'],
      ['ArrowDown', 'Mo:D2'],
      ['End', 'Mo:D60'],
      ['Home', 'Mo:D1'],
      ['ArrowUp', 'Su:D1'],
      ['ArrowUp', 'Su:D1'],
      ['ArrowLeft', 'Su:D1'],
      ['ArrowDown', 'Mo:D1'],
    ]) {
      await page.keyboard.press(press)
      const at = await focusedHit(ctx)
      const g = want.split(':')[0]
      const sel = await page.locator(`${TABLE} button.vg-gsel[data-graha="${g}"][data-selected]`).count()
      if (at !== want || sel !== 1) walk.push(`${press} to ${at} (${g} selected ${sel}) for ${want}`)
    }
    ctx.check(walk.length === 0, `← → ↑ ↓ Home End move cell by cell, clamped at the edges, and the row's graha is selected${walk.length ? ` (${walk.join('; ')})` : ''}`)
    // the focused cell's ring is its column (`.st-ring`, IN-strata §7; S9 wave 3 review 1): on the Moon's D20, whose 24 px
    // target reaches into its neighbours, the ring stands on the column its sign is centred in, 1 px in (`G.ringIn`),
    // over the target's height, its sign 2 px or more inside it there, and the target draws no ring of its own
    for (let k = 0; k < 9; k++) await page.keyboard.press('ArrowRight')
    const rg = await page.evaluate((svg) => {
      const a = document.activeElement
      const r = document.querySelector(`${svg} path.st-ring`)
      const lab = a && document.querySelector(`${svg} text.st-lab[data-graha="${a.dataset.graha}"][data-varga="${a.dataset.varga}"]`)
      if (!a || !r || !lab) return null
      const box = (e) => {
        const b = e.getBBox()
        return { x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }
      }
      const rs = getComputedStyle(r)
      return { key: a.dataset.hit, stroke: rs.stroke, width: rs.strokeWidth, own: getComputedStyle(a).stroke, rings: document.querySelectorAll(`${svg} .st-ring`).length, ring: box(r), target: box(a), lab: box(lab) }
    }, SVG)
    // the ring as drawn, for the eye (the Moon's D20 between the D16's and the D24's signs)
    await ctx.shot('strata-focus-ring', page.locator(`${VIEW} ${CARD}`))
    await page.keyboard.press('Home')
    const near = (x, y) => Math.abs(x - y) <= 0.01
    ctx.check(
      !!rg && rg.key === 'Mo:D20' && rg.rings === 1 && rg.stroke !== 'none' && rg.width === '2px' && rg.own === 'none' && rg.ring.x1 - rg.ring.x0 < rg.target.x1 - rg.target.x0 && near(rg.ring.y0, rg.target.y0) && near(rg.ring.y1, rg.target.y1) && near((rg.ring.x0 + rg.ring.x1) / 2, (rg.lab.x0 + rg.lab.x1) / 2) && rg.lab.x0 - rg.ring.x0 >= 2 - 0.01 && rg.ring.x1 - rg.lab.x1 >= 2 - 0.01,
      `the focused cell's ring is its column: ${JSON.stringify(rg)}`,
    )
    // S9 wave 3 review 2: the focus ring hides no same-sign ring. At 1280 the Sun's D4 (a ½-weight column) wears its ring
    // 0.19 px past the column's sides, where the focus ring's 2 px sides stood over it; they now stop 1 px short of the
    // ring's ink, and the top and foot keep 1.5 px clear of the bases' ink and 1.665 px of the ring (IN-strata §7)
    await ctx.setWindow(1280, 900)
    await settled(ctx, ID)
    await page.locator(`${SVG} [data-hit="Su:D4"]`).focus()
    const fr = await page.evaluate((svg) => {
      const p = document.querySelector(`${svg} path.st-ring`)
      const ol = document.querySelector(`${svg} .st-ol[data-graha="Su"][data-varga="D4"]`)
      if (!p || !ol) return null
      const pieces = (p.getAttribute('d') ?? '').split('M').filter(Boolean).map((q) => q.replace(/Z$/, '').split('L').map((xy) => xy.trim().split(/\s+/).map(Number)))
      const closed = /Z$/.test(p.getAttribute('d') ?? '')
      const o = ol.getBBox()
      // the ring's four 1 px strokes, and each focus segment's 2 px ink (past a joined end, a miter corner)
      const rings = [
        [o.x - 0.5, o.y - 0.5, o.x + 0.5, o.y + o.height + 0.5],
        [o.x + o.width - 0.5, o.y - 0.5, o.x + o.width + 0.5, o.y + o.height + 0.5],
        [o.x - 0.5, o.y - 0.5, o.x + o.width + 0.5, o.y + 0.5],
        [o.x - 0.5, o.y + o.height - 0.5, o.x + o.width + 0.5, o.y + o.height + 0.5],
      ]
      let nearest = Infinity
      for (const pc of pieces)
        pc.forEach((a, k) => {
          const b = pc[k + 1] ?? (closed ? pc[0] : null)
          if (!b) return
          const h = a[1] === b[1]
          const ink = h ? [Math.min(a[0], b[0]) - 1, a[1] - 1, Math.max(a[0], b[0]) + 1, a[1] + 1] : [a[0] - 1, Math.min(a[1], b[1]) - 1, a[0] + 1, Math.max(a[1], b[1]) + 1]
          // butt ends: at a piece's own first and last points the ink stops at the point
          const trim = (end, other) => {
            const i = h ? 0 : 1
            if (end[i] < other[i]) ink[i] = end[i]
            else ink[i + 2] = end[i]
          }
          if (!closed && k === 0) trim(a, b)
          if (!closed && k === pc.length - 2) trim(b, a)
          for (const r of rings) nearest = Math.min(nearest, Math.max(r[0] - ink[2], ink[0] - r[2], r[1] - ink[3], ink[1] - r[3]))
        })
      const rs = getComputedStyle(p)
      return { key: document.activeElement?.dataset.hit, pieces: pieces.length, closed, nearest: Math.round(nearest * 1000) / 1000, stroke: rs.stroke, width: rs.strokeWidth, ring: { x0: o.x, x1: o.x + o.width, y0: o.y, y1: o.y + o.height }, d: p.getAttribute('d') }
    }, SVG)
    await ctx.shot('strata-focus-ring-same-1280', page.locator(`${VIEW} ${CARD}`))
    ctx.check(
      !!fr && fr.key === 'Su:D4' && !fr.closed && fr.pieces === 2 && fr.nearest >= 1 - 0.01 && fr.stroke !== 'none' && fr.width === '2px',
      `the focus ring hides no same-sign ring: the Sun's D4 at 1280, its ring ${JSON.stringify(fr?.ring)}, the focus ring in ${fr?.pieces} pieces, its ink ${fr?.nearest} px from the ring's (d ${fr?.d})`,
    )
    // back at 1440 on the Moon's D1, where the walk above left the cursor
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    await page.locator(`${SVG} [data-hit="Mo:D1"]`).focus()
    ctx.check((await page.locator(`${SVG} [tabindex="0"]`).count()) === 1, 'one Tab stop in the drawing')
    // Enter opens the cell's varga enlarged, as the Grid's header does; Escape closes it
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    const dlg = page.getByRole('dialog').filter({ hasText: 'D2' }).first()
    await dlg.waitFor()
    const name = (await dlg.getAttribute('aria-label')) ?? (await dlg.locator('h2, .dialog-head').first().textContent())
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    ctx.check(/D2/.test(name ?? ''), `Enter opens the cell's varga enlarged (“${name?.trim()}”), Escape closes it`)
    // `v` and a varga's number open that varga enlarged from the strata, as from the Matrix (IN-strata §1)
    await page.evaluate(() => document.activeElement?.blur?.())
    for (const k of ['v', '9', 'Enter']) await page.keyboard.press(k)
    const d9 = page.getByRole('dialog').filter({ hasText: 'D9' }).first()
    const opened = await d9.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false,
    )
    const d9name = opened ? ((await d9.getAttribute('aria-label')) ?? (await d9.locator('h2, .dialog-head').first().textContent()) ?? '') : ''
    if (opened) {
      await page.keyboard.press('Escape')
      await d9.waitFor({ state: 'detached' })
    }
    ctx.check(opened && /D9/.test(d9name), `v 9 Enter opens D9 enlarged from the strata (“${d9name.trim()}”)`)
    // Space selects the cell's graha after Escape cleared it
    await page.locator(`${SVG} [data-hit="Ve:D9"]`).focus()
    await page.keyboard.press('Escape')
    const cleared = await page.locator(`${TABLE} button.vg-gsel[data-selected]`).count()
    await page.keyboard.press(' ')
    const spaced = await page.locator(`${TABLE} button.vg-gsel[data-graha="Ve"][data-selected]`).count()
    ctx.check(cleared === 0 && spaced === 1, `Space selects the cell's graha (cleared ${cleared}, then Venus selected ${spaced})`)
    await page.keyboard.press('Tab')
    ctx.check((await focusedHit(ctx)) === null, 'one Tab leaves the drawing')
    // Tab moves focus only: in and out of the drawing the focus object stays; the Tab stop is on its row (T1-04: graha
    // row = focus object), and the focused cell carries its row's name as its description (score, grade and band)
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Sa"]`).click()
    await page.locator(`${VIEW} ${CARD} .inst-col`).focus()
    await page.keyboard.press('Tab')
    const tabIn = await focusedHit(ctx)
    const described = await rowDescription(ctx)
    await page.keyboard.press('Tab')
    const stillSel = await page.locator(`${TABLE} button.vg-gsel[data-selected]`).evaluateAll((bs) => bs.map((b) => b.getAttribute('data-graha')).join(' '))
    ctx.check(
      /^Sa:/.test(tabIn ?? '') && stillSel === 'Sa' && described.desc !== null && described.desc === described.line && /^Saturn: \d+\.\d\d, .+, band \d of 4 \(/.test(described.desc),
      `Tab in lands on the focus graha's row (${tabIn}) and Tab through selects nothing (selected: ${stillSel}); the cell's description is its row's name, as the spoken list says it (“${described.desc}”)`,
    )
    // the keys act from the cell focus reached, whichever graha is selected (a screen reader's cursor, or a script): with
    // Saturn selected, the Moon's D3 focused takes the Tab stop, Space selects the Moon and → goes to the Moon's D4 (S9
    // green-up review 2: they acted from Saturn's row, and → moved focus to Saturn's D4)
    const fromMoon = async (press) => {
      await page.locator(`${TABLE} button.vg-gsel[data-graha="Sa"]`).click()
      await page.locator(`${SVG} [data-hit="Mo:D3"]`).focus()
      const stop = await page
        .waitForFunction((sel) => document.querySelector(`${sel} [tabindex="0"]`)?.getAttribute('data-hit') === 'Mo:D3', SVG, { timeout: 2000 })
        .then(
          () => 'Mo:D3',
          () => page.locator(`${SVG} [tabindex="0"]`).first().getAttribute('data-hit'),
        )
      await page.keyboard.press(press)
      const sel = await page.locator(`${TABLE} button.vg-gsel[data-selected]`).evaluateAll((bs) => bs.map((b) => b.getAttribute('data-graha')).join(' '))
      return { stop, sel, at: await focusedHit(ctx) }
    }
    const spaceMo = await fromMoon(' ')
    const rightMo = await fromMoon('ArrowRight')
    ctx.check(
      spaceMo.stop === 'Mo:D3' && spaceMo.sel === 'Mo' && spaceMo.at === 'Mo:D3' && rightMo.at === 'Mo:D4' && rightMo.sel === 'Mo',
      `with Saturn selected, a focus on Mo:D3 takes the Tab stop (${spaceMo.stop}); Space selects the Moon (${spaceMo.sel}, focus ${spaceMo.at}) and → goes to ${rightMo.at} (selected: ${rightMo.sel})`,
    )
  })

  await ctx.step('Varga Strata: the layout, the set and the cell cursor are the tab’s (R-Q)', async () => {
    await toStrata(ctx, REF)
    await pickScheme(ctx, 'Daśa')
    // the cursor set by a click on a cell (it selects the cell's graha too), then read back after each switch: the
    // layout segment first (no re-pick of Strata), then the set and the Tab stop. While no cell holds focus a scored
    // focus graha's row takes the Tab stop (Strata.tsx `cellOf`), so Rāhu, unscored, is selected in the Overview
    // before the return: the row read back is then the stored cell's (S9 wave 4 review 1: the click left Jupiter
    // selected, and `Ju:D9` proved the column alone)
    await page.locator(`${SVG} [data-hit="Ju:D9"]`).click()
    await ctx.openTab('Overview')
    const rahu = page.locator('.tab-panel:visible .view-overview.ov-canvas button.row-btn[data-graha="Ra"]')
    await rahu.click()
    const rahuOn = await rahu.getAttribute('aria-pressed')
    await ctx.openTab('Vargas')
    await page.locator(VIEW).waitFor()
    const layout1 = await layoutNow(ctx)
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    const afterView = await page.evaluate(readStrata, SVG)
    const scheme1 = await setOn(page, CARD_SET)
    // the table selects no scored graha (Rāhu has no row in it)
    const scoredOn = async () => page.locator(`${TABLE} button.vg-gsel[data-selected]`).count()
    const scored1 = await scoredOn()
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await ctx.openTab('Vargas')
    const otherLayout = await layoutNow(ctx)
    await toStrata(ctx, null)
    const other = await page.evaluate(readStrata, SVG)
    const scheme2 = await setOn(page, CARD_SET)
    await chartTab(ctx, REF).click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    await ctx.openTab('Vargas')
    await page.locator(VIEW).waitFor()
    const layout3 = await layoutNow(ctx)
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    const back = await page.evaluate(readStrata, SVG)
    const scheme3 = await setOn(page, CARD_SET)
    const scored3 = await scoredOn()
    ctx.check(
      rahuOn === 'true' &&
        scored1 === 0 &&
        scored3 === 0 &&
        layout1 === 'Strata' &&
        scheme1 === 'Daśavarga' &&
        afterView.tabStop === 'Ju:D9' &&
        otherLayout === 'Grid' &&
        scheme2 === 'Ṣoḍaśavarga' &&
        other.tabStop === 'Su:D1' &&
        layout3 === 'Strata' &&
        scheme3 === 'Daśavarga' &&
        back.tabStop === 'Ju:D9',
      `the layout, set and cursor are the tab's, with Rāhu (unscored) the focus object (pressed: ${rahuOn}; scored grahas selected in the table: ${scored1}, then ${scored3}): ${layout1}, ${scheme1} at ${afterView.tabStop} after a view switch; a new tab opens on the Grid (${otherLayout}), its strata at ${scheme2}, ${other.tabStop}; back on this tab ${layout3}, ${scheme3} at ${back.tabStop}`,
    )
    await pickScheme(ctx, 'Ṣoḍaśa')
  })

  await ctx.step('Varga Strata: an unknown birth time (R-K): the day’s range (VA2) between level lines, dotted bands, the rest as known', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toStrata(ctx, null)
    const note = await noteNow(ctx)
    ctx.check(
      note.startsWith('Birth time unknown. A Viṃśopaka score the birth time decides is shown as its range over the day, and a grade it decides as the bands the range spans.') && note.endsWith(STRATA_MARKS),
      `the view's note, its badge a sentence of its own (a visually hidden “. ”), names the strata's marks and how every surface shows a score the day decides (“${note}”)`,
    )
    const aug = await unknownDrawing(ctx, UNKNOWN)
    ctx.check(aug.ok && aug.ranged > 0 && aug.plain > 0 && aug.multi > 0, unknownLine(UNKNOWN, aug))
    ctx.check(...ringNoteLine(UNKNOWN, aug))
    await settled(ctx, ID)
    await axRecord(ctx, 'under the unknown time, the Ṣoḍaśavarga')
    await pickScheme(ctx, 'Ṣoḍaśa')
    await settled(ctx, ID)
    // the frame under the unknown time (IN-strata §4, §5): the area drawn is the day's lowest points, not the score; the
    // caution band a wash under a dotted outline in the caution colour, its top left out only where a line would touch
    // it; the level lines joined where they stand under 3 px apart
    const frame = await page.evaluate(
      ([view, card, svg]) => {
        const el = document.querySelector(svg)
        const what = document.querySelector(`${view} ${card} .inst-rule .inst-rl-what`)
        const cs = (m) => (m ? getComputedStyle(m) : null)
        const wash = cs(el?.querySelector('rect.st-cau'))
        const out = cs(el?.querySelector('path.st-cauo'))
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        probe.style.stroke = 'var(--caution)'
        el?.appendChild(probe)
        const caution = getComputedStyle(probe).stroke
        probe.remove()
        return {
          caption: document.querySelector(`${view} ${card} .inst-h .inst-note`)?.textContent ?? '',
          rule: `${what?.textContent ?? ''} ${what?.getAttribute('title') ?? ''}`,
          wash: wash ? { stroke: wash.stroke, fill: wash.fill } : null,
          outline: out ? { stroke: out.stroke, dash: out.strokeDasharray, fill: out.fill, width: out.strokeWidth } : null,
          caution,
          bands: el?.querySelectorAll('rect.st-cau').length ?? 0,
          outlines: el?.querySelectorAll('path.st-cauo').length ?? 0,
          topless: el?.querySelectorAll('path.st-cauo[data-top="none"]').length ?? 0,
          joins: el?.querySelectorAll('line.st-lvj').length ?? 0,
          hits: [...(el?.querySelectorAll('rect.inst-hit[data-hit]') ?? [])].map((h) => ({ key: h.dataset.hit, name: h.getAttribute('aria-label') ?? '', tip: h.querySelector('title')?.textContent ?? null })),
        }
      },
      [VIEW, CARD, SVG],
    )
    ctx.check(
      frame.caption === 'width = weight · height = lowest viśva · area = lowest points' && frame.rule.includes('area = the day’s lowest points') && !frame.rule.includes('area = score'),
      `under the unknown time the caption reads “${frame.caption}” and the rule “${frame.rule.trim()}”`,
    )
    ctx.check(
      frame.bands > 0 && frame.outlines === frame.bands && frame.wash?.stroke === 'none' && frame.outline?.fill === 'none' && frame.outline?.dash === '1px, 1.5px' && frame.outline?.stroke === frame.caution,
      `${frame.bands} caution bands: each a wash (stroke ${frame.wash?.stroke}) under a dotted outline (${frame.outline?.dash}, ${frame.outline?.width}, ${frame.outline?.stroke} for --caution ${frame.caution}); ${frame.topless} tops left out where a line would touch them, ${frame.joins} pairs of level lines joined`,
    )
    // an open column's target is titled with its name, which gives the day's viśva range (IN-strata §4, §7)
    const openTips = frame.hits.filter((h) => h.tip !== null && / over the birth day, weight /.test(h.tip))
    const untipped = frame.hits.filter((h) => h.tip !== h.name)
    ctx.check(frame.hits.length > 0 && untipped.length === 0 && openTips.length > 0, `each of the ${frame.hits.length} cells' targets is titled with its name, ${openTips.length} with the day's viśva range (${openTips[0]?.key}: “${openTips[0]?.tip}”)${untipped.length ? `; not: ${untipped.slice(0, 4).map((h) => h.key).join(', ')}` : ''}`)
    // S9 lane review 1's dates: a viśva the day changes under a sign it holds (4 May 1987, Jupiter's D45; 7 January 1987,
    // Mars's D2), each a dotted band from viśva 10 to 18, named so
    await newChart(ctx, { name: MAY, date: '4 may 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    const may = await unknownDrawing(ctx, MAY, { set: 'shodasavarga', graha: 'Ju', varga: 'D45' })
    ctx.check(may.ok && may.named.open && may.named.day.join(' ') === '10 18' && may.named.range.lo === 10 && may.named.range.hi === 18 && !may.named.signOpen, unknownLine(MAY, may))
    ctx.check(...ringNoteLine(MAY, may))
    await ctx.shot('strata-outline-note-1440', page.locator(`${VIEW} .vg-ut`))
    await newChart(ctx, { name: JAN, date: '7 jan 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    const jan = await unknownDrawing(ctx, JAN, { set: 'shadvarga', graha: 'Ma', varga: 'D2' })
    ctx.check(jan.ok && jan.named.open && jan.named.day.join(' ') === '10 18' && jan.named.range.lo === 10 && jan.named.range.hi === 18 && !jan.named.signOpen, unknownLine(JAN, jan))
    ctx.check(...ringNoteLine(JAN, jan))
    // S9 wave 4 review 2 (IN-strata §4, W9, W17): the note keys the outline exactly where a set draws one at the body's
    // width and label script, in the Matrix's sentence (8 September 1987). At 1280 in Latin labels the outlines are
    // drawn, and the strata's note is the Matrix's with the strata's sentence after it; under Devanagari labels at 1280
    // a sign too wide for its column is left out with its outline, and named in words in the Matrix cell's form
    await newChart(ctx, { name: SEPT8, date: '8 sep 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    const modeSept = await modeNow(ctx)
    await ctx.setWindow(1280, 800)
    try {
      await toStrata(ctx, SEPT8)
      const en = await outlinesAndNotes(ctx)
      ctx.check(...ringNoteLine(`${SEPT8} at 1280`, en))
      await pickLayout(ctx, 'Matrix')
      await page.locator(`${VIEW} table.vmatrix`).waitFor()
      const matrixNote = await noteNow(ctx)
      const mx = await page.evaluate(readMatrix, VIEW)
      await toStrata(ctx, null)
      ctx.check(
        en.dotted > 0 && matrixNote.endsWith(OUTLINE_NOTE) && en.notes[0] === `${matrixNote} ${STRATA_MARKS}`,
        `on ${SEPT8} at 1280 the strata's note is the Matrix's (“${matrixNote.slice(-90)}”) with the strata's sentence after it (“${(en.notes[0] ?? '').slice(-200)}”)`,
      )
      await ctx.shot('strata-outline-note-1280', page.locator(`${VIEW} .vg-ut`))
      await ctx.setTheme('parchment-dark')
      await ctx.shot('strata-outline-note-1280-dark', page.locator(`${VIEW} .vg-ut`))
      await ctx.setTheme('parchment-light')
      await ctx.openTab('Overview')
      await ctx.setMode('hi')
      await toStrata(ctx, SEPT8)
      const hi = await outlinesAndNotes(ctx)
      ctx.check(...ringNoteLine(`${SEPT8} at 1280 under Devanagari labels`, hi))
      // every dotted outline the Matrix draws in a graha's row (its Lagna row has no stratum): drawn in some set, or left
      // out with its sign and named in words
      const word = Object.fromEntries(Object.entries(WORD).map(([g, w]) => [w, g]))
      const open = Object.entries(mx.cells).filter(([k, m]) => m.ring === 'dotted' && k.split(':')[0] in word)
      const named = open.filter(([k, m]) => {
        const [w, v] = k.split(':')
        const ring = m.same ? 'same sign as D1, varies with birth time' : `whether it is ${v === 'D9' ? 'vargottama' : 'the D1 sign'} varies with birth time`
        return !hi.drawn.has(`${word[w]}:${v}`) && hi.left.some((x) => x.startsWith(`${w} ${v} `) && x.endsWith(`${ring})`))
      })
      const lost = open.filter(([k]) => !hi.drawn.has(`${word[k.split(':')[0]]}:${k.split(':')[1]}`) && !named.some(([n]) => n === k))
      ctx.check(
        open.length > 0 && named.length > 0 && lost.length === 0,
        `under Devanagari labels at 1280 each of the Matrix's ${open.length} dotted outlines of a graha is drawn in some set (${hi.dotted} drawn) or left out with its sign and named in words (${named.length}: ${named.map(([k]) => hi.left.find((x) => x.startsWith(k.replace(':', ' ') + ' '))).join('; ')})${lost.length ? `; neither: ${lost.map(([k]) => k).join(', ')}` : ''}`,
      )
      await ctx.shot('strata-outline-note-1280-hi', page.locator(`${VIEW} .vg-ut`))
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(modeSept)
      await ctx.setWindow(1440, 900)
    }
    // S9 wave 3 review 2: no arrow at the working moment while the day decides one (6 March 1987, the Moon's D1): the
    // strata said nothing where the Matrix said `whether it is exalted varies with birth time`; now both say it, alike,
    // and (SCOPE C98, the engine's `dignity.Mo.exalted`) both draw the open exaltation arrow over its dotted rule
    await newChart(ctx, { name: MARCH, date: '6 mar 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    const march = await teqMatrix(ctx, MARCH)
    const moonD1 = await page.locator(`${SVG} [data-hit="Mo:D1"]`).getAttribute('aria-label')
    const marchKeys = (await engine(ctx, MARCH)).indeterminate.filter((k) => /^dignity\.\w+\.exalted$/.test(k))
    ctx.check(
      march.ok && march.exaltOpen === 1 && march.exaltDrawn === 1 && marchKeys.join() === 'dignity.Mo.exalted' && EXALT_OPEN.test(moonD1 ?? ''),
      `${teqLine(MARCH, march)}; the engine's exaltation keys ${marchKeys.join(', ') || 'none'}; the Moon's D1: “${moonD1}”`,
    )
    // shot at both widths in both themes, as the C118 step shoots its note (detail-QA round 1: at 1440 light only)
    try {
      for (const th of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(th)
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          const at = th === 'parchment-light' ? `${w}` : `${w}-dark`
          await toStrata(ctx, null)
          await ctx.shot(`strata-exalt-open-march-${at}`, page.locator(SVG))
          await pickLayout(ctx, 'Matrix')
          await page.locator(`${VIEW} table.vmatrix`).waitFor()
          await ctx.shot(`strata-exalt-open-march-matrix-${at}`, page.locator(`${VIEW} table.vmatrix tbody tr`).nth(2))
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
    await toStrata(ctx, null)
    // S9 wave 3 review 2: an unscored row's arrow over a sign the day decides greys over that sign's dotted rule and
    // takes no rule of its own, as the Matrix's cell does, so each node cell's rules stand at one depth (23 January
    // 2001, Rāhu's and Ketu's D16, under `markers.nodesDignity`), under Latin and Devanagari labels
    await newChart(ctx, { name: NODES_OPEN, date: '23 jan 2001', place: 'Chennai', tz: 'Asia/Kolkata' })
    const modeWas = await modeNow(ctx)
    await setSetting(ctx, 'Dignity markers for Rāhu', 'display.markers.nodesDignity', true)
    try {
      for (const [mode, tag] of [
        ['English', 'en'],
        ['hi', 'hi'],
      ]) {
        await ctx.openTab('Overview')
        await ctx.setMode(mode)
        await toStrata(ctx, NODES_OPEN)
        await pickScheme(ctx, 'Ṣoḍaśa')
        await settled(ctx, ID)
        const n = await page.evaluate(nodeRules, SVG)
        ctx.check(
          n.cells > 0 && n.stepped.length === 0 && n.overOpen.length > 0 && n.overOpen.every((c) => c.grey && c.rules === 1),
          `${NODES_OPEN} under ${mode} labels, node dignity markers on: each of the ${n.cells} node cells' dotted rules at one depth${n.stepped.length ? ` (not: ${n.stepped.join('; ')})` : ''}; the arrows over a sign the day decides grey over its one rule: ${n.overOpen.map((c) => `${c.key} ${c.dir} ${c.grey ? 'grey' : 'plain'}, ${c.rules} rule at ${c.ys.join(', ')}`).join('; ')}`,
        )
        if (tag === 'en') {
          const tq = await teqMatrix(ctx, NODES_OPEN)
          ctx.check(tq.ok && tq.glyphArrows > 0, `node dignity markers on: ${teqLine(NODES_OPEN, tq)}`)
        }
        await shotCard(ctx, `strata-nodes-open-${tag}`, 1440)
      }
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(modeWas)
      await setSetting(ctx, 'Dignity markers for Rāhu', 'display.markers.nodesDignity', false)
      await ctx.setWindow(1440, 900)
    }
    const u = aug.eng
    const vr = new Set(u.indeterminate)
    // T-EQ with the Matrix under the unknown time (the marks only where the sign holds; the scores the engine does not
    // leave open) and at the polar place
    for (const name of [UNKNOWN, POLAR]) {
      const t = await teqMatrix(ctx, name)
      ctx.check(t.ok && t.lords > 0, teqLine(name, t))
    }
    await toStrata(ctx, UNKNOWN)
    // the R-K scan with nothing selected (the inspector's Birth block) and with the Moon the focus object
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Escape')
    await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} .vg-vim`, INSPECTOR])
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Mo"]`).click()
    await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} .vg-vim`, INSPECTOR])
    // the contributions table beside the strata (R-K, W16): each varga whose viśva the day decides reads its range over
    // the day (VA2) and its points undetermined, each sign the day decides carries the varies mark, its lord where the
    // lord itself varies (`lordOpen`: in the D2 and the D30 the engine's part key, elsewhere its sign-lord key, which a
    // lord two of the day's signs share leaves unlisted; IN-strata §4), the rest as known
    const sh = u.vimshopaka.shodasavarga
    const dayVishwa = (p, j) => u.dayRange.shodasavarga[p].contributions[j].vishwa
    const opened = Object.keys(sh).filter((p) => sh[p].contributions.some((_, j) => dayVishwa(p, j).lo < dayVishwa(p, j).hi))
    const tbad = []
    let undet = 0
    let marked = 0
    const dots = []
    for (const p of opened) {
      await page.locator(`${TABLE} button.vg-contrib[aria-label="Contributions for ${WORD[p]}"]`).click()
      const rows = await page.locator(`${TABLE} table.vg-ctable tbody tr`).evaluateAll(contribRead)
      // the weights' decimal points stand in one column: the right edge of each weight's whole part (a whole weight's
      // invisible `.0` pad follows it), measured on the text
      const w = await page.locator(`${TABLE} table.vg-ctable tbody td.vg-w`).evaluateAll((tds) =>
        tds.map((td) => {
          const t = [...td.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim())
          if (!t) return null
          const v = t.nodeValue
          const dot = v.indexOf('.')
          const r = document.createRange()
          r.setStart(t, v.search(/\S/))
          r.setEnd(t, dot < 0 ? v.trimEnd().length : dot)
          return { text: v.trim(), x: r.getBoundingClientRect().right }
        }),
      )
      dots.push({ graha: p, w })
      for (const [j, c] of sh[p].contributions.entries()) {
        const r = rows.find((x) => x.varga === c.varga)
        const dv = dayVishwa(p, j)
        const open = dv.lo < dv.hi
        const so = signOpen(vr, c.varga, p)
        const lo = lordOpen(vr, c.varga, p, u.d2Method)
        if (!r) tbad.push(`${p} ${c.varga}: no row`)
        else {
          if (open && (r.vishwa !== `${dv.lo}–${dv.hi}` || r.points !== 'undetermined')) tbad.push(`${p} ${c.varga}: viśva “${r.vishwa}”, points “${r.points}” for ${dv.lo}–${dv.hi}, undetermined`)
          if (!open && r.vishwa !== String(c.vishwa)) tbad.push(`${p} ${c.varga}: viśva “${r.vishwa}” for ${c.vishwa}`)
          if (r.sign !== so || r.lord !== lo) tbad.push(`${p} ${c.varga}: sign marked ${r.sign}, lord ${r.lord}, where the day decides the sign ${so} and the lord ${lo}`)
          if (open) undet++
          if (so) marked++
        }
      }
      await page.locator(`${TABLE} button.vg-contrib[aria-label="Contributions for ${WORD[p]}"]`).click()
    }
    // within each table (each sizes its own columns to its signs and lords)
    const spreads = dots.map((d) => {
      const xs = d.w.map((x) => x?.x ?? NaN)
      return Math.max(...xs) - Math.min(...xs)
    })
    const spread = Math.max(...spreads)
    const n = dots.reduce((a, d) => a + d.w.length, 0)
    const kinds = new Set(dots.flatMap((d) => d.w.map((x) => (x?.text.includes('.') ? 'half' : 'whole'))))
    ctx.check(n > 0 && spread <= 0.5 && kinds.size === 2, `the contributions tables' weights (${dots.length} tables, ${n} weights, whole and half) stand on one decimal point in each table: their whole parts end within ${spread.toFixed(2)} px (≤ 0.5)`)
    ctx.check(tbad.length === 0 && undet > 0 && marked > 0, `the contributions table under an unknown time (${opened.length} grahas): ${undet} vargas' viśva the day's range (VA2) and points undetermined, ${marked} signs and lords marked as varying, the rest the engine's${tbad.length ? ` (${tbad.slice(0, 6).join('; ')})` : ''}`)
    // a cell of a row whose score the day decides describes it so; Copy as text is the spoken list under the unknown time
    const openRow = Object.keys(sh).find((p) => vr.has(`vargas.vimshopaka.shodasavarga.${p}`))
    await page.locator(`${SVG} [data-hit="${openRow}:D1"]`).focus()
    const od = await rowDescription(ctx)
    const odr = u.dayRange.shodasavarga[openRow].score
    ctx.check(od.desc !== null && od.desc === od.line && od.desc.startsWith(`${WORD[openRow]}: ${trunc2(odr.lo)} to ${trunc2(odr.hi)} over the birth day (the birth time is unknown), `), `a cell of ${WORD[openRow]}'s row, whose score the day decides, is described “${od.desc}” (the spoken list's line; VA2's ${odr.lo} to ${odr.hi})`)
    await copyEqualsSpoken(ctx, ID)
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setTheme(th)
      await shotCard(ctx, `strata-unknown-${w}-${th}`, w)
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    // the Lord column marks a lord apart from its sign (W8): over 7 January 1987 the Sun's D4 and D24 move between two
    // signs of one lord, so each sign carries the varies mark and its lord is plain
    const ju = await engine(ctx, JAN)
    const jvr = new Set(ju.indeterminate)
    await toStrata(ctx, JAN)
    await pickScheme(ctx, 'Ṣoḍaśa')
    const sunContrib = page.locator(`${TABLE} button.vg-contrib[aria-label="Contributions for Sun"]`)
    await sunContrib.click()
    const jrows = await page.locator(`${TABLE} table.vg-ctable tbody tr`).evaluateAll(contribRead)
    await sunContrib.click()
    const jbad = []
    const shared = []
    for (const c of ju.vimshopaka.shodasavarga.Su.contributions) {
      const r = jrows.find((x) => x.varga === c.varga)
      const so = signOpen(jvr, c.varga, 'Su')
      const lo = lordOpen(jvr, c.varga, 'Su', ju.d2Method)
      if (!r || r.sign !== so || r.lord !== lo) jbad.push(`${c.varga}: sign marked ${r?.sign}, lord ${r?.lord}, where the day decides the sign ${so} and the lord ${lo}`)
      else if (so && !lo) shared.push(c.varga)
    }
    ctx.check(jbad.length === 0 && shared.includes('D4') && shared.includes('D24'), `${JAN}, the Sun's contributions: the signs the day decides marked, a lord only where it changes; the sign marked and its lord plain in ${shared.join(', ')}${jbad.length ? ` (${jbad.join('; ')})` : ''}`)
  })

  await ctx.step('Varga Strata: S09-A1, the Matrix layout loaded and waived from the instrument audits', async () => {
    await toStrata(ctx, REF)
    await pickLayout(ctx, 'Matrix')
    await page.locator(`${VIEW} table.vmatrix`).waitFor()
    await matrixWaiver(ctx, ID, 'S09-A1: the Matrix layout draws no instrument card; steps/vargas.mjs holds its own checks')
    await toStrata(ctx, null)
  })

  await ctx.step('Varga Strata: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toStrata(ctx, REF)
    await auditInstrument(ctx, ID, walkAudit(ctx))
    await toStrata(ctx, null)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await copyEqualsSpoken(ctx, ID)
    await axRecord(ctx, 'on the reference chart, the Ṣoḍaśavarga')
    await idle(ctx, ID)
    // the MORPH pair, ending at rest on the Ṣoḍaśavarga (the node figure is the drawing's at rest)
    const morph = async (p) => {
      await setRadio(p, CARD_SET, 'Ṣaḍ').click()
      await p.waitForTimeout(700)
      await setRadio(p, CARD_SET, 'Ṣoḍaśa').click()
      await p.waitForFunction((sel) => document.querySelector(`${sel} label.on span[lang]`)?.textContent === 'Ṣoḍaśavarga', CARD_SET)
      await p.waitForTimeout(700)
      await settled(ctx, ID)
    }
    // the scrub: ↓ and ↑ in turn from the top row, so every press moves the focus row (its wash and edge, the row key, the
    // selection) and draws; the kit times it, with the load and the process count beside
    const focusTop = async (p) => {
      // a click: the Sun the focus graha, so the cursor's row (the focus graha's) is the top one
      await p.locator(`${SVG} [data-hit="Su:D1"]`).click()
      await p.locator(`${SVG} [data-hit="Su:D1"]`).focus()
      await settled(ctx, ID)
    }
    await perf(ctx, ID, { cold: () => freshMount(ctx), focus: focusTop, scrubKeys: ['ArrowDown', 'ArrowUp'], morph })
    // the scrub T-PERF timed draws a frame at every press (INSTRUMENTS §1.11: 120 steps), at both of its widths
    for (const w of PERF_WIDTHS) {
      await ctx.setWindow(w, 900)
      await focusTop(page)
      const count0 = (await registry(ctx, ID)).frameCount
      for (let i = 0; i < 120; i++) await page.keyboard.press(i % 2 ? 'ArrowUp' : 'ArrowDown')
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const { n } = framesSince(await registry(ctx, ID), count0)
      ctx.check(n >= 120, `strata: 120 scrub presses at ${w} (↓ and ↑ in turn from the top row) drew ${n} frames, one at each press (≥ 120)`)
    }
    // R-R's cold view switch (SCOPE C59; PORT §6.1: Vargas with Strata as the tab's segment): the reference chart's tab
    // opened afresh on the Overview (the Vargas view an <Activity> kept is gone with the old tab), the strata preset as
    // the new tab's layout, then the view's key, which mounts the view and the strata for the first time. The strata
    // read no engine series (VA1 and VA2 are fields of the chart), so no view request precedes the paint (`asks: false`)
    // and none is a named exception.
    await viewSwitch(ctx, ID, {
      cold: () => freshTab(ctx, REF),
      prepare: { segment: 'strata' },
      asks: false,
      // the requests the kit sends to host B at each press (IK §16), the reference chart's trial charts
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.keyboard.press('2'),
      exceptions: {},
    })
    await toStrata(ctx, null)
  })

  await ctx.step('Varga Strata: Increase Contrast (I6): the band lines and leaders on the control line, the edge 2 px', async () => {
    await toStrata(ctx, REF)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // the drawing's strokes as computed, and the tokens resolved beside it (a probe outside the drawing)
    const strokes = () =>
      page.evaluate((svg) => {
        const el = document.querySelector(svg)
        const of = (sel) => {
          const m = el?.querySelector(sel)
          if (!m) return null
          const cs = getComputedStyle(m)
          return { stroke: cs.stroke, width: cs.strokeWidth }
        }
        const host = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        document.body.appendChild(host)
        const probe = (v) => {
          const l = document.createElementNS('http://www.w3.org/2000/svg', 'line')
          l.style.stroke = `var(${v})`
          host.appendChild(l)
          return getComputedStyle(l).stroke
        }
        const out = { top: of('line.st-top'), base: of('line.st-base'), edge: of('path.st-e'), control: probe('--line-control'), line: probe('--chart-line'), frame: probe('--chart-frame') }
        host.remove()
        return out
      }, SVG)
    const plain = await strokes()
    ctx.check(
      plain.top?.stroke === plain.line && plain.base?.stroke === plain.line && plain.edge?.stroke === plain.frame && plain.edge?.width === '1.5px',
      `at the standard contrast the band lines take --chart-line (${plain.top?.stroke}) and the edge --chart-frame at 1.5 px (${plain.edge?.stroke}, ${plain.edge?.width})`,
    )
    const contrast = async (what, set, reset, shots) => {
      await set()
      await settled(ctx, ID)
      const s = await strokes()
      ctx.check(
        s.top?.stroke === s.control && s.base?.stroke === s.control && s.edge?.width === '2px' && s.edge?.stroke === s.frame && s.top?.stroke !== s.edge?.stroke,
        `${what}: the band top and base on --line-control (${s.top?.stroke}, ${s.base?.stroke}), the edge 2 px on --chart-frame (${s.edge?.stroke}, ${s.edge?.width}), told apart`,
      )
      for (const [name, w] of shots) await shotCard(ctx, name, w)
      await reset()
      await settled(ctx, ID)
    }
    await contrast('the High contrast light theme', () => ctx.setTheme('hc-light'), () => ctx.setTheme('parchment-light'), [['strata-contrast-1440-hc-light', 1440]])
    await contrast('the High contrast dark theme', () => ctx.setTheme('hc-dark'), () => ctx.setTheme('parchment-light'), [['strata-contrast-1280-hc-dark', 1280]])
    await contrast(
      'Increase Contrast in the OS (prefers-contrast: more) under the light theme',
      () => page.emulateMedia({ contrast: 'more' }),
      () => page.emulateMedia({ contrast: 'no-preference' }),
      [['strata-contrast-1440-os-light', 1440]],
    )
    const back = await strokes()
    ctx.check(back.top?.stroke === back.line && back.edge?.width === '1.5px', `back at the standard contrast (${back.top?.stroke}, ${back.edge?.width})`)
    // the VA marks against the paper, at 3:1 or over, in each theme: the open column's dotted outline and the level lines
    // on the unknown chart, the VA1 caution rule and the level lines on the reference chart (Ṣoḍaśavarga). Each stroke
    // as computed is resolved to sRGB on a canvas, laid over the card's paper as the browser composites it, and compared
    // by WCAG relative luminance
    const inks = (sels) =>
      page.evaluate(
        ([svg, sels]) => {
          const el = document.querySelector(svg)
          const cv = document.createElement('canvas')
          cv.width = cv.height = 1
          const cx = cv.getContext('2d', { willReadFrequently: true })
          const rgba = (c) => {
            cx.clearRect(0, 0, 1, 1)
            cx.fillStyle = c
            cx.fillRect(0, 0, 1, 1)
            const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data
            return [r, g, b, a / 255]
          }
          let n = el
          while (n && getComputedStyle(n).backgroundColor.match(/rgba\(.*,\s*0\)$|transparent/)) n = n.parentElement
          const paper = rgba(getComputedStyle(n ?? document.body).backgroundColor)
          const lum = ([r, g, b]) => {
            const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
            return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
          }
          const out = {}
          for (const sel of sels) {
            const m = el.querySelector(sel)
            if (!m) {
              out[sel] = null
              continue
            }
            const stroke = getComputedStyle(m).stroke
            const [r, g, b, a] = rgba(stroke)
            const over = [r, g, b].map((c, i) => c * a + paper[i] * (1 - a))
            const [hi, lo] = [lum(over), lum(paper)].sort((x, y) => y - x)
            out[sel] = { stroke, ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100 }
          }
          return { paper: `rgb(${paper.slice(0, 3).join(', ')})`, out }
        },
        [SVG, sels],
      )
    for (const [name, set, sels, shot] of [
      [UNKNOWN, 'Ṣoḍaśa', ['path.st-cauo', 'path.st-lvl'], 'strata-contrast-unknown-1440-hc-dark'],
      [REF, 'Ṣoḍaśa', ['line.st-sens', 'path.st-lvl'], null],
    ]) {
      await toStrata(ctx, name)
      await pickScheme(ctx, set)
      for (const th of ['parchment-light', 'parchment-dark', 'hc-light', 'hc-dark']) {
        await ctx.setTheme(th)
        await settled(ctx, ID)
        const r = await inks(sels)
        const low = sels.filter((sel) => !r.out[sel] || r.out[sel].ratio < 3)
        ctx.check(low.length === 0, `${name} under ${th}: ${sels.map((sel) => `${sel} ${r.out[sel] ? `${r.out[sel].stroke} at ${r.out[sel].ratio}:1` : 'missing'}`).join(', ')} on the paper ${r.paper} (3:1 or over)`)
        if (shot && th === 'hc-dark') await shotCard(ctx, shot, 1440)
      }
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Varga Strata: Devanagari labels: a sign or mark its column cannot hold is left to its cell’s name, counted', async () => {
    await toStrata(ctx, REF)
    const was = await modeNow(ctx)
    await ctx.openTab('Overview')
    await ctx.setMode('hi')
    try {
      await toStrata(ctx, null)
      const seen = []
      const bad = []
      let left = 0
      let example = null
      // the forms the note shows what was left out in (the list, a count, `+N`)
      const shownAs = new Set()
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        for (const [short] of SCHEMES) {
          await pickScheme(ctx, short)
          await settled(ctx, ID)
          const e = await registry(ctx, ID)
          const s = await page.evaluate(readStrata, SVG)
          // a sign for every graha in every column: the scored grahas' strata and the rest's glyph rows
          const drawn = Object.keys(s.labels).length
          const want = Object.keys(WORD).length * s.keys.length
          const counted = e?.counts?.labelsLeft ?? 0
          if (want - drawn !== counted) bad.push(`${w} ${short}: ${want - drawn} signs not drawn, ${counted} counted`)
          // a scored cell without its sign drawn names it, in Devanagari
          for (const c of s.cells) if (!s.labels[c.key] && !new RegExp(`^${WORD[c.graha]} in ${c.varga}: [\u0900-\u097F]`).test(c.name)) bad.push(`${c.key}: “${c.name}”`)
          // SCOPE C21: everything left out is listed in words, once each, in the spoken list (= Copy as text), the
          // drawing's name and the note (its words, or its title where a count stands; S9 green-up review 2: only counted)
          const said = await page.evaluate(([sel, lead]) => {
            const card = document.querySelector(sel)
            const note = card?.querySelector('.inst-note')
            const line = [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((li) => li.textContent).find((t) => t.startsWith(`${lead}: `)) ?? ''
            // what the note shows of it (SCOPE C64: at least the compact `+N`, never nothing)
            const out = note?.querySelector('.st-leftout')
            const r = out?.getBoundingClientRect()
            const shown = !!r && r.width > 0 && r.height > 0 ? (out.querySelector('[aria-hidden="true"]') ?? out).textContent : null
            // the note's text before what it shows was left out: the caption and a hidden `. ` (Strata.tsx `LeftNote`)
            const text = note?.textContent ?? ''
            const before = out && text.endsWith(out.textContent) ? text.slice(0, text.length - out.textContent.length) : null
            return { line, shown, before, name: card?.querySelector('svg.inst-svg')?.getAttribute('aria-label') ?? '', note: text, noteTitle: note?.querySelector('[title]')?.getAttribute('title') ?? '' }
          }, [`${VIEW} ${CARD}`, LEFT_LEAD])
          const items = said.line ? said.line.slice(LEFT_LEAD.length + 2).split('; ') : []
          const all = counted + (e?.counts?.marksLeft ?? 0) + (e?.counts?.keysDropped ?? 0) + (e?.counts?.bandsLeft ?? 0)
          if (items.length !== all || new Set(items).size !== items.length) bad.push(`${w} ${short}: ${items.length} listed (${new Set(items).size} distinct), ${all} counted`)
          if (all && !(said.name.endsWith(`. ${said.line}`) && (said.note.includes(said.line) || said.noteTitle.endsWith(said.line)))) bad.push(`${w} ${short}: the list is not in the drawing's name and the note (“${said.note}”, titled “${said.noteTitle.slice(0, 80)}…”)`)
          if (all && !said.shown) bad.push(`${w} ${short}: the note shows nothing of the ${all} left out (SCOPE C64)`)
          // read as two sentences, never `area = points32 not drawn` (S9 wave 4 review 1)
          if (all && !/[^\s.]\. $/.test(said.before ?? '')) bad.push(`${w} ${short}: the note's text runs its caption into what was left out (“${said.note}”)`)
          if (all) shownAs.add(said.shown)
          for (const c of s.cells) {
            if (s.labels[c.key]) continue
            const sign = new RegExp(`^${WORD[c.graha]} in ${c.varga}: ([^,]+)`).exec(c.name)?.[1]
            if (!sign || !items.some((x) => x.startsWith(`${WORD[c.graha]} ${c.varga} ${sign}`))) bad.push(`${c.key}: not listed (${sign ?? c.name})`)
          }
          seen.push(`${w} ${short}: ${counted} signs, ${e?.counts?.marksLeft ?? 0} marks left, ${items.length} listed`)
          if (w === 1280 && short === 'Ṣoḍaśa') example = { line: said.line.slice(0, 160), note: said.note }
          left += counted
        }
        await shotCard(ctx, `strata-hi-${w}`, w)
        // the list is a line of Copy as text, as of the spoken list; the button back at rest before the view is left
        if (w === 1280) await copyEqualsSpoken(ctx, ID)
      }
      ctx.check(bad.length === 0 && left > 0, `Devanagari labels: ${seen.join('; ')}; each named in its cell and listed in words in the note (“${example?.note}”, its title the list; shown as ${[...shownAs].map((x) => `“${x}”`).join(', ')}), the drawing's name, the spoken list and Copy as text (“${example?.line}…”)${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(was)
      await ctx.setWindow(1440, 900)
    }
    await toStrata(ctx, null)
    await pickScheme(ctx, 'Ṣoḍaśa')
  })

  await ctx.step('Varga Strata: the caption, the collapsed row, nine strata (Rāhu and Ketu scored), Copy as text in Devanagari', async () => {
    await toStrata(ctx, REF)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // the caption names the frame (INSTRUMENTS §1.2), whole on its line at 1440 and 1280
    const caps = []
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      caps.push(await page.locator(`${VIEW} ${CARD} .inst-h .inst-note`).evaluate((n, width) => ({ w: width, text: n.textContent, clipped: n.scrollWidth > n.clientWidth + 0.5 }), w))
    }
    ctx.check(caps.every((c) => c.text === 'width = weight · height = viśva · area = points · level = score' && !c.clipped), `the caption names the frame, whole: ${caps.map((c) => `${c.w} “${c.text}”${c.clipped ? ' clipped' : ''}`).join('; ')}`)
    // collapsed, the card is a full-width header row (Sandhi's), not a rail beside an empty band
    await ctx.setWindow(1440, 900)
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    const folded = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => {
      const r = c.getBoundingClientRect()
      return { h: Math.round(r.height * 100) / 100, w: Math.round(r.width), host: Math.round(c.parentElement.getBoundingClientRect().width) }
    })
    await page.locator(`${VIEW} ${CARD}`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await ctx.shot('strata-collapsed-1440', page.locator(`${VIEW} section.vg-strata`))
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    await settled(ctx, ID)
    ctx.check(folded.h <= 32 && folded.w === folded.host, `collapsed, the card is a ${folded.w} px row ${folded.h} px tall (≤ 32), its host's width (${folded.host})`)
    // nine strata: the nodes scored (an app convention, tagged), audited, counted and within the node budget at 1440 and 1280
    await setSetting(ctx, 'Viṃśopaka for Rāhu', 'calc.vargas.vimshopaka.includeNodes', true)
    try {
      await toStrata(ctx, REF)
      const on9 = await setOn(page, CARD_SET)
      const t9 = (await engine(ctx, REF)).vimshopaka[Object.keys(SET_NAMES).find((id) => SET_NAMES[id] === on9)]
      const nine = []
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(ctx, ID)
        const s9 = await page.evaluate(readStrata, SVG)
        const e9 = await registry(ctx, ID)
        const n9 = await countMarks(ctx, ID, 'strata', 'path.st-f')
        const lv = levelRows(s9, t9, Object.keys(t9))
        nine.push({ w, cells: s9.cells.length, fills: s9.fills, levels: s9.levels, levelsOk: s9.levelRows.sort().join(' ') === lv.join(' '), want: lv.length, strata: n9.registered, nodes: e9.nodes })
      }
      const tag = await page.locator(`${VIEW} ${CARD} .inst-rule .inst-tag-convention`).evaluateAll((ts) => ts.map((t) => t.textContent))
      ctx.check(
        nine.every((x) => x.cells === 9 * 16 && x.fills === 9 && x.levelsOk && x.strata === 9 && x.nodes > 0 && x.nodes <= 900) && tag.includes('Rāhu\u00A0and\u00A0Ketu\u00A0scored'),
        `nine strata (Rāhu and Ketu scored, tagged ${JSON.stringify(tag)}): ${nine.map((x) => `${x.w}: ${x.cells} cells, ${x.fills} fills, ${x.levels} level lines (of ${x.want} rows not flat at their score), ${x.strata} strata registered, ${x.nodes} DOM nodes in the drawing (≤ 900)`).join('; ')}`,
      )
      await ctx.setWindow(1440, 900)
      await auditInstrument(ctx, ID, walkAudit(ctx))
      await toStrata(ctx, null)
      await shotCard(ctx, 'strata-nine-1440', 1440)
      await shotCard(ctx, 'strata-nine-1280', 1280)
      // the heaviest drawing, nine strata under an unknown time (the Ṣoḍaśavarga: level lines, open bands and their
      // outlines), within the node budget at 1440 and 1280; and a VA2 MORPH's frames (the Ṣaḍvarga and back), the p95 of
      // each run's frames, the median of 3 runs, as T-PERF times the known one
      await toStrata(ctx, UNKNOWN)
      await pickScheme(ctx, 'Ṣoḍaśa')
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(ctx, ID)
        const nodes = (await registry(ctx, ID)).nodes
        const bands = await page.locator(`${SVG} rect.st-cau`).count()
        ctx.check(bands > 0 && nodes > 0 && nodes <= 900, `nine strata under the unknown time at ${w}: ${bands} open bands, ${nodes} DOM nodes in the drawing (≤ 900, INSTRUMENTS-PORT §6.1)`)
        const runs = []
        for (let run = 0; run < 3; run++) {
          const count0 = (await registry(ctx, ID)).frameCount
          await setRadio(page, CARD_SET, 'Ṣaḍ').click()
          await page.waitForTimeout(700)
          await setRadio(page, CARD_SET, 'Ṣoḍaśa').click()
          await page.waitForFunction((sel) => document.querySelector(`${sel} label.on span[lang]`)?.textContent === 'Ṣoḍaśavarga', CARD_SET)
          await page.waitForTimeout(700)
          await settled(ctx, ID)
          const { n, sample } = framesSince(await registry(ctx, ID), count0)
          runs.push({ n, ms: sample?.length ? p95(sample) : null })
        }
        const ms = runs.map((r) => r.ms).filter((x) => x !== null).sort((a, b) => a - b)
        const med = ms.length === 3 ? ms[1] : null
        ctx.check(
          med !== null && med <= PERF_BUDGET.frameMs,
          `a VA2 MORPH at ${w} (nine strata under the unknown time, Ṣoḍaśavarga to Ṣaḍvarga and back) recorded ${runs.map((r) => r.n).join(', ')} frame times; the p95 (the median of 3 runs) ${med === null ? 'not read' : `${med.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs})`,
        )
      }
    } finally {
      await setSetting(ctx, 'Viṃśopaka for Rāhu', 'calc.vargas.vimshopaka.includeNodes', false)
      await ctx.setWindow(1440, 900)
    }
    // Copy as text under Devanagari labels and numerals: the spoken list, line for line, in their digits
    const was = await modeNow(ctx)
    await ctx.setMode('hi')
    await setSetting(ctx, 'Numerals', 'display.format.numerals', 'devanagari')
    try {
      await toStrata(ctx, REF)
      const lines = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
      ctx.check(lines.length > 0 && lines.every((l) => !/[0-9]/.test(l.replace(/\bD\d+\b/g, ''))) && lines.some((l) => /[०-९]/.test(l)), `under Devanagari numerals the spoken list's figures are in its digits (“${lines[1]}”)`)
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      // the list names what the drawing left out (SCOPE C21), so it is read once the drawing is at rest: a face the
      // Devanagari numerals bring in lays it out again (S9 green-up review 2's run: the list and the copy differed once)
      const before = await spokenAtRest(ctx)
      // the copy is the page's own write (`copyEqualsSpoken` returns `pressCopy`'s), never the system pasteboard,
      // which another run may have written since (SCOPE C167; detail-QA round 2, r2-3: a Strands copy read here)
      const { text } = await copyEqualsSpoken(ctx, ID)
      const after = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
      const copied = text === null ? [] : text.split('\n')
      const differ = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).find((i) => a[i] !== b[i])
      const k = differ(after, copied)
      const j = differ(before, after)
      ctx.check(
        text !== null && k === undefined && j === undefined,
        `Copy as text in Devanagari numerals is the spoken list at rest, before the copy and after it (${after.length} lines${text === null ? '; the press wrote nothing' : k === undefined ? '' : `; line ${k + 1} listed “${after[k]}”, copied ${copied[k] === undefined ? 'nothing' : `“${copied[k]}”`}`}${j === undefined ? '' : `; line ${j + 1} before “${before[j]}”, after “${after[j]}”`})`,
      )
    } finally {
      await setSetting(ctx, 'Numerals', 'display.format.numerals', 'latin')
      await ctx.openTab('Overview')
      await ctx.setMode(was)
    }
    await toStrata(ctx, REF)
  })

  await ctx.step('Varga Strata: SCOPE C118, the UNVERIFIED Viṃśopaka settings: setting tags on the rule line with no Badge, each Badge in the view’s rules note beside its words', async () => {
    // the three UNVERIFIED settings (IN-strata §5): the Saptavarga weights in the chapter 6 order, the dignity mode that
    // scores exaltation, mūlatrikoṇa and own sign full, and the special horā; the note's longest form, three items
    await setSetting(ctx, 'Saptavarga weights', 'calc.vargas.vimshopaka.saptavargaWeights', 'chapter6Order')
    await setSetting(ctx, 'Viṃśopaka dignity mode', 'calc.vargas.vimshopaka.dignityMode', 'exaltMtOwnFull')
    await setSetting(ctx, 'Special horā scoring', 'calc.vargas.vimshopaka.horaSpecial', true)
    try {
      await toStrata(ctx, REF)
      await pickScheme(ctx, 'Ṣoḍaśa')
      // the Ṣoḍaśavarga's rule line tags two of them (the weights are the Saptavarga's alone); the note names all three
      const WORDS = ['exalted, mūlatrikoṇa or own: full', 'special horā']
      const WEIGHTS = 'weights BPHS ch. 6 order'
      const NOTED = [`Saptavarga ${WEIGHTS}`, ...WORDS]
      const read = () =>
        page.evaluate(
          ([view, card]) => {
            const flat = (s) => (s ?? '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim()
            const root = document.querySelector(view)
            const line = root?.querySelector(`${card} .inst-rule`)
            const note = root?.querySelector('.vg-rules')
            const top = root?.querySelector(card)?.getBoundingClientRect().top ?? null
            return {
              badges: line ? line.querySelectorAll('.inst-rl-badge, .badge').length : -1,
              tags: [...(line?.querySelectorAll('.inst-tag') ?? [])].map((t) => ({ text: flat(t.textContent), cls: t.className, title: t.getAttribute('title') ?? '' })),
              moved: flat(line?.querySelector('.inst-rl-what')?.getAttribute('title')),
              note: note ? flat(note.textContent) : null,
              items: [...(note?.querySelectorAll('.vg-rule') ?? [])].map((i) => {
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
              over: note && top !== null ? Math.round((top - note.getBoundingClientRect().bottom) * 100) / 100 : null,
              top,
            }
          },
          [VIEW, CARD],
        )
      // a setting's tag on the rule line: a variant titled `Unverified…`, or moved to the line's title (IN-strata §5)
      const tagFaults = (r, words, at) => {
        const tag = r.tags.find((t) => t.text === words)
        if (tag && !(tag.cls.includes('inst-tag-variant') && tag.title.startsWith('Unverified'))) return [`${at}: “${words}” drawn as ${tag.cls}, titled “${tag.title}”`]
        return !tag && !r.moved.includes(words) ? [`${at}: “${words}” neither drawn on the rule line nor in its title`] : []
      }
      const seen = []
      const bad = []
      // the note in both themes at both widths (S9's verify: the dark note was never drawn), the longest form included
      for (const th of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(th)
        for (const w of [1440, 1280]) {
          await ctx.setWindow(w, 900)
          await settled(ctx, ID)
          const r = await read()
          const at = `${w} ${th}`
          if (r.badges !== 0) bad.push(`${at}: ${r.badges} Badges on the rule line`)
          for (const words of WORDS) bad.push(...tagFaults(r, words, at))
          for (const words of NOTED) {
            const item = r.items.find((i) => i.words === words)
            if (!item) bad.push(`${at}: the rules note has no “${words}”`)
            else if (!(item.badge && item.title.startsWith('Unverified') && item.gap !== null && item.gap >= 4 && item.gap <= 8 && item.apart <= 2)) bad.push(`${at}: “${words}” ${JSON.stringify(item)}`)
          }
          if (!(r.over !== null && r.over >= 0)) bad.push(`${at}: the note is not above the card (${r.over})`)
          seen.push(`${at}: ${r.tags.length} tags drawn (${r.tags.map((t) => t.text).join(' · ')}), ${r.moved ? `title “${r.moved}”, ` : ''}${r.badges} Badges; note “${r.note}”, ${r.items.map((i) => `“${i.words}” its Badge ${i.gap} px after, ${i.apart} px off level`).join(', ')}, ${r.over} px above the card`)
          await ctx.shot(th === 'parchment-light' ? `strata-rules-note-${w}` : `strata-rules-note-${w}-${th}`, page.locator(`${VIEW} .vg-rules`))
        }
      }
      await ctx.setTheme('parchment-light')
      const note = (await read()).note
      ctx.check(
        bad.length === 0 && note === `Viṃśopaka rules in force: ${NOTED.map((x) => `${x} Unverified`).join(' · ')}`,
        `the rule line draws each UNVERIFIED Viṃśopaka setting as a setting tag and no Badge; the view's rules note above the card draws each one's words with its Unverified Badge after them (4 to 8 px, level within 2 px), titled with why: ${seen.join('; ')}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`,
      )
      // one text for the chart: a set change neither changes the note nor moves the card; the note in view with the card
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
      await page.locator(`${VIEW} .vg-rules`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot('strata-rules-view-1440')
      const before = await read()
      await pickScheme(ctx, 'Sapta')
      const sapta = await read()
      await pickScheme(ctx, 'Ṣoḍaśa')
      const weights = tagFaults(sapta, WEIGHTS, 'the Saptavarga at 1440')
      ctx.check(
        sapta.note === before.note && sapta.top === before.top && sapta.badges === 0 && weights.length === 0,
        `the rules note is one text for the chart: the Saptavarga's “${sapta.note}”, the card's top at ${sapta.top} (the Ṣoḍaśavarga's ${before.top}), ${sapta.badges} Badges on its rule line, “${WEIGHTS}” a setting tag on it${weights.length ? ` (${weights.join('; ')})` : ''}`,
      )
      const lines = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
      ctx.check(lines[1] === `Rules in force: ${WORDS.map((x) => `${x} (unverified)`).join('; ')}`, `the spoken list says them after its head: “${lines[1]}”`)
      await auditInstrument(ctx, ID, walkAudit(ctx))
      await shotCard(ctx, 'strata-rules-1440', 1440)
      await shotCard(ctx, 'strata-rules-1280', 1280)
    } finally {
      await ctx.setTheme('parchment-light')
      await setSetting(ctx, 'Saptavarga weights', 'calc.vargas.vimshopaka.saptavargaWeights', 'santhanamTable')
      await setSetting(ctx, 'Viṃśopaka dignity mode', 'calc.vargas.vimshopaka.dignityMode', 'ownOrRelationship')
      await setSetting(ctx, 'Special horā scoring', 'calc.vargas.vimshopaka.horaSpecial', false)
      await ctx.setWindow(1440, 900)
    }
    await toStrata(ctx, REF)
  })

  await ctx.step('Varga Strata: SCOPE C142, the UNVERIFIED Viṃśopaka rules on every surface that prints a score (the Grid and its card, the Matrix, the Viṃśopaka bala table in each set, the strata), under the dignity mode alone and under all three', async () => {
    // detail-QA round 1: under `dignityMode = exaltMtOwnFull` alone the Grid's card, the Matrix's column and the table
    // printed the changed scores (the Moon's Ṣoḍaśavarga 7.75 became 6.12 on 15 March 1980) with no Badge and no word;
    // only the strata drew the rules note (IN-strata §5)
    const DIGNITY = 'exalted, mūlatrikoṇa or own: full'
    const ALL = ['Saptavarga weights BPHS ch. 6 order', DIGNITY, 'special horā']
    const read = () =>
      page.evaluate((view) => {
        const flat = (s) => (s ?? '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim()
        const root = document.querySelector(view)
        // each rule as drawn: its words (the Badge's left out), whether its Badge is the shared Unverified one after
        // them, its title
        const items = (el) =>
          [...(el?.querySelectorAll('.vg-rule') ?? [])].map((i) => {
            const b = i.querySelector('.badge')
            const words = document.createRange()
            words.selectNodeContents(i)
            if (b) words.setEndBefore(b)
            return { words: flat(words.toString()), badge: !!b && b.matches('.badge-unverified') && b.textContent === 'Unverified' && b === i.lastElementChild, title: i.getAttribute('title') ?? '' }
          })
        const note = root?.querySelector(':scope > .vg-rules') ?? null
        const part = root?.querySelector('[data-layout-part]') ?? null
        const table = root?.querySelector('.vg-vim .vg-note') ?? null
        const foot = root?.querySelector('.vgrid .vcell[aria-label^="Viṃśopaka"] .foot') ?? null
        // the Moon's Ṣoḍaśavarga score where the layout prints it: the Grid's card, the Matrix's column
        const moon = foot
          ? flat([...root.querySelectorAll('.vgrid .vcell[aria-label^="Viṃśopaka"] .vb')].find((r) => r.querySelector('[data-graha="Mo"]'))?.querySelector('.num')?.textContent)
          : flat([...(root?.querySelectorAll('table.vmatrix tbody tr') ?? [])][2]?.querySelector('td.vm-vim')?.textContent)
        return {
          note: note ? flat(note.textContent) : null,
          items: items(note),
          above: note && part ? Math.round((part.getBoundingClientRect().top - note.getBoundingClientRect().bottom) * 100) / 100 : null,
          part: part?.getAttribute('data-layout-part') ?? null,
          table: flat(table?.textContent),
          tableItems: items(table),
          foot: foot ? { text: flat(foot.textContent), title: foot.getAttribute('title') ?? '' } : null,
          moon,
        }
      }, VIEW)
    // SCOPE C152: a setting is named once in the table's note. While an item names the Saptavarga weights (the
    // Saptavarga under all three), the count phrase drops its weights clause; elsewhere it names the set's weights,
    // which no item names (the fix pass's note read `7 vargas, BPHS ch. 6 order weights. Rules in force: Saptavarga
    // weights BPHS ch. 6 order …`)
    const countPhrase = (key, weightsRuled) => (weightsRuled ? `${SET_COUNT[key]} vargas.` : `${SET_COUNT[key]} vargas, ${key === 'saptavarga' ? 'Santhanam’s table' : 'Parāśara'} weights.`)
    const faults = (r, words, at, phrase) => {
      const out = []
      const want = `Viṃśopaka rules in force: ${words.map((w) => `${w} Unverified`).join(' · ')}`
      if (r.note !== want) out.push(`${at}: the note reads “${r.note}”`)
      if (!r.table.startsWith(`${phrase} Rules in force: `) || r.table.includes('order weights')) out.push(`${at}: the table's note opens “${r.table.slice(0, 60)}”, not “${phrase} Rules in force: …”`)
      for (const [where, list] of [
        ['note', r.items],
        ['table', r.tableItems],
      ])
        if (list.map((i) => i.words).join(' · ') !== words.join(' · ') || !list.every((i) => i.badge && i.title.startsWith('Unverified'))) out.push(`${at}: the ${where}'s rules ${JSON.stringify(list)}`)
      if (!(r.above !== null && r.above >= 0)) out.push(`${at}: the note is not above the ${r.part} (${r.above})`)
      if (!r.table.includes(`Rules in force: ${words.map((w) => `${w} Unverified`).join(' · ')}.`)) out.push(`${at}: the table's note reads “${r.table}”`)
      if (r.part === 'grid' && !(r.foot?.text === 'Parāśara · ticks at 5, 10 and 15' && r.foot.title === `Parāśara weights · ticks at 5, 10 and 15. Unverified rules in force: ${words.join('; ')}.`)) out.push(`${at}: the card's foot ${JSON.stringify(r.foot)}`)
      return out
    }
    const tableSet = async (short) => {
      await setRadio(page, TABLE_SET, short).click()
      await page.waitForFunction(([sel, n]) => document.querySelector(`${sel} label.on span[lang]`)?.textContent === n, [TABLE_SET, setName(short)])
    }
    const cases = [
      ['the dignity mode alone', [DIGNITY], async () => setSetting(ctx, 'Viṃśopaka dignity mode', 'calc.vargas.vimshopaka.dignityMode', 'exaltMtOwnFull')],
      [
        'all three',
        ALL,
        async () => {
          await setSetting(ctx, 'Saptavarga weights', 'calc.vargas.vimshopaka.saptavargaWeights', 'chapter6Order')
          await setSetting(ctx, 'Special horā scoring', 'calc.vargas.vimshopaka.horaSpecial', true)
        },
      ],
    ]
    try {
      for (const [name, words, apply] of cases) {
        await apply()
        await toStrata(ctx, REF)
        const bad = []
        const seen = []
        for (const layout of ['Grid', 'Matrix', 'Strata']) {
          await pickLayout(ctx, layout)
          await page.locator(`${VIEW} [data-layout-part="${layout.toLowerCase()}"]`).first().waitFor()
          if (layout === 'Strata') await settled(ctx, ID)
          for (const [short, key] of SCHEMES) {
            await tableSet(short)
            const r = await read()
            const phrase = countPhrase(key, name === 'all three' && key === 'saptavarga')
            bad.push(...faults(r, words, `${layout}, the ${setName(short)}`, phrase))
            if (short === 'Ṣoḍaśa') seen.push(`${layout}: the note ${r.above} px above it${r.moon ? `, the Moon's score ${r.moon}` : ''}${r.foot ? `, the card's foot “${r.foot.text}” titled “${r.foot.title}”` : ''}`)
            if (short === 'Sapta' && layout === 'Grid') {
              seen.push(`the table's note under the Saptavarga: “${r.table}”`)
              await ctx.shot(`strata-c152-${name === 'all three' ? 'all' : 'dignity'}-saptavarga-table`, page.locator(`${VIEW} .vg-vim .vg-note`))
            }
          }
          const tag = `${name === 'all three' ? 'all' : 'dignity'}-${layout.toLowerCase()}`
          await page.locator(`${VIEW} .vg-rules`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
          await ctx.shot(`strata-c142-${tag}`)
          if (layout === 'Grid') await ctx.shot(`strata-c142-${tag}-table`, page.locator(`${VIEW} .vg-vim .vg-note`))
        }
        ctx.check(bad.length === 0, `C142, C152, ${name}: every layout draws the rules note above it, the Viṃśopaka bala table names the same rules with their Badges in its note in every set, each setting once (its count phrase without weights while an item names them), and the Grid card keeps its foot and names them in its title: ${seen.join('; ')}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
      }
      // the longest form in the dark at 1280: the Grid's note and the table's
      await ctx.setTheme('parchment-dark')
      await ctx.setWindow(1280, 800)
      await pickLayout(ctx, 'Grid')
      await page.locator(`${VIEW} .vg-rules`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot('strata-c142-all-grid-1280-dark')
      await ctx.shot('strata-c142-all-table-1280-dark', page.locator(`${VIEW} .vg-vim .vg-note`))
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await setSetting(ctx, 'Saptavarga weights', 'calc.vargas.vimshopaka.saptavargaWeights', 'santhanamTable')
      await setSetting(ctx, 'Viṃśopaka dignity mode', 'calc.vargas.vimshopaka.dignityMode', 'ownOrRelationship')
      await setSetting(ctx, 'Special horā scoring', 'calc.vargas.vimshopaka.horaSpecial', false)
    }
    // the defaults: no note in any layout; in every set the table's note is its count phrase alone, naming no rule and
    // drawing no Badge (detail-QA round 2, r2-25: the Ṣoḍaśavarga alone was read, and its phrase never); the card's
    // foot titled as before
    await toStrata(ctx, REF)
    const plain = []
    const phrases = []
    for (const layout of ['Grid', 'Matrix', 'Strata']) {
      await pickLayout(ctx, layout)
      await page.locator(`${VIEW} [data-layout-part="${layout.toLowerCase()}"]`).first().waitFor()
      for (const [short, key] of SCHEMES) {
        await tableSet(short)
        const r = await read()
        if (r.note !== null || r.table !== countPhrase(key, false) || r.tableItems.length > 0 || (r.foot && r.foot.title !== 'Parāśara weights · ticks at 5, 10 and 15'))
          plain.push(`${layout}, the ${setName(short)}: ${JSON.stringify({ note: r.note, table: r.table, rules: r.tableItems.length, foot: r.foot })}`)
        if (layout === 'Grid') phrases.push(`“${r.table}”`)
      }
    }
    ctx.check(
      plain.length === 0,
      `C142, the defaults: no rules note in any layout; in each set and layout the table's note is its count phrase alone, with no rule and no Badge (under the Grid ${phrases.join(', ')}); the card's foot titled “Parāśara weights · ticks at 5, 10 and 15”${plain.length ? ` (${plain.join('; ')})` : ''}`,
    )
    await toStrata(ctx, REF)
  })

  await ctx.step('Varga Strata: state coverage (each set on the second chart, under Devanagari labels, an unknown time, a polar place, reduced motion; T-EQ with the Viṃśopaka bala table and the Matrix in each)', async () => {
    await toStrata(ctx, REF)
    const was = await modeNow(ctx)
    // the chart each state shows, for T-EQ's engine read
    let current = REF
    await stateCoverage(ctx, ID, {
      modes: Object.fromEntries(
        SCHEMES.map(([short]) => [
          `the ${short} set`,
          async () => {
            await toStrata(ctx, null)
            await pickScheme(ctx, short)
          },
        ]),
      ),
      states: {
        'second chart': async () => {
          current = await secondChartTab(ctx)
          await toStrata(ctx, current)
          return async () => {
            current = REF
            await toStrata(ctx, REF)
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
          await toStrata(ctx, UNKNOWN)
          // nothing selected, so the inspector shows the Birth block, which the noon scan reads too
          await page.evaluate(() => document.activeElement?.blur?.())
          await page.keyboard.press('Escape')
          return async () => {
            current = REF
            await toStrata(ctx, REF)
          }
        },
        'polar place': async () => {
          current = POLAR
          await toStrata(ctx, POLAR)
          return async () => {
            current = REF
            await toStrata(ctx, REF)
          }
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit: walkAudit(ctx),
      perf: { cold: () => freshMount(ctx) },
      noonScopes: [`${VIEW} ${CARD}`, INSPECTOR],
      // T-EQ's companion (IN-strata §7, §8): the Viṃśopaka bala table under the card, one set per tab, shown in every state
      companion: `${VIEW} .vg-vim`,
      // the inspector at a focus for the noon scan (IK.md §16: its rows are scanned, never its empty panel; IN-strata §8):
      // the Moon, the graha the day moves most, selected by a click on its D1 cell
      focus: async () => {
        const mo = page.locator(`${SVG} [data-hit="Mo:D1"]`)
        await mo.click()
        await settled(ctx, ID)
        const on = await mo.evaluate((el) => el.hasAttribute('data-selected'))
        ctx.check(on, `strata: the noon scan's inspector focus, the Moon selected by its D1 cell (data-selected ${on})`)
      },
      // the step's own T-EQ in each set and state: every scored graha's score and grade against the table's row, and in
      // the Ṣoḍaśavarga the whole T-EQ with the Matrix on the state's chart (IN-strata §8, T-STATE)
      eq: async (mode, state) => {
        await eqCompanion(ctx, `T-EQ with the Viṃśopaka bala table, ${mode} · ${state} on ${current} (scores and grades)`, `(${strataScores.toString()})(${JSON.stringify(SVG)})`, `(${tableScores.toString()})(${JSON.stringify(TABLE)})`)
        if (mode === 'the Ṣoḍaśa set') {
          const t = await teqMatrix(ctx, current)
          ctx.check(t.ok, `${mode} · ${state}: ${teqLine(current, t)}`)
        }
      },
    })
    for (const name of [UNKNOWN, POLAR, REF]) {
      await toStrata(ctx, name)
      await pickScheme(ctx, 'Ṣoḍaśa')
    }
    await devStrings(ctx, ID)
    await showInspector(ctx, inspectorWas)
    // a chart tab activates in a transition (AppShell's activate): the step ends once the tab it began on is selected,
    // so the next step reads its own start from the tab strip, not the tab this one left last
    const back = { name: startedOn ?? '', exact: true }
    await tabs.getByRole('tab', back).click()
    await tabs.getByRole('tab', { ...back, selected: true }).waitFor()
  })
}
