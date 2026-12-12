/**
 * The Sandhi Ladder's geometry (T1-06; docs/spec/redesign/IN-sandhi.md §4, §6): pure functions from the model's rows and
 * a box to a Scene. `sandhiGeometry` places the rows in the body (or gives the taller drawing a scrolling body needs);
 * `sandhiBase` lays out the scene at rest (lanes, axis, band, t₀, the bar, the key line, the bracket's words);
 * `sandhiState` lays the probe, the pins, the bracket line and the selection over it. Every stroke is broken clear of
 * every text it would cross (`strokePieces`), so crossings are 0 by construction; every edge, tick and the probe name
 * the F4 frame `sl` (JD UT), so T-TIME reads them back.
 */
import { strokePieces } from '../../model/wheel'
import { timeX, type TimeFrame } from '../kit/frames'
import { ASCENT, DESCENT, grow, SceneBuilder, type Box, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { bracketEnds, bracketTail, MS_PER_MIN, offsetSec, otherClockTag, otherClockTitle, segmentTitle, stretchWords, unitKey, type Bracket, type DayRow, type OtherClock, type SandhiRow, type WindowMin } from './model'

/** The key column (x₀) and the right margin: P = body width − KEY_W − RIGHT_W. */
export const KEY_W = 200
export const RIGHT_W = 40
/** Key column stops: group captions at 0, row keys at 44, notes end at 188. */
export const KEY_X = 44
export const NOTE_X = 188
/** Base heights (px): the bar row, the key line, the axis row, a row, the gap between groups, the bracket row. */
export const BAR_H = 18
export const KEYLINE_H = 10
export const AXIS_H = 18
export const ROW_H = 18
export const GAP_H = 3
export const BRACKET_H = 14
/** The other clocks' row (IN-sandhi §4): 14 px, 2 px under the bracket row, only on a chart that offers other clocks. */
export const CLOCKS_H = 14
const CLOCKS_GAP = 2
/** Spare height: +2 above the key line, +6 above the axis, rows up to 26, group gaps up to +6. */
const SPARE_KEY = 2
const SPARE_AXIS = 6
const ROW_MAX = 26
const GAP_MAX = 6
/** The strip under a scrolling body's view, where the footer (the fold cue) is pinned at the least. */
export const FOOTER_H = 14
/** A row option's target (I6): 24 px, centred on its row. */
export const OPTION_H = 24
/** Lane value labels (A1): 3 px lead, 2 px tail, 10.5 px; small words 10 px. */
const LEAD = 3
const TAIL = 2
const VAL = 10.5
const SMALL = 10
/** Strokes stop this far short of a text's box (the knock-out, 1.5 px halo; the probe's 2 px stroke one more). */
const CLEAR = 1.5
const PROBE_CLEAR = 2.5
/** A pin's tag sits within this of its line. */
const TAG_REACH = 8
/**
 * A pin's tag keeps this far from every other text and swatch of its band (IN-sandhi §4): more than twice its own word
 * space, so the t₀ label and a tag beside it never read as one label.
 */
export const PIN_TAG_GAP = 8
/** A pin's tag's weight (`--text-2` at 500; the t₀ label is `--text-1` at 600). */
export const PIN_TAG_WEIGHT = 500
/** An other clock's tag stands ALT_LEAD from its line; a tag or chip keeps ALT_LEAD clear of every other line and ALT_GAP clear of every other text of its row. */
const ALT_LEAD = 3
const ALT_GAP = 8
/** A picked seed's outline (1.5 px) sits inside its stretch by half its width. */
const PICK_INSET = 0.75
/** The edge chips' arrow (the shared arrow's shape at 10 px) and the space after it. */
const ARROW_W = 10
const ARROW_GAP = 3
/** The focused probe (IN-sandhi §4): its stem's width and its head's half-width and height. */
const PROBE_FOCUS_W = 4
/** The Varies mark's dotted rule under a word's baseline (W16; the kit's kakṣyā draws it at the same depth). */
const VY_DROP = 3
/** Changes this close (JD days, 1 s) in two or more day rows are one junction (IN-sandhi §7). */
const DAY_JOIN = 1 / 86_400
/** The bar key's swatch: a cell's texture at 14 × 8, 4 px before its words. */
const SWATCH_W = 14
const SWATCH_H = 8

export interface RowBox {
  id: string
  y: number
  h: number
  group: string
}

export interface SandhiGeometry {
  w: number
  /** The drawing's height: the body's, or the rows' own when the body scrolls. */
  h: number
  x0: number
  P: number
  x1: number
  barY: number | null
  keyY: number | null
  axisY: number
  tickY0: number
  tickY1: number
  rows: RowBox[]
  lanesBottom: number
  bracketY: number
  /** The other clocks' row's top, null with no other clocks. */
  clocksY: number | null
  scrolls: boolean
  /** Snap points of a scrolling body: the top, the probe head's top (5 px above the axis row), each later row's option top. */
  snaps: number[]
}

/** The top of the axis row's block: under the bar and the key line, or at the body's 8 px top with no bar. */
const headTop = (withBar: boolean): number => (withBar ? 8 + BAR_H + 3.5 + KEYLINE_H + 5.5 : 8)

/**
 * The least body (IN-sandhi §6): the bar, the key line, the axis row and the first row above the strip under the view
 * (95 px; 58 px with no bar), so the probe's head, the window's clock and a whole row are always in view.
 */
export function bodyMinH(withBar: boolean): number {
  return headTop(withBar) + AXIS_H + ROW_H + FOOTER_H
}

/**
 * The body's whole stack at the base pitch (IN-sandhi §2): the head (bar and key line), the axis row, the rows, a gap
 * per group, the bracket row and, with other clocks, their row. A body this tall or taller never scrolls; the host's
 * slots yield the card this much.
 */
export function naturalH(rows: readonly { group: string }[], withBar: boolean, withClocks = false): number {
  return headTop(withBar) + AXIS_H + rows.length * ROW_H + new Set(rows.map((r) => r.group)).size * GAP_H + BRACKET_H + (withClocks ? CLOCKS_GAP + CLOCKS_H : 0)
}

/** A row option's top (content px): its 24 px target centred on the row. */
export const optionTop = (b: Pick<RowBox, 'y' | 'h'>): number => b.y + b.h / 2 - OPTION_H / 2

/**
 * Where a scrolling body's footer stands at scroll `s` with a view `view` px tall (IN-sandhi §6): under the last row
 * (or the axis row) the view shows whole, `cut` (content px), and the rows under it. At the end of the scroll nothing
 * is cut and no row lies under it.
 */
export function foldOf(g: Pick<SandhiGeometry, 'h' | 'tickY1' | 'rows'>, s: number, view: number): { cut: number; below: RowBox[] } {
  const vb = s + view
  if (vb >= g.h - 0.5) return { cut: vb, below: [] }
  const ends = [g.tickY1, ...g.rows.map((r) => r.y + r.h)].filter((b) => b > s + 0.5 && b <= vb + 1e-6)
  const cut = ends.length ? Math.max(...ends) : vb
  return { cut, below: g.rows.filter((r) => r.y + r.h > cut + 0.5) }
}

/**
 * Places the rows in a body `w` × `bodyH` (IN-sandhi §4). A body too short for the rows at their base pitch scrolls: the
 * drawing keeps the base pitch and its own height, and the body keeps FOOTER_H for the fold cue.
 */
export function sandhiGeometry(w: number, bodyH: number, rows: readonly { id: string; group: string }[], withBar: boolean, withClocks = false): SandhiGeometry {
  const groups = [...new Set(rows.map((r) => r.group))]
  const natural = naturalH(rows, withBar, withClocks)
  const scrolls = bodyH < natural
  let extra = scrolls ? 0 : bodyH - natural
  const take = (n: number): number => {
    const t = Math.min(n, extra)
    extra -= t
    return t
  }
  const aboveKey = withBar ? take(SPARE_KEY) : 0
  const aboveAxis = take(SPARE_AXIS)
  const pitch = Math.min(ROW_MAX, ROW_H + Math.floor(extra / Math.max(1, rows.length)))
  extra -= (pitch - ROW_H) * rows.length
  const gap = GAP_H + Math.min(GAP_MAX, Math.floor(extra / Math.max(1, groups.length)))
  const barY = withBar ? 8 : null
  const keyY = withBar ? 8 + BAR_H + 3.5 + aboveKey : null
  const axisY = (keyY !== null ? keyY + KEYLINE_H + 5.5 : 8) + aboveAxis
  const tickY0 = axisY + AXIS_H - 4.5
  const tickY1 = axisY + AXIS_H
  const out: RowBox[] = []
  // the probe's head (and its target) begins 5 px above the axis row: the axis row's snap point shows it whole
  const snaps = withBar ? [0, axisY - 5] : [0]
  let y = tickY1
  let g: string | null = null
  for (const r of rows) {
    if (r.group !== g) {
      if (g !== null) y += gap
      g = r.group
    }
    // a snap point at each later row's option top (T1-06: the lanes are snap points), so a keyboard scroll rests with
    // the focused row and its ring whole; the first row is the axis row's snap point's
    if (out.length) snaps.push(optionTop({ y, h: pitch }))
    out.push({ id: r.id, y, h: pitch, group: r.group })
    y += pitch
  }
  const lanesBottom = y
  const bracketY = y + gap
  const clocksY = withClocks ? bracketY + BRACKET_H + CLOCKS_GAP : null
  const h = scrolls ? natural : bodyH
  return { w, h, x0: KEY_W, P: w - KEY_W - RIGHT_W, x1: w - RIGHT_W, barY, keyY, axisY, tickY0, tickY1, rows: out, lanesBottom, bracketY, clocksY, scrolls, snaps }
}

/** The F4 frame of the window in JD UT (IK §4): x₀, P, t₀ − W, t₀ + W. */
export function timeFrame(g: Pick<SandhiGeometry, 'x0' | 'P'>, jdUt: number, windowMin: WindowMin): TimeFrame {
  const wDays = (windowMin * MS_PER_MIN) / 86_400_000
  return { x0: g.x0, W: g.P, t0: jdUt - wDays, t1: jdUt + wDays }
}

/** x of an offset (ms from t₀): x₀ + P·(ms + W)/(2W). */
export function xOf(g: Pick<SandhiGeometry, 'x0' | 'P'>, windowMin: WindowMin, ms: number): number {
  const wMs = windowMin * MS_PER_MIN
  return g.x0 + (g.P * (ms + wMs)) / (2 * wMs)
}

/** The offset at x, clamped to the window, in whole ms. */
export function msAt(g: Pick<SandhiGeometry, 'x0' | 'P'>, windowMin: WindowMin, x: number): number {
  const wMs = windowMin * MS_PER_MIN
  const ms = ((x - g.x0) / g.P) * 2 * wMs - wMs
  return Math.round(Math.max(-wMs, Math.min(wMs, ms)))
}

const jdOf = (jdUt: number, ms: number): number => jdUt + ms / 86_400_000

/** The baseline that centres a text's cap height on y. */
const capMid = (y: number, size: number): number => y + (size * 0.727) / 2

/** One cell of the Varga Lagnas bar. */
export interface BarCell {
  varga: string
  status: 'stable' | 'unstable' | 'belowResolution'
  /** Changes within ±U, null when capped. */
  count: number | null
}

export interface SandhiData {
  jdUt: number
  windowMin: WindowMin
  rows: readonly SandhiRow[]
  bar: readonly BarCell[] | null
  /** `Varga Lagnas` and `U ±15 min` beside the bar. */
  uText: string
  keyLine: string | null
  /** The bar's key: each texture's class and its words (data.ts `BAR_KEY`). */
  barKey: readonly { cls: string; words: string }[]
  axisCaption: string
  /** The caption without `Times ` (`IST UTC+05:30`), where the window's words leave no room for the whole. */
  axisCaptionShort: string
  /** `Window ±30 min`, its short form `±30 min`, and the longest preset's (`Window ±120 min`), which picks the form. */
  windowText: string
  windowShort: string
  windowLongest: string
  ticks: readonly { ms: number; label: string }[]
  uMs: number
  bracket: Bracket | null
  shared: readonly number[]
  /** The `<title>` of a stretch not listed. */
  unlistedTitle: string
  /** The other clocks the birth may have been read from (model `otherClocks`), nearest t₀ first. */
  clocks: readonly OtherClock[]
  /** A figure in the display's numerals (data.ts: the names' `num`). */
  num: (s: string) => string
}

/** The bar's cell boxes (also the HTML overlay's buttons). */
export function barCells(g: SandhiGeometry, n: number): Box[] {
  if (g.barY === null) return []
  const pitch = g.P / n
  return Array.from({ length: n }, (_, i) => ({ x0: g.x0 + i * pitch + 2, y0: g.barY! + 1, x1: g.x0 + (i + 1) * pitch - 2, y1: g.barY! + BAR_H - 1 }))
}

/**
 * A bar cell's words: `D9 2`, then `<2U` where it fits with 4 px to spare; `D60 >16` when capped. A cell too narrow
 * for its key and count says the count alone (`11`, `>16`): the count is the cell's datum, and its key is its place,
 * its title and its button's name. A cell with no change in ±U says its key. Figures in the display's numerals
 * (`num`); the varga key keeps its Latin digits.
 */
export function cellText(c: BarCell, room: number, measure: MeasureFn, num: (s: string) => string = (x) => x): string {
  const count = c.count === null ? num('>16') : c.count === 0 ? null : num(String(c.count))
  const base = count === null ? c.varga : `${c.varga} ${count}`
  const more = c.status === 'belowResolution' ? `${base} ${num('<2U')}` : base
  if (measure(more, SMALL, 500) + 4 <= room) return more
  if (measure(base, SMALL, 500) + 2 <= room) return base
  return count ?? c.varga
}

/** Pieces of a vertical stroke at x from y0 to y1, clear of the boxes. */
function vPieces(x: number, y0: number, y1: number, avoid: readonly Box[]): Pt[][] {
  return strokePieces([x, y0], [x, y1], avoid).map(([a, b]) => [a, b])
}

/** The scene at rest (IN-sandhi §4): everything but the probe, the pins, the bracket line and the selection. */
export function sandhiBase(d: SandhiData, g: SandhiGeometry, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.w, g.h, measure)
  const tf = timeFrame(g, d.jdUt, d.windowMin)
  sb.frame('sl', { kind: 'time', f: tf })
  const x = (ms: number): number => xOf(g, d.windowMin, ms)
  const texts: SceneText[] = []
  const put = (t: Parameters<SceneBuilder['text']>[0]): SceneText => {
    const s = sb.text(t)
    texts.push(s)
    return s
  }
  // the bar and its key column
  if (g.barY !== null && d.bar) {
    const cy = g.barY + BAR_H / 2
    put({ id: 'bar-k', x: 0, y: capMid(cy, VAL), text: 'Varga Lagnas', size: VAL, weight: 500, cls: 'sl-k' })
    put({ id: 'bar-u', x: NOTE_X, y: capMid(cy, SMALL), text: d.uText, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'end' })
    barCells(g, d.bar.length).forEach((b, i) => {
      const c = d.bar![i]!
      const cls = c.status === 'stable' ? 'sl-cell' : c.status === 'unstable' ? 'sl-cell sl-cell-u' : 'sl-cell sl-cell-b'
      sb.rect('static', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, cls, { stroked: true, data: { varga: c.varga } })
      put({ id: `cell-${c.varga}`, x: (b.x0 + b.x1) / 2, y: capMid((b.y0 + b.y1) / 2, SMALL), text: cellText(c, b.x1 - b.x0, measure, d.num), size: SMALL, weight: 500, cls: 'sl-cell-t', anchor: 'middle', title: c.varga })
    })
    sb.count('barCells', d.bar.length)
  }
  // the key line: the sixteen's span on the left; on the right, where it fits, the bar's key in its own textures (a
  // swatch of each cell kind, then its words), right-aligned to x₁
  if (g.keyY !== null && d.keyLine) {
    const cy = g.keyY + KEYLINE_H / 2
    const k = put({ id: 'keyline', x: 0, y: capMid(cy, SMALL), text: d.keyLine, size: SMALL, weight: 400, cls: 'sl-kl' })
    const parts = d.barKey.map((p) => ({ ...p, w: measure(p.words, SMALL, 400) }))
    const width = parts.reduce((a, p) => a + SWATCH_W + 4 + p.w, 0) + 12 * (parts.length - 1)
    if (g.x1 - width >= k.box.x1 + 12) {
      let x0 = g.x1 - width
      parts.forEach((p, i) => {
        sb.rect('static', x0, cy - SWATCH_H / 2, SWATCH_W, SWATCH_H, p.cls, { stroked: true, data: { key: i } })
        put({ id: `barkey-${i}`, x: x0 + SWATCH_W + 4, y: capMid(cy, SMALL), text: p.words, size: SMALL, weight: 400, cls: 'sl-note' })
        x0 += SWATCH_W + 4 + p.w + 12
      })
    }
  }
  // the axis row: its caption and window in the key column, the tick labels over the ticks
  const acy = g.axisY + (AXIS_H - 4.5) / 2 + 0.25
  // the caption and the window share the key column (IN-sandhi §4): the window's `Window` goes first, for every preset
  // alike (the longest preset's form decides), then the caption's short form, then the window's words (the header's
  // Window control still names the window)
  const capW = measure(d.axisCaption, SMALL, 400)
  const fits = (cap: number, win: string): boolean => cap + 6 + measure(win, SMALL, 400) <= NOTE_X
  const win = fits(capW, d.windowLongest) ? d.windowText : d.windowShort
  const cap = [d.axisCaption, d.axisCaptionShort].find((c) => fits(measure(c, SMALL, 400), win))
  put({ id: 'axis-cap', x: 0, y: capMid(acy, SMALL), text: cap ?? d.axisCaption, size: SMALL, weight: 400, cls: 'sl-note', title: d.axisCaption })
  if (cap !== undefined) put({ id: 'axis-w', x: NOTE_X, y: capMid(acy, SMALL), text: win, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'end' })
  const wMs = d.windowMin * MS_PER_MIN
  let lastEnd = -Infinity
  for (const t of d.ticks) {
    const tx = x(t.ms)
    const anchor = t.ms <= -wMs ? 'start' : t.ms >= wMs ? 'end' : 'middle'
    const box = sb.textBoxAt(t.label, SMALL, 400, tx, capMid(acy, SMALL), anchor)
    if (box.x0 >= lastEnd + 6) {
      put({ id: `tick-${t.ms}`, x: tx, y: capMid(acy, SMALL), text: t.label, size: SMALL, weight: t.ms === 0 ? 600 : 400, cls: t.ms === 0 ? 'sl-t0-t' : 'inst-tick-t', anchor })
      lastEnd = box.x1
    }
    sb.line('static', [tx, g.tickY0], [tx, g.tickY1], 'inst-fu', { frame: { name: 'sl', v: jdOf(d.jdUt, t.ms) } })
  }
  sb.count('ticks', d.ticks.length)
  // the band's caps on the axis (never full-height lines)
  if (d.uMs > 0 && d.uMs < wMs) for (const side of [-1, 1]) sb.line('static', [x(side * d.uMs), g.tickY0], [x(side * d.uMs), g.tickY1], 'sl-cap', { frame: { name: 'sl', v: jdOf(d.jdUt, side * d.uMs) } })
  // the rows: group captions, keys, notes, then the lanes' labels (texts first, so the strokes below can clear them)
  const byId = new Map(d.rows.map((r) => [r.id, r]))
  let lastGroup = ''
  const lanes: { r: SandhiRow; b: RowBox }[] = []
  for (const b of g.rows) {
    const r = byId.get(b.id)!
    lanes.push({ r, b })
    const cy = b.y + b.h / 2
    if (b.group !== lastGroup) {
      put({ id: `grp-${b.group}`, x: 0, y: capMid(cy, SMALL), text: b.group.toUpperCase(), size: SMALL, weight: 600, cls: 'sl-grp' })
      lastGroup = b.group
    }
    put({ id: `key-${r.id}`, x: KEY_X, y: capMid(cy, VAL), text: r.key, size: VAL, weight: 500, cls: 'sl-k', data: { row: r.id } })
    if (r.note) put({ id: `note-${r.id}`, x: NOTE_X, y: capMid(cy, SMALL), text: r.note, size: SMALL, weight: 400, cls: r.note === 'holds' ? 'sl-note' : 'sl-note sl-note-c', anchor: 'end' })
  }
  for (const { r, b } of lanes) {
    const cy = b.y + b.h / 2
    if (r.message) {
      put({ id: `msg-${r.id}`, x: g.x0 + LEAD, y: capMid(cy, SMALL), text: r.message, size: SMALL, weight: 400, cls: 'sl-msg' })
      continue
    }
    r.segments.forEach((s, i) => {
      const a = x(s.from)
      const room = x(s.to) - a
      const title = segmentTitle(r, s, d.windowMin, d.num, d.unlistedTitle)
      if (!s.listed) {
        const words = 'not listed'
        if (LEAD + measure(words, SMALL, 400) + TAIL <= room) put({ id: `unl-${r.id}-${i}`, x: a + LEAD, y: capMid(cy, SMALL), text: words, size: SMALL, weight: 400, cls: 'sl-unl-t', title })
        return
      }
      const weight = s.birth ? 600 : 400
      const words = [stretchWords(r, s.value), stretchWords(r, s.value, true)].find((wd) => LEAD + measure(wd, VAL, weight) + TAIL <= room)
      if (words !== undefined) put({ id: `val-${r.id}-${i}`, x: a + LEAD, y: capMid(cy, VAL), text: words, size: VAL, weight, cls: s.birth ? 'sl-v sl-v-rec' : 'sl-v', title, data: { row: r.id, ...(s.value !== null ? { value: s.value } : {}) } })
    })
  }
  const clear = texts.map((t) => grow(t.box, CLEAR))
  // junction columns behind the lanes: one per flip two or more rows share, from its first member's lane to its last's
  for (const ms of d.shared) {
    const members = lanes.filter(({ r }) => r.flips.includes(ms))
    if (members.length < 2) continue
    const pieces = vPieces(x(ms), members[0]!.b.y, members[members.length - 1]!.b.y + members[members.length - 1]!.b.h, clear)
    if (pieces.length) sb.path('static', pieces, 'sl-junc', { frame: { name: 'sl', v: jdOf(d.jdUt, ms) } })
  }
  sb.count('junctions', d.shared.length)
  // lanes: fills, the band over them, edges at the flips, outlines
  for (const { r, b } of lanes) {
    if (r.message) {
      sb.rect('static', g.x0, b.y, g.P, b.h, 'inst-lane', { stroked: true })
      continue
    }
    for (const s of r.segments) {
      const a = x(s.from)
      sb.rect('static', a, b.y, x(s.to) - a, b.h, !s.listed ? 'sl-unl' : s.alt ? 'inst-seg-b' : 'inst-seg-a', { data: { row: r.id, ...(s.value !== null ? { value: s.value } : {}) }, title: segmentTitle(r, s, d.windowMin, d.num, d.unlistedTitle) })
      sb.count('laneSegments')
    }
  }
  if (d.uMs > 0 && d.uMs < wMs) {
    sb.rect('static', x(-d.uMs), g.tickY0, x(d.uMs) - x(-d.uMs), g.lanesBottom - g.tickY0, 'sl-band')
    for (const { r, b } of lanes) {
      const s = r.segments.find((z) => z.birth)
      if (!s) continue
      const a = Math.max(x(s.from), x(-d.uMs))
      const e = Math.min(x(s.to), x(d.uMs))
      if (e > a) sb.rect('static', a, b.y, e - a, b.h, 'sl-band-rec')
    }
  }
  for (const { r, b } of lanes) {
    for (const ms of r.flips) sb.line('static', [x(ms), b.y], [x(ms), b.y + b.h], 'inst-fr', { frame: { name: 'sl', v: jdOf(d.jdUt, ms) } })
    sb.count('flips', r.flips.length)
    sb.rect('static', g.x0, b.y, g.P, b.h, 'inst-lane', { stroked: true })
  }
  // t₀: a 1 px hairline from the tick row through the last lane
  const t0 = vPieces(x(0), g.tickY0, g.lanesBottom, clear)
  if (t0.length) sb.path('static', t0, 'sl-t0', { frame: { name: 'sl', v: d.jdUt } })
  // the bracket's words (its line is the state's: it must clear the pins' tags too)
  if (d.bracket) bracketTexts(sb, d, g, put)
  // the other clocks last: their lines run from the tick row down to the clocks row, clear of every text on the way
  if (g.clocksY !== null) otherClocksRow(sb, d, g, put, texts)
  sb.count('rows', lanes.length)
  return sb.build()
}

/** The edge chips' arrow (Icon `arrowr`, `M3 8h10M9.25 4.25 13 8l-3.75 3.75` on 16 units) at 10 px, its box at x, centred on cy. */
function arrowPieces(x: number, cy: number, dir: -1 | 1): Pt[][] {
  const k = ARROW_W / 16
  const p = (u: number, v: number): Pt => [x + (dir > 0 ? u : 16 - u) * k, cy + (v - 8) * k]
  return [
    [p(3, 8), p(13, 8)],
    [p(9.25, 4.25), p(13, 8), p(9.25, 11.75)],
  ]
}

/**
 * The other clocks' row (IN-sandhi §4): its key; a tag at each line inside the window (3 px right of it, else ending
 * 3 px left; lines whose tags would meet share one tag, right of the last of them, else left of the first, or where
 * that has no room are tagged one by one); then an
 * edge chip at each end of the plot for the clocks beyond the window (the arrow pointing out, then the words, nearest
 * first; the farthest left out where they do not fit). Every tag and chip is 8 px clear of the row's other words and
 * 3 px clear of every line but its own, so each line runs whole from the tick row down into the row, clear of every
 * text on the way.
 */
function otherClocksRow(sb: SceneBuilder, d: SandhiData, g: SandhiGeometry, put: (t: Parameters<SceneBuilder['text']>[0]) => SceneText, texts: readonly SceneText[]): void {
  const cy = g.clocksY! + CLOCKS_H / 2
  const y = capMid(cy, SMALL)
  const wMs = d.windowMin * MS_PER_MIN
  const x = (ms: number): number => xOf(g, d.windowMin, ms)
  put({ id: 'alt-k', x: 0, y, text: 'Other clocks', size: SMALL, weight: 400, cls: 'sl-alt-k' })
  const inside = d.clocks.filter((c) => Math.abs(c.ms) < wMs).sort((a, b) => a.ms - b.ms)
  const taken: Box[] = []
  const free = (b: Box, own: readonly OtherClock[]): boolean =>
    b.x0 >= g.x0 - 0.01 &&
    b.x1 <= g.w &&
    taken.every((t) => b.x1 + ALT_GAP <= t.x0 || t.x1 + ALT_GAP <= b.x0) &&
    inside.every((c) => own.includes(c) || x(c.ms) <= b.x0 - ALT_LEAD || x(c.ms) >= b.x1 + ALT_LEAD)
  const words = (cs: readonly OtherClock[]): string => cs.map((c) => otherClockTag(c, d.num)).join(' · ')
  // the tags, left to right; a line that a tag right of the run before it would reach joins that run, whose lines
  // share one tag where it fits and are tagged one by one where it does not
  const runs: OtherClock[][] = []
  for (const c of inside) {
    const run = runs[runs.length - 1]
    if (run && x(c.ms) - x(run[run.length - 1]!.ms) < ALT_LEAD + sb.measure(words(run), SMALL, 400) + ALT_LEAD) run.push(c)
    else runs.push([c])
  }
  const tag = (run: readonly OtherClock[]): boolean => {
    const text = words(run)
    for (const tx of [x(run[run.length - 1]!.ms) + ALT_LEAD, x(run[0]!.ms) - ALT_LEAD]) {
      const anchor = tx > x(run[0]!.ms) ? 'start' : 'end'
      const box = sb.textBoxAt(text, SMALL, 400, tx, y, anchor)
      if (!free(box, run)) continue
      put({ id: `alt-${run[0]!.ms}`, x: tx, y, text, size: SMALL, weight: 400, cls: 'sl-alt-t', anchor, title: run.map((c) => otherClockTitle(c, d.num)).join('; ') })
      taken.push(box)
      return true
    }
    return false
  }
  for (const run of runs) if (!tag(run) && run.length > 1) for (const c of run) tag([c])
  // the edge chips: the clocks beyond the window on each side, nearest first
  for (const side of [-1, 1] as const) {
    const beyond = d.clocks.filter((c) => side * c.ms >= wMs)
    for (let n = beyond.length; n > 0; n--) {
      const text = words(beyond.slice(0, n))
      const w = sb.measure(text, SMALL, 400)
      const box: Box = side < 0 ? { x0: g.x0, y0: cy - 5, x1: g.x0 + ARROW_W + ARROW_GAP + w, y1: cy + 5 } : { x0: g.x1 - ARROW_W - ARROW_GAP - w, y0: cy - 5, x1: g.x1, y1: cy + 5 }
      if (!free(box, [])) continue
      const title = beyond.map((c) => otherClockTitle(c, d.num)).join('; ')
      sb.path('static', arrowPieces(side < 0 ? g.x0 : g.x1 - ARROW_W, cy, side), 'sl-alt-arw', { title })
      put({ id: `alt-edge-${side}`, x: side < 0 ? g.x0 + ARROW_W + ARROW_GAP : g.x1 - ARROW_W - ARROW_GAP, y, text, size: SMALL, weight: 400, cls: 'sl-alt-t', anchor: side < 0 ? 'start' : 'end', title })
      taken.push(box)
      sb.count('altEdges', n)
      break
    }
  }
  // the lines, from the tick row down through the clocks row's words, broken clear of every text
  const clear = texts.map((t) => grow(t.box, CLEAR))
  const bottom = y + DESCENT * SMALL
  for (const c of inside) {
    const pieces = vPieces(x(c.ms), g.tickY0, bottom, clear)
    if (pieces.length) sb.path('static', pieces, 'sl-alt', { frame: { name: 'sl', v: jdOf(d.jdUt, c.ms) }, title: otherClockTitle(c, d.num), data: { clock: c.short } })
    sb.count('altLines')
  }
}

/**
 * The bracket row's texts: the scope in the key column, the two ends' words, then its tail where it fits, else the unit
 * key alone there, else the unit key on the bracket's line between the ends' words (the line breaks clear of it), so
 * the drawn row always names its unit (IN-sandhi §5). The span holds t₀, so where the right margin has no room for the
 * key the span reaches past the plot's middle and its line has room.
 */
function bracketTexts(sb: SceneBuilder, d: SandhiData, g: SandhiGeometry, put: (t: Parameters<SceneBuilder['text']>[0]) => SceneText): void {
  const b = d.bracket!
  const cy = g.bracketY + BRACKET_H / 2
  const y = capMid(cy, SMALL)
  const span = bracketSpan(d, g)
  const ends = bracketEnds(b, d.num)
  // an end beyond the horizon is drawn `beyond` (the spoken words say `beyond the horizon`)
  const loW = Number.isFinite(b.lo) ? ends.lo : `${b.loKey} beyond`
  const hiW = Number.isFinite(b.hi) ? ends.hi : `beyond ${b.hiKey}`
  const wl = sb.measure(loW, SMALL, 600)
  const wh = sb.measure(hiW, SMALL, 600)
  const inside = span.b - span.a >= wl + wh + 24
  const lo = inside ? { x: span.a + 4, anchor: 'start' as const } : span.a - 4 - wl >= g.x0 ? { x: span.a - 4, anchor: 'end' as const } : null
  const hi = inside ? { x: span.b - 4, anchor: 'end' as const } : span.b + 4 + wh <= g.x1 ? { x: span.b + 4, anchor: 'start' as const } : null
  const loBox = lo ? sb.textBoxAt(loW, SMALL, 600, lo.x, y, lo.anchor) : null
  const hiBox = hi ? sb.textBoxAt(hiW, SMALL, 600, hi.x, y, hi.anchor) : null
  const key = unitKey(b.long)
  const kw = sb.measure(key, SMALL, 400)
  const tail = [bracketTail(b), key].find((t) => g.x1 + RIGHT_W - 2 - sb.measure(t, SMALL, 400) >= Math.max(hiBox?.x1 ?? g.x0, span.b) + 12) ?? null
  // the line between the ends' words (the whole span where they stand outside it)
  const la = inside && loBox ? loBox.x1 : span.a
  const lb = inside && hiBox ? hiBox.x0 : span.b
  const onLine = tail === null && lb - la >= kw + 24
  put({ id: 'bra-lead', x: 0, y, text: `${b.scope} hold as recorded`, size: SMALL, weight: 400, cls: 'sl-note' })
  if (lo) put({ id: 'bra-lo', x: lo.x, y, text: loW, size: SMALL, weight: 600, cls: 'sl-bra-t', anchor: lo.anchor })
  if (hi) put({ id: 'bra-hi', x: hi.x, y, text: hiW, size: SMALL, weight: 600, cls: 'sl-bra-t', anchor: hi.anchor })
  if (tail !== null) put({ id: 'bra-tail', x: g.x1 + RIGHT_W - 2, y, text: tail, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'end' })
  else if (onLine) put({ id: 'bra-unit', x: (la + lb) / 2, y, text: key, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'middle' })
}

/** The bracket's drawn span: its ends clipped to the plot, and whether each end lies beyond the window. */
export function bracketSpan(d: Pick<SandhiData, 'bracket' | 'windowMin'>, g: Pick<SandhiGeometry, 'x0' | 'P' | 'x1'>): { a: number; b: number; openA: boolean; openB: boolean } {
  const wMs = d.windowMin * MS_PER_MIN
  const b = d.bracket!
  const openA = !(b.lo > -wMs)
  const openB = !(b.hi < wMs)
  return { a: openA ? g.x0 : xOf(g, d.windowMin, b.lo), b: openB ? g.x1 : xOf(g, d.windowMin, b.hi), openA, openB }
}

export interface SandhiState {
  /** The probe (the trial offset), ms; null: no probe. */
  probeMs: number | null
  pins: readonly number[]
  selected: string | null
  /** Rows and values the companion's hover links to. */
  linked: { row: string; value: number } | null
  /** The probe holds the keyboard focus (`:focus-visible`): it is drawn as its own focus mark (IN-sandhi §4). */
  focus?: boolean
}

/** Where each pin's tag went: its words and box, or null when no row had room (the inspector's Pins list names it). */
export interface PinTag {
  ms: number
  text: string | null
  box: Box | null
}

/** The pins' tags, placed in the axis row's band, the key line or the bracket row, within TAG_REACH of the pin (IN-sandhi §4). */
export function placePinTags(base: Scene, d: SandhiData, g: SandhiGeometry, pins: readonly number[], measure: MeasureFn): PinTag[] {
  // every text, and the key line's swatches (a tag in the key line once sat on one)
  const swatches = base.static.flatMap((m): Box[] => (m.t === 'rect' && m.data?.key !== undefined ? [{ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h }] : []))
  const taken: Box[] = [...base.text.map((t) => t.box), ...swatches]
  const acy = g.axisY + (AXIS_H - 4.5) / 2 + 0.25
  const bands = [acy, ...(g.keyY !== null ? [g.keyY + KEYLINE_H / 2] : []), g.bracketY + BRACKET_H / 2]
  const span = d.bracket ? bracketSpan(d, g) : null
  // the other clocks' lines run down through the bracket row (sandhiBase): a tag there keeps 3 px from each
  const wMs = d.windowMin * MS_PER_MIN
  const altX = g.clocksY === null ? [] : d.clocks.filter((c) => Math.abs(c.ms) < wMs).map((c) => xOf(g, d.windowMin, c.ms))
  return pins.map((ms, i) => {
    const px = xOf(g, d.windowMin, ms)
    for (const words of [d.num(`P${i + 1} ${offsetSec(ms)}`), d.num(`P${i + 1}`)])
      for (const cy of bands)
        for (const side of [1, -1] as const) {
          const w = measure(words, SMALL, PIN_TAG_WEIGHT)
          const x = side > 0 ? px + 3 : px - 3
          const box: Box = { x0: side > 0 ? x : x - w, y0: capMid(cy, SMALL) - ASCENT * SMALL, x1: side > 0 ? x + w : x, y1: capMid(cy, SMALL) + DESCENT * SMALL }
          const near = side > 0 ? box.x0 - px : px - box.x1
          if (near > TAG_REACH || box.x0 < g.x0 - 0.01 || box.x1 > g.w) continue
          // PIN_TAG_GAP across, 1 px above and below, from every other text and swatch
          if (taken.some((t) => !(box.x1 + PIN_TAG_GAP <= t.x0 || t.x1 + PIN_TAG_GAP <= box.x0 || box.y1 + 1 <= t.y0 || t.y1 + 1 <= box.y0))) continue
          // in the bracket row a tag keeps 3 px from the bracket's end marks and the other clocks' lines
          if (span && cy === bands[bands.length - 1] && [span.a, span.b].some((e) => e > box.x0 - 4 && e < box.x1 + 4)) continue
          if (cy === bands[bands.length - 1] && altX.some((e) => e > box.x0 - 4 && e < box.x1 + 4)) continue
          taken.push(box)
          return { ms, text: words, box }
        }
    return { ms, text: null, box: null }
  })
}

/** The scene at the instrument's state over its base: the bracket line, the pins, the selection, the probe. */
export function sandhiState(base: Scene, d: SandhiData, g: SandhiGeometry, st: SandhiState, measure: MeasureFn): { scene: Scene; tags: PinTag[] } {
  const sb = SceneBuilder.over(base, measure)
  const x = (ms: number): number => xOf(g, d.windowMin, ms)
  const tags = placePinTags(base, d, g, st.pins, measure)
  const added: SceneText[] = []
  tags.forEach((t, i) => {
    if (t.text === null || t.box === null) return
    const left = t.box.x0 >= x(t.ms)
    added.push(sb.text({ id: `pin-${i}`, x: left ? t.box.x0 : t.box.x1, y: t.box.y0 + ASCENT * SMALL, text: t.text, size: SMALL, weight: PIN_TAG_WEIGHT, cls: 'sl-pin-t', anchor: left ? 'start' : 'end' }))
  })
  const clear = [...base.text, ...added].map((t) => grow(t.box, CLEAR))
  // the bracket: a line broken clear of every text in its row (the pins' tags included; S12-A1), its end marks
  if (d.bracket) {
    const cy = g.bracketY + BRACKET_H / 2
    const s = bracketSpan(d, g)
    const pieces = strokePieces([s.a, cy], [s.b, cy], clear).map(([a, b]) => [a, b] as Pt[])
    sb.path('dynamic', pieces, 'sl-bra')
    for (const [end, open, dir] of [
      [s.a, s.openA, -1],
      [s.b, s.openB, 1],
    ] as const) {
      const marks: Pt[][] = open
        ? [
            [
              [end - dir * 3.25, cy - 3],
              [end, cy],
              [end - dir * 3.25, cy + 3],
            ],
          ]
        : [
            [
              [end, cy - 3],
              [end, cy + 3],
            ],
          ]
      sb.path('dynamic', marks, 'sl-bra', open ? {} : { frame: { name: 'sl', v: jdOf(d.jdUt, dir < 0 ? d.bracket.lo : d.bracket.hi) } })
    }
  }
  // the pins: dashed lines from the tick row (or their tag's row) through the last lane, clear of every text; a pin
  // whose tag found no room is drawn all the same, its line whole (only the tag is left out)
  tags.forEach((t) => {
    const px = x(t.ms)
    const top = t.box === null ? g.tickY0 : Math.min(g.tickY0, t.box.y1 + 1)
    const bottom = t.box === null ? g.lanesBottom : Math.max(g.lanesBottom, t.box.y0 - 1)
    const pieces = vPieces(px, top, bottom, clear)
    if (pieces.length) sb.path('dynamic', pieces, 'sl-pin', { frame: { name: 'sl', v: jdOf(d.jdUt, t.ms) } })
    sb.count('pins')
  })
  // the selection and the companion's link
  const sel = g.rows.find((r) => r.id === st.selected)
  if (sel) sb.rect('dynamic', g.x0, sel.y, g.P, sel.h, 'sl-selrow', { stroked: true })
  if (st.linked) {
    const row = d.rows.find((r) => r.id === st.linked!.row)
    const b = g.rows.find((r) => r.id === st.linked!.row)
    if (row && b)
      for (const s of row.segments)
        if (s.listed && s.value === st.linked.value) {
          const a = x(s.from)
          sb.rect('dynamic', a, b.y, x(s.to) - a, b.h, 'sl-linked', { data: { row: row.id, value: s.value } })
          sb.count('linked')
        }
  }
  // the probe: the head above the axis row, the 2 px stem through the last lane, clear of every text by its knock-out;
  // focused, it is its own focus mark: the stem 4 px and the head 11 × 5, knocked out as widely (no ring round the
  // target, which ran through the lane labels either side)
  if (st.probeMs !== null) {
    const px = x(st.probeMs)
    const top = g.axisY - 3
    const f = st.focus === true
    const [hw, hh, foot] = f ? [5.5, 5, 1.5] : [3.5, 3, 1]
    sb.path(
      'dynamic',
      [
        [
          [px - hw, g.axisY - hh],
          [px + hw, g.axisY - hh],
          [px + foot, g.axisY],
          [px - foot, g.axisY],
        ],
      ],
      f ? 'inst-now sl-now-f' : 'inst-now',
      { closed: true, stroked: false },
    )
    const stemClear = [...base.text, ...added].map((t) => grow(t.box, f ? CLEAR + PROBE_FOCUS_W / 2 : PROBE_CLEAR))
    const pieces = vPieces(px, top + 3, g.lanesBottom + 3, stemClear)
    if (pieces.length) sb.path('dynamic', pieces, f ? 'sl-probe sl-probe-f' : 'sl-probe', { frame: { name: 'sl', v: jdOf(d.jdUt, st.probeMs) } })
    sb.hit('probe', { x0: px - 12, y0: top - 2, x1: px + 12, y1: g.lanesBottom + 3 }, 'Trial time probe')
    sb.count('probe')
  }
  return { scene: sb.build(), tags }
}

// ---------------------------------------------------------------------------------------------- SHIFT

/** The marks drawn at an instant (or between instants): a window change rescales them; every other mark stands. */
const TIMED = new Set(['inst-seg-a', 'inst-seg-b', 'sl-unl', 'sl-band', 'sl-band-rec', 'inst-fr', 'sl-junc', 'sl-t0', 'inst-fu', 'sl-cap', 'sl-probe', 'inst-now', 'sl-pin', 'sl-bra', 'sl-linked', 'sl-alt'])

/**
 * SHIFT's frame for a window change (T1-06 Motion: an x rescale about t₀, IN-sandhi §6): the marks of `union` (the
 * scene laid out at the wider window, `wUnion` min) at progress p from window `wFrom` to `wTo`, the scale's 1/W linear
 * in p. A timed mark's x is mapped about t₀ and cut to the plot (a vertical stroke outside it is left out); every
 * other mark stands. At p = 0 the timed marks lie where the `wFrom` scene draws them, at p = 1 where the `wTo` scene does.
 */
export function windowShiftMarks(union: Scene, g: Pick<SandhiGeometry, 'x0' | 'P' | 'x1'>, wUnion: WindowMin, wFrom: WindowMin, wTo: WindowMin, p: number): Mark[] {
  const c = g.x0 + g.P / 2
  const k = wUnion * ((1 - p) / wFrom + p / wTo)
  const X = (x: number): number => c + (x - c) * k
  const inside = (x: number): boolean => x >= g.x0 - 1e-6 && x <= g.x1 + 1e-6
  const clip = (x: number): number => Math.max(g.x0, Math.min(g.x1, x))
  const piece = (pts: readonly Pt[]): Pt[] | null => {
    const m = pts.map(([x, y]): Pt => [X(x), y])
    if (m.every(([x]) => inside(x))) return m
    // a stroke across the plot (the bracket) is cut to it; one standing outside it is left out
    return m.every(([, y]) => y === m[0]![1]) && m.some(([x]) => inside(x)) ? m.map(([x, y]): Pt => [clip(x), y]) : null
  }
  const out: Mark[] = []
  for (const m of [...union.static, ...union.dynamic]) {
    const cls = m.cls.split(' ')
    // an edge chip's arrow goes with its words, hidden with the plot's texts while the window changes
    if (cls.includes('sl-alt-arw')) continue
    if (!cls.some((c) => TIMED.has(c))) out.push(m)
    else if (m.t === 'rect') {
      const a = clip(X(m.x))
      const b = clip(X(m.x + m.w))
      if (b > a) out.push({ ...m, x: a, w: b - a })
    } else if (m.t === 'line') {
      const pts = piece([m.p0, m.p1])
      if (pts) out.push({ ...m, p0: pts[0]!, p1: pts[1]! })
    } else if (m.t === 'path' && m.closed) {
      // a filled shape (the probe's head) moves with its centre and keeps its size
      const pieces = m.pieces.flatMap((pts) => {
        const mid = pts.reduce((a, [x]) => a + x, 0) / pts.length
        const dx = X(mid) - mid
        return inside(mid + dx) ? [pts.map(([x, y]): Pt => [x + dx, y])] : []
      })
      if (pieces.length) out.push({ ...m, pieces })
    } else if (m.t === 'path') {
      const pieces = m.pieces.map(piece).filter((x): x is Pt[] => x !== null)
      if (pieces.length) out.push({ ...m, pieces })
    } else out.push(m)
  }
  return out
}

// ---------------------------------------------------------------------------------------------- the day ladder

export interface DayData {
  window: { start: number; end: number }
  rows: readonly DayRow[]
  ticks: readonly { jd: number; label: string }[]
  axisCaption: string
  /** A junction's clock time on the birthplace clock (`00:23:50`), for its tag. */
  clockOf: (jd: number) => string
  /** The title of an undetermined lane's Varies mark (W16). */
  variesTitle: string
}

/** The day rows' junctions (IN-sandhi §7): changes within 1 s of each other in two or more rows, with those rows. */
export function dayJunctions(rows: readonly DayRow[]): { jd: number; rows: string[] }[] {
  const at = rows.flatMap((r) => r.segments.slice(1).map((s) => ({ jd: s.start, row: r.id }))).sort((a, b) => a.jd - b.jd)
  const out: { jd: number; rows: string[] }[] = []
  let run: { jd: number; row: string }[] = []
  const close = (): void => {
    const ids = [...new Set(run.map((x) => x.row))]
    if (ids.length >= 2) out.push({ jd: run[0]!.jd, rows: ids })
  }
  for (const x of at) {
    if (run.length && x.jd - run[0]!.jd > DAY_JOIN) {
      close()
      run = []
    }
    run.push(x)
  }
  if (run.length) close()
  return out
}

/**
 * The unknown-time day ladder (IN-sandhi §7): its own `day` frame over the civil day; a hit target per row (roving); a
 * junction column where rows change together, its clock time in the row under the lanes where it fits; every
 * undetermined lane's words over the shared Varies mark.
 */
export function dayScene(d: DayData, g: SandhiGeometry, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.w, g.h, measure)
  const tf: TimeFrame = { x0: g.x0, W: g.P, t0: d.window.start, t1: d.window.end }
  sb.frame('day', { kind: 'time', f: tf })
  const texts: SceneText[] = []
  const put = (t: Parameters<SceneBuilder['text']>[0]): SceneText => {
    const s = sb.text(t)
    texts.push(s)
    return s
  }
  const acy = g.axisY + (AXIS_H - 4.5) / 2 + 0.25
  put({ id: 'axis-cap', x: 0, y: capMid(acy, SMALL), text: d.axisCaption, size: SMALL, weight: 400, cls: 'sl-note' })
  let lastEnd = -Infinity
  for (const t of d.ticks) {
    const tx = timeX(tf, t.jd)
    const anchor = t.jd <= d.window.start ? 'start' : t.jd >= d.window.end ? 'end' : 'middle'
    const box = sb.textBoxAt(t.label, SMALL, 400, tx, capMid(acy, SMALL), anchor)
    if (box.x0 >= lastEnd + 6) {
      put({ id: `tick-${t.jd}`, x: tx, y: capMid(acy, SMALL), text: t.label, size: SMALL, weight: 400, cls: 'inst-tick-t', anchor })
      lastEnd = box.x1
    }
    sb.line('static', [tx, g.tickY0], [tx, g.tickY1], 'inst-fu', { frame: { name: 'day', v: t.jd } })
  }
  const byId = new Map(d.rows.map((r) => [r.id, r]))
  let lastGroup = ''
  const lanes: { r: DayRow; b: RowBox }[] = []
  for (const b of g.rows) {
    const r = byId.get(b.id)!
    lanes.push({ r, b })
    const cy = b.y + b.h / 2
    if (b.group !== lastGroup) {
      put({ id: `grp-${b.group}`, x: 0, y: capMid(cy, SMALL), text: b.group === 'dasha' ? 'DAŚĀ' : b.group.toUpperCase(), size: SMALL, weight: 600, cls: 'sl-grp' })
      lastGroup = b.group
    }
    put({ id: `key-${r.id}`, x: KEY_X, y: capMid(cy, VAL), text: r.key, size: VAL, weight: 500, cls: 'sl-k' })
  }
  // the junctions' tags under the lanes, each centred on its column or moved into the plot (its column still under
  // it), 6 px clear of the last
  const junctions = dayJunctions(d.rows)
  const tagY = capMid(g.bracketY + BRACKET_H / 2, SMALL)
  let tagEnd = -Infinity
  for (const j of junctions) {
    const jx = timeX(tf, j.jd)
    const words = d.clockOf(j.jd)
    const half = measure(words, SMALL, 400) / 2
    const cx = Math.max(g.x0 + half, Math.min(g.x1 - half, jx))
    if (Math.abs(cx - jx) > half || cx - half < tagEnd + 6) continue
    const t = put({ id: `junc-${j.jd}`, x: cx, y: tagY, text: words, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'middle', title: `${j.rows.map((id) => byId.get(id)!.name).join(', ')} change at ${words}` })
    tagEnd = t.box.x1
  }
  // the lanes' words, before the strokes that must clear them
  const vys: SceneText[] = []
  for (const { r, b } of lanes) {
    const cy = b.y + b.h / 2
    if (r.message) {
      vys.push(put({ id: `msg-${r.id}`, x: g.x0 + LEAD, y: capMid(cy, SMALL), text: r.message, size: SMALL, weight: 400, cls: 'sl-msg sl-vyt', title: d.variesTitle }))
      continue
    }
    r.segments.forEach((s, i) => {
      const a = timeX(tf, s.start)
      const e = timeX(tf, s.end)
      // a picked seed's `Ketu · picked`, then its lord alone, then its fill (named in its title)
      const words = [s.label, s.short].find((w) => LEAD + measure(w, VAL, 400) + TAIL <= e - a)
      if (words !== undefined) put({ id: `val-${r.id}-${i}`, x: a + LEAD, y: capMid(cy, VAL), text: words, size: VAL, weight: 400, cls: 'sl-v', title: s.title })
    })
  }
  const clear = texts.map((t) => grow(t.box, CLEAR))
  // junction columns behind the lanes, from the first member's lane to the last's, and down to the tag when drawn
  for (const j of junctions) {
    const member = lanes.filter(({ r }) => j.rows.includes(r.id))
    const jx = timeX(tf, j.jd)
    const bottom = member[member.length - 1]!.b.y + member[member.length - 1]!.b.h
    const pieces = vPieces(jx, member[0]!.b.y, bottom, clear)
    if (pieces.length) sb.path('static', pieces, 'sl-junc', { frame: { name: 'day', v: j.jd } })
  }
  sb.count('junctions', junctions.length)
  for (const { r, b } of lanes) {
    if (r.message) sb.rect('static', g.x0, b.y, g.P, b.h, 'inst-lane', { stroked: true })
    else {
      r.segments.forEach((s, i) => {
        const a = timeX(tf, s.start)
        const e = timeX(tf, s.end)
        sb.rect('static', a, b.y, e - a, b.h, s.alt ? 'inst-seg-b' : 'inst-seg-a', { title: s.title, data: { row: r.id } })
        if (i > 0) sb.line('static', [a, b.y], [a, b.y + b.h], 'inst-fr', { frame: { name: 'day', v: s.start } })
      })
      sb.rect('static', g.x0, b.y, g.P, b.h, 'inst-lane', { stroked: true })
      // the seed picked in the Daśā view (W10): a 1.5 px outline inside its stretch, over the lane's edges
      for (const s of r.segments)
        if (s.picked) {
          const a = timeX(tf, s.start)
          const e = timeX(tf, s.end)
          sb.rect('static', a + PICK_INSET, b.y + PICK_INSET, e - a - 2 * PICK_INSET, b.h - 2 * PICK_INSET, 'sl-picked', { stroked: true, title: s.title, data: { row: r.id, picked: 1 } })
          sb.count('picked')
        }
    }
    sb.hit(`row-${r.id}`, { x0: g.x0, y0: b.y, x1: g.x1, y1: b.y + b.h }, `${r.name}${r.message ? `: ${r.message}` : ''}`, { key: r.id })
  }
  // the Varies mark (W16): a dotted rule 3 px under each undetermined lane's words
  for (const v of vys) sb.line('static', [v.box.x0, v.y + VY_DROP], [v.box.x1, v.y + VY_DROP], 'sl-vy', { title: d.variesTitle })
  sb.count('rows', g.rows.length)
  return sb.build()
}
