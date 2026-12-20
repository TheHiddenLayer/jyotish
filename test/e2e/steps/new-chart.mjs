/**
 * New chart (U7, I2; DESIGN §5 Intake sheet, references 05-intake-{light,dark} at 1440 × 900 and 1280 × 900):
 * - the reference state (Ananya Rao, `23 aug 1987`, `4:52 am` ±15 min, Hospital record, Chennai, tag `client`, the place
 *   field re-searched for `chen` with its list open) with every engine-backed part checked against the engine itself:
 *   the date echo, the D35 time echo `04:52:00 IST`, the before-sunrise vāra note (Śanivāra on a civil Sunday), the
 *   Resolved panel (true zone source `tzdata <ver> (ICU)`), the live preview and the Sensitivity sentence; shot light
 *   and dark at both sizes. The draft survives closing the sheet (the dark shots reopen it).
 * - the Sensitivity strip at ±60 min (nine D9 changes) passes the lanes audit (DESIGN §4.7: no text box overlaps
 *   another, no stroke crosses text) at 1440 and 1280; a time edit moves nothing under the pointer while it recomputes;
 *   typing through a moment the date or time cannot be read (Backspace, then the next key) keeps the side's last
 *   reading, dimmed, frame by frame, with no field marked wrong; only a pause (1 s) or leaving the field shows what the
 *   side waits for; an unknown time has no UTC instant, and its preview gives the Moon's and Sun's ranges over the day
 *   and the Moon's nakṣatras, each checked against the engine's `unknownTime`; at 1100 CSS px, 150 % and 200 % the
 *   sheet's title, label column and buttons are in the window.
 * - a place typed and not picked is the place's one error (Create focuses the place field and reopens its list); a pick
 *   by click or by Enter ends the search (no "searching…" after it); "Chen" and an immediate Enter picks Chennai (the
 *   current query's first result, never an earlier one); a pointer resting where a list opens does not choose its row;
 *   `6:45 am` echoes 06:45:00; `15 Mar 1980` echoes Saturday. Text typed over a picked place blocks Create until a
 *   place is picked or the picked one kept (Esc).
 * - the golden path: 1980-03-15 06:45:00 Chennai is created (and saved) and opens; the compute step also recomputes the
 *   same chart through the bridge and leaves it in `ctx.engine` for every later chart check.
 * - beyond the polar rule (E12-X-W01, Tromsø 2024-06-01 12:00 ±15 min) the Sensitivity section says the lagna is not
 *   tested and cautions the reader, as the engine's record has it (`lagnaComputed` false, SENSITIVITY_LAGNA_POLAR).
 * - in a fresh profile: with the sheet open the chart tablist keeps one tab stop; Esc in a field closes the sheet and
 *   keeps its draft; closing a tab while it is closed keeps the draft, Clear ends it; with no chart tab open (the
 *   sample closed) the sheet still closes on Esc and keeps its draft. The plain place field (Today's home place) says
 *   truthfully when the gazetteer has no match, and takes pasted coordinates ('Use …', the nearest place's zone).
 */
import { _electron as electron } from 'playwright'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { POINTS, SIGN_EN } from '../lib/charts.mjs'

export const INPUT = { name: 'E2E Chennai 1980', date: '1980-03-15', time: '06:45:00' }

const SHEET = '.view-birthform .bf-sheet'
const SIGN_AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
// shared/constants/labels.ts, IAST (the sheet's default nakṣatra names).
const NAKSHATRA = [
  'Aśvinī', 'Bharaṇī', 'Kṛttikā', 'Rohiṇī', 'Mṛgaśirā', 'Ārdrā', 'Punarvasu', 'Puṣya', 'Āśleṣā', 'Maghā', 'Pūrvaphalgunī', 'Uttaraphalgunī', 'Hasta', 'Citrā',
  'Svātī', 'Viśākhā', 'Anurādhā', 'Jyeṣṭhā', 'Mūla', 'Pūrvāṣāḍhā', 'Uttarāṣāḍhā', 'Śravaṇa', 'Dhaniṣṭhā', 'Śatabhiṣaj', 'Pūrvabhādrapadā', 'Uttarabhādrapadā', 'Revatī',
]
// shared/constants/labels.ts TITHI_NAMES (1–14 within a pakṣa), IAST; tithi 15 Pūrṇimā, tithi 30 Amāvāsyā.
const TITHI = ['Pratipadā', 'Dvitīyā', 'Tṛtīyā', 'Caturthī', 'Pañcamī', 'Ṣaṣṭhī', 'Saptamī', 'Aṣṭamī', 'Navamī', 'Daśamī', 'Ekādaśī', 'Dvādaśī', 'Trayodaśī', 'Caturdaśī']
/** The side's three sections, by their headings' ids, in order. */
const SECTIONS = 'bf-res-h,bf-prev-h,bf-sens-h'

// The sheet's figures, restated from their rules so the checks hold its text to the engine's values (D24: the sheet
// only formats them). Angles truncate (shared/format.ts `splitAbsolute`, step by step); degrees are unpadded.
const p2 = (n) => String(n).padStart(2, '0')
/** `19°24′11″` (model/format.ts `degMinSec`). */
function dms(x) {
  const d = Math.trunc(x)
  const m = Math.trunc((x - d) * 60)
  return `${d}°${p2(m)}′${p2(Math.trunc((x - d - m / 60) * 3600))}″`
}
/** `24°37′` (model/format.ts `degMin`). */
function dm(x) {
  const d = Math.trunc(x)
  return `${d}°${p2(Math.trunc((x - d) * 60))}′`
}
/** Tithi 1–30 in IAST (model/names.ts `tithiLabel`): `Kṛṣṇa Caturdaśī`, `Pūrṇimā`. */
const tithiText = (t1) => (t1 === 15 ? 'Pūrṇimā' : t1 === 30 ? 'Amāvāsyā' : `${t1 <= 15 ? 'Śukla' : 'Kṛṣṇa'} ${TITHI[(t1 - 1) % 15]}`)
/** A daśā balance in years, compact (shared/format.ts `formatDashaDuration` over `ymdFromYears`, ε 1e-6 day): `14y 2m 3d`. */
function balanceText(L, Y) {
  const Lp = L + 1e-6 / Y
  const y = Math.floor(Lp)
  const r = (Lp - y) * 12
  const m = Math.floor(r)
  const d = Math.floor((r - m) * (Y / 12))
  return y > 0 ? `${y}y ${m}m ${d}d` : m > 0 ? `${m}m ${d}d` : `${d}d`
}
/** A UTC offset in minutes to the whole second (model/intakeChecks.ts `offsetLabel`): `+05:21:07`, `UTC+05:30`. */
function offsetText(minutes, utc = false) {
  const t = Math.round(Math.abs(minutes) * 60)
  const s = t % 60
  return `${utc ? 'UTC' : ''}${minutes < 0 && t > 0 ? '−' : '+'}${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}${s ? `:${p2(s)}` : ''}`
}
/** Local mean time against the zone's clock (model/intakeChecks.ts `offsetGapText`, the span of astro-core §1.4.8). */
function gapText(lmt, zone, clock) {
  const t = Math.round(Math.abs(zone - lmt) * 60)
  if (t === 0) return `same as ${clock}`
  const span = [Math.floor(t / 3600) ? `${Math.floor(t / 3600)} h` : '', Math.floor(t / 60) % 60 ? `${Math.floor(t / 60) % 60} min` : '', t % 60 ? `${t % 60} s` : ''].filter(Boolean).join(' ')
  return `${span} ${lmt < zone ? 'behind' : 'ahead of'} ${clock}`
}

/** A longitude as the preview writes one end of a range: the sign's abbreviation, then degrees and minutes truncated. */
function signDegMin(lon) {
  const r = lon % 360
  const x = r < 0 ? r + 360 : r
  const sign = Math.min(11, Math.floor(x / 30))
  const d = x - sign * 30
  const deg = Math.trunc(d)
  return `${SIGN_AB[sign]} ${deg}°${String(Math.trunc((d - deg) * 60)).padStart(2, '0')}′`
}

async function setWindow(ctx, w, h, zoom = 1) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch, z]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
      win.webContents.setZoomFactor(z)
    },
    [w, h, zoom],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w / zoom, hh: h / zoom }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(300)
  return page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
}

/**
 * In the page: the Sensitivity strip's lanes audit (DESIGN §4.7 rules 1 and 4): every text box (getBBox: the advance
 * across, the font's ascent and descent down) against every other, and every stroke (the birth line, the change ticks,
 * ±half their width) against every text box, in window coordinates across the strip's drawings. The box, not the
 * glyphs' ink: DESIGN keeps the knock-out for the now pin, so a stroke may not enter a label's box at all (an earlier
 * audit tested the ink only, and passed ticks drawn through the window row's labels with the box knocked out). The row
 * names (`D9 lagna`, `D9 changes`, `window`; their text's own box) are text boxes too, since a stretch too narrow for
 * its lane is named just outside it, in the row-name column. Also: the window row's three readings (`ends`: its start,
 * the birth, its end; a window row under a tick once dropped an end) and every lane stretch without a label (`bare`).
 */
function lanesAudit() {
  const root = document.querySelector('.view-birthform .sens')
  if (!root) return { texts: 0, lines: 0, overlaps: ['no strip'], crossings: [], kept: [], ends: [], bare: [] }
  const r1 = (x) => Math.round(x * 10) / 10
  const texts = []
  const lines = []
  for (const span of root.querySelectorAll('.sens-row > span, .sens-axis > span')) {
    const range = document.createRange()
    range.selectNodeContents(span)
    const b = range.getBoundingClientRect()
    if (b.width > 0) texts.push({ text: span.textContent, x0: b.left, x1: b.right, y0: b.top, y1: b.bottom })
  }
  for (const svg of root.querySelectorAll('svg')) {
    const o = svg.getBoundingClientRect()
    for (const t of svg.querySelectorAll('text')) {
      const b = t.getBBox()
      texts.push({ text: t.textContent, x0: o.left + b.x, x1: o.left + b.x + b.width, y0: o.top + b.y, y1: o.top + b.y + b.height })
    }
    for (const l of svg.querySelectorAll('line')) {
      const x = o.left + Number(l.getAttribute('x1'))
      const hw = parseFloat(getComputedStyle(l).strokeWidth) / 2
      const ya = Number(l.getAttribute('y1'))
      const yb = Number(l.getAttribute('y2'))
      lines.push({ cls: l.getAttribute('class'), x0: x - hw, x1: x + hw, y0: o.top + Math.min(ya, yb), y1: o.top + Math.max(ya, yb) })
    }
  }
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
  const overlaps = []
  texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => hit(a, b) && overlaps.push(`${a.text}~${b.text}`)))
  const crossings = []
  for (const l of lines) for (const t of texts) if (hit(l, t)) crossings.push(`${l.cls}@${r1(l.x0)}×${t.text}`)
  // Each change is drawn in its own lagna's row (`data-row`), one at the other row's instant too (a D1 change is always
  // a D9 change: the D9 row once left it to the D1 row, QA W2A item 5), and no row draws two ticks at one x. A labelled
  // tick ends 2 px above its own label's box (1.5–2.5: the strip rounds its ends to 0.1 px) and a stub inside the band
  // between the lanes and the first change line (above the axis drawing's top, y ≤ 0), so no tick ends on another
  // label or leaves a stem. (The stub bound was y ≤ 4 while the window row sat right under the lanes and the ticks
  // started on its line; the change rows now come first, under an 8 px band, and a stub ending below y 0 would reach
  // into them.) A tick starts in the band, or 2 px under the label of the change at its instant in the row above (its
  // twin; `heads`); a change label without a tick stands right under its twin's label, in the same box (`stacked`).
  const axis = root.querySelector('.sens-axis svg')
  const ticks = axis ? [...axis.querySelectorAll('g.tick')] : []
  const labelGs = axis ? [...axis.querySelectorAll('g')].filter((g) => g.querySelector('text.tt.c')) : []
  const rowOf = (g) => g.getAttribute('data-row') ?? '?'
  const xOf = (g) => Number(g.querySelector('line')?.getAttribute('x1'))
  const dupes = ticks.filter((g, i) => ticks.findIndex((h) => rowOf(h) === rowOf(g) && Math.abs(xOf(h) - xOf(g)) < 1) !== i).map((g) => `${rowOf(g)}@${r1(xOf(g))}`)
  const tails = []
  const heads = []
  const o = axis?.getBoundingClientRect()
  const boxOf = (g) => {
    const b = g.querySelector('text').getBBox()
    return { x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }
  }
  for (const g of ticks) {
    const title = g.querySelector('title')?.textContent ?? ''
    const ls = [...g.querySelectorAll('line')]
    const top = Math.min(...ls.map((l) => Math.min(Number(l.getAttribute('y1')), Number(l.getAttribute('y2')))))
    const end = Math.max(...ls.map((l) => Math.max(Number(l.getAttribute('y1')), Number(l.getAttribute('y2')))))
    if (g.classList.contains('stub')) {
      if (end > 0 || !/\(not labelled: no room\)$/.test(title)) tails.push(`stub ${title} ends ${end}`)
      continue
    }
    const own = labelGs.find((t) => t.querySelector('title')?.textContent === title)
    const mine = own && texts.find((t) => t.text === own.querySelector('text').textContent && Math.abs(t.y0 - (o.top + own.querySelector('text').getBBox().y)) < 0.5)
    const gap = mine ? mine.y0 - (o.top + end) : null
    if (gap === null || gap < 1.5 || gap > 2.5) tails.push(`${title}: ends ${gap === null ? 'without its label' : `${r1(gap)} px above its box`}`)
    if (top > 0) {
      const x = xOf(g)
      const twin = labelGs
        .filter((t) => rowOf(t) !== rowOf(g) && boxOf(t).y1 <= top && boxOf(t).x0 - 3 < x && boxOf(t).x1 + 3 > x && /^D1 /.test(t.querySelector('title')?.textContent ?? ''))
        .sort((a, b) => boxOf(b).y1 - boxOf(a).y1)[0]
      const below = twin ? top - boxOf(twin).y1 : null
      if (rowOf(g) !== 'D9' || !/, with the D1 Lagna$/.test(title) || below === null || below < 1.5 || below > 2.5) heads.push(`${title}: starts ${below === null ? `at ${top} under no twin label` : `${r1(below)} px under its twin's box`}`)
    }
  }
  const tickTitles = new Set(ticks.map((g) => g.querySelector('title')?.textContent))
  const stacked = []
  for (const g of labelGs) {
    const title = g.querySelector('title')?.textContent ?? ''
    if (tickTitles.has(title)) continue
    const b = boxOf(g)
    const twin = labelGs.find((t) => t !== g && /^D1 /.test(t.querySelector('title')?.textContent ?? '') && Math.abs(boxOf(t).x0 - b.x0) < 0.2 && Math.abs(boxOf(t).x1 - b.x1) < 0.2 && Math.abs(b.y0 - boxOf(t).y0 - 18) < 0.2)
    stacked.push(twin && rowOf(g) === 'D9' && /, with the D1 Lagna$/.test(title) ? g.querySelector('text').textContent : `unticked ${title}`)
  }
  const rows = {}
  for (const k of ['D1', 'D9']) {
    rows[k] = {
      labels: labelGs.filter((g) => rowOf(g) === k).map((g) => g.querySelector('text').textContent),
      stubs: ticks.filter((g) => rowOf(g) === k && g.classList.contains('stub')).map((g) => / at ([^ ,]+)/.exec(g.querySelector('title')?.textContent ?? '')?.[1] ?? '?'),
    }
  }
  return {
    texts: texts.length,
    lines: lines.length,
    overlaps,
    crossings,
    kept: [...root.querySelectorAll('.sens-axis text.tt.c')].map((t) => t.textContent),
    ticks: ticks.length,
    stubs: ticks.filter((g) => g.classList.contains('stub')).length,
    more: [...root.querySelectorAll('.sens-axis span.more')].reduce((n, e) => n + Number(/\+(\d+) more/.exec(e.textContent)?.[1] ?? 0), 0),
    dupes,
    tails,
    heads,
    stacked,
    rows,
    ends: ['from', 'at', 'to'].map((k) => root.querySelector(`.sens-axis text[data-w="${k}"]`)?.textContent ?? null),
    bare: [...root.querySelectorAll('.sens-row svg g')].filter((g) => !(g.querySelector('text')?.textContent ?? '').trim()).map((g) => g.querySelector('title')?.textContent ?? '?'),
  }
}

/**
 * In the page: the Live preview's values that take more than one line or overflow their column (the key, its lines);
 * with a known time each value is one line (the Daśā balance with its `left`, item 8).
 */
function kvWraps() {
  return [...document.querySelectorAll('.view-birthform .kv2 dd')]
    .map((dd) => ({ dt: dd.previousElementSibling?.textContent ?? '', lines: Math.round(dd.getBoundingClientRect().height / parseFloat(getComputedStyle(dd).lineHeight)), over: dd.scrollWidth > dd.clientWidth, w: Math.round(dd.clientWidth) }))
    .filter((d) => d.lines !== 1 || d.over)
}

/**
 * In the page: under a grown preview, how its values are set (the number of `.kv2` columns in `.kv-cols`) and where the
 * Sensitivity strip's window row (its `from`, `at` and `to` labels) lies against the side column's bottom fade (its last
 * 12 px), the column at rest (QA W2A: the row sat under the fade at 1440 × 900).
 */
function grownFold() {
  const side = document.querySelector('.view-birthform .bf-side')
  const r = side?.getBoundingClientRect()
  const win = [...document.querySelectorAll('.view-birthform .bf-side .sens-axis text[data-w]')].map((t) => t.getBoundingClientRect().bottom)
  return {
    cols: document.querySelectorAll('.view-birthform .prev .kv-cols > .kv2').length,
    lists: document.querySelectorAll('.view-birthform .prev .kv2').length,
    scrollTop: side ? Math.round(side.scrollTop) : null,
    fadeTop: r ? Math.round((r.bottom - 12) * 10) / 10 : null,
    winBottom: win.length ? Math.round(Math.max(...win) * 10) / 10 : null,
    overflow: side ? side.scrollHeight - side.clientHeight : null,
  }
}

/**
 * In the page: the Live preview's chart as ChartView registered it (its drawn edge `s`, its fit there, whether the
 * drawing is whole), the picture's box, and whether its values stand beside it or under it (QA W2A item 3).
 */
function previewFit() {
  const e = Object.values(window.__chartVerify?.charts ?? {}).filter((c) => c.chartId === 'intake-preview')
  const pic = document.querySelector('.view-birthform .prev .pic')?.getBoundingClientRect()
  const kv = document.querySelector('.view-birthform .prev .kv2')?.getBoundingClientRect()
  const svg = document.querySelector('.view-birthform .prev .pic svg')?.getBoundingClientRect()
  return {
    n: e.length,
    s: e[0]?.s ?? null,
    fit: e[0]?.fit ?? null,
    whole: e[0]?.whole ?? null,
    problems: e[0]?.problems ?? [],
    style: e[0]?.style ?? null,
    dpr: e[0]?.dpr ?? null,
    picW: pic ? Math.round(pic.width * 100) / 100 : null,
    svgW: svg ? Math.round(svg.width * 100) / 100 : null,
    place: pic && kv ? (kv.left >= pic.right ? 'beside' : kv.top >= pic.bottom ? 'under' : 'overlapping') : null,
  }
}

/** In the page: the sheet's parts that must stay inside the window, and any that do not. */
function sheetFit() {
  const box = (el) => {
    if (!el) return null
    const b = el.getBoundingClientRect()
    return { l: Math.round(b.left * 10) / 10, r: Math.round(b.right * 10) / 10, t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10 }
  }
  const sheet = document.querySelector('.view-birthform .bf-sheet')
  const foot = [...(sheet?.querySelectorAll('.bf-foot .bf-btn') ?? [])]
  const parts = {
    sheet: box(sheet),
    title: box(sheet?.querySelector('.bf-head h2')),
    close: box(sheet?.querySelector('.bf-head .kbds')),
    label: box(sheet?.querySelector('.bf-row .bf-lab label')),
    name: box(sheet?.querySelector('#bf-name')),
    cancel: box(foot.find((b) => /^Cancel/.test(b.textContent.trim()))),
    create: box(sheet?.querySelector('.bf-foot .bf-btn.primary')),
  }
  const out = Object.entries(parts)
    .filter(([, b]) => !b || b.l < -0.5 || b.t < -0.5 || b.r > innerWidth + 0.5 || b.b > innerHeight + 0.5)
    .map(([k]) => k)
  const side = box(sheet?.querySelector('.bf-side'))
  if (!side || side.l < -0.5 || side.r > innerWidth + 0.5) out.push('side')
  return { w: innerWidth, h: innerHeight, parts, side, out, docX: document.documentElement.scrollWidth - innerWidth }
}

/**
 * In the page: the Birth-time uncertainty control (ruling W11). Its labels (a no-break space shown as `⍽`), and every
 * option one line of 28 px with its whole label (none cut, none wrapped), all on one row, inside the form row.
 */
function uncertaintyRow() {
  const g = document.querySelector('.view-birthform [role="radiogroup"][aria-label="Birth-time uncertainty"]')
  if (!g) return null
  const row = g.closest('.bf-row, .row2') ?? g.parentElement
  const opts = [...g.querySelectorAll('label')]
  const rr = row.getBoundingClientRect()
  return {
    labels: opts.map((l) => l.textContent.replace(/\u00a0/g, '⍽')),
    heights: [...new Set(opts.map((l) => Math.round(l.getBoundingClientRect().height * 100) / 100))],
    tops: [...new Set(opts.map((l) => Math.round(l.getBoundingClientRect().top)))],
    bad: opts
      .filter((l) => {
        const t = l.querySelector('span')
        const r = document.createRange()
        r.selectNodeContents(t)
        return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size !== 1 || l.scrollWidth > l.clientWidth + 0.5
      })
      .map((l) => l.textContent),
    inside: opts.every((l) => {
      const b = l.getBoundingClientRect()
      return b.left >= rr.left - 0.5 && b.right <= rr.right + 0.5
    }),
  }
}

/** In the page: the side panel has caught up with the fields (resolved, previewed, sensitivity said, nothing stale). */
function sideSettled(sentence) {
  const s = document.querySelector('.view-birthform .bf-side')
  if (!s || s.querySelector('.side-sec.stale')) return false
  // white space collapsed: the uncertainty binds its figure to its unit with a no-break space (`±15 min`, §1.4.8)
  const say = (s.querySelector('.sens-say')?.textContent ?? '').replace(/\s+/g, ' ')
  return !!s.querySelector('.resolved') && !!s.querySelector('.prev .pic svg') && (sentence ? say.startsWith(sentence) : say.length > 0)
}

/**
 * In the page: the side panel, the Place row and the fields' marks, every 8 ms for `ms` ms (a blanked side would show
 * for at least one frame). Each sample: the side's section ids, whether the chart, the Sensitivity sentence and the
 * before-sunrise note show, the Place row's top, how many marks of a wrong date or time show (ring or echo; the place
 * field, typed over in the reference state, keeps its own), how many parts are dimmed as held,
 * whether the side says what it waits for, and the date and time with their echoes.
 *
 * `arg` is the sampling time in ms from now, or `{ ms, from }`: sample from now until `ms` after the page's stamp
 * `window[from]` (a performance.now() an event listener of the step records), each sample's `t` then counted from that
 * stamp (negative before it). So a window that starts at a page event is not shifted by when a Playwright call that
 * raised it resolves in Node. Without the stamp within 10 s it stops, each `t` counted from its own start.
 */
function sampleSide(arg) {
  const { ms, from } = typeof arg === 'number' ? { ms: arg, from: null } : arg
  return new Promise((resolve) => {
    const out = []
    const start = performance.now()
    const zero = () => (from === null ? start : window[from])
    const tick = () => {
      const side = document.querySelector('.view-birthform .bf-side')
      const echo = (id) => document.getElementById(id)
      out.push({
        at: performance.now(),
        date: document.querySelector('#bf-date')?.value,
        time: document.querySelector('#bf-time')?.value,
        dateEcho: (echo('bf-date-echo')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        timeEcho: (echo('bf-time-echo')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        echoStale: document.querySelectorAll('.view-birthform .bf-echo.stale').length,
        secs: [...(side?.querySelectorAll('.side-sec > h4') ?? [])].map((h) => h.id).join(),
        chart: !!side?.querySelector('.prev .pic svg'),
        say: !!side?.querySelector('.sens-say'),
        note: !!document.querySelector('.view-birthform .bf-row .bf-callout'),
        top: document.querySelector('#bf-place-input')?.closest('.bf-row')?.getBoundingClientRect().top,
        wrong: document.querySelectorAll('#bf-date[aria-invalid="true"], #bf-time[aria-invalid="true"], #bf-date-echo.error, #bf-time-echo.error').length,
        stale: document.querySelectorAll('.view-birthform .side-sec.stale').length,
        waiting: /once the .* (is|are) read/.test(side?.textContent ?? ''),
      })
      const now = performance.now()
      if (zero() === undefined ? now - start < 10_000 : now - zero() < ms) setTimeout(tick, 8)
      else {
        const z = zero() ?? start
        resolve(out.map(({ at, ...x }) => ({ t: Math.round(at - z), ...x })))
      }
    }
    tick()
  })
}

/** In the page: an element's text with each select read as its chosen option, and each element's text set apart by a space. */
function shownText(sel) {
  const el = document.querySelector(sel)
  if (!el) return ''
  const walk = (n) => {
    if (n.nodeType === 3) return n.textContent
    if (n.nodeType !== 1) return ''
    if (n.tagName === 'SELECT') return ` ${n.selectedOptions[0]?.textContent ?? ''} `
    if (n.getAttribute('aria-hidden') === 'true' || n.tagName === 'svg') return ''
    const inner = [...n.childNodes].map(walk).join('')
    const cs = getComputedStyle(n)
    return cs.display === 'inline' && !(parseFloat(cs.marginLeft) > 0) ? inner : ` ${inner} `
  }
  return walk(el).replace(/\s+/g, ' ').trim()
}

/**
 * The Resolved panel's LMT row (DESIGN §5 `LMT +05:21:07 8 min 53 s behind IST · reference only`), audited in the page:
 * its parts, how many lines they take, and whether the `reference only` note is in view, whole, inside the row. A note
 * that starts a line has its dot outside the row's left edge (clipped); a note on the offset's line has its dot in view.
 * It was held to one line, and the note dropped out whenever the gap was long (`44 min 11 s behind CEST`, Tromsø;
 * `8 min 28 s behind +05:00`, Mumbai on Asia/Karachi). Null when the panel has no LMT row.
 */
export function lmtRowAudit() {
  const dt = [...document.querySelectorAll('.view-birthform .resolved dt')].find((d) => d.textContent === 'LMT')
  const dd = dt?.nextElementSibling
  if (!dd) return null
  const row = dd.getBoundingClientRect()
  const clip = dd.querySelector('.pw')?.getBoundingClientRect() ?? row
  const parts = [...dd.querySelectorAll('.parts > .p')].map((p) => {
    const b = p.getBoundingClientRect()
    const dot = p.querySelector(':scope > .dot')?.getBoundingClientRect() ?? null
    return {
      text: [...p.childNodes].filter((c) => !(c instanceof Element && c.classList.contains('dot'))).map((c) => c.textContent).join(' ').replace(/\s+/g, ' ').trim(),
      top: Math.round(b.top),
      startsLine: Math.abs(b.left - clip.left) < 0.5,
      whole: b.left >= clip.left - 0.5 && b.right <= row.right + 0.5 && b.top >= row.top - 0.5 && b.bottom <= row.bottom + 0.5 && p.scrollWidth <= p.clientWidth + 0.5,
      dotShown: dot === null ? null : dot.left >= clip.left - 0.5,
    }
  })
  const ref = parts.find((p) => p.text === 'reference only') ?? null
  return {
    text: parts.map((p) => p.text).join(' · '),
    lines: new Set(parts.map((p) => p.top)).size,
    ref: ref !== null && ref.whole,
    // a separator is never left at either end of a line: the note's dot shows exactly when the note does not start one
    dot: ref !== null && ref.dotShown === !ref.startsLine,
    allWhole: parts.every((p) => p.whole),
  }
}

/** Open the sheet from the toolbar (a new chart). */
async function openNew(page) {
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
}

/**
 * The boundaries a Sensitivity caution names, written as the chart's banner lists them: "the D9 Lagna changes 4 min 28 s
 * after the recorded time and the D10 Lagna 1 min 10 s after" gives `D9 4 min 28 s after`, `D10 1 min 10 s after`.
 */
function cautionBoundaries(caution) {
  return [...caution.matchAll(/the (D\d+) Lagna (?:changes )?(.+?) (before|after)\b/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`)
}

/**
 * The boundaries a `VARGA_LAGNA_UNSTABLE` banner lists ("…: D9 4 min 28 s after, D10 1 min 10 s after"), its spaces as
 * read on screen: the engine joins a figure to its unit with a no-break space (sensitivity.ts `span`), and the caution
 * it is compared with is read with its white space collapsed. Updated (INT-R): the engine's raw message was compared
 * with the collapsed caution, so the same words never matched.
 */
function bannerBoundaries(message) {
  const m = message.replace(/\s+/g, ' ')
  const i = m.indexOf(': ')
  return i < 0 ? [] : m.slice(i + 2).split(', ')
}

/** Re-search the place field for `q` (the picked place stays until another is picked) and wait for its list. */
async function research(page, q) {
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.fill('')
  await place.pressSequentially(q, { delay: 30 })
  await page.locator('#bf-place-list [role="option"]').first().waitFor()
  await page.waitForFunction((qq) => {
    const a = document.querySelector('.view-birthform .bf-place .aside')?.textContent ?? ''
    return /offline match/.test(a) && document.querySelector('#bf-place-input')?.value === qq
  }, q)
}

export async function run(ctx) {
  const { page } = ctx
  /** The 1980 sheet's caution, for the compute step to hold against the chart's banner. */
  let caution1980 = ''

  await ctx.step('intake: the reference sheet (Ananya Rao, Chennai 1987)', async () => {
    await setWindow(ctx, 1440, 900)
    await openNew(page)
    const sheet = page.locator(SHEET)
    const head = (await sheet.locator('.bf-head').innerText()).replace(/\s+/g, ' ')
    ctx.check(/New chart/.test(head) && /Nothing is saved until you create it/.test(head) && /Draft kept if you close/.test(head), `sheet header: "${head}"`)
    ctx.check(await page.locator('#bf-name').evaluate((el) => el === document.activeElement), 'the name field has the focus when the sheet opens')
    const foot = (await sheet.locator('.bf-foot').innerText()).replace(/\s+/g, ' ')
    ctx.check(/Stored encrypted in your vault/.test(foot) && /Cancel/.test(foot) && /Create chart/.test(foot), `sheet footer: "${foot}"`)

    await page.locator('#bf-name').fill('Ananya Rao')
    await page.locator('#bf-date').fill('23 aug 1987')
    const dateEcho = (await page.locator('#bf-date-echo').innerText()).replace(/\s+/g, ' ')
    ctx.check(/Sunday, 23 August 1987 · Gregorian/.test(dateEcho), `date echo: "${dateEcho}"`)
    const dateAside = (await page.locator('#bf-date').locator('xpath=..').locator('.aside').innerText()).trim()
    ctx.check(dateAside === 'read as day-month-year', `date field says how it read the text: "${dateAside}"`)
    await page.locator('#bf-time').fill('4:52 am')
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: '±15 min', exact: true }).click()
    await page.locator('#bf-source').selectOption({ label: 'Hospital record' })

    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Chennai' }).first()
    await opt.waitFor()
    const optText = (await opt.innerText()).replace(/\s+/g, ' ')
    await opt.click()
    ctx.check((await page.locator('#bf-tz').inputValue()) === 'Asia/Kolkata', 'time zone filled from the place (Asia/Kolkata)')
    // A pick ends the search: a second on, the field (still focused) says nothing of one (it used to say "searching…").
    await page.waitForTimeout(1_000)
    const afterClick = await page.evaluate(() => ({ at: document.activeElement?.id, asides: [...document.querySelectorAll('.view-birthform .bf-place .aside')].map((a) => a.textContent) }))
    ctx.check(afterClick.at === 'bf-place-input' && afterClick.asides.length === 0, `1 s after a pick by click, the focused place field has no aside (${JSON.stringify(afterClick.asides)})`)
    const lat = Number(await page.locator('#bf-lat').inputValue())
    const lon = Number(await page.locator('#bf-lon').inputValue())

    const tags = page.locator('#bf-tags')
    await tags.fill('client')
    await tags.press('Enter')
    ctx.check(
      (await page.locator('.view-birthform .bf-tag').allInnerTexts()).map((t) => t.trim()).join() === 'client' && (await page.locator('#bf-tags').inputValue()) === '',
      'Enter adds the tag "client" as a chip and empties the field',
    )

    // The engine's own record for this birth, through the bridge (D24: the sheet only formats it).
    const eng = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const place = (await api.searchPlaces({ query: 'Chennai', limit: 5 })).value.find((p) => p.name === 'Chennai')
      const input = { name: 'x', dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 }, place, timeMode: 'zone', timeAccuracyMin: 15 }
      const t = await api.resolveTime({ input, settings: s.value.calc })
      // local mean time's offset, asked as the sheet asks it: the same reading on the LMT clock
      const l = await api.resolveTime({ input: { ...input, timeMode: 'lmt', offsetChoice: null }, settings: s.value.calc })
      const c = await api.computeChart({ input, settings: s.value.calc, opts: { sensitivity: true } })
      if (!t.ok || !l.ok || !c.ok) throw new Error('engine call failed')
      const b = c.value.bodies
      const v = c.value.dashas.vimshottari
      return {
        place: { lat: place.lat, lon: place.lon, elevation: place.elevation },
        offset: t.value.offsetMinutes,
        lmt: l.value.offsetMinutes,
        lagnaDeg: c.value.lagna.degInSign,
        d9Deg: c.value.vargas.charts.D9.positions.As.vargaDeg,
        moon: { sign: b.Mo.sign, deg: b.Mo.degInSign, nak: b.Mo.nakshatra.index, pada: b.Mo.nakshatra.pada },
        sun: { sign: b.Su.sign, deg: b.Su.degInSign },
        tithi: c.value.panchanga.tithi.index,
        dasha: { lord: v.periods[0].key, balanceYears: v.balanceYears, yearDays: v.yearDays },
        utc: t.value.utcIso,
        rules: t.value.zoneRules,
        vara: c.value.panchanga.vara,
        nextSunrise: c.value.panchanga.sun.nextSunrise,
        jdUt: t.value.jdUt,
        lagna: c.value.lagna.sign,
        d9: c.value.vargas.charts.D9.positions.As.sign,
        sens: c.value.sensitivity,
        warnings: c.value.warnings.map((w) => ({ code: w.code, message: w.message })),
      }
    })
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })

    // The pick is the gazetteer's Chennai: its row's coordinates to the arcminute (model/intakeView.ts `coordShortText`),
    // and the fields filled with its own figures.
    const short = `${dm(Math.abs(eng.place.lat))}${eng.place.lat < 0 ? 'S' : 'N'} ${dm(Math.abs(eng.place.lon))}${eng.place.lon < 0 ? 'W' : 'E'}`
    ctx.check(
      /^Chennai\b/.test(optText) && optText.includes(` ${short} `) && /Tamil Nadu, India · Asia\/Kolkata · pop\. \d/.test(optText),
      `first Chennai result, the gazetteer's (${eng.place.lat}, ${eng.place.lon}: ${short}): "${optText}"`,
    )
    ctx.check(Math.abs(lat - eng.place.lat) < 1e-5 && Math.abs(lon - eng.place.lon) < 1e-5, `coordinates filled from the gazetteer's Chennai (${lat}, ${lon}; gazetteer ${eng.place.lat}, ${eng.place.lon})`)

    const timeEcho = await page.evaluate(shownText, '#bf-time-echo')
    ctx.check(timeEcho === '04:52:00 IST · window 04:37–05:07 · source Hospital record', `time echo (D35, the engine's offset): "${timeEcho}"`)
    const callout = (await page.locator('.view-birthform .bf-row .bf-callout').first().innerText()).replace(/\s+/g, ' ')
    const minutes = Math.floor((eng.nextSunrise - eng.jdUt) * 1440 + 1e-7)
    // in the grammar of every span on the sheet (astro-core §1.4.8 `span`: `1 h 8 min`, zero parts omitted); it was
    // `1h 08m`, a grammar of its own beside the strip's `2 min 33 s` (QA W2A)
    const hm = [minutes >= 60 ? `${Math.floor(minutes / 60)} h` : '', minutes % 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' ')
    ctx.check(
      eng.vara.differsFromCivil && eng.vara.index === 6 && callout.includes(`Born ${hm} before sunrise (06:00).`) && /civil date stays Sun 23 Aug, but the pañcāṅga day is still Śanivāra \(Saturday\)\. Both are recorded\./.test(callout),
      `before-sunrise note from the engine's vāra (index ${eng.vara.index}, civil ${eng.vara.civilWeekday}, ${minutes} min): "${callout}"`,
    )
    const resolved = await page.evaluate(shownText, '.view-birthform .resolved')
    // The place's coordinates and elevation, the zone's offset and local mean time's, each the engine's or the
    // gazetteer's; the LMT gap in the span grammar (`8 min 53 s behind IST`; it was `8m 53s`, QA W2A).
    const { lat: pLat, lon: pLon, elevation: pElev } = eng.place
    const coords = `${dms(Math.abs(pLat))}${pLat < 0 ? 'S' : 'N'} ${dms(Math.abs(pLon))}${pLon < 0 ? 'W' : 'E'} ${pElev === null ? 'elevation unknown' : `${Math.round(pElev) < 0 ? '−' : ''}${Math.abs(Math.round(pElev))} m`}`
    const wantResolved = `Coordinates ${coords} Zone Asia/Kolkata ${offsetText(eng.offset, true)} · IST UTC instant 1987-08-22 23:22:00 UTC previous day LMT ${offsetText(eng.lmt)} ${gapText(eng.lmt, eng.offset, 'IST')} · reference only`
    ctx.check(resolved === wantResolved, `Resolved panel, the engine's offsets (zone ${eng.offset} min, LMT ${eng.lmt} min): "${resolved}"${resolved === wantResolved ? '' : `, not "${wantResolved}"`}`)
    // DESIGN §5's own row: the offset, its gap and the note on one line, the note's dot in view.
    const lmtRef = await page.evaluate(lmtRowAudit)
    ctx.check(lmtRef !== null && lmtRef.lines === 1 && lmtRef.ref && lmtRef.dot && lmtRef.allWhole, `the LMT row reads on one line with its note: ${JSON.stringify(lmtRef)}`)
    ctx.check(eng.utc === '1987-08-22T23:22:00.000Z', `engine instant ${eng.utc}`)
    const src = (await page.locator('.view-birthform .bf-side h4').first().innerText()).replace(/\s+/g, ' ')
    const want = `offline · tzdata ${eng.rules.version} (ICU)`
    ctx.check(eng.rules.source === 'runtime-icu' && src.includes(want) && !/tzdb/.test(src), `zone rules named by their true source: "${src}" (engine: ${eng.rules.source} ${eng.rules.version})`)
    // SCOPE port delta: no "post-1970 offset" check (the TIME_HISTORICAL_ZONE note instead); the zone check is E16's.
    const checks = await page.evaluate(shownText, '.view-birthform .checks')
    ctx.check(checks === 'unambiguous in ephemeris range zone used by nearby places', `resolution checks: "${checks}"`)
    // one list beside a 204 chart, two columns of them under a grown one: read in order either way
    const kv = (await page.locator('.view-birthform .prev .kv2').allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim()
    // Every value as the engine gives it (Port-C detail-QA intake-8: only the two signs and the Daśā row's shape were
    // held, so wrong degrees, nakṣatra, tithi or balance passed).
    const { moon: mo, sun: su, dasha: da } = eng
    const wantKv =
      `Lagna ${SIGN_AB[eng.lagna]} ${dms(eng.lagnaDeg)} D9 ${SIGN_AB[eng.d9]} ${dm(eng.d9Deg)} Moon ${SIGN_AB[mo.sign]} ${dms(mo.deg)} ${NAKSHATRA[mo.nak]} ${mo.pada} ` +
      `Sun ${SIGN_AB[su.sign]} ${dms(su.deg)} Tithi ${tithiText(eng.tithi + 1)} Daśā ${da.lord} ${balanceText(da.balanceYears, da.yearDays)} left`
    ctx.check(kv === wantKv, `live preview facts are the engine's: "${kv}"${kv === wantKv ? '' : `, not "${wantKv}"`}`)
    const wraps1440 = await page.evaluate(kvWraps)
    ctx.check(wraps1440.length === 0, `at 1440 every Live preview value is one line, the Daśā balance with its 'left' (${JSON.stringify(wraps1440)})`)
    // The preview's chart is judged where it is drawn (onFit) and whole there: at 204 beside its values, else larger
    // and above them (QA W2A item 3).
    const pf = await page.evaluate(previewFit)
    ctx.check(
      pf.n === 1 && pf.fit === true && pf.whole === true && pf.problems.length === 0 && (pf.s === 204 ? pf.place === 'beside' : pf.s > 204 && pf.place === 'under'),
      `the Live preview's D1 is drawn at s = ${pf.s} (${pf.style}, DPR ${pf.dpr}), judged there (fit ${pf.fit}) and whole (${pf.whole}), its values ${pf.place} it`,
    )
    const say = (await page.locator('.view-birthform .sens-say').innerText()).replace(/\s+/g, ' ')
    const d9 = eng.sens.facts.find((f) => f.fact === 'lagna' && f.varga === 'D9')
    // The two D9 edges at the engine's birthplace-clock readings (`wallMs`), to the second (truncated), and the Moon's
    // nakṣatra and pada the engine's.
    const wall = (c) => (typeof c?.wallMs === 'number' ? new Date(Math.floor(c.wallMs / 1000) * 1000).toISOString().slice(11, 19) : null)
    const [e0, e1] = d9.changes ?? []
    const wantSay = `Within ±15 min the D1 Lagna (Karka) and the Moon’s nakṣatra (${NAKSHATRA[mo.nak]} ${mo.pada}) hold. The navāṃśa Lagna does not: it is Vṛścika before ${wall(e0)} and Makara after ${wall(e1)}.`
    ctx.check(
      say === wantSay && d9.changes.length === 2 && e0.atMs <= 0 && e1.atMs > 0,
      `Sensitivity sentence (engine D9 changes at ${d9.changes.map((c) => `${c.atMs} ms, ${wall(c)}`).join('; ')}): "${say}"${say === wantSay ? '' : `, not "${wantSay}"`}`,
    )
    const caution = (await page.locator('.view-birthform .bf-side .bf-callout').innerText()).replace(/\s+/g, ' ')
    // The caution names each boundary as the chart's banner does (the engine's VARGA_LAGNA_UNSTABLE for this record):
    // the same vargas, in its order, at the same distances (astro-core §1.4.8 span) on the same sides.
    const vw = eng.warnings.find((w) => w.code === 'VARGA_LAGNA_UNSTABLE')
    const listed = vw ? bannerBoundaries(vw.message) : []
    ctx.check(
      listed[0] === 'D9 2 min 33 s after' &&
        caution.startsWith('Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 2 min 33 s after the recorded time') &&
        JSON.stringify(cautionBoundaries(caution)) === JSON.stringify(listed),
      `D9 caution in the banner's words (engine D9 edge ${d9.nextMs} ms; banner "${vw?.message}"): "${caution}"`,
    )
    const strip = await page.locator('.view-birthform .sens').evaluate((el) => ({
      lanes: [...el.querySelectorAll('.sens-row > span, .sens-axis > span')].map((s) => s.textContent),
      cur: [...el.querySelectorAll('text.s-ct')].map((t) => t.textContent),
      alt: [...el.querySelectorAll('text.s-t')].map((t) => t.textContent),
      ticks: [...el.querySelectorAll('text.tt.c')].map((t) => t.textContent),
      win: [...el.querySelectorAll('text.tt:not(.c)')].map((t) => t.textContent),
    }))
    ctx.check(
      // The Moon's lane label binds the nakṣatra to its pada with a no-break space, as the sentence does (item 12).
      // The change rows come first under the lanes and the window row last (it was 'Moon,window,D9 changes' while the
      // window row sat under the lanes and dropped an end whenever a tick passed through it).
      strip.lanes.join() === 'D1 Lagna,D9 Lagna,Moon,D9 changes,window' && strip.cur.join() === 'Cn,Sg,Āśleṣā\u00a01' && strip.alt.join() === 'Sc,Cp' && strip.ticks.join() === '04:40:14,04:54:33' && strip.win.join() === '04:37,04:52,05:07',
      `Sensitivity strip: ${JSON.stringify(strip)}`,
    )
    const audit15 = await page.evaluate(lanesAudit)
    ctx.check(
      audit15.overlaps.length === 0 && audit15.crossings.length === 0 && audit15.dupes.length === 0 && audit15.tails.length === 0 && audit15.heads.length === 0 && audit15.stubs === 0 && audit15.ends.join() === '04:37,04:52,05:07' && audit15.bare.length === 0,
      `±15 min lanes audit: ${audit15.texts} labels, ${audit15.lines} strokes, no overlap, no stroke through a text box, every tick ends 2 px above its own label, both window ends drawn, every stretch named (${JSON.stringify(audit15)})`,
    )
    const dup = (await page.locator('#bf-name').locator('xpath=..').locator('.aside').innerText()).trim()
    ctx.check(dup === 'no duplicate found', `name field: "${dup}"`)

    // The reference shows the place field searched again for "chen", its list open over the picked Chennai.
    await research(page, 'chen')
    const rows = await page.locator('#bf-place-list [role="option"]').evaluateAll((els) =>
      els.map((e) => ({ nm: e.querySelector('.nm')?.textContent ?? '', u: e.querySelector('.nm u')?.textContent ?? '', sel: e.getAttribute('aria-selected') })),
    )
    const aside = (await page.locator('.view-birthform .bf-place .aside').innerText()).trim()
    const plain = rows.filter((r) => r.u.toLowerCase() !== 'chen').map((r) => r.nm)
    ctx.check(
      rows.length >= 3 && rows[0].nm.startsWith('Chennai') && rows.slice(0, 3).every((r) => r.u.toLowerCase() === 'chen') && rows[0].sel === 'true' && (aside === `${rows.length} offline matches · gazetteer` || aside === `${rows.length}+ offline matches · gazetteer`),
      `"chen" lists ${rows.length} gazetteer rows, the match underlined, the first active (${rows
        .slice(0, 4)
        .map((r) => r.nm)
        .join(' | ')}); aside "${aside}"; matched by another name: ${plain.join(', ') || 'none'}`,
    )
    const fit = await page.evaluate(() => {
      const box = (sel) => {
        const e = document.querySelector(sel)
        return e ? { sh: e.scrollHeight, ch: e.clientHeight, sw: e.scrollWidth, cw: e.clientWidth } : null
      }
      return { side: box('.view-birthform .bf-side'), form: box('.view-birthform .bf-form'), list: box('#bf-place-list') }
    })
    ctx.check(
      fit.side.sh <= fit.side.ch && fit.side.sw <= fit.side.cw && fit.form.sh <= fit.form.ch && fit.form.sw <= fit.form.cw && fit.list.sw <= fit.list.cw,
      `at 1440 × 900 neither column scrolls (side ${fit.side.sh}/${fit.side.ch} × ${fit.side.sw}/${fit.side.cw}, form ${fit.form.sh}/${fit.form.ch}); the list shows 3 rows of ${rows.length} (${fit.list.ch}/${fit.list.sh})`,
    )
    const foot2 = (await page.locator('.view-birthform .res-foot').innerText()).replace(/\s+/g, ' ')
    ctx.check(/Not listed\? Paste coordinates in any format/.test(foot2), `results footer: "${foot2}"`)
    await page.waitForFunction(sideSettled, 'Within ±15 min')
    await ctx.shot('intake-1440-light')
    // Ruling W11: the control's minutes are model/format's accuracyText (`±15 min`, a no-break space; they were typed
    // literals with U+0020), and the control still fits its form row: 28 px options on one line, none cut.
    const unc = { 1440: await page.evaluate(uncertaintyRow) }
    await ctx.verifyNoDevStrings('intake sheet')
    await ctx.verifyNoClipping('intake sheet')
    await ctx.verifyTypeAudit('intake sheet')
    await ctx.verifyTabularNums('intake sheet')
    await ctx.verifyFonts('intake sheet')
    await ctx.verifyIast('intake sheet')
    await ctx.verifyHitTargets('intake sheet')
    const geo = await page.locator(SHEET).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const side = el.querySelector('.bf-side').getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, side: side.width }
    })
    ctx.check(
      geo.w === 1140 && geo.y === 52 && geo.side === 440 && Math.abs(geo.x - (1440 - 1140) / 2) < 1 && geo.h >= 801 && geo.h <= 900 - 52 - 24,
      `sheet geometry: 1140 wide at top 52, side 440, 801–824 tall (${JSON.stringify(geo)})`,
    )

    await setWindow(ctx, 1280, 900)
    await research(page, 'chen')
    await page.waitForFunction(sideSettled, 'Within ±15 min')
    await ctx.shot('intake-1280-light')
    await ctx.verifyNoClipping('intake sheet 1280')
    unc[1280] = await page.evaluate(uncertaintyRow)
    for (const w of [1440, 1280]) {
      const u = unc[w]
      ctx.check(
        u !== null && u.labels.join(' ') === 'exact ±5⍽min ±15⍽min ±30⍽min ±60⍽min unknown' && u.heights.join() === '28' && u.tops.length === 1 && u.bad.length === 0 && u.inside,
        `at ${w} the uncertainty control reads "${u?.labels.join(' | ')}" (⍽ a no-break space), options ${u?.heights.join('/')} px high on ${u?.tops.length} row, inside its form row ${u?.inside}; cut or wrapped: ${u?.bad.join(', ') || 'none'}`,
      )
    }
    const wraps1280 = await page.evaluate(kvWraps)
    ctx.check(wraps1280.length === 0, `at 1280 every Live preview value is one line (${JSON.stringify(wraps1280)})`)
  })

  await ctx.step('intake: ±60 min lanes audit, a steady sheet while typing, incomplete and unknown times, zoom', async () => {
    const radio = (label) => page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: label, exact: true })
    // ±60 min: the D1 lagna changes once and the D9 lagna nine times inside the window.
    await radio('±60 min').click()
    for (const w of [1440, 1280]) {
      await setWindow(ctx, w, 900)
      await page.waitForFunction(sideSettled, 'Within ±60 min', { timeout: 30_000 })
      await page.waitForTimeout(200) // the strip re-measures its width
      const a = await page.evaluate(lanesAudit)
      ctx.check(
        a.overlaps.length === 0 &&
          a.crossings.length === 0 &&
          a.dupes.length === 0 &&
          a.tails.length === 0 &&
          a.heads.length === 0 &&
          a.stacked.every((t) => !t.startsWith('unticked')) &&
          a.ticks === a.kept.length + a.stubs - a.stacked.length &&
          a.rows.D1.labels.length + a.rows.D1.stubs.length === 1 &&
          a.rows.D9.labels.length + a.rows.D9.stubs.length === 9 &&
          a.rows.D1.labels.includes('05:36:57') &&
          a.rows.D9.labels.includes('05:36:57') &&
          a.more === a.stubs &&
          a.kept.length >= 7 &&
          a.ends.join() === '03:52,04:52,05:52' &&
          a.bare.length === 0,
        `±60 min at ${w}: ${a.texts} labels, ${a.lines} strokes; no text box overlaps another (${a.overlaps.join(', ') || 'none'}), no stroke crosses text (${a.crossings.join(', ') || 'none'}); the D1 row's one change and the D9 row's nine, 05:36:57 labelled in each (D1 ${a.rows.D1.labels.join(' ')}${a.rows.D1.stubs.length ? `, stubs ${a.rows.D1.stubs.join(' ')}` : ''}; D9 ${a.rows.D9.labels.join(' ')}${a.rows.D9.stubs.length ? `, stubs ${a.rows.D9.stubs.join(' ')}` : ''}); no row draws two ticks at one x (${a.dupes.join(' ') || 'none'}); ${a.ticks} ticks, each ending at its own label or as a stub (${a.tails.join('; ') || 'all'}), each starting in the band or 2 px under its twin's label (${a.heads.join('; ') || 'all'}); labels without a tick stand right under their twin's (${a.stacked.join(' ') || 'none'}); ${a.stubs} stubs said as +${a.more} more; window row ${a.ends.join(' ')}; unnamed stretches ${a.bare.join('; ') || 'none'}`,
      )
      await ctx.shot(`intake-sens-60m-${w}`, page.locator('.view-birthform .bf-side'))
    }
    const echo60 = await page.evaluate(shownText, '#bf-time-echo')
    ctx.check(/^04:52:00 IST · window 03:52–05:52 /.test(echo60), `±60 min time echo: "${echo60}"`)
    await setWindow(ctx, 1440, 900)
    await radio('±15 min').click()
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })

    // A time edit recomputes: nothing below the time row moves, the Sensitivity section and the zone name stay.
    const time = page.locator('#bf-time')
    const top0 = await page.locator('#bf-place-input').evaluate((e) => e.getBoundingClientRect().top)
    await time.fill('4:53 am')
    const samples = await page.evaluate(async () => {
      const out = []
      for (let i = 0; i < 25; i++) {
        out.push({
          top: document.querySelector('#bf-place-input').getBoundingClientRect().top,
          sens: !!document.querySelector('#bf-sens-h'),
          callout: !!document.querySelector('.view-birthform .bf-row .bf-callout'),
          ist: /IST/.test(document.querySelector('#bf-time-echo')?.textContent ?? ''),
          stale: document.querySelectorAll('.view-birthform .side-sec.stale').length,
        })
        await new Promise((r) => setTimeout(r, 40))
      }
      return out
    })
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
    const moved = samples.filter((x) => x.top !== top0 || !x.sens || !x.callout || !x.ist)
    ctx.check(
      moved.length === 0 && samples.some((x) => x.stale > 0),
      `"4:52 am" to "4:53 am": over 1 s the place field stays at ${top0} px, the before-sunrise note, the Sensitivity section and "IST" stay (stale sections per 40 ms sample: ${samples.map((x) => x.stale).join('')}); ${moved.length} samples moved ${JSON.stringify(moved.slice(0, 2))}`,
    )

    // Typing through a moment the time cannot be read (fix round 2): the caret after "4:53", Backspace leaves "4:5 am"
    // (no time), and "2" follows a beat later, as a correction is typed. Throughout, the side keeps its three sections,
    // the chart, the Sensitivity sentence and the before-sunrise note, the Place row stays put and no field is marked
    // wrong: the last reading is held, dimmed, until the field reads again.
    const SAMPLE_MS = 1_400
    const steady = (f, top) => f.filter((x) => x.secs !== SECTIONS || !x.chart || !x.say || !x.note || x.top !== top || x.wrong > 0 || x.waiting)
    const top1 = await page.locator('#bf-place-input').evaluate((e) => e.closest('.bf-row').getBoundingClientRect().top)
    await time.click()
    await time.evaluate((el) => el.setSelectionRange(4, 4))
    let frames = page.evaluate(sampleSide, SAMPLE_MS)
    await page.keyboard.press('Backspace')
    await page.waitForTimeout(350)
    await time.pressSequentially('2')
    let f = await frames
    let off = steady(f, top1)
    let mid = f.filter((x) => x.time === '4:5 am')
    ctx.check(
      off.length === 0 && mid.length > 0 && mid.every((x) => x.timeEcho.startsWith('04:53:00 IST') && x.echoStale > 0 && x.stale > 0) && f.at(-1).time === '4:52 am',
      `"4:53 am", Backspace, "2": over ${f.length} samples (${SAMPLE_MS} ms) the side keeps ${SECTIONS}, the chart, the sentence and the note, the Place row stays at ${top1} px, no field is marked wrong; while the field reads "4:5 am" (${mid.length} samples, ${mid.length ? mid.at(-1).t - mid[0].t : 0} ms in the page, against its 1 s pause) the echo holds "${mid[0]?.timeEcho}" dimmed; ${off.length} samples off ${JSON.stringify(off.slice(0, 2))}`,
    )
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
    ctx.check(/^04:52:00 IST/.test(await page.evaluate(shownText, '#bf-time-echo')), 'the corrected time reads 04:52:00 IST')

    // The same for the year: "23 aug 1987", Backspace leaves "23 aug 198", then "7".
    const date = page.locator('#bf-date')
    await date.click()
    await page.keyboard.press('End')
    frames = page.evaluate(sampleSide, SAMPLE_MS)
    await page.keyboard.press('Backspace')
    await page.waitForTimeout(350)
    await date.pressSequentially('7')
    f = await frames
    off = steady(f, top1)
    mid = f.filter((x) => x.date === '23 aug 198')
    ctx.check(
      off.length === 0 && mid.length > 0 && mid.every((x) => x.dateEcho.startsWith('Sunday, 23 August 1987') && x.echoStale > 0) && f.at(-1).date === '23 aug 1987',
      `"23 aug 1987", Backspace, "7": over ${f.length} samples the side and the Place row hold, nothing is marked wrong; while the field reads "23 aug 198" (${mid.length} samples, ${mid.length ? mid.at(-1).t - mid[0].t : 0} ms in the page, against its 1 s pause) the date echo holds "${mid[0]?.dateEcho}" dimmed; ${off.length} samples off ${JSON.stringify(off.slice(0, 2))}`,
    )
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })

    // A pause: the time cleared and left alone. For the first moments the side still holds the last reading; after
    // a second without a key it says what it waits for (no warning, nothing older dimmed under "updating…").
    // Both are timed in the page from the input event that clears the field (U5 request, W2A close). A clock read in
    // Node after `fill` resolved started late under load, once the pause's timer was already running, and read the
    // page's 1 s pause as 739 ms (U5-q1.log:86). This corrects that measurement only: the bounds (held for the first
    // moments, the waiting state after 900–2500 ms) are the same requirement. Samples from 900 ms on, where the pause may
    // have run out, belong to the second bound, not to "the first moments".
    await time.evaluate((el) => {
      window.__bfTimeClearedAt = undefined
      el.addEventListener('input', () => (window.__bfTimeClearedAt = performance.now()), { once: true })
    })
    frames = page.evaluate(sampleSide, { ms: 600, from: '__bfTimeClearedAt' })
    await time.fill('')
    f = (await frames).filter((x) => x.t < 900)
    const shown = await page.waitForFunction(
      () => {
        const at = window.__bfTimeClearedAt
        return /once the time is read/.test(document.getElementById('bf-prev-h')?.closest('.side-sec')?.textContent ?? '') && { ms: at === undefined ? null : Math.round(performance.now() - at) }
      },
      null,
      { timeout: 5_000 },
    )
    const waited = (await shown.jsonValue()).ms
    off = steady(f, top1)
    ctx.check(
      f.some((x) => x.t >= 0) && off.length === 0 && waited !== null && waited >= 900 && waited < 2_500,
      `time cleared: from the input event to ${f.at(-1)?.t} ms the side holds (${f.filter((x) => x.t >= 0).length} samples, ${off.length} off); it shows what it waits for ${waited} ms after the input event`,
    )
    const cleared = await page.evaluate(() => {
      const sec = (id) => document.getElementById(id)?.closest('.side-sec')?.textContent.replace(/\s+/g, ' ') ?? ''
      return { errors: document.querySelectorAll('.view-birthform .bf-side .side-empty.error, .view-birthform .bf-side .ico.error').length, res: sec('bf-res-h'), prev: sec('bf-prev-h'), sens: sec('bf-sens-h'), stale: document.querySelectorAll('.view-birthform .side-sec.stale').length, top: document.querySelector('#bf-place-input').closest('.bf-row').getBoundingClientRect().top }
    })
    ctx.check(
      cleared.errors === 0 &&
        cleared.stale === 0 &&
        /once the time is read\.$/.test(cleared.res) &&
        /The chart appears here once the time is read\.$/.test(cleared.prev) &&
        !/updating/.test(cleared.prev) &&
        /^Sensitivity ?The birth time’s window is tested here once the time is read\.$/.test(cleared.sens),
      `time cleared, after the pause: Resolved "${cleared.res}"; Live preview "${cleared.prev}"; "${cleared.sens}" (the before-sunrise note goes with the time, so the Place row is now at ${cleared.top} px)`,
    )
    await ctx.shot('intake-time-cleared', page.locator('.view-birthform .bf-side'))

    // Leaving the field: an unreadable time is said at once (no pause), on the field and in the side.
    await time.fill('4:52 am')
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
    await time.evaluate((el) => el.setSelectionRange(4, 4))
    await page.keyboard.press('Backspace')
    await page.locator('#bf-name').focus()
    const blurred = await page
      .waitForFunction(() => /once the time is read/.test(document.getElementById('bf-prev-h')?.closest('.side-sec')?.textContent ?? '') && !!document.querySelector('#bf-time-echo.error'), null, { timeout: 600 })
      .then(() => true, () => false)
    const timeErr = await page.evaluate(shownText, '#bf-time-echo')
    ctx.check(blurred && (await time.getAttribute('aria-invalid')) === 'true', `"4:5 am" and Tab away: within 600 ms (under the 1 s pause) the side waits for the time and the field says "${timeErr}"`)

    // An unknown time: the UTC instant is not fixed (the stored noon is a stand-in), the preview says why.
    await time.fill('4:52 am')
    await radio('unknown').click()
    await page.waitForFunction(() => /not fixed: the birth time is unknown/.test(document.querySelector('.view-birthform .resolved')?.textContent ?? ''), null, { timeout: 15_000 })
    const unknown = await page.evaluate(shownText, '.view-birthform .resolved')
    ctx.check(/ UTC instant not fixed: the birth time is unknown /.test(unknown) && !/UTC instant \d/.test(unknown), `unknown time, Resolved: "${unknown}"`)
    // Its preview gives no birth longitude (the stand-in noon's is not the birth's): the Moon's and the Sun's ranges over
    // the day and the Moon's nakṣatras, from the engine's `unknownTime` record (unknown-time UT-5, UT-8). Each arrow is
    // the shared SVG arrow, read (and so in the text here) as "to": no bundled face has U+2192.
    await page.waitForFunction(() => !!document.querySelector('.view-birthform .kv2 .arw') && !document.querySelector('.view-birthform .side-sec.stale'), null, { timeout: 30_000 })
    const ut = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const place = (await api.searchPlaces({ query: 'Chennai', limit: 5 })).value.find((p) => p.name === 'Chennai')
      const input = { name: 'x', dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone', timeKnown: false }
      const c = await api.computeChart({ input, settings: s.value.calc })
      if (!c.ok) throw new Error(c.error.message)
      const u = c.value.unknownTime
      const ind = c.value.indeterminate ?? []
      return {
        Mo: u.arcs.Mo,
        Su: u.arcs.Su,
        naks: u.moonNakshatras.map((x) => x.value),
        tithiVaries: ind.includes('panchanga.tithi'),
        lagnaVaries: ind.includes('lagna'),
        d9Varies: ind.includes('vargas.D9.As.sign'),
      }
    })
    const kv = await page.locator('.view-birthform .kv2').evaluate((dl) => {
      const rows = {}
      let key = ''
      for (const el of dl.children) {
        if (el.tagName === 'DT') {
          key = el.textContent.trim() || `${key}+`
          continue
        }
        // The shared varies mark (ruling W16): the third ink, a 1 px dotted underline, a title. Its rule must end inside
        // the row's line box: the baseline is read from a zero-height probe set on it, the rule's bottom is the baseline
        // plus the offset and the thickness.
        const vy = el.querySelector('.vy')
        let mark = null
        if (vy) {
          const cs = getComputedStyle(vy)
          const probe = document.createElement('span')
          probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
          vy.appendChild(probe)
          const baseline = probe.getBoundingClientRect().top
          probe.remove()
          const ruleBottom = baseline + parseFloat(cs.textUnderlineOffset) + parseFloat(cs.textDecorationThickness)
          mark = {
            text: vy.textContent.trim(),
            title: vy.getAttribute('title') ?? '',
            line: cs.textDecorationLine,
            style: cs.textDecorationStyle,
            thick: cs.textDecorationThickness,
            ink: cs.color === getComputedStyle(dl.querySelector('dt')).color,
            ruleInBox: ruleBottom <= el.getBoundingClientRect().bottom + 0.01,
            // from the value's top: the baseline, the rule's foot and the row's height (birthform.css `.kv2 .vy` cites them)
            baseline: +(baseline - el.getBoundingClientRect().top).toFixed(2),
            ruleBottom: +(ruleBottom - el.getBoundingClientRect().top).toFixed(2),
            rowH: +el.getBoundingClientRect().height.toFixed(2),
          }
        }
        rows[key] = {
          text: el.textContent.replace(/\s+/g, ' ').trim(),
          clipped: el.scrollWidth > el.clientWidth + 0.5,
          arrows: el.querySelectorAll('.arw > svg.ico').length,
          glyphs: (el.textContent.match(/\u2192/g) ?? []).length,
          mark,
        }
      }
      return rows
    })
    const want = {
      Moon: `${signDegMin(ut.Mo.lo)} to ${signDegMin(ut.Mo.hi)}`,
      'Moon+': ut.naks.map((k) => NAKSHATRA[k]).join(' to '),
      Sun: `${signDegMin(ut.Su.lo)} to ${signDegMin(ut.Su.hi)}`,
    }
    // Every "to" is one drawn arrow (a range has one, the nakṣatras one fewer than their count), and no text arrow is left.
    const arrowsWant = { Moon: 1, 'Moon+': ut.naks.length - 1, Sun: 1 }
    const wrongRows = Object.entries(want).filter(([k, v]) => kv[k]?.text !== v || kv[k]?.clipped || kv[k]?.arrows !== arrowsWant[k] || kv[k]?.glyphs !== 0)
    ctx.check(
      wrongRows.length === 0,
      `unknown time, Live preview from the engine (Mo ${ut.Mo.lo.toFixed(4)}–${ut.Mo.hi.toFixed(4)}, Su ${ut.Su.lo.toFixed(4)}–${ut.Su.hi.toFixed(4)}, nakṣatras ${ut.naks.join(',')}): ${JSON.stringify(kv)}; rows off: ${wrongRows.map(([k]) => k).join(', ') || 'none'}`,
    )
    // Ruling W16: what the birth time decides is said in every surface's words and mark (the preview wrote `unknown` in
    // plain grey for the Lagna, the D9 and the Daśā, final2.log:109). The Lagna and the D9 Lagna, which the engine lists
    // (`lagna`, `vargas.D9.As.sign`), read `varies` with the shared mark (the third ink, a 1 px dotted rule inside the
    // row's line box, the chart header's title); the tithi reads `varies over the day`, marked, exactly when the engine
    // lists `panchanga.tithi`, else its name unmarked (W8); the Daśā reads the time bar's `depends on the birth time`.
    const marked = (row, text, title) =>
      row?.text === text && row.mark?.text === text && row.mark.title === title && row.mark.line === 'underline' && row.mark.style === 'dotted' && row.mark.thick === '1px' && row.mark.ink && row.mark.ruleInBox
    const LAGNA_TITLE = 'The birth time is unknown: the Lagna changes with the birth time.'
    const D9_TITLE = 'The birth time is unknown: the D9 Lagna changes with the birth time.'
    const TITHI_TITLE = 'The birth time is unknown: the tithi changes over the birth date.'
    const opened = {
      Lagna: ut.lagnaVaries && marked(kv['Lagna'], 'varies', LAGNA_TITLE),
      D9: ut.d9Varies && marked(kv['D9'], 'varies', D9_TITLE),
      Tithi: ut.tithiVaries ? marked(kv['Tithi'], 'varies over the day', TITHI_TITLE) : !kv['Tithi']?.mark && !/varies/.test(kv['Tithi']?.text ?? ''),
      Daśā: kv['Daśā']?.text === 'depends on the birth time' && !kv['Daśā']?.mark,
      words: !Object.values(kv).some((r) => /\bunknown\b/.test(r.text)),
    }
    ctx.check(
      Object.values(opened).every(Boolean),
      `unknown time, the preview's open values (engine: lagna ${ut.lagnaVaries}, vargas.D9.As.sign ${ut.d9Varies}, panchanga.tithi ${ut.tithiVaries}): ${Object.entries(opened)
        .map(([k, v]) => `${k} ${v ? 'ok' : 'OFF'}`)
        .join(', ')}; Lagna ${JSON.stringify(kv['Lagna'])}; D9 ${JSON.stringify(kv['D9'])}; Tithi ${JSON.stringify(kv['Tithi'])}; Daśā ${JSON.stringify(kv['Daśā'])}`,
    )
    // The checks say the time is unknown (not `unambiguous`), the Moon's range keeps one line, the well's sentence breaks
    // once, at its colon, and the time field's stand-in noon is dimmed.
    const uk = await page.evaluate(() => {
      const side = document.querySelector('.view-birthform .bf-side')
      const moon = [...side.querySelectorAll('.kv2 dt')].find((d) => d.textContent.trim() === 'Moon')?.nextElementSibling
      const well = side.querySelector('.prev .bf-well p')
      const r = document.createRange()
      if (well) r.selectNodeContents(well)
      return {
        checks: [...side.querySelectorAll('.checks > span')].map((e) => e.textContent.trim()),
        moonLines: moon ? Math.round(moon.getBoundingClientRect().height / 17) : 0,
        well: (well?.textContent ?? '').replace(/\s/g, ' '),
        wellLines: new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size,
        dim: getComputedStyle(document.getElementById('bf-time')).color !== getComputedStyle(document.getElementById('bf-name')).color,
      }
    })
    ctx.check(
      uk.checks[0] === 'time unknown' && !uk.checks.includes('unambiguous') && uk.moonLines === 1 && uk.well === 'Birth time unknown: no Lagna or houses.' && uk.wellLines === 2 && uk.dim,
      `unknown time: checks ${uk.checks.join(' | ')}; the Moon's range on ${uk.moonLines} line; the well "${uk.well}" on ${uk.wellLines} lines; the time field ${uk.dim ? 'dimmed' : 'not dimmed'}`,
    )
    // The ranges' and the nakṣatras' arrows are drawn by the bundled faces or as SVG, never by a system fallback (no
    // bundled face has U+2192): the sheet's other audits run with a known time, which shows no range.
    await ctx.verifyFonts('intake sheet, unknown time')
    await ctx.shot('intake-unknown-side', page.locator('.view-birthform .bf-side'))
    await setWindow(ctx, 1280, 900)
    await page.waitForFunction(() => !!document.querySelector('.view-birthform .kv2 .arw') && !document.querySelector('.view-birthform .side-sec.stale'), null, { timeout: 30_000 })
    await ctx.shot('intake-unknown-side-1280', page.locator('.view-birthform .bf-side'))
    await radio('±15 min').click()
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })

    // View ▸ Zoom In and a small window: the sheet stays inside the window, its title, labels and buttons reachable.
    for (const [z, label] of [
      [1280 / 1100, '1100 CSS px'],
      [1.5, '150 %'],
      [2, '200 %'],
    ]) {
      await setWindow(ctx, 1280, 800, z)
      await page.waitForTimeout(200)
      const f = await page.evaluate(sheetFit)
      ctx.check(f.out.length === 0 && f.docX <= 0, `${label} (${f.w.toFixed(0)} × ${f.h.toFixed(0)} CSS px): sheet ${JSON.stringify(f.parts.sheet)}, label column ${JSON.stringify(f.parts.label)}, Create ${JSON.stringify(f.parts.create)}; outside the window: ${f.out.join(', ') || 'nothing'}`)
      if (z >= 1.5) {
        // One column: the scrolling body fades out at its ends; at 200 % the header keeps only its title.
        const one = await page.evaluate(() => {
          const shown = (sel) => {
            const e = document.querySelector(sel)
            return e ? getComputedStyle(e).display !== 'none' : false
          }
          const b = document.querySelector('.view-birthform .bf-body')
          return { mask: b ? getComputedStyle(b).maskImage : '', note: shown('.view-birthform .bf-head .close-note'), esc: shown('.view-birthform .bf-head > .kbds') }
        })
        ctx.check(
          /linear-gradient/.test(one.mask) && (z < 2 || (!one.note && !one.esc)),
          `${label}: the one-column body fades at its ends (${one.mask || 'no mask'})${z < 2 ? '' : `; the header drops its close note and esc cap (note ${one.note ? 'shown' : 'hidden'}, cap ${one.esc ? 'shown' : 'hidden'})`}`,
        )
      }
      if (label !== '1100 CSS px') await ctx.shot(`intake-zoom-${label.replace(/\D/g, '')}`, 'window')
    }
    const back = await setWindow(ctx, 1440, 900)
    ctx.check(back.w === 1440, `back to 1440 × 900 at 100 % (${back.w})`)
    await research(page, 'chen')
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
  })

  await ctx.step('intake: the draft is kept on close (dark)', async () => {
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    await page.locator(SHEET).getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    await ctx.setTheme('parchment-dark')
    await openNew(page)
    ctx.check(
      (await page.locator('#bf-name').inputValue()) === 'Ananya Rao' && (await page.locator('#bf-place-input').inputValue()) === 'chen' && (await page.locator('#bf-time').inputValue()) === '4:52 am',
      'closing the sheet keeps the draft (name, time and the place search come back)',
    )
    for (const [w, h] of [
      [1280, 900],
      [1440, 900],
    ]) {
      await setWindow(ctx, w, h)
      await research(page, 'chen')
      await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
      await ctx.shot(`intake-${w}-dark`)
    }
    // The ±60 min strip in dark (QA W2A item 5: the D9 row's 05:36:57 stacked under the D1 row's), at both widths.
    const radio = (label) => page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: label, exact: true })
    await radio('±60 min').click()
    for (const w of [1280, 1440]) {
      await setWindow(ctx, w, 900)
      await page.waitForFunction(sideSettled, 'Within ±60 min', { timeout: 30_000 })
      await page.waitForTimeout(200)
      const a = await page.evaluate(lanesAudit)
      ctx.check(
        a.overlaps.length === 0 && a.crossings.length === 0 && a.dupes.length === 0 && a.tails.length === 0 && a.heads.length === 0 && a.rows.D9.labels.includes('05:36:57') && a.rows.D1.labels.includes('05:36:57'),
        `±60 min at ${w}, dark: 05:36:57 in each row (D1 ${a.rows.D1.labels.join(' ')}; D9 ${a.rows.D9.labels.join(' ')}), nothing overlaps or crossed (${[...a.overlaps, ...a.crossings, ...a.tails, ...a.heads].join('; ') || 'none'})`,
      )
      await ctx.shot(`intake-sens-60m-${w}-dark`, page.locator('.view-birthform .bf-side'))
    }
    // The unknown-time preview in dark at both widths (its ranges' and nakṣatras' SVG arrows in the third ink).
    await radio('unknown').click()
    for (const w of [1280, 1440]) {
      await setWindow(ctx, w, 900)
      await page.waitForFunction(() => !!document.querySelector('.view-birthform .kv2 .arw') && !document.querySelector('.view-birthform .side-sec.stale'), null, { timeout: 30_000 })
      await ctx.shot(`intake-unknown-side-${w}-dark`, page.locator('.view-birthform .bf-side'))
    }
    await radio('±15 min').click()
    await page.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
    await ctx.verifyTypeAudit('intake sheet dark')
    await page.locator(SHEET).getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    await ctx.setTheme(theme0)
  })

  await ctx.step('intake: Devanagari numerals: the uncertainty control writes the Sensitivity head’s figure (W11), light and dark, 1440 and 1280', async () => {
    // display §4.4: every output string goes through toNumerals (digits only; the unit stays Latin). The control's chips
    // read a Latin `±15 min` beside the head's `±१५ min window` and the sentence's `Within ±१५ min` (QA, W2A residue);
    // they are now the same text, and the control still fits its 28 px row on one line at both widths.
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const numerals = async (value) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('Numerals')
      const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
      await row.waitFor()
      await row.locator('select').selectOption(value)
      for (let t = 0; t < 30; t += 1) {
        if ((await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.format.numerals)) === value) break
        await page.waitForTimeout(100)
      }
      await find.fill('')
      await page.locator('.settings-route .route-h .back').click()
      await page.locator('.settings-route').waitFor({ state: 'detached' })
    }
    const control = () => {
      const g = document.querySelector('.view-birthform [role="radiogroup"][aria-label="Birth-time uncertainty"]')
      const head = document.querySelector('#bf-sens-h .h-note')?.textContent ?? ''
      const say = (document.querySelector('.view-birthform .sens-say')?.textContent ?? '').replace(/\s+/g, ' ')
      const on = g?.querySelector('label.on')
      return {
        on: on?.textContent ?? '',
        onTitle: on?.getAttribute('title') ?? '',
        head,
        say,
        latin: [...(g?.querySelectorAll('label') ?? [])].filter((l) => /[0-9]/.test(`${l.textContent}${l.getAttribute('title') ?? ''}`)).map((l) => l.textContent),
      }
    }
    await numerals('devanagari')
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await openNew(page)
        for (const w of [1440, 1280]) {
          await setWindow(ctx, w, 900)
          await page.waitForFunction(sideSettled, 'Within ±१५ min', { timeout: 30_000 })
          const u = await page.evaluate(uncertaintyRow)
          const c = await page.evaluate(control)
          const fig = c.head.replace(/ window.*$/, '')
          ctx.check(
            u !== null &&
              u.labels.join(' ') === 'exact ±५⍽min ±१५⍽min ±३०⍽min ±६०⍽min unknown' &&
              c.on === '±१५\u00a0min' &&
              c.on === fig &&
              c.head === '±१५\u00a0min window' &&
              c.say.startsWith('Within ±१५ min ') &&
              c.onTitle === 'Known to within १५\u00a0min' &&
              c.latin.length === 0 &&
              u.heights.join() === '28' &&
              u.tops.length === 1 &&
              u.bad.length === 0 &&
              u.inside,
            `${theme} ${w}, Devanagari numerals: the control reads "${u?.labels.join(' | ')}" (⍽ a no-break space), the chosen chip "${c.on}" (title "${c.onTitle}") = the Sensitivity head's "${fig}" ("${c.head}"), the sentence "${c.say.slice(0, 40)}…"; Latin digits in the control: ${c.latin.join(', ') || 'none'}; options ${u?.heights.join('/')} px high on ${u?.tops.length} row, inside its form row ${u?.inside}; cut or wrapped: ${u?.bad.join(', ') || 'none'}`,
          )
          await ctx.shot(`intake-deva-numerals-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator(SHEET))
        }
        await page.locator(SHEET).getByRole('button', { name: /^Cancel/ }).click()
        await page.locator(SHEET).waitFor({ state: 'detached' })
      }
    } finally {
      if (await page.locator(SHEET).count()) {
        await page.locator(SHEET).getByRole('button', { name: /^Cancel/ }).click()
        await page.locator(SHEET).waitFor({ state: 'detached' })
      }
      await numerals('latin')
      await ctx.setTheme(theme0)
      await setWindow(ctx, 1440, 900)
    }
  })

  await ctx.step('intake: an unpicked place, a pick ends the search, stale Enter, a resting pointer, time and date echoes', async () => {
    await openNew(page)
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    ctx.check((await page.locator('#bf-name').inputValue()) === '' && (await page.locator('#bf-place-input').inputValue()) === '', 'Clear empties the draft')
    await page.locator('#bf-time').fill('6:45 am')
    const timeEcho = (await page.locator('#bf-time-echo').innerText()).replace(/\s+/g, ' ')
    ctx.check(/06:45:00/.test(timeEcho), `"6:45 am" reads 06:45:00: "${timeEcho}"`)
    await page.locator('#bf-date').fill('15 Mar 1980')
    const dateEcho = (await page.locator('#bf-date-echo').innerText()).replace(/\s+/g, ' ')
    ctx.check(/Saturday, 15 March 1980/.test(dateEcho), `"15 Mar 1980" echoes the weekday: "${dateEcho}"`)

    // A place typed and not picked is not a custom place name (fix round 2): leaving the field says so on the place
    // alone; Create counts one field, focuses the place field and opens its list again (the coordinates stay folded);
    // Enter then picks the first row.
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    await page.locator('#bf-place-list [role="option"]').first().waitFor()
    await page.keyboard.press('Tab')
    await page.waitForTimeout(200)
    const left = await page.evaluate(() => ({
      at: document.activeElement === document.body ? 'BODY' : document.activeElement?.id || document.activeElement?.tagName,
      echo: (document.querySelector('#bf-place-echo.error')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      invalid: document.querySelector('#bf-place-input')?.getAttribute('aria-invalid'),
      others: [...document.querySelectorAll('.view-birthform .bf-form [aria-invalid="true"]')].map((e) => e.id).filter((id) => id !== 'bf-place-input'),
    }))
    ctx.check(
      left.at !== 'BODY' && left.at !== 'bf-place-list' && left.echo === 'Choose a place from the list for ‘Chennai’, or enter its coordinates under Coordinates, zone and clock.' && left.invalid === 'true' && left.others.length === 0,
      `"Chennai" typed, not picked, Tab (focus to ${left.at}): the place says "${left.echo}" (aria-invalid ${left.invalid}); other fields marked: ${left.others.join(', ') || 'none'}`,
    )
    // The disclosure's name is never broken across a line end ("Coordinates," / "zone and clock."), at 1440 or 1280.
    for (const w of [1440, 1280]) {
      await setWindow(ctx, w, 900)
      const wrap = await page.evaluate(() => {
        const n = document.querySelector('#bf-place-echo.error .nowrap')
        return { text: n?.textContent ?? '', lines: n ? n.getClientRects().length : 0, echoLines: Math.round((document.querySelector('#bf-place-echo.error .txt')?.getBoundingClientRect().height ?? 0) / parseFloat(getComputedStyle(document.querySelector('#bf-place-echo.error .txt') ?? document.body).lineHeight)) }
      })
      ctx.check(wrap.text === 'Coordinates, zone and clock.' && wrap.lines === 1, `at ${w}: the unpicked error keeps "${wrap.text}" on one line (${wrap.lines} box; the error on ${wrap.echoLines} lines)`)
      // The error fills the field's width line by line (QA W2A item 6: `text-wrap: balance` set it as two half-width
      // lines, then `pretty` left a quarter of the field empty): no line but the last ends where the next line's first
      // word, or unbreakable run (`.nowrap`), would have fitted after it, before the visible field box's right edge.
      const fill = await page.evaluate(() => {
        const txt = document.querySelector('#bf-place-echo.error .txt')
        const field = document.querySelector('#bf-place-input')?.closest('.bf-input')
        if (!txt || !field) return null
        // every character's line (its rect's top) and box, in reading order
        const chars = []
        const walk = document.createTreeWalker(txt, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          for (let i = 0; i < n.textContent.length; i++) {
            const r = document.createRange()
            r.setStart(n, i)
            r.setEnd(n, i + 1)
            const b = r.getClientRects()[0]
            if (b) chars.push({ ch: n.textContent[i], top: Math.round(b.top), l: b.left, r: b.right, nowrap: !!n.parentElement?.closest('.nowrap') })
          }
        }
        const tops = [...new Set(chars.map((c) => c.top))].sort((a, b) => a - b)
        const f = field.getBoundingClientRect()
        const space = chars.find((c) => c.ch === ' ' && c.r > c.l)
        const spaceW = space ? space.r - space.l : 3
        const lines = tops.map((t) => chars.filter((c) => c.top === t))
        const gaps = []
        lines.slice(0, -1).forEach((ln, k) => {
          const ink = ln.filter((c) => c.ch !== ' ')
          const end = Math.max(...ink.map((c) => c.r))
          // the next line's first word: from its first letter to its first breakable space (a `.nowrap` run is one word)
          const next = lines[k + 1]
          const word = []
          for (const c of next.slice(next.findIndex((x) => x.ch !== ' '))) {
            if (c.ch === ' ' && !c.nowrap) break
            word.push(c)
          }
          const w = Math.max(...word.map((c) => c.r)) - Math.min(...word.map((c) => c.l))
          gaps.push({ line: k + 1, end: Math.round(end), next: word.map((c) => c.ch).join(''), w: Math.round(w), wouldEnd: Math.round(end + spaceW + w), room: Math.round(f.right) })
        })
        const t = txt.getBoundingClientRect()
        return { lines: lines.length, gaps, txtRight: Math.round(t.right), fieldRight: Math.round(f.right) }
      })
      ctx.check(
        fill !== null && fill.lines >= 1 && fill.gaps.every((g) => g.wouldEnd > g.room) && Math.abs(fill.txtRight - fill.fieldRight) <= 1,
        `at ${w}: the unpicked error fills the field's width, on ${fill?.lines} lines: ${fill?.gaps.map((g) => `line ${g.line} ends at ${g.end}, and "${g.next}" (${g.w} px) after it would end at ${g.wouldEnd}, past the field's ${g.room}`).join('; ') || 'one line'}; its text box reaches ${fill?.txtRight}, the field box ${fill?.fieldRight}`,
      )
    }
    await setWindow(ctx, 1440, 900)
    await page.keyboard.press('Meta+Enter')
    await page.waitForFunction(() => document.activeElement?.id === 'bf-place-input' && document.querySelectorAll('#bf-place-list [role="option"]').length > 0, null, { timeout: 5_000 }).catch(() => undefined)
    const create = await page.evaluate(() => ({
      at: document.activeElement?.id,
      foot: document.querySelector('.view-birthform .foot-err')?.textContent.trim() ?? '',
      details: !document.querySelector('#bf-details')?.hidden,
      rows: document.querySelectorAll('#bf-place-list [role="option"]').length,
      sheet: !!document.querySelector('.view-birthform .bf-sheet'),
    }))
    ctx.check(
      create.sheet && create.at === 'bf-place-input' && create.foot === '1 field needs attention.' && !create.details && create.rows > 0,
      `⌘↵ with the place unpicked: "${create.foot}", focus on ${create.at}, its list open again (${create.rows} rows), coordinates folded (${!create.details})`,
    )
    await ctx.shot('intake-unpicked-create', page.locator(SHEET))
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('#bf-place-input')?.value.startsWith('Chennai'), null, { timeout: 5_000 }).catch(() => undefined)
    const pickedNow = await place.inputValue()
    ctx.check(
      pickedNow.startsWith('Chennai') && (await page.locator('#bf-tz').inputValue()) === 'Asia/Kolkata' && (await page.locator('.view-birthform .foot-err').count()) === 0 && (await page.locator('#bf-place-echo.error').count()) === 0,
      `Enter then picks the first row ("${pickedNow}"), and the error goes`,
    )
    await page.waitForTimeout(1_000)
    const afterEnter = await page.evaluate(() => ({ at: document.activeElement?.id, asides: [...document.querySelectorAll('.view-birthform .bf-place .aside')].map((a) => a.textContent) }))
    ctx.check(afterEnter.at === 'bf-place-input' && afterEnter.asides.length === 0, `1 s after a pick by Enter, the focused place field has no aside (${JSON.stringify(afterEnter.asides)})`)

    // "Chen" and Enter at once, just after "Mumbai" listed its rows: the search for "Chen" is still pending; Enter waits
    // for it and picks its first result, never an earlier search's.
    await place.fill('')
    await place.pressSequentially('Mumbai', { delay: 10 })
    await page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Mumbai' }).first().waitFor()
    await place.fill('')
    await place.pressSequentially('Chen', { delay: 10 })
    await place.press('Enter')
    await page.waitForFunction(() => document.querySelector('#bf-place-input')?.value.startsWith('Chennai'), null, { timeout: 5_000 }).catch(() => undefined)
    const picked = await place.inputValue()
    ctx.check(picked.startsWith('Chennai') && (await page.locator('#bf-tz').inputValue()) === 'Asia/Kolkata', `"Chen" + immediate Enter picks Chennai ("${picked}")`)
    // Another place typed over the picked one and not picked: Create is blocked, and Esc keeps the picked place.
    await place.fill('Mumbai')
    await page.locator('#bf-name').click()
    const blocked = (await page.locator('#bf-place-echo').innerText()).replace(/\s+/g, ' ')
    ctx.check(/^Choose a place from the list for ‘Mumbai’, or keep Chennai\.$/.test(blocked) && (await page.locator('.view-birthform .bf-place.invalid').count()) === 1, `typed "Mumbai" over Chennai, left the field: "${blocked}"`)
    await place.click()
    await page.keyboard.press('Escape')
    if ((await place.inputValue()) === 'Mumbai') await page.keyboard.press('Escape') // the first Esc closed the list
    ctx.check((await place.inputValue()) === picked && (await page.locator(SHEET).count()) === 1 && (await page.locator('#bf-place-echo.error').count()) === 0, `Esc keeps the picked place ("${await place.inputValue()}"), the sheet stays open`)

    // A resting pointer does not choose (fix round 2): the pointer moved onto the third row of "chen" (a real move makes
    // it active), the field emptied and "chen" typed again; the list opens under the still pointer (Chromium sends a
    // mousemove there), the first row stays active and Enter picks Chennai.
    await place.click()
    await place.fill('')
    await place.pressSequentially('chen', { delay: 30 })
    const row3 = page.locator('#bf-place-list [role="option"]').nth(2)
    await row3.waitFor()
    await page.waitForTimeout(300)
    const b = await row3.boundingBox()
    const px = b.x + b.width / 2
    const py = b.y + b.height / 2
    await page.mouse.move(px, py - 30)
    await page.mouse.move(px, py, { steps: 4 })
    const movedTo = await place.getAttribute('aria-activedescendant')
    await page.keyboard.press('Meta+a')
    await page.keyboard.press('Backspace')
    await page.waitForFunction(() => document.querySelectorAll('#bf-place-list [role="option"]').length === 0)
    await place.pressSequentially('chen', { delay: 30 })
    await page.locator('#bf-place-list [role="option"]').nth(2).waitFor()
    await page.waitForTimeout(300)
    const parked = await page.evaluate(
      ([x, y]) => {
        const under = document.elementFromPoint(x, y)?.closest('[role="option"]')
        return { under: under?.id ?? null, underName: under?.querySelector('.nm')?.textContent ?? '', active: document.querySelector('#bf-place-input')?.getAttribute('aria-activedescendant') ?? null }
      },
      [px, py],
    )
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('#bf-place-input')?.value.startsWith('Chennai'), null, { timeout: 5_000 }).catch(() => undefined)
    const parkedPick = await place.inputValue()
    ctx.check(
      /-opt-2$/.test(movedTo ?? '') && /-opt-2$/.test(parked.under ?? '') && !parked.underName.startsWith('Chennai') && /-opt-0$/.test(parked.active ?? '') && parkedPick.startsWith('Chennai'),
      `a real move onto row 3 makes it active (${movedTo}); resting there while "chen" lists again (under the pointer: ${parked.under} "${parked.underName}"), the active row is ${parked.active} and Enter picks "${parkedPick}"`,
    )
    await page.mouse.move(2, 2)

    await page.waitForFunction(() => /IST/.test(document.querySelector('#bf-time-echo')?.textContent ?? ''))
    ctx.check(/^06:45:00 IST/.test((await page.locator('#bf-time-echo').innerText()).trim()), 'the time echo names the zone once the engine resolved it (06:45:00 IST)')

    // The golden path's input, in the frozen ids.
    await page.locator('#bf-name').fill(INPUT.name)
    await page.locator('#bf-date').fill(INPUT.date)
    await page.locator('#bf-time').fill(INPUT.time)
    await page.waitForFunction(sideSettled, null, { timeout: 30_000 })
    // ±5 min (the Settings default): the one D9 change, 06:49:28, lies near the window end. Its label sits on line 0,
    // directly under the lanes, its row name beside it, and the window row under it keeps both ends and the birth
    // (the end yielded to the tick while the window row sat under the lanes: '06:40,06:45' on line 0, the change on
    // line 1). No stroke enters a text box (item 5).
    // Updated (INT-R f4): line 0 was pinned at baseline 11, the axis's old AX_BASE; I2 raised the axis labels to the
    // 10 px floor (SCOPE I4) and set their baseline 13 down each 18 px line (Sensitivity.tsx AX_ROW / AX_BASE), so the
    // label is held to line 0 as the window row's own line less one row, not to a typed baseline.
    for (const w of [1440, 1280]) {
      await setWindow(ctx, w, 900)
      await page.waitForFunction(sideSettled, null, { timeout: 30_000 })
      await page.waitForTimeout(200) // the strip re-measures its width
      const a = await page.evaluate(lanesAudit)
      const row = await page.locator('.view-birthform .sens-axis').evaluate((el) => ({
        names: [...el.querySelectorAll(':scope > span')].map((s) => `${s.textContent}@${s.style.gridRow}`),
        labels: [...el.querySelectorAll('text.tt.c')].map((t) => `${t.textContent}@${t.getAttribute('y')}`),
        win: [...el.querySelectorAll('text.tt:not(.c)')].map((t) => t.textContent),
        winY: [...new Set([...el.querySelectorAll('text.tt:not(.c)')].map((t) => Number(t.getAttribute('y'))))],
      }))
      const line0 = row.winY.length === 1 ? row.winY[0] - 18 : null
      ctx.check(
        a.overlaps.length === 0 && a.crossings.length === 0 && a.tails.length === 0 && a.heads.length === 0 && a.stubs === 0 && a.bare.length === 0 && line0 !== null && row.labels.join() === `06:49:28@${line0}` && row.names.join() === 'D9 changes@1,window@2' && row.win.join() === '06:40,06:45,06:50' && a.ends.join() === '06:40,06:45,06:50',
        `1980-03-15 06:45 Chennai ±5 min at ${w}: change labels ${row.labels.join(' ')} (line 0: baseline ${line0}, one 18 px line over the window row's ${row.winY.join('/')}), row names ${row.names.join(' ')}, window row ${row.win.join(' ')}; overlaps ${a.overlaps.join(', ') || 'none'}, crossings ${a.crossings.join(', ') || 'none'}, tails ${a.tails.join('; ') || 'all 2 px'}, unnamed stretches ${a.bare.join('; ') || 'none'}`,
      )
    }
    await setWindow(ctx, 1440, 900)
    await page.waitForFunction(sideSettled, null, { timeout: 30_000 })
    // The window is the Settings default, not an uncertainty the chart records: the header and the sentence say so
    // (item 3). The engine warns of the D9 and D10 lagnas (VARGA_LAGNA_UNSTABLE: "D9 4 min 28 s after, D10 1 min 10 s
    // after"); the caution names both as the banner does, in its order and its format (cross-screen review: it said
    // "only 1.1 min from a D10 boundary and 4.4 min from a D9 boundary"). The compute step holds it to the banner.
    const sens80 = await page.evaluate(() => {
      const sec = document.querySelector('.view-birthform .bf-side section[aria-labelledby="bf-sens-h"]')
      const text = (sel) => (sec?.querySelector(sel)?.textContent ?? '').replace(/\s+/g, ' ').trim()
      return { note: text('#bf-sens-h .h-note'), say: text('.sens-say'), caution: text('.bf-callout .txt') }
    })
    ctx.check(
      sens80.note === '±5 min window · from Settings' &&
        sens80.say.startsWith('Within the assumed ±5 min ') &&
        sens80.caution === 'Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 4 min 28 s after the recorded time and the D10 Lagna 1 min 10 s after.',
      `1980 Sensitivity at the Settings default: header "${sens80.note}", sentence "${sens80.say}", caution "${sens80.caution}"`,
    )
    caution1980 = sens80.caution
    await ctx.shot('birth-form-filled')
    await ctx.verifyNoDevStrings('birth form')
    await ctx.verifyNoClipping('birth form')
    await ctx.verifyTypeAudit('birth form')
    await ctx.verifyFonts('birth form')
    await ctx.verifyHitTargets('birth form')
  })

  await ctx.step('compute', async () => {
    const before = await page.evaluate(async () => (await window.jyotish.listCharts()).value.length)
    await page.getByRole('button', { name: /^Create chart/ }).click()
    // Indian historical-time prompt (astro-core §4.5) only applies before 1956; keep the zone offset if it shows.
    const keep = page.getByRole('button', { name: /^Keep / })
    await Promise.race([page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor(), keep.waitFor().then(() => keep.click())])
    await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
    await page.waitForSelector('figure.chart[data-varga="D1"] svg')
    ctx.check((await page.locator(SHEET).count()) === 0, 'Create closes the sheet')
    const meta = await page.locator('.chart-meta').textContent()
    ctx.check(/1980-03-15/.test(meta ?? '') && /06:45:00/.test(meta ?? ''), `chart header shows the birth time: ${meta?.slice(0, 80)}`)
    // The chart's banner and the sheet's caution say the same boundaries the same way (cross-screen review: the sheet
    // said "4.4 min from a D9 boundary" where the banner says "D9 4 min 28 s after"). The chart records no uncertainty,
    // so the ±5 min is the Settings default and the engine's banner says "assumed" (astro-core §1.4.8: W names an
    // uncertainty from Settings so), as the sheet's sentence does ("Within the assumed ±5 min").
    const bannerItem = page.locator('.wbanner li', { hasText: 'Varga Lagna changes' })
    const bannerText = (await bannerItem.count()) === 1 ? ((await bannerItem.textContent()) ?? '').replace(/\s+/g, ' ').trim() : ''
    ctx.check(
      bannerText === 'Varga Lagna changes within the assumed ±5 min birth-time uncertainty: D9 4 min 28 s after, D10 1 min 10 s after' &&
        JSON.stringify(cautionBoundaries(caution1980)) === JSON.stringify(bannerBoundaries(bannerText)),
      `the banner "${bannerText}" and the sheet's caution "${caution1980}" name the same boundaries the same way`,
    )
    const after = await page.evaluate(async () => (await window.jyotish.listCharts()).value.map((c) => c.name))
    ctx.check(after.length === before + 1 && after.includes(INPUT.name), `Create saved the chart to the library (${before} -> ${after.length})`)
    ctx.engine = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
      const place = places.value.find((p) => p.name === 'Chennai')
      const r = await api.computeChart({
        input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' },
        settings: s.value.calc,
      })
      if (!r.ok) throw new Error(r.error.message)
      return { lagna: r.value.lagna, bodies: r.value.bodies, vargas: { charts: r.value.vargas.charts }, time: r.value.time, sav: r.value.ashtakavarga.sav }
    })
    const engine = ctx.engine
    ctx.check(engine.time.offsetMinutes === 330, `engine resolved Asia/Kolkata to +05:30 (${engine.time.offsetMinutes} min)`)
    console.log(`    engine: lagna ${SIGN_EN[engine.lagna.sign]} ${engine.lagna.degInSign.toFixed(4)}°; ` + POINTS.slice(1).map((p) => `${p} ${SIGN_EN[engine.bodies[p].sign].slice(0, 3)} ${engine.bodies[p].degInSign.toFixed(2)}`).join(', '))
  })

  await ctx.step('intake: the Live preview’s D1 is the engine’s and whole, at DPR 2 and at DPR 1 (1440, 1280)', async () => {
    // INT-R w2a item 9: the intake preview's chart was never checked against the engine nor drawn at DPR 1, where the
    // 10 px floor (SCOPE I4) leaves the least room. The edit sheet of the chart just created previews that very chart,
    // so `ctx.engine` (above) is its engine result; the D1 under the sheet is the same chart.
    const editSheet = page.getByRole('dialog', { name: 'Edit birth data' })
    const preview = (dpr) => page.waitForFunction((d) => window.devicePixelRatio === d && Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'intake-preview' && c.dpr === d), dpr, { timeout: 15_000 })
    await page.locator('.chart-header .hchip.edit').click()
    await editSheet.waitFor()
    await preview(2)
    await page.waitForTimeout(300)
    await ctx.verifyCharts('intake preview, 1440 × 900, DPR 2')
    const cdp = await page.context().newCDPSession(page)
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h, 1)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
        await preview(1)
        await page.waitForTimeout(300)
        const tag = `intake preview, ${w} × ${h}, DPR 1`
        await ctx.verifyCharts(tag)
        await ctx.verifyNoOverflow(tag)
        await ctx.verifyNoClipping(tag)
        // Updated (INT-R w2a f2): the shot is the DPR 1 render (captured through the session that holds the override):
        // one PNG pixel per CSS pixel, not the 2x raster Playwright's own capture made.
        const css = await page.locator(SHEET).boundingBox()
        const png = await ctx.shot(`intake-preview-dpr1-${w}x${h}`, page.locator(SHEET), { cdp })
        ctx.check(Math.abs(png.width - css.width) <= 1 && Math.abs(png.height - css.height) <= 1, `${tag}: the shot is a 1x render, ${png.width} × ${png.height} px for the ${css.width} × ${css.height} CSS px sheet`)
        await cdp.send('Emulation.clearDeviceMetricsOverride')
      }
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
      await setWindow(ctx, 1440, 900, 1)
    }
    await editSheet.getByRole('button', { name: /^Cancel/ }).click()
    await editSheet.waitFor({ state: 'detached' })
  })

  // QA W2A item 3: the preview drew the e2e chart's East D1 at 204 with Ma and Sa in a "+2" chip. A chart not whole at
  // 204 is drawn at the first rung of PREVIEW_EDGES where it is (model/intakeView; test/ui/intakeView.preview.test.ts),
  // its values under it; the e2e chart's East D1 is such a chart at DPR 1 and 2.
  await ctx.step('intake: a Live preview D1 not whole at 204 is drawn larger, every graha whole (East, DPR 2 and 1)', async () => {
    const { styleWas, themeWas } = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return { styleWas: d.chartStyle, themeWas: d.theme }
    })
    await ctx.setStyle('East')
    const editSheet = page.getByRole('dialog', { name: 'Edit birth data' })
    const preview = (dpr) => page.waitForFunction((d) => window.devicePixelRatio === d && Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'intake-preview' && c.dpr === d && c.style === 'east'), dpr, { timeout: 15_000 })
    await page.locator('.chart-header .hchip.edit').click()
    await editSheet.waitFor()
    const cdp = await page.context().newCDPSession(page)
    const fitCheck = async (tag) => {
      const f = await page.evaluate(previewFit)
      ctx.check(
        f.n === 1 && f.style === 'east' && f.fit === true && f.whole === true && f.problems.length === 0 && f.s > 204 && f.place === 'under' && Math.abs(f.picW - (f.s + 2)) <= 0.01 && Math.abs(f.svgW - (f.s + 2)) <= 0.01,
        `${tag}: the e2e chart's East D1 (not whole at 204) is drawn at s = ${f.s}, judged there (fit ${f.fit}) and whole (${f.whole})${f.problems.length ? `: ${f.problems.join('; ')}` : ''}, its values ${f.place} it; the picture's box ${f.picW} = the drawing's ${f.svgW} = s + 2 (${f.n} preview chart(s))`,
      )
      // Under the grown chart the values take two columns, each value one line, so the strip's window row stays above
      // the side's bottom fade at rest (QA W2A item 7: with one list of seven it sat under the fade at 1440 × 900).
      const g = await page.evaluate(grownFold)
      const wraps = await page.evaluate(kvWraps)
      ctx.check(
        g.cols === 2 && g.lists === 2 && wraps.length === 0 && g.scrollTop === 0 && g.winBottom !== null && g.winBottom <= g.fadeTop,
        `${tag}: the values under the grown chart in ${g.cols} columns, none wraps (${JSON.stringify(wraps)}); at rest the Sensitivity window row ends at ${g.winBottom} px, the bottom fade starts at ${g.fadeTop} px (the column scrolls ${g.overflow} px more)`,
      )
    }
    try {
      await preview(2)
      await page.waitForTimeout(300)
      await fitCheck('1440 × 900, DPR 2')
      await ctx.verifyCharts('intake preview, East, 1440 × 900, DPR 2')
      await ctx.shot('intake-preview-east-dpr2', page.locator(SHEET))
      // the grown preview in dark too (the DPR 1 shots below)
      await editSheet.getByRole('button', { name: /^Cancel/ }).click()
      await editSheet.waitFor({ state: 'detached' })
      await ctx.setTheme('parchment-dark')
      await page.locator('.chart-header .hchip.edit').click()
      await editSheet.waitFor()
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h, 1)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
        await preview(1)
        await page.waitForTimeout(300)
        const tag = `intake preview, East, ${w} × ${h}, DPR 1`
        await fitCheck(tag)
        await ctx.verifyCharts(tag)
        await ctx.verifyNoOverflow(tag)
        await ctx.verifyNoClipping(tag)
        const css = await page.locator(SHEET).boundingBox()
        const png = await ctx.shot(`intake-preview-east-dpr1-${w}x${h}-dark`, page.locator(SHEET), { cdp })
        ctx.check(Math.abs(png.width - css.width) <= 1 && Math.abs(png.height - css.height) <= 1, `${tag}: the shot is a 1x render, ${png.width} × ${png.height} px for the ${css.width} × ${css.height} CSS px sheet`)
        await cdp.send('Emulation.clearDeviceMetricsOverride')
      }
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
      await setWindow(ctx, 1440, 900, 1)
    }
    await editSheet.getByRole('button', { name: /^Cancel/ }).click()
    await editSheet.waitFor({ state: 'detached' })
    await ctx.setTheme(themeWas)
    await ctx.setStyle(styleWas === 'north' ? 'North' : styleWas === 'east' ? 'East' : 'South')
  })

  await ctx.step('intake: beyond the polar rule (E12-X-W01, Tromsø 2024-06-01 12:00 ±15 min)', async () => {
    await openNew(page)
    // Create ended the last draft: the sheet opens empty (Clear shows only when there is something to clear).
    ctx.check((await page.locator('#bf-name').inputValue()) === '' && (await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).count()) === 0, 'after Create, a new sheet opens empty')
    await page.locator('#bf-name').fill('E2E Tromsø polar')
    await page.locator('#bf-date').fill('1 Jun 2024')
    await page.locator('#bf-time').fill('12:00')
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: '±15 min', exact: true }).click()
    const place = page.locator('#bf-place-input')
    await place.click()
    // Pasted coordinates are named by the nearest place, never as if they were its own point (item 17): the echo says
    // `near Chennai, Tamil Nadu, India (1 km)`.
    await place.fill('13.0827, 80.2707')
    // 'Use …' names the nearest place once the lookup returns ("Looking up the nearest place…" before it).
    await page.locator('#bf-place-list [role="option"]').filter({ hasText: /Nearest place / }).first().waitFor()
    await place.press('Enter')
    await page.waitForFunction(() => /^near /.test((document.querySelector('#bf-place-echo')?.textContent ?? '').trim()), null, { timeout: 5_000 }).catch(() => undefined)
    const nearEcho = (await page.locator('#bf-place-echo').innerText()).replace(/\s+/g, ' ').trim()
    ctx.check(/^near Chennai, Tamil Nadu, India \(1 km\) · Asia\/Kolkata · 13°04′N 80°16′E$/.test(nearEcho), `pasted "13.0827, 80.2707": the place echo "${nearEcho}"`)
    await place.fill('')
    /** A result row's elevation cell: its text, clear of the region line beside it, whole, inside the row. */
    const elevOf = (row) =>
      row.evaluate((o) => {
        const e = o.querySelector('.co.elev')
        const sub = o.querySelector('.sub')?.getBoundingClientRect()
        const b = e?.getBoundingClientRect()
        return { text: e?.textContent ?? '', clear: !!b && !!sub && sub.right <= b.left, fits: !!e && e.scrollWidth <= e.clientWidth, inRow: !!b && b.right <= o.getBoundingClientRect().right }
      })
    // A place below sea level (Baku: GeoNames −23 m) is written with the app's minus sign, U+2212, never the ASCII
    // hyphen (model/format elevationText, as every negative the app writes).
    await place.pressSequentially('Baku', { delay: 30 })
    const baku = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Baku' }).filter({ hasText: 'Azerbaijan' }).first()
    await baku.waitFor()
    const bakuRow = await elevOf(baku)
    ctx.check(bakuRow.text === '−23 m' && bakuRow.clear && bakuRow.fits && bakuRow.inRow, `Baku's result row: "${bakuRow.text}" (U+2212 ${bakuRow.text.startsWith('−')}; clear of the region line ${bakuRow.clear}, whole ${bakuRow.fits}, inside the row ${bakuRow.inRow})`)
    await ctx.shot('intake-place-below-sea-level', page.locator('#bf-place-list'))
    await place.fill('')
    await place.pressSequentially('Tromsø', { delay: 30 })
    // The gazetteer has no elevation for Tromsø: its result row says so (never "0 m"), in the row's own column, clear
    // of the region line beside it (item 1).
    const tromso = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Tromsø' }).first()
    await tromso.waitFor()
    const elevRow = await elevOf(tromso)
    ctx.check(elevRow.text === 'elevation unknown' && elevRow.clear && elevRow.fits && elevRow.inRow, `Tromsø's result row: "${elevRow.text}" (clear of the region line ${elevRow.clear}, whole ${elevRow.fits}, inside the row ${elevRow.inRow})`)
    await ctx.shot('intake-place-elevation-unknown', page.locator('#bf-place-list'))
    await tromso.click()
    await page.waitForFunction(sideSettled, 'Lagna stability windows are not computed', { timeout: 30_000 })
    const eng = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const place = (await api.searchPlaces({ query: 'Tromsø', limit: 5 })).value.find((p) => p.name === 'Tromsø')
      const input = { name: 'x', dateTime: { year: 2024, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone', timeAccuracyMin: 15 }
      const c = await api.computeChart({ input, settings: s.value.calc, opts: { sensitivity: true } })
      if (!c.ok) throw new Error(c.error.message)
      const sn = c.value.sensitivity
      const fact = (k) => sn.facts.find((f) => f.fact === k) ?? null
      return {
        lat: place.lat,
        lagnaComputed: sn.lagnaComputed,
        facts: sn.facts.map((f) => f.fact),
        nak: fact('moonNakshatra'),
        pada: fact('moonPada'),
        polar: c.value.warnings.filter((w) => w.code === 'SENSITIVITY_LAGNA_POLAR').map((w) => w.severity),
        elevation: place.elevation,
      }
    })
    const say = (await page.locator('.view-birthform .sens-say').innerText()).replace(/\s+/g, ' ')
    const caution = (await page.locator('.view-birthform .bf-side .bf-callout').innerText()).replace(/\s+/g, ' ')
    const lanes = await page.locator('.view-birthform .sens .sens-row > span').allInnerTexts()
    const moon = eng.nak && eng.pada?.status === 'stable' && eng.nak.status === 'stable' ? `the Moon’s nakṣatra (${NAKSHATRA[eng.nak.value]} ${(eng.pada.value % 4) + 1}) holds.` : null
    ctx.check(
      eng.lagnaComputed === false && !eng.facts.includes('lagna') && eng.polar.join() === 'info' && say.startsWith('Lagna stability windows are not computed this close to the pole. Within ±15 min ') && (moon === null || say.endsWith(moon)),
      `engine (Tromsø ${eng.lat}° N): lagnaComputed ${eng.lagnaComputed}, facts ${eng.facts.join(', ')}, SENSITIVITY_LAGNA_POLAR ${eng.polar.join()}; the sentence: "${say}"`,
    )
    ctx.check(
      caution === 'Read the Lagna and every varga with caution until the time is confirmed — this close to the pole the Lagna can move backwards or jump.' && !lanes.some((l) => /lagna/i.test(l)),
      `the polar caution: "${caution}"; strip lanes ${lanes.join(', ')}`,
    )
    await ctx.shot('intake-polar-side', page.locator('.view-birthform .bf-side'))
    // Tromsø's mean time is 44 min 11 s behind CEST: the gap is long, and the note starts the next line, whole, without
    // its dot (it dropped out of the one-line row before), so the row always says the mean time is for reference only.
    const lmtPolar = await page.evaluate(lmtRowAudit)
    ctx.check(
      lmtPolar !== null && /^\+01:15:\d\d \d+ min \d+ s behind CEST · reference only$/.test(lmtPolar.text) && lmtPolar.ref && lmtPolar.dot && lmtPolar.allWhole && lmtPolar.lines <= 2,
      `Tromsø's LMT row keeps its note: ${JSON.stringify(lmtPolar)}`,
    )
    // The gazetteer has no elevation for Tromsø: the sheet says it is unknown, never a measured "0 m" (item 1).
    const coords = await page.evaluate(() => {
      const dt = [...document.querySelectorAll('.view-birthform .resolved dt')].find((d) => d.textContent === 'Coordinates')
      return dt?.nextElementSibling?.textContent.replace(/\s+/g, ' ').trim() ?? ''
    })
    const more = page.locator(SHEET).getByRole('button', { name: 'Coordinates, zone and clock' })
    if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
    const elevField = await page.locator('#bf-elev').inputValue()
    const elevEcho = (await page.locator('#bf-elev-echo').innerText()).replace(/\s+/g, ' ').trim()
    ctx.check(
      eng.elevation === null && /elevation unknown$/.test(coords) && !/\b0\s?m\b/.test(coords) && elevField === '' && elevEcho === 'unknown for this place: sea level used',
      `Tromsø (gazetteer elevation ${eng.elevation}): Resolved "${coords}"; the elevation field "${elevField}", its echo "${elevEcho}"`,
    )
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    await page.locator(SHEET).getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
  })

  await ctx.step('intake in a fresh profile: tab stops, Esc and the draft, no chart tab open, the plain place field', async () => {
    // A fresh profile of its own (the main run keeps its tabs for the later steps): Home and the sample, then Home alone.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-notabs-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const a = await electron.launch({
      ...(PACKAGED ? { executablePath: PACKAGED } : {}),
      args: PACKAGED ? [`--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES] : [ctx.APP_DIR, `--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES],
      cwd: ctx.APP_DIR,
      env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
      timeout: 60_000,
    })
    try {
      const p = await a.firstWindow()
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      if (await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
        await style.getByRole('button', { name: /^North Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      const list = p.getByRole('tablist', { name: 'Open charts' })
      const names = async () => (await list.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))).join(' | ')
      const sample = list.getByRole('tab', { name: 'Delhi 2000 (sample)' })
      await sample.waitFor({ timeout: 30_000 })

      // What shell.mjs checked of the intake before it became a modal sheet (I2), as it now is: the tablist keeps one
      // tab stop under the sheet; Esc in a field closes it and keeps the draft (a new chart is never discarded); a tab
      // closed while the sheet is closed leaves the draft alone; Clear ends it.
      const sheet = p.getByRole('dialog', { name: 'New chart' })
      await p.getByRole('button', { name: 'New chart' }).first().click()
      await sheet.waitFor()
      await p.locator('#bf-name').fill('E2E typed, not saved')
      const stops = await list.getByRole('tab').evaluateAll((ts) => ts.filter((t) => t.tabIndex === 0).length)
      ctx.check(stops === 1 && (await names()) === 'Home | Delhi 2000 (sample)', `with the sheet open, the chart tablist (${await names()}) has one tab stop (${stops})`)
      await p.locator('#bf-name').focus()
      await p.keyboard.press('Escape')
      const escClosed = await sheet.waitFor({ state: 'detached', timeout: 3_000 }).then(() => true, () => false)
      ctx.check(escClosed && (await p.getByRole('dialog').count()) === 0, 'Esc in a field of the new-chart sheet closes it without asking (a new chart keeps its draft)')
      await sample.focus()
      await p.keyboard.press('Delete')
      await sample.waitFor({ state: 'detached' })
      const left = await list.getByRole('tab').count()
      await p.getByRole('button', { name: 'New chart' }).first().click()
      await sheet.waitFor()
      ctx.check((await p.locator('#bf-name').inputValue()) === 'E2E typed, not saved' && (await names()) === 'Home', `closing a tab while the sheet is closed keeps its draft (tabs: ${await names()})`)
      await sheet.getByRole('button', { name: 'Clear', exact: true }).click()
      ctx.check((await p.locator('#bf-name').inputValue()) === '', 'Clear empties the sheet and ends its draft')
      const head = (await p.locator(SHEET).locator('.bf-head').innerText()).replace(/\s+/g, ' ')
      const cancel = await p.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).count()
      await p.locator('#bf-name').fill('E2E no tabs')
      await p.keyboard.press('Escape')
      const closed = await p
        .locator(SHEET)
        .waitFor({ state: 'detached', timeout: 3_000 })
        .then(() => true)
        .catch(() => false)
      await p.getByRole('button', { name: 'New chart' }).first().click()
      await p.locator(SHEET).waitFor()
      const kept = await p.locator('#bf-name').inputValue()
      await p.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
      const again = await p
        .locator(SHEET)
        .waitFor({ state: 'detached', timeout: 3_000 })
        .then(() => true)
        .catch(() => false)
      ctx.check(
        left === 1 && /Draft kept if you close/.test(head) && cancel === 1 && closed && kept === 'E2E no tabs' && again && (await p.locator('.view-library').count()) === 1,
        `Home alone (${left} tab): the sheet offers Cancel and Esc ("${head}"); Esc closed it (${closed}) back to Home, the draft came back ("${kept}"), Cancel closes it too (${again})`,
      )

      // The plain place field (PlaceSearch), here Today's home place in a profile with no home place and no chart: its
      // placeholder offers coordinates; a search with no match says so truthfully (there is no coordinates field under
      // it); pasted coordinates offer 'Use …' with the nearest gazetteer place's zone, and Enter takes them.
      const home = p.locator('#today-home-input')
      await home.waitFor({ timeout: 10_000 })
      const hint = await home.getAttribute('placeholder')
      await home.click()
      await home.pressSequentially('Zzqxvb', { delay: 20 })
      const none = p.locator('.today .combo [role="status"]')
      await none.waitFor({ timeout: 5_000 })
      const noneText = (await none.innerText()).trim()
      ctx.check(
        hint === 'Type a city, or paste coordinates…' && noneText === 'No place in the offline gazetteer matches ‘Zzqxvb’. Coordinates can be pasted instead, e.g. 13.08, 80.27.' && (await p.locator('#today-home-list').count()) === 0,
        `placeholder "${hint}"; no match: "${noneText}"`,
      )
      await home.fill('13.0827, 80.2707')
      const use = p.locator('#today-home-opt-0')
      // The option is live (selectable, active) once the nearest place has come back.
      await p.waitForFunction(() => document.querySelector('#today-home-opt-0')?.getAttribute('aria-selected') === 'true', null, { timeout: 5_000 }).catch(() => undefined)
      const useText = (await use.innerText()).replace(/\s+/g, ' ').trim()
      const useActive = (await home.getAttribute('aria-activedescendant')) === 'today-home-opt-0' && (await use.getAttribute('aria-selected')) === 'true'
      ctx.check(/^Use 13°04′57″N 80°16′14″E Nearest place Chennai · (under 1|\d+) km · Asia\/Kolkata$/.test(useText) && useActive, `pasted "13.0827, 80.2707": "${useText}" (active ${useActive})`)
      await ctx.shot('placesearch-coordinates', p.locator('.today'))
      await p.keyboard.press('Enter')
      let homeSet = null
      for (let i = 0; i < 50 && homeSet === null; i++) {
        homeSet = await p.evaluate(async () => (await window.jyotish.getSettings()).value.display.home?.place ?? null)
        if (homeSet === null) await p.waitForTimeout(100)
      }
      ctx.check(homeSet !== null && homeSet.name === 'Chennai' && homeSet.tz === 'Asia/Kolkata' && Math.abs(homeSet.lat - 13.0827) < 1e-9 && Math.abs(homeSet.lon - 80.2707) < 1e-9, `Enter sets the home place from the coordinates: ${JSON.stringify(homeSet)}`)
      ctx.check(errors.length === 0, `no page errors in the no-tabs instance${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
    } finally {
      await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })

  await ctx.step('intake: Expand opens the chart\'s tab at the press (its chart held, its other sections disabled, then landing with nothing of the shell moved), then on its Overview with the Sandhi Ladder open and the focus inside it (Create, Update, Save as new); closed while held, it opens nothing; an exact time’s head ends flush', async () => {
    // IN-sandhi §2 and §11, INSTRUMENTS-PORT §6.4 ("open from the intake Expand"); U3 §3.1 Sensitivity (the head names
    // the window, `exact time` for none, which draws no strip and no Expand). A fresh profile of its own, so the main
    // run's tabs stay as the later steps read them.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-expand-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const a = await electron.launch({
      ...(PACKAGED ? { executablePath: PACKAGED } : {}),
      args: PACKAGED ? [`--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES] : [ctx.APP_DIR, `--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES],
      cwd: ctx.APP_DIR,
      env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
      timeout: 60_000,
    })
    try {
      const p = await a.firstWindow()
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      if (await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
        await style.getByRole('button', { name: /^North Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      await p.getByRole('button', { name: 'New chart' }).first().click()
      await p.locator(SHEET).waitFor()
      await p.locator('#bf-name').fill('E2E Expand')
      await p.locator('#bf-date').fill('15 mar 1980')
      await p.locator('#bf-time').fill('6:45 am')
      const place = p.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Chennai', { delay: 30 })
      const opt = p.locator('#bf-place-list [role="option"]').filter({ hasText: 'Chennai' }).first()
      await opt.waitFor()
      await opt.click()
      const unc = p.getByRole('radiogroup', { name: 'Birth-time uncertainty' })
      /** Each side heading's note: its text and right edge, and whether the section draws Expand (and its left edge). */
      const heads = () =>
        [...document.querySelectorAll('.view-birthform .bf-side .side-sec > h4')].map((h) => {
          const note = h.querySelector('.h-note')
          const btn = h.parentElement?.querySelector(':scope > .btn.small')
          return { id: h.id, note: (note?.textContent ?? '').replace(/\s+/g, ' '), right: note ? Math.round(note.getBoundingClientRect().right * 100) / 100 : null, expand: btn ? Math.round(btn.getBoundingClientRect().left * 100) / 100 : null }
        })
      // an exact time: no Expand, so the Sensitivity note ends where the Resolved and Live preview notes end
      await unc.getByRole('radio', { name: 'exact', exact: true }).click()
      await p.waitForFunction(sideSettled, null, { timeout: 30_000 })
      await p.waitForFunction(() => document.querySelector('#bf-sens-h .h-note')?.textContent === 'exact time', null, { timeout: 10_000 })
      const exact = await p.evaluate(heads)
      const sens0 = exact.find((h) => h.id === 'bf-sens-h')
      const others = exact.filter((h) => h.id !== 'bf-sens-h' && h.right !== null)
      ctx.check(
        sens0?.note === 'exact time' && sens0.expand === null && others.length >= 2 && others.every((h) => h.right === sens0.right),
        `an exact time: the Sensitivity head's note "${sens0?.note}" ends at ${sens0?.right} with no Expand (${sens0?.expand}); the other notes end at ${others.map((h) => `${h.id} ${h.right}`).join(', ')}`,
      )
      // ±15 min: the strip and Expand; the note stops short of the button
      await unc.getByRole('radio', { name: '±15 min', exact: true }).click()
      await p.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
      const win = (await p.evaluate(heads)).find((h) => h.id === 'bf-sens-h')
      ctx.check(win?.expand !== null && win?.right !== null && win.right <= win.expand - 8, `±15 min: the Sensitivity note ends at ${win?.right}, 8 px or more before Expand at ${win?.expand}`)
      // SCOPE C134 (U3 §1 The opening tab): while the Sensitivity section is stale, Expand is aria-disabled, titled with
      // why, and a press says why and opens nothing. Backspace after "6:45" leaves "6:4 am", which does not read: for its
      // 1 s pause the side holds the last strip, dimmed. The press is a click in the page, which leaves the focus in the
      // field, so the section stays stale through it.
      const WAIT = 'Expand waits for the sensitivity of the birth data as entered'
      const timeField = p.locator('#bf-time')
      await timeField.click()
      await timeField.evaluate((el) => el.setSelectionRange(4, 4))
      await p.keyboard.press('Backspace')
      const stale = await p.evaluate(async () => {
        const btn = () => document.querySelector('.view-birthform .sens-sec > .btn.small')
        // drawn as disabled too: no pointer (birthform.css, the land pass)
        const at = { value: document.querySelector('#bf-time')?.value ?? null, stale: !!btn()?.closest('.side-sec.stale'), off: btn()?.getAttribute('aria-disabled') ?? null, title: btn()?.getAttribute('title') ?? null, cursor: btn() ? getComputedStyle(btn()).cursor : null }
        btn()?.click()
        await new Promise((r) => setTimeout(r, 450))
        return {
          ...at,
          said: document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent.trim() ?? '',
          sheet: !!document.querySelector('.view-birthform .bf-sheet'),
          opening: document.querySelectorAll('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-busy="true"]').length,
        }
      })
      await timeField.pressSequentially('5')
      await p.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
      const fresh = await p.evaluate(() => {
        const b = document.querySelector('.view-birthform .sens-sec > .btn.small')
        return { value: document.querySelector('#bf-time')?.value ?? null, off: b?.getAttribute('aria-disabled') ?? null, title: b?.getAttribute('title') ?? null }
      })
      await timeField.evaluate((el) => el.setSelectionRange(4, 4))
      await p.keyboard.press('Backspace')
      await ctx.shot('intake-expand-stale', p.locator('.view-birthform .bf-side'), { page: p, toasts: true })
      await timeField.pressSequentially('5')
      await p.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
      ctx.check(
        stale.value === '6:4 am' && stale.stale && stale.off === 'true' && stale.cursor === 'default' && stale.title === WAIT && stale.said === WAIT && stale.sheet && stale.opening === 0 && fresh.value === '6:45 am' && fresh.off === null && fresh.title === 'Open the Sandhi Ladder on the Overview',
        `Expand on a stale Sensitivity section (C134): the time "${stale.value}", the section ${stale.stale ? 'stale' : 'not stale'}, Expand aria-disabled ${stale.off} (cursor ${stale.cursor}) titled "${stale.title}"; a press says "${stale.said}", the sheet ${stale.sheet ? 'stays open' : 'closed'}, ${stale.opening} tabs opening; caught up ("${fresh.value}"), Expand aria-disabled ${fresh.off} titled "${fresh.title}"`,
      )

      /** After an Expand: the Overview shows the Sandhi Ladder, and the focus is inside the card. */
      const landed = async (what, name) => {
        await p.locator(SHEET).waitFor({ state: 'detached', timeout: 30_000 })
        await p.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 30_000 })
        const ok = await p
          .waitForFunction(
            () => {
              const card = document.querySelector('.view-overview [data-inst="sandhi"]')
              return !!card && card.getClientRects().length > 0 && card.contains(document.activeElement)
            },
            null,
            { timeout: 15_000 },
          )
          .then(() => true, () => false)
        const s = await p.evaluate(() => {
          const el = document.activeElement
          return {
            focus: el ? `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? ` "${el.getAttribute('aria-label')}"` : ''}${el.closest('[data-inst]') ? ` in ${el.closest('[data-inst]').getAttribute('data-inst')}` : ''}` : 'none',
            view: document.querySelector('.viewbar [role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? '?',
            tab: document.querySelector('[role="tablist"][aria-label="Open charts"] [aria-selected="true"]')?.getAttribute('aria-label') ?? '?',
          }
        })
        // the view tab's text is its digit badge and its name (`1Overview`)
        ctx.check(ok && /^\d?Overview$/.test(s.view) && s.tab.startsWith(`${name},`), `${what}: tab "${s.tab}" on ${s.view}, the Sandhi Ladder ${ok ? 'open with the focus inside it' : 'not open with the focus inside it'} (${s.focus})`)
      }
      /** Leave the Overview's Sandhi state: close the card and go to the Vargas view, so an Expand has it all to do. */
      const away = async () => {
        await p.getByRole('button', { name: 'Close Sandhi Ladder' }).first().click()
        await p.locator('[data-inst="sandhi"]').waitFor({ state: 'detached', timeout: 10_000 })
        await p.locator('.viewbar [role="tablist"][aria-label="Workspace"]').getByRole('tab', { name: /^Vargas/ }).click()
        await p.locator('.view-vargas').first().waitFor()
      }
      const expand = () => p.getByRole('button', { name: 'Expand to the Sandhi Ladder' }).click()
      // Create. The tab opens at the press (SCOPE C106, C129; U3 §1 The opening tab), its chart's computation and save the
      // kit's view request `the chart`, held here (`__verify.cache.hold`) so the opening state stands to be read and shot
      const t0 = await p.evaluate(() => {
        window.__verify.cache.hold('the chart')
        return performance.now()
      })
      await expand()
      await p.locator(SHEET).waitFor({ state: 'detached', timeout: 10_000 })
      await p.locator('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"][aria-busy="true"]').waitFor({ timeout: 10_000 })
      // (the check below says whether the pending card is drawn)
      await p.locator('.tab-panel[aria-busy="true"] [data-pending="the chart"]').waitFor({ timeout: 10_000 }).catch(() => undefined)
      const op = await p.evaluate(
        (at) => {
          const BOX = (sel) => {
            const r = document.querySelector(sel)?.getBoundingClientRect()
            return r ? [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(',') : null
          }
          const tab = document.querySelector('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"]')
          return {
            tab: tab?.getAttribute('aria-label') ?? null,
            desc: document.getElementById(tab?.getAttribute('aria-describedby') ?? '')?.textContent ?? null,
            // the intake's preview of the same instant draws the landed chart's meta and banner meanwhile
            meta: tab?.querySelector('.tab-meta')?.textContent ?? null,
            banner: document.querySelector('.chead .wbanner')?.textContent ?? null,
            name: document.querySelector('.chead .chart-name')?.textContent ?? null,
            sub: document.querySelector('.chead .chart-header .sub')?.textContent ?? null,
            view: document.querySelector('.viewbar [role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? null,
            busy: !!document.querySelector('.tab-panel[aria-busy="true"]')?.getClientRects().length,
            // the Overview drawn from the press (C129; shell/TabContent): its canvas held, the card's one pending area
            pending: !!document.querySelector('.tab-panel[aria-busy="true"] .view-overview.ov-pending[aria-busy="true"] [data-inst="sandhi"] [data-pending="the chart"]')?.getClientRects().length,
            // the view bar's sections the opening tab cannot show yet (U3 §1: all but the Overview, aria-disabled)
            off: [...document.querySelectorAll('.viewbar [role="tablist"][aria-label="Workspace"] [role="tab"]')].map((t) => `${t.textContent}${t.getAttribute('aria-disabled') === 'true' ? ` off "${t.getAttribute('title')}" ${getComputedStyle(t).color}` : ''}`),
            items: document.querySelectorAll('.status-bar .st').length,
            asked: (window.__verify?.viewRequests ?? []).filter((r) => r.label === 'the chart' && r.at >= at).length,
            head: BOX('.chead'),
            panel: BOX('.tab-panel[aria-busy="true"]'),
            inspector: getComputedStyle(document.querySelector('.main')).gridTemplateColumns,
          }
        },
        t0,
      )
      ctx.check(
        op.tab?.startsWith('E2E Expand,') && !!op.meta && !!op.desc?.endsWith('Computing the chart. Delete closes the tab.') && !!op.banner && op.name === 'E2E Expand' && op.sub === 'Computing…' && /^\d?Overview$/.test(op.view ?? '') && op.busy && op.pending && op.items === 0 && op.asked === 1,
        `Expand opens the new chart's tab at the press, its chart held: tab "${op.tab}" with the preview's meta "${op.meta}" (${op.desc}), header "${op.name}" over "${op.sub}" with the preview's banner "${op.banner}" on ${op.view}, the Overview's panel ${op.busy ? 'busy' : 'not busy'} ${op.pending ? 'with' : 'without'} the Sandhi Ladder's pending card, ${op.items} status items, the view request \`the chart\` sent ${op.asked} times after the press`,
      )
      await ctx.shot('intake-expand-opening', undefined, { page: p, toasts: true })
      // every other section is disabled, titled with why; a press on one says why and the Overview stays
      const offs = op.off.filter((t) => t.includes(' off '))
      // (a click in the page, which leaves the focus where it is for the landing's check below)
      await p.evaluate(() => [...document.querySelectorAll('.viewbar [role="tablist"][aria-label="Workspace"] [role="tab"][aria-disabled="true"]')].find((t) => t.textContent.endsWith('Vargas'))?.click())
      await p.waitForTimeout(400)
      const pressed = await p.evaluate(() => ({
        said: document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent.trim() ?? '',
        view: document.querySelector('.viewbar [role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? null,
      }))
      ctx.check(
        op.off.length >= 2 && offs.length === op.off.length - 1 && /^\d?Overview$/.test(op.off.find((t) => !t.includes(' off ')) ?? '') && offs.every((t) => / off ".+ shows once the chart is computed" /.test(t)) && pressed.said === 'Vargas shows once the chart is computed' && /^\d?Overview$/.test(pressed.view ?? ''),
        `while the tab opens, the view bar's other sections are disabled (${offs.length} of ${op.off.length}: ${offs.slice(0, 2).join('; ')}), and a press on Vargas says "${pressed.said}" and leaves ${pressed.view}`,
      )
      // the last disabled section's digit, its key cap drawn (single keys on), says the same as a press on it (U3 §1)
      const cap = /^(\d)(.+?) off "/.exec(offs.at(-1) ?? '')
      if (cap) await p.keyboard.press(cap[1])
      await p.waitForTimeout(400)
      const keyed = await p.evaluate(() => ({
        said: document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent.trim() ?? '',
        view: document.querySelector('.viewbar [role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent ?? null,
      }))
      ctx.check(
        !!cap && keyed.said === `${cap[2]} shows once the chart is computed` && /^\d?Overview$/.test(keyed.view ?? ''),
        `while the tab opens, the digit ${cap?.[1] ?? '(no key cap drawn)'} of ${cap?.[2] ?? 'the last disabled section'} says "${keyed.said}" and leaves ${keyed.view}`,
      )
      // the landing: every layout shift over the page from the hold's release until the Sandhi Ladder holds the focus
      await p.evaluate(() => {
        const name = (n) => (n ? `${n.localName}${n.getAttribute?.('class') ? `.${n.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}` : 'a node gone')
        window.__e2eShifts = []
        const po = new PerformanceObserver((l) => {
          for (const e of l.getEntries()) for (const src of e.sources ?? []) window.__e2eShifts.push({ name: name(src.node), strip: !!src.node?.closest?.('.app-toolbar'), panel: !!src.node?.closest?.('.tab-panel'), from: `${Math.round(src.previousRect.x)},${Math.round(src.previousRect.y)}`, to: `${Math.round(src.currentRect.x)},${Math.round(src.currentRect.y)}` })
        })
        po.observe({ type: 'layout-shift' })
        window.__e2eShiftsOff = () => po.disconnect()
        window.__verify.cache.hold(null)
      })
      await landed('Create from Expand', 'E2E Expand')
      const after = await p.evaluate(() => {
        const BOX = (sel) => {
          const r = document.querySelector(sel)?.getBoundingClientRect()
          return r ? [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(',') : null
        }
        window.__e2eShiftsOff()
        const tab = document.querySelector('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"]')
        return { off: document.querySelectorAll('.viewbar [role="tablist"][aria-label="Workspace"] [role="tab"][aria-disabled="true"]').length, shifts: window.__e2eShifts, head: BOX('.chead'), panel: BOX('.tab-panel:has(.view-overview)'), inspector: getComputedStyle(document.querySelector('.main')).gridTemplateColumns, meta: tab?.querySelector('.tab-meta')?.textContent ?? null, banner: document.querySelector('.chead .wbanner')?.textContent ?? null }
      })
      // the panel's place and width (its height is the Overview's own)
      const spot = (b) => b?.split(',').slice(0, 3).join(',') ?? null
      // the shell's surfaces (the strip, the header and view bar, the inspector, the time and status bars) are judged; the
      // Overview is drawn in the panel from the press (SCOPE C129, shell/TabContent), so what moves inside it at the
      // landing is its own (S12's switch checks judge it) and is reported here as found
      const said = (list) => list.slice(0, 4).map((x) => `${x.name} ${x.from} → ${x.to}`).join('; ')
      const strip = after.shifts.filter((x) => x.strip)
      const shell = after.shifts.filter((x) => !x.strip && !x.panel)
      const panel = after.shifts.filter((x) => x.panel)
      ctx.check(
        after.head === op.head && spot(after.panel) === spot(op.panel) && after.inspector === op.inspector && after.meta === op.meta && after.banner === op.banner && strip.length + shell.length === 0 && after.off === 0,
        `the opening tab lands with nothing of the shell moved, the tab strip included, and every section enabled (${after.off} disabled): the header ${op.head} → ${after.head}, the Overview's panel at ${spot(op.panel)} → ${spot(after.panel)}, the inspector's column ${op.inspector} → ${after.inspector}, the meta "${op.meta}" → "${after.meta}", the banner ${after.banner === op.banner ? 'the same' : `"${op.banner}" → "${after.banner}"`}, ${strip.length} shifts in the strip${strip.length ? ` (${said(strip)})` : ''} and ${shell.length} elsewhere in the shell${shell.length ? ` (${said(shell)})` : ''}; inside the Overview at the landing, ${panel.length}${panel.length ? ` (${said(panel)})` : ''}`,
      )
      // Update: an edit that keeps the identity (the window ±15 → ±30 min) updates the chart in its own tab
      await away()
      await p.keyboard.press('Meta+e')
      await p.locator(SHEET).waitFor()
      await unc.getByRole('radio', { name: '±30 min', exact: true }).click()
      await p.waitForFunction(sideSettled, 'Within ±30 min', { timeout: 30_000 })
      await expand()
      await landed('Update from Expand', 'E2E Expand')
      // Save as new: a changed name asks, and the new chart opens in a tab of its own
      await away()
      await p.keyboard.press('Meta+e')
      await p.locator(SHEET).waitFor()
      await p.locator('#bf-name').fill('E2E Expand 2')
      await p.waitForFunction(sideSettled, 'Within ±30 min', { timeout: 30_000 })
      await expand()
      const ask = p.getByRole('dialog', { name: /or save a new chart\?$/ })
      await ask.waitFor()
      await ask.getByRole('button', { name: 'Save as new chart' }).click()
      await landed('Save as new from Expand', 'E2E Expand 2')
      // closed while its chart is held (U3 §1 The opening tab): the chart is saved to the library, no tab opens for it,
      // and the chart the next launch opens stays as it was
      const TABS = '[role="tablist"][aria-label="Open charts"] [role="tab"]'
      // (the card closed only: `away`'s Vargas would find the first tab's, hidden)
      await p.getByRole('button', { name: 'Close Sandhi Ladder' }).first().click()
      await p.locator('[data-inst="sandhi"]').waitFor({ state: 'detached', timeout: 10_000 })
      await p.keyboard.press('Meta+e')
      await p.locator(SHEET).waitFor()
      await p.locator('#bf-name').fill('E2E Expand 3')
      await p.waitForFunction(sideSettled, 'Within ±30 min', { timeout: 30_000 })
      const before = await p.evaluate((sel) => {
        window.__verify.cache.hold('the chart')
        return { last: localStorage.getItem('jyotish.ui.lastChartId.v1'), strip: [...document.querySelectorAll(sel)].map((t) => t.getAttribute('aria-label')) }
      }, TABS)
      await expand()
      await ask.waitFor()
      await ask.getByRole('button', { name: 'Save as new chart' }).click()
      const opening = p.locator('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-busy="true"]')
      await opening.waitFor({ timeout: 10_000 })
      await opening.press('Delete')
      await opening.waitFor({ state: 'detached', timeout: 10_000 })
      await p.evaluate(() => window.__verify.cache.hold(null))
      // the landing ran once Home's library lists the chart (it marks the library stale)
      await p.locator('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-label="Home"]').click()
      const listed = await p
        .waitForFunction(() => document.querySelector('.lib-list')?.textContent?.includes('E2E Expand 3') === true, null, { timeout: 15_000 })
        .then(() => true, () => false)
      await p.waitForTimeout(300)
      const shut = await p.evaluate((sel) => ({ last: localStorage.getItem('jyotish.ui.lastChartId.v1'), strip: [...document.querySelectorAll(sel)].map((t) => t.getAttribute('aria-label')) }), TABS)
      ctx.check(
        listed && !!before.last && shut.last === before.last && JSON.stringify(shut.strip) === JSON.stringify(before.strip),
        `an opening tab closed while its chart is held: the chart ${listed ? 'is in the library' : 'is not in the library'}, the strip ${JSON.stringify(shut.strip)} (before ${JSON.stringify(before.strip)}), the next launch's chart ${shut.last === before.last ? 'unchanged' : `${before.last} → ${shut.last}`}`,
      )
      /** A new chart's sheet filled and caught up: `name`, born `date` 06:45 at `city`, ±15 min. */
      const intake = async (name, date, city) => {
        await p.getByRole('button', { name: 'New chart' }).first().click()
        await p.locator(SHEET).waitFor()
        await p.locator('#bf-name').fill(name)
        await p.locator('#bf-date').fill(date)
        await p.locator('#bf-time').fill('6:45 am')
        const where = p.locator('#bf-place-input')
        await where.fill('')
        await where.pressSequentially(city, { delay: 30 })
        const pick = p.locator('#bf-place-list [role="option"]').filter({ hasText: city }).first()
        await pick.waitFor()
        await pick.click()
        await unc.getByRole('radio', { name: '±15 min', exact: true }).click()
        await p.waitForFunction(sideSettled, 'Within ±15 min', { timeout: 30_000 })
      }
      const OPENING = '[role="tablist"][aria-label="Open charts"] [role="tab"][aria-busy="true"]'
      // C134's stated limit (U3 §1 The opening tab): a historical clock chosen in the India dialog, answered after the
      // press, reads the birth on another offset, so the sheet's preview is not the submitted input's. The opening tab
      // draws no meta and no banner, and they come in at the landing; the shift is measured and reported (before the
      // case below, whose tabs would fill the strip and pin the `+`).
      await intake('E2E Expand 1940', '15 mar 1940', 'Kolkata')
      await p.evaluate(() => window.__verify.cache.hold('the chart'))
      await expand()
      const clocks = p.getByRole('dialog', { name: 'Which clock was the birth time read from?' })
      await clocks.waitFor({ timeout: 10_000 })
      await clocks.getByRole('button', { name: /^Calcutta time/ }).click()
      await p.locator(SHEET).waitFor({ state: 'detached', timeout: 10_000 })
      await p.locator(`${OPENING}[aria-selected="true"]`).waitFor({ timeout: 10_000 })
      await p.waitForTimeout(300)
      /** The strip's `+`, the showing tab's meta, the header's banner and the view's top. */
      const spots = () => {
        const tab = document.querySelector('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"]')
        return {
          plus: Math.round((document.querySelector('.tab-new')?.getBoundingClientRect().left ?? NaN) * 100) / 100,
          meta: tab?.querySelector('.tab-meta')?.textContent ?? null,
          banner: document.querySelector('.chead .wbanner')?.textContent ?? null,
          top: Math.round((document.querySelector('.tab-panel:has(.view-overview)')?.getBoundingClientRect().top ?? NaN) * 100) / 100,
        }
      }
      const held = await p.evaluate(spots)
      await p.evaluate(() => window.__verify.cache.hold(null))
      await landed('Create from Expand after a historical clock', 'E2E Expand 1940')
      const shown = await p.evaluate(spots)
      ctx.check(
        held.meta === null && held.banner === null && !!shown.meta && Number.isFinite(held.plus + shown.plus + held.top + shown.top),
        `C134's stated limit, a historical clock chosen after Expand (Kolkata 15 Mar 1940 06:45 on Calcutta time): the opening tab draws ${held.meta === null ? 'no meta' : `the meta "${held.meta}"`} and ${held.banner === null ? 'no banner' : `the banner "${held.banner}"`}; landed, the meta "${shown.meta}" and ${shown.banner === null ? 'no banner' : `the banner "${shown.banner}"`}: the \`+\` moves ${Math.round((shown.plus - held.plus) * 100) / 100} px (${held.plus} → ${shown.plus}) and the view ${Math.round((shown.top - held.top) * 100) / 100} px (${held.top} → ${shown.top})`,
      )
      // A chart created while an Expand is held (U3 §1 The opening tab): the kit prunes by every open tab, so the opening
      // tab keeps its request and its Sandhi state: still busy after the new tab opens, and on the Sandhi Ladder once
      // released (InstrumentStatus `tabOrder`; it was pruned, landed at once and lost the state: the freeze pass's probe)
      await intake('E2E Expand 4', '15 mar 1980', 'Chennai')
      await p.evaluate(() => window.__verify.cache.hold('the chart'))
      await expand()
      await p.locator(SHEET).waitFor({ state: 'detached', timeout: 10_000 })
      await p.locator(OPENING).waitFor({ timeout: 10_000 })
      await intake('E2E Expand 5', '15 mar 1980', 'Chennai')
      await p.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
      await p.locator(SHEET).waitFor({ state: 'detached', timeout: 30_000 })
      await p.locator('.chart-header .chart-name', { hasText: 'E2E Expand 5' }).waitFor({ timeout: 30_000 })
      await p.waitForTimeout(500)
      const meanwhile = await p.evaluate((sel) => [...document.querySelectorAll(sel)].map((t) => `${t.getAttribute('aria-label')?.split(',')[0]}${t.getAttribute('aria-busy') === 'true' ? ' (busy)' : ''}`), TABS)
      await p.evaluate(() => window.__verify.cache.hold(null))
      const landedAll = await p.waitForFunction((sel) => !document.querySelector(sel), OPENING, { timeout: 30_000 }).then(() => true, () => false)
      await p.locator(`${TABS}[aria-label^="E2E Expand 4,"]`).click()
      await p.locator('.chart-header .chart-name', { hasText: 'E2E Expand 4' }).waitFor({ timeout: 10_000 })
      const onLadder = await p
        .waitForFunction(() => !!document.querySelector('.view-overview [data-inst="sandhi"]')?.getClientRects().length && !document.querySelector('.view-overview [data-pending="the chart"]'), null, { timeout: 15_000 })
        .then(() => true, () => false)
      ctx.check(
        meanwhile.includes('E2E Expand 4 (busy)') && meanwhile.includes('E2E Expand 5') && landedAll && onLadder,
        `an Expand held while a chart is created: the strip ${JSON.stringify(meanwhile)} (the opening tab ${meanwhile.includes('E2E Expand 4 (busy)') ? 'still busy' : 'not busy'}), ${landedAll ? 'every tab landed' : 'a tab still busy'} after the release, and E2E Expand 4 ${onLadder ? 'shows' : 'does not show'} the Sandhi Ladder`,
      )
      ctx.check(errors.length === 0, `no page errors in the Expand instance${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
    } finally {
      await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })

  await ctx.step('intake: a graha exalted for part of an unknown birth day draws its ↑ open on the D1 and Candra charts, never plain (SCOPE C127; EX-D-01)', async () => {
    // U2 §2 Unknown birth time; IR-BT §10.5 EX-D-01: Chennai 6 Mar 1987, time unknown. The Moon, Ta 1.75° → 13.94°, is
    // exalted until Ta 3° at 02:25:58 IST and in mūlatrikoṇa at the working noon, her sign held all day. The charts drew
    // her with no arrow, the working noon's "not exalted" shown as known. A fresh profile of its own, so the main run's
    // tabs stay as the later steps read them.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-exalt-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const a = await electron.launch({
      ...(PACKAGED ? { executablePath: PACKAGED } : {}),
      args: PACKAGED ? [`--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES] : [ctx.APP_DIR, `--user-data-dir=${ud}`, ...ctx.LAUNCH_SWITCHES],
      cwd: ctx.APP_DIR,
      env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
      timeout: 60_000,
    })
    try {
      const p = await a.firstWindow()
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      if (await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
        await style.getByRole('button', { name: /^North Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      const NAME = 'E2E EX-D-01'
      await p.getByRole('button', { name: 'New chart' }).first().click()
      await p.locator(SHEET).waitFor()
      await p.locator('#bf-name').fill(NAME)
      await p.locator('#bf-date').fill('6 mar 1987')
      const place = p.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Chennai', { delay: 30 })
      const opt = p.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
      await opt.waitFor()
      await opt.click()
      await p.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
      await p.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
      await p.locator('.chart-header .chart-name', { hasText: NAME }).waitFor({ timeout: 30_000 })
      await p.locator('.view-overview figure.chart[data-chart-id="ov-moon"] g.lbl[data-point="Mo"]').first().waitFor({ timeout: 30_000 })
      const WORDS = 'whether it is exalted varies with birth time'
      const r = await p.evaluate(
        async ([name, words]) => {
          // the engine's chart of the saved input: the oracle (its keys and its working moment's label)
          const s = (await window.jyotish.listCharts()).value.find((c) => c.name === name)
          const file = s ? (await window.jyotish.loadChart(s.id)).value : null
          const calc = (await window.jyotish.getSettings()).value.calc
          const res = file ? await window.jyotish.computeChart({ input: file.input, settings: calc }) : null
          const c = res?.ok ? res.value : null
          const ind = new Set(c?.indeterminate ?? [])
          const charts = Object.fromEntries(
            ['ov-D1', 'ov-moon'].map((id) => {
              const f = document.querySelector(`.view-overview figure.chart[data-chart-id="${id}"]`)
              const mo = f?.querySelector('g.lbl[data-kind="natal"][data-point="Mo"]')
              // every other natal graha on a held sign drawing an open arrow (no other graha's key is listed that day)
              const others = [...(f?.querySelectorAll('g.lbl[data-kind="natal"]:not(.varies)') ?? [])].filter((g) => g.getAttribute('data-point') !== 'Mo' && g.querySelector('path.arw.vy')).map((g) => g.getAttribute('data-point'))
              return [id, { held: mo ? !mo.classList.contains('varies') : null, arrow: !!mo?.querySelector('path.arw'), open: !!mo?.querySelector('path.arw.vy'), rules: mo?.querySelectorAll('line.mu').length ?? 0, said: (f?.textContent ?? '').includes(`Moon ${words}`), others }]
            }),
          )
          return { keyed: ind.has('dignity.Mo.exalted'), signOpen: ind.has('bodies.Mo.sign'), label: c?.dignity.dignity.Mo ?? null, charts }
        },
        [NAME, WORDS],
      )
      const ok = (c) => c && c.held === true && c.arrow && c.open && c.rules >= 1 && c.said && c.others.length === 0
      ctx.check(
        r.keyed && !r.signOpen && r.label !== 'exalted' && ok(r.charts['ov-D1']) && ok(r.charts['ov-moon']),
        `EX-D-01's Moon (the engine: dignity.Mo.exalted ${r.keyed ? 'listed' : 'not listed'}, her sign ${r.signOpen ? 'open' : 'held'}, ${r.label} at the working moment): ${['ov-D1', 'ov-moon'].map((id) => { const c = r.charts[id]; return `${id} ↑ ${c?.arrow ? (c.open ? 'drawn open' : 'drawn plain') : 'not drawn'} over ${c?.rules ?? 0} dotted rules, said "${WORDS}" ${c?.said ? 'yes' : 'no'}, other open arrows on held signs ${c?.others.join(', ') || 'none'}` }).join('; ')}`,
      )
      await ctx.shot('intake-exalt-open-ex-d-01', p.locator('.view-overview figure.chart[data-chart-id="ov-D1"]').first(), { page: p })
      ctx.check(errors.length === 0, `no page errors in the EX-D-01 instance${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
    } finally {
      await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })
}
