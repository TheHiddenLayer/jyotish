/**
 * T1-07 Kāraka Ladder (S11; docs/spec/redesign/IN-karaka.md; INSTRUMENTS-PORT §6.3): the Jaimini view's instrument
 * under the Cara kāraka table, on charts made through the intake sheet (the reference Chennai chart, the same date with
 * the time unknown, the Tromsø chart). T-TRAD; T-ANG and T-COUNT against the engine; T-EQ and T-LINK with the table;
 * the keys (the rows, Enter, Show how's D, ⇧D and esc, the focus kept inside the card); the Show how step kept per tab
 * (R-Q); a scheme change; the tie chart (`under 1″` at full precision, the engine's tie under whole seconds of arc);
 * the unknown time (R-K, one treatment of a role on the table, the Kārakāṃśa card and the ladder); then the kit's audits
 * at rest and at each Show how step, Copy as text, T-IDLE, T-PERF, the cold view switch and state coverage.
 */
import { readFileSync } from 'node:fs'
import { auditInstrument, axTree, checkFrames, coldMount, copyEqualsSpoken, countMarks, devStrings, eqCompanion, freshTab, hostBLoad, idle, linkBothWays, perf, readMarks, registry, ruleBadgeProblems, ruleRoom, settled, stateCoverage, traditionManifest, valueOf, viewSwitch } from '../../lib/instruments.mjs'
import { startTab } from './sandhi.mjs'

const ID = 'karaka'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
// the showing tab's Jaimini view (a view switched away stays in the DOM, hidden by its Activity)
const VIEW = '.tab-panel:not([style*="none"]) .view-jaimini'
const COMPANION = `${VIEW} section.jm-k`
// the panels with charts the noon scan reads under an unknown time: the Kārakāṃśa card with its D9 chart (IN-karaka
// §13.6; review 3 of the JA layers: it was not scanned) and the Rāśi dṛṣṭi panel with its D1 chart, whose tokens speak
// each graha's day path and the Ascendant with no degree under an unknown time (U2 §2; review of the S11 wave 3, the
// shell's request: the D1 chart was left out for a reason U2 no longer gives)
const CHART_PANELS = [`${VIEW} section.jm-kk`, `${VIEW} section.jm-d`]
// the noon scan's scopes: T1-07's (the card, the table, the inspector) and the two chart panels
const NOON_SCOPES = [CARD, COMPANION, ...CHART_PANELS, 'aside.inspector']
// the drawing group's name (IN-karaka §5, A11Y-008): Latin letters, no `Kāraka`, in every label mode
const GROUP_NAME = 'Ladder of the roles, ranked by degrees advanced in the sign'
// the package's node budget for the drawing (INSTRUMENTS-PORT §6.3 Performance)
const NODES_MAX = 400
const SHEET = '.view-birthform .bf-sheet'
export const REF = 'E2E Karaka Chennai 1987'
export const UNKNOWN = 'E2E Karaka Chennai, time unknown'
export const POLAR = 'E2E Karaka Tromso 1995'
/** The reference date at 06:16:49 IST: AmK Ra and BK Mo the same to the whole second (`19°34′54″`), 0.57″ apart. */
export const TIE = 'E2E Karaka Chennai tie'
export const AK1980 = 'E2E Karaka Chennai 1980'
/** An unknown birth time whose AK holds all day while its navāṃśa changes (Ve, D9 Ta until 14:49 IST, then Ge). */
export const AK_HOLDS = 'E2E Karaka Chennai 1986, time unknown'
/** An unknown birth time whose AK and kārakāṃśa hold all day (Ju, D9 Le): nothing on the Kārakāṃśa card varies. */
export const AK_STEADY = 'E2E Karaka Chennai 1986-01-03, time unknown'
/** 11 June 1990 04:52 IST: Rāhu's circle and tick too close for either construction label inside his span (SCOPE C21). */
export const RAHU_TIGHT = 'E2E Karaka Chennai 1990-06-11'
/** 30 June 1990 04:52 IST: the Mo–Ra inset over Rāhu's row takes the room of one of his labels at 1440 and 1280. */
export const RAHU_INSET = 'E2E Karaka Chennai 1990-06-30'
/** 13 February 1990 04:52 IST: Ra and Me 0°00′15″ apart, flagged; their magnifier inset stands at 1440 and 1280. */
export const MAG_TIGHT = 'E2E Karaka Chennai 1990-02-13'
/**
 * The second chart T-STATE covers (IK.md §16, ruling I7): test/fixtures/instrument-states.json `secondChart` (Delhi
 * 2000), saved under a name of its own. The sample opens unsaved and an earlier step may close its tab, and a twin made
 * through the intake stands at the gazetteer's New Delhi, not the fixture's place, so the kit's reading of the state
 * (the active chart at the fixture's instant and place) would not hold.
 */
const SECOND = 'E2E Karaka second chart'

/**
 * The Kārakāṃśa head's tag (jaiminiView `KARAKAMSHA_DAY_MARKED`, `D9_CHART_MARKED`, `karakamshaTag`; IN-karaka §13.6)
 * and a marked value's spoken words (planetFacts `VARIES_SR`).
 */
const KARAKAMSHA_DAY_MARKED = 'The birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, each value with a dotted underline gives its range, or its values in turn, over the birth day; the others hold all day.'
const D9_CHART_MARKED = 'In the D9 chart, each value with a dotted underline is the working chart’s, and it changes with the birth time.'
const VARIES_SR = ', varies with birth time'

/** T-TRAD: the Cara kāraka card as the pre-port build drew it (IN-karaka §8), at 1280 × 800 and 1440 × 900. */
const HEADERS = ['Kāraka', 'Graha', 'Advanced', 'AKĀtmakāraka', 'AmKAmātyakāraka', 'BKBhrātṛkāraka', 'MKMātṛkāraka', 'PiKPitṛkāraka', 'PKPutrakāraka', 'GKJñātikāraka', 'DKDārakāraka']
const TRAD = {
  1280: { regions: ['section: Cara kāraka चरकारक', 'table: '], headers: HEADERS, segment: null, w: 460.5, visible: true },
  1440: { regions: ['section: Cara kāraka चरकारक', 'table: '], headers: HEADERS, segment: null, w: 540.5, visible: true },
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

/** The chart tab of a name, then its Jaimini view with the ladder's JA series landed and the ladder audited. */
export async function toJaimini(ctx, name) {
  const page = ctx.page
  if (name) {
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Jaimini')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await landed(ctx)
}

/** The ladder's JA series landed (no held `[data-pending]` area in the card, IN-karaka §13.1), then its audit. */
async function landed(ctx) {
  await ctx.page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), `${VIEW} ${CARD}`, { timeout: 30_000 })
  await settled(ctx, ID)
}

/** The series names of the ladder's held areas and notes (karaka/requests.ts), and their landing budgets (INSTRUMENTS-PORT §6.3). */
const CHANGES = 'kāraka changes'
const RANGES = 'advancement ranges'
const DAY = 'holders over the day'
const LANDS_MS = { [CHANGES]: 200, [RANGES]: 350, [DAY]: 200 }

/**
 * The engine's JA records for a saved chart, asked as the ladder asks them (IN-karaka §13.1): on a known time JA1 over
 * the birth ± 2 h and JA2 over ± U (U the chart's `sensitivity.uncertaintySec` to the second), with the chart's
 * alternates (JA3) and assignments; on an unknown one JA4.
 */
async function engineLayers(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const calc = (await api.getSettings()).value.calc
    const r = await api.computeChart({ input: file.input, settings: calc, opts: { sensitivity: true } })
    if (!r.ok) return null
    const c = r.value
    const val = (x) => (x.ok ? x.value : null)
    if (c.unknownTime !== undefined) return { unknown: true, day: val(await api.karakaDay({ input: c.input, settings: c.settings })) }
    const u = Math.round(c.sensitivity?.uncertaintySec ?? 0)
    return {
      unknown: false,
      u,
      assignments: c.karakas.assignments,
      alternates: c.karakas.alternates ?? null,
      changes: val(await api.karakaOrderStability({ input: c.input, settings: c.settings, windowSec: 7200 })),
      ranges: u > 0 ? val(await api.advancementRange({ input: c.input, settings: c.settings, uncertaintySec: u })) : null,
    }
  }, name)
}

/**
 * The keyed marks of one frame read from the drawn geometry (lib `readMarks`): `{ key → value at its first point }`
 * (a diamond's top vertex, at its instant; a cap's top end), with the frame's definition.
 */
async function keyedReadings(ctx, frame) {
  const per = await readMarks(ctx, ID)
  const def = (await registry(ctx, ID)).frameDefs[frame] ?? null
  const out = {}
  for (const m of per[frame] ?? []) if (m.key) out[m.key] = m.value
  return { def, at: out }
}

/** Seconds per 0.01 px of a time frame: T-TIME's tolerance, the drawing's 2-decimal coordinates read back. */
const tolSecOf = (def) => (def ? ((def.f.t1 - def.f.t0) * 86400 * 0.01) / def.f.W : 0)

/** The events a change mark's or a change target's title tells (`AmK, 2 changes: A; B.`: `A`, `B`). */
const toldIn = (title) => title.slice(title.indexOf(': ') + 2).replace(/\.$/, '').split('; ')

/**
 * The change marks of a time frame as drawn (IN-karaka §13.3, §13.6): each mark's events (`data-ids`, else `data-id`),
 * each read from its own top vertex (the n tops of a mark of n events, in time order); its count text, its title and
 * how many events the title tells; the change target the pointer finds at the mark's centre (`elementFromPoint`, the
 * mark scrolled to the middle of the window), which must tell each of the mark's events; and no two change targets
 * overlapping (review 3 of the JA layers: targets grown to 24 px stood over their neighbours', and the pointer on one
 * diamond named another's change). `events` maps each event's key to its instant.
 */
async function changeMarks(ctx, frame) {
  const per = await readMarks(ctx, ID)
  const def = (await registry(ctx, ID)).frameDefs[frame] ?? null
  const dom = await ctx.page.evaluate(
    ([svg, fr]) => {
      const s = document.querySelector(svg)
      const counts = [...(s?.querySelectorAll('text.kl-evt') ?? [])].filter((t) => /^×\d+$/.test((t.firstChild?.nodeValue ?? '').trim()))
      const marks = [...(s?.querySelectorAll(`path.kl-ev[data-frame="${fr}"]`) ?? [])].map((p) => {
        const title = p.querySelector('title')?.textContent ?? ''
        p.scrollIntoView({ block: 'center', inline: 'nearest' })
        const r = p.getBoundingClientRect()
        const at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
        const hit = at instanceof SVGRectElement && (at.dataset.hit ?? '').startsWith('ev:') ? at : null
        return {
          id: p.dataset.id,
          ids: (p.dataset.ids ?? p.dataset.id ?? '').split(' '),
          n: Number(p.dataset.n ?? 1),
          title,
          count: counts.filter((t) => t.querySelector('title')?.textContent === title).map((t) => (t.firstChild?.nodeValue ?? '').trim()),
          hit: hit ? { key: hit.dataset.hit, ev: (hit.dataset.ev ?? '').split(' '), title: hit.querySelector('title')?.textContent ?? '' } : null,
          under: hit ? null : at ? `${at.tagName.toLowerCase()}${at.getAttribute('data-hit') ? `[data-hit="${at.getAttribute('data-hit')}"]` : ''}` : 'nothing',
        }
      })
      const box = (h) => ({ key: h.dataset.hit, x0: Number(h.getAttribute('x')), y0: Number(h.getAttribute('y')), x1: Number(h.getAttribute('x')) + Number(h.getAttribute('width')), y1: Number(h.getAttribute('y')) + Number(h.getAttribute('height')) })
      const targets = [...(s?.querySelectorAll('rect.inst-hit[data-hit^="ev:"]') ?? [])].map(box)
      const overlaps = targets.flatMap((a, i) => targets.slice(i + 1).filter((b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).map((b) => `${a.key} and ${b.key}`))
      return { marks, overlaps }
    },
    [SVG, frame],
  )
  const events = {}
  const bad = dom.overlaps.map((x) => `the change targets ${x} overlap`)
  for (const mk of dom.marks) {
    const pts = (per[frame] ?? []).find((x) => x.key === mk.id && x.tag === 'path')?.points ?? null
    if (!pts || pts.length < mk.ids.length) bad.push(`${mk.id}: ${pts ? pts.length : 'no'} vertices read for ${mk.ids.length} events`)
    else mk.ids.forEach((k, i) => (events[k] = valueOf(def, pts[i])))
    // the mark names its events (title and target) and counts them where it has two or more
    const told = mk.title.slice(mk.title.indexOf(': ') + 2).split('; ').length
    if (mk.n !== mk.ids.length || told !== mk.n) bad.push(`${mk.id}: ${mk.ids.length} keys, n ${mk.n}, its title tells ${told}`)
    if (mk.count.join(' ') !== (mk.n > 1 ? `×${mk.n}` : '')) bad.push(`${mk.id}: count ${mk.count.join(' ') || 'none'} for ${mk.n} events`)
    if (!mk.hit) bad.push(`${mk.id}: no change target under its centre (${mk.under})`)
    else if (!mk.ids.every((k) => mk.hit.ev.includes(k)) || !toldIn(mk.title).every((x) => toldIn(mk.hit.title).includes(x))) bad.push(`${mk.id}: the target under its centre, ${mk.hit.key}, tells "${mk.hit.title}"`)
  }
  return { def, marks: dom.marks, events, bad }
}

/** A rank's holders as the ladder keys them (`data-holders`): its runs in turn, a tie's grahas joined by `/`. */
export function dayRuns(rk) {
  const runs = []
  for (const st of rk.stretches) {
    const last = runs[runs.length - 1]
    if (last && last.start === st.start && last.end === st.end) last.st.push(st)
    else runs.push({ start: st.start, end: st.end, st: [st] })
  }
  const advs = rk.stretches.flatMap((st) => (st.advancement ? [st.advancement] : []))
  return {
    holders: runs.map((r) => r.st.flatMap((x) => (x.planet ? [x.planet] : [])).join('/') || '-').join(' '),
    allDay: runs.length === 1 && runs[0].st.length === 1 ? runs[0].st[0].planet : null,
    changes: runs.slice(1).map((r) => r.start),
    lo: advs.length ? Math.min(...advs.map((a) => a.lo)) : null,
    hi: advs.length ? Math.max(...advs.map((a) => a.hi)) : null,
  }
}

/**
 * The kārakāṃśa over the day as the ladder and the Kārakāṃśa card write it (layout `karakamshaGroups`): JA4's entries
 * grouped by instant into runs, an item per AK (or AKs tied) in the order they first hold, each with the D9 signs of its
 * stretches; whether its grahas vary (more than one item) and its signs (more than one D9 sign over the day); and the
 * card's marks in order, one per fact that varies (IN-karaka §13.6, W8, W14): an item's grahas `g` (a tie's `tie` in
 * its grahas' mark), its signs `s`.
 */
export function karakamshaItems(day) {
  const runs = []
  for (const e of day?.karakamsha ?? []) {
    const last = runs[runs.length - 1]
    if (last && last.start === e.start && last.end === e.end) last.entries.push(e)
    else runs.push({ start: e.start, end: e.end, entries: [e] })
  }
  const items = []
  for (const run of runs) {
    const planets = run.entries.map((e) => e.atmakaraka)
    const it = items.find((x) => x.planets.join('/') === planets.join('/')) ?? items[items.push({ planets, signs: [] }) - 1]
    for (const e of run.entries) if (e.d9Sign !== null && !it.signs.includes(e.d9Sign)) it.signs.push(e.d9Sign)
  }
  const grahas = items.length > 1
  const signs = new Set(items.flatMap((it) => it.signs)).size > 1
  return { items, grahas, signs, marks: items.flatMap((it) => [...(grahas ? ['g'] : []), ...(signs && it.signs.length ? ['s'] : [])]) }
}

/** An advancement truncated to the minute (`19°00′`) and a day range as the ladder and table write it (jaiminiView `karakaDayRange`). */
const dm = (x) => {
  const t = Math.floor(x * 60)
  return `${Math.floor(t / 60)}°${String(t % 60).padStart(2, '0')}′`
}
export const dayRangeText = (lo, hi) => (dm(lo) === dm(hi) ? dm(lo) : `${dm(lo)}–${dm(hi)}`)

/** `A`, `A and B`, `A, B and C` (the ladder's note). */
const joinAnd = (xs) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** The alternate schemes' heads (IN-karaka §13.5). */
const ALT_HEAD = { eight: 'with Ra', sevenNoPitri: 'no PiK', sevenMatruPutraSame: 'MK/PK' }

/**
 * The known-time layers as drawn (in the page): the heads, each row's Margin text and its alternates' cells by
 * `data-col`, the flagged Margin cells (`<row>:<word>`), the rows' kārakas and grahas (their targets, in order), the
 * Changes column's diamonds.
 */
function readLayers(svg) {
  const s = document.querySelector(svg)
  const own = (t) => (t?.firstChild?.nodeValue ?? '').trim()
  const texts = [...(s?.querySelectorAll('text') ?? [])]
  const alt = {}
  for (const t of texts.filter((x) => /^alt\d$/.test(x.dataset.col ?? ''))) (alt[t.dataset.col] ??= []).push({ row: Number(t.dataset.row), p: t.dataset.p ?? '', text: own(t) })
  return {
    heads: texts.filter((t) => t.classList.contains('kl-h')).map(own),
    alt,
    // a flagged Margin cell: its words in --caution (`may swap`, `may tie`, `may change`, or a tie's `tie`, §13.3)
    flagged: texts.filter((t) => t.dataset.col === 'd' && t.classList.contains('kl-cau') && /^(may (swap|tie|change)|tie)$/.test(own(t))).map((t) => `${t.dataset.row}:${own(t)}`),
    rows: [...(s?.querySelectorAll('rect.inst-hit[data-hit^="r"]') ?? [])].sort((a, b) => Number(a.dataset.hit.slice(1)) - Number(b.dataset.hit.slice(1))).map((h) => ({ k: h.dataset.k ?? '', p: h.dataset.p ?? '' })),
    zone: s?.querySelectorAll('rect.kl-uz').length ?? -1,
    // the Changes column's axis at its ends (review 2: `birth` between them read `−2 h birth +2 h`), and the birth
    // rule's head label
    axis: texts.filter((t) => t.classList.contains('inst-tick-t') && /^[−+]\d+\u00a0h$/.test(own(t))).map(own),
    head: texts.filter((t) => t.classList.contains('inst-tick-t') && /^birth( |$)/.test(own(t))).map(own),
  }
}

/** The boundaries an event crosses (IN-karaka §13.3): a move from rank f to rank t crosses min(f, t) to max(f, t) − 1. */
const boundsOf = (ev) => new Set(ev.moves.flatMap((mv) => Array.from({ length: Math.abs(mv.toRank - mv.fromRank) }, (_, i) => Math.min(mv.fromRank, mv.toRank) + i)))

/**
 * The Margin cells JA1 flags (IN-karaka §13.3), worked out from the engine's events within (−U, U] and the rows as drawn
 * (`{ k, p }` in order), each `<row>:<word>`, sorted: a held row whose boundaries to the next held row (its rank to that
 * row's rank − 1, in the scheme's names; the vacant PiK of `sevenNoPitri` is no rank) carry such an event, its word by
 * the nearest of them (`may swap` a plain crossing, `may tie` a tie it starts, else `may change`, read backward at or
 * before the birth); else a tie's first holder (`tie`) or the role a tie leaves vacant (`may change`) where such an
 * event starts or ends a tie of any of the tied grahas.
 */
function expectedFlags(rows, scheme, inU) {
  const names = [...new Set(rows.map((r) => r.k))].filter((k) => !(scheme === 'sevenNoPitri' && k === 'PiK'))
  const nearest = (es) => [...es].sort((a, b) => Math.abs(a.atMs) - Math.abs(b.atMs) || a.atMs - b.atMs)[0] ?? null
  const word = (e) => {
    const back = e.atMs <= 0
    const [starts, ends] = back ? [e.tiesEnded, e.tiesStarted] : [e.tiesStarted, e.tiesEnded]
    return e.kind === 'cross' && starts.length === 0 && ends.length === 0 ? 'may swap' : e.kind === 'cross' && starts.length > 0 ? 'may tie' : 'may change'
  }
  const out = new Map()
  rows.forEach((r, i) => {
    const j = rows.findIndex((x, n) => n > i && x.p)
    if (!r.p || j < 0) return
    const [lo, hi] = [names.indexOf(r.k), names.indexOf(rows[j].k)]
    const e = nearest(inU.filter((ev) => [...boundsOf(ev)].some((b) => b >= lo && b < hi)))
    if (e) out.set(i, word(e))
  })
  rows.forEach((r, i) => {
    if (out.has(i) || (scheme === 'sevenNoPitri' && r.k === 'PiK')) return
    const j = rows.findIndex((x, n) => n > i && x.p)
    const tieRow = !!r.p && j >= 0 && rows[j].k === r.k
    let a = i
    while (!r.p && a > 0 && !rows[a].p) a--
    const karaka = tieRow ? r.k : !r.p ? rows[a].k : null
    const tied = karaka === null ? [] : rows.filter((x) => x.k === karaka && x.p).map((x) => x.p)
    if (tied.length < 2) return
    if (inU.some((ev) => [...ev.tiesStarted, ...ev.tiesEnded].some((t) => t.some((p) => tied.includes(p))))) out.set(i, tieRow ? 'tie' : 'may change')
  })
  return [...out].map(([i, w]) => `${i}:${w}`).sort()
}

/**
 * The JA layers on a known birth time against the engine (IN-karaka §13.3–13.5): the Changes column's diamonds read
 * back to JA1's instants (T-TIME, every event drawn and nothing else), the Margin cells flagged exactly where an event
 * lies within ±U, the ±U caps read back to JA2's intervals (T-ANG; drawn exactly where an interval is 2.5 px or wider),
 * and the Other schemes cells as JA3's assignments.
 */
async function knownLayers(ctx, name, label) {
  const ja = await engineLayers(ctx, name)
  const got = await ctx.page.evaluate(readLayers, SVG)
  const st = await cardState(ctx)
  const e = await registry(ctx, ID)
  const evs = ja?.changes?.events ?? []
  // JA1: each mark's events keyed `<boundary>@<atMs>`, each read from its own top vertex to its event's instant; every
  // event drawn once on each boundary it crosses, as many as the scene counts; each mark counted, titled and a target
  // that tells as many events as it draws (review 2: two diamonds 0.01 px apart read as one, with no title)
  const t = await changeMarks(ctx, 'kl-t')
  const tol = tolSecOf(t.def)
  const bad = [...t.bad]
  const keys = Object.keys(t.events)
  for (const k of keys) {
    const ev = evs.find((x) => String(x.atMs) === k.split('@')[1])
    if (!ev) bad.push(`${k}: no engine event`)
    else if (Math.abs(t.events[k] - ev.jdUt) * 86400 > tol) bad.push(`${k} reads ${((t.events[k] - ev.jdUt) * 86400).toFixed(2)} s from the engine (> ${tol.toFixed(2)})`)
  }
  const crossings = evs.reduce((n, ev) => n + new Set(ev.moves.flatMap((mv) => Array.from({ length: Math.abs(mv.toRank - mv.fromRank) }, (_, i) => Math.min(mv.fromRank, mv.toRank) + i))).size, 0)
  for (const ev of evs) if (!keys.some((k) => k.endsWith(`@${ev.atMs}`))) bad.push(`the event at ${ev.atMs} ms not drawn`)
  ctx.check(
    !!ja?.changes && !!t.def && got.heads.includes('Changes') && bad.length === 0 && keys.length === crossings && (e.counts.changes ?? 0) === keys.length && (e.counts.changeMarks ?? 0) === t.marks.length,
    `${label}: T-TIME, the Changes column's ${t.marks.length} marks (${t.marks.filter((x) => x.n > 1).map((x) => `×${x.n}`).join(' ') || 'none merged'}) draw ${keys.length} events read from the drawn geometry, JA1's ${evs.length} events at ${evs.map((x) => x.atMs).join(', ') || 'none'} ms on ${crossings} boundaries within ${tol.toFixed(2)} s (0.01 px), each mark titled and a target${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
  )
  // the Margin words: a cell flagged exactly where an event lies within (−U, U]; the note names the nearest change
  const inU = evs.filter((x) => ja.u > 0 && x.atMs > -1000 * ja.u && x.atMs <= 1000 * ja.u)
  const flags = expectedFlags(got.rows, ja.changes?.scheme ?? '', inU)
  const near = evs.length ? evs.reduce((a, b) => (Math.abs(b.atMs) < Math.abs(a.atMs) ? b : a)) : null
  const sign = near ? (near.atMs < 0 ? '−' : '+') : ''
  // a nearest change that changes the AK is said in the AK's words (review 3 of the JA layers)
  const nearAk = !!near && near.moves.some((mv) => mv.fromRank === 0 || mv.toRank === 0)
  // the ±U zone where it is 3 px wide or more (§13.3, a 1e-6 px tolerance: the default U = 5 min is exactly 3 px on
  // the 72 px column over ±2 h), cut about the labels in it: its width on the column's frame, reported
  const zoneW = t.def ? (2 * ja.u * t.def.f.W) / ((t.def.f.t1 - t.def.f.t0) * 86400) : 0
  const head = ja.u > 0 ? [`birth ±${Math.round(ja.u / 60)} min`, 'birth'] : ['birth']
  ctx.check(
    [...got.flagged].sort().join(' ') === flags.join(' ') &&
      (near ? (nearAk ? st.note.includes('nearest change: ') : st.note.includes(`nearest change ${Math.abs(near.atMs) < 1000 ? `under 1\u00a0s ${near.atMs < 0 ? 'before' : 'after'} the birth` : sign}`)) : st.note.includes('no change within ±2')) &&
      (ja.u > 0 ? /within the (assumed|recorded) ±/.test(st.note) : true) &&
      (got.zone > 0) === ((e.counts.uZone ?? 0) === 1) &&
      (got.zone > 0) === (zoneW >= 3 - 1e-6) &&
      got.axis.join(' ') === '−2\u00a0h +2\u00a0h' &&
      got.head.length === 1 &&
      head.includes(got.head[0].replace(/\u00a0/g, ' ')),
    `${label}: the Margin cells flagged ${got.flagged.join(' ') || 'none'} (row:word; worked out from JA1, ${flags.join(' ') || 'none'}) for ${inU.length} events within ±${ja.u} s; the note "${st.note}"; the ±U zone ${zoneW.toFixed(2)} px wide in ${got.zone} pieces (drawn from 3 px); the Changes axis ${got.axis.join(' · ')}, the birth rule's head "${got.head.join(' | ')}"`,
  )
  // JA2: each interval's caps, keyed `<graha>:lo<i>` and `<graha>:hi<i>`, read back on the plot's ruler within 0.01°,
  // drawn exactly where the interval is 2.5 px wide or more and the end is the range's own: a range that wraps the
  // sign runs on across 0° and 30°, so its first interval's low end and its last's high end take no cap (§13.4)
  const kl = await keyedReadings(ctx, 'kl')
  const P = kl.def?.f?.P ?? 0
  const bandBad = []
  let wide = 0
  for (const a of ja.assignments.filter((x) => x.planet && x.advancement !== null)) {
    const range = ja.ranges?.byPlanet?.[a.planet]
    const ivs = range?.intervals ?? []
    ivs.forEach(([lo, hi], i) => {
      const px = ((hi - lo) * P) / 30
      if (px >= 2.5) wide += 1
      for (const [end, v, own] of [
        ['lo', lo, !(range.wraps && i === 0)],
        ['hi', hi, !(range.wraps && i === ivs.length - 1)],
      ]) {
        const key = `${a.planet}:${end}${i}`
        const drawn = key in kl.at
        if (drawn !== (px >= 2.5 && own)) bandBad.push(`${a.planet} interval ${i}'s ${end} end, ${px.toFixed(2)} px wide${own ? '' : ' at the sign’s edge'}, ${drawn ? 'capped' : 'not capped'}`)
        if (drawn && Math.abs(kl.at[key] - v) > 0.01) bandBad.push(`${a.planet} interval ${i}'s ${end} end reads ${kl.at[key]?.toFixed(4)} for ${v.toFixed(4)}`)
      }
    })
  }
  ctx.check(
    (ja.u > 0) === !!ja.ranges && bandBad.length === 0 && (e.counts.bands ?? 0) + (e.counts.brackets ?? 0) === wide,
    `${label}: T-ANG, the ±U bands' caps read from the drawn geometry, JA2's ${wide} intervals of 2.5 px or more within 0.01° (U ${ja.u} s; ${e.counts.bands ?? 0} bands, ${e.counts.brackets ?? 0} brackets, ${e.counts.bandsUnderTick ?? 0} under their ticks)${bandBad.length ? ` (${bandBad.slice(0, 4).join('; ')})` : ''}`,
  )
  // JA3: the Other schemes' heads and a cell on each drawn row (a vacant role's row included), the role the row's graha
  // holds there (`—` for none, and on a row with no graha)
  const altBad = []
  const alts = ja.alternates ?? []
  alts.forEach((a, i) => {
    if (!got.heads.includes(ALT_HEAD[a.scheme])) altBad.push(`no head ${ALT_HEAD[a.scheme]}`)
    const cells = got.alt[`alt${i}`] ?? []
    if (cells.length !== st.rows || new Set(cells.map((c) => c.row)).size !== st.rows) altBad.push(`${a.scheme}: ${cells.length} cells on ${new Set(cells.map((c) => c.row)).size} of ${st.rows} rows`)
    for (const c of cells) {
      const want = (c.p && a.assignments.find((x) => x.planet === c.p)?.karaka) || '—'
      if (c.text !== want) altBad.push(`${a.scheme} row ${c.row} (${c.p || 'no graha'}): "${c.text}" for ${want}`)
    }
  })
  ctx.check(alts.length === 2 && altBad.length === 0, `${label}: the Other schemes column, ${alts.map((a) => a.scheme).join(' and ')}, each row's role as JA3's alternates${altBad.length ? ` (${altBad.slice(0, 4).join('; ')})` : ''}`)
}

/**
 * The day ladder as drawn (in the page; IN-karaka §13.6): per kāraka its holders (`data-holders`, else the one
 * holder's `data-p`), its Advanced and Held texts, its range's extent in px (its washes and caps; a range under 6 px is
 * a bracket, its lines at the row's middle, and one under 2.5 px a cap alone; review 2 of the S11 wave 4); the heads;
 * the axis lines; the visible texts holding U+2192 (W3: the arrow is drawn, never written, outside a title).
 */
function readDay(svg) {
  const s = document.querySelector(svg)
  const own = (t) => (t?.firstChild?.nodeValue ?? '').trim()
  const rows = {}
  for (const t of s?.querySelectorAll('text[data-row]') ?? []) {
    const r = (rows[t.dataset.k] ??= { holders: null, adv: null, d: null, dTitle: '' })
    if (t.dataset.col === 'g' && r.holders === null) r.holders = t.dataset.holders || t.dataset.p || own(t)
    if (t.dataset.col === 'adv') r.adv = own(t)
    if (t.dataset.col === 'd') [r.d, r.dTitle] = [own(t), t.querySelector('title')?.textContent ?? '']
  }
  const bands = {}
  for (const b of s?.querySelectorAll(':is(rect.kl-band, line.kl-band-e)[data-k]') ?? []) {
    const [x0, x1] = b.tagName === 'rect' ? [Number(b.getAttribute('x')), Number(b.getAttribute('x')) + Number(b.getAttribute('width'))] : [Number(b.getAttribute('x1')), Number(b.getAttribute('x2'))]
    const e = (bands[b.dataset.k] ??= [Infinity, -Infinity])
    e[0] = Math.min(e[0], x0)
    e[1] = Math.max(e[1], x1)
  }
  const texts = [...(s?.querySelectorAll('text') ?? [])]
  return {
    rows,
    bands,
    heads: texts.filter((t) => t.classList.contains('kl-h')).map(own),
    axis: s?.querySelectorAll('line.inst-fr').length ?? -1,
    arrows: texts.filter((t) => [...t.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.includes('→'))).length,
  }
}

/** The day's kārakāṃśa (in the page): the ladder's signs (`data-col="kk"`) and the Kārakāṃśa card's (`[data-kk]`), as written. */
/**
 * In the page: each arrow between the day's holders (`.kh-arw`, IN-karaka §13.6) against the visible elements beside
 * it (a screen reader's `to` left out): how far its middle stands from theirs, so an arrow set as a block (the codes
 * stacked one per line) is caught.
 */
export function arrowsInline(sel) {
  /** The right (`end`) or left edge of the visible glyphs in `e` (no white space, no screen reader's words); null for none. */
  const glyphX = (e, end) => {
    const xs = []
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const v = t.nodeValue ?? ''
      const i = v.search(/\S/)
      if (i < 0 || t.parentElement?.closest('.visually-hidden, .sr-text')) continue
      const range = document.createRange()
      range.setStart(t, i)
      range.setEnd(t, v.trimEnd().length)
      for (const q of range.getClientRects()) if (q.width > 0) xs.push(end ? q.right : q.left)
    }
    return xs.length ? (end ? Math.max(...xs) : Math.min(...xs)) : null
  }
  const seen = (e) => !!e && !e.matches('.visually-hidden, .sr-text')
  const mid = (r) => (r.top + r.bottom) / 2
  return [...document.querySelectorAll(sel)].map((a) => {
    let p = a.previousElementSibling
    while (p && !seen(p)) p = p.previousElementSibling
    let n = a.nextElementSibling
    while (n && !seen(n)) n = n.nextElementSibling
    const ra = a.getBoundingClientRect()
    const offs = [p, n].filter(Boolean).map((e) => Math.abs(mid(e.getBoundingClientRect()) - mid(ra)))
    // the gaps to the code before it and the text after it: their glyphs, not their boxes (a code's box may be wider, and
    // a range over an element counts the boxes inside it: review 1 of the S11 wave 3, the fix's run read a code's 20 px
    // slot inside its mark as the code, 3 px from the arrow)
    const [pr, nl] = [p && glyphX(p, true), n && glyphX(n, false)]
    const gaps = pr === null || nl === null || !p || !n ? null : [ra.left - pr, nl - ra.right]
    return { at: a.closest('[data-holders], dd')?.textContent?.trim() ?? '', n: offs.length, off: Math.max(0, ...offs), gaps }
  })
}

/**
 * The arrows of `arrowsInline` out of line: one with nothing seen beside it, its middle more than 2 px from theirs, or
 * its gaps to the code before it and the text after it more than 1 px apart (3 px each, IN-karaka §13.6).
 */
export const arrowFaults = (inline) => inline.filter((a) => a.n === 0 || a.off > 2 || !a.gaps || Math.abs(a.gaps[0] - a.gaps[1]) > 1)

/** The arrows of `arrowsInline` in words: each distinct pair of gaps, then the first offenders (`arrowFaults`) with their places. */
export const arrowWords = (inline, off) =>
  `${[...new Set(inline.map((a) => a.gaps?.map((g) => g.toFixed(1)).join('/')))].join(', ')}${off.length ? ` (${off.slice(0, 3).map((a) => `${a.at}: ${a.off.toFixed(1)} px off, gaps ${a.gaps?.map((g) => g.toFixed(1)).join('/')}`).join('; ')})` : ''}`

/**
 * In the page: each cell's visible text (a screen reader's words left out) against the cell's content box: how far it
 * runs past the box on either side (0 where it fits), and its width.
 */
function textOverrun(sel) {
  return [...document.querySelectorAll(sel)].map((td) => {
    const c = td.getBoundingClientRect()
    const cs = getComputedStyle(td)
    const [l, r] = [c.left + parseFloat(cs.paddingLeft), c.right - parseFloat(cs.paddingRight)]
    const walk = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
    let [a, b] = [Infinity, -Infinity]
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!t.nodeValue.trim() || t.parentElement.closest('.visually-hidden, .sr-text')) continue
      const range = document.createRange()
      range.selectNodeContents(t)
      for (const q of range.getClientRects()) [a, b] = [Math.min(a, q.left), Math.max(b, q.right)]
    }
    return { text: td.textContent.trim(), w: b - a, over: a === Infinity ? 0 : Math.max(0, b - r, l - a) }
  })
}

function readKarakamshaDay([view, svg]) {
  const own = (t) => (t?.firstChild?.nodeValue ?? '').trim()
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  return {
    ladder: [...document.querySelectorAll(`${svg} text[data-col="kk"]`)].map(own),
    card: [...document.querySelectorAll(`${view} section.jm-kk dd.kk [data-kk]`)].map(text),
    ak: text(document.querySelector(`${view} section.jm-kk .jm-kv dd`) ?? document.createElement('i')),
    akHolders: document.querySelector(`${view} section.jm-kk .jm-kv dd [data-holders]`)?.getAttribute('data-holders') ?? null,
  }
}

/**
 * The ladder's kārakāṃśa row over the day (IN-karaka §13.6), read in the page: its texts in order (their words, class,
 * `data-col` and whether a Varies rule piece lies under the whole of each), and the AK row's graha (its words and class).
 */
function readLadderKarakamsha(svg) {
  const el = document.querySelector(svg)
  const kk = el?.querySelector('text[data-col="kk"]')
  if (!el || !kk) return null
  const live = (x) => !x.closest('[data-layer="motion"]')
  const y = Number(kk.getAttribute('y'))
  const rules = [...el.querySelectorAll('line.kl-vyr')].filter((l) => live(l) && Math.abs(Number(l.getAttribute('y1')) - y - 3) < 0.01).map((l) => [Number(l.getAttribute('x1')), Number(l.getAttribute('x2'))])
  const own = (t) => (t.firstChild?.nodeValue ?? '').trim()
  const akRow = el.querySelector('text[data-col="g"][data-k="AK"]')
  return {
    akRow: akRow ? `${own(akRow)} ${akRow.getAttribute('class')}` : null,
    texts: [...el.querySelectorAll('text')]
      .filter((t) => live(t) && Math.abs(Number(t.getAttribute('y')) - y) < 0.01)
      .map((t) => {
        const x0 = Number(t.getAttribute('x'))
        const x1 = x0 + Number(t.dataset.w)
        return { text: own(t), cls: t.getAttribute('class') ?? '', col: t.dataset.col ?? null, ruled: rules.some(([a, b]) => x0 >= a - 0.01 && x1 <= b + 0.01) }
      }),
  }
}

/**
 * The Kārakāṃśa card's marks over the day (IN-karaka §13.6), read in the page: each `.vy` child of its `dd` (what it
 * marks, `g` for grahas, `s` for signs, `t` for a tie; its rule; its codes' own rules and its signs' display), the `D9`
 * and ` · ` texts, whether a mark holds them and the room each leaves its neighbours' glyphs (`gaps`: before and after,
 * px; null where it has none), and the graha codes and signs no mark holds.
 */
function readKarakamshaMarks(view) {
  const dd = document.querySelector(`${view} section.jm-kk dd.kk`)
  if (!dd) return null
  const cs = (el) => getComputedStyle(el)
  /** The right (`end`) or left edge of the visible glyphs in `e` (no white space, no screen reader's words); null for none. */
  const glyphX = (e, end) => {
    const xs = []
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const v = t.nodeValue ?? ''
      const i = v.search(/\S/)
      if (i < 0 || t.parentElement?.closest('.visually-hidden, .sr-text')) continue
      const range = document.createRange()
      range.setStart(t, i)
      range.setEnd(t, v.trimEnd().length)
      for (const q of range.getClientRects()) if (q.width > 0) xs.push(end ? q.right : q.left)
    }
    return xs.length ? (end ? Math.max(...xs) : Math.min(...xs)) : null
  }
  /** The nearest sibling of `el` in direction `step` with visible glyphs. */
  const beside = (el, step) => {
    for (let e = step < 0 ? el.previousElementSibling : el.nextElementSibling; e; e = step < 0 ? e.previousElementSibling : e.nextElementSibling) if (!e.matches('.visually-hidden, .sr-text') && glyphX(e, false) !== null) return e
    return null
  }
  const gap = (a, b) => (a && b ? glyphX(b, false) - glyphX(a, true) : null)
  const outside = (sel) => [...dd.querySelectorAll(sel)].filter((el) => !el.closest('.vy')).length
  return {
    marks: [...dd.querySelectorAll(':scope > .vy')].map((vy) => ({
      kind: vy.querySelector('.gab') ? 'g' : vy.querySelector('b[data-kk]') ? 's' : '?',
      rule: `${cs(vy).textDecorationLine} ${cs(vy).textDecorationStyle}`,
      codes: [...vy.querySelectorAll('.gab')].map((el) => cs(el).textDecorationLine),
      signs: [...vy.querySelectorAll('b[data-kk]')].map((el) => cs(el).display),
      // its words for a screen reader (each mark says `varies` once, last) and whether it draws a glyph
      sr: [...vy.querySelectorAll('.sr-text')].map((el) => el.textContent).join(''),
      drawn: glyphX(vy, false) !== null,
    })),
    // the screen reader's words outside every mark
    srOut: [...dd.querySelectorAll('.sr-text')].filter((el) => !el.closest('.vy')).map((el) => el.textContent).join(''),
    // the card's head tag, and whether its D9 chart marks a value
    tag: document.querySelector(`${view} section.jm-kk .jm-head .tag.varies`)?.getAttribute('title') ?? null,
    chartMarked: document.querySelector(`${view} section.jm-kk figure.chart :is(.vy, .varies)`) !== null,
    fixed: [...dd.querySelectorAll('span.t3')].filter((el) => /^(D9|·)$/.test(el.textContent.trim())).map((el) => ({ text: el.textContent.trim(), marked: !!el.closest('.vy'), gaps: [gap(beside(el, -1), el), gap(el, beside(el, 1))] })),
    plain: { codes: outside('.gab'), signs: outside('b[data-kk]') },
    all: { codes: dd.querySelectorAll('.gab').length, signs: dd.querySelectorAll('b[data-kk]').length },
  }
}

/**
 * The check of the Kārakāṃśa card's marks against JA4's day (`karakamshaItems`): a mark per fact that varies, in order,
 * each ruled dotted, drawing a glyph, saying `varies` once, last, its codes each ruled and its signs inline (review 2 of
 * the S11 wave 3: the dd said it once for all its marks, and a tie's item drew an empty mark); every code plain where the
 * grahas hold all day and every sign where the signs do; `D9` and ` · ` outside every mark, a space's room (2 px or
 * more) from the glyphs beside them: `D9` from the sign after it, ` · ` from both sides (review 1 of the S11 wave 3, the
 * fix's run: `D9Cp·Mo`, the spaces trimmed, passed); the head tagged only where the AK or the kārakāṃśa varies, its
 * title the lines' meaning and the D9 chart's where that chart marks a value (review 2: the tag stood on a steady day,
 * its title the lines' alone). Returns `[ok, words]` for `ctx.check`.
 */
function karakamshaMarksCheck(got, day, label) {
  const want = karakamshaItems(day)
  const kinds = got?.marks.map((x) => x.kind).join(' ') ?? ''
  const varies = want.grahas || want.signs || !(day && dayRuns(day.ranks[0]).allDay)
  const tag = varies ? `${KARAKAMSHA_DAY_MARKED}${got?.chartMarked ? ` ${D9_CHART_MARKED}` : ''}` : null
  const bad = got
    ? [
        ...got.marks.filter((x) => !x.drawn).map((x) => `${x.kind} empty`),
        ...got.marks.filter((x) => !x.sr.endsWith(VARIES_SR) || x.sr.indexOf(VARIES_SR) !== x.sr.length - VARIES_SR.length).map((x) => `${x.kind} heard "${x.sr}"`),
        ...(got.srOut.includes(VARIES_SR) ? [`"${VARIES_SR}" outside a mark`] : []),
        ...(got.tag !== tag ? [`the head's tag ${got.tag === null ? 'absent' : `"${got.tag}"`} for ${tag === null ? 'none' : `"${tag}"`}`] : []),
        ...got.marks.filter((x) => x.rule !== 'underline dotted').map((x) => `${x.kind} ruled ${x.rule}`),
        ...got.marks.flatMap((x) => x.codes.filter((c) => c !== 'underline').map(() => `a code in ${x.kind} not ruled`)),
        ...got.marks.flatMap((x) => x.signs.filter((d) => d !== 'inline').map((d) => `a sign in ${x.kind} ${d}`)),
        ...got.fixed.filter((f) => f.marked).map((f) => `"${f.text}" marked`),
        ...got.fixed.flatMap((f) => (f.text === 'D9' ? [['after', f.gaps[1]]] : [['before', f.gaps[0]], ['after', f.gaps[1]]]).filter(([, g]) => g === null || g < 2).map(([side, g]) => `"${f.text}" ${g === null ? 'with nothing' : `${g.toFixed(1)} px from the glyph`} ${side} it`)),
      ]
    : ['no card']
  const plainOk = !!got && got.plain.codes === (want.grahas ? 0 : got.all.codes) && got.plain.signs === (want.signs ? 0 : got.all.signs)
  return [
    !!got && kinds === want.marks.join(' ') && plainOk && got.fixed.some((f) => f.text === 'D9') && bad.length === 0,
    `${label}: the Kārakāṃśa card's day marks each fact that varies (${kinds || 'none'}; the engine's day: grahas ${want.grahas ? 'vary' : 'hold'}, signs ${want.signs ? 'vary' : 'hold'}, so ${want.marks.join(' ') || 'none'}); ${got?.plain.codes ?? 0} of ${got?.all.codes ?? 0} codes and ${got?.plain.signs ?? 0} of ${got?.all.signs ?? 0} signs plain; ${got?.fixed.map((f) => `"${f.text}" (${f.gaps.map((g) => (g === null ? '–' : g.toFixed(1))).join('/')} px)`).join(', ') || 'no D9 or separator'} outside every mark${bad.length ? ` (${bad.slice(0, 3).join('; ')})` : ''}`,
  ]
}

/** The engine's kārakas for a saved chart under the settings in force (with the tie precision and the input it read). */
async function engineKarakas(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const calc = (await api.getSettings()).value.calc
    const r = await api.computeChart({ input: file.input, settings: calc })
    const read = { tiePrecision: calc.jaimini.karaka.tiePrecision, dateTime: file.input.dateTime, place: [file.input.place.lat, file.input.place.lon] }
    return r.ok ? { karakas: r.value.karakas, indeterminate: r.value.indeterminate ?? null, read } : null
  }, name)
}

/** An engine reading's AmK and BK holders with their advancements in arcseconds, and what it read: a failure's evidence. */
const engineRead = (e) =>
  `${e.karakas.assignments
    .slice(1, 3)
    .map((a) => `${a.karaka} ${a.planet} ${a.advancement === null ? '—' : (a.advancement * 3600).toFixed(3) + '″'}`)
    .join(', ')} under ${e.read.tiePrecision}, input ${JSON.stringify(e.read.dateTime)} at ${e.read.place.join(', ')}`

/** The card as drawn: Show how's step (from its note), the step's hit keys, the focused hit, the button. */
export async function cardState(ctx) {
  return ctx.page.evaluate((card) => {
    const el = document.querySelector(card)
    const a = document.activeElement
    // the note as drawn (`.kl-fit`; its spoken form, a visually hidden live region beside it, is not drawn: IN-karaka §4)
    const note = el?.querySelector('.inst-note .kl-fit')?.textContent ?? ''
    // the note's full words: its title where a shorter rung of its fit ladder stands (IN-karaka §13.3)
    const noteFull = el?.querySelector('.inst-note .kl-fit[title]')?.getAttribute('title') ?? note
    const m = /Show how · (\d) of 5/.exec(note)
    const how = el?.querySelector('button.kl-how')
    return {
      step: m ? Number(m[1]) : 0,
      note,
      noteFull,
      // the note's live region (its spoken form), and the drawn note hidden from the screen reader (IN-karaka §4)
      heard: (el?.querySelector('.inst-note [aria-live="polite"]')?.textContent ?? '').replace(/\u00a0/g, ' '),
      noteHidden: el?.querySelector('.inst-note .kl-fit')?.getAttribute('aria-hidden') === 'true',
      // the rows' and steps' targets; the change marks' (`ev:`, §13.3) stand over them at rest, out of the roving order
      hits: [...(el?.querySelectorAll('svg.inst-svg [data-hit]') ?? [])].map((h) => h.getAttribute('data-hit')).filter((h) => !h.startsWith('ev:')),
      focus: a && el?.contains(a) ? (a.getAttribute('data-hit') ?? a.tagName) : null,
      inDrawing: !!a && !!el?.contains(a) && !!a.closest('svg.inst-svg'),
      how: how?.textContent ?? '',
      name: how?.getAttribute('aria-label') ?? '',
      disabled: how?.getAttribute('aria-disabled') === 'true',
      height: el?.getBoundingClientRect().height ?? 0,
      rows: el?.querySelectorAll('svg.inst-svg text[data-col="k"]').length ?? 0,
    }
  }, CARD)
}

/** A Show how step as the log names it: `rest` for 0, else `Show how step n`. */
const stepName = (n) => (n === 0 ? 'rest' : `Show how step ${n}`)

/** Show how at step `n` (0: rest) from the keyboard: rest first (esc), then D n times, each change settled. */
export async function goStep(ctx, n) {
  const page = ctx.page
  await page.locator(`${SVG} [tabindex="0"]`).first().focus()
  if ((await cardState(ctx)).step > 0) await page.keyboard.press('Escape')
  for (let i = 0; i < n; i++) await page.keyboard.press('d')
  await settled(ctx, ID)
}

/**
 * T-EQ, the ladder (in the page; self-contained, as Playwright sends its source): the kāraka order, each role's holders
 * (`g:<kāraka>`: its grahas in row order, a tie's both, else `undetermined` or `vacant` as the Graha column reads), and
 * each row's advancement text, by `kāraka:graha`.
 */
function readLadder() {
  const svg = document.querySelector('[data-inst="karaka"] svg.inst-svg')
  const out = {}
  const byRow = (a, b) => Number(a.dataset.row) - Number(b.dataset.row)
  const ks = [...(svg?.querySelectorAll('text[data-col="k"]') ?? [])].sort(byRow)
  out.order = [...new Set(ks.map((t) => t.dataset.k))].join(' ')
  const holders = {}
  // a vacant row's first word is `vacant:` (its short wording, IN-karaka §2): the holder reads `vacant`, as the table's
  // a role that changes hands over the birth day names its holders in turn (`data-holders`, IN-karaka §13.6)
  for (const t of [...(svg?.querySelectorAll('text[data-col="g"]') ?? [])].sort(byRow)) (holders[t.dataset.k] ??= []).push(t.dataset.holders || t.dataset.p || (t.firstChild?.nodeValue ?? '').trim().replace(/:$/, ''))
  for (const [k, hs] of Object.entries(holders)) out[`g:${k}`] = hs.join(' ')
  for (const t of svg?.querySelectorAll('text[data-col="adv"]') ?? []) out[`${t.dataset.k}:${t.dataset.p}`] = (t.firstChild?.nodeValue ?? '').trim()
  // the tie mark per role (IN-karaka §13.3; review 3 of the JA layers: a flagged tie's cell lost it): the Margin `tie`
  for (const t of svg?.querySelectorAll('text[data-col="d"]') ?? []) if ((t.firstChild?.nodeValue ?? '').trim() === 'tie') out[`tie:${t.dataset.k}`] = 'tie'
  return out
}

/**
 * T-EQ, the Cara kāraka table (in the page): the same facts from its rows (`data-k`), graha buttons (`data-graha`) and
 * Advanced cells, their screen-reader words left out. A holder the unknown time leaves open reads `undetermined` in its
 * Graha cell as the ladder's does (IN-karaka §7, one treatment of a role), its advancement keyed by its kāraka alone as
 * the ladder keys it; a vacant role reads `vacant` (its advice after it is the cell's, not the holder's).
 */
function readTable() {
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const table = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt')
  const trs = [...(table?.querySelectorAll('tbody tr[data-k]') ?? [])]
  const out = { order: trs.map((tr) => tr.dataset.k).join(' ') }
  for (const tr of trs) {
    const cell = tr.querySelector('td')
    const grahas = [...(cell?.querySelectorAll('button.jm-g[data-graha]') ?? [])].map((b) => b.dataset.graha)
    // a role that changes hands over the birth day: its holders in turn (`data-holders`, IN-karaka §13.6)
    const vy = cell?.querySelector(':scope > span.vy')
    const open = vy ? (vy.dataset.holders ?? text(vy)) : null
    out[`g:${tr.dataset.k}`] = grahas.length ? grahas.join(' ') : open ?? (cell?.querySelector('.vacant') ? 'vacant' : text(cell ?? tr))
    // the tie mark per role: the Graha cell's `tie` tag beside its holders
    if ([...(cell?.querySelectorAll(':scope > .gs > .tag') ?? [])].some((t) => text(t) === 'tie')) out[`tie:${tr.dataset.k}`] = 'tie'
    const adv = tr.querySelector('td:last-child')
    if (!adv || text(adv) === '—') continue
    for (const g of grahas.length ? grahas : open ? [''] : []) out[`${tr.dataset.k}:${g}`] = text(adv)
  }
  return out
}

/**
 * The rule line's tags and checks and the companion head's note and Unverified badge (in the page; IN-karaka §3.1):
 * one scheme wording in both, the Unverified tag and badge with one title. `spaces` are the drawn widths of each space
 * at a run boundary of a tag (a text node's first or last character beside the IAST run's element; a regression check:
 * a chip whose runs were flex items of their own dropped an ordinary space at a run's edge, `8kārakas`, 0 px wide).
 * `rule` is the visible rule (`Rule · <what> · <source>`, the fit ladder's rung), and `sourceW` what ` · BPHS 32.3–8`
 * takes in the line's face; the room the line leaves after the rule is the lib's `ruleRoom` (`ruleKeepsSource`). The
 * card is the showing view's: the shell detaches a hidden tab from the document, and a view switched away within the
 * showing tab stays in it, hidden by its Activity.
 */
function readRule() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini [data-inst="karaka"]')
  const head = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini section.jm-k .jm-head')
  const uv = head?.querySelector('.uv')
  const spaces = (el) => {
    const out = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const t = n.textContent ?? ''
      const at = []
      if (n.previousSibling && /^\s/.test(t)) at.push(0)
      if (n.nextSibling && /\s$/.test(t)) at.push(t.length - 1)
      for (const i of at) {
        const r = document.createRange()
        r.setStart(n, i)
        r.setEnd(n, i + 1)
        out.push(Math.round(r.getBoundingClientRect().width * 100) / 100)
      }
    }
    return out
  }
  const shown = card?.querySelector('.inst-rule > .inst-rl-what > [aria-hidden="true"]')
  let rule = ''
  let sourceW = 0
  if (shown) {
    rule = shown.textContent.replace(/\s+/g, ' ').trim()
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre'
    probe.textContent = ' · BPHS 32.3–8'
    shown.appendChild(probe)
    sourceW = probe.getBoundingClientRect().width
    probe.remove()
  }
  return {
    rule,
    // the rule as a screen reader hears it (the rule line's first visually hidden run: `ruleSaid`, IN-karaka §3.1)
    said: (card?.querySelector('.inst-rule > .inst-rl-what > .visually-hidden')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    sourceW: Math.round(sourceW * 10) / 10,
    // a tag, or the Unverified tag, which the rule line draws as the shared Badge (W6; `shared` says so)
    tags: [...(card?.querySelectorAll('.inst-rule :is(.inst-tag, .inst-rl-badge)') ?? [])].map((t) => ({
      text: t.textContent.trim(),
      kind: t.classList.contains('inst-rl-badge') ? 'unverified' : ([...t.classList].find((c) => c.startsWith('inst-tag-'))?.slice(9) ?? ''),
      // the kind in words a screen reader hears before the tag (the rule line's visually hidden sibling: `; in force:`)
      heard: t.previousElementSibling?.matches('.sr-text') ? t.previousElementSibling.textContent.trim() : '',
      title: t.getAttribute('title') ?? '',
      spaces: spaces(t),
      shared: !!t.querySelector('.badge.badge-unverified'),
    })),
    checks: card?.querySelectorAll('.inst-rule .inst-rl-chk').length ?? -1,
    note: head?.querySelector('.h-note')?.textContent.trim() ?? '',
    badge: uv ? { text: uv.textContent.trim(), title: uv.getAttribute('title') ?? '', shared: !!uv.querySelector('.badge.badge-unverified') } : null,
  }
}

/**
 * T-A11Y's accessible name and the node budget, in one state (review b2 of the S11 green-up: no step read the group's
 * name, and the budget was read on the reference chart at rest alone): the visible card's drawing is the one element
 * of role `group` named GROUP_NAME exactly, as the accessibility tree computes it, and its registered scene has
 * NODES_MAX nodes or fewer.
 */
async function groupAndNodes(ctx, label) {
  const named = ctx.page.locator(`${VIEW} ${CARD}`).getByRole('group', { name: GROUP_NAME, exact: true })
  const n = await named.count()
  const isDrawing = n === 1 && (await named.evaluate((el) => el.matches('svg.inst-svg')))
  ctx.check(isDrawing, `${label}: the drawing is the card's one group named "${GROUP_NAME}" (${n} found${n === 1 && !isDrawing ? ', not the drawing' : ''}; IN-karaka §5)`)
  const e = await registry(ctx, ID)
  ctx.check(!!e && e.nodes <= NODES_MAX, `${label}: the drawing has ${e?.nodes} nodes (≤ ${NODES_MAX}, INSTRUMENTS-PORT §6.3)`)
}

/** A row's target in the drawing whose graha holds its role all day and is selected (IN-karaka §13.6). */
const HELD_PRESSED = 'rect.inst-hit[role="button"][aria-pressed="true"]'

/**
 * Enter on the drawing's first row whose graha holds its role all day (a role that changes hands names none, and its
 * row selects nothing; IN-karaka §13.6), which selects that graha, or lets it go where it is selected: the focus object
 * of the tab, which the inspector shows.
 */
async function selectHeld(ctx) {
  await ctx.page.locator(`${SVG} rect.inst-hit[role="button"]`).first().focus()
  await ctx.page.keyboard.press('Enter')
  await settled(ctx, ID)
}

/**
 * T-A11Y's record for IQ's VoiceOver pass (INSTRUMENTS-PORT §4.12): the card's accessibility tree (`axTree`), logged,
 * with the drawing's group by its name in it (review b2r2 of the S11 green-up: the run record had none).
 */
async function axRecord(ctx, what) {
  const ax = await axTree(ctx, ID)
  console.log(`S11 axTree ${what}:\n${ax}`)
  ctx.check(ax.includes(`group "${GROUP_NAME}"`), `T-A11Y's record ${what}: the card's accessibility tree logged (${ax.split('\n').length} lines), the drawing's group "${GROUP_NAME}" in it`)
}

/** Every space at a tag's run boundary drawn (readRule `spaces`). */
const spacesDrawn = (rl) => rl.tags.every((t) => t.spaces.every((w) => w >= 1.5))

/**
 * The rule line keeps its classical source (I1, IN-karaka §3.1): the visible rule ends with `BPHS 32.3–8` in every
 * state, since the kit's rung `whatShort · source` drops the elaboration of `what` to the title first (a seven-kāraka
 * scheme at 1280: `Rule · Rank by degrees advanced in sign · BPHS 32.3–8`). A drop fails, and its message says whether
 * the line had room for the source (RuleLine's stale rung, a rung kept from another layout) or not (no rung kept it).
 * Returns what it read, so a caller can hold that the room reads more than nothing.
 */
async function ruleKeepsSource(ctx, label) {
  const rl = await ctx.page.evaluate(readRule)
  // the room beside the rule as the kit's fit reads the line, through the lib's one reader (IK.md §14; review b2r2 of
  // the S11 green-up: the step kept its own copy of that arithmetic)
  const rr = await ctx.page.evaluate(ruleRoom, `${VIEW} ${CARD}`)
  const room = rr ? Math.round(rr.spare * 10) / 10 : 0
  const kept = rl.rule.endsWith(' · BPHS 32.3–8')
  // 1 px for the kit's fit, which measures in its SVG probe (kit/measure), against this DOM probe
  const why = room >= rl.sourceW + 1 ? `RuleLine's stale rung, IK` : `no rung kept it, IK`
  ctx.check(kept, `${label}: the visible rule keeps its source "BPHS 32.3–8" (${kept ? `${room} px to spare` : `dropped with ${room} px free for its ${rl.sourceW}: ${why}`}): "${rl.rule}"`)
  return { ...rl, room }
}

/** In the page: the rule line's `what` box title and the moved tags as heard (its second visually hidden run; IK.md §11). */
function ruleMoved() {
  const what = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini [data-inst="karaka"] .inst-rule > .inst-rl-what')
  const flat = (t) => (t ?? '').replace(/\s+/g, ' ').trim()
  return { title: flat(what?.getAttribute('title')), heard: flat([...(what?.querySelectorAll(':scope > .visually-hidden') ?? [])][1]?.textContent) }
}

/**
 * SCOPE C144 (IK.md §11, IN-karaka §3.1): the scheme's wordless Unverified Badge goes with the scheme tag it qualifies.
 * Where the rung draws that tag, the Badge stands directly after it (`ruleBadgeProblems`: never after the `what` box,
 * where it reads as the citation unverified); where the rung moves the tag to the title (`moved`: the rung C144 names,
 * reached at 1280 × 800 and 200 %), no Badge is drawn, and the title and the heard words give the tag with the Badge's
 * own title inside its brackets, after the tag's title, as a further sentence (SCOPE C154), and no `.;`. `host` and `uv`
 * are the scheme tag and the Badge as drawn at 1440.
 */
async function badgeWithScheme(ctx, label, host, uv, moved) {
  const rl = await ctx.page.evaluate(readRule)
  const bad = await ctx.page.evaluate(ruleBadgeProblems, ID)
  const m = await ctx.page.evaluate(ruleMoved)
  const flat = (t) => t.replace(/\s+/g, ' ').trim()
  const drawn = rl.tags.some((t) => flat(t.text) === flat(host.text))
  const badges = rl.tags.filter((t) => t.kind === 'unverified').length
  const hostTitle = flat(host.title)
  const pair = `${flat(host.text)} (${hostTitle}${/[.!?]$/.test(hostTitle) ? '' : '.'} ${flat(uv.title)})`
  const ok = moved
    ? !drawn && badges === 0 && bad?.badges === 0 && m.title.includes(`; tags: ${pair}`) && m.heard.includes(`in force: ${pair}`) && !m.title.includes('.;') && !m.heard.includes('.;')
    : drawn && badges === 1 && bad?.badges === 1 && bad.problems.length === 0
  ctx.check(
    ok,
    `${label}: the scheme's wordless Badge goes with its tag (SCOPE C144): ${moved ? `the tag moved to the title, the Badge's title inside its brackets (SCOPE C154), no Badge drawn (tags drawn ${rl.tags.map((t) => `[${t.text}]`).join(' ') || 'none'}; title “${m.title.includes('; tags: ') ? `…${m.title.slice(m.title.indexOf('; tags: '))}` : m.title}”; heard “${m.heard}”)` : `the Badge drawn directly after the tag (tags drawn ${rl.tags.map((t) => `[${t.text}]`).join(' ')})`}${bad?.problems.length ? ` (${bad.problems.join('; ')})` : ''}`,
  )
}

/**
 * How the Unverified title of each seven-kāraka scheme begins (model/jaiminiView KARAKA_SCHEME_WHY): the reason in
 * words, never the engine's message, which names the scheme by its settings id.
 */
const UNVERIFIED_WHY = {
  sevenNoPitri: 'Unverified: BPHS 32.1–2 takes the kārakas from the seven grahas, the Sun to Saturn; ',
  sevenMatruPutraSame: 'Unverified: BPHS 32.13–17 says that some take the Mātṛ and Putra kārakas as one; ',
}

/** The signs' English abbreviations by index (model/names `signAbbr`, script `en`). */
const SIGN_AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']

/**
 * T-EQ, the kārakāṃśa (in the page): the ladder's row, each candidate's sign (`data-col="kk"`, its own words) and the
 * name after it, and the Kārakāṃśa card's candidates (`dd.kk .cand`: the sign's abbreviation and name, their
 * screen-reader words left out).
 */
function readKarakamsha([view, svg]) {
  const own = (t) => (t?.firstChild?.nodeValue ?? '').trim()
  const text = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const ladder = [...document.querySelectorAll(`${svg} text[data-col="kk"]`)].map((t) => {
    const n = t.nextElementSibling
    return { ab: own(t), name: n?.classList.contains('kl-gn') ? own(n) : '' }
  })
  const card = [...document.querySelectorAll(`${view} section.jm-kk dd.kk .cand`)].map((c) => ({ ab: text(c.querySelector('.sg b')), name: text(c.querySelector('.sg .gname')) }))
  return { ladder, card }
}

/**
 * One table with its companion (in the page): the left edge of the table's first kāraka code and of the ladder's
 * (each text's start, its advance box), and the inks of a graha's name and abbreviation in the ladder (`fill`) and in
 * the table (`color`).
 */
function companionRails([view, svg]) {
  const table = document.querySelector(`${view} table.jm-kt tbody tr[data-k] th .kc`)
  const ladder = document.querySelector(`${svg} text[data-col="k"]`)
  const fill = (sel) => {
    const el = document.querySelector(`${svg} ${sel}`)
    return el ? getComputedStyle(el).fill : 'none'
  }
  const color = (sel) => {
    const el = document.querySelector(`${view} table.jm-kt ${sel}`)
    return el ? getComputedStyle(el).color : 'none'
  }
  const r = (x) => Math.round(x * 100) / 100
  return {
    tableK: r(table?.getBoundingClientRect().left ?? NaN),
    ladderK: r(ladder?.getBoundingClientRect().left ?? NaN),
    ink: { gn: [fill('text.kl-gn'), color('.gname')], g: [fill('text.kl-g'), color('.gab')] },
  }
}

/**
 * The margin staircase over the row rules it runs along (in the page; T-A11Y): each one's stroke and its contrast with
 * the card's surface. The staircase must stay the stronger line on a row boundary (review: under Increase Contrast the
 * kit's frame-ink rules stood darker than the staircase).
 */
function staircaseOverRules(svg) {
  const s = document.querySelector(svg)
  const mg = s?.querySelector('path.kl-mg')
  const rr = s?.querySelector('line.kl-rr')
  const card = s?.closest('.inst-card')
  const rgb = (c) => (/^rgba?\((\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)/.exec(c ?? '') ?? []).slice(1, 4).map(Number)
  const lum = (c) => {
    const v = rgb(c)
    if (v.length !== 3) return NaN
    const [r, g, b] = v.map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
  const bg = card ? getComputedStyle(card).backgroundColor : ''
  const m = mg ? getComputedStyle(mg).stroke : ''
  const r = rr ? getComputedStyle(rr).stroke : ''
  return { mg: m, rr: r, bg, mgRatio: Math.round(ratio(m, bg) * 100) / 100, rrRatio: Math.round(ratio(r, bg) * 100) / 100 }
}

/** The staircase stronger than the row rules under a contrast mode, or the check's failure with the inks read. */
async function staircaseHolds(ctx, label) {
  const st = await ctx.page.evaluate(staircaseOverRules, SVG)
  ctx.check(st.mg !== st.rr && st.mgRatio > st.rrRatio, `${label}: the margin staircase (${st.mg}, ${st.mgRatio}:1 on ${st.bg}) stronger than the row rules it runs along (${st.rr}, ${st.rrRatio}:1)`)
}

/** T-EQ between the ladder and the table on the showing chart. */
const teq = (ctx, label) => eqCompanion(ctx, label, readLadder, readTable)

/** The grahas the ladder ranks (Ketu never; IN-karaka §2). */
const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra']

/** A figure as the table writes it (`20°51′35″`, in either numerals), in degrees; null for any other text. */
const arcOf = (t) => {
  const m = /^(\d+)°(\d\d)′(\d\d)″$/.exec(t.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)))
  return m ? Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600 : null
}

/**
 * T-EQ at Show how step 2, the fold (IN-karaka §11), where the ladder states each graha at its degree in its sign and
 * no rank: for every graha but Rāhu that degree is the advancement the table writes, and Rāhu's is 30° less his. Each
 * graha the table names is drawn once on the fold, its tick read back on the `kl` ruler within T-ANG's 0.01° of the
 * table's figure (truncated to the second), and the fold draws no other graha.
 */
async function foldEq(ctx, label) {
  const per = await readMarks(ctx, ID)
  const drawn = {}
  for (const x of per.kl ?? []) if (GRAHAS.includes(x.key) && x.value !== null) (drawn[x.key] ??= []).push(x.value)
  const table = await ctx.page.evaluate(readTable)
  const want = {}
  for (const [k, v] of Object.entries(table)) {
    const g = /^[A-Za-z]+:([A-Z][a-z])$/.exec(k)?.[1]
    const a = arcOf(v)
    if (g && GRAHAS.includes(g) && a !== null) want[g] = g === 'Ra' ? 30 - a : a
  }
  const bad = [
    ...Object.entries(want)
      .filter(([g, v]) => drawn[g]?.length !== 1 || Math.abs(drawn[g][0] - v) > 0.01)
      .map(([g, v]) => `${g}: drawn at ${drawn[g]?.map((x) => x.toFixed(4)).join(' and ') ?? 'nothing'} for ${v.toFixed(4)}`),
    ...Object.keys(drawn)
      .filter((g) => !(g in want))
      .map((g) => `${g} drawn, not in the table`),
  ]
  ctx.check(Object.keys(want).length > 0 && bad.length === 0, `${label}: the fold and the table agree on ${Object.keys(want).length} grahas' degrees in their signs (Ra's at 30° less his advancement)${bad.length ? ` (${bad.join('; ')})` : ''}`)
}

/**
 * The second chart's tab (`SECOND`): the fixture's input saved through the API once a run, then opened afresh on the
 * Jaimini view through the app's open hook (`freshTab`; the palette's list does not hold a chart saved through the API).
 * Returns its name.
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
  await freshTab(ctx, SECOND, { section: 'jaimini' })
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

/** A Settings row found by its label, set to a value of its select, then back to the chart. */
async function setSetting(ctx, label, key, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill(label)
  const row = page.locator(`.view-settings .st-row[data-key$="${key}"]`).filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  const path = (await row.getAttribute('data-key')).split('.')
  const was = await page.evaluate(async (p) => p.reduce((o, k) => o?.[k], (await window.jyotish.getSettings()).value), path)
  if (typeof value === 'number') {
    const num = row.locator('input[type="number"]')
    await num.fill(String(value))
    await num.press('Enter')
  } else await row.locator('select').selectOption(value)
  // until the setting is saved, not a fixed pause: the step's own engine calls read the saved settings (a 200 ms pause
  // under load let the tie check read the old precision, review 1 of Port-C). Polled from here: `waitForFunction` takes
  // an async predicate's promise as truthy and returns at once.
  const saved = () => page.evaluate(async (p) => p.reduce((o, k) => o?.[k], (await window.jyotish.getSettings()).value), path)
  for (const t0 = Date.now(); (await saved()) !== value; ) {
    if (Date.now() - t0 > 10_000) throw new Error(`Settings: ${path.join('.')} is not saved as ${value} after 10 s`)
    await page.waitForTimeout(100)
  }
  await find.fill('')
  await ctx.toWorkspace()
  return was
}

/** Settings → Cara kāraka scheme by its value, then back to the chart. */
export async function setScheme(ctx, value) {
  await setSetting(ctx, 'Cara kāraka scheme', 'jaimini.karaka.scheme', value)
}

/** The rule line's first tag under each scheme: the scheme the drawn chart was computed under. */
const SCHEME_TAG = { eight: '8 kārakas', sevenNoPitri: '7 kārakas, no PiK', sevenMatruPutraSame: '7 kārakas, MK/PK' }

/**
 * After a Settings change, waits (10 s at most) until the recomputed chart is drawn, then for the ladder's audit. The
 * ladder can be settled on the old chart before the new one arrives, and a read then sees the scheme before (review
 * round C: one run read each scheme one change late). A wait that runs out leaves the checks to report what is drawn.
 */
async function drawnWhen(ctx, cond, arg) {
  await ctx.page.waitForFunction(cond, arg, { timeout: 10_000 }).catch(() => undefined)
  await settled(ctx, ID)
}

/** The ladder drawn under `scheme`: its rule line's first tag is the scheme's. */
const drawnUnder = (ctx, scheme) =>
  drawnWhen(ctx, (want) => document.querySelector('[data-inst="karaka"] .inst-rule .inst-tag')?.textContent?.trim() === want, SCHEME_TAG[scheme])

/** The ladder drawn with `n` AmK rows (two under a tie the tie precision makes, else one): the engine's count. */
const drawnAmK = (ctx, n) =>
  drawnWhen(ctx, (want) => [...document.querySelectorAll('[data-inst="karaka"] svg.inst-svg text[data-col="k"]')].filter((t) => t.textContent === 'AmK').length === want, n)

/**
 * The ladder's rows as drawn (in the page): per row its kāraka, holder (`data-p`, or the Graha column's word), Margin
 * text and title, its target's name and where its words end; and the plot's start.
 */
function readRows() {
  const svg = document.querySelector('[data-inst="karaka"] svg.inst-svg')
  const rows = {}
  for (const t of svg?.querySelectorAll('text[data-row]') ?? []) {
    const r = (rows[t.dataset.row] ??= { k: t.dataset.k, g: '', d: null, dTitle: '', dCls: '', name: '', end: 0 })
    if (t.dataset.col === 'g') r.g = t.dataset.p || (t.firstChild?.nodeValue ?? '').trim().replace(/:$/, '')
    if (t.dataset.col === 'd') [r.d, r.dTitle, r.dCls] = [(t.firstChild?.nodeValue ?? '').trim(), t.querySelector('title')?.textContent ?? '', t.getAttribute('class') ?? '']
    // where the row's words end: its Graha and Advanced columns (the Margin column's `—` stands past the plot)
    if (t.dataset.col !== 'k' && t.dataset.col !== 'd') r.end = Math.max(r.end, t.getBBox().x + t.getBBox().width)
  }
  for (const h of svg?.querySelectorAll('rect.inst-hit[data-hit^="r"]') ?? []) {
    const r = rows[h.getAttribute('data-hit').slice(1)]
    if (r) r.name = h.getAttribute('aria-label') ?? ''
  }
  // the plot's start: the axis's 0°, its leftmost frame line (`.inst-fr`)
  const x0 = Math.min(...[...(svg?.querySelectorAll('line.inst-fr') ?? [])].map((l) => Number(l.getAttribute('x1'))))
  return { rows: Object.values(rows), plotX0: x0 }
}

/**
 * In the page: the focused row's kāraka (its target's `data-k`), the companion row the shared hover lights (`tr.kl-on`)
 * and the ladder's hover washes (`.kl-hov`): a key move REVEALs as hover does (INSTRUMENTS §1.7).
 */
function revealed() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const svg = panel?.querySelector('[data-inst="karaka"] svg.inst-svg')
  const a = document.activeElement
  return {
    k: a && svg?.contains(a) ? a.getAttribute('data-k') : null,
    on: panel?.querySelector('.view-jaimini table.jm-kt tr.kl-on')?.getAttribute('data-k') ?? null,
    wash: svg?.querySelectorAll('.kl-hov').length ?? 0,
  }
}

/**
 * R-R, no partial paint (review round C): from now until the card has stood for `FRAMES` animation frames on the
 * showing tab, every frame (read in its requestAnimationFrame, after the commits it paints) that shows the card open
 * shows its drawing or its Withheld panel, never the card with an empty body. `stop()` returns the frames read and the
 * bare ones.
 */
async function paintWatch(ctx) {
  await ctx.page.evaluate(() => {
    const w = { frames: 0, bare: 0 }
    window.__klPaint = w
    const tick = () => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const c = panel?.querySelector('[data-inst="karaka"]')
      if (c && !c.classList.contains('inst-collapsed')) {
        w.frames += 1
        if (!c.querySelector('.inst-b svg.inst-svg, .inst-b .inst-withheld')) w.bare += 1
      }
      if (w.frames < 30) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return {
    stop: async () => {
      await ctx.page.waitForFunction(() => (window.__klPaint?.frames ?? 0) >= 30, null, { timeout: 10_000 }).catch(() => undefined)
      return ctx.page.evaluate(() => window.__klPaint)
    },
  }
}

/**
 * T-PERF's cold mount (the kit's `coldMount`: Collapse, the cache emptied, Expand), then the new mount settled: the
 * entry's node count is written when its audits run, and `perf` reads it after the last mount (review of the S11 wave 3:
 * with no scrub or MORPH after them, the states' runs read the unaudited entry's 0 nodes). Returns the page.
 */
async function coldSettled(ctx) {
  await coldMount(ctx, ID)
  await settled(ctx, ID)
  return ctx.page
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)
  let eng = null

  await ctx.step('Kāraka Ladder: the card under the Cara kāraka table; T-TRAD, T-ANG, T-COUNT, T-EQ', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    // the view's first mount on a new tab: no frame paints the card without its drawing (R-R)
    const watch = await paintWatch(ctx)
    await toJaimini(ctx, null)
    const painted = await watch.stop()
    ctx.check(painted.frames >= 30 && painted.bare === 0, `R-R: the ladder's first mount paints no frame with an empty body (${painted.bare} of ${painted.frames} frames bare)`)
    eng = await engineKarakas(ctx, REF)
    const k = eng.karakas
    // the card stands under the first row of cards, full width, the Cara kāraka card above it
    const place = await page.evaluate(([view, card]) => {
      const v = document.querySelector(view)
      const c = v?.querySelector(card)
      const t = v?.querySelector('section.jm-k')
      const first = v?.querySelector('.jm-row')
      if (!v || !c || !t || !first) return null
      const r = c.getBoundingClientRect()
      return { after: first.nextElementSibling?.contains(c) ?? false, below: r.top - t.getBoundingClientRect().bottom, full: Math.abs(r.width - v.getBoundingClientRect().width) < 1, minW: Number(c.getAttribute('data-min-w')) }
    }, [VIEW, CARD])
    // the drawing's least width: the content's 368 and the 14 px bleed on either side (IN-karaka §1)
    ctx.check(!!place && place.after && place.below >= 0 && place.full && place.minW === 396, `the ladder is the full-width card under the first row, below the Cara kāraka table (${JSON.stringify(place)})`)
    // T-TRAD: the table as the pre-port build drew it, open and with the card collapsed
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: `${VIEW} ${CARD}` }, TRAD)
    await page.locator(`${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: `${VIEW} ${CARD}` }, TRAD)
    await page.locator(`${CARD} .inst-col`).click()
    await settled(ctx, ID)
    // T-ANG from the drawn ticks: each graha at x0 + P·advancement/30, the engine's value, within 0.01°
    const values = Object.fromEntries(k.assignments.filter((a) => a.planet && a.advancement !== null).map((a) => [a.planet, a.advancement]))
    await checkFrames(ctx, ID, { kl: { values, tol: 0.01 } })
    // T-COUNT: a tick per assigned graha, a row per assignment, Rāhu's construction under the eight-kāraka scheme
    const ticks = await countMarks(ctx, ID, 'grahaTicks', 'line.inst-tk')
    const assigned = k.assignments.filter((a) => a.planet).length
    ctx.check(ticks.registered === assigned && ticks.drawn === assigned, `T-COUNT: ${ticks.drawn} ticks drawn, ${ticks.registered} registered, for ${assigned} assigned grahas`)
    const s = await cardState(ctx)
    ctx.check(s.rows === k.assignments.length, `T-COUNT: ${s.rows} rows for the engine's ${k.assignments.length} assignments (${k.scheme})`)
    const ra = await countMarks(ctx, ID, 'rahu', 'circle.kl-ra')
    const wantRa = k.assignments.some((a) => a.planet === 'Ra') ? 1 : 0
    ctx.check(ra.registered === wantRa && ra.drawn === wantRa, `T-COUNT: Rāhu's circle ${ra.drawn} (registered ${ra.registered}) for ${wantRa}`)
    await groupAndNodes(ctx, 'the reference chart at rest')
    // T-EQ: the kāraka order and each advancement as the table writes it
    await teq(ctx, 'T-EQ at rest, the reference chart')
    // T-EQ, the kārakāṃśa: the ladder's row names the engine's navāṃśa sign of each candidate, as the Kārakāṃśa card does
    const kkEq = await page.evaluate(readKarakamsha, [VIEW, SVG])
    const kkEng = k.karakamsha.candidates.map((c) => SIGN_AB[c.d9Sign])
    ctx.check(
      kkEq.ladder.map((x) => x.ab).join(' ') === kkEng.join(' ') && kkEq.card.map((x) => x.ab).join(' ') === kkEng.join(' ') && (kkEq.ladder.length !== 1 || kkEq.ladder[0].name === kkEq.card[0]?.name),
      `T-EQ, the kārakāṃśa: the ladder ${kkEq.ladder.map((x) => `${x.ab} ${x.name}`.trim()).join(', ')}, the Kārakāṃśa card ${kkEq.card.map((x) => `${x.ab} ${x.name}`).join(', ')}, the engine's d9Sign ${kkEng.join(', ')}`,
    )
    // the JA layers against the engine's records (IN-karaka §13.3–13.5)
    await knownLayers(ctx, REF, 'the reference chart')
    // the rule line: the scheme in the companion head's wording, the kārakāṃśa rule in words (its id never shown, nor a
    // section sign), a modern author's reading heard as one (IK's wave-3 request #6: tagged `variant`, it was heard `in
    // force`); no Unverified under eight; each space at a run boundary drawn
    const rl = await page.evaluate(readRule)
    ctx.check(
      rl.tags.map((t) => `${t.text}/${t.kind}/${t.heard}`).join(' ') === '8 kārakas/variant/; in force: kārakāṃśa: Narasimha Rao/modern/; modern:' &&
        rl.tags[1]?.title.startsWith('The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: ') &&
        !rl.tags.some((t) => `${t.text} ${t.title}`.includes(k.karakamsha.ruleId) || /§/.test(t.title)) &&
        spacesDrawn(rl) &&
        rl.note.startsWith(`${rl.tags[0]?.text} · `) &&
        !rl.badge &&
        rl.checks === 2 &&
        rl.said === 'Rule · Rank by degrees advanced in sign · Rāhu counted 30 degrees less d · Ketu excluded · BPHS 32.3–8',
      `the rule line's tags ${rl.tags.map((t) => `[${t.text}] (${t.kind}, heard "${t.heard}")`).join(' ')} (spaces at run boundaries ${rl.tags.map((t) => t.spaces.join('/') || '-').join(' ')} px), the companion's note "${rl.note}" in the same wording, ${rl.checks} checks; the rule heard "${rl.said}" (\`30 degrees less d\`, as the rows say it; review 2 of the S11 wave 4: \`30 degrees − d\`)`,
    )
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      const kept = await ruleKeepsSource(ctx, `the card at ${w}, ${th}`)
      // the measure reads the line, never a constant (review b2 of the S11 green-up: 0 px in every state)
      if (w === 1440) ctx.check(kept.room > 0, `at ${w}, ${th}: the rule line reads ${kept.room} px to spare after its rule (more than 0, IN-karaka §11)`)
      // one table with its companion: the ladder's Kāraka texts on the table's rail, the graha's abbreviation and name
      // in the table's inks (review: the ladder stood 2 px right, its names in --text-1 beside the table's --text-2)
      const one = await page.evaluate(companionRails, [VIEW, SVG])
      ctx.check(
        Math.abs(one.tableK - one.ladderK) <= 0.5 && one.ink.gn[0] === one.ink.gn[1] && one.ink.g[0] === one.ink.g[1] && one.ink.gn[0] !== one.ink.g[0],
        `at ${w}, ${th}: the ladder's Kāraka column at x ${one.ladderK}, the table's at ${one.tableK} (within 0.5 px); graha names ${one.ink.gn.join(' / ')}, abbreviations ${one.ink.g.join(' / ')} (ladder / table)`,
      )
      // Rāhu's construction keeps d at every app width, to the minute where the second does not fit (review 1 of the JA
      // layers: at 1280 it was dropped, and d stood nowhere on the card)
      const cn = await page.locator(`${SVG} text.kl-cn`).evaluateAll((ts) => ts.map((t) => ({ text: (t.firstChild?.nodeValue ?? '').trim(), title: t.querySelector('title')?.textContent ?? '' })))
      const dl = cn.find((t) => /^d /.test(t.text))
      ctx.check(
        !!dl && cn.some((t) => t.text === '30° − d') && (/^d \d+°\d\d′\d\d″$/.test(dl.text) || (/^d \d+°\d\d′$/.test(dl.text) && /^d is \d+°\d\d′\d\d″, written beside the circle to the minute\. /.test(dl.title))),
        `at ${w}, ${th}: Rāhu's construction reads ${cn.map((t) => `"${t.text}"`).join(' and ')}${dl && !/″$/.test(dl.text) ? `, d titled "${dl.title.slice(0, 60)}…"` : ''}`,
      )
      // the table and the card together, clipped to the window (a shot of the whole view is its scroll height, the rest
      // of it blank): the card's foot at the window's, the clip from the table, whose card head the sticky tab bar covers
      await page.locator(CARD).evaluate((el) => el.scrollIntoView({ block: 'end' }))
      await ctx.shot(`karaka-view-${w}-${th}`, [page.locator(`${COMPANION} table.jm-kt`), page.locator(CARD)])
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: T-LINK with the Cara kāraka table, the rows by the keys, and Show how by D, ⇧D and esc', async () => {
    await toJaimini(ctx, REF)
    const ak = eng.karakas.assignments[0]
    const key = (await page.locator(`${VIEW} table.jm-kt tbody tr[data-k="${ak.karaka}"] button.jm-g .gname`).first().textContent())?.trim() ?? ''
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="r0"]`,
      companion: `${VIEW} table.jm-kt tbody tr[data-k="${ak.karaka}"] button.jm-g`,
      linked: ':is(.kl-on, .kl-on *)',
      selected: '[aria-pressed="true"]',
      inspector: 'aside.inspector',
      key,
    })
    // the rows: one Tab stop, ↑ ↓ Home End move, Tab leaves the drawing after ↓
    const n = eng.karakas.assignments.length
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    const walk = []
    for (const [press, want] of [
      ['ArrowDown', 'r1'],
      ['End', `r${n - 1}`],
      ['ArrowUp', `r${n - 2}`],
      ['Home', 'r0'],
    ]) {
      await page.keyboard.press(press)
      const st = await cardState(ctx)
      if (st.focus !== want) walk.push(`${press} to ${st.focus} for ${want}`)
      // a key move REVEALs as hover does (INSTRUMENTS §1.7): the row's graha linked in the companion, its row washed here
      const rv = await page.evaluate(revealed)
      if (rv.on !== rv.k || rv.wash < 1) walk.push(`${press}: ${rv.k} lit the companion's ${rv.on ?? 'no'} row, ${rv.wash} washes`)
    }
    ctx.check(walk.length === 0, `↑ ↓ Home End move over the ${n} rows, each REVEALing its graha here and in the Cara kāraka table${walk.length ? ` (${walk.join('; ')})` : ''}`)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    const left = await page.evaluate(revealed)
    ctx.check(!(await cardState(ctx)).inDrawing && left.on === null && left.wash === 0, `one Tab after ↓ leaves the drawing, and the REVEAL with it (${JSON.stringify(left)})`)
    // Space on a row selects its graha as Enter does, here and in the Cara kāraka table, and a second Space clears it
    // (review 2: Space was never pressed); the focus stays on the row
    const pressedNow = () =>
      page.evaluate(
        ([svg, row]) => ({
          ladder: document.querySelector(`${svg} [data-hit="r0"]`)?.getAttribute('aria-pressed') ?? null,
          table: document.querySelector(row)?.getAttribute('aria-pressed') ?? null,
          focus: document.activeElement?.getAttribute('data-hit') ?? null,
          inspector: document.querySelector('aside.inspector')?.textContent ?? '',
        }),
        [SVG, `${VIEW} table.jm-kt tbody tr[data-k="${ak.karaka}"] button.jm-g`],
      )
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    const before = await pressedNow()
    /** A key's selection and its clearing (IN-karaka §5): the row and the table's graha pressed, the inspector naming it; then as before. */
    const toggles = (on, off) =>
      before.ladder === 'false' && on.ladder === 'true' && on.table === 'true' && on.inspector.includes(key) && on.focus === 'r0' && off.ladder === 'false' && off.table === 'false' && off.inspector === before.inspector && off.focus === 'r0'
    await page.keyboard.press(' ')
    const onSp = await pressedNow()
    await page.keyboard.press(' ')
    const offSp = await pressedNow()
    ctx.check(toggles(onSp, offSp), `Space on the AK row selects ${ak.planet} (the ladder ${onSp.ladder}, the table ${onSp.table}, the inspector naming ${key}: ${onSp.inspector.includes(key)}) and a second Space clears all three (${offSp.ladder}, ${offSp.table}, the inspector as before: ${offSp.inspector === before.inspector}); the focus on ${offSp.focus}`)
    // Enter likewise, a second Enter clearing (review S11-lane r1: only Escape had cleared a selection)
    await page.keyboard.press('Enter')
    const onEn = await pressedNow()
    await page.keyboard.press('Enter')
    const offEn = await pressedNow()
    ctx.check(toggles(onEn, offEn), `Enter on the AK row selects ${ak.planet} (${onEn.ladder}, ${onEn.table}, the inspector ${onEn.inspector.includes(key)}) and a second Enter clears it (${offEn.ladder}, ${offEn.table}, the inspector as before: ${offEn.inspector === before.inspector})`)
    // esc at rest reaches the shell, which clears the selection; Show how stays at rest (IN-karaka §5)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    const offEsc = await pressedNow()
    const escStep = (await cardState(ctx)).step
    ctx.check(offEsc.ladder === 'false' && offEsc.table === 'false' && offEsc.inspector === before.inspector && escStep === 0, `esc at rest clears the selection (the ladder ${offEsc.ladder}, the table ${offEsc.table}, the inspector as before: ${offEsc.inspector === before.inspector}) and Show how stays at step ${escStep}`)
    // ← and → move nothing: the rows are one column, and the shortcuts sheet lists ↑ and ↓ (IN-karaka §5)
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    const lr = []
    for (const press of ['ArrowRight', 'ArrowLeft']) {
      await page.keyboard.press(press)
      lr.push(`${press} ${(await cardState(ctx)).focus}`)
    }
    ctx.check(lr.every((x) => x.endsWith(' r0')), `← and → leave the row cursor on r0 (${lr.join(', ')})`)
    // ⇧Tab after ↓ leaves the drawing backwards, and the REVEAL with it (review S11-lane r1: the prototype's round-1
    // defect was a Tab or ⇧Tab that stayed in the drawing)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Shift+Tab')
    const leftBack = await page.evaluate(revealed)
    ctx.check(!(await cardState(ctx)).inDrawing && leftBack.on === null && leftBack.wash === 0, `one ⇧Tab after ↓ leaves the drawing, and the REVEAL with it (${JSON.stringify(leftBack)})`)
    // a change target passes the pointer to the row under it (IN-karaka §13.3; review 3 of the JA layers: a hover on a
    // mark dropped the row's REVEAL and a click selected nothing): the pointer goes to the first mark's centre, which
    // stands on the rule between two rows, in the gap between their targets (review S11-lane r2: there no row answered),
    // and the row that answers is the nearest, the upper one at an even distance. A hover REVEALs its graha here and in
    // the companion, and a click focuses the row and selects its graha
    const mark = await page.evaluate((svg) => {
      const p = document.querySelector(`${svg} path.kl-ev`)
      if (!p) return null
      p.scrollIntoView({ block: 'center' })
      const r = p.getBoundingClientRect()
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2]
      const top = document.elementFromPoint(x, y)?.getAttribute('data-hit') ?? null
      let row = null
      let best = Infinity
      for (const el of document.querySelectorAll(`${svg} [data-hit]`)) {
        if (!/^r\d+$/.test(el.getAttribute('data-hit') ?? '')) continue
        const b = el.getBoundingClientRect()
        if (x < b.left || x > b.right) continue
        const d = Math.max(b.top - y, y - b.bottom, 0)
        if (d < best) [row, best] = [el, d]
      }
      return { x, y, top, gap: best > 0, row: row?.getAttribute('data-hit') ?? null, k: row?.getAttribute('data-k') ?? null, p: row?.getAttribute('data-p') ?? null }
    }, SVG)
    if (mark?.row && mark.p) {
      await page.mouse.move(mark.x, mark.y)
      const hv = await page.evaluate(revealed)
      await page.mouse.click(mark.x, mark.y)
      const sel = await page.evaluate(([svg, row]) => ({ pressed: document.querySelector(`${svg} [data-hit="${row}"]`)?.getAttribute('aria-pressed') ?? null, focus: document.activeElement?.getAttribute('data-hit') ?? null }), [SVG, mark.row])
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      ctx.check(
        (mark.top ?? '').startsWith('ev:') && hv.on === mark.k && hv.wash > 0 && sel.pressed === 'true' && sel.focus === mark.row,
        `the pointer on the change mark's centre (its target ${mark.top}, ${mark.gap ? 'on the rule between two rows' : 'inside a row'}) answers ${mark.row} (${mark.k} ${mark.p}): the REVEAL lights ${hv.on ?? 'no'} row in the companion with ${hv.wash} washes here; a click selects it (${sel.pressed}), the focus on ${sel.focus}`,
      )
    } else ctx.check(false, `the reference chart's change mark stands over a held row (${JSON.stringify(mark)})`)
    // the roving cursor follows its graha across Show how (IN-karaka §4; review round 2: ↓ to AmK, then D, landed on the
    // second participant): ↓ to the second row, then D through the steps and back to rest
    const second = eng.karakas.assignments[1].planet
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    await page.keyboard.press('ArrowDown')
    const follow = []
    for (let n = 1; n <= 6; n++) {
      await page.keyboard.press('d')
      await settled(ctx, ID)
      const st = await cardState(ctx)
      const label = await page.evaluate((svg) => document.activeElement?.closest(svg) ? (document.activeElement.getAttribute('aria-label') ?? '') : '', SVG)
      const want = st.step === 0 || st.step === 5 ? 'r1' : st.step === 2 ? null : `g:${second}`
      // at the fold the target is the run of sign rows that holds its sign: its name lists the graha
      const ok = want === null ? st.focus?.startsWith('s:') && new RegExp(`(^|[:;.] )${second}, `).test(label) : st.focus === want
      // the focused target REVEALs its graha at every step, whatever the path to it: lit here and in the companion on a
      // row or a graha's target, nothing on a run of sign rows (review S11-lane r1: past the fold the row held its ring
      // unlit at steps 3 and 4)
      const rv = await page.evaluate(revealed)
      const lit = want === null ? rv.on === null && rv.wash === 0 : rv.on === eng.karakas.assignments[1].karaka && rv.wash > 0
      follow.push(`${st.step}:${st.focus}${ok ? '' : ' ✗'}${lit ? '' : ` (REVEAL ${rv.on ?? 'none'}, ${rv.wash} washes) ✗`}`)
    }
    ctx.check(!follow.some((f) => f.endsWith('✗')), `the cursor follows ${second} (row r1) across Show how and back to rest, its REVEAL with it: ${follow.join(' ')}`)
    // Show how: D on, ⇧D back, esc to rest, D from step 5 to rest; the focus stays in the drawing; the caption is the note
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    const seen = []
    const bad = []
    for (const [press, want] of [
      ['d', 1],
      ['d', 2],
      ['d', 3],
      ['d', 4],
      ['d', 5],
      ['d', 0],
      ['d', 1],
      ['d', 2],
      ['Shift+D', 1],
      ['Escape', 0],
    ]) {
      await page.keyboard.press(press)
      await settled(ctx, ID)
      const st = await cardState(ctx)
      seen.push(`${press} ${st.step}`)
      if (st.step !== want) bad.push(`${press} to step ${st.step} for ${want}`)
      if (!st.inDrawing) bad.push(`${press}: focus left the drawing (${st.focus})`)
      const kind = want === 0 || want === 5 ? 'r' : want === 2 ? 's:' : 'g:'
      if (!st.hits.length || !st.hits.every((h) => h.startsWith(kind))) bad.push(`${press}: step ${want}'s targets ${st.hits.slice(0, 3).join(' ')}`)
      // the button's words: Next step, and Done at the last step (which returns to rest); its name starts with them
      const words = want === 0 ? 'Show how' : want === 5 ? 'Done' : 'Next step'
      if (st.how !== words || !st.name.startsWith(words) || (want > 0 && !st.note.startsWith(`Show how · ${want} of 5 · `))) bad.push(`${press}: note "${st.note}", button "${st.how}" named "${st.name}"`)
      // the note's live region says the step as the spoken list does, in words (review 1 of the S11 wave 4: it announced
      // the written `0–30° each` and `30° − d`), the drawn note hidden from the screen reader
      if (want > 0 && (!st.noteHidden || !st.heard.startsWith(`Show how, step ${want} of 5: `) || /[°′″×−→]/.test(st.heard))) bad.push(`${press}: the note's live region "${st.heard}" (the drawn note ${st.noteHidden ? '' : 'not '}hidden)`)
    }
    ctx.check(bad.length === 0, `Show how by the keys: ${seen.join(', ')}; the focus kept in the drawing, the step's targets and caption, the caption's live region in words${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
    // the button: the same steps by a click
    await page.locator(`${CARD} button.kl-how`).click()
    ctx.check((await cardState(ctx)).step === 1, 'the Show how button goes on a step')
    // the conclusion is not shown before it is derived: no kārakāṃśa row and no checks at steps 1–4, both back at 5
    const concl = []
    for (let s = 1; s <= 5; s++) {
      await goStep(ctx, s)
      const kk = await page.locator(`${SVG} text`).evaluateAll((ts) => ts.filter((t) => t.textContent === 'Kārakāṃśa').length)
      const { checks } = await page.evaluate(readRule)
      const want = s === 5 ? [1, 2] : [0, 0]
      concl.push(`${s}: ${kk} ${checks}`)
      if (kk !== want[0] || checks !== want[1]) concl.push('✗')
      // each Other schemes head stands over its cells (review 1 of the JA layers: in steps 1–4 they stood over nothing)
      const alt = await page.evaluate((svg) => {
        const ts = [...(document.querySelector(svg)?.querySelectorAll('text') ?? [])]
        const own = (t) => (t.firstChild?.nodeValue ?? '').trim()
        return { heads: ts.filter((t) => t.classList.contains('kl-h') && /^(with Ra|no PiK|MK\/PK)$/.test(own(t))).map(own), cells: ts.filter((t) => /^alt\d$/.test(t.dataset.col ?? '')).length }
      }, SVG)
      if (alt.heads.length > 0 && alt.cells < 2 * alt.heads.length) concl.push(`${s}: heads ${alt.heads.join(' ')} over ${alt.cells} cells ✗`)
      if (s < 5 && alt.heads.length > 0) concl.push(`${s}: heads ${alt.heads.join(' ')} in Show how ✗`)
      if (s === 2) {
        const heads = (await page.locator(`${SVG} text.kl-h`).allTextContents()).map((t) => t.trim())
        ctx.check(heads.includes('Rāśi') && !heads.some((t) => /^Signs?$/.test(t)), `Show how 2 heads its sign column Rāśi, the view's word, never Sign (${heads.slice(0, 4).join(', ')})`)
      }
      if (s < 5) await ctx.shot(`karaka-show-how-${s}-1440`, page.locator(CARD))
      else await ruleKeepsSource(ctx, 'Show how step 5')
    }
    ctx.check(!concl.some((c) => c.includes('✗')), `the kārakāṃśa row and the checks wait for step 5, and no Other schemes head stands in Show how (step: kārakāṃśa rows, checks: ${concl.join(', ')})`)
    // R-Q: the step is the tab's: kept over a view switch and a tab switch, a new tab's at rest
    await goStep(ctx, 3)
    await ctx.openTab('Overview')
    await toJaimini(ctx, null)
    const afterView = (await cardState(ctx)).step
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    const watch = await paintWatch(ctx)
    await toJaimini(ctx, null)
    const painted = await watch.stop()
    ctx.check(painted.frames >= 30 && painted.bare === 0, `R-R: a new tab's ladder paints no frame with an empty body (${painted.bare} of ${painted.frames} frames bare)`)
    const other = (await cardState(ctx)).step
    await toJaimini(ctx, REF)
    const back = (await cardState(ctx)).step
    ctx.check(afterView === 3 && other === 0 && back === 3, `the Show how step is the tab's: ${afterView} after a view switch, ${other} on another tab, ${back} back on this one`)
    await goStep(ctx, 0)
  })

  await ctx.step('Kāraka Ladder: a scheme change re-sorts the rows in a card of one height', async () => {
    await toJaimini(ctx, REF)
    const h0 = (await cardState(ctx)).height
    const got = []
    try {
      // the reference chart's rows under each scheme (jaimini-misc §6.1): seven kārakas, and under sevenNoPitri the
      // table's vacant Pitṛkāraka row after MK (IN-karaka §2)
      for (const [scheme, order] of [
        ['sevenNoPitri', 'AK AmK BK MK PiK PK GK DK'],
        ['sevenMatruPutraSame', 'AK AmK BK MK/PK PiK GK DK'],
      ]) {
        await setScheme(ctx, scheme)
        await toJaimini(ctx, null)
        await drawnUnder(ctx, scheme)
        const st = await cardState(ctx)
        const ks = await page.locator(`${SVG} text[data-col="k"]`).allTextContents()
        const vacant = await page.locator(`${SVG} text[data-col="g"]`).evaluateAll((ts) => ts.filter((t) => /^vacant:?$/.test(t.textContent ?? '')).map((t) => t.dataset.k).join(' '))
        const ticks = await page.locator(`${SVG} line.inst-tk`).count()
        got.push(`${scheme}: ${st.rows} rows, ${st.height.toFixed(1)} px`)
        ctx.check(
          ks.join(' ') === order && vacant === (scheme === 'sevenNoPitri' ? 'PiK' : '') && ticks === 7 && Math.abs(st.height - h0) < 0.5 && !(await page.locator(`${SVG} circle.kl-ra`).count()),
          `${scheme}: rows ${ks.join(' ')} (vacant: ${vacant || 'none'}), ${ticks} ticks, no Rāhu, the card ${st.height.toFixed(1)} px as under eight (${h0.toFixed(1)})`,
        )
        await teq(ctx, `T-EQ under ${scheme}`)
        await knownLayers(ctx, REF, `the JA layers under ${scheme}`)
        // W6 and W17: Unverified on the rule line and the companion head with one title, the scheme in one wording
        const rl = await page.evaluate(readRule)
        const uv = rl.tags.find((t) => t.kind === 'unverified')
        ctx.check(
          !!uv &&
            uv.text === 'Unverified' &&
            uv.shared &&
            uv.title.startsWith(UNVERIFIED_WHY[scheme]) &&
            !/§|seven[A-Z]/.test(uv.title) &&
            rl.badge?.shared === true &&
            rl.badge.text === 'Unverified' &&
            rl.badge.title === uv.title &&
            rl.note.startsWith(`${rl.tags[0]?.text} · `) &&
            rl.tags[0]?.text.startsWith('7 kārakas, ') &&
            spacesDrawn(rl),
          `${scheme}: the rule line's tags ${rl.tags.map((t) => `[${t.text}]`).join(' ')} ("${uv?.title ?? 'no Unverified tag'}"), the companion's note "${rl.note}" with the shared Unverified badge (${JSON.stringify(rl.badge)})`,
        )
        // the Unverified title says why in words: the engine's message names the scheme by its settings id
        await ctx.verifyNoDevStrings(`karaka under ${scheme}`)
        if (scheme === 'sevenNoPitri') {
          // its words: the Other schemes cells (`—`, JA3) are read by knownLayers
          const pik = await page.locator(`${SVG} text[data-k="PiK"]:not([data-col="k"]):not([data-col="d"]):not([data-col^="alt"])`).allTextContents()
          // the dash's own text, its <title> left out
          const dash = await page.locator(`${SVG} text[data-k="PiK"][data-col="d"]`).evaluateAll((ts) => ts.map((t) => (t.firstChild?.nodeValue ?? '').trim()))
          ctx.check(pik.join(' ') === 'vacant: not in this scheme' && dash.join('') === '—', `sevenNoPitri: the PiK row reads "${pik.join(' ')}", its margin "${dash.join('')}" (the companion's wording in its short form, W15's dash)`)
        }
        await ruleKeepsSource(ctx, `${scheme} at 1440`)
        await ctx.shot(`karaka-${scheme}-1440`, page.locator(CARD))
        await ctx.setWindow(1280, 900)
        await settled(ctx, ID)
        await ruleKeepsSource(ctx, `${scheme} at 1280`)
        await ctx.shot(`karaka-${scheme}-1280`, page.locator(CARD))
        // SCOPE C144: at 1280 × 800 at 175 % the scheme tag is drawn and the Badge after it; at 200 % the ladder moves the
        // tag to the title and the Badge with it
        for (const z of [1.75, 2]) {
          await ctx.setWindow(1280, 800, z)
          await settled(ctx, ID)
          await badgeWithScheme(ctx, `${scheme} at 1280 × 800, ${z * 100} %`, rl.tags[0] ?? { text: '', title: '' }, uv ?? { title: '' }, z === 2)
          // the window with the rule line scrolled into it: the card at these zooms is taller than the window, and a
          // locator's clip is not scaled by the zoom (run g2-fix-f shot a ladder row for the line)
          await page.locator(`${CARD} .inst-rule`).scrollIntoViewIfNeeded()
          await ctx.shot(`karaka-${scheme}-1280-zoom${z * 100}-rule`, 'window')
        }
        await ctx.setWindow(1440, 900)
        await settled(ctx, ID)
      }
    } finally {
      await setScheme(ctx, 'eight')
      await toJaimini(ctx, null)
      await drawnUnder(ctx, 'eight')
    }
    await ruleKeepsSource(ctx, 'back under eight, after the Settings round trips')
    ctx.check((await cardState(ctx)).rows === eng.karakas.assignments.length, `back under eight: ${(await cardState(ctx)).rows} rows (${got.join('; ')})`)
  })

  await ctx.step('Kāraka Ladder: the tie chart, `under 1″` flagged `may swap` at full precision and the engine’s tie under whole seconds of arc (IN-karaka §2, §13.3)', async () => {
    await newChart(ctx, { name: TIE, date: '23 aug 1987', time: '6:16:49 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toJaimini(ctx, null)
    const full = await engineKarakas(ctx, TIE)
    const order = full.karakas.assignments.map((a) => `${a.karaka} ${a.planet}`).slice(1, 3).join(', ')
    let at = await page.evaluate(readRows)
    const amk = at.rows.find((r) => r.k === 'AmK')
    // JA1 has Mo pass Ra 1 s after the birth, within the assumed ±5 min: the margin reads `may swap`, its title the
    // event, the figure `under 1″` and that figure's own title (IN-karaka §13.3)
    ctx.check(
      order === 'AmK Ra, BK Mo' &&
        amk?.d === 'may swap' &&
        amk.dTitle.replace(/\u00a0/g, ' ').startsWith('Within ±5 min of the birth (assumed): Mo passes Ra at +1 s. The margin at the birth is under 1″. The two advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision.') &&
        amk.name.replace(/\u00a0/g, ' ').includes(', margin to the next under 1 second, the same to the whole second, may swap within plus or minus 5 minutes: Mo passes Ra 1 second after the birth') &&
        !at.rows.some((r) => r.d === 'tie' || r.g === 'vacant') &&
        !at.rows.some((r) => r.d === '0°00′'),
      `full precision (the default): ${order}; AmK's margin "${amk?.d}" titled "${amk?.dTitle}", named "${amk?.name}"; no tie, no vacant row, no 0°00′`,
    )
    await teq(ctx, 'T-EQ on the tie chart at full precision')
    // the Margin cells flagged exactly where JA1's events within ±U lie, here Mo passing Ra 1 s after the birth (review
    // 3 of the JA layers: only charts with no event within ±U were read, so a wrong row flagged would pass); Copy as
    // text, the may-swap words in it, is the spoken list
    await knownLayers(ctx, TIE, 'the tie chart at full precision')
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await copyEqualsSpoken(ctx, ID)
    // the flagged pair magnified (INSTRUMENTS-PORT §6.3, IN-karaka §13.4): under 1″ apart, zoomed past ×1000 until its
    // two ticks stand 35.2 px apart or more and 88 px or less on the inset's own frame (review 2: at ×1000 they stood
    // 2.75 px apart), the audit clean; inside the inset (review b2 of the S11 green-up: a band clipped at the window just
    // stopped and no figure gave the gap) the gap figure as the Margin column writes it, titled with the pair, and a
    // chevron at each clipped band end, as many drawn as the scene counts; at 1440 light, then at 1280 and in the dark
    // theme (review 1 of the JA layers: shot at 1440 light only; review b2r2 of the S11 green-up: there only the audit
    // was read, so a build that dropped the inset at 1280 or in the dark theme passed), each state shot
    {
      for (const [ww, th] of [
        [1440, 'parchment-light'],
        [1280, 'parchment-light'],
        [1440, 'parchment-dark'],
      ]) {
        await ctx.setWindow(ww, 900)
        await ctx.setTheme(th)
        await settled(ctx, ID)
        const e = await registry(ctx, ID)
        const mag = await page.evaluate(
          (svg) => ({
            insets: document.querySelectorAll(`${svg} rect.kl-mag`).length,
            zoom: [...document.querySelectorAll(`${svg} text.kl-mag-t`)].map((t) => (t.firstChild?.nodeValue ?? '').trim()),
            ticks: [...document.querySelectorAll(`${svg} line.kl-mag-tk`)].map((l) => Number(l.getAttribute('x1'))),
            figures: [...document.querySelectorAll(`${svg} text.kl-mag-d`)].map((t) => ({ text: (t.firstChild?.nodeValue ?? '').trim(), title: t.querySelector('title')?.textContent ?? '' })),
            open: document.querySelectorAll(`${svg} path.kl-band-o`).length,
          }),
          SVG,
        )
        const z = /^×\d+$/.test(mag.zoom.join(' ')) ? Number(mag.zoom[0].slice(1)) : 0
        const pitch = mag.ticks.length === 2 ? Math.abs(mag.ticks[0] - mag.ticks[1]) : 0
        ctx.check(
          !!e && e.problems.length === 0 && (e.counts.magnifiers ?? 0) === 1 && mag.insets === 1 && z > 1000 && pitch >= 88 / 2.5 && pitch <= 88,
          `the tie at full precision, ${ww} ${th}: the may-swap pair magnified (${mag.insets} inset, ${mag.zoom.join(' ') || 'no zoom label'}, its ${mag.ticks.length} ticks ${pitch.toFixed(1)} px apart; the scene counts ${e?.counts.magnifiers ?? 0}); the audit ${e ? `${e.problems.length} problems${e.problems.length ? ` (${e.problems.slice(0, 3).join('; ')})` : ''}` : 'absent'}`,
        )
        const fig = mag.figures[0]
        ctx.check(
          !!e && mag.figures.length === 1 && (e.counts.magFigures ?? 0) === 1 && fig.text === 'under 1″' && fig.title.startsWith('Ra and Mo are under 1″ apart at the birth.') && mag.open > 0 && mag.open === (e.counts.magOpenEnds ?? 0),
          `the tie at full precision, ${ww} ${th}: the inset's gap figure ${mag.figures.map((f) => `"${f.text}" titled "${f.title}"`).join(', ') || 'absent'} (counted ${e?.counts.magFigures ?? 0}); ${mag.open} open band ends drawn as chevrons, ${e?.counts.magOpenEnds ?? 0} counted`,
        )
        await ctx.shot(ww === 1440 && th === 'parchment-light' ? 'karaka-tie-full-1440' : `karaka-tie-full-${ww}-${th}`, page.locator(CARD))
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
    }
    try {
      await setSetting(ctx, 'Kāraka tie precision', 'jaimini.karaka.tiePrecision', 'arcsecond')
      await toJaimini(ctx, null)
      const sec = await engineKarakas(ctx, TIE)
      const w = sec.karakas.assignments.filter((a) => a.karaka === 'AmK').map((a) => a.planet)
      await drawnAmK(ctx, w.length)
      at = await page.evaluate(readRows)
      // the tie stands only while it does (review 2): JA1's tie starts 60 ms before the birth and ends 1.957 s after it,
      // so the role it leaves vacant (BK) reads `may change` and the tie's first holder (Mo) keeps its `tie` in --caution
      // (review 3: `may change` in its place left no tie mark), each titled with both events and what stands at the birth
      const tieRow = at.rows.find((r) => r.k === 'AmK' && r.g === 'Mo')
      const vac = at.rows.find((r) => r.g === 'vacant')
      const sp = (x) => (x ?? '').replace(/\u00a0/g, ' ')
      const both = 'Within ±5 min of the birth (assumed): Mo and Ra tie under 1 s before the birth; the tie of Mo and Ra ends at +1 s.'
      ctx.check(
        w.join(' ') === 'Mo Ra' &&
          tieRow?.d === 'tie' &&
          tieRow.dCls === 'kl-dl kl-tie kl-cau' &&
          sp(tieRow.dTitle) === `${both} At the birth Mo and Ra have the same advancement, 19°34′54″: both are AmK; BK has no graha (BPHS 32.13–17).` &&
          vac?.k === 'BK' &&
          vac.d === 'may change' &&
          sp(vac.dTitle) === `${both} At the birth BK has no graha, so no advancement and no margin.` &&
          vac.end <= at.plotX0 - 4,
        `whole seconds of arc: AmK held by ${w.join(' and ')}, Mo's margin "${tieRow?.d}" (${tieRow?.dCls}) titled "${tieRow?.dTitle}"; the vacant ${vac?.k} row "${vac?.d}" titled "${vac?.dTitle}", its words ending ${(at.plotX0 - (vac?.end ?? 0)).toFixed(1)} px before the plot (≥ 4) (the engine: ${engineRead(sec)}; at full precision: ${engineRead(full)})`,
      )
      // the tie's two events, 2 s apart on AmK|BK, one mark of two (`×2`), titled and a target; the nearest change's
      // label keeps its side (review 2)
      const tm = await changeMarks(ctx, 'kl-t')
      const pair = tm.marks.find((x) => x.ids.join(' ') === '1@-60 1@1957')
      const tlx = await page.evaluate((svg) => [...document.querySelectorAll(`${svg} text.kl-evt`)].find((t) => (t.querySelector('title')?.textContent ?? '').startsWith('The nearest change of the order'))?.firstChild?.nodeValue ?? '', SVG)
      ctx.check(
        tm.bad.length === 0 && pair?.n === 2 && pair.count.join(' ') === '×2' && sp(tlx).startsWith('−under 1 s'),
        `whole seconds of arc: the tie's events ${pair ? `one mark ${pair.ids.join(' ')} counted ${pair.count.join(' ')}, titled "${pair.title}"` : 'not one mark'}; the nearest change labelled "${tlx}"${tm.bad.length ? ` (${tm.bad.slice(0, 3).join('; ')})` : ''}`,
      )
      await teq(ctx, 'T-EQ on the tie chart under whole seconds of arc')
      // the tie's first holder keeps `tie` and the role it leaves vacant reads `may change`, each where JA1's events
      // within ±U start or end the tie, and no other row is flagged (review 3 of the JA layers)
      await knownLayers(ctx, TIE, 'the tie chart under whole seconds of arc')
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      await copyEqualsSpoken(ctx, ID)
      // the tie straddles the birth (review 1 of the JA layers): the note names the roles JA1's events within ±U move,
      // never a row and its next held row (that pair skips the vacant BK and names MK, which holds); the tied pair's
      // margin reads `may change`, as the state at the birth is a tie; the dotted step ends on the AmK|BK rule
      {
        const ja = await engineLayers(ctx, TIE)
        const names = [...new Set(ja.assignments.map((a) => a.karaka))]
        const inU = (ja.changes?.events ?? []).filter((x) => x.atMs > -1000 * ja.u && x.atMs <= 1000 * ja.u)
        const roles = [...new Set(inU.flatMap((x) => x.moves.flatMap((mv) => [mv.fromRank, mv.toRank])))].sort((a, b) => a - b).map((k) => names[k])
        const st = await cardState(ctx)
        const note = st.note.replace(/\u00a0/g, ' ')
        const ra = (await page.evaluate(readRows)).rows.find((r) => r.k === 'AmK' && r.g === 'Ra')
        const step = await page.evaluate((svg) => {
          const s = document.querySelector(svg)
          const raRow = s?.querySelector('text[data-col="d"][data-p="Ra"]')?.dataset.row
          const hit = s?.querySelector(`rect.inst-hit[data-hit="r${raRow}"]`)
          const ys = (p) => (p.getAttribute('d') ?? '').match(/-?\d+(?:\.\d+)?/g)?.filter((_, i) => i % 2 === 1).map(Number) ?? []
          const dotted = [...(s?.querySelectorAll('path.kl-mg.kl-vary') ?? [])]
          return { dotted: dotted.length, bottom: dotted.length ? Math.max(...dotted.flatMap(ys)) : null, rule: hit ? Number(hit.getAttribute('y')) + Number(hit.getAttribute('height')) + 1 : null }
        }, SVG)
        ctx.check(
          roles.join(' ') === 'AmK BK' &&
            note.startsWith(`${joinAnd(roles)} may change within the assumed ±5 min · nearest change `) &&
            ra?.d === 'may change' &&
            ra.dTitle.replace(/\u00a0/g, ' ').startsWith('Within ±5 min of the birth (assumed): Mo and Ra tie under 1 s before the birth; the tie of Mo and Ra ends at +1 s.') &&
            step.dotted === 1 &&
            step.bottom !== null &&
            step.rule !== null &&
            Math.abs(step.bottom - step.rule) <= 0.5,
          `whole seconds of arc: JA1's ${inU.length} events within ±${ja.u} s (${inU.map((x) => `${x.atMs} ms`).join(', ')}) move ${roles.join(' and ')}; the note "${note}"; Ra's margin "${ra?.d}" titled "${ra?.dTitle}"; ${step.dotted} dotted step, ending at y ${step.bottom} on Ra's lower rule ${step.rule}`,
        )
      }
      for (const [ww, th] of [
        [1440, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(ww, 900)
        await ctx.setTheme(th)
        await settled(ctx, ID)
        const e = await registry(ctx, ID)
        ctx.check(!!e && e.problems.length === 0 && e.overlaps === 0 && e.crossings === 0, `the tie at ${ww}: the audit ${e ? `${e.problems.length} problems${e.problems.length ? ` (${e.problems.slice(0, 3).join('; ')})` : ''}` : 'absent'}`)
        await ruleKeepsSource(ctx, `the tie at ${ww}, ${th}`)
        await groupAndNodes(ctx, `the tie at ${ww}, ${th}`)
        await ctx.shot(`karaka-tie-${ww}-${th}`, page.locator(CARD))
      }
    } finally {
      await setSetting(ctx, 'Kāraka tie precision', 'jaimini.karaka.tiePrecision', 'full')
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await toJaimini(ctx, null)
      await drawnAmK(ctx, 1)
    }
    const back = (await page.evaluate(readRows)).rows.find((r) => r.k === 'AmK')
    ctx.check(back?.d === amk?.d && back?.dTitle === amk?.dTitle, `the tie precision back at full precision: AmK's margin reads "${back?.d}" again, titled as before`)
  })

  await ctx.step('Kāraka Ladder: a change of the AK that is not the nearest change is named in the note, the spoken list and the column (the 1980 chart, IN-karaka §13.3)', async () => {
    await newChart(ctx, { name: AK1980, date: '15 mar 1980', time: '6:45 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toJaimini(ctx, null)
    // JA1 (review 2): a sign change gives Sa the AK from Ra 1 h 37 min before the birth, and Mo passes Ma 2 min 35 s
    // later, the nearest change; the note named only the latter
    const ja = await engineLayers(ctx, AK1980)
    const evs = ja?.changes?.events ?? []
    const near = evs.length ? evs.reduce((a, b) => (Math.abs(b.atMs) < Math.abs(a.atMs) ? b : a)) : null
    const akEv = evs.filter((x) => x !== near && x.atMs <= 0 && x.moves.some((mv) => mv.fromRank === 0 || mv.toRank === 0)).sort((a, b) => Math.abs(a.atMs) - Math.abs(b.atMs))[0] ?? null
    const gain = akEv?.moves.filter((mv) => mv.toRank === 0).map((mv) => mv.graha) ?? []
    const lose = akEv?.moves.filter((mv) => mv.fromRank === 0).map((mv) => mv.graha) ?? []
    const words = `${joinAnd(gain)} takes AK from ${joinAnd(lose)}${akEv?.kind === 'wrap' ? ' (a sign change)' : ''}`
    const st = await cardState(ctx)
    const note = st.noteFull.replace(/\u00a0/g, ' ')
    const spoken = (await page.locator(`${CARD} .inst-spoken li`).allTextContents()).map((x) => x.replace(/\u00a0/g, ' '))
    const label = await page.evaluate((svg) => {
      const t = [...document.querySelectorAll(`${svg} text.kl-evt`)].find((x) => (x.querySelector('title')?.textContent ?? '').startsWith('A change of the AK'))
      return t ? { text: (t.firstChild?.nodeValue ?? '').trim(), title: t.querySelector('title')?.textContent ?? '' } : null
    }, SVG)
    ctx.check(
      !!akEv && akEv.kind === 'wrap' && gain.join(' ') === 'Sa' && lose.join(' ') === 'Ra' && note.includes(`${words} at −`) && note.indexOf(words) < note.indexOf('nearest change') && spoken.some((l) => l.includes(`${words} `) && /before the birth · nearest change/.test(l)) && !!label && label.text.replace(/\u00a0/g, ' ').startsWith('−1 h 37 min'),
      `the 1980 chart: JA1's change of the AK at ${akEv?.atMs} ms (${akEv?.kind}) said "${words}"; the note "${note}"; the spoken line "${spoken.find((l) => l.includes('takes AK')) ?? 'none'}"; the column's label "${label?.text ?? 'none'}" titled "${label?.title ?? ''}"`,
    )
    await knownLayers(ctx, AK1980, 'the 1980 chart')
    await ctx.shot('karaka-ak-change-1440', page.locator(CARD))
    // the note is a fit ladder on the title row's room, never cut (review 3 of the JA layers: at 1280 this note, 741 px,
    // was cut at 613): at 1280; under the Devanagari labels its grahas as the rows name them, no Latin code (review 3:
    // `Sa takes AK from Ra` beside rows of शनि and राहु); and with U wider than JA1's ±2 h (3 h), at 1280
    const noteFit = () =>
      page.evaluate((card) => {
        const n = document.querySelector(card)?.querySelector('.inst-note')
        const f = n?.querySelector('.kl-fit')
        return n && f ? { text: (f.textContent ?? '').replace(/\u00a0/g, ' '), title: (f.getAttribute('title') ?? '').replace(/\u00a0/g, ' '), over: n.scrollWidth - n.clientWidth, deva: [...f.querySelectorAll('[lang="sa-Deva"]')].map((x) => x.textContent) } : null
      }, CARD)
    const codes = /\b(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/
    await ctx.setWindow(1280, 900)
    await settled(ctx, ID)
    const n1280 = await noteFit()
    ctx.check(
      !!n1280 && n1280.over <= 0 && n1280.text.startsWith('ranks hold within the assumed ±5 min · Sa takes AK from Ra') && (n1280.title === '' || n1280.title.includes(words)),
      `the 1980 chart at 1280: the note "${n1280?.text}" not cut (${n1280?.over} px over), titled "${n1280?.title}"`,
    )
    await ctx.shot('karaka-ak-change-1280', page.locator(CARD))
    const mode = await modeNow(ctx)
    try {
      await ctx.openTab('Overview')
      await ctx.setMode('hi')
      await toJaimini(ctx, null)
      const hi = await noteFit()
      ctx.check(!!hi && hi.over <= 0 && hi.deva.length > 0 && !codes.test(hi.text) && codes.test(hi.title || words), `the 1980 chart under the Devanagari labels at 1280: the note "${hi?.text}" names its grahas ${hi?.deva.join(', ') || 'by no tagged name'} (sa-Deva), no Latin code; its title "${hi?.title}" keeps the codes; ${hi?.over} px over`)
      // the rule names Rāhu and Ketu as the rows and the head do, each Devanagari run tagged (IN-karaka §3.1; IK's
      // wave-3 requests #5, #12, #32: the rule read `Rāhu counted 30° − d` under rows of राहु); where the line keeps its
      // short form, its title says it
      const rw = await page.evaluate((card) => {
        const w = document.querySelector(card)?.querySelector('.inst-rule > .inst-rl-what')
        const shown = w?.querySelector('[aria-hidden="true"]')
        return { shown: (shown?.textContent ?? '').replace(/\s+/g, ' ').trim(), title: w?.getAttribute('title') ?? '', deva: [...(shown?.querySelectorAll('[lang="sa-Deva"]') ?? [])].map((x) => x.textContent) }
      }, CARD)
      const nodesHi = /राहु counted (30|३०)° − d · केतु excluded/
      ctx.check(
        !/Rāhu|Ketu/.test(`${rw.shown} ${rw.title}`) && (nodesHi.test(rw.shown) ? rw.deva.join(' ') === 'राहु केतु' : nodesHi.test(rw.title)),
        `the 1980 chart under the Devanagari labels at 1280: the rule "${rw.shown}" (sa-Deva runs: ${rw.deva.join(', ') || 'none'}; title "${rw.title}") names राहु and केतु, never Rāhu or Ketu`,
      )
      await ctx.shot('karaka-ak-change-1280-devanagari', page.locator(CARD))
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(mode)
      await toJaimini(ctx, null)
    }
    const u0 = await setSetting(ctx, 'Birth-time uncertainty', 'core.birthTimeUncertaintySec', 10800)
    try {
      await toJaimini(ctx, null)
      await drawnWhen(ctx, () => /not examined/.test(document.querySelector('[data-inst="karaka"] .inst-note .kl-fit')?.innerHTML ?? ''))
      const wide = await noteFit()
      ctx.check(!!wide && wide.over <= 0 && /not examined/.test(`${wide.text} ${wide.title}`) && (wide.title === '' || wide.title.includes('not examined from ±120 min to the assumed ±180 min')), `U of 3 h on the 1980 chart at 1280: the note "${wide?.text}" not cut (${wide?.over} px over), titled "${wide?.title}"`)
      await ctx.shot('karaka-u-wide-1280', page.locator(CARD))
    } finally {
      await setSetting(ctx, 'Birth-time uncertainty', 'core.birthTimeUncertaintySec', u0)
      await ctx.setWindow(1440, 900)
      await toJaimini(ctx, null)
    }
  })

  await ctx.step('Kāraka Ladder: an unknown birth time (R-K): the day ladder from JA4, no value at the working instant, Show how disabled', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toJaimini(ctx, null)
    const ja = await engineLayers(ctx, UNKNOWN)
    const day = ja?.day ?? null
    const want = Object.fromEntries((day?.ranks ?? []).map((rk) => [rk.karaka, dayRuns(rk)]))
    const drawn = await page.evaluate(readDay, SVG)
    // each role's holders in turn, how often it changes hands, its day range as written and as drawn (IN-karaka §13.6)
    const kl = (await registry(ctx, ID)).frameDefs.kl?.f ?? null
    const at = (x) => (kl ? ((x - kl.x0) * 30) / kl.P : NaN)
    const bad = []
    for (const [k, w] of Object.entries(want)) {
      const r = drawn.rows[k]
      if (!r) {
        bad.push(`${k}: no row`)
        continue
      }
      if (r.holders !== w.holders) bad.push(`${k}: holders "${r.holders}" for "${w.holders}"`)
      const n = w.changes.length
      if (r.d !== (n === 0 ? 'all day' : `${n} change${n === 1 ? '' : 's'}`)) bad.push(`${k}: Held "${r.d}" for ${n} changes`)
      if (w.lo !== null && r.adv !== dayRangeText(w.lo, w.hi)) bad.push(`${k}: Advanced "${r.adv}" for ${dayRangeText(w.lo, w.hi)}`)
      const b = drawn.bands[k]
      if (w.lo !== null && (!b || Math.abs(at(b[0]) - w.lo) > 0.01 || Math.abs(at(b[1]) - w.hi) > 0.01)) bad.push(`${k}: washes ${b ? `${at(b[0]).toFixed(4)}–${at(b[1]).toFixed(4)}` : 'none'} for ${w.lo.toFixed(4)}–${w.hi.toFixed(4)}`)
    }
    ctx.check(
      !!day && Object.keys(want).length === Object.keys(drawn.rows).length && bad.length === 0,
      `unknown time, JA4: each role's holders in turn, changes, Advanced range and washes (within 0.01°) as the engine's day ladder: ${Object.entries(want)
        .map(([k, w]) => `${k} ${w.holders}`)
        .join(', ')}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
    )
    // T-TIME: each change of holder on the day frame, keyed `<kāraka>:<n>` (its run), read from its own top vertex to
    // its run's start; changes whose diamonds would meet one mark of n, counted, titled and a target (review 2)
    const t = await changeMarks(ctx, 'kl-day')
    const tol = tolSecOf(t.def)
    const tBad = [...t.bad]
    let nWant = 0
    for (const [k, w] of Object.entries(want))
      w.changes.forEach((jd, i) => {
        nWant += 1
        const got = t.events[`${k}:${i + 1}`]
        if (got === undefined) tBad.push(`${k}:${i + 1} not drawn`)
        else if (Math.abs(got - jd) * 86400 > tol) tBad.push(`${k}:${i + 1} reads ${((got - jd) * 86400).toFixed(1)} s from the engine`)
      })
    const nDrawn = Object.keys(t.events).length
    const eDay = await registry(ctx, ID)
    ctx.check(
      !!t.def && tBad.length === 0 && nDrawn === nWant && (eDay.counts.changes ?? 0) === nWant && (eDay.counts.changeMarks ?? 0) === t.marks.length && Math.abs(t.def.f.t0 - day.window.start) * 86400 < 1 && Math.abs(t.def.f.t1 - day.window.end) * 86400 < 1,
      `unknown time, T-TIME: ${t.marks.length} marks (${t.marks.filter((x) => x.n > 1).map((x) => `${x.id} ×${x.n}`).join(', ') || 'none merged'}) draw ${nDrawn} changes read from the drawn geometry on the day's window, JA4's ${nWant} changes of holder within ${tol.toFixed(1)} s (0.01 px), each mark titled and a target${tBad.length ? ` (${tBad.slice(0, 4).join('; ')})` : ''}`,
    )
    // the day ladder's frame: its heads and axis; the arrow between holders drawn, never written (W3)
    ctx.check(
      drawn.heads.includes('Held') && drawn.heads.includes('Changes') && !drawn.heads.includes('Margin') && drawn.axis > 0 && drawn.arrows === 0,
      `unknown time: the heads ${drawn.heads.join(', ')}; the axes drawn (${drawn.axis} lines); ${drawn.arrows} texts write U+2192`,
    )
    await teq(ctx, 'T-EQ under an unknown time (the day ladder and the Cara kāraka table)')
    // the Kārakāṃśa card reads the day's Ātmakāraka and kārakāṃśa as the ladder does, both as the engine's
    const kd = await page.evaluate(readKarakamshaDay, [VIEW, SVG])
    const groups = []
    for (const e of day?.karakamsha ?? []) {
      const gp = groups.find((x) => x.p === e.atmakaraka) ?? groups[groups.push({ p: e.atmakaraka, s: [] }) - 1]
      if (!gp.s.includes(e.d9Sign)) gp.s.push(e.d9Sign)
    }
    const word = (x) => (x === null ? 'tie' : SIGN_AB[x])
    const full = groups.flatMap((gp) => gp.s.map(word))
    const short = [...new Set(groups.flatMap((gp) => gp.s))].map(word)
    const ak = want[day?.ranks[0]?.karaka ?? 'AK']
    ctx.check(
      kd.card.join(' ') === full.join(' ') && (kd.ladder.join(' ') === full.join(' ') || kd.ladder.join(' ') === short.join(' ')) && (ak?.allDay ? kd.akHolders === null && kd.ak.includes(ak.allDay) : kd.akHolders === ak?.holders),
      `unknown time, T-EQ of the kārakāṃśa over the day: the ladder ${kd.ladder.join(' ')}, the Kārakāṃśa card ${kd.card.join(' ')}, the engine ${groups.map((gp) => `${gp.p} ${gp.s.map(word).join(' ')}`).join(' · ')}; the card's Ātmakāraka ${kd.akHolders ?? kd.ak} for ${ak?.holders}`,
    )
    // the Kārakāṃśa card's words as a screen reader hears them: each arrow one meaning, `then` between the AK's holders
    // in turn and `in navāṃśa` before an AK's signs, never ` to ` (review 2); its arrows in the ladder's ink (W17)
    const heard = await page.evaluate(
      ([view, svg]) => {
        const card = document.querySelector(`${view} section.jm-kk`)
        // what a screen reader hears: the text with the aria-hidden parts (the visible `D9`, a tie's slash and tag) left out
        const said = (el) => {
          if (!el) return ''
          const c = el.cloneNode(true)
          for (const h of c.querySelectorAll('[aria-hidden="true"]')) h.remove()
          return c.textContent.replace(/\s+/g, ' ').trim()
        }
        const ink = (el) => (el ? getComputedStyle(el).color : null)
        return {
          ak: said(card?.querySelector('.jm-kv dd')),
          kk: said(card?.querySelector('dd.kk')),
          d9: [...(card?.querySelectorAll('dd.kk .kh-arw') ?? [])].map((a) => {
            let n = a.nextElementSibling
            while (n && n.matches('.visually-hidden, .sr-text')) n = n.nextElementSibling
            return n?.textContent?.trim() ?? ''
          }),
          arrows: [...(card?.querySelectorAll('.kh-arw') ?? [])].map(ink),
          ladder: document.querySelector(`${svg} .kl-arw`) ? getComputedStyle(document.querySelector(`${svg} .kl-arw`)).stroke : null,
        }
      },
      [VIEW, SVG],
    )
    const withSigns = groups.filter((gp) => gp.s.some((x) => x !== null)).length
    // a tie for the AK is heard `Mo and Sa tied as AK`, never a slash (review 3 of the JA layers); each arrow is followed
    // by the visible `D9`, as on the ladder (W17)
    const ties = (day?.karakamsha ?? []).some((e) => e.d9Sign === null)
    ctx.check(
      (heard.kk.match(/ in navāṃśa /g) ?? []).length === withSigns &&
        // a clause break after the grahas' own `varies` (review 1 of the S11 wave 4: `Sa, varies with birth time in
        // navāṃśa Cp` said Sa varies within the sign): where the AK changes hands, each sign is heard after `; `
        !/varies with birth time in navāṃśa/.test(heard.kk) &&
        (ak?.allDay ? true : (heard.kk.match(/varies with birth time; in navāṃśa /g) ?? []).length === withSigns) &&
        heard.d9.length === withSigns &&
        heard.d9.every((x) => x === 'D9') &&
        !heard.kk.includes('/') &&
        /tied as AK/.test(heard.kk) === ties &&
        !/ to /.test(heard.kk) &&
        !/ to /.test(heard.ak) &&
        (ak?.allDay ? true : (heard.ak.match(/ then /g) ?? []).length === (ak?.holders.split(' ').length ?? 1) - 1) &&
        heard.arrows.length > 0 &&
        heard.arrows.every((c) => c === heard.ladder),
      `unknown time: the Kārakāṃśa card heard "${heard.ak}" and "${heard.kk}" (${withSigns} AKs with signs, each arrow followed by ${heard.d9.map((x) => `"${x}"`).join(' ') || 'nothing'}; ${ties ? 'a tie for the AK' : 'no tie'}); its ${heard.arrows.length} arrows ${[...new Set(heard.arrows)].join(', ')}, the ladder's ${heard.ladder}`,
    )
    // R-K across the view (review round 2, M7): the Rāśi dṛṣṭi and Kārakāṃśa charts' Lagna lines name no degree of the
    // working instant (the centre caption is ChartView's: model/labels.ts centreLagna, requested of S13). Read in the
    // South style, whose centre draws that line, whatever style the steps before left: the Overview step ends on North,
    // where no chart draws it, so a targeted run with it read none (detail-QA round 1)
    const style = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    if (style !== 'south') await ctx.setStyle('South')
    const lagna = await page.evaluate((view) => [...document.querySelectorAll(`${view} :is(section.jm-d, section.jm-kk) figure.chart svg text`)].map((t) => t.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /\bLagna\b/.test(t)), VIEW)
    if (style !== 'south') await ctx.setStyle(`${style[0].toUpperCase()}${style.slice(1)}`)
    ctx.check(lagna.length > 0 && lagna.every((t) => !/\d+°/.test(t)), `unknown time: the Rāśi dṛṣṭi and Kārakāṃśa charts' Lagna lines name no degree of the working instant (${lagna.join(' | ')}; ChartView's centre caption, requested of S13)`)
    // a role held all day names its graha and selects it; one that changes hands names none in its target (IN-karaka §13.6)
    const hits = await page.evaluate(
      (svg) => [...(document.querySelector(svg)?.querySelectorAll('rect.inst-hit[data-k]') ?? [])].map((h) => ({ k: h.getAttribute('data-k'), p: h.getAttribute('data-p') ?? '', role: h.getAttribute('role') })),
      SVG,
    )
    const hitBad = hits.filter((h) => (want[h.k]?.allDay ? h.p !== want[h.k].allDay || h.role !== 'button' : h.p !== '' || h.role !== 'img'))
    const moving = Object.keys(want).find((k) => !want[k].allDay)
    // each action read on its own (review b2 of the S11 green-up: one reading after a click, Enter and Space in a row
    // let two selections cancel): the inspector, the target's aria-pressed, the companion's selected rows, anything
    // pressed in the view, and whether the keys went to the target
    const selNow = () =>
      page.evaluate(
        ([svg, view, k]) => ({
          state: {
            inspector: document.querySelector('aside.inspector')?.textContent ?? '',
            pressed: document.querySelector(svg)?.querySelector(`rect.inst-hit[data-k="${k}"]`)?.getAttribute('aria-pressed') ?? null,
            rows: document.querySelectorAll(`${view} section.jm-k tr.sel`).length,
            on: document.querySelectorAll(`${view} [aria-pressed="true"]`).length,
          },
          focused: document.activeElement?.getAttribute('data-k') === k,
        }),
        [SVG, VIEW, moving],
      )
    const sel0 = (await selNow()).state
    const selBad = []
    if (moving) {
      for (const [act, run] of [
        ['a click', () => page.locator(`${SVG} rect.inst-hit[data-k="${moving}"]`).click()],
        ['Enter', () => page.keyboard.press('Enter')],
        ['Space', () => page.keyboard.press(' ')],
      ]) {
        await run()
        const now = await selNow()
        if (!now.focused) selBad.push(`${act}: the focus is off ${moving}'s target`)
        if (JSON.stringify(now.state) !== JSON.stringify(sel0)) selBad.push(`${act}: ${JSON.stringify(now.state)} after ${JSON.stringify(sel0)}`)
      }
    }
    ctx.check(
      hits.length === Object.keys(want).length && hitBad.length === 0 && !!moving && sel0.pressed === null && selBad.length === 0,
      `unknown time: the rows held all day (${Object.keys(want)
        .filter((k) => want[k].allDay)
        .join(' ')}) name their graha in their targets, the others none, and a click, Enter and Space on ${moving}, each read on its own, select nothing (no aria-pressed; the inspector, the companion's rows and the view's pressed controls unchanged)${hitBad.length ? ` (${JSON.stringify(hitBad.slice(0, 3))})` : ''}${selBad.length ? ` (${selBad.join('; ')})` : ''}`,
    )
    // the rule line runs JA4's check; the card's note says which roles hold all day
    const rl = await page.evaluate(readRule)
    const btn = await page.evaluate((card) => {
      const b = document.querySelector(card)?.querySelector('button.kl-how')
      return b ? { cls: b.className, opacity: getComputedStyle(b).opacity } : null
    }, CARD)
    const allDay = Object.keys(want).filter((k) => want[k].allDay)
    const others = Object.keys(want).filter((k) => !want[k].allDay)
    const note = others.length === 0 ? 'every kāraka holds all day' : allDay.length === 0 ? 'every kāraka changes hands over the birth day' : `${joinAnd(allDay)} ${allDay.length === 1 ? 'holds' : 'hold'} all day; ${joinAnd(others)} ${others.length === 1 ? 'changes' : 'change'} hands`
    ctx.check(rl.checks === 1 && btn?.cls === 'btn small kl-how' && btn.opacity === '0.55', `unknown time: the rule line runs JA4's check "holders tile the day" (${rl.checks} checks), and the disabled Show how is the app's disabled small button (${JSON.stringify(btn)})`)
    const st = await cardState(ctx)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await page.keyboard.press('d')
    // aria-disabled: the button keeps its focus and title, so Playwright's own enabled check is passed over to press it
    await page.locator(`${CARD} button.kl-how`).click({ force: true })
    ctx.check(st.disabled && (await cardState(ctx)).step === 0 && st.note === note && st.name === 'Show how needs a birth time', `Show how needs a birth time: the button disabled ("${st.name}"), D and a click stay at rest; the card's note "${st.note}" (for "${note}")`)
    await axRecord(ctx, 'under the unknown time')
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      await ruleKeepsSource(ctx, `the unknown time at ${w}, ${th}`)
      await groupAndNodes(ctx, `the unknown time at ${w}, ${th}`)
      await ctx.shot(`karaka-unknown-${w}-${th}`, page.locator(CARD))
      // the table and the Kārakāṃśa card with it: the day's holders in turn and ranges in the Varies mark
      await page.locator(`${COMPANION} table.jm-kt`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot(`karaka-unknown-table-${w}-${th}`, [page.locator(`${COMPANION} table.jm-kt`), page.locator(`${VIEW} section.jm-kk .jm-kv`)])
      await page.locator(`${VIEW} section.jm-kk`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot(`karaka-unknown-karakamsha-${w}-${th}`, page.locator(`${VIEW} section.jm-kk`))
      // the Kārakāṃśa card's day: each fact that varies over the day a mark of its own, its underline under its grahas or
      // its signs alone; `D9`, ` · ` and a fact that holds all day outside every mark (W8, W14, IN-karaka §13.6; review
      // b2r2 of the S11 green-up: the rule ran on under `D9` and ` · `; review 1 of the S11 wave 3: one mark over the
      // whole day marked facts that hold all day); each graha code draws its own rule (an inline block), each sign
      // carries its mark's (an inline box)
      const kkMark = await page.evaluate(readKarakamshaMarks, VIEW)
      ctx.check(...karakamshaMarksCheck(kkMark, day, `unknown time at ${w}`))
      // one ink for a value that varies over the day (W16, W17; review 3 of the JA layers: the ladder drew its holders,
      // ranges and kārakāṃśa in the text ink beside the table's and the card's Varies grey)
      const inks = await page.evaluate(
        ([svg, comp, view]) => {
          const fill = (el) => (el ? getComputedStyle(el).fill : 'absent')
          const color = (el) => (el ? getComputedStyle(el).color : 'absent')
          const out = []
          for (const tr of document.querySelectorAll(`${comp} table.jm-kt tbody tr[data-k]`)) {
            const k = tr.dataset.k
            const kh = tr.querySelector('.vy.kh .gab')
            if (kh) out.push({ what: `${k} holders`, table: color(kh), ladder: fill(document.querySelector(`${svg} text[data-col="g"][data-k="${k}"][data-holders]`)) })
            const vr = tr.querySelector('td:last-child > .vy')
            if (vr) out.push({ what: `${k} range`, table: color(vr), ladder: fill(document.querySelector(`${svg} text[data-col="adv"][data-k="${k}"]`)) })
          }
          const kk = document.querySelector(`${view} section.jm-kk dd.kk .vy [data-kk]`)
          if (kk) out.push({ what: 'kārakāṃśa', table: color(kk), ladder: fill(document.querySelector(`${svg} text.kl-vy[data-col="kk"]`)) })
          return out
        },
        [SVG, COMPANION, VIEW],
      )
      const inkBad = inks.filter((x) => x.table !== x.ladder)
      ctx.check(inks.length > 0 && inkBad.length === 0, `unknown time at ${w}: the ladder's ${inks.length} varying values in the ink of the table's and the card's (${[...new Set(inks.map((x) => x.table))].join(', ')})${inkBad.length ? ` (${inkBad.slice(0, 4).map((x) => `${x.what}: the ladder ${x.ladder}, the table ${x.table}`).join('; ')})` : ''}`)
      const inline = await page.evaluate(arrowsInline, `${COMPANION} table.jm-kt .kh-arw, ${VIEW} section.jm-kk .kh-arw`)
      // in the line with the codes beside it, as far from the one before as from the one after (3 px each, to 1 px)
      const off = arrowFaults(inline)
      // the day ranges (two figures) inside their Advanced cells' padding (IN-karaka §13.6: `kt-day`, 112 px)
      const adv = await page.evaluate(textOverrun, `${COMPANION} table.jm-kt.kt-day tbody tr > :nth-child(3)`)
      const spill = adv.filter((c) => c.over > 0.5)
      ctx.check(
        adv.length > 0 && spill.length === 0,
        `unknown time at ${w}: the ${adv.length} Advanced cells hold their day ranges inside their padding (the widest ${Math.max(...adv.map((c) => c.w)).toFixed(1)} px)${spill.length ? ` (${spill.slice(0, 3).map((c) => `"${c.text}" ${c.over.toFixed(1)} px over`).join('; ')})` : ''}`,
      )
      ctx.check(
        inline.length > 0 && off.length === 0,
        `unknown time at ${w}: the ${inline.length} arrows between the day's holders (the table, the Kārakāṃśa card) each in the line with the codes beside it, their middles within 2 px, the gaps either side equal to 1 px (${arrowWords(inline, off)})`,
      )
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: Varies per fact under an unknown time, the AK held all day while its navāṃśa changes (1 March 1986; W8, W14, IN-karaka §13.6)', async () => {
    await newChart(ctx, { name: AK_HOLDS, date: '1 mar 1986', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toJaimini(ctx, null)
    const day = (await engineLayers(ctx, AK_HOLDS))?.day ?? null
    const k = karakamshaItems(day)
    const ak = day ? dayRuns(day.ranks[0]) : null
    ctx.check(!!ak?.allDay && !k.grahas && k.signs, `1 March 1986, the engine's day: the AK ${ak?.allDay ? `held by ${ak.allDay} all day` : `held by ${ak?.holders}`}, its D9 signs ${k.items.flatMap((it) => it.signs.map((x) => SIGN_AB[x])).join(' ')}`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      // the ladder: the AK row names its graha plain; the kārakāṃśa row's graha plain and its signs in the Varies mark,
      // the rule under the signs alone (review 1 of the S11 wave 3: the row's graha was marked while the AK row's was not)
      const lad = await page.evaluate(readLadderKarakamsha, SVG)
      const grahas = lad?.texts.filter((t) => t.col === null && /\bkl-(g|vy)\b/.test(t.cls)) ?? []
      const signs = lad?.texts.filter((t) => t.col === 'kk' && !/\bkl-tie\b/.test(t.cls)) ?? []
      const fixed = lad?.texts.filter((t) => /^(AK|D9|·|Kārakāṃśa)$/.test(t.text)) ?? []
      ctx.check(
        !!lad && lad.akRow === `${ak?.allDay} kl-g` && grahas.length > 0 && grahas.every((t) => t.cls === 'kl-g' && !t.ruled) && signs.length > 1 && signs.every((t) => t.cls === 'kl-vy' && t.ruled) && fixed.every((t) => !t.ruled),
        `1 March 1986 at ${w}: the ladder's AK row ${lad?.akRow ?? 'absent'}; its kārakāṃśa row ${lad?.texts.map((t) => `${t.text}${t.cls === 'kl-vy' ? '[varies]' : ''}${t.ruled ? '_' : ''}`).join(' ') ?? 'absent'} (the graha plain, the signs marked and ruled, the role, D9 and separators outside the rule)`,
      )
      const card = await page.evaluate(readKarakamshaMarks, VIEW)
      ctx.check(...karakamshaMarksCheck(card, day, `1 March 1986 at ${w}`))
      // T-EQ: the card's Ātmakāraka names the AK plain, its kārakāṃśa the ladder's signs
      const kd = await page.evaluate(readKarakamshaDay, [VIEW, SVG])
      const want = k.items.flatMap((it) => it.signs.map((x) => SIGN_AB[x]))
      ctx.check(kd.akHolders === null && kd.ak.includes(ak?.allDay ?? '?') && kd.card.join(' ') === want.join(' ') && kd.ladder.join(' ') === want.join(' '), `1 March 1986 at ${w}, T-EQ: the card's Ātmakāraka "${kd.ak}" plain (no holders in turn), its kārakāṃśa ${kd.card.join(' ')} and the ladder's ${kd.ladder.join(' ')} as the engine's ${want.join(' ')}`)
      await teq(ctx, `T-EQ on 1 March 1986 at ${w} (the day ladder and the Cara kāraka table)`)
      await ctx.shot(`karaka-unknown-1986-03-01-${w}`, page.locator(CARD))
      await page.locator(`${VIEW} section.jm-kk`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot(`karaka-unknown-1986-03-01-karakamsha-${w}`, page.locator(`${VIEW} section.jm-kk .jm-kv`))
    }
    // the kārakāṃśa's arrow under the Devanagari labels, its graha plain and its signs marked: the graha's name drops
    // the slot `.jm-kv` keeps for the Devanagari names of its buttons (detail-QA round 2, r2-15: that slot outranked the
    // rule that drops it before an arrow, and left 2.1 em to the name), at each width (the fix pass's verify: the pass
    // named 1440 and ran at 1280, where the loop above had left the window)
    const mode = await modeNow(ctx)
    try {
      await ctx.openTab('Overview')
      await ctx.setMode('hi')
      await toJaimini(ctx, null)
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(ctx, ID)
        // the card's day (JA4) once it has landed under these labels (the check below fails where it never does)
        await page
          .locator(`${VIEW} section.jm-kk .kh-arw`)
          .first()
          .waitFor({ timeout: 30_000 })
          .catch(() => undefined)
        const inline = await page.evaluate(arrowsInline, `${VIEW} section.jm-kk .kh-arw`)
        const off = arrowFaults(inline)
        const vw = await page.evaluate(() => innerWidth)
        ctx.check(Math.abs(vw - w) < 1.5 && inline.length > 0 && off.length === 0, `1 March 1986 under the Devanagari labels at ${w} (the page ${vw} px wide): the Kārakāṃśa card's ${inline.length} arrow(s) in the line with the name and the signs beside it, the gaps either side equal to 1 px (${arrowWords(inline, off)})`)
        await page.locator(`${VIEW} section.jm-kk`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await ctx.shot(`karaka-unknown-1986-03-01-karakamsha-${w}-devanagari`, page.locator(`${VIEW} section.jm-kk .jm-kv`))
      }
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(mode)
      await toJaimini(ctx, null)
    }
  })

  await ctx.step('Kāraka Ladder: a steady day under an unknown time, the AK and its navāṃśa held all day, nothing on the Kārakāṃśa card marked or tagged (3 January 1986; W8, W14, IN-karaka §13.6)', async () => {
    // review 2 of the S11 wave 3: once JA4 landed, the card's head read `varies with birth time` over rows that cannot vary
    await newChart(ctx, { name: AK_STEADY, date: '3 jan 1986', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toJaimini(ctx, null)
    const day = (await engineLayers(ctx, AK_STEADY))?.day ?? null
    const k = karakamshaItems(day)
    const ak = day ? dayRuns(day.ranks[0]) : null
    ctx.check(!!ak?.allDay && !k.grahas && !k.signs, `3 January 1986, the engine's day: the AK ${ak?.allDay ? `held by ${ak.allDay} all day` : `held by ${ak?.holders}`}, its D9 signs ${k.items.flatMap((it) => it.signs.map((x) => SIGN_AB[x])).join(' ')}`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      // the card: no mark, no tag (its D9 chart's own marks titled by that chart, W14); the ladder's AK and kārakāṃśa
      // rows plain
      const card = await page.evaluate(readKarakamshaMarks, VIEW)
      ctx.check(...karakamshaMarksCheck(card, day, `3 January 1986 at ${w}`))
      const lad = await page.evaluate(readLadderKarakamsha, SVG)
      ctx.check(!!lad && lad.akRow === `${ak?.allDay} kl-g` && lad.texts.every((t) => t.cls !== 'kl-vy' && !t.ruled), `3 January 1986 at ${w}: the ladder's AK row ${lad?.akRow ?? 'absent'}; its kārakāṃśa row ${lad?.texts.map((t) => `${t.text}${t.cls === 'kl-vy' ? '[varies]' : ''}${t.ruled ? '_' : ''}`).join(' ') ?? 'absent'} (nothing marked or ruled)`)
      // T-EQ: the card's Ātmakāraka names the AK plain, its kārakāṃśa the ladder's sign
      const kd = await page.evaluate(readKarakamshaDay, [VIEW, SVG])
      const want = k.items.flatMap((it) => it.signs.map((x) => SIGN_AB[x]))
      ctx.check(kd.akHolders === null && kd.ak.includes(ak?.allDay ?? '?') && kd.card.join(' ') === want.join(' ') && kd.ladder.join(' ') === want.join(' '), `3 January 1986 at ${w}, T-EQ: the card's Ātmakāraka "${kd.ak}" plain, its kārakāṃśa ${kd.card.join(' ')} and the ladder's ${kd.ladder.join(' ')} as the engine's ${want.join(' ')}`)
      await teq(ctx, `T-EQ on 3 January 1986 at ${w} (the day ladder and the Cara kāraka table)`)
      await page.locator(`${VIEW} section.jm-kk`).evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot(`karaka-unknown-1986-01-03-karakamsha-${w}`, page.locator(`${VIEW} section.jm-kk`))
    }
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: what the drawing has no room for is named in the note, never dropped silently (SCOPE C21, C64; IN-karaka §2, §13.4)', async () => {
    /** The construction and the insets as drawn, the note (its words, its full words, how far it runs over) and the spoken list's last line. */
    const read = () =>
      page.evaluate(([card, svg]) => {
        const el = document.querySelector(card)
        const nb = (x) => (x ?? '').replace(/\u00a0/g, ' ')
        const title = (x) => nb(x?.querySelector(':scope > title')?.textContent)
        const note = el?.querySelector('.inst-note')
        // the note as drawn, and its spoken form in the visually hidden live region beside it (IN-karaka §4)
        const fit = note?.querySelector('.kl-fit')
        const spoken = [...(el?.querySelectorAll('.inst-spoken li') ?? [])].map((x) => nb(x.textContent))
        return {
          labels: [...document.querySelectorAll(`${svg} text.kl-cn`)].map((t) => (t.firstChild?.nodeValue ?? '').trim()),
          labelTitles: Object.fromEntries([...document.querySelectorAll(`${svg} text.kl-cn`)].map((t) => [(t.firstChild?.nodeValue ?? '').trim(), title(t)])),
          circle: document.querySelector(`${svg} .kl-ra`) ? title(document.querySelector(`${svg} .kl-ra`)) : null,
          line: title(document.querySelector(`${svg} .kl-cons`)),
          insets: document.querySelectorAll(`${svg} rect.kl-mag`).length,
          // `30° − d`'s rendered extent, his tick's x and the circle's, and the insets' extents (IN-karaka §2)
          rr: (() => {
            const t = [...document.querySelectorAll(`${svg} text.kl-cn`)].find((x) => (x.firstChild?.nodeValue ?? '').trim() === '30° − d')
            const b = t?.getBBox()
            return b ? [b.x, b.x + b.width] : null
          })(),
          tick: Number(document.querySelector(`${svg} line.inst-tk[data-id="Ra"]`)?.getAttribute('x1') ?? NaN),
          cx: Number(document.querySelector(`${svg} circle.kl-ra`)?.getAttribute('cx') ?? NaN),
          mags: [...document.querySelectorAll(`${svg} rect.kl-mag`)].map((x) => [Number(x.getAttribute('x')), Number(x.getAttribute('x')) + Number(x.getAttribute('width'))]),
          note: nb(fit?.textContent),
          noteFull: nb(fit?.getAttribute('title') ?? fit?.textContent),
          heard: nb(note?.querySelector('[aria-live="polite"]')?.textContent),
          fitHidden: fit?.getAttribute('aria-hidden') === 'true',
          // each inset's gap figure and its title (§13.4)
          figures: [...document.querySelectorAll(`${svg} text.kl-mag-d`)].map((t) => ({ text: nb(t.firstChild?.nodeValue).trim(), title: title(t) })),
          over: note ? note.scrollWidth - note.clientWidth : null,
          last: spoken.at(-1) ?? '',
        }
      }, [CARD, SVG])
    /** The note shows the words, or a shorter rung of the kit's ladder down to `+N` (C64), never cut. */
    const rungOk = (r, words, n) => r.over !== null && r.over <= 0 && (r.note.includes(words) || r.note.includes(`${n} not drawn for want of room`) || r.note.includes(`${n} not drawn`) || r.note.endsWith(`+${n}`))
    const clean = async (what) => {
      const e = await registry(ctx, ID)
      ctx.check(!!e && !e.overlaps && !e.clipped && !e.crossings && !e.small && e.problems.length === 0, `${what}: the drawing's audit clean (overlaps ${e?.overlaps}, clipped ${e?.clipped}, crossings ${e?.crossings}, small ${e?.small}${e?.problems.length ? `; ${e.problems.slice(0, 2).join('; ')}` : ''})`)
    }
    const copied = async () => {
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      await copyEqualsSpoken(ctx, ID)
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    }
    /** A figure (`15°12′12″`) spoken (layout `advSpoken`): never ° ′ ″ in the spoken list (IN-karaka §5). */
    const spokenArc = (t) => {
      const [, dg, mn, sc] = /^(\d+)°(\d\d)′(\d\d)″$/.exec(t) ?? []
      const unit = (n, u) => `${Number(n)} ${u}${Number(n) === 1 ? '' : 's'}`
      return dg === undefined ? null : `${unit(dg, 'degree')} ${unit(mn, 'minute')} ${unit(sc, 'second')}`
    }
    // Rāhu's construction labels: on 11 June 1990 the span between his circle and his tick holds neither, so each
    // stands beyond its own mark and nothing is named (review 2 of the S11 wave 3: both were dropped and named, with the
    // row empty beyond the span)
    await newChart(ctx, { name: RAHU_TIGHT, date: '11 jun 1990', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    for (const w of [1280, 1440]) {
      await ctx.setWindow(w, 900)
      await toJaimini(ctx, null)
      const r = await read()
      ctx.check(
        r.labels.length === 2 && r.labels.includes('30° − d') && r.labels.some((t) => t.startsWith('d ')) && !r.noteFull.includes('Not drawn') && !r.last.startsWith('Not drawn'),
        `11 June 1990 at ${w}: Rāhu's labels drawn ${r.labels.map((t) => `"${t}"`).join(' and ') || 'none'}, nothing named (the note "${r.note}"; the spoken list's last line "${r.last.slice(0, 60)}")`,
      )
      await clean(`11 June 1990 at ${w}`)
      await ctx.shot(`karaka-rahu-outside-1990-06-11-${w}`, page.locator(CARD))
    }
    // on 30 June 1990 the Mo–Ra inset over his row takes the room of `30° − d` at 1440 and of d at 1280: the label not
    // drawn is named in the note, written, in the spoken list's last line, spoken, and `30° − d` drawn alone says d in
    // its title
    await newChart(ctx, { name: RAHU_INSET, date: '30 jun 1990', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toJaimini(ctx, null)
      const r = await read()
      const d = /^d is (\S+), Ra’s degree in its sign\. Each figure is /.exec(r.circle ?? '')?.[1] ?? null
      const dDrawn = r.labels.some((t) => t.startsWith('d '))
      const left = [...(dDrawn ? [] : [[`d ${d} of Ra`, `d ${spokenArc(d ?? '')} of Ra`]]), ...(r.labels.includes('30° − d') ? [] : [['30° − d of Ra', '30 degrees less d of Ra']])]
      const words = `Not drawn for want of room: ${left.map((x) => x[0]).join('; ')}`
      const said = `Not drawn for want of room: ${left.map((x) => x[1]).join('; ')}`
      const rTitle = r.labelTitles['30° − d'] ?? null
      ctx.check(
        d !== null && r.insets > 0 && left.length === 1 && (w === 1440 ? dDrawn : !dDrawn) && r.noteFull.includes(words) && rungOk(r, words, 1) && r.last === said && !/[°′″×−]/.test(r.last) && (dDrawn || rTitle?.startsWith(`d is ${d}, not drawn for want of room. `) === true),
        `30 June 1990 at ${w}: ${r.insets} inset(s); Rāhu's labels drawn ${r.labels.map((t) => `"${t}"`).join(' and ') || 'none'}${rTitle ? ` (\`30° − d\` titled "${rTitle.slice(0, 50)}…")` : ''}; the note "${r.note}" (${r.over} px over), its full words "${r.noteFull}"; the spoken list's last line "${r.last}"`,
      )
      // the note's live region says what was left out as the spoken list does, in words, the drawn note hidden from the
      // screen reader (IN-karaka §4; review 1 of the S11 wave 4: it announced `Not drawn for want of room: 30° − d of Ra`)
      ctx.check(r.fitHidden && r.heard.endsWith(`. ${said}`) && !/[°′″×−]/.test(r.heard), `30 June 1990 at ${w}: the note's live region "${r.heard}" ends with the left-out item spoken (the drawn note ${r.fitHidden ? '' : 'not '}hidden from the screen reader)`)
      // the inset's gap figure (§13.4; review 1 of the S11 wave 4: at 1280 the figure was left out, Ra's bracket beside
      // his tick, with 74 px of the row empty past it; the Margin cell reads `may swap`, so the gap was on no screen)
      ctx.check(
        r.figures.length === r.insets && r.figures.every((x) => x.text === '0°00′17″' && x.title.startsWith('Mo and Ra are 0°00′17″ apart at the birth.')),
        `30 June 1990 at ${w}: each of the ${r.insets} inset(s) writes the pair's gap ${r.figures.map((x) => `"${x.text}" (titled "${x.title}")`).join(', ') || 'nowhere'}`,
      )
      await clean(`30 June 1990 at ${w}`)
      await copied()
      await ctx.shot(`karaka-left-rahu-1990-06-30-${w}`, page.locator(CARD))
    }
    // a magnifier inset: Ra and Me flagged 0°00′15″ apart; at 1440 and 1280 the inset stands (review 2 of the S11 wave 3:
    // at 1280 it gave way to Rāhu's labels, which now make room for it) and nothing is named; the unit test holds the
    // least width, where the plot has no room for it and the note names it. The inset stands in his span beside his
    // tick, and `30° − d` beyond the tick, 3 px clear of it, not past the inset by the circle (review 2's fix run: it
    // stood 128 px from the tick and read as the circle's)
    await newChart(ctx, { name: MAG_TIGHT, date: '13 feb 1990', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toJaimini(ctx, null)
      const r = await read()
      const inSpan = r.mags.some(([a, b]) => a > r.tick && b < r.cx)
      // its rendered end 3 px from the tick's 2 px stroke, within 1 px of the measured advance
      const beyond = r.rr !== null && r.tick < r.cx && Math.abs(r.rr[1] - (r.tick - 1 - 3)) <= 1
      ctx.check(
        r.insets > 0 && r.labels.length === 2 && inSpan && beyond && !r.noteFull.includes('Not drawn') && !r.last.startsWith('Not drawn'),
        `13 February 1990 at ${w}: ${r.insets} magnifier inset(s) drawn (${r.mags.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)}`).join(', ')}; his tick at ${r.tick.toFixed(1)}, the circle at ${r.cx.toFixed(1)}), Rāhu's labels ${r.labels.map((t) => `"${t}"`).join(' and ') || 'none'}, "30° − d" at ${r.rr ? `${r.rr[0].toFixed(1)}–${r.rr[1].toFixed(1)}` : 'none'}; the note "${r.note}"; the spoken list's last line "${r.last.slice(0, 60)}"`,
      )
      await clean(`13 February 1990 at ${w}`)
      await ctx.shot(`karaka-magnifier-1990-02-13-${w}`, page.locator(CARD))
    }
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: T-AUDIT at rest and at each Show how step, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toJaimini(ctx, REF)
    const audit = { away: () => ctx.openTab('Overview'), back: () => toJaimini(ctx, null), keys: ['ArrowDown', 'ArrowUp', 'End', 'Home'], noProbe: 'the ladder has no probe: its rows are its targets (IN-karaka §5)' }
    // every step, the conclusion's too (review b2 of the S11 green-up: step 5 was never audited)
    for (const s of [0, 1, 2, 3, 4, 5]) {
      await goStep(ctx, s)
      await auditInstrument(ctx, ID, audit)
      await toJaimini(ctx, null)
      ctx.check((await cardState(ctx)).step === s, `T-AUDIT ran at ${stepName(s)}`)
      await groupAndNodes(ctx, stepName(s))
    }
    // T-A11Y Increase Contrast (review round C): the kit's whole audit under the OS's prefers-contrast: more, at rest and
    // at the fold; then the High contrast themes, each scene's audit read at rest and at the fold
    await page.emulateMedia({ contrast: 'more' })
    try {
      for (const s of [0, 2]) {
        await goStep(ctx, s)
        await auditInstrument(ctx, ID, audit)
        await toJaimini(ctx, null)
        await settled(ctx, ID)
        if (s === 0) await staircaseHolds(ctx, 'prefers-contrast: more at rest')
        await ctx.shot(`karaka-contrast-more-${s}-1440`, page.locator(CARD))
        // the media query in force, and the scene's own audit clean under it (review 2: this read nothing)
        const more = await page.evaluate(() => matchMedia('(prefers-contrast: more)').matches)
        const e = await registry(ctx, ID)
        ctx.check(
          more && (await cardState(ctx)).step === s && !!e && !e.overlaps && !e.clipped && !e.crossings && !e.small && e.problems.length === 0,
          `T-AUDIT under prefers-contrast: more (in force: ${more}) at ${stepName(s)}: overlaps ${e?.overlaps}, clipped ${e?.clipped}, crossings ${e?.crossings}, small ${e?.small}${e?.problems.length ? `, ${e.problems.slice(0, 2).join('; ')}` : ''}`,
        )
      }
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
    }
    const hc = []
    for (const [theme, w] of [
      ['hc-light', 1440],
      ['hc-dark', 1280],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(theme)
      for (const s of [0, 2]) {
        await goStep(ctx, s)
        const e = await registry(ctx, ID)
        if (s === 0) await staircaseHolds(ctx, `${theme} at ${w}, at rest`)
        if (e.overlaps || e.clipped || e.crossings || e.small || e.problems.length) hc.push(`${theme} at ${w}, step ${s}: overlaps ${e.overlaps}, clipped ${e.clipped}, crossings ${e.crossings}, small ${e.small}${e.problems.length ? `, ${e.problems.slice(0, 2).join('; ')}` : ''}`)
        await ctx.shot(`karaka-contrast-${theme}-${w}-${s}`, page.locator(CARD))
      }
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    ctx.check(hc.length === 0, `the High contrast themes: the scene's audit clean at rest and at the fold${hc.length ? ` (${hc.join('; ')})` : ''}`)
    await goStep(ctx, 0)
    await axRecord(ctx, 'at rest on the reference chart')
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await copyEqualsSpoken(ctx, ID)
    await goStep(ctx, 2)
    await copyEqualsSpoken(ctx, ID)
    await goStep(ctx, 0)
    await idle(ctx, ID)
    const morph = async (p) => {
      await p.locator(`${SVG} [tabindex="0"]`).first().focus()
      await p.keyboard.press('d')
      await p.waitForTimeout(700)
      await p.keyboard.press('Shift+D')
      await p.waitForTimeout(700)
    }
    // T-PERF's key steps are the row keys (IN-karaka §11.1; review S11-lane r1: no scrub key was given and the budget
    // was waived): 120 presses of ↓ with the drawing focused, the rows wrapping
    await perf(ctx, ID, { cold: () => coldSettled(ctx), focus: (p) => p.locator(`${SVG} [tabindex="0"]`).first().focus(), scrubKey: 'ArrowDown', morph, nodes: NODES_MAX })
    // R-R's cold view switch (INSTRUMENTS-PORT §6.3 Performance; SCOPE C59): on the reference chart JA1 and JA2 are its
    // named exceptions, on the unknown-time chart JA4 (review 3 of the JA layers: JA4's 200 ms was declared and never
    // used). Each run is a first mount with the tab's request cache empty and the prefetcher paused: the chart's tab
    // opened afresh on the Overview (the kit's remount helper; the Jaimini view an <Activity> kept goes with the old tab,
    // review b2r2 of the S11 green-up: a switch away and back timed a re-show), then the view's key. The kit's viewSwitch
    // fails a warm run, a series pending that is not a named exception, one that lands late or moves anything, and a named
    // exception pending in no run, which it holds until the paint (C59: no waiver). Host B is loaded with four trial
    // charts of the reference chart, which the kit sends and holds in flight at each press (IK.md §16; a trial chart needs
    // a known birth time, so the unknown-time chart gives none)
    for (const [name, exceptions] of [
      [REF, { [CHANGES]: LANDS_MS[CHANGES], [RANGES]: LANDS_MS[RANGES] }],
      [UNKNOWN, { [DAY]: LANDS_MS[DAY] }],
    ])
      await viewSwitch(ctx, ID, {
        cold: () => freshTab(ctx, name),
        busyHostB: () => hostBLoad(ctx, REF),
        press: () => page.keyboard.press('7'),
        exceptions,
      })
    await toJaimini(ctx, REF)
  })

  await ctx.step('Kāraka Ladder: state coverage (at rest and Show how step 2 under the second chart, Devanagari labels, an unknown time, a polar place, reduced motion; each held to T-EQ)', async () => {
    await toJaimini(ctx, REF)
    const was = await modeNow(ctx)
    let state = 'ref'
    await stateCoverage(ctx, ID, {
      modes: {
        'at rest': async () => {
          await toJaimini(ctx, null)
          await goStep(ctx, 0)
          // Copy as text is the spoken list in every state, not the reference chart's alone (review 2)
          await page.locator(`${SVG} [tabindex="0"]`).first().focus()
          await copyEqualsSpoken(ctx, ID)
          await groupAndNodes(ctx, `${state} at rest`)
        },
        'Show how, step 2 of 5 (the fold)': async () => {
          await toJaimini(ctx, null)
          await goStep(ctx, 2)
          const st = await cardState(ctx)
          if (state === 'unknown') ctx.check(st.step === 0 && st.disabled, 'Show how under an unknown time: disabled, the ladder at rest (IN-karaka §7)')
          else ctx.check(st.step === 2, `Show how step 2 entered (${st.step})`)
          await groupAndNodes(ctx, `${state} at Show how step 2`)
        },
      },
      states: {
        'second chart': async () => {
          state = 'second'
          await toJaimini(ctx, await secondChartTab(ctx))
          return async () => {
            state = 'ref'
            await toJaimini(ctx, REF)
          }
        },
        'labels=hi': async () => {
          state = 'labels=hi'
          await ctx.openTab('Overview')
          await ctx.setMode('hi')
          return async () => {
            state = 'ref'
            await ctx.openTab('Overview')
            await ctx.setMode(was)
          }
        },
        'unknown time': async () => {
          state = 'unknown'
          await toJaimini(ctx, UNKNOWN)
          // the noon scan reads what its scopes find, and a scope that finds nothing scans nothing: each finds one drawn
          // element, and each chart panel its chart's labels (review of the S11 wave 3: the D1 chart was brought into the
          // scan)
          const found = await page.evaluate(
            ([scopes, panels]) => ({
              scopes: scopes.map((s) => [s, [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length > 0).length]),
              labels: panels.map((s) => [s, document.querySelectorAll(`${s} svg g.lbl[data-point]`).length]),
            }),
            [NOON_SCOPES, CHART_PANELS],
          )
          const named = (rows) => rows.map(([s, n]) => `${s.replace(VIEW, 'view')}: ${n}`).join('; ')
          ctx.check(
            found.scopes.every(([, n]) => n === 1) && found.labels.every(([, n]) => n > 0),
            `the unknown time's noon scopes each find one drawn element (${named(found.scopes)}), and each chart panel its chart's labels (${named(found.labels)})`,
          )
          return async () => {
            state = 'ref'
            // the graha the noon scan's focus selected is let go, so each mode's scan gives the inspector its focus anew
            if (await page.locator(`${SVG} ${HELD_PRESSED}`).count()) await selectHeld(ctx)
            await toJaimini(ctx, REF)
          }
        },
        'polar place': async () => {
          state = 'polar'
          await toJaimini(ctx, POLAR)
          return async () => {
            state = 'ref'
            await toJaimini(ctx, REF)
          }
        },
        'reduced motion': async () => {
          state = 'reduced'
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => {
            state = 'ref'
            await page.emulateMedia({ reducedMotion: 'no-preference' })
          }
        },
      },
      audit: { away: () => ctx.openTab('Overview'), back: () => toJaimini(ctx, null), keys: ['ArrowDown', 'ArrowUp', 'End', 'Home'], noProbe: 'the ladder has no probe: its rows are its targets (IN-karaka §5)' },
      perf: { cold: () => coldSettled(ctx), nodes: NODES_MAX },
      noonScopes: NOON_SCOPES,
      // T-EQ's companion, the Cara kāraka table (§6): at rest the ladder's ranks with the table's, at the fold each
      // graha's degree in its sign with the table's advancement (under an unknown time Show how stays at rest)
      companion: COMPANION,
      eq: async (mode, st) => ((await cardState(ctx)).step === 2 ? foldEq(ctx, `T-EQ, ${mode} · ${st}`) : teq(ctx, `T-EQ, ${mode} · ${st}`)),
      // the inspector at a focus for the noon scan (§11; review 2 of the S11 wave 4: the scan read its empty panel): the
      // drawing's first row held all day, its graha selected by Enter, unless the row is pressed already (Enter would
      // let it go). The scan runs under the unknown time alone, where Show how stays at rest in both modes, so the rows
      // are the ranks and no Escape is pressed (at a Show how step it would leave the step)
      focus: async () => {
        if (!(await page.locator(`${SVG} ${HELD_PRESSED}`).count())) await selectHeld(ctx)
        const pressed = await page.locator(`${SVG} ${HELD_PRESSED}`).count()
        ctx.check(pressed === 1, `the noon scan's inspector focus: one row held all day pressed in the drawing (${pressed})`)
      },
    })
    await toJaimini(ctx, REF)
    await goStep(ctx, 0)
    await devStrings(ctx, ID)
    // a chart tab activates in a transition (AppShell's activate): the step ends once the tab it began on is selected,
    // so the next step reads its own start from the tab strip, not the tab this one left last
    const back = { name: startedOn ?? '', exact: true }
    await tabs.getByRole('tab', back).click()
    await tabs.getByRole('tab', { ...back, selected: true }).waitFor()
  })
}
