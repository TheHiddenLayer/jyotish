/**
 * T1-03 Gocara Strands (S14; docs/spec/redesign/IN-strands.md; INSTRUMENTS-PORT §6.6): the Transit view's second
 * view, on charts made through the intake sheet (the reference Chennai chart, the same date with the time unknown, the
 * Delhi 2000 chart, and Tromsø for the polar state). Traditional stays the default (T-TRAD: the gocara table's rows,
 * the shown strands' among them, and the nakṣatra wheel stand in the workspace's visible area of the Strands view at
 * 1440 and 1280); Strands by the view bar's segment; T-COUNT with the companion's Ledger (stations and sign crossings
 * = the ledger's events in the window; every contact ring numbered); T-EQ by value against the Traditional view's own
 * ledger table (station and sign-entry instants within 1 s) and its gocara table (each BAV chip = the BAV cell of its
 * graha a day after the entry); T-LINK through the bus
 * (a hover's preview line, a click commits the instant, the control row's date and the wheel's transit ring follow; a
 * Ledger row moves the instant to its event; `[` `]` step events); the reference, zoom, window and background kept per
 * tab (R-Q); the unknown time (R-K, S14-A2), and a natal Moon that changes sign within the birth date (Śani's
 * Moon-counted zones undetermined in the lane, the spoken list and the Traditional Śani panel); S14-A1 over the Delhi
 * chart's sky at 1280 and 1440 in English, IAST and Devanagari labels (the strands' partner leaders, their other
 * leaders and the wheel's, counted apart); then T-AUDIT, Copy as text, T-IDLE, T-PERF,
 * the cold view switch with its named exceptions, and state coverage. Review 2 adds: the rule line names the split
 * (SCOPE C118: the line carries no Badge; the split's stands at the note line's end beside its own words, and the three
 * keys of both zone settings fit that line); each BAV chip in the band of the sign it gives; the Ledger's listitems; the
 * Layers kept across the view switch; two quick `R` presses chain; under an unknown time every stretch named and
 * every contact numbered at 1440 (one counted group at most at 1280), the lane's zone names in the label script, the
 * gocara verdicts per Moon sign; the Devanagari Ref and gutter keys. Review 4 adds: what the drawing leaves out named in
 * the note, its name and the spoken list (C21); the Ledger's current row aria-current and in its list's view; `]` past
 * the window's last event; the companion, Layers and pins the tab's alone; every key's effect and words, ↑/↓ never
 * toggling, the gated keys inert with single-key shortcuts off; one graha form in the drawing under Devanagari labels;
 * the cut Śani zones open; the open kakṣyā dots in --caution; the Śani table's reason in words; Copy as text in every
 * state; host B busy with trial charts it accepts; shots of the Ledger, the hover preview, Layers and Kakṣyā. Review 1
 * of the green-up adds: T-TRAD's collapse (the companion column unchanged, the collapse kept); the panned window kept
 * per tab; the kakṣyā dots per cell (ruling C9) and the gocara table's kakṣyā cell plain where it is fixed; a month
 * where Śani and Ketu run as one line, its partner leader read; the Ref words at 1440 in the label script; Latin forms
 * in the spoken list and titles under Devanagari labels; the Ledger one Tab stop, its rows named in words; the zoom
 * buttons and a Ledger row said; the selection underlined; the card's accessibility tree logged. Review 2 of wave 3
 * adds: each Ref radio named by its word at 1280 (its short key hidden from a screen reader); no node contact worded
 * retrograde; the first pan drawn from the prefetch, with no view request and nothing pending; a pan, a zoom and a
 * SHIFT frame timed at 1440 and 1280.
 */
import { readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { auditInstrument, copyEqualsSpoken, devStrings, framesSince, freshTab, hostBLoad, idle, noNoonValues, p95, perf, PERF_BUDGET, prefetchLanded, registry, ruleRoom, settled, stateCoverage, timeOf, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { setWheel } from '../transits.mjs'
import { backOn, startTab } from './sandhi.mjs'
import { chartTab, newChart } from './strata.mjs'

export const ID = 'strands'
export const CARD = `[data-inst="${ID}"]`
/** The showing tab's Transit view (a view switched away stays in the DOM, hidden by its Activity). */
export const VIEW = '.tab-panel:not([style*="none"]) .view-transits.tr-root'
const SVG = `${VIEW} ${CARD} svg.inst-svg`
const WHEEL = `${VIEW} .tr-wheel`
const COMPANION = `${VIEW} .tr-comp`
const AT = `${VIEW} .tr-at input`
const INSPECTOR = 'aside.inspector'
export const REF = 'E2E Strands Chennai 1987'
export const UNKNOWN = 'E2E Strands Chennai, time unknown'
export const UNKNOWN_24 = 'E2E Strands Chennai 24 Aug, time unknown'
export const DELHI = 'E2E Strands Delhi 2000'
export const POLAR = 'E2E Strands Tromso 1995'
/** The kit's second chart (test/fixtures/instrument-states.json `secondChart`), saved under this lane's name. */
const SECOND = 'E2E Strands second chart'
const KEYS = ['ArrowRight', ']', 'ArrowDown', '[']
const NO_PROBE = 'the strands have no probe: the instant is the tab’s, set by a click, the keys or the control row (IN-strands §6)'

/** The Transit view's segment checked now (`Traditional` or `Strands`). */
async function viewNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Transit view' })
  for (const name of ['Traditional', 'Strands']) if (await g.getByRole('radio', { name, exact: true }).isChecked()) return name
  return null
}

/** A view by the segment. */
export async function pickView(ctx, name) {
  await ctx.page.getByRole('radiogroup', { name: 'Transit view' }).getByRole('radio', { name, exact: true }).click()
}

/** The Strands view of a chart (by name, else the showing one), settled. */
export async function toStrands(ctx, name = null) {
  const page = ctx.page
  if (name) {
    await chartTab(ctx, name).click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Transits')
  await page.locator(VIEW).waitFor()
  if ((await viewNow(ctx)) !== 'Strands') await pickView(ctx, 'Strands')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await landed(ctx)
}

/** The strands settled with nothing pending (every series landed). */
async function landed(ctx) {
  await settled(ctx, ID)
  await ctx.page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), `${VIEW} ${CARD}`, { timeout: 30_000 })
  await settled(ctx, ID)
}

/**
 * The inspector at a focus for the noon scan (T-STATE): the natal Moon selected on the wheel, left selected where it
 * is; `inspectNone` clears it (the wheel's label pressed again).
 */
async function inspectMoon(ctx) {
  const moon = ctx.page.locator(`${WHEEL} .wheel-natal .wheel-hit[aria-label^="Moon in "]`).first()
  if ((await moon.getAttribute('aria-pressed')) !== 'true') await moon.click()
  await settled(ctx, ID)
}
async function inspectNone(ctx) {
  const moon = ctx.page.locator(`${WHEEL} .wheel-natal .wheel-hit[aria-label^="Moon in "]`).first()
  if ((await moon.getAttribute('aria-pressed')) === 'true') await moon.click()
  await settled(ctx, ID)
}

/** The median of a list of figures. */
const medianOf = (xs) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]

/** A cold mount: Traditional, then Strands (the card unmounted between). */
async function freshMount(ctx) {
  const page = ctx.page
  await pickView(ctx, 'Traditional')
  await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
  await pickView(ctx, 'Strands')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
  return page
}

/**
 * A cold mount with no strand selected (T-PERF; review 2). The audit's focus sweep leaves its last strand selected (Ketu,
 * its inspector open), and the selection is the tab's (R-Q), so every fresh mount after it painted that selection: Enter
 * on the plot clears it (the keymap's `Enter` with a selection) before the view is mounted afresh.
 */
async function coldMount(ctx) {
  const page = ctx.page
  if (await page.locator(`${SVG} [aria-pressed="true"]`).count()) {
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction((sv) => !document.querySelector(`${sv} [aria-pressed="true"]`), SVG)
  }
  return freshMount(ctx)
}

/** The label language now, by the Overview view bar's radio (`English`, `IAST` or `hi`), to be put back after a change. */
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

/** The instant the control row's field shows (`YYYY-MM-DD HH:MM`). */
const fieldNow = (ctx) => ctx.page.locator(AT).inputValue()

/** A date and time typed into the control row (the tab's view instant). */
async function typeInstant(ctx, text) {
  await ctx.page.locator(AT).fill(text)
  await ctx.page.locator(AT).press('Enter')
}

/**
 * The kit's second chart in a fresh tab of its own (T-STATE's `second chart`; the kit's `stateHolds` reads its instant
 * and place exactly as the fixture gives them, so it is saved from the fixture's input through the app's API, as
 * karaka.mjs saves it, never typed into the form), opened on the Transit view through the app's open hook (the
 * palette's list does not hold a chart saved through the API), then its Strands view.
 */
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
  ctx.check(err === null, `the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'transits' })
  await toStrands(ctx, null)
}

/**
 * In the page: the shown strands where the instant line stands, each by the run its path covers there (a run is cut at
 * each sign entry and station, so its box spans its time; a run that ends at the instant and the one that starts there
 * both count), with the sign and width class the run carries; and the instant line's x.
 */
function strandsAtInstant(sv) {
  const s = document.querySelector(sv)
  const inst = s?.querySelector('line.st-inst')
  if (!inst) return null
  const x = Number(inst.getAttribute('x1'))
  const at = {}
  for (const p of s.querySelectorAll('path.st-sd:not(.st-gh):not(.st-sel), path.st-nc')) {
    const b = p.getBBox()
    if (x < b.x - 0.5 || x > b.x + b.width + 0.5) continue
    const g = p.getAttribute('data-g')
    ;(at[g] ??= []).push({ sign: Number(p.getAttribute('data-sign')), cls: p.getAttribute('data-cls') })
  }
  return { x, at }
}

/**
 * T-EQ in a covered state (INSTRUMENTS §1.14; review 1 of wave 5: the coverage held none): the drawing against its
 * companion, by value. On Gocara, each shown strand where the instant line stands is in its gocara row's transit sign,
 * and at a known time its width is the class of that row's BAV (under 4, 4, over 4; one width under an unknown time; a
 * node none); on Ledger, the drawn station circles are the Ledger's station rows to the second, both ways, and the
 * sign crossings the drawing counts are its sign rows. The companion's segment is put back.
 */
async function strandsEq(ctx, mode, state) {
  const page = ctx.page
  await landed(ctx)
  const seg = await companionNow(ctx)
  await companion(ctx, 'Gocara')
  await page.locator(`${COMPANION} table.gt tbody tr[data-sign]`).first().waitFor({ timeout: 30_000 })
  const a = await page.evaluate(strandsAtInstant, SVG)
  const rows = await page.evaluate(
    (cp) => Object.fromEntries([...document.querySelectorAll(`${cp} table.gt tbody tr[data-body]`)].map((r) => [r.getAttribute('data-body'), { sign: Number(r.getAttribute('data-sign')), bav: r.hasAttribute('data-bav') ? Number(r.getAttribute('data-bav')) : null }])),
    COMPANION,
  )
  const widthOf = (bav) => (bav === null ? null : bav < 4 ? 'w1' : bav === 4 ? 'w2' : 'w3')
  const bad = []
  const read = []
  for (const [g, runs] of Object.entries(a?.at ?? {})) {
    const r = rows[g]
    if (!r) {
      bad.push(`${g}: no gocara row`)
      continue
    }
    const want = g === 'Ra' || g === 'Ke' ? null : state === 'unknown time' ? 'w0' : widthOf(r.bav)
    if (!runs.some((x) => x.sign === r.sign)) bad.push(`${g}: the strand in sign ${runs.map((x) => x.sign).join('/')}, the table's ${r.sign}`)
    if (want !== null && !runs.some((x) => x.cls === want)) bad.push(`${g}: width ${runs.map((x) => x.cls).join('/')}, the table's BAV ${r.bav} (${want})`)
    read.push(`${g} ${r.sign}${want ? ` ${want}` : ''}`)
  }
  await companion(ctx, 'Ledger')
  await page.locator(`${COMPANION} .st-lrow`).first().waitFor({ timeout: 30_000 })
  const lrows = await ledgerRows(ctx)
  const drawn = await page.evaluate((sv) => [...document.querySelectorAll(`${sv} circle.st-stn`)].map((c) => ({ g: c.getAttribute('data-g'), t: Number(c.getAttribute('data-t')) })), SVG)
  const e = await registry(ctx, ID)
  const st = lrows.filter((r) => r.kind === 'station')
  const near = (g, t) => (r) => (r.body ?? r.g) === g && Math.abs(r.t - t) * 86400 < 1
  const unmatched = [...drawn.filter((d) => !st.some(near(d.g, d.t))).map((d) => `drawn ${d.g} ${d.t}`), ...st.filter((r) => !drawn.some(near(r.body, r.t))).map((r) => `row ${r.body} ${r.t}`)]
  const signRows = lrows.filter((r) => r.kind === 'sign').length
  if (seg && seg !== 'Ledger') await companion(ctx, seg)
  ctx.check(
    a !== null && read.length >= 4 && bad.length === 0 && unmatched.length === 0 && e.counts.crossings === signRows,
    `T-EQ ${mode} · ${state}: at the instant (x ${a?.x.toFixed(1)}) the strands ${read.join(', ')} = the gocara rows' signs and BAV classes${bad.length ? ` (not: ${bad.join('; ')})` : ''}; ${drawn.length} station circles = ${st.length} Ledger station rows to the second${unmatched.length ? ` (unmatched: ${unmatched.slice(0, 4).join('; ')})` : ''}; ${e.counts.crossings} sign crossings counted = ${signRows} Ledger sign rows`,
  )
  await laneEq(ctx, mode, state)
}

/**
 * T-EQ of the Śani lane against the Traditional view's Śani timeline (IN-strands §4, §11; review 2 of wave 5: a phase's
 * numeral stood over Śani's return into another phase's house): each Sāṛhe Sātī numeral the lane draws stands over
 * the timeline's raw bars of its own phase alone, and each phase tick where a bar of its phase begins. The timeline's
 * bars are read back to JD from their x on its axis (`data-start`, `data-end`, `data-x0`, `data-x1`); a bar the
 * timeline widened to 1 px is read as its start alone. A numeral's box is the one laid out (its x, anchor and measured
 * advance), a second in from each end, so a numeral that ends where its phase does meets no bar beyond it. Where the
 * lane draws no numeral (no Sāṛhe Sātī in the window, or the zone undetermined) there is nothing to read.
 */
async function laneEq(ctx, mode, state) {
  const page = ctx.page
  const lane = await page.evaluate(
    (sv) => ({
      nums: [...document.querySelectorAll(`${sv} text.st-znt[data-phase]`)].map((t) => {
        // the box as laid out: its x by its anchor and its measured advance (`data-w`)
        const x = Number(t.getAttribute('x'))
        const w = Number(t.getAttribute('data-w'))
        const anchor = t.getAttribute('text-anchor')
        const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
        // the drawn words alone (the text's own nodes, not its title's)
        const text = [...t.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE).map((c) => c.textContent).join('')
        return { text, phase: Number(t.getAttribute('data-phase')), x0, x1: x0 + w }
      }),
      ticks: [...document.querySelectorAll(`${sv} line.st-ph[data-phase]`)].map((l) => ({ phase: Number(l.getAttribute('data-phase')), x: Number(l.getAttribute('x1')) })),
    }),
    SVG,
  )
  if (lane.nums.length === 0) return
  const SEC = 1 / 86400
  const nums = []
  for (const n of lane.nums) nums.push({ ...n, a: (await timeOf(ctx, ID, 'time', n.x0)) + SEC, b: (await timeOf(ctx, ID, 'time', n.x1)) - SEC })
  const ticks = []
  for (const k of lane.ticks) ticks.push({ ...k, t: await timeOf(ctx, ID, 'time', k.x) })
  await pickView(ctx, 'Traditional')
  const tl = `${VIEW} .sat-tl svg`
  await page.locator(`${tl} .sat-row.sadeSati rect.raw`).first().waitFor({ timeout: 60_000 })
  const trad = await page.evaluate((sel) => {
    const s = document.querySelector(sel)
    const n = (k) => Number(s.getAttribute(`data-${k}`))
    return {
      start: n('start'),
      end: n('end'),
      x0: n('x0'),
      x1: n('x1'),
      bars: [...s.querySelectorAll('.sat-row.sadeSati rect.raw')].map((r) => ({ phase: Number(/\bp(\d)\b/.exec(r.getAttribute('class') ?? '')?.[1] ?? 0), x: Number(r.getAttribute('x')), w: Number(r.getAttribute('width')) })),
    }
  }, tl)
  await pickView(ctx, 'Strands')
  await landed(ctx)
  const tOf = (x) => trad.start + ((x - trad.x0) / (trad.x1 - trad.x0)) * (trad.end - trad.start)
  const bars = trad.bars.map((b) => ({ phase: b.phase, a: tOf(b.x), b: b.w <= 1 ? tOf(b.x) : tOf(b.x + b.w) }))
  const bad = []
  for (const n of nums) {
    const under = bars.filter((b) => Math.min(b.b, n.b) > Math.max(b.a, n.a))
    if (under.length === 0 || under.some((b) => b.phase !== n.phase)) bad.push(`${n.text} (phase ${n.phase}, JD ${n.a.toFixed(2)}–${n.b.toFixed(2)}) over bars of phase ${under.map((b) => b.phase).join(', ') || 'none'}`)
  }
  for (const k of ticks.filter((x) => x.t > trad.start && x.t < trad.end))
    if (!bars.some((b) => b.phase === k.phase && Math.abs(b.a - k.t) < SEC)) bad.push(`the phase ${k.phase} tick at JD ${k.t.toFixed(5)}: no bar of its phase begins there`)
  ctx.check(
    bars.length > 0 && bad.length === 0,
    `T-EQ ${mode} · ${state}: the Śani lane's ${nums.length} Sāṛhe Sātī numerals (${nums.map((n) => `“${n.text}”`).join(', ')}) stand over the Traditional timeline's raw bars of their own phases, and its ${ticks.length} phase ticks where a bar of their phase begins, to the second (${bars.length} bars read)${bad.length ? `; not: ${bad.join('; ')}` : ''}`,
  )
}

/** What the drawing shows: marks by class, the instant line's x, the window's month count, the reference words. */
function readDrawing(svg) {
  const s = document.querySelector(svg)
  if (!s) return null
  const n = (sel) => s.querySelectorAll(sel).length
  const inst = s.querySelector('line.st-inst')
  return {
    stations: n('circle.st-stn'),
    strands: new Set([...s.querySelectorAll('path.st-sd, path.st-nc')].map((p) => p.getAttribute('data-g'))).size,
    vakra: n('path.st-vk'),
    nodes: n('path.st-nd'),
    contacts: n('circle.st-ct'),
    chips: n('text.st-chipt'),
    // a staff line or the preview line is drawn in pieces, broken around the texts: counted by its edge or its x
    lagnaStaff: n('line.st-sf-lagna'),
    moonEdges: new Set([...s.querySelectorAll('line.st-sf-mr')].map((l) => l.getAttribute('data-edge'))).size,
    kd: n('circle.st-kd'),
    kdOpen: n('circle.st-kd-open'),
    preview: new Set([...s.querySelectorAll('line.st-pv')].map((l) => l.getAttribute('x1'))).size,
    instX: inst ? Number(inst.getAttribute('x1')) : null,
    leaders: n('path.inst-leader'),
  }
}

/** The transit ring's labels as drawn (their text and place), the wheel's T-LINK reading. */
const transitRing = (ctx) =>
  ctx.page.evaluate((w) => [...document.querySelectorAll(`${w} .wheel-transit .wheel-body`)].map((g) => `${g.getAttribute('aria-label')} ${g.querySelector('text')?.getAttribute('x')},${g.querySelector('text')?.getAttribute('y')}`).join(' | '), WHEEL)

/** The Ledger companion's rows (body, kind, instant). */
const ledgerRows = (ctx) => ctx.page.evaluate((c) => [...document.querySelectorAll(`${c} .st-lrow`)].map((r) => ({ body: r.getAttribute('data-body'), kind: r.getAttribute('data-kind'), t: Number(r.getAttribute('data-t')), cur: r.classList.contains('cur') })), COMPANION)

/** The companion's segment. */
const companion = (ctx, name) => ctx.page.getByRole('radiogroup', { name: 'Companion' }).getByRole('radio', { name, exact: true }).click()

/** The companion's segment checked now (`Gocara` or `Ledger`). */
async function companionNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Companion' })
  for (const name of ['Gocara', 'Ledger']) if (await g.getByRole('radio', { name, exact: true }).isChecked()) return name
  return null
}

/** The wheel's transit ring moved off `ring0` (its labels' text and place): the transit chart of a new instant drawn. */
const ringMoved = (ctx, ring0) =>
  ctx.page.waitForFunction(([w, r0]) => [...document.querySelectorAll(`${w} .wheel-transit .wheel-body`)].map((g) => `${g.getAttribute('aria-label')} ${g.querySelector('text')?.getAttribute('x')},${g.querySelector('text')?.getAttribute('y')}`).join(' | ') !== r0, [WHEEL, ring0], { timeout: 20_000 })

/** The words the spoken list closes on for what the drawing leaves out (ruling C21). */
const LEFT_LEAD = 'Not drawn for want of room'

/**
 * What the drawing leaves out for want of room (ruling C21; IN-strands §7): the registry's left counts against the
 * words in the card's note (its text, or its title where a shorter rung stands), the drawing's name and the spoken
 * list, one item for each one counted; with nothing left out, none of them. Review 2: the note's rung is visible text
 * on the body's note line, one row above the drawing (it was a title-row note no width ever showed). Wave 4 (§9): the
 * note shows the titles' printed words, the name and the spoken list say them, so an item naming a contact at the
 * Moon's day range says its edge in words (no °′″); every other item reads alike in all three.
 */
async function leftOut(ctx) {
  const c = (await registry(ctx, ID)).counts
  const n = ['labelsLeft', 'stationLetters', 'chipsLeft', 'contactsLeft', 'staffLeft', 'laneLeft'].reduce((a, k) => a + (c[k] ?? 0), 0)
  const r = await ctx.page.evaluate(
    ([v, card, lead]) => {
      const note = document.querySelector(`${v} ${card} .st-left`)
      const line = document.querySelector(`${v} ${card} .st-note`)?.getBoundingClientRect()
      const body = document.querySelector(`${v} ${card} .st-body`)?.getBoundingClientRect()
      const nb = note?.getBoundingClientRect()
      return {
        note: note ? (note.getAttribute('title') ?? note.textContent.trim()) : null,
        shown: note?.textContent.trim() ?? null,
        // the rung drawn: a box on the line's one row, wholly above the drawing's mount
        seen: !!nb && !!line && !!body && nb.width > 0 && nb.height > 0 && line.height <= 18.5 && nb.bottom <= body.top + 0.5 && note.scrollWidth <= note.clientWidth + 0.5,
        name: document.querySelector(`${v} ${card} svg.inst-svg`)?.getAttribute('aria-label') ?? '',
        line: [...document.querySelectorAll(`${v} ${card} .inst-spoken li`)].map((l) => l.textContent.trim()).find((l) => l.startsWith(`${lead}: `)) ?? null,
      }
    },
    [VIEW, CARD, LEFT_LEAD],
  )
  const words = r.line === null ? null : r.line.replace(/\.$/, '')
  const list = (t) => (t === null ? [] : t.slice(LEFT_LEAD.length + 2).split('; '))
  const told = list(words)
  const noted = list(r.note)
  const items = told.length
  // item by item: alike, or the same contact at the Moon's range edge, printed in the note and said in the list
  const agree = noted.length === told.length && noted.every((x, i) => x === told[i] || (/day range at /.test(x) && /day range at /.test(told[i]) && !/[°′″]/.test(told[i])))
  const ok = n === 0 ? r.note === null && r.line === null && !r.name.includes(LEFT_LEAD) : items === n && agree && r.note?.startsWith(`${LEFT_LEAD}: `) && r.name.endsWith(`. ${words}`) && r.seen && !!r.shown
  return { n, items, ok, shown: r.shown, words }
}

/**
 * S14-A1's reading over the showing view: every leader of the strands' drawing and of the nakṣatra wheel, against every
 * label, chip and pill of its own drawing (a text's box, a knock-out chip, a BAV chip; the wheel's label boxes), 0.5 px
 * inside so a leader that ends on its own label's edge is not counted. The leaders are counted apart (review 1): the
 * strands' partner leaders (to a strand label, `sl-…`), the strands' others (stations, contacts), the wheel's.
 */
function leadersBehind([svg, wheel]) {
  const out = { partner: 0, strands: 0, wheel: 0, behind: [] }
  const enters = (p, q, b) => {
    const x0 = b.left + 0.5
    const x1 = b.right - 0.5
    const y0 = b.top + 0.5
    const y1 = b.bottom - 0.5
    if (x1 <= x0 || y1 <= y0) return false
    let t0 = 0
    let t1 = 1
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    for (const [pp, qq] of [
      [-dx, p[0] - x0],
      [dx, x1 - p[0]],
      [-dy, p[1] - y0],
      [dy, y1 - p[1]],
    ]) {
      if (pp === 0) {
        if (qq < 0) return false
        continue
      }
      const r = qq / pp
      if (pp < 0) t0 = Math.max(t0, r)
      else t1 = Math.min(t1, r)
      if (t0 > t1) return false
    }
    return t1 - t0 > 1e-6
  }
  const segs = (path) => {
    const len = path.getTotalLength()
    const pts = []
    for (let i = 0; i <= 24; i++) {
      const p = path.getPointAtLength((len * i) / 24)
      const m = path.getScreenCTM()
      pts.push([m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f])
    }
    return pts
  }
  for (const [root, leaderSel, boxSel] of [
    [document.querySelector(svg), 'path.inst-leader', 'text, rect.st-chip, rect.st-ko'],
    [document.querySelector(wheel), 'path.wheel-leader', 'text.wheel-label, .wheel-label text, g.wheel-hit'],
  ]) {
    if (!root) continue
    const boxes = [...root.querySelectorAll(boxSel)].filter((e) => e.getClientRects().length > 0).map((e) => ({ e, b: e.getBoundingClientRect() }))
    for (const l of root.querySelectorAll(leaderSel)) {
      if (root !== document.querySelector(svg)) out.wheel++
      else if ((l.getAttribute('data-for') ?? '').startsWith('sl-')) out.partner++
      else out.strands++
      const pts = segs(l)
      const own = l.closest('.wheel-body')
      for (const { e, b } of boxes) {
        if (own && own.contains(e)) continue
        for (let i = 0; i + 1 < pts.length; i++)
          if (enters(pts[i], pts[i + 1], b)) {
            out.behind.push(`${leaderSel} at (${pts[i][0].toFixed(1)}, ${pts[i][1].toFixed(1)}) enters “${(e.textContent ?? e.getAttribute('class') ?? '').trim().slice(0, 20)}”`)
            break
          }
      }
    }
  }
  return out
}

/**
 * The gutter rows whose sign name, house number and SAV come within 3 px of each other (IN-strands §3), as drawn: each
 * text's advance as the browser sets it (`getComputedTextLength` from its x and anchor; a glyph's box can run a tenth
 * of a px past its advance, which the 3 px rule does not count). Runs in the page.
 */
function gutterTight(svg) {
  const s = document.querySelector(svg)
  if (!s) return ['no drawing']
  const span = (t) => {
    const x = Number(t.getAttribute('x'))
    const w = t.getComputedTextLength()
    const a = t.getAttribute('text-anchor')
    const x0 = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x
    return [x0, x0 + w]
  }
  const drawn = (t) => [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('')
  const out = []
  for (const sign of s.querySelectorAll('text.st-gs')) {
    const at = `[data-sign="${sign.getAttribute('data-sign')}"]`
    const row = [sign, s.querySelector(`text.st-gh-n${at}`), s.querySelector(`text.st-gv${at}`)].filter((t) => t !== null)
    for (let i = 1; i < row.length; i++) {
      const gap = span(row[i])[0] - span(row[i - 1])[1]
      // a thousandth below 3 for float rounding: the layout sets the gap to 3 exactly where the room is short
      if (gap < 2.999) out.push(`“${drawn(row[i - 1])}” ${gap.toFixed(2)} px from “${drawn(row[i])}”`)
    }
  }
  return out
}

/**
 * The rule line as read: the words after `Rule` the fit ladder keeps, whether the Unverified Badge shows, and the tags'
 * visible words (IN-strands §8: the Badge never stands without `split at 4`; no `SS:` or `K:`). Runs in the page.
 */
function ruleRead([v, c]) {
  const r = document.querySelector(`${v} ${c} .inst-rule`)
  const w = r?.querySelector('.inst-rl-what')
  // the statement as printed: the folded line's title, else the line itself (the hidden words say its angles in words,
  // `0 degrees 50 minutes`, the kit's spokenAngles since 2026-12-13)
  const shown = w?.querySelector(':scope > span[aria-hidden]')?.textContent ?? ''
  const full = w?.getAttribute('title') ?? shown
  // the kit's title (ui/RuleLine.tsx): the whole rule, then `; tags: <words>` where the rung moved the tags there
  const cut = (t) => t.replace(/^Rule · /, '').split('; tags: ')
  // the width the statement and source need at the line's own font (400 10 px), set in a probe beside the line
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
  probe.className = 'inst-rl-what'
  r?.appendChild(probe)
  probe.textContent = cut(full)[0]
  const need = probe.getBoundingClientRect().width
  probe.remove()
  // the tags, badge and checks in the flow: a tag's kind words and the hidden `; checks:` are out of it (ruleRoom alike)
  const rest = [...(r?.children ?? [])].filter((e) => e !== w && !e.classList.contains('visually-hidden')).reduce((a, e) => a + e.getBoundingClientRect().width, 0)
  return {
    what: shown,
    full: full.replace(/^Rule · /, ''),
    rule: cut(full)[0],
    moved: cut(full)[1] ?? '',
    spoken: (w?.querySelector('.visually-hidden')?.textContent ?? '').replace(/^Rule · /, ''),
    spokenRule: cut(w?.querySelector('.visually-hidden')?.textContent ?? '')[0],
    title: (w?.getAttribute('title') ?? '').replace(/^Rule · /, ''),
    room: r?.clientWidth ?? 0,
    need,
    rest,
    badge: !!r?.querySelector('.inst-rl-badge') && r.querySelector('.inst-rl-badge').getClientRects().length > 0,
    tags: [...(r?.querySelectorAll('.inst-tag, .inst-rl-badge') ?? [])].map((t) => t.textContent.trim()),
  }
}

/**
 * The body's note line and its Unverified keys as drawn (IN-strands §7, §8; SCOPE C118): each key's words, its Badge's
 * word and its drawn left neighbour (the key's own words, the gap between their inks), whether the key stands inside the
 * line, the keys' room from the note's words and from the line's end; whether the rule line carries a Badge. Then the
 * keys' widths in both forms under both zone settings, at the line's own fonts (the keys cloned beside it: the split's,
 * `Sāṛhe Sātī: degree window` and `Kaṇṭaka: from Lagna`, then the zone names alone), against the line's width less the
 * note's least rung (`+99`) and the gap before the keys. Runs in the page.
 */
function noteKeys([v, c]) {
  const line = document.querySelector(`${v} ${c} .st-note`)
  if (!line) return null
  const lr = line.getBoundingClientRect()
  const keys = [...line.querySelectorAll('.st-ukey')].map((k) => {
    const b = k.querySelector('.badge')
    // the key's words: its text before the Badge, their ink's box (a range over them)
    const r = document.createRange()
    r.selectNodeContents(k)
    if (b) r.setEndBefore(b)
    const wr = r.getBoundingClientRect()
    const kr = k.getBoundingClientRect()
    const br = b?.getBoundingClientRect()
    const cs = b ? getComputedStyle(b) : null
    // the same words set as one run of text in the line, so a space the drawing lost shows as a narrower key (review 1
    // of the freeze pass: each IAST run a flex item of its own, `Sāṛhe Sātī:degree window` lost its space)
    const run = document.createElement('span')
    run.style.cssText = 'position:absolute;visibility:hidden;white-space:pre'
    run.textContent = r.toString()
    line.append(run)
    const runW = run.getBoundingClientRect().width
    run.remove()
    return {
      words: r.toString().trim(),
      // the drawn words' width against the run's
      lost: Math.abs(wr.width - runW),
      badge: b?.textContent?.trim() ?? null,
      unverified: !!b?.classList.contains('badge-unverified'),
      title: k.getAttribute('title') ?? '',
      // the Badge's left neighbour is the key's words, 4 px from their ink, on the same line
      gap: br ? br.left - wr.right : NaN,
      mid: br ? Math.abs((br.top + br.bottom) / 2 - (wr.top + wr.bottom) / 2) : NaN,
      inLine: kr.left >= lr.left - 0.5 && kr.right <= lr.right + 0.5 && kr.top >= lr.top - 0.5 && kr.bottom <= lr.bottom + 0.5,
      size: cs ? parseFloat(cs.fontSize) : 0,
      h: br?.height ?? 0,
    }
  })
  const group = line.querySelector('.st-ukeys')?.getBoundingClientRect() ?? null
  const note = line.querySelector('.st-left')?.getBoundingClientRect() ?? null
  const gap = parseFloat(getComputedStyle(line).columnGap) || 0
  // the forms' widths: the keys cloned into a hidden group beside the line's own
  const probe = (words) => {
    const g = document.createElement('span')
    g.className = 'st-ukeys'
    g.style.cssText = 'position:absolute;visibility:hidden'
    for (const t of words) {
      const k = document.createElement('span')
      k.className = 'st-ukey'
      const b = document.createElement('span')
      b.className = 'badge badge-unverified'
      b.textContent = 'Unverified'
      k.append(t, b)
      g.append(k)
    }
    line.append(g)
    const wd = g.getBoundingClientRect().width
    g.remove()
    return wd
  }
  const plus = document.createElement('span')
  plus.style.cssText = 'position:absolute;visibility:hidden'
  plus.textContent = '+99'
  line.append(plus)
  const least = plus.getBoundingClientRect().width
  plus.remove()
  return {
    h: lr.height,
    w: line.clientWidth,
    keys,
    // from the line's end to the keys' end, and from the note's words to the keys
    end: group ? lr.right - group.right : null,
    clear: group && note ? group.left - note.right : null,
    full: probe(['BAV split at 4', 'Sāṛhe Sātī: degree window', 'Kaṇṭaka: from Lagna']),
    short: probe(['BAV split at 4', 'Sāṛhe Sātī', 'Kaṇṭaka']),
    room: line.clientWidth - least - gap,
    ruleBadge: [...document.querySelectorAll(`${v} ${c} .inst-rule .inst-rl-badge`)].filter((e) => e.getClientRects().length > 0).length,
  }
}

/**
 * A transit setting (`transits.<…>`) through Settings, as a user sets it: the row found by its label's words, the
 * option by its value, waited for in the stored settings (up to 3 s; a check fails, naming what is stored, when they
 * never say it), then back to the chart tab. The open charts are recomputed under it (AppShell).
 */
async function setTransitSetting(ctx, words, key, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill(words)
  const row = page.locator(`.view-settings .st-row[data-key="calc.${key}"]`).filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  const stored = () => page.evaluate(async (path) => path.reduce((o, k) => o?.[k], (await window.jyotish.getSettings()).value.calc), key.split('.'))
  let got = await stored()
  for (let t = 0; t < 30 && got !== value; t += 1) {
    await page.waitForTimeout(100)
    got = await stored()
  }
  if (got !== value) ctx.check(false, `Settings: ${key} set to ${value} is stored (${got ?? 'unreadable'} after 3 s)`)
  await find.fill('')
  await ctx.toWorkspace()
}

/**
 * The rule line's fit against its forms (IN-strands §8; the kit's ladder, kit/rule.ts): the drawn words after `Rule · `
 * (null: `Rule` alone); the width each form in `forms` needs as `Rule · <form>` at the line's own fonts (the drawn
 * span cloned beside it, `Rule` at 500); the tags the rung draws that may move to the title (no Unverified Badge),
 * and the room those tags take with their margins and gaps, which a rung with every tag moved gives the statement.
 * Runs in the page.
 */
function ruleForms([sel, forms]) {
  const line = document.querySelector(`${sel} .inst-rule`)
  const what = line?.querySelector('.inst-rl-what')
  const drawn = what?.querySelector(':scope > [aria-hidden="true"]')
  if (!line || !what || !drawn) return null
  const px = (v) => parseFloat(v) || 0
  const need = forms.map((f) => {
    const probe = drawn.cloneNode(false)
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    probe.append(drawn.querySelector('b.inst-rl-k').cloneNode(true), ` · ${f}`)
    what.appendChild(probe)
    const w = probe.getBoundingClientRect().width
    probe.remove()
    return w
  })
  const tags = [...line.children].filter((e) => e.classList.contains('inst-tag'))
  const gap = px(getComputedStyle(line).columnGap)
  const freed = tags.reduce((a, e) => {
    const s = getComputedStyle(e)
    return a + e.getBoundingClientRect().width + px(s.marginLeft) + px(s.marginRight) + gap
  }, 0)
  const text = drawn.textContent ?? ''
  return { what: text === 'Rule' ? null : text.replace(/^Rule · /, ''), need, tags: tags.length, freed }
}

/**
 * Each BAV chip against the band of the sign it gives (IN-strands §4): its knock-out chip inside a main-band rect of
 * `data-sign`, retrograde re-entries counted. Runs in the page.
 */
function chipBands(svg) {
  const s = document.querySelector(svg)
  const num = (e, a) => Number(e.getAttribute(a))
  const bands = [...s.querySelectorAll('rect.st-band:not(.st-gh)')].map((r) => ({ sign: r.getAttribute('data-sign'), y0: num(r, 'y'), y1: num(r, 'y') + num(r, 'height') }))
  const rects = [...s.querySelectorAll('rect.st-chip')].map((r) => ({ x0: num(r, 'x'), y0: num(r, 'y'), x1: num(r, 'x') + num(r, 'width'), y1: num(r, 'y') + num(r, 'height') }))
  const out = { chips: 0, retro: 0, bad: [] }
  for (const t of s.querySelectorAll('text.st-chipt')) {
    out.chips++
    const title = t.querySelector('title')?.textContent ?? ''
    if (/, moving back:/.test(title)) out.retro++
    const x = num(t, 'x')
    const y = num(t, 'y') - 3.6
    const r = rects.find((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1)
    const sign = t.getAttribute('data-sign')
    if (!r || !bands.some((b) => b.sign === sign && r.y0 >= b.y0 - 0.01 && r.y1 <= b.y1 + 0.01)) out.bad.push(`${t.getAttribute('data-g')} ${t.textContent} (${title.slice(0, 60)})`)
  }
  return out
}

/**
 * The contact rings and their numerals as drawn: groups with no numeral, and their rings' titles; and the numerals set
 * beside their rings with a staff line between the numeral's box and its nearest ring's near edge (IN-strands §4: a
 * line through one of the group's rings is the group's own). Runs in the page.
 */
function contactsRead(svg) {
  const s = document.querySelector(svg)
  const num = (e, a) => Number(e.getAttribute(a))
  const rings = [...s.querySelectorAll('circle.st-ct')]
  const nums = [...s.querySelectorAll('text.st-ctt')]
  const grps = [...new Set(rings.map((c) => c.getAttribute('data-grp')))]
  const bare = grps.filter((g) => !nums.some((t) => t.getAttribute('data-grp') === g))
  const staffYs = [...new Set([...s.querySelectorAll('line.st-sf')].map((l) => num(l, 'y1')))]
  const across = []
  for (const t of nums) {
    if (t.getAttribute('data-lead') === '1' || t.getAttribute('data-band') === '1') continue
    const own = rings.filter((c) => c.getAttribute('data-grp') === t.getAttribute('data-grp')).map((c) => ({ cx: num(c, 'cx'), cy: num(c, 'cy'), r: num(c, 'r') }))
    const b = t.getBBox()
    const d = (c) => Math.hypot(Math.max(b.x - c.cx, 0, c.cx - b.x - b.width), Math.max(b.y - c.cy, 0, c.cy - b.y - b.height))
    const near = own.reduce((a, c) => (d(c) < d(a) ? c : a))
    const ys = staffYs.filter((y) => !own.some((c) => Math.abs(c.cy - y) < 0.5))
    const hit = ys.filter((y) => (b.y + b.height <= near.cy && y > b.y + b.height && y < near.cy - near.r) || (b.y >= near.cy && y < b.y && y > near.cy + near.r))
    if (hit.length) across.push(`${t.textContent} at y ${b.y.toFixed(1)}–${(b.y + b.height).toFixed(1)}, its ring at ${near.cy.toFixed(1)}, the line at ${hit.map((y) => y.toFixed(1)).join(' ')}`)
  }
  return {
    rings: rings.length,
    grps: grps.length,
    nums: nums.length,
    bare: bare.length,
    bareTitles: rings.filter((c) => bare.includes(c.getAttribute('data-grp'))).map((c) => ({ pass: c.getAttribute('data-pass'), title: c.querySelector('title')?.textContent ?? '' })),
    texts: nums.map((t) => t.textContent).join(' | '),
    across,
    // the nodes' contacts' words (IN-strands §4: a node's mean motion is retrograde, so its words never say it)
    nodeTitles: rings.filter((c) => /^(Ra|Ke)$/.test(c.getAttribute('data-g') ?? '')).map((c) => c.querySelector('title')?.textContent ?? ''),
  }
}

/**
 * Under an unknown time (review 2): every strand stretch named; a group with no free slot is counted (`contactsLeft`),
 * its pass in its rings' titles, and no numeral stands across a staff line from its ring (review 3, IN-strands §4: the
 * 24 Aug state's Guru pass 3 sits on the Moon range's lower edge at 1280, the far edge 11 px above it and Ketu's strand
 * below; the band cannot hold the digits' ink 2 px clear of both edges, so it is counted, not set across the far edge;
 * the e2e's instant is today's, so the crowding moves). Review 2 had every contact numbered at 1440; since review 1 of
 * wave 3 a slot within 2 em of another text on its baseline is not free (IN-strands §4), so at 1440 too a group set
 * between two texts is counted: Ketu's pass 1 at the Moon range's upper edge, 2027-01-05, between Guru's `R` and its
 * pass `2` 5.6 and 10.3 px off in the unit test's window (`R 1 2` read as one run).
 */
async function unknownMarks(ctx, label) {
  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
  ]) {
    await ctx.setWindow(w, h)
    await landed(ctx)
    const ct = await ctx.page.evaluate(contactsRead, SVG)
    const e = await registry(ctx, ID)
    const left = e.counts.contactsLeft ?? 0
    const titled = ct.bareTitles.every((r) => new RegExp(`pass ${r.pass}\\b`).test(r.title))
    ctx.check(
      ct.rings > 0 && (e.counts.labelsLeft ?? 0) === 0 && ct.bare === left && titled && ct.across.length === 0,
      `${label} at ${w}: every strand stretch named (labels left ${e.counts.labelsLeft ?? 0}); ${ct.rings} rings in ${ct.grps} groups, ${ct.nums} numerals (${ct.texts}), ${ct.bare} unnumbered = contactsLeft ${left}${ct.bare ? `, its pass in its ring's title (${titled}: ${ct.bareTitles.map((r) => r.title).join('; ')})` : ''}; across a staff line: ${ct.across.length ? ct.across.join('; ') : 'none'}`,
    )
    const lo = await leftOut(ctx)
    ctx.check(lo.ok, `${label} at ${w} (ruling C21): ${lo.n} ${lo.n === 1 ? 'mark' : 'marks'} left out for want of room, ${lo.items} named in the body's note line, the drawing's name and the spoken list${lo.words ? ` (the note line shows “${lo.shown}”; “${lo.words}”)` : ''}`)
  }
}

/**
 * The card's figures under Devanagari numerals (INSTRUMENTS §1.10, SCOPE C23), read in the page: each text node (the
 * drawing's, the rule line's and the note line's, those a screen reader hears included), read in its element's whole
 * text (a citation's work and verse stand in two runs of their scripts, `Phaladīpikā` tagged sa-Latn), and each title
 * and accessible name; how many hold Devanagari digits, those with a Latin digit outside a citation (`Phaladīpikā 26`,
 * kept as printed by the shared `citedNumerals`), each named by its words about the first such digit, and the axis
 * scale as drawn.
 */
function cardFigures(card) {
  const root = document.querySelector(card)
  if (!root) return null
  const latin = new Set()
  let deva = 0
  const look = (t) => {
    if (/[\u0966-\u096F]/.test(t)) deva += 1
    const bare = t.replace(/Phaladīpikā \d+(?:\.\d+)*/g, 'Phaladīpikā ·')
    const at = bare.search(/[0-9]/)
    if (at >= 0) latin.add(bare.slice(Math.max(0, at - 60), at + 30).trim())
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim()) look(n.parentElement?.textContent ?? n.textContent)
  for (const el of [root, ...root.querySelectorAll('*')]) for (const a of ['title', 'aria-label', 'aria-valuetext']) if (el.getAttribute(a)) look(el.getAttribute(a))
  // the axis scale: the axis text titled as the plot's vertical scale, its own words without the title
  const scale = [...root.querySelectorAll('text.st-ax')].find((t) => t.querySelector('title')?.textContent?.startsWith('The plot’s vertical scale'))
  return { deva, latin: [...latin], scale: scale ? [...scale.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('') : null }
}

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)

  await ctx.step('Gocara Strands: Traditional stays the default (T-TRAD); Strands by the segment; the row’s sizes', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await ctx.openTab('Transits')
    await page.locator(VIEW).waitFor()
    const first = await viewNow(ctx)
    ctx.check(first === 'Traditional' && !(await page.locator(`${VIEW} ${CARD}`).count()) && (await page.locator(`${VIEW} table.gt`).count()) === 1, `a new chart's Transit view opens on Traditional: the shipped view, no strands card (${first})`)
    const order = await page.getByRole('radiogroup', { name: 'Transit view' }).getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    ctx.check(order.join(' · ') === 'Traditional · Strands', `the view bar's segment reads ${order.join(' · ')}`)
    // the companion is the shipped wheel (its figure: the panel itself is the 450 px column's in Strands, IN-strands §2,
    // where Traditional's shares the row with the D1), under the same panel title
    const panelName = () => page.evaluate((w) => (document.querySelector(w)?.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((i) => document.getElementById(i)?.textContent?.trim() ?? '').join(' '), WHEEL)
    const tradName = await panelName()
    const record = await traditionManifest(ctx, 'capture', { companion: `${WHEEL} figure.wheel`, instrument: null })
    await pickView(ctx, 'Strands')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await landed(ctx)
    await traditionManifest(ctx, 'assert', { companion: `${WHEEL} figure.wheel`, instrument: `${VIEW} ${CARD}` }, record)
    const strandsName = await panelName()
    ctx.check(tradName !== '' && strandsName === tradName, `T-TRAD: the wheel's panel is named as in Traditional (“${strandsName}”)`)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await landed(ctx)
      const box = await page.evaluate(
        ([v, c, wheel, comp]) => {
          const card = document.querySelector(`${v} ${c}`)
          const r = card.getBoundingClientRect()
          const wsEl = document.querySelector('.tab-panel:not([style*="none"]) .workspace') ?? document.querySelector('.workspace')
          const ws = wsEl.getBoundingClientRect()
          // the workspace's visible area: its box less its borders, inside the window (the time bar is below it)
          const top = Math.max(0, ws.top + wsEl.clientTop)
          const bottom = Math.min(innerHeight, ws.top + wsEl.clientTop + wsEl.clientHeight)
          const col = document.querySelector(`${v} .tr-st-col`).getBoundingClientRect()
          const wb = document.querySelector(`${wheel} svg.wheel-svg`).getBoundingClientRect()
          const rows = [...document.querySelectorAll(`${comp} table.gt tbody tr[data-body]`)].map((tr) => {
            const b = tr.getBoundingClientRect()
            return { body: tr.getAttribute('data-body'), whole: b.height > 0 && b.top >= top - 0.5 && b.bottom <= bottom + 0.5 }
          })
          const shown = [...new Set([...document.querySelectorAll(`${v} ${c} svg.inst-svg path.st-sd, ${v} ${c} svg.inst-svg path.st-nc`)].map((pth) => pth.getAttribute('data-g')))]
          return {
            h: r.height,
            minW: Number(card.getAttribute('data-min-w')),
            w: r.width,
            col: col.width,
            // the wheel's part in the visible area, as a share of its height
            wheel: wb.height > 0 ? Math.max(0, Math.min(bottom, wb.bottom) - Math.max(top, wb.top)) / wb.height : 0,
            rows,
            shown,
            over: document.querySelector(v).scrollWidth - document.querySelector(v).clientWidth,
          }
        },
        [VIEW, CARD, WHEEL, COMPANION],
      )
      ctx.check(box.h >= 449 && box.minW === 469 && box.w >= 469 && box.col === 450 && box.over <= 0, `at ${w} × ${h} the card is ${box.w.toFixed(0)} × ${box.h.toFixed(0)} px (≥ 449 tall, least width ${box.minW}), the column ${box.col} px, no sideways overflow (${box.over})`)
      const hidden = box.rows.filter((x) => !x.whole).map((x) => x.body)
      ctx.check(
        box.rows.length === 9 && box.shown.length === 4 && box.shown.every((g) => box.rows.some((x) => x.body === g && x.whole)) && hidden.length === 0 && box.wheel >= 1 / 3,
        `T-TRAD at ${w} × ${h}: all ${box.rows.length} gocara rows stand whole in the workspace's visible area, the shown strands' (${box.shown.join(' ')}) among them${hidden.length ? ` (not: ${hidden.join(' ')})` : ''}; the nakṣatra wheel ${(box.wheel * 100).toFixed(0)} % in view (≥ 33 %)`,
      )
      const refGroup = page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`)
      // the visible key: at 1280 the short key (aria-hidden), its word in a visually hidden span for the radio's name
      const ref = await refGroup.getByRole('radio').evaluateAll((rs) =>
        rs.map((r) => {
          const l = r.closest('label')
          return (l?.querySelector('[aria-hidden="true"]') ?? l)?.textContent?.trim() ?? ''
        }),
      )
      ctx.check(ref.join(' · ') === (w === 1280 ? 'Mo · As · Ar' : 'Candra · Lagna · Meṣa'), `at ${w} the Ref keys read ${ref.join(' · ')} (R16)`)
      // review 2 of wave 3 (IN-strands §7): each Ref radio is named by its word at both widths (at 1280 it was `Mo`)
      const refNames = []
      for (const name of ['Candra', 'Lagna', 'Meṣa']) refNames.push(await refGroup.getByRole('radio', { name, exact: true }).count())
      ctx.check(refNames.every((n) => n === 1), `at ${w} the Ref radios are named Candra, Lagna and Meṣa (${refNames.join(' ')} of each)`)
      // SCOPE C118 (IN-strands §8): the rule line carries no Unverified Badge, and its statement names the split at 4
      // (review 2: the 1280 line read `Rule [Unverified]`)
      const rl = await page.evaluate(ruleRead, [VIEW, CARD])
      ctx.check(!rl.badge && /split at 4/.test(rl.what) && !rl.tags.some((t) => /(^|\s)(SS|K):|Unverified/.test(t)), `at ${w} the rule line reads “${rl.what}” with no Unverified Badge (${rl.badge}), the split at 4 named; tags ${rl.tags.join(' | ')}`)
      // the split's Badge stands beside drawn words of its own at the note line's end, its words before it on its line
      // (SCOPE C118): wave 5 drew it on the rule line after the citation (1512, 1600, 1728) or after `BAV width split at
      // 4` (1366, 1440), words not its own
      const nk = await page.evaluate(noteKeys, [VIEW, CARD])
      const k0 = nk?.keys[0]
      ctx.check(
        !!nk &&
          nk.ruleBadge === 0 &&
          nk.keys.length === 1 &&
          k0.words === 'BAV split at 4' &&
          k0.badge === 'Unverified' &&
          k0.unverified &&
          /^A convention, unverified: the strand widths split the BAV at 4/.test(k0.title) &&
          k0.gap >= 3.5 &&
          k0.gap <= 6 &&
          k0.mid <= 1.5 &&
          k0.inLine &&
          k0.size >= 10 &&
          k0.h <= 18 &&
          nk.h <= 18.5 &&
          nk.end <= 0.5 &&
          (nk.clear === null || nk.clear >= 6),
        `at ${w} the note line (${nk?.w} px, ${nk?.h} px tall) ends with the key “${k0?.words} ${k0?.badge}” (title “${k0?.title.slice(0, 48)}…”): the Badge ${k0?.gap?.toFixed(1)} px after its words, their middles ${k0?.mid?.toFixed(1)} px apart, inside the line ${k0?.inLine}, ${k0?.size} px, ${k0?.h} px tall; ${nk?.end?.toFixed(1)} px from the line's end, ${nk?.clear === null ? 'no note' : `${nk?.clear?.toFixed(1)} px from the note`}; Badges on the rule line ${nk?.ruleBadge}`,
      )
      // under both zone settings (the degree window, Kaṇṭaka from the Lagna) the three keys and the note's least rung fit
      // the line on one row: in full words at 1440, the zone names alone at 1280 (IN-strands §8; the line is the plot's
      // top, so a second row would cover the drawing)
      ctx.check(
        !!nk && (w === 1280 ? nk.short <= nk.room && nk.full > nk.room : nk.full <= nk.room),
        `at ${w} the three keys take ${nk?.full.toFixed(1)} px in full words and ${nk?.short.toFixed(1)} px with the zone names alone, against ${nk?.room.toFixed(1)} px (the line less \`+99\` and the gap): ${w === 1280 ? 'the short form fits, the full one does not' : 'the full form fits'}`,
      )
      // review 3 (IN-strands §8): where the line folds, its title holds the whole rule with its source; the line's room
      // against the width the full statement and source alone need (400 10 px)
      // the kit's title since wave 3: the whole rule, then `; tags: <words>` for the tags its rung moved there
      ctx.check(rl.rule.endsWith('Phaladīpikā 26 (gocara)') && rl.spoken.startsWith('Longitude ↑ · centred on natal ') && rl.spokenRule.endsWith('Phaladīpikā 26 (gocara)') && (rl.what.replace(/^Rule · /, '') === rl.full || rl.title === rl.full), `at ${w} the whole rule stands in the line's title where it folds (“${rl.title.slice(0, 60)}…”${rl.moved ? `, the moved tags “${rl.moved.slice(0, 50)}…” after it` : ''}), and whole in its spoken words (“${rl.spoken.slice(0, 70)}…”): the line ${rl.room.toFixed(0)} px, the statement and source alone ${rl.need.toFixed(0)} px, the tags and checks ${rl.rest.toFixed(0)} px`)
      // review 3: the axis's first label names its year (a January's own, else a year after the month)
      const ax = await page.evaluate((sv) => {
        // a label's own words: its text nodes, not its <title> (the date it names)
        const own = (t) => [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join('')
        const ts = [...document.querySelectorAll(`${sv} text.st-ax, ${sv} text.st-axy`)].map((t) => ({ text: own(t), x: t.getBBox().x, year: t.classList.contains('st-axy') })).filter((t) => !/=/.test(t.text))
        ts.sort((a, b) => a.x - b.x)
        return ts.slice(0, 2)
      }, SVG)
      // the first label a January's year, or the year set after the first month (both `st-axy`, 500)
      const named = [ax[0], ax[1]].some((a) => a?.year === true && /^20\d\d$/.test(a.text))
      ctx.check(named, `at ${w} the axis's first label names its year (${ax.map((a) => `${a.text}${a.year ? ' (st-axy)' : ''}`).join(' ')})`)
      // review 2 (IN-strands §3): every January's tick (the axis's 6 px ticks) whose year fits before the plot's end
      // carries its year at the tick, 500 (`Oct 2026` once took the 2027 label's place)
      const jan = await page.evaluate((sv) => {
        const s = document.querySelector(sv)
        const W = s.viewBox.baseVal.width || s.getBoundingClientRect().width
        const years = [...s.querySelectorAll('text.st-axy')].map((t) => ({ x: Number(t.getAttribute('x')), text: [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join(''), w: t.getBBox().width }))
        // the axis's ticks: vertical, from the axis line (where its 4 px month ticks start)
        const vert = [...s.querySelectorAll('line.inst-fu')].map((l) => ['x1', 'y1', 'x2', 'y2'].map((a) => Number(l.getAttribute(a)))).filter(([x1, , x2]) => x1 === x2)
        const axisY = vert.find(([, y1, , y2]) => Math.abs(y2 - y1 - 4) < 0.01)?.[1]
        const ticks = vert.filter(([, y1, , y2]) => y1 === axisY && Math.abs(y2 - y1 - 6) < 0.01).map(([x1]) => x1)
        // the year's width at the tick: a label of four figures (the widest year a fitted one has)
        const fw = Math.max(0, ...years.map((y) => y.w))
        return { ticks: ticks.length, missing: ticks.filter((x) => x + 2 + fw <= W - 1 && !years.some((y) => Math.abs(y.x - (x + 2)) < 0.02 && /^\S{4}$/.test(y.text))).map((x) => x.toFixed(1)), years: years.map((y) => y.text) }
      }, SVG)
      ctx.check(jan.ticks > 0 && jan.missing.length === 0, `at ${w} each of the window's ${jan.ticks} Januaries is labelled with its year (${jan.years.join(' ')})${jan.missing.length ? `; unlabelled at x ${jan.missing.join(', ')}` : ''}`)
    }
    // review 3: the view segment keeps its place when the view changes (the zoom stands before it)
    const segAt = async () => (await page.getByRole('radiogroup', { name: 'Transit view' }).boundingBox())?.x ?? NaN
    const segStrands = await segAt()
    await pickView(ctx, 'Traditional')
    await page.locator(`${VIEW} table.gt`).first().waitFor()
    const segTrad = await segAt()
    await pickView(ctx, 'Strands')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await landed(ctx)
    ctx.check(Math.abs(segStrands - segTrad) < 0.5, `the Transit view segment stands at x ${segTrad.toFixed(1)} in Traditional and ${segStrands.toFixed(1)} in Strands (the zoom before it)`)
    // review 1 (T-TRAD, INSTRUMENTS §1.14): collapsing the card leaves the companion column as it was; the collapse is
    // kept over a view switch and over Traditional ⇄ Strands (the card unmounted between); expanded again, the strands
    // are drawn
    const COL = { companion: `${VIEW} .tr-st-col`, instrument: `${VIEW} ${CARD}` }
    const colRec = await traditionManifest(ctx, 'capture', COL)
    await page.locator(`${VIEW} ${CARD} button.inst-col`).click()
    await traditionManifest(ctx, 'assert', COL, colRec)
    const collapsed = () => page.evaluate((c) => document.querySelector(c)?.classList.contains('inst-collapsed') ?? null, `${VIEW} ${CARD}`)
    await ctx.openTab('Overview')
    await ctx.openTab('Transits')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    const keptSwitch = await collapsed()
    await pickView(ctx, 'Traditional')
    await page.locator(`${VIEW} table.gt`).first().waitFor()
    await pickView(ctx, 'Strands')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    const keptView = await collapsed()
    await page.locator(`${VIEW} ${CARD} button.inst-col`).click()
    await landed(ctx)
    const drawn = await page.locator(`${SVG} path.st-sd`).count()
    ctx.check(keptSwitch === true && keptView === true && drawn > 0, `T-TRAD: the collapsed card stays collapsed over a view switch (${keptSwitch}) and over Traditional ⇄ Strands (${keptView}); expanded again, ${drawn} strand paths are drawn`)
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Gocara Strands: T-COUNT with the companion’s Ledger, every contact numbered; T-EQ by value against the Traditional view’s ledger and gocara tables; a Ledger row moves the instant; [ and ] step events', async () => {
    await toStrands(ctx, REF)
    await companion(ctx, 'Ledger')
    const rows = await ledgerRows(ctx)
    // review 2: each Ledger row is a button inside a listitem of the list (never a button with the listitem role)
    const roles = await page.evaluate((c) => {
      const list = document.querySelector(`${c} [role="list"]`)
      const kids = list ? [...list.children] : []
      return { items: kids.filter((k) => k.getAttribute('role') === 'listitem' && k.querySelector(':scope > button.st-lrow')).length, kids: kids.length, roleOnButton: document.querySelectorAll(`${c} button[role]`).length }
    }, COMPANION)
    ctx.check(roles.items === rows.length && roles.kids === rows.length && roles.roleOnButton === 0, `the Ledger list holds ${roles.items} listitems of ${roles.kids} children, each a row button (${rows.length} rows); no button carries a role (${roles.roleOnButton})`)
    const d = await page.evaluate(readDrawing, SVG)
    const e = await registry(ctx, ID)
    const stationRows = rows.filter((r) => r.kind === 'station').length
    const signRows = rows.filter((r) => r.kind === 'sign').length
    ctx.check(rows.length > 0 && e.counts.stations === stationRows && d.stations === stationRows && e.counts.crossings === signRows, `T-COUNT: ${d.stations} station circles (${e.counts.stations} counted) = ${stationRows} Ledger stations; ${e.counts.crossings} sign crossings = ${signRows} Ledger rows`)
    ctx.check(d.strands === 4 && d.nodes > 0 && d.vakra > 0, `the default strands Sa, Ju, Ra, Ke (${d.strands}), the nodes' hairlines (${d.nodes}), the vakra dashes (${d.vakra})`)
    // every contact ring numbered by its pass: each ring's group has its numeral (IN-strands §4)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await landed(ctx)
      const ct = await page.evaluate(contactsRead, SVG)
      ctx.check(ct.rings > 0 && ct.nums === ct.grps && ct.bare === 0, `at ${w}: ${ct.rings} contact rings in ${ct.grps} groups, ${ct.nums} numerals (${ct.texts}), none unnumbered (${ct.bare})`)
      const vakraNode = ct.nodeTitles.filter((t) => /retrograde/.test(t))
      ctx.check(ct.nodeTitles.length > 0 && vakraNode.length === 0, `at ${w} the nodes' ${ct.nodeTitles.length} contacts are worded against their mean motion, none “retrograde”${vakraNode.length ? ` (not: ${vakraNode.slice(0, 2).join('; ')})` : ` (“${ct.nodeTitles[0] ?? ''}”)`}`)
      // T-EQ (review 2): each BAV chip stands in the band of the sign it gives, a retrograde re-entry's too
      const cb = await page.evaluate(chipBands, SVG)
      ctx.check(cb.chips > 0 && cb.bad.length === 0, `T-EQ at ${w}: ${cb.chips} BAV chips (${cb.retro} at retrograde re-entries) each inside the band of the sign it gives${cb.bad.length ? ` (not: ${cb.bad.slice(0, 3).join('; ')})` : ''}`)
      const lo = await leftOut(ctx)
      ctx.check(lo.ok, `at ${w} (ruling C21): ${lo.n} ${lo.n === 1 ? 'mark' : 'marks'} left out for want of room, ${lo.items} named in the body's note line, the drawing's name and the spoken list${lo.words ? ` (the note line shows “${lo.shown}”; “${lo.words}”)` : ''}`)
    }
    await ctx.setWindow(1440, 900)
    await landed(ctx)
    // T-EQ by value: the drawn station circles and BAV chips (sign entries) against the Traditional view's own ledger
    // table (the engine's ledger asked for another window), then each chip's BAV against the gocara table's BAV cell
    const drawn = await page.evaluate((sv) => {
      const s = document.querySelector(sv)
      return {
        stations: [...s.querySelectorAll('circle.st-stn')].map((c) => ({ g: c.getAttribute('data-g'), t: Number(c.getAttribute('data-t')) })),
        chips: [...s.querySelectorAll('text.st-chipt')].map((c) => ({ g: c.getAttribute('data-g'), t: Number(c.getAttribute('data-t')), bav: Number(c.getAttribute('data-bav')) })),
      }
    }, SVG)
    await pickView(ctx, 'Traditional')
    await page.locator(`${VIEW} table.ev-t tr[data-jd]`).first().waitFor({ timeout: 30_000 })
    const trad = await page.evaluate((v) => {
      const t = document.querySelector(`${v} table.ev-t`)
      return { start: Number(t.getAttribute('data-start')), end: Number(t.getAttribute('data-end')), rows: [...t.querySelectorAll('tr[data-jd]')].map((r) => ({ g: r.getAttribute('data-body'), kind: r.getAttribute('data-kind'), t: Number(r.getAttribute('data-jd')) })) }
    }, VIEW)
    const miss = []
    let compared = 0
    for (const [list, kind] of [
      [drawn.stations, 'station'],
      [drawn.chips, 'sign'],
    ])
      for (const x of list) {
        if (x.t < trad.start || x.t >= trad.end) continue
        compared++
        if (!trad.rows.some((r) => r.g === x.g && r.kind === kind && Math.abs(r.t - x.t) * 86400 < 1)) miss.push(`${x.g} ${kind} JD ${x.t}`)
      }
    ctx.check(compared >= 4 && miss.length === 0, `T-EQ: ${compared} drawn stations and sign entries inside the Traditional ledger's window, each at a ledger row's instant within 1 s${miss.length ? ` (missing: ${miss.slice(0, 4).join('; ')})` : ''}`)
    await pickView(ctx, 'Strands')
    await landed(ctx)
    const bavMiss = []
    // the first, a middle and the last chip; the gocara table read once it has settled on the new instant
    const chips = [...new Set([0, Math.floor(drawn.chips.length / 2), drawn.chips.length - 1])].map((i) => drawn.chips[i]).filter((c) => c !== undefined)
    const gtText = () => page.evaluate((cp) => (document.querySelector(`${cp}.stale`) ? null : (document.querySelector(`${cp} table.gt tbody`)?.textContent ?? null)), COMPANION)
    const gtSettled = async (not = null) => {
      let last = null
      for (let i = 0; i < 120; i++) {
        const now = await gtText()
        if (now !== null && now !== not && now === last) return now
        last = now
        await page.waitForTimeout(250)
      }
      return null
    }
    for (const c of chips) {
      await companion(ctx, 'Ledger')
      await page.locator(`${COMPANION} .st-lrow[data-t="${c.t}"]`).first().click()
      await companion(ctx, 'Gocara')
      const before = await gtSettled()
      await page.locator(`${SVG} [data-hit="plot"]`).focus()
      await page.keyboard.press('ArrowRight')
      await landed(ctx)
      await gtSettled(before)
      const cell = await page.evaluate(
        ([cp, g]) => {
          const t = document.querySelector(`${cp} table.gt`)
          const i = [...t.querySelectorAll('thead th')].findIndex((th) => th.textContent.trim() === 'BAV')
          const row = t.querySelector(`tbody tr[data-body="${g}"]`)
          return i < 0 || !row ? null : row.children[i]?.textContent?.trim()
        },
        [COMPANION, c.g],
      )
      if (cell !== String(c.bav)) bavMiss.push(`${c.g} JD ${c.t}: chip ${c.bav}, table ${cell}`)
    }
    ctx.check(chips.length > 0 && bavMiss.length === 0, `T-EQ: ${chips.length} BAV chips each = the gocara table's BAV cell of its graha a day after its entry${bavMiss.length ? ` (${bavMiss.join('; ')})` : ''}`)
    await page.keyboard.press('n')
    await landed(ctx)
    await companion(ctx, 'Ledger')
    // a Ledger row moves the instant to its event: the instant line at x(jdUt) within 1 s
    const row = rows[Math.floor(rows.length / 2)]
    await page.locator(`${COMPANION} .st-lrow[data-t="${row.t}"]`).first().click()
    await landed(ctx)
    const at = await page.evaluate(readDrawing, SVG)
    const t = await timeOf(ctx, ID, 'time', at.instX)
    const cur = (await ledgerRows(ctx)).find((r) => r.cur)
    ctx.check(Math.abs(t - row.t) * 86400 < 1 && cur?.t === row.t, `a Ledger row (${row.body} ${row.kind}) moves the instant to its jdUt: the instant line reads JD ${t.toFixed(6)} for ${row.t} (${(Math.abs(t - row.t) * 86400).toFixed(3)} s), the row marked current`)
    // review 1 (IN-strands §2, §6): the row's click says the instant it moved to; the Ledger is one Tab stop whose rows
    // ↑/↓/Home/End rove; each row's name holds its graha in words, the column's abbreviation hidden from it
    const rowSaid = await page
      .waitForFunction(() => {
        const t = (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim()
        return /^Instant (?!now$)\S/.test(t) ? t : null
      }, null, { timeout: 5000 })
      .then(
        (h) => h.jsonValue(),
        () => null,
      )
    const rove = await page.evaluate((c) => {
      const bs = [...document.querySelectorAll(`${c} .st-lrow`)]
      return { stops: bs.filter((b) => b.tabIndex === 0).length, n: bs.length, named: bs.filter((b) => b.querySelector('b')?.getAttribute('aria-hidden') === 'true' && /\p{L}{3}/u.test(b.querySelector('.visually-hidden')?.textContent ?? '')).length }
    }, COMPANION)
    const focusedT = () => page.evaluate(() => Number(document.activeElement?.getAttribute('data-t')))
    await page.locator(`${COMPANION} .st-lrow[tabindex="0"]`).focus()
    await page.keyboard.press('End')
    const fEnd = await focusedT()
    await page.keyboard.press('Home')
    const fHome = await focusedT()
    await page.keyboard.press('ArrowDown')
    const fDown = await focusedT()
    // review 2: ↑ moves the focus back, the roving stop with it (the one row with tabindex 0 is the focused one)
    await page.keyboard.press('ArrowUp')
    const fUp = await focusedT()
    const stopUp = await page.evaluate((c) => [...document.querySelectorAll(`${c} .st-lrow`)].filter((b) => b.tabIndex === 0).map((b) => Number(b.getAttribute('data-t'))), COMPANION)
    const order = (await ledgerRows(ctx)).map((r) => r.t)
    ctx.check(
      rowSaid !== null && rove.stops === 1 && rove.named === rove.n && fEnd === order.at(-1) && fHome === order[0] && fDown === order[1] && fUp === order[0] && stopUp.length === 1 && stopUp[0] === fUp,
      `a Ledger row's click says “${rowSaid}”; the Ledger is ${rove.stops} Tab stop over ${rove.n} rows, End, Home, ↓ and ↑ moving the focus to the last, the first, the second and the first row again (${[fEnd, fHome, fDown, fUp].join(', ')}; the stop on ${stopUp.join(', ')}); ${rove.named} rows named with their graha in words`,
    )
    // review 2 (IN-strands §2): the focused row's ring drawn inside the list's clipping box
    await page.keyboard.press('ArrowDown')
    await ctx.shot('strands-ledger-focus-1440', page.locator(COMPANION))
    // ] and [ from the plot, from a row with an event after it (review 2 of wave 5: from a row with none the check
    // passed without a step); Rāhu's and Ketu's crossings share their instants, so the next is the first one later
    const later = rows.filter((r) => rows.some((q) => q.t > r.t + 1e-6))
    const from = later[Math.floor(later.length / 2)] ?? row
    await page.locator(`${COMPANION} .st-lrow[data-t="${from.t}"]`).first().click()
    await landed(ctx)
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press(']')
    await landed(ctx)
    const next = await timeOf(ctx, ID, 'time', (await page.evaluate(readDrawing, SVG)).instX)
    const after = rows.map((r) => r.t).filter((x) => x > from.t + 1e-6)
    await page.keyboard.press('[')
    await landed(ctx)
    const back = await timeOf(ctx, ID, 'time', (await page.evaluate(readDrawing, SVG)).instX)
    ctx.check(
      after.length > 0 && Math.abs(next - Math.min(...after)) * 86400 < 1 && Math.abs(back - from.t) * 86400 < 1,
      `from the Ledger row ${from.body} ${from.kind} (JD ${from.t.toFixed(5)}), ] steps to the next event (JD ${next.toFixed(5)}; the next row's ${after.length ? Math.min(...after).toFixed(5) : 'none'}), [ back to the row's (JD ${back.toFixed(5)})`,
    )
    // review 4 (IN-strands §2, §6): a click near the window's end: the Ledger's current row is the one row said
    // aria-current, and it stands inside the list's own visible box (the list scrolled to it, the workspace not)
    const pb = await page.locator(`${SVG} [data-hit="plot"]`).boundingBox()
    await page.mouse.click(pb.x + pb.width * 0.97, pb.y + pb.height / 2)
    await page.mouse.move(2, 2)
    await landed(ctx)
    const inView = await page.evaluate((c) => {
      const list = document.querySelector(`${c} .st-ledger`)
      const cur = [...document.querySelectorAll(`${c} .st-lrow[aria-current="true"]`)]
      const lb = list?.getBoundingClientRect()
      const rb = cur[0]?.getBoundingClientRect()
      return { n: cur.length, cls: cur[0]?.classList.contains('cur') ?? false, inside: !!lb && !!rb && rb.top >= lb.top - 0.5 && rb.bottom <= lb.bottom + 0.5, top: list?.scrollTop ?? 0, rows: list?.children.length ?? 0 }
    }, COMPANION)
    ctx.check(inView.n === 1 && inView.cls && inView.inside, `after a click near the window's end the Ledger's current row is the one row aria-current (${inView.n}) and stands inside the list's visible box (${inView.inside}; the list of ${inView.rows} rows scrolled ${inView.top.toFixed(0)} px)`)
    await ctx.shot('strands-ledger-1440', page.locator(`${VIEW} .tr-st-row`))
    // review 4 (IN-strands §6): `]` at the window's last event steps on past it to the next event, the window following
    const lastRow = (await ledgerRows(ctx)).at(-1)
    await page.locator(`${COMPANION} .st-lrow[data-t="${lastRow.t}"]`).first().click()
    await landed(ctx)
    const atLast = await fieldNow(ctx)
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press(']')
    await page.waitForFunction(([a, v]) => document.querySelector(a)?.value !== v, [AT, atLast], { timeout: 30_000 })
    await landed(ctx)
    const past = await timeOf(ctx, ID, 'time', (await page.evaluate(readDrawing, SVG)).instX)
    const curPast = (await ledgerRows(ctx)).find((r) => r.cur)
    ctx.check(past > lastRow.t + 1e-6 && !!curPast && Math.abs(curPast.t - past) * 86400 < 1, `] at the window's last event (${lastRow.body} ${lastRow.kind} JD ${lastRow.t.toFixed(5)}) steps on past it: the instant at JD ${past.toFixed(5)}, the Ledger's current row ${curPast?.body} ${curPast?.kind} at JD ${curPast?.t.toFixed(5)}`)
    await companion(ctx, 'Gocara')
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press('n')
    await landed(ctx)
  })

  await ctx.step('Gocara Strands: T-LINK through the bus: the hover preview, a click commits the instant, the date field and the wheel follow', async () => {
    await toStrands(ctx, REF)
    const plot = await page.locator(`${SVG} [data-hit="plot"]`).boundingBox()
    const ring0 = await transitRing(ctx)
    const field0 = await fieldNow(ctx)
    await page.mouse.move(plot.x + plot.width * 0.8, plot.y + plot.height / 2)
    await page.waitForFunction((s) => !!document.querySelector(`${s} line.st-pv`), SVG)
    const pv = await page.evaluate(readDrawing, SVG)
    ctx.check(pv.preview === 1, `a hover draws the 1 px preview line with its date (${pv.preview})`)
    await ctx.shot('strands-hover-preview-1440', page.locator(`${VIEW} ${CARD}`), { hover: true })
    // the x the click carried (the pointer's coordinates are single precision: read them, not the x asked for)
    await page.evaluate(() => window.addEventListener('pointerup', (e) => (window.__stClickX = e.clientX), { capture: true, once: true }))
    await page.mouse.click(plot.x + plot.width * 0.8, plot.y + plot.height / 2)
    await landed(ctx)
    await ringMoved(ctx, ring0)
    const ring1 = await transitRing(ctx)
    const field1 = await fieldNow(ctx)
    const d = await page.evaluate(readDrawing, SVG)
    const t = await timeOf(ctx, ID, 'time', d.instX)
    const x = await page.evaluate(() => window.__stClickX)
    const svgLeft = await page.locator(SVG).evaluate((s) => s.getBoundingClientRect().left)
    const want = await timeOf(ctx, ID, 'time', x - svgLeft)
    ctx.check(Math.abs(t - want) * 86400 < 1 && field1 !== field0 && ring1 !== ring0, `a click commits the view instant (the line at JD ${t.toFixed(5)}, the pointer's ${want.toFixed(5)}); the control row reads ${field1} (was ${field0}) and the wheel's transit ring moved`)
    // the control row moves the strands' instant line too (one instant, the bus)
    await typeInstant(ctx, '2027-03-01 12:00')
    await landed(ctx)
    const typed = await page.evaluate(readDrawing, SVG)
    ctx.check(typed.instX !== null && typed.instX !== d.instX, `the date field moves the strands' instant line (x ${d.instX?.toFixed(1)} → ${typed.instX?.toFixed(1)})`)
    // a strand label selects its graha: the wheel's natal label and the inspector show it
    const label = page.locator(`${SVG} [data-hit^="sl-Sa-"]`).first()
    await label.click()
    const sel = await page.evaluate((w) => !!document.querySelector(`${w} .wheel-natal .wheel-body.sel`), WHEEL)
    const insp = (await page.locator(INSPECTOR).first().textContent().catch(() => '')) ?? ''
    ctx.check(sel && /Saturn|Śani/.test(insp), `a strand label selects Śani: the wheel's natal Śani is selected (${sel}) and the inspector shows it`)
    await page.keyboard.press('Escape')
    await page.mouse.move(2, 2)
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press('n')
  })

  await ctx.step('Gocara Strands: the reference, zoom, window and background are the tab’s (R-Q)', async () => {
    await toStrands(ctx, REF)
    await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`).getByRole('radio', { name: 'Meṣa', exact: true }).click()
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'Kakṣyā' }).click()
    await page.keyboard.press('Escape')
    await landed(ctx)
    // review 1: the window itself (its first and last day, from the time frame the drawing registers), moved by a pan:
    // a drag to the left over the plot. Review 2: 60 px past the instant's own distance from the plot's left, so the
    // instant leaves the window, which a minute's tick of now, a re-show or a remount put back a third in (IN-strands §6)
    const win = async () => {
      const f = (await registry(ctx, ID))?.frameDefs?.time?.f
      return f ? { t0: f.t0, t1: f.t1 } : null
    }
    const unpanned = await win()
    const hit = await page.locator(`${SVG} [data-hit="plot"]`).boundingBox()
    const svgX = await page.locator(SVG).evaluate((sv) => sv.getBoundingClientRect().left)
    const inst0 = (await page.evaluate(readDrawing, SVG)).instX
    const drag = Math.round(svgX + inst0 - hit.x + 60)
    const [px, py] = [hit.x + hit.width - 4, hit.y + hit.height / 2]
    await page.mouse.move(px, py)
    await page.mouse.down()
    await page.mouse.move(px - drag / 2, py, { steps: 4 })
    await page.mouse.move(px - drag, py, { steps: 4 })
    await page.mouse.up()
    await page.mouse.move(2, 2)
    await landed(ctx)
    const outside = (await page.evaluate(readDrawing, SVG)).instX
    const read = async () => ({
      ref: await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"] label.on`).textContent(),
      zoom: await page.locator('.st-zoom-v').filter({ visible: true }).textContent(),
      kd: (await page.evaluate(readDrawing, SVG)).kd,
      win: await win(),
    })
    const set = await read()
    const moved = unpanned && set.win ? set.win.t0 - unpanned.t0 : NaN
    // review 1 (IN-strands §2): the window's length said in words, not the visible `24 mo`
    const zoomName = await page.locator('.st-zoom').filter({ visible: true }).getAttribute('aria-label')
    ctx.check(zoomName === 'Window: 24 months', `the zoom group is named “${zoomName}”`)
    ctx.check(moved > 1 && Math.abs(set.win.t1 - set.win.t0 - (unpanned.t1 - unpanned.t0)) < 1e-6 && outside === null, `a drag of ${drag} px to the left pans the window ${moved.toFixed(1)} days later, its span kept (${JSON.stringify(unpanned)} → ${JSON.stringify(set.win)}), the instant left outside it (its line ${outside === null ? 'not drawn' : `at x ${outside.toFixed(1)}`})`)
    await ctx.shot('strands-kakshya-1440', page.locator(`${VIEW} ${CARD}`))
    await ctx.openTab('Overview')
    await ctx.openTab('Transits')
    await landed(ctx)
    const back = await read()
    // review 2: the Layers' strands and pins are the tab's too, kept across Traditional ⇄ Strands
    const layers = page.locator(`${VIEW} ${CARD} .st-layers-p`)
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await layers.locator('input[data-g="Ma"]').check()
    await layers.locator('input[data-pin="Ju"]').check()
    // review 2 of the green-up (INSTRUMENTS §1.10): the Layers name each graha in the label script, and their figures in
    // the display's numerals, as every other surface of the card; review 1 of wave 3 (IN-strands §7): by its short name,
    // never with its parenthesis, its other forms in the title (under IAST `Guru` titled `Guru (Bṛhaspati) · Jupiter`,
    // `Śani` titled `Saturn`, Rāhu and Ketu untitled: their English is their IAST)
    const names = await layers.evaluate((p) =>
      [...p.querySelectorAll('input[data-g], input[data-pin]')].map((i) => {
        const sp = i.closest('label').querySelector('span[lang]')
        return { g: i.getAttribute('data-g') ?? i.getAttribute('data-pin'), pin: i.hasAttribute('data-pin'), name: i.closest('label').textContent.trim(), lang: sp?.getAttribute('lang') ?? null, title: sp?.getAttribute('title') ?? null }
      }),
    )
    const ledgerLang = await page.evaluate((c) => document.querySelector(`${c} .tr-comp table.gt tbody tr[data-body] [lang]`)?.getAttribute('lang') ?? null, VIEW)
    // the English names (Rāhu's and Ketu's their IAST)
    const english = { Sa: 'Saturn', Ju: 'Jupiter', Ra: 'Rāhu', Ke: 'Ketu', Ma: 'Mars', Su: 'Sun', Mo: 'Moon', Me: 'Mercury', Ve: 'Venus' }
    const shown = (n) => n.name.replace(/^natal /, '')
    // the title: the forms other than the one shown, the English last; none where the shown form is every form
    const forms = (n) =>
      n.lang === 'sa-Latn' && (n.g === 'Ra' || n.g === 'Ke')
        ? n.title === null
        : typeof n.title === 'string' && n.title.split(' · ').at(-1) === english[n.g] && !n.title.split(' · ').includes(shown(n)) && (n.g !== 'Ju' || n.lang !== 'sa-Latn' || n.title === 'Guru (Bṛhaspati) · Jupiter')
    const offScript = names.filter((n) => (n.lang === null ? shown(n) !== english[n.g] || n.title !== null : (n.lang !== 'sa-Latn' && n.lang !== 'sa-Deva') || shown(n).includes('(') || !forms(n)) || n.pin !== n.name.startsWith('natal '))
    ctx.check(names.length >= 10 && offScript.length === 0, `the Layers name ${names.length} grahas in the label script (${names.slice(0, 3).map((n) => `${n.name}${n.lang ? ` [${n.lang}, title ${n.title}]` : ''}`).join(', ')} …; the gocara table's names ${ledgerLang ?? 'untagged'})${offScript.length ? ` (not: ${offScript.map((n) => n.name).join(', ')})` : ''}`)
    // review 1 of wave 5 (IN-strands §7): a box that cannot change stays in the Tab order (never `disabled`),
    // `aria-disabled` and described by its reason, the words its label's title gives; a box that can, neither
    const offs = await layers.evaluate((p) =>
      [...p.querySelectorAll('input[type="checkbox"]')].map((i) => {
        const d = i.getAttribute('aria-describedby')
        const el = d ? p.querySelector(`[id="${d}"]`) : null
        return { g: i.hasAttribute('data-pin') ? `pin ${i.getAttribute('data-pin')}` : i.getAttribute('data-g'), off: i.getAttribute('aria-disabled') === 'true', disabled: i.disabled, tab: i.tabIndex, said: el ? el.textContent.trim() : null, title: i.closest('label').getAttribute('title') }
      }),
    )
    const offBad = offs.filter((o) => o.disabled || o.tab < 0 || (o.off ? o.said === null || o.said === '' || o.said !== o.title : o.said !== null || o.title !== null))
    ctx.check(
      offs.some((o) => o.off) && offBad.length === 0,
      `the Layers' off boxes stay in the Tab order, each described by its reason (${offs
        .filter((o) => o.off)
        .map((o) => `${o.g}: “${o.said}”`)
        .join('; ')})${offBad.length ? ` (not: ${offBad.map((o) => `${o.g} ${o.off ? 'off' : 'on'}, said ${o.said}, title ${o.title}`).join('; ')})` : ''}`,
    )
    await ctx.shot('strands-layers-1440', page.locator(`${VIEW} .tr-st-row`))
    // review 1 (IN-strands §7): the Background track as wide as its options (it stretched to the popover's 240 px)
    const track = await page.evaluate((c) => {
      const g = document.querySelector(`${c} .st-layers-p [role="radiogroup"][aria-label="Background"]`)
      const right = Math.max(...[...g.querySelectorAll('label')].map((l) => l.getBoundingClientRect().right))
      const b = g.getBoundingClientRect()
      return { w: b.width, slack: b.right - right }
    }, `${VIEW} ${CARD}`)
    ctx.check(track.slack <= 4, `the Layers' Background track is ${track.w.toFixed(0)} px wide, ${track.slack.toFixed(1)} px past its last option`)
    await page.keyboard.press('Escape')
    await landed(ctx)
    const drawnLayers = () => page.evaluate((sv) => ({ strands: [...new Set([...document.querySelectorAll(`${sv} path.st-sd, ${sv} path.st-nc`)].map((p) => p.getAttribute('data-g')))].sort().join(' '), pinJu: document.querySelectorAll(`${sv} line.st-sf-pin[data-staff="Ju"]`).length > 0 }), SVG)
    const withMa = await drawnLayers()
    // review 4: the companion is the tab's too (its bus segment), kept across the same switch
    await companion(ctx, 'Ledger')
    await pickView(ctx, 'Traditional')
    await pickView(ctx, 'Strands')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await landed(ctx)
    const kept = await drawnLayers()
    const keptComp = await companionNow(ctx)
    const keptWin = await win()
    ctx.check(JSON.stringify(keptWin) === JSON.stringify(set.win), `the panned window kept across Traditional ⇄ Strands, the instant outside it (${JSON.stringify(keptWin)})`)
    ctx.check(/\bMa\b/.test(withMa.strands) && withMa.pinJu && JSON.stringify(kept) === JSON.stringify(withMa), `the Layers' Mars strand and natal Jupiter pin kept across Traditional ⇄ Strands (${kept.strands}; pin ${kept.pinJu})`)
    ctx.check(keptComp === 'Ledger', `the companion's Ledger kept across Traditional ⇄ Strands (${keptComp})`)
    // review 2: a second R during a SHIFT steps on from the reference it is going to (Meṣa ⇒ Candra ⇒ Lagna), never restarts it
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press('r')
    await page.keyboard.press('r')
    await landed(ctx)
    const twice = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"] label.on`).textContent()
    ctx.check(twice === 'Lagna', `two quick R presses from Meṣa land on Lagna, two steps on (${twice})`)
    await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`).getByRole('radio', { name: 'Meṣa', exact: true }).click()
    await landed(ctx)
    ctx.check(set.ref === 'Meṣa' && set.zoom === '24 mo' && set.kd > 0 && JSON.stringify(set) === JSON.stringify(back), `Meṣa, 24 months, Kakṣyā and the panned window kept across a view switch (${JSON.stringify(back)})`)
    // another tab opens at the defaults; this one keeps its own
    await newChart(ctx, { name: DELHI, date: '1 jan 2000', time: '5:30 pm', place: 'New Delhi', tz: 'Asia/Kolkata' })
    await toStrands(ctx, null)
    const other = { ...(await read()), layers: await drawnLayers(), companion: await companionNow(ctx) }
    // review 2 (R-Q): the Transit view's segment is the tab's, read on the way back before toStrands would pick it
    await chartTab(ctx, REF).click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    await ctx.openTab('Transits')
    await page.locator(VIEW).waitFor()
    const segBack = await viewNow(ctx)
    ctx.check(segBack === 'Strands', `back on the first tab its Transit view still shows ${segBack} (the segment is the tab's)`)
    await toStrands(ctx, REF)
    const mine = await read()
    const mineMore = { layers: await drawnLayers(), companion: await companionNow(ctx) }
    ctx.check(other.ref === 'Candra' && other.zoom === '36 mo' && other.kd === 0 && JSON.stringify(mine) === JSON.stringify(set), `a new tab opens at Candra, 36 months, no kakṣyā (${JSON.stringify(other)}); the first keeps its own, its panned window among them (${JSON.stringify(mine)})`)
    // review 4: the Layers and the companion left on in one tab stay out of a new one, and the first keeps them
    ctx.check(
      other.layers.strands === 'Ju Ke Ra Sa' && !other.layers.pinJu && other.companion === 'Gocara' && JSON.stringify(mineMore.layers) === JSON.stringify(withMa) && mineMore.companion === 'Ledger',
      `a new tab draws the default strands (${other.layers.strands}), no pin (${other.layers.pinJu}), the Gocara companion (${other.companion}); the first keeps Mars, its pin (${mineMore.layers.strands}; ${mineMore.layers.pinJu}) and the Ledger (${mineMore.companion})`,
    )
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await layers.locator('input[data-g="Ma"]').uncheck()
    await layers.locator('input[data-pin="Ju"]').uncheck()
    await page.keyboard.press('Escape')
    await companion(ctx, 'Gocara')
    await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`).getByRole('radio', { name: 'Candra', exact: true }).click()
    await page.getByRole('button', { name: 'Zoom out', exact: true }).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'None' }).click()
    await page.keyboard.press('Escape')
    await landed(ctx)
  })

  await ctx.step('Gocara Strands: every key on the plot (IN-strands §6): ←/→ a day, ⇧←/⇧→ a month, + and − the zoom, ↓/↑ the strand, Enter and Space select and clear, R and ⇧R the reference, N now', async () => {
    await toStrands(ctx, REF)
    const plot = page.locator(`${SVG} [data-hit="plot"]`)
    await plot.focus()
    const instant = async () => timeOf(ctx, ID, 'time', (await page.evaluate(readDrawing, SVG)).instX)
    const chip = () => page.evaluate((sv) => document.querySelector(`${sv} text.st-inst-t`)?.textContent ?? null, SVG)
    const zoom = () => page.locator('.st-zoom-v').filter({ visible: true }).textContent()
    const ref = () => page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"] label.on`).textContent()
    const sel = () => page.evaluate((sv) => [...new Set([...document.querySelectorAll(`${sv} path.st-sel`)].map((p) => p.getAttribute('data-g')))].join(' '), SVG)
    const press = async (key) => {
      await page.keyboard.press(key)
      await landed(ctx)
    }
    const sec = (a, b) => Math.abs(a - b) * 86400
    await press('n')
    const t0 = await instant()
    const c0 = await chip()
    const MONTH = 365.25 / 12
    const steps = []
    for (const [key, want] of [
      ['ArrowRight', t0 + 1],
      ['ArrowLeft', t0],
      ['Shift+ArrowRight', t0 + MONTH],
      ['Shift+ArrowLeft', t0],
      ['ArrowLeft', t0 - 1],
    ]) {
      await press(key)
      const t = await instant()
      steps.push({ key, ok: sec(t, want) < 1, d: (t - t0).toFixed(4) })
    }
    ctx.check(c0 === 'now' && steps.every((x) => x.ok), `the instant keys from now (its chip “${c0}”): ${steps.map((x) => `${x.key} ${x.d} d${x.ok ? '' : ' (wrong)'}`).join(', ')} (a day each, ⇧ a month of ${MONTH} d)`)
    // N returns the instant to now (it was a day before)
    await press('n')
    const tn = await instant()
    ctx.check(sec(tn, t0) < 120 && (await chip()) === 'now', `N returns the instant to now: ${((tn - t0) * 86400).toFixed(0)} s from the first now, its chip “${await chip()}”`)
    // + and − step the window through 1, 3, 6, 12, 24, 36, 60, 120 months about the instant
    const z0 = await zoom()
    await press('-')
    const zOut = await zoom()
    await press('+')
    const zBack = await zoom()
    await press('+')
    const zIn = await zoom()
    await press('-')
    ctx.check(z0 === '36 mo' && zOut === '60 mo' && zBack === '36 mo' && zIn === '24 mo' && (await zoom()) === '36 mo', `− and + step the window: ${z0} → − ${zOut} → + ${zBack} → + ${zIn} → − ${await zoom()}`)
    // ↓/↑ select the next or previous strand's graha; Enter or Space selects the first, or clears the selection
    await page.keyboard.press('Escape')
    await plot.focus()
    const picks = []
    // review 1 (IN-strands §6): the selected strand's labels underlined in --accent, so the selection is not its colour alone
    const underlined = () => page.evaluate((sv) => [...document.querySelectorAll(`${sv} .st-sel-u`)].map((l) => l.getAttribute('data-for')), SVG)
    const offUnder = []
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Enter', 'Space', 'Space', 'Enter']) {
      await press(key)
      const g = await sel()
      const u = await underlined()
      picks.push(`${key} ${g || '–'}`)
      if (g ? !(u.length > 0 && u.every((f) => f.startsWith(`sl-${g}-`))) : u.length > 0) offUnder.push(`${key} ${g || '–'}: ${u.join(' ') || 'none'}`)
    }
    ctx.check(picks.join(', ') === 'ArrowDown Sa, ArrowDown Ju, ArrowUp Sa, Enter –, Space Sa, Space –, Enter Sa', `↓/↑ step the selected strand and Enter/Space select the first or clear: ${picks.join(', ')}`)
    ctx.check(offUnder.length === 0, `each selection underlines its strand's labels alone, and a cleared one none${offUnder.length ? ` (not: ${offUnder.join('; ')})` : ''}`)
    await page.keyboard.press('Escape')
    await plot.focus()
    // R steps the reference on, ⇧R back
    const r0 = await ref()
    await press('r')
    const r1 = await ref()
    await press('Shift+R')
    const r2 = await ref()
    await press('Shift+R')
    const r3 = await ref()
    await press('r')
    ctx.check(r0 === 'Candra' && r1 === 'Lagna' && r2 === 'Candra' && r3 === 'Meṣa' && (await ref()) === 'Candra', `R and ⇧R cycle the reference: ${r0} → R ${r1} → ⇧R ${r2} → ⇧R ${r3} → R ${await ref()}`)
    // review 4 (IN-strands §6): ↑ at the first strand and ↓ at the last keep the selection (a key never toggles it)
    await press('ArrowDown')
    const first = await sel()
    await press('ArrowUp')
    const top = await sel()
    for (let i = 0; i < 9; i++) await press('ArrowDown')
    const bottom = await sel()
    await press('ArrowDown')
    const still = await sel()
    ctx.check(first === 'Sa' && top === 'Sa' && bottom !== '' && bottom !== 'Sa' && still === bottom, `↑ at the first strand keeps it (${first} → ${top}); ↓ at the last keeps it (${bottom} → ${still})`)
    // review 4 (IN-strands §6): each key says what it changed in the app's polite live region
    const live = () => page.evaluate(() => (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim())
    const heard = []
    for (const [key, re] of [
      ['Enter', /^Selection cleared$/],
      ['ArrowRight', /^Instant (?!now$)\S/],
      ['n', /^Instant now$/],
      ['-', /^Window 60 months, \S.* to \S/],
      ['+', /^Window 36 months, \S.* to \S/],
      ['ArrowDown', /\S strand selected$/],
      ['r', /^Centred on the natal Lagna$/],
      ['Shift+R', /^Centred on the natal Moon$/],
      [']', /\S (turns|enters) \S/],
      // review 1 (IN-strands §6): the zoom buttons say the window as − and + do
      ['the Zoom out button', /^Window 60 months, \S.* to \S/],
      ['the Zoom in button', /^Window 36 months, \S.* to \S/],
    ]) {
      const before = await live()
      const button = { 'the Zoom out button': 'Zoom out', 'the Zoom in button': 'Zoom in' }[key]
      if (button) await page.getByRole('button', { name: button, exact: true }).click()
      else await page.keyboard.press(key)
      // the region is cleared, then set a frame after its 250 ms debounce: wait for the new words
      const got = await page
        .waitForFunction(
          ([b, src]) => {
            const t = (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim()
            return t !== b && new RegExp(src).test(t) ? t : null
          },
          [before, re.source],
          { timeout: 5000 },
        )
        .then(
          (h) => h.jsonValue(),
          () => null,
        )
      await landed(ctx)
      heard.push({ key, got, now: got ?? (await live()) })
    }
    ctx.check(heard.every((h) => h.got !== null), `each key says what it changed: ${heard.map((h) => `${h.key} “${h.now}”${h.got === null ? ' (not its words)' : ''}`).join(', ')}`)
    // the plot's keys and name while single-key shortcuts are on
    const plotNamed = () => page.evaluate((sv) => ({ keys: document.querySelector(`${sv} [data-hit="plot"]`)?.getAttribute('aria-keyshortcuts') ?? '', label: document.querySelector(`${sv} [data-hit="plot"]`)?.getAttribute('aria-label') ?? '' }), SVG)
    const on = await plotNamed()
    ctx.check(
      on.keys === 'ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight ArrowUp ArrowDown Enter Space [ ] Plus - N R Shift+R' && on.label.endsWith('brackets step events; plus and minus zoom; up and down select a strand; Enter or Space selects or clears; N returns to now; R changes the reference'),
      `the plot lists every bound chord (aria-keyshortcuts “${on.keys}”) and its name words them (“…${on.label.slice(-60)}”)`,
    )
    // D29: with single-key shortcuts off, [ ] + − N R ⇧R do nothing on the plot; the arrows and Enter still act; the
    // plot lists and words only the keys that act
    await page.keyboard.press('Escape')
    await ctx.palette('single-key', 'Turn off single-key shortcuts')
    try {
      await toStrands(ctx, null)
      await plot.focus()
      await press('ArrowRight')
      const before = { t: await instant(), zoom: await zoom(), ref: await ref() }
      for (const k of [']', '[', '+', '-', 'n', 'r', 'Shift+R']) {
        await page.keyboard.press(k)
        await page.waitForTimeout(150)
      }
      await landed(ctx)
      const after = { t: await instant(), zoom: await zoom(), ref: await ref() }
      await press('Enter')
      const picked = await sel()
      await press('Enter')
      const cleared = await sel()
      const off = await plotNamed()
      ctx.check(
        sec(after.t, before.t) < 1 && after.zoom === before.zoom && after.ref === before.ref && picked === 'Sa' && cleared === '' && off.keys === 'ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight ArrowUp ArrowDown Enter Space' && !/brackets|plus and minus|N returns|R changes/.test(off.label),
        `D29: with single-key shortcuts off, ] [ + − N R ⇧R leave the instant, the window (${after.zoom}) and the reference (${after.ref}) as they were (${(Math.abs(after.t - before.t) * 86400).toFixed(1)} s); Enter still selects (${picked}) and clears; the plot lists ${off.keys} and words no gated key`,
      )
    } finally {
      await ctx.palette('single-key', 'Turn on single-key shortcuts')
    }
    await toStrands(ctx, null)
    await page.keyboard.press('Escape')
    await plot.focus()
    await press('n')
  })

  await ctx.step('Gocara Strands: an unknown birth time (R-K; S14-A2): the Moon’s range, no Lagna, open kakṣyā dots, no noon value', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', time: null, place: 'Chennai', tz: 'Asia/Kolkata' })
    await toStrands(ctx, null)
    const refs = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`).getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    const d = await page.evaluate(readDrawing, SVG)
    ctx.check(refs.join(' · ') === 'Candra · Meṣa' && d.lagnaStaff === 0 && d.moonEdges === 2 && d.chips === 0, `no Lagna reference or staff (${refs.join(' · ')}; ${d.lagnaStaff} Lagna staff lines); the Moon's two day edges (${d.moonEdges}); no BAV chips (${d.chips})`)
    // IN-strands §9 (R-S): the caption and the Moon's range are visible text, whole, at both widths; the edges named
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await landed(ctx)
      const n = await page.evaluate(
        ([v, c]) => {
          const el = document.querySelector(`${v} ${c} .st-mnote`)
          const body = document.querySelector(`${v} ${c} .st-body`)?.getBoundingClientRect()
          const b = el?.getBoundingClientRect()
          // whole, on the note line above the drawing (review 2: the caption leads the body's note line)
          return el ? { text: el.textContent.trim(), whole: el.scrollWidth <= el.clientWidth + 0.5 && b.height > 0 && !!body && b.bottom <= body.top + 0.5, label: !!document.querySelector(`${v} ${c} svg.inst-svg text.st-sft-moonRange`) } : null
        },
        [VIEW, CARD],
      )
      ctx.check(!!n && /^natal Moon varies within the birth date: \S+ \d+°\d\d′ to \S+ \d+°\d\d′$/.test(n.text) && n.whole && n.label, `at ${w} the card's first line reads “${n?.text}” whole (${n?.whole}), and the Mo range staff label names the edges (${n?.label})`)
      // wave 4 (IN-strands §8; the kit's whatShort list): under an unknown time the rule line keeps the widest of its
      // forms that fits, widest first: the statement with its source, the statement, the statement without its scale,
      // `one width: BAV varies` (review 1 of wave 5: `one width: birth time unknown`, the BAV said absent where it varies);
      // never `Rule` alone. Each wider form needs more than the room the line gives the
      // statement with every tag moved to the title, and the drawn form fits the room it has
      const rl = await page.evaluate(ruleRead, [VIEW, CARD])
      const stated = rl.rule.replace(/ · Phaladīpikā 26 \(gocara\)$/, '')
      const forms = [rl.rule, stated, stated.replace(/ · 1 px = [^·]+(?= · )/, ''), 'one width: BAV varies']
      const fit = await page.evaluate(ruleForms, [`${VIEW} ${CARD}`, forms])
      const room = await page.evaluate(ruleRoom, `${VIEW} ${CARD}`)
      const at = fit ? forms.indexOf(fit.what) : -1
      const wider = at > 0 ? fit.need.slice(0, at) : []
      ctx.check(
        forms[2] !== stated && at >= 0 && !!room && wider.every((x) => x > room.room + fit.freed - 1) && fit.need[at] <= room.room + 1,
        `at ${w} under an unknown time the rule line draws its form ${at + 1} of ${forms.length}, “${fit?.what ?? 'Rule alone'}” (${fit?.need[at]?.toFixed(0)} px in ${room?.room.toFixed(0)} px with ${fit?.tags} tags drawn); the wider forms need ${wider.map((x) => x.toFixed(0)).join(', ') || 'none'} px, more than the ${((room?.room ?? 0) + (fit?.freed ?? 0)).toFixed(0)} px the line gives the statement with every tag moved`,
      )
      if (w === 1440) await ctx.shot('strands-unknown-rule-1440', page.locator(`${VIEW} ${CARD} .inst-rule`))
    }
    // wave 4 (IN-strands §9; DESIGN §6): the spoken list says degrees in words, never °′″: the Moon's range as the kit
    // says it, a contact with an edge of the range at that edge said alike, the first line's scale and centre
    const told = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
    const glyphs = told.filter((l) => /[°′″]/.test(l))
    const range = told.find((l) => l.startsWith('natal Moon varies within the birth date: ')) ?? ''
    const edges = told.filter((l) => /the natal Moon’s day range at /.test(l))
    ctx.check(
      glyphs.length === 0 && /^natal Moon varies within the birth date: from \S+ \d+ degrees( \d+ minutes?)? to \S+ \d+ degrees( \d+ minutes?)? over the birth day\.$/.test(range) && edges.every((l) => /day range at \S+ \d+ degrees/.test(l)) && /, Longitude ↑ · centred on natal Candra range · 1 px = \S+ degrees · /.test(told[0] ?? ''),
      `under an unknown time the spoken list says its angles in words: “${range}”; ${edges.length} range-edge contacts (“${edges[0] ?? ''}”); “${(told[0] ?? '').slice(0, 140)}”${glyphs.length ? `; with °′″: ${glyphs.slice(0, 3).join(' | ')}` : ''}`,
    )
    await unknownMarks(ctx, '1987-08-23, time unknown')
    await ctx.setWindow(1440, 900)
    await landed(ctx)
    // the companion wheel (IN-strands §9): no natal tick for a graha drawn as its day arc, its leader from the arc; no Lagna
    const wh = await page.evaluate((wsel) => {
      const root = document.querySelector(wsel)
      const ranged = [...root.querySelectorAll('path.wheel-range')].map((p) => p.getAttribute('data-body'))
      const ticks = [...root.querySelectorAll('.wheel-natal line.wheel-tick')].map((l) => (l.getAttribute('data-bodies') ?? '').split(' '))
      const arcs = [...root.querySelectorAll('path.wheel-range')].flatMap((p) => {
        const len = p.getTotalLength()
        return Array.from({ length: 41 }, (_, i) => p.getPointAtLength((len * i) / 40))
      })
      const leads = [...root.querySelectorAll('.wheel-natal path.wheel-leader[data-kind="range"]')].map((l) => {
        const a = l.getPointAtLength(0)
        return Math.min(...arcs.map((q) => Math.hypot(q.x - a.x, q.y - a.y)))
      })
      return {
        ranged,
        tickedRanged: ticks.filter((bs) => bs.some((b) => ranged.includes(b))).length,
        lagna: root.querySelectorAll('line.wheel-lagna').length + root.querySelectorAll('.wheel-natal .wheel-hit[aria-label^="Lagna"]').length,
        leads,
        caption: root.querySelector('.wheel-cap')?.textContent ?? '',
      }
    }, WHEEL)
    ctx.check(
      wh.ranged.length > 0 && wh.tickedRanged === 0 && wh.lagna === 0 && wh.leads.every((x) => x <= 1.5) && !/Lagna/.test(wh.caption),
      `the wheel draws ${wh.ranged.length} natal grahas as their day arcs (${wh.ranged.join(' ')}) with no natal tick among them (${wh.tickedRanged}); ${wh.leads.length} leaders start on an arc (worst ${Math.max(0, ...wh.leads).toFixed(2)} px); no Lagna line, label or caption key (${wh.lagna})`,
    )
    await ctx.shot('strands-s14a2-wheel-1440', page.locator(WHEEL))
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'Kakṣyā' }).click()
    await page.keyboard.press('Escape')
    await landed(ctx)
    const k = await page.evaluate(readDrawing, SVG)
    // the open dots' stroke against the --caution token as the card resolves it (a probe coloured by the token)
    const open = await page.evaluate(([s, c]) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--caution)'
      document.querySelector(c).append(probe)
      const caution = getComputedStyle(probe).color
      probe.remove()
      return { caution, dots: [...document.querySelectorAll(`${s} circle.st-kd-open`)].map((d) => ({ dash: getComputedStyle(d).strokeDasharray, stroke: getComputedStyle(d).stroke })) }
    }, [SVG, `${VIEW} ${CARD}`])
    ctx.check(
      k.kdOpen > 0 && open.dots.every((x) => x.dash !== 'none' && x.stroke === open.caution),
      `S14-A2: the focus graha's undetermined kakṣyā dots are dotted open dots in --caution (${k.kdOpen} open, ${k.kd} drawn; strokes ${[...new Set(open.dots.map((x) => x.stroke))].join(' ')} against ${open.caution})`,
    )
    await ctx.shot('strands-s14a2-kakshya-1440', page.locator(`${VIEW} ${CARD}`))
    await ctx.setTheme('parchment-dark')
    await landed(ctx)
    await ctx.shot('strands-s14a2-kakshya-1440-dark', page.locator(`${VIEW} ${CARD}`))
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1280, 800)
    await landed(ctx)
    await ctx.shot('strands-s14a2-kakshya-1280', page.locator(`${VIEW} .tr-st-row`))
    await ctx.setWindow(1440, 900)
    await landed(ctx)
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Escape')
    await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, COMPANION, INSPECTOR], { focus: () => inspectMoon(ctx) })
    await inspectNone(ctx)
    // review 2: the Copy button's `copied` reverts on its own timer, and a card hidden before it does keeps `copied`
    // (CopyAsText's revert is cancelled with the hidden tab's effects), so the next chart's copy would read as done
    // before its click: let it revert while the card shows
    await page.waitForFunction((c) => document.querySelector(`${c} .inst-h button[aria-label$=" as text"]`)?.getAttribute('data-state') === 'idle', `${VIEW} ${CARD}`)
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'None' }).click()
    await page.keyboard.press('Escape')
  })

  await ctx.step('Gocara Strands: a natal Moon that changes sign within the birth date (R-K; IN-strands §9): Śani’s Moon-counted zones a Moon sign gives undetermined in the lane, with each sign’s passages in words, and in the Traditional Śani panel', async () => {
    await newChart(ctx, { name: UNKNOWN_24, date: '24 aug 1987', time: null, place: 'Chennai', tz: 'Asia/Kolkata' })
    await toStrands(ctx, null)
    await ctx.setWindow(1440, 900)
    await landed(ctx)
    // the lane's words: the zones by name in the label words, then `undetermined`, one dotted rule under both (W16)
    const laneRead = () =>
      page.evaluate((sel) => {
        const ts = [...document.querySelectorAll(`${sel} text.st-vyt`)]
        const vy = document.querySelector(`${sel} line.st-vy`)
        // the texts' own words (a <title> child carries the reason)
        const own = (t) => [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('')
        const last = ts[ts.length - 1]
        const x0 = ts.length ? Number(ts[0].getAttribute('x')) : NaN
        return {
          text: ts.map(own).join(' '),
          lang: ts[0]?.getAttribute('lang') ?? null,
          title: last?.querySelector('title')?.textContent ?? '',
          rule: !!vy && !!last && Math.abs(Number(vy.getAttribute('y1')) - (Number(last.getAttribute('y')) + 3)) < 0.01 && Math.abs(Number(vy.getAttribute('x1')) - x0) < 0.01,
          zones: document.querySelectorAll(`${sel} rect.st-zn`).length,
        }
      }, SVG)
    const lane = await laneRead()
    // the close-out wave (transits §4.6): neither Moon sign of the date gives Sāṛhe Sātī in the window, so the lane does
    // not name it; Aṣṭama is Siṃha's alone and Kaṇṭaka Karka's alone, each said after its sign's condition
    const IF = 'If the natal Moon is in '
    ctx.check(
      lane.text === 'Aṣṭama, Kaṇṭaka undetermined' && /^Aṣṭama undetermined: the natal Moon’s sign changes within the birth date\. If the natal Moon is in Karka \(born before 03:14:27\): no Aṣṭama in the window\. If the natal Moon is in Siṃha \(born after 03:14:27\): Aṣṭama passage from 2025-03-29 to 2028-02-23 /.test(lane.title) && lane.rule && lane.zones === 0,
      `the Śani lane reads “${lane.text}” over its dotted rule from the names' start (${lane.rule}), its title the reason and each Moon sign's passages (“${lane.title.slice(0, 260)}…”), no zone drawn (${lane.zones})`,
    )
    const spoken = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
    const zoneSaid = spoken.filter((l) => /undetermined|passage from|in the window\.$/.test(l))
    ctx.check(
      spoken.filter((l) => /: undetermined \(/.test(l)).length === 2 &&
        !spoken.some((l) => /Sāṛhe Sātī/.test(l)) &&
        spoken.filter((l) => /passage from/.test(l)).every((l) => l.startsWith(IF)) &&
        spoken.includes(`${IF}Karka (born before 03:14:27): no Aṣṭama in the window.`) &&
        spoken.includes(`${IF}Siṃha (born after 03:14:27): no Kaṇṭaka in the window.`) &&
        spoken.some((l) => l.startsWith(`${IF}Karka (born before 03:14:27): Kaṇṭaka passage from 2027-06-03 to 2030-04-17 `)),
      `the spoken list says Aṣṭama and Kaṇṭaka undetermined, each Moon sign's passages after its condition, and no Sāṛhe Sātī (${zoneSaid.join(' | ')})`,
    )
    await ctx.shot('strands-unknown-moon-sign-1440', page.locator(`${VIEW} ${CARD}`))
    // review 1 (ruling C9; IN-strands §4): the kakṣyā dots per cell. Candra is a listed contributor on this date, yet
    // Śani's Candra cells in signs 0, 3, 4, 7, 10 and 11 hold no point all day (the engine's reading: test/ui S14-A2):
    // no dot there, open or filled, where a rule per contributor drew all twelve open; each dot titled with its state,
    // the gutter's key and the spoken list naming Śani's prastāra
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'Kakṣyā' }).click()
    await page.keyboard.press('Escape')
    await landed(ctx)
    const kx = await page.evaluate(
      ([sv, c]) => ({
        dots: [...document.querySelectorAll(`${sv} circle.st-kd, ${sv} circle.st-kd-open`)].map((d) => ({ sign: Number(d.getAttribute('data-sign')), k: Number(d.getAttribute('data-k')), state: d.getAttribute('data-state'), title: d.querySelector('title')?.textContent ?? '' })),
        key: [...document.querySelectorAll(`${sv} text.st-gk title`)].map((t) => t.textContent).find((t) => t.startsWith('Kakṣyā dots')) ?? '',
        said: [...document.querySelectorAll(`${c} .inst-spoken li`)].map((l) => l.textContent).find((t) => t.startsWith('Kakṣyā dots')) ?? '',
      }),
      [SVG, `${VIEW} ${CARD}`],
    )
    const MO = 6 // Candra's place in the kakṣyā order: Sa Ju Ma Su Ve Me Mo As
    const moOpen = kx.dots.filter((d) => d.k === MO && d.state === 'open').map((d) => d.sign)
    const noPoint = kx.dots.filter((d) => d.k === MO && [0, 3, 4, 7, 10, 11].includes(d.sign)).map((d) => `${d.sign} ${d.state}`)
    const badTitle = kx.dots.filter((d) => !d.title.endsWith(d.state === 'open' ? ': may hold a point' : ': a point'))
    ctx.check(
      moOpen.length > 0 && noPoint.length === 0 && badTitle.length === 0 && /^Kakṣyā dots at the plot’s left edge: \S+’s prastāra/.test(kx.key) && /^Kakṣyā dots: \S+’s prastāra, \d+ points?, \d+ may hold a point\.$/.test(kx.said),
      `S14-A2 per cell on 1987-08-24: Candra's kakṣyā of Śani's prastāra open in signs ${moOpen.join(' ')}, no dot in the six it gives no point all day${noPoint.length ? ` (drawn: ${noPoint.join(', ')})` : ''}; ${kx.dots.length - badTitle.length} of ${kx.dots.length} dots titled with their state; the key “${kx.key.slice(0, 70)}”; the spoken line “${kx.said}”`,
    )
    await ctx.shot('strands-s14a2-kakshya-24-1440', page.locator(`${VIEW} ${CARD}`))
    await page.locator(`${VIEW} ${CARD} .st-layers-b`).click()
    await page.locator(`${VIEW} ${CARD} .st-layers-p [role="radiogroup"][aria-label="Background"]`).getByRole('radio', { name: 'None' }).click()
    await page.keyboard.press('Escape')
    await landed(ctx)
    await unknownMarks(ctx, '1987-08-24, time unknown')
    await ctx.shot('strands-unknown-moon-sign-1280', page.locator(`${VIEW} .tr-st-row`))
    // the companion's gocara under each Moon sign (W14, W16): a verdict that differs between the signs says `varies`,
    // the rest plain; no panel-wide Varies tag
    const gocaraRead = (root) =>
      page.evaluate((r) => {
        const t = document.querySelector(`${r} table.gt`)
        const rows = [...(t?.querySelectorAll('tbody tr[data-body]') ?? [])]
        const verdictVaries = (tr) => [...tr.querySelectorAll('.vy')].some((v) => /^The verdict changes with the birth time/.test(v.getAttribute('title') ?? ''))
        const moonVy = (tr) => [...tr.querySelectorAll('.vy')].some((v) => /^The house from the Moon changes/.test(v.getAttribute('title') ?? ''))
        return {
          rows: rows.length,
          varies: rows.filter(verdictVaries).map((tr) => tr.getAttribute('data-body')),
          plain: rows.filter((tr) => !verdictVaries(tr) && /favourable|vedha/.test(tr.textContent)).length,
          moonVy: rows.filter(moonVy).length,
          panelTag: document.querySelector(r)?.closest('section, .panel, .tr-comp')?.querySelectorAll('.tag.varies').length ?? 0,
        }
      }, root)
    await ctx.setWindow(1440, 900)
    await landed(ctx)
    const comp = await gocaraRead(COMPANION)
    // review 3: the companion keeps the Moon-house and BAV columns, each Moon sign's house in the Varies mark, no cell cut
    const compCols = await page.evaluate((r) => {
      const t = document.querySelector(`${r} table.gt`)
      const cut = [...t.querySelectorAll('td, th')].filter((c) => c.scrollWidth > c.clientWidth + 0.5).map((c) => c.textContent.trim())
      return { head: [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim()).join(' | '), cut }
    }, COMPANION)
    ctx.check(comp.rows === 9 && comp.varies.length > 0 && comp.varies.length + comp.plain === 9 && comp.moonVy === 9 && comp.panelTag === 0 && compCols.head === 'Graha | Transit | Moon | Gocara | BAV | R/C' && compCols.cut.length === 0, `the companion's gocara under each Moon sign: ${comp.varies.length} verdicts vary (${comp.varies.join(' ')}), ${comp.plain} plain; each Moon-house cell names each sign's house (${comp.moonVy} of 9); columns ${compCols.head}; no cell cut (${compCols.cut.join(', ')}); no panel-wide tag (${comp.panelTag})`)
    // the lane's words in the label script under Devanagari labels
    const was = await modeNow(ctx)
    try {
      await ctx.setMode('hi')
      await toStrands(ctx, null)
      const hi = await laneRead()
      ctx.check(/[\u0900-\u097F]/.test(hi.text) && !/[āḍṣṭṇ]/.test(hi.text) && /undetermined$/.test(hi.text) && hi.lang !== null, `under Devanagari labels the lane reads “${hi.text}” (lang ${hi.lang}): the zones' names in the label script`)
      await ctx.shot('strands-unknown-moon-sign-hi-1440', page.locator(`${VIEW} .tr-st-row`))
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(was)
      await toStrands(ctx, null)
    }
    await pickView(ctx, 'Traditional')
    await page.locator(`${VIEW} .tr-saturn table.sat-t`).filter({ visible: true }).waitFor({ timeout: 30_000 })
    const sat = await page.evaluate((v) => {
      const sec = document.querySelector(`${v} .tr-saturn`)
      const bodies = [...sec.querySelectorAll('table.sat-t tbody')]
      return {
        zones: bodies.length,
        undetermined: bodies.filter((b) => b.querySelectorAll('tr').length === 1 && b.querySelector('.vy')?.textContent.trim() === 'undetermined').length,
        // review 4 (IN-strands §9): the reason in visible words after the mark, the mark's title its sentence
        why: bodies.filter((b) => {
          const why = b.querySelector('.sat-why')
          const vy = b.querySelector('.vy')
          return !!why && !!vy && why.getBoundingClientRect().width > 0 && /^\(.+\)$/.test(why.textContent.trim()) && (vy.getAttribute('title') ?? '').includes(why.textContent.trim().slice(1, -1))
        }).length,
        dated: sec.querySelectorAll('table.sat-t td.num').length,
        lanes: sec.querySelectorAll('.sat-tl .sat-row').length,
        laneUn: sec.querySelectorAll('.sat-tl .un-t').length,
        bars: sec.querySelectorAll('.sat-tl rect.raw').length,
      }
    }, VIEW)
    ctx.check(sat.zones > 0 && sat.undetermined === sat.zones && sat.why === sat.zones && sat.dated === 0 && sat.laneUn === sat.lanes && sat.bars === 0, `the Traditional Śani panel: ${sat.undetermined} of ${sat.zones} zones undetermined, ${sat.why} with the reason in visible words; ${sat.dated} dated cells; the timeline ${sat.laneUn} of ${sat.lanes} rows undetermined, ${sat.bars} bars`)
    await ctx.shot('transits-saturn-unknown-moon-sign-1440', page.locator(`${VIEW} .tr-saturn`))
    await page.locator(`${VIEW} .tr-gochara table.gt tbody tr[data-body]`).first().waitFor({ timeout: 30_000 })
    const trad = await gocaraRead(`${VIEW} .tr-gochara`)
    ctx.check(trad.rows === 9 && JSON.stringify(trad.varies) === JSON.stringify(comp.varies) && trad.varies.length + trad.plain === 9 && trad.moonVy === 9 && trad.panelTag === 0, `the Traditional gocara table: the same ${trad.varies.length} verdicts vary (${trad.varies.join(' ')}), ${trad.plain} plain; each Moon-house cell names each sign's house (${trad.moonVy} of 9); no panel-wide tag (${trad.panelTag})`)
    await ctx.shot('transits-gocara-unknown-moon-sign-1440', page.locator(`${VIEW} .tr-gochara`))
    // review 1 (ruling C9; W8): on 2026-09-20 Guru stands in Candra's kakṣyā of Karka, a cell that gives no point all
    // day though Candra's row varies: the table's kakṣyā cell stands plain, no Varies mark
    const ringK = await transitRing(ctx)
    await typeInstant(ctx, '2026-09-20 12:00')
    await ringMoved(ctx, ringK)
    const juK = await page.evaluate((v) => {
      const cell = [...document.querySelectorAll(`${v} .tr-gochara table.gt tbody tr[data-body="Ju"] td span[title^="Kakṣyā "]`)][0]
      return cell ? { title: cell.getAttribute('title'), vy: cell.querySelectorAll('.vy').length } : null
    }, VIEW)
    ctx.check(!!juK && /^Kakṣyā 7 of 8 .*, lord Moon: gave no point$/.test(juK.title) && juK.vy === 0, `the Traditional gocara table's Guru row on 2026-09-20: “${juK?.title}”, ${juK?.vy} Varies marks (the cell fixed for the day; its lord named in English in the English title)`)
    // review 2: and a cell that varies is marked. On 2026-12-01 Budha stands in the Lagna's kakṣyā of Tulā (1.2° from its
    // edges), a cell the engine lists; every row's kakṣyā cell against the engine's own list (ruling C9), each Varies
    // mark of the table and the SAV strip with words a screen reader hears (it heard the bare number)
    const ringD = await transitRing(ctx)
    await typeInstant(ctx, '2026-12-01 00:00')
    await ringMoved(ctx, ringD)
    await page.waitForFunction((v) => (document.querySelector(`${v} .tr-gochara table.gt tbody tr[data-body="Me"] span[title^="Kakṣyā "]`)?.getAttribute('title') ?? '').includes('lord the Lagna'), VIEW, { timeout: 30_000 })
    const kxRows = await page.evaluate(
      async ([v, name]) => {
        const api = window.jyotish
        const saved = (await api.listCharts()).value.find((x) => x.name === name)
        const r = await api.computeChart({ input: (await api.loadChart(saved.id)).value.input, settings: (await api.getSettings()).value.calc })
        const ind = r.ok ? (r.value.indeterminate ?? []) : null
        const whole = !!ind && ind.includes('ashtakavarga') && !ind.some((k) => k.startsWith('ashtakavarga.'))
        const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
        const LORD = { Saturn: 'Sa', Jupiter: 'Ju', Mars: 'Ma', Sun: 'Su', Venus: 'Ve', Mercury: 'Me', Moon: 'Mo', 'the Lagna': 'As' }
        const rows = [...document.querySelectorAll(`${v} .tr-gochara table.gt tbody tr[data-body]`)]
        const cells = rows.flatMap((tr) => {
          const cell = tr.querySelector('span[title^="Kakṣyā "]')
          if (!cell || !cell.querySelector('.pmark')) return []
          const P = tr.getAttribute('data-body')
          const s = AB.indexOf(tr.querySelector('.sab')?.textContent.trim() ?? '')
          const C = LORD[(cell.getAttribute('title') ?? '').match(/, lord (.+?)(?::|$)/)?.[1] ?? '']
          const vy = cell.querySelector('.vy')
          return [{ P, s, C, want: !!ind && (whole || ind.includes(`ashtakavarga.prastara.${P}.${C}.${s}`)), vy: !!vy, said: (vy?.querySelector('.sr-text')?.textContent ?? '').trim() }]
        })
        const marks = [...document.querySelectorAll(`${v} .tr-gochara table.gt .vy, ${v} .sav .vy`)]
        return {
          ok: !!ind,
          cells,
          marks: marks.length,
          silent: marks.filter((m) => !/varies|undetermined|birth time/.test(m.textContent)).map((m) => m.getAttribute('title')),
        }
      },
      [VIEW, UNKNOWN_24],
    )
    const kxOff = kxRows.cells.filter((c) => c.P === null || c.s < 0 || !c.C || c.vy !== c.want || (c.vy && !/birth time$/.test(c.said)))
    const me = kxRows.cells.find((c) => c.P === 'Me')
    ctx.check(
      kxRows.ok && kxRows.cells.length >= 7 && kxOff.length === 0 && !!me && me.C === 'As' && me.vy && kxRows.marks > 0 && kxRows.silent.length === 0,
      `the Traditional gocara table on 2026-12-01: ${kxRows.cells.filter((c) => c.vy).length} of ${kxRows.cells.length} kakṣyā cells marked as varying, exactly the cells the engine lists (Budha in the Lagna's kakṣyā of sign ${me ? me.s + 1 : '?'}: ${me?.vy ? `marked, “${me.said}”` : 'unmarked'}); ${kxRows.marks} Varies marks in the table and the SAV strip, ${kxRows.silent.length} without words for a screen reader${kxOff.length ? ` (not: ${kxOff.map((c) => `${c.P} ${c.C} ${c.s}: ${c.vy ? 'marked' : 'plain'}, the engine ${c.want ? 'lists' : 'fixes'} it`).join('; ')})` : ''}${kxRows.silent.length ? ` (silent: ${kxRows.silent.slice(0, 3).join('; ')})` : ''}`,
    )
    // the wheel under the Lagna-at-the-left orientation: no Lagna turns it (it varies over the date), Meṣa stays at the top
    const wheelAt = () =>
      page.evaluate((wsel) => {
        const svg = document.querySelector(`${wsel} svg.wheel-svg`)
        return { title: svg?.querySelector(':scope > title')?.textContent ?? '', texts: [...(svg?.querySelectorAll('text') ?? [])].map((t) => `${t.textContent}@${t.getAttribute('x')},${t.getAttribute('y')},${t.getAttribute('transform') ?? ''}`).join('|') }
      }, WHEEL)
    // a fixed instant, so both reads draw one transit chart (a live `now` is taken to the minute, and under load the
    // two reads can fall in different minutes)
    const ring0 = await transitRing(ctx)
    await typeInstant(ctx, '2027-03-01 12:00')
    await ringMoved(ctx, ring0)
    const top = await wheelAt()
    try {
      await setWheel(ctx, 'orientation', 'lagna-left')
      await ctx.openTab('Transits')
      await page.locator(`${WHEEL} svg.wheel-svg`).waitFor()
      const left = await wheelAt()
      ctx.check(top.texts.length > 0 && left.texts === top.texts && /Meṣa at the top: the Lagna that would turn the wheel varies over the birth date$/.test(left.title), `under Lagna at the left the wheel keeps Meṣa at the top (texts unmoved ${left.texts === top.texts}), its title saying why (“${left.title.slice(-80)}”)`)
    } finally {
      await setWheel(ctx, 'orientation', 'aries-top')
      await ctx.openTab('Transits')
    }
  })

  await ctx.step('Gocara Strands: S14-A1 no leader behind a label, a chip or a pill (the Delhi sky over 36 months from 2032-06-08, 2027-08-02 and 2030-06-01, and over a month from 2031-03-02, where Śani and Ketu run as one line; 1280 and 1440; English, IAST and Devanagari labels)', async () => {
    await toStrands(ctx, DELHI)
    const count = { partner: 0, strands: 0, wheel: 0 }
    const behind = []
    const gutter = []
    const cutZones = []
    const partnerAt = []
    const deva = []
    const was = await modeNow(ctx)
    const toMode = async (mode) => {
      await ctx.openTab('Overview')
      await ctx.setMode(mode)
      await toStrands(ctx, null)
    }
    const SIZES = [
      [1440, 900],
      [1280, 800],
    ]
    // one reading at a size: the leaders apart, those behind a label named; under Devanagari labels, the spoken list and
    // the drawing's titles in Latin forms (IN-strands §9; review 1: `Jupiter enters सिंह`)
    // the reading bites (review 1 of wave 3: S14-A1 read with no control): of two leaders in a scratch drawing laid over
    // the page, the one drawn across a label is found and the one stopping short of it is not
    await page.evaluate(() => {
      const ns = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(ns, 'svg')
      svg.setAttribute('id', 'st-lb-control')
      svg.setAttribute('width', '200')
      svg.setAttribute('height', '60')
      svg.setAttribute('style', 'position: fixed; left: 0; top: 0')
      svg.innerHTML = '<text x="40" y="30" font-size="12">Ju</text><path class="inst-leader" d="M20 26L80 26"/><path class="inst-leader" d="M20 26L37 26"/>'
      document.body.appendChild(svg)
    })
    const control = await page.evaluate(leadersBehind, ['#st-lb-control', '#st-lb-none'])
    await page.evaluate(() => document.getElementById('st-lb-control')?.remove())
    ctx.check(control.strands === 2 && control.behind.length === 1, `S14-A1's reading bites: of 2 leaders in a scratch drawing, ${control.behind.length} found behind its label (${control.behind.join('; ') || 'none'}; the one across it alone)`)
    const read = async (mode, at, w) => {
      await landed(ctx)
      const r = await page.evaluate(leadersBehind, [SVG, WHEEL])
      for (const k of Object.keys(count)) count[k] += r[k]
      behind.push(...r.behind.map((b) => `${mode} ${at} ${w}: ${b}`))
      if (mode === 'hi') {
        const odd = await page.evaluate(
          ([c, sv]) => [...document.querySelectorAll(`${c} .inst-spoken li`), ...document.querySelectorAll(`${sv} title`)].map((e) => e.textContent ?? '').filter((t) => /[ऀ-॥॰-ॿ]/.test(t)),
          [`${VIEW} ${CARD}`, SVG],
        )
        deva.push(...odd.map((t) => `${at} ${w}: “${t.slice(0, 60)}”`))
      }
      return r
    }
    // review 1: each label language by name (the step read the run's own and Devanagari, so English alone in a run
    // begun in English), the one the run began in put back after
    for (const mode of ['English', 'IAST', 'hi']) {
      await toMode(mode)
      for (const at of ['2032-06-08 12:00', '2027-08-02 16:00', '2030-06-01 12:00']) {
        // the wheel's leaders are read once its transit ring is the typed instant's (review 1: not the last one's)
        const ring0 = await transitRing(ctx)
        const moves = (await fieldNow(ctx)) !== at
        await typeInstant(ctx, at)
        if (moves) await ringMoved(ctx, ring0)
        for (const [w, h] of SIZES) {
          await ctx.setWindow(w, h)
          await read(mode, at, w)
          if (at.startsWith('2032')) {
            // review 4 (IN-strands §4): a zone the window cuts is open at the cut, unstroked, its `‹`/`›` titled with the passage
            const c = await page.evaluate((sv) => {
              const s = document.querySelector(sv)
              const rects = [...s.querySelectorAll('rect.st-zn-cut')]
              const titles = new Set(rects.map((r) => r.querySelector('title')?.textContent ?? ''))
              const go = [...s.querySelectorAll('text.st-zn-go')].map((t) => ({ glyph: [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join(''), title: t.querySelector('title')?.textContent ?? '' }))
              return { rects: rects.length, stroked: rects.filter((r) => getComputedStyle(r).stroke !== 'none').length, go: go.length, bad: go.filter((g) => !/^[‹›]$/.test(g.glyph) || !titles.has(g.title)).map((g) => `${g.glyph} “${g.title}”`) }
            }, SVG)
            cutZones.push({ at: `${mode} ${w}`, ...c })
            // review 1 (IN-strands §7): the Ref keys' words at 1440 in the label script, each with its language
            if (w === 1440) {
              const ref = await page.evaluate(
                (g) => [...document.querySelectorAll(`${g} label`)].map((l) => ({ text: l.textContent.trim(), lang: l.querySelector('[lang]')?.getAttribute('lang') ?? null })),
                `${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`,
              )
              const want = mode === 'hi' ? ['चन्द्र · लग्न · मेष', 'sa-Deva'] : ['Candra · Lagna · Meṣa', 'sa-Latn']
              ctx.check(ref.map((x) => x.text).join(' · ') === want[0] && ref.every((x) => x.lang === want[1]), `under ${mode} labels at 1440 the Ref keys read ${ref.map((x) => x.text).join(' · ')} (lang ${[...new Set(ref.map((x) => x.lang))].join(' ')}; want ${want.join(', ')})`)
            }
          }
          // the gutter's columns apart as drawn: sign name, house number and SAV each 3 px or more clear of the next
          for (const tight of await page.evaluate(gutterTight, SVG)) gutter.push(`${mode} ${w}: ${tight}`)
          if (mode === 'hi' && at.startsWith('2032')) {
            // review 4 (IN-strands §3): one form for a graha in the drawing, the charts' short form, as the gocara table
            // beside it writes it: the strand, staff and lane labels, the gutter key and (at 1280) the Ref keys
            const forms = await page.evaluate(
              ([v, c, cp]) => {
                const svg = `${v} ${c} svg.inst-svg`
                const own = (t) => [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join('').trim()
                return {
                  ref: [...document.querySelectorAll(`${v} ${c} [role="radiogroup"][aria-label="Reference"] label`)].map((l) => (l.querySelector('[aria-hidden="true"]') ?? l).textContent.trim()),
                  gk: own([...document.querySelectorAll(`${svg} text.st-gk`)].find((t) => /House counted/.test(t.querySelector('title')?.textContent ?? '')) ?? document.createElement('i')),
                  // (the page's English words beside a graha's name: `SAV`, a range's `range`, a pin's `natal`)
                  drawn: [...document.querySelectorAll(`${svg} text.st-sl, ${svg} text.st-sft, ${svg} text.st-gk`)].map(own).filter((t) => t !== 'SAV' && t !== 'range' && t !== 'natal'),
                  table: [...document.querySelectorAll(`${cp} table.gt tbody tr[data-body] .gab`)].map((b) => b.textContent.trim()),
                }
              },
              [VIEW, CARD, COMPANION],
            )
            const charts = new Set([...forms.table, 'ल'])
            const odd = forms.drawn.filter((t) => !charts.has(t))
            ctx.check(forms.table.length === 9 && forms.drawn.length > 0 && odd.length === 0 && forms.gk === 'चं' && (w === 1440 || forms.ref.join(' · ') === 'चं · ल · मे'), `under Devanagari labels at ${w} the drawing's ${forms.drawn.length} graha labels (${[...new Set(forms.drawn)].join(' ')}) are the gocara table's forms (${forms.table.join(' ')})${odd.length ? ` (not: ${odd.join(' ')})` : ''}; the gutter key ${forms.gk}${w === 1280 ? `, the Ref keys ${forms.ref.join(' · ')}` : ''}`)
            if (w === 1440) {
              await companion(ctx, 'Ledger')
              const lb = await page.locator(`${COMPANION} .st-lrow b`).allTextContents()
              await companion(ctx, 'Gocara')
              ctx.check(lb.length > 0 && lb.every((t) => charts.has(t)), `under Devanagari labels the Ledger's graha column is the charts' forms (${[...new Set(lb)].join(' ')})`)
            }
          }
          if (at.startsWith('2032')) await ctx.shot(`strands-s14a1-${mode}-${w}`, page.locator(`${VIEW} .tr-st-row`))
        }
      }
    }
    // review 1: a partner leader read, not assumed. Over 36 months these instants draw none (no strand there runs with
    // another as one line where its label stands); a month from 2031-03-02 (the instant at one third) draws Śani and
    // Ketu as one line, Śani's label led to it. From 36 months: 24, 12, 6, 3, 1; the instant then leaves the month's
    // window, which takes it at one third (IN-strands §6)
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
    const month = await page.locator('.st-zoom-v').filter({ visible: true }).textContent()
    // the window's and the event step's controls are the kit's key caps (IK §11; IN-strands §2, §7): the key drawn in
    // the cap, the action the name and title; at the shortest window Zoom in is aria-disabled, and its press says why
    // the window's caps stand in the shell's view bar, the event step's in the card's title row
    const caps = await page.evaluate(
      (v) =>
        [...document.querySelectorAll(`.st-zoom button, ${v} .st-step button`)]
          .filter((b) => b.getClientRects().length > 0)
          .map((b) => ({ kit: b.classList.contains('kcap-btn'), cap: b.querySelector('kbd')?.textContent ?? '', name: b.getAttribute('aria-label') ?? '', title: b.title, off: b.getAttribute('aria-disabled') === 'true' })),
      VIEW,
    )
    const said0 = await page.evaluate(() => (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim())
    // pressed from the keyboard: Playwright's click takes aria-disabled for disabled and waits (river.mjs alike)
    await page.getByRole('button', { name: 'Zoom in', exact: true }).focus()
    await page.keyboard.press('Enter')
    const shortest = await page
      .waitForFunction(
        (b) => {
          const t = (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim()
          return t !== b && t !== '' ? t : null
        },
        said0,
        { timeout: 5000 },
      )
      .then(
        (h) => h.jsonValue(),
        () => null,
      )
    const stayed = await page.locator('.st-zoom-v').filter({ visible: true }).textContent()
    const capsRead = caps.map((c) => `${c.cap} ${c.name}${c.off ? ' (aria-disabled)' : ''}`).sort()
    ctx.check(
      caps.every((c) => c.kit && c.title === c.name) &&
        capsRead.join(' | ') === '+ Zoom in (aria-disabled) | [ Previous station or sign crossing | ] Next station or sign crossing | − Zoom out' &&
        shortest === 'Window 1 month: the shortest' &&
        stayed === '1 mo',
      `the event step and the window are kit key caps, named and titled with their action (${capsRead.join(', ')}); at 1 month Zoom in, pressed, leaves ${stayed} and says “${shortest}”`,
    )
    // review 1 of wave 5 (IN-strands §2, §6): the key a cap names works while the cap has focus, as its press: `−` on
    // Zoom out and `+` on Zoom in (the view bar's group), `]` on Next and `[` on Previous (the card's title row), each
    // said as the press says it; `+` at the shortest window says the cap's limit words and changes nothing
    const liveNow = () => page.evaluate(() => (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim())
    const heardAfter = (prev) =>
      page
        .waitForFunction(
          (b) => {
            const t = (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim()
            return t !== b && t !== '' ? t : null
          },
          prev,
          { timeout: 10_000 },
        )
        .then(
          (h) => h.jsonValue(),
          () => null,
        )
    const zoomV = () => page.locator('.st-zoom-v').filter({ visible: true }).textContent()
    const keyed = []
    for (const [name, key] of [
      ['Zoom out', '-'],
      ['Zoom in', '+'],
      ['Zoom in', '+'],
      ['Next station or sign crossing', ']'],
      ['Previous station or sign crossing', '['],
    ]) {
      await page.getByRole('button', { name, exact: true }).focus()
      const prev = await liveNow()
      await page.keyboard.press(key)
      const said = await heardAfter(prev)
      if (key === ']' || key === '[') await landed(ctx)
      keyed.push({ name, key, said, mo: await zoomV(), focused: await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '') })
    }
    const [zo, zi, zl, nx, pv] = keyed
    ctx.check(
      keyed.every((k) => k.focused === k.name) &&
        zo.mo === '3 mo' &&
        /^Window 3 months, /.test(zo.said ?? '') &&
        zi.mo === '1 mo' &&
        /^Window 1 month, /.test(zi.said ?? '') &&
        zl.mo === '1 mo' &&
        zl.said === 'Window 1 month: the shortest' &&
        [nx, pv].every((k) => /^\S+ (turns|enters) /.test(k.said ?? '')),
      `the caps' keys on the focused caps: ${keyed.map((k) => `${k.key} on ${k.name} (focus kept ${k.focused === k.name}): ${k.mo}, “${k.said}”`).join('; ')}`,
    )
    const ring0 = await transitRing(ctx)
    await typeInstant(ctx, '2031-03-02 12:00')
    await ringMoved(ctx, ring0)
    let titled = 0
    for (const mode of ['hi', 'IAST', 'English']) {
      if (mode !== 'hi') await toMode(mode)
      for (const [w, h] of SIZES) {
        await ctx.setWindow(w, h)
        const r = await read(mode, '2031-03-02', w)
        const pt = await page.evaluate((sv) => [...document.querySelectorAll(`${sv} text.st-sl-pt`)].map((t) => t.querySelector('title')?.textContent ?? ''), SVG)
        titled += pt.filter((t) => /; runs with \S+ as one line here$/.test(t)).length
        partnerAt.push(`${mode} ${w}: ${r.partner} partner, ${r.strands} other strand, ${r.wheel} wheel leaders; ${pt.length} partner labels`)
        if (w === 1440 && mode !== 'IAST') await ctx.shot(`strands-s14a1-partner-${mode}-${w}`, page.locator(`${VIEW} .tr-st-row`))
      }
    }
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Zoom out', exact: true }).click()
    ctx.check(month === '1 mo' && count.partner > 0 && titled > 0, `S14-A1: over the month from 2031-03-02 (${month}) the strands' partner leaders are drawn and read (${partnerAt.join('; ')}); ${titled} partner labels titled with the graha they run with`)
    ctx.check(gutter.length === 0, `the gutter's sign names, house numbers and SAV stand 3 px or more apart in all three label scripts${gutter.length ? ` (${gutter.slice(0, 4).join('; ')})` : ''}`)
    ctx.check(
      cutZones.every((c) => c.rects > 0 && c.stroked === 0 && c.bad.length === 0) && cutZones.some((c) => c.go > 0),
      `the 2032 window's cut Śani zones are open at the window's edge: ${cutZones.map((c) => `${c.at} ${c.rects} cut, ${c.stroked} stroked, ${c.go} ‹/›${c.bad.length ? ` (${c.bad.join('; ')})` : ''}`).join('; ')}`,
    )
    ctx.check(
      count.partner + count.strands > 0 && count.wheel > 0 && behind.length === 0,
      `S14-A1: ${count.partner} partner leaders and ${count.strands} other strand leaders (stations, contacts), ${count.wheel} wheel leaders read; none enters another label, chip or pill${behind.length ? ` (${behind.slice(0, 4).join('; ')})` : ''}`,
    )
    ctx.check(deva.length === 0, `under Devanagari labels the spoken list and the drawing's titles hold Latin forms (IN-strands §9)${deva.length ? ` (not: ${deva.slice(0, 4).join('; ')})` : ''}`)
    await toMode(was)
    await page.locator(`${SVG} [data-hit="plot"]`).focus()
    await page.keyboard.press('n')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Gocara Strands: the first pan draws from the cache, the prefetch having asked its window (IN-strands §5; review 2 of wave 3)', async () => {
    await ctx.setWindow(1440, 900)
    // a fresh tab of the reference chart: its card on its first window, nothing panned
    await freshTab(ctx, REF)
    await toStrands(ctx, null)
    // the prefetcher asks the pan-out window once no view request waits and host B has answered the ledger (C101):
    // three requests on engine host B (the ledger, the series and the contacts over three spans), waited for until the
    // kit's prefetch count has stood at 0
    await prefetchLanded(ctx, 'Gocara Strands, first window')
    const t0 = await page.evaluate(() => performance.now())
    const hit = await page.locator(`${SVG} [data-hit="plot"]`).boundingBox()
    const [px, py] = [hit.x + hit.width / 2, hit.y + hit.height / 2]
    await page.mouse.move(px, py)
    await page.mouse.down()
    const pending = []
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(px - 10 * i, py)
      pending.push(...(await page.evaluate((c) => [...document.querySelectorAll(`${c} [data-pending]`)].map((e) => e.getAttribute('data-pending')), `${VIEW} ${CARD}`)))
    }
    await page.mouse.up()
    await page.mouse.move(2, 2)
    await landed(ctx)
    const asked = await page.evaluate((t) => (window.__verify?.viewRequests ?? []).filter((r) => r.at >= t).map((r) => r.label), t0)
    ctx.check(asked.length === 0 && pending.length === 0, `a drag of 80 px from the first window, its prefetch landed: no view request (${asked.join(' ') || 'none'}), nothing pending in its 8 moves (${[...new Set(pending)].join(' ') || 'none'})`)
  })

  await ctx.step('Gocara Strands: a pan, a zoom and a SHIFT frame at 1440 and 1280 (INSTRUMENTS §1.11; review 2 of wave 3)', async () => {
    await toStrands(ctx, REF)
    const plot = page.locator(`${SVG} [data-hit="plot"]`)
    // the frame times of what `act` draws, its replies landed: the registry's frames since its count before
    const timed = async (act) => {
      const n0 = (await registry(ctx, ID)).frameCount
      await act()
      await landed(ctx)
      return framesSince(await registry(ctx, ID), n0)
    }
    // a SHIFT runs on the motion layer, the static layer hidden behind it, to its end
    const layerHidden = (hidden) => page.waitForFunction(([sv, on]) => (document.querySelector(`${sv} [data-layer="static"]`)?.getAttribute('visibility') === 'hidden') === on, [SVG, hidden])
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await landed(ctx)
      const runs = { pan: [], zoom: [], shift: [] }
      const frames = { pan: 0, zoom: 0, shift: 0 }
      const lost = []
      for (let run = 0; run < 3; run++) {
        // a pan: 120 wheel steps of 2 px over the plot, later and then back on the next run (inside the window fetched)
        const b = await plot.boundingBox()
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        const pan = await timed(async () => {
          for (let i = 0; i < 120; i++) await page.mouse.wheel(run % 2 ? -2 : 2, 0)
        })
        await page.mouse.move(2, 2)
        // a zoom: 120 presses of + and − in turn
        await plot.focus()
        const zoom = await timed(async () => {
          for (let i = 0; i < 120; i++) await page.keyboard.press(i % 2 ? '-' : '=')
        })
        // a SHIFT: R 9 times, each to its end (the three references three times round; some 42 frames each, so a run
        // stays inside the 600 frame times the registry keeps)
        const shift = await timed(async () => {
          for (let i = 0; i < 9; i++) {
            await page.keyboard.press('r')
            await layerHidden(true)
            await layerHidden(false)
          }
        })
        for (const [k, f] of Object.entries({ pan, zoom, shift })) {
          if (!f.sample?.length) {
            lost.push(`${k} run ${run + 1}: ${f.n} frames`)
            continue
          }
          runs[k].push(p95(f.sample))
          frames[k] += f.sample.length
        }
      }
      const load = `load ${loadavg()[0].toFixed(2)}`
      for (const [k, what] of [
        ['pan', 'a pan frame, the p95 of 120 wheel steps of 2 px'],
        ['zoom', 'a zoom frame, the p95 of 120 presses of + and −'],
        ['shift', 'a SHIFT frame, the p95 of the frames of 9 SHIFTs'],
      ]) {
        const ms = runs[k].length ? medianOf(runs[k]) : null
        ctx.check(ms !== null && ms <= PERF_BUDGET.frameMs, `${what} at ${w} (the median of 3 runs, ${frames[k]} frames) ${ms === null ? 'not measured' : `${ms.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs}; ${load})`)
      }
      ctx.check(lost.length === 0, `at ${w} each timed run recorded its frames whole${lost.length ? ` (not: ${lost.join('; ')})` : ''}`)
    }
    await ctx.setWindow(1440, 900)
    await plot.focus()
    await page.keyboard.press('n')
    await landed(ctx)
  })

  await ctx.step('Gocara Strands: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toStrands(ctx, REF)
    await auditInstrument(ctx, ID, { away: () => ctx.openTab('Overview'), back: () => toStrands(ctx, null), keys: KEYS, noProbe: NO_PROBE })
    await toStrands(ctx, null)
    // review 1: the card's accessibility tree in the log (the showing view's card: a tab in the background keeps its own)
    console.log(`S14 axTree:\n${await page.locator(`${VIEW} ${CARD}`).ariaSnapshot()}`)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    // the kit's copy check waits for the button's `copied` to revert (its rest check), so T-IDLE watches the
    // instrument alone
    await copyEqualsSpoken(ctx, ID)
    await idle(ctx, ID)
    await perf(ctx, ID, {
      cold: () => coldMount(ctx),
      focus: async (p) => {
        await p.locator(`${SVG} [data-hit="plot"]`).focus()
        await settled(ctx, ID)
      },
      scrubKey: 'ArrowRight',
    })
    await page.keyboard.press('n')
    // R-R: the axis, staff and gutter paint within 150 ms; the ledger, the strands and the contacts are the named
    // exceptions, each within its figure from the view's first request (INSTRUMENTS-PORT §6.6 Performance); the plot's
    // `strands: computing` goes with the first strand that lands (SCOPE C76: its own `data-pending`). Each run is a
    // first mount with the cache empty (SCOPE C59): an <Activity> keeps the Transit view once shown and the tab keeps its
    // segment (R-Q), so the strands' one cold way in is the segment, `Strands` pressed on a fresh tab of the reference
    // chart (the kit's remount helper) whose Transit view stands on Traditional with its own requests answered
    await viewSwitch(ctx, ID, {
      cold: async () => {
        await freshTab(ctx, REF)
        await ctx.openTab('Transits')
        await page.locator(`${VIEW} .tr-gochara table.gt tbody tr[data-body]`).first().waitFor({ timeout: 30_000 })
        await page.locator(`${VIEW} .tr-saturn table.sat-t`).waitFor({ timeout: 30_000 })
        await page.waitForFunction((v) => document.querySelector(`${v} .tr-events`)?.getAttribute('aria-busy') === 'false', VIEW, { timeout: 30_000 })
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      },
      // trial charts of the reference chart on host B, as the kit makes and sends them (`hostBLoad`; the kit checks host
      // B busy at each press and no request refused)
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => pickView(ctx, 'Strands'),
      exceptions: { ledger: 200, strands: 350, 'Saturn strand': 350, 'Jupiter strand': 350, 'Rāhu strand': 350, 'Ketu strand': 350, contacts: 500 },
    })
    await toStrands(ctx, null)
  })

  await ctx.step('Gocara Strands: 1440 and 1280, light and dark', async () => {
    await toStrands(ctx, REF)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ])
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setWindow(w, h)
        await ctx.setTheme(theme)
        await landed(ctx)
        // review 1: the window's shot from the workspace's top (a focus moved earlier left it scrolled 38 px)
        const top = await page.evaluate(() => {
          const ws = document.querySelector('.tab-panel:not([style*="none"]) .workspace') ?? document.querySelector('.workspace')
          ws.scrollTop = 0
          return ws.scrollTop
        })
        ctx.check(top === 0, `at ${w} ${theme} the workspace stands at its top for the window's shot (${top})`)
        // review 1 of wave 5 (IN-strands §7): the title row's visible group words (`Ref`, `Event`; at 1280 none, the
        // brackets alone) are hidden from the accessibility tree, the groups carrying the names (the Event label was read
        // twice: group `Event`, then text `Event`)
        if (theme === 'parchment-light') {
          const gw = await page.evaluate((v) => {
            const step = document.querySelector(`${v} .st-step[role="group"]`)
            return { name: step?.getAttribute('aria-label') ?? null, labels: [...document.querySelectorAll(`${v} .st-step-l`)].filter((l) => l.getClientRects().length > 0).map((l) => `${l.textContent.trim()}${l.getAttribute('aria-hidden') === 'true' ? '' : ' (read)'}`) }
          }, VIEW)
          ctx.check(
            gw.name === 'Event' && gw.labels.join(' | ') === (w === 1440 ? 'Ref | Event' : ''),
            `at ${w} the title row's group words are hidden from the accessibility tree, the Event group named by its aria-label (“${gw.name}”; shown: ${gw.labels.join(', ') || 'none'})`,
          )
        }
        // review 2 (IN-strands §4): every staff line drawn across the plot carries its label, and each end-tick's graha is
        // named in its group's label (at 1280 the Lagna's line ran unlabelled, its label confined to the plot's left)
        const sf = await page.evaluate((sv) => {
          const s = document.querySelector(sv)
          const lines = [...s.querySelectorAll('line.st-sf:not(.st-sf-mr)')]
          const across = [...new Set(lines.filter((l) => !l.classList.contains('st-sf-tick')).map((l) => l.getAttribute('data-staff')))]
          const ticks = [...new Set(lines.filter((l) => l.classList.contains('st-sf-tick')).map((l) => l.getAttribute('data-staff')))]
          const labels = [...s.querySelectorAll('text.st-sft')]
          const own = (t) => [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
          return { across, ticks, unlabelled: across.filter((id) => !labels.some((t) => t.getAttribute('data-staff') === id)), words: labels.map(own) }
        }, SVG)
        const staffLeft = (await registry(ctx, ID)).counts.staffLeft ?? 0
        ctx.check(sf.across.length > 0 && sf.unlabelled.length === 0 && staffLeft === 0 && sf.words.length >= sf.across.length + sf.ticks.length, `at ${w} ${theme}: ${sf.across.length} staff lines drawn across (${sf.across.join(' ')}), ${sf.ticks.length} end-ticks (${sf.ticks.join(' ') || 'none'}), every one named (${sf.words.join(' · ')}); unlabelled ${sf.unlabelled.join(' ') || 'none'}, staffLeft ${staffLeft}`)
        await ctx.shot(`strands-${w}-${theme.replace('parchment-', '')}`)
        await ctx.shot(`strands-card-${w}-${theme.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
      }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  // IN-strands §8 (SCOPE C118; review 1 of the freeze pass): under both zone settings the note line draws three
  // Unverified keys, each Badge beside words of its own; the card picks their form by the line's width before the series
  // land (the full words where they and the note's `+99` fit, else each zone's name alone), and the line stays one row.
  // Read on the drawn card, its choice against the keys' widths in both forms cloned beside the line (the review found
  // only the split's key ever drawn, the zone keys measured on clones alone).
  await ctx.step('Gocara Strands: the three Unverified keys under both zone settings (the degree window, Kaṇṭaka from the Lagna), drawn on the card at 1440 and 1280', async () => {
    const zoneKeys = () => page.evaluate((c) => [...document.querySelectorAll(`${c} .st-ukey`)].length, `${VIEW} ${CARD}`)
    try {
      await setTransitSetting(ctx, 'Sāṛhe Sātī', 'transits.sadeSati.basis', 'degreeWindow')
      await setTransitSetting(ctx, 'Kaṇṭaka', 'transits.kantaka.reference', 'lagna')
      await toStrands(ctx, REF)
      await page.waitForFunction((c) => document.querySelectorAll(`${c} .st-ukey`).length === 3, `${VIEW} ${CARD}`, { timeout: 30_000 }).catch(() => undefined)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await landed(ctx)
        const nk = await page.evaluate(noteKeys, [VIEW, CARD])
        const keys = nk?.keys ?? []
        const words = keys.map((k) => k.words)
        const FULL = ['BAV split at 4', 'Sāṛhe Sātī: degree window', 'Kaṇṭaka: from Lagna']
        const SHORT = ['BAV split at 4', 'Sāṛhe Sātī', 'Kaṇṭaka']
        const drawn = words.join(' | ') === FULL.join(' | ') ? 'full' : words.join(' | ') === SHORT.join(' | ') ? 'short' : 'neither'
        // the card's choice is the one the drawn widths make: the full words where they fit beside `+99`
        const fits = !!nk && nk.full <= nk.room
        ctx.check(
          !!nk && keys.length === 3 && drawn === (fits ? 'full' : 'short') && drawn === (w === 1280 ? 'short' : 'full'),
          `at ${w} the note line draws the three keys in ${drawn} words (“${words.join(' | ')}”): the full form takes ${nk?.full.toFixed(1)} px and the short ${nk?.short.toFixed(1)} px against ${nk?.room.toFixed(1)} px (the line less \`+99\` and the gap), so the ${fits ? 'full' : 'short'} form is the one that fits`,
        )
        const bad = keys.filter((k) => !(k.badge === 'Unverified' && k.unverified && k.gap >= 3.5 && k.gap <= 6 && k.mid <= 1.5 && k.inLine && k.size >= 10 && k.h <= 18 && k.lost <= 0.5))
        ctx.check(
          !!nk && keys.length === 3 && bad.length === 0 && nk.h <= 18.5 && nk.end <= 0.5 && (nk.clear === null || nk.clear >= 6) && nk.ruleBadge === 0,
          `at ${w} each key's Badge stands 4 px after its own words, drawn as one run of text (${keys.map((k) => `${k.words} ${k.gap.toFixed(1)} px, middles ${k.mid.toFixed(1)} px apart, inside the line ${k.inLine}, ${k.lost.toFixed(1)} px off the run's width`).join('; ')}); the line one row (${nk?.h} px), the keys ${nk?.end?.toFixed(1)} px from its end, ${nk?.clear === null ? 'no note' : `${nk?.clear?.toFixed(1)} px from the note`}; Badges on the rule line ${nk?.ruleBadge}${bad.length ? `; off: ${bad.map((k) => k.words).join(', ')}` : ''}`,
        )
        ctx.check(
          /^A convention, unverified: the strand widths split the BAV at 4/.test(keys[0]?.title ?? '') && /Sāṛhe Sātī by degree window \(natal Moon ± 45°\)/.test(keys[1]?.title ?? '') && /Kaṇṭaka Śani counted from the Lagna/.test(keys[2]?.title ?? ''),
          `at ${w} each key's title is its whole account, whatever words are drawn (${keys.map((k) => `“${k.title.slice(0, 50)}…”`).join('; ')})`,
        )
        await ctx.shot(`strands-zone-keys-${w}`, page.locator(`${VIEW} ${CARD}`))
      }
    } finally {
      await setTransitSetting(ctx, 'Sāṛhe Sātī', 'transits.sadeSati.basis', 'sign')
      await setTransitSetting(ctx, 'Kaṇṭaka', 'transits.kantaka.reference', 'moon')
      await toStrands(ctx, REF)
      await page.waitForFunction((c) => document.querySelectorAll(`${c} .st-ukey`).length === 1, `${VIEW} ${CARD}`, { timeout: 30_000 }).catch(() => undefined)
      ctx.check((await zoneKeys()) === 1, `back under the default zone settings the note line draws the split's key alone (${await zoneKeys()})`)
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Gocara Strands: under Devanagari numerals no figure the card draws, titles or says is in Latin digits but its citation, the axis scale, the rule line and the note line’s key included (INSTRUMENTS §1.10, SCOPE C23), at 1440 and 1280', async () => {
    await ctx.setNumerals('devanagari')
    try {
      await toStrands(ctx, REF)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await landed(ctx)
        const r = await page.evaluate(cardFigures, `${VIEW} ${CARD}`)
        ctx.check(!!r && r.deva > 0 && /[\u0966-\u096F]/.test(r.scale ?? '') && r.latin.length === 0, `at ${w} the card's ${r?.deva} texts, titles and names with figures carry no Latin digit but the citation (the axis scale “${r?.scale}”)${r?.latin.length ? `: ${r.latin.length}, ${r.latin.slice(0, 6).join(' | ')}` : ''}`)
        await ctx.shot(`strands-deva-numerals-${w}`, page.locator(`${VIEW} ${CARD}`))
      }
    } finally {
      await ctx.setNumerals('latin')
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Gocara Strands: state coverage (Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '12:00 pm', place: 'Tromsø', tz: 'Europe/Oslo' })
    await toStrands(ctx, REF)
    await stateCoverage(ctx, ID, {
      modes: {
        // review 4: Copy as text is the spoken list in every state (the reference chart's selection, the unknown time,
        // the polar place); the button's `copied` reverts on its own timer before the audit watches the card
        'the Strands view': async () => {
          await toStrands(ctx, null)
          await copyEqualsSpoken(ctx, ID)
          // review 1: the copy pressed again once the kit's is done (its button back at rest), the showing card's list
          // before and after it against what the page wrote, the first line that differs named, and the spoken lists in
          // the page counted. The write is read in the page (`navigator.clipboard.writeText`'s argument, the write
          // passed on), never from the pasteboard, which is one for every e2e run on the machine (review 1 of wave 5:
          // this check read another run's copy there)
          const copyBtn = `${VIEW} ${CARD} .inst-h button[aria-label$=" as text"]`
          const before = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
          await page.evaluate(() => {
            const cb = navigator.clipboard
            const own = Object.getOwnPropertyDescriptor(cb, 'writeText')
            const write = cb.writeText
            const wrote = []
            cb.writeText = (t) => {
              wrote.push(String(t))
              return write.call(cb, t)
            }
            window.__strandsCopy = { wrote, stop: () => (own ? Object.defineProperty(cb, 'writeText', own) : delete cb.writeText) }
          })
          await page.locator(copyBtn).click()
          await page.waitForFunction(() => window.__strandsCopy.wrote.length > 0, null, { timeout: 5000 }).catch(() => undefined)
          const wrote = await page.evaluate(() => {
            const w = window.__strandsCopy
            w.stop()
            delete window.__strandsCopy
            return w.wrote.at(-1) ?? null
          })
          const copied = (wrote ?? '').split('\n')
          const after = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
          const cards = await page.locator(`${CARD} .inst-spoken`).count()
          const lines = Math.max(before.length, after.length, copied.length)
          const at = Array.from({ length: lines }, (_, i) => i).find((i) => before[i] !== copied[i] || after[i] !== copied[i])
          ctx.check(wrote !== null && at === undefined, `the showing card's spoken list (${before.length} lines before the copy, ${after.length} after; ${cards} spoken lists in the page) is the ${copied.length} lines the page wrote${wrote === null ? ' (no write read)' : ''}${at === undefined ? '' : ` (line ${at + 1}: before “${before[at]}”, after “${after[at]}”, copied “${copied[at]}”)`}`)
          await page.waitForFunction((b) => document.querySelector(b)?.getAttribute('data-state') === 'idle', copyBtn)
        },
      },
      states: {
        'second chart': async () => {
          await secondChartTab(ctx)
          return async () => toStrands(ctx, REF)
        },
        'labels=hi': async () => {
          const was = await modeNow(ctx)
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            await ctx.setMode(was)
          }
        },
        'unknown time': async () => {
          await toStrands(ctx, UNKNOWN)
          await page.evaluate(() => document.activeElement?.blur?.())
          await page.keyboard.press('Escape')
          return async () => {
            await inspectNone(ctx)
            await toStrands(ctx, REF)
          }
        },
        'polar place': async () => {
          await toStrands(ctx, POLAR)
          // review 2: the polar drawing (the Lagna's staff and the pins near the pole) in the shots, at both widths
          for (const [w, h] of [
            [1440, 900],
            [1280, 800],
          ]) {
            await ctx.setWindow(w, h)
            await landed(ctx)
            await ctx.shot(`strands-polar-${w}`, page.locator(`${VIEW} .tr-st-row`))
          }
          await ctx.setWindow(1440, 900)
          await landed(ctx)
          return async () => toStrands(ctx, REF)
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit: { away: () => ctx.openTab('Overview'), back: () => toStrands(ctx, null), keys: KEYS, noProbe: NO_PROBE },
      perf: { cold: () => coldMount(ctx) },
      noonScopes: [`${VIEW} ${CARD}`, COMPANION, INSPECTOR],
      // the inspector at a focus for the noon scan: the natal Moon selected on the wheel (INSTRUMENTS.md T-STATE)
      focus: () => inspectMoon(ctx),
      companion: COMPANION,
      eq: (mode, state) => strandsEq(ctx, mode, state),
    })
    await devStrings(ctx, ID)
    for (const name of [POLAR, UNKNOWN, DELHI, REF]) {
      await chartTab(ctx, name).click()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
      await ctx.openTab('Transits')
      await pickView(ctx, 'Traditional')
    }
    // leave on the tab the run began on, checked once its selection settles (SCOPE C168)
    await backOn(ctx, startedOn)
  })
}
