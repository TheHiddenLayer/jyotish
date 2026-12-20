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
import { ASCENT, DESCENT, grow, SceneBuilder, textBox, type Box, type FramePoint, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import {
  bracketEnds,
  bracketTail,
  CLOCK_LABEL,
  MAX_CHART_CHANGES,
  MS_PER_MIN,
  offsetSec,
  otherClockTag,
  otherClockTitle,
  segmentAt,
  segmentTitle,
  stretchWords,
  unitKey,
  valueWords,
  WINDOW_LABEL,
  type Bracket,
  type DayRow,
  type OtherClock,
  type SandhiRow,
  type SandhiSegment,
  type WindowMin,
} from './model'

/** The key column (x₀) and the right margin: P = body width − KEY_W − RIGHT_W. */
export const KEY_W = 200
export const RIGHT_W = 40
/** Key column stops: group captions at 0, row keys at 44, notes end at 188. */
export const KEY_X = 44
const NOTE_X = 188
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
/**
 * The room kept between the key line and the axis row for the probe's focus cap (IN-sandhi §4, SCOPE C93): the key
 * line's words, whose boxes end 1.1 px under its 10 px line, then stand 2.4 px above the cap, more than the knock-out's
 * 1.5 px halo, so the cap stands at every probe position and the probe always has its ring.
 */
const CAP_ROOM = 5
/** Spare height: +2 above the key line, +6 above the axis, rows up to 26, group gaps up to +6. */
const SPARE_KEY = 2
const SPARE_AXIS = 6
const ROW_MAX = 26
const GAP_MAX = 6
/** A row option's target (I6): 24 px, centred on its row. */
export const OPTION_H = 24
/**
 * A lane's box stands this far inside its row, top and bottom (T1-06's lane grammar, IN-sandhi §4): its fills, edges
 * and outline, so two lanes stand 2 px apart and a junction column shows only in the gaps between lanes.
 */
export const LANE_INSET = 1
/** The lane outline's stroke lies on the lane box's first and last pixel rows (half its 1 px inside the box). */
const OUTLINE_IN = LANE_INSET + 0.5
/**
 * The bracket's span narrower than this (px) draws its two ends as one tick at its centre (IN-sandhi §4): two 6 px ticks
 * joined by a line about 10 px long read as one glyph between the words (`−0:17 ⊢⊣ +0:24`); from 16 px the line is more
 * than twice the ticks' height and reads as a span.
 */
export const BRACKET_MIN_W = 16
/** Lane value labels (A1): 3 px lead, 2 px tail, 10.5 px; small words 10 px. */
const LEAD = 3
const TAIL = 2
const VAL = 10.5
const SMALL = 10
/** Strokes stop this far short of a text's box (the knock-out, 1.5 px halo; the probe's 2 px stroke one more). */
const CLEAR = 1.5
const PROBE_CLEAR = 2.5
/** An open end's word stands this far in from the chevron's tip: its 3.25 px depth, half its stroke, the 1.5 px halo, 0.75 to spare. */
const OPEN_INSET = 6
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
/** The focused probe (IN-sandhi §4): its stem's width. */
const PROBE_FOCUS_W = 4
/**
 * The probe's head (IN-sandhi §4), half-width, height and foot half-width: at rest 7 × 3; focused 11 × 3, its top 1 px
 * under the focus ring's cap (the target's 2 px ring runs 1 px either side of its top, 5 px above the axis row), so
 * the ring and the head never meet as one mark.
 */
export const PROBE_HEAD = { rest: [3.5, 3, 1], focus: [5.5, 3, 1.5] } as const
/** The probe's hit target starts this far above the axis row. */
export const PROBE_TOP = 5
/**
 * The outer edge of the probe's focus ring above the axis row (IN-sandhi §6): the target's 2 px ring runs 1 px either
 * side of its top, so the axis row's snap point stands here and a body resting there shows the ring's cap whole.
 */
export const PROBE_RING_TOP = PROBE_TOP + 1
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
  /**
   * The foot band's height: from the last lane's foot to the end of the bracket row (or the other clocks' row). A
   * scrolling body pins it as its footer under the last row its view shows whole (IN-sandhi §6, SCOPE C14).
   */
  footH: number
  scrolls: boolean
  /**
   * Snap points of a scrolling body: the top, the probe's focus ring's outer edge (6 px above the axis row), each later
   * row's option top. The end of the scroll is one of them (`h` is padded to it), so a body at its end cuts no text at
   * its top.
   */
  snaps: number[]
}

/** The top of the axis row's block: under the bar and the key line, or at the body's 8 px top with no bar. */
const headTop = (withBar: boolean): number => (withBar ? 8 + BAR_H + 3.5 + KEYLINE_H + 5.5 + CAP_ROOM : 8)

/** The foot band at the base pitch: the gap under the last lane, the bracket row and, with other clocks, their row. */
const footAt = (withClocks: boolean): number => GAP_H + BRACKET_H + (withClocks ? CLOCKS_GAP + CLOCKS_H : 0)

/**
 * The least body (IN-sandhi §6): the bar, the key line, the axis row and the first row above the footer, the pinned
 * bracket row (103 px; 61 px with no bar; 16 more with other clocks), so the probe's head, the window's clock, a whole
 * row and the bracket are always in view.
 */
export function bodyMinH(withBar: boolean, withClocks = false): number {
  return headTop(withBar) + AXIS_H + ROW_H + footAt(withClocks)
}

/**
 * The body's whole stack at the base pitch (IN-sandhi §2): the head (bar and key line), the axis row, the rows, a gap
 * per group, the bracket row and, with other clocks, their row. A body this tall or taller never scrolls; the host's
 * slots yield the card this much.
 */
export function naturalH(rows: readonly { group: string }[], withBar: boolean, withClocks = false): number {
  return headTop(withBar) + AXIS_H + rows.length * ROW_H + new Set(rows.map((r) => r.group)).size * GAP_H + BRACKET_H + (withClocks ? CLOCKS_GAP + CLOCKS_H : 0)
}

/**
 * What the card asks of its host (IN-sandhi §2): `whole`, its height with the body's whole stack at the base pitch, and
 * `rests`, ascending, the heights at which a body shorter than its stack ends its view, scrolled to the top, under a
 * whole row (`restBodies` with the card's chrome), so no band of empty surface stands under the footer.
 */
export interface SandhiNeed {
  whole: number
  rests: readonly number[]
}

/**
 * The scrolling body heights whose view (the body less the footer's strip), scrolled to the top, ends where a row ends
 * at the base pitch, from the first row's: the rests a host offers a body shorter than its stack (IN-sandhi §2, §6).
 */
export function restBodies(rows: readonly { id: string; group: string }[], withBar: boolean, withClocks = false): number[] {
  const natural = naturalH(rows, withBar, withClocks)
  return sandhiGeometry(0, 0, rows, withBar, withClocks)
    .rows.map((r) => r.y + r.h + footAt(withClocks))
    .filter((b) => b < natural)
}

/**
 * The card height a host gives out of `avail` px (IN-sandhi §2): the whole stack where it fits, else the tallest rest
 * that fits (the rest of `avail` goes back to the slots), else `avail`.
 */
export function restingCard(avail: number, need: SandhiNeed): number {
  if (avail >= need.whole) return need.whole
  const fit = need.rests.filter((r) => r <= avail)
  return fit.length ? Math.max(...fit) : avail
}

/** A row option's top (content px): its 24 px target centred on the row. */
export const optionTop = (b: Pick<RowBox, 'y' | 'h'>): number => b.y + b.h / 2 - OPTION_H / 2

/**
 * The band at the top of a scrolling body's view that the card's surface covers at scroll `s` (IN-sandhi §6): where
 * the view's top stands above a later row by less than its option inset (at that row's snap point, its option top),
 * the band down to the row, which would show the foot of the lane above cut by the view's edge (its fill, its outline
 * and the junction pieces in the gap); else none. Over the key column (`key`) it stops at the row, where the row's own
 * focus ring starts; over the lanes (`lanes`, from x₀) it runs LANE_INSET further, to the lane's box, as the junction
 * pieces do (`junctionPieces`), so no 1 px stub of them stands under the band (S12 review 1 of wave 3, shot 340).
 */
export function topCover(g: Pick<SandhiGeometry, 'rows'>, s: number): { key: number; lanes: number } {
  const to = (inset: number): number => {
    const r = g.rows.find((b, i) => i > 0 && s >= optionTop(b) - 1e-6 && s < b.y + inset)
    return r ? r.y + inset - s : 0
  }
  return { key: to(0), lanes: to(LANE_INSET) }
}

/**
 * The texts a scrolling body's view top cuts at scroll `s` (IN-sandhi §6): each text whose box (its descent included)
 * the view's top passes through, as the part of the box left in view, from the view's top and 0.5 px wider either side
 * for its anti-aliased edge. The card's surface covers each (SandhiLadder `TopCover`), so no fragment of a glyph shows
 * at the top: at the axis row's snap point the key line's descenders stood 1.5 px into the view (S12 review 1, shots
 * 354 and 356), where the probe's focus ring's cap stands too, so no band of the whole width can cover them.
 */
export function topTextCuts(texts: readonly Pick<SceneText, 'box'>[], s: number): Box[] {
  return texts.filter((t) => t.box.y0 < s - 1e-6 && t.box.y1 > s + 1e-6).map((t) => ({ x0: t.box.x0 - 0.5, y0: 0, x1: t.box.x1 + 0.5, y1: t.box.y1 - s }))
}

/**
 * Where a scrolling body's footer stands at scroll `s` in a body `bodyH` px tall (IN-sandhi §6, SCOPE C14): under the
 * last row, or the axis row, that the view shows whole above it, `cut` (content px), and the rows under it (the cue
 * names them). The footer is the foot band (the bracket row and the other clocks' row), never itself under the fold;
 * at the end of the scroll it stands at its own place, under the last row, and no row lies under it.
 */
export function foldOf(g: Pick<SandhiGeometry, 'tickY1' | 'rows' | 'footH'>, s: number, bodyH: number): { cut: number; below: RowBox[] } {
  const limit = s + bodyH - g.footH
  const ends = [g.tickY1, ...g.rows.map((r) => r.y + r.h)].filter((b) => b > s + 0.5 && b <= limit + 1e-6)
  const cut = ends.length ? Math.max(...ends) : limit
  return { cut, below: g.rows.filter((r) => r.y + r.h > cut + 0.5) }
}

/**
 * Where a scrolling body rests to keep a keyboard focus whole above its footer (IN-sandhi §6): `range` (content px)
 * against the scroll box at scroll `top`, `clientH` px tall over `scrollH` px of drawing; up to the last snap point at
 * or above its top, down to the first one that brings its bottom above the footer (or the end of the scroll), so the
 * body always rests at a snap point; null where the range is whole in the view already.
 */
export function restScroll(g: Pick<SandhiGeometry, 'snaps' | 'footH'>, box: { top: number; clientH: number; scrollH: number }, range: readonly [number, number]): number | null {
  const view = box.clientH - g.footH
  const end = box.scrollH - box.clientH
  const stops = [...g.snaps.filter((y) => y < end), end]
  if (range[0] < box.top) return Math.max(0, ...stops.filter((y) => y <= range[0]))
  if (range[1] > box.top + view) return Math.min(end, ...stops.filter((y) => y >= range[1] - view))
  return null
}

const GROUP_WORD: Readonly<Record<string, string>> = { lagna: 'Lagna', moon: 'Moon', day: 'Day', dasha: 'Daśā' }

/**
 * The fold cue (IN-sandhi §6, T1-06): the rows under the footer by their groups, `↓ 3 more rows: Moon, Day`, else
 * `↓ 3 more rows` where the groups do not fit the key column (to 188); its title names every row. Null with no row
 * under the footer (the end of the scroll).
 */
export function foldCue(below: readonly RowBox[], nameOf: (id: string) => string, num: (s: string) => string, measure: MeasureFn): { text: string; title: string } | null {
  if (!below.length) return null
  const count = `↓ ${num(String(below.length))} more ${below.length === 1 ? 'row' : 'rows'}`
  const full = `${count}: ${[...new Set(below.map((b) => GROUP_WORD[b.group] ?? b.group))].join(', ')}`
  return { text: measure(full, SMALL, 400) <= NOTE_X ? full : count, title: below.map((b) => nameOf(b.id)).join(', ') }
}

/**
 * The footer's drawing in a scrolling body (IN-sandhi §6, SCOPE C14): the scene's foot band, from the last lane's foot
 * to the end of the bracket row (or the other clocks' row; the day ladder's junction tags), moved up to y 0, each mark
 * cut to it (the probe's stem, the pins' and the other clocks' lines run on down into it), with no frame tags and no
 * hit targets: the drawing's own band, which the footer covers, is the one the checks read. With `cue`, the fold cue
 * stands in the bracket row's key column in place of the bracket's lead (T1-06: the footer's key column names what the
 * fold hides).
 */
export function footBand(scene: Scene, g: Pick<SandhiGeometry, 'w' | 'lanesBottom' | 'footH' | 'bracketY'>, cue: { text: string; title: string } | null, measure: MeasureFn): Scene {
  const y0 = g.lanesBottom
  const y1 = y0 + g.footH
  const inBand = (y: number): boolean => y >= y0 - 1e-6 && y <= y1 + 1e-6
  // a piece inside the band moves up; a vertical one is cut to it; any other is left out
  const cut = (pts: readonly Pt[]): Pt[] | null => {
    if (pts.every(([, y]) => inBand(y))) return pts.map(([x, y]): Pt => [x, y - y0])
    if (pts.length !== 2 || pts[0]![0] !== pts[1]![0]) return null
    const a = Math.max(y0, Math.min(pts[0]![1], pts[1]![1]))
    const b = Math.min(y1, Math.max(pts[0]![1], pts[1]![1]))
    return b > a
      ? [
          [pts[0]![0], a - y0],
          [pts[0]![0], b - y0],
        ]
      : null
  }
  const unframed = <M extends Mark>(m: M): M => {
    const out = { ...m }
    delete out.frame
    return out
  }
  const moved = (m: Mark): Mark | null => {
    if (m.t === 'line') {
      const p = cut([m.p0, m.p1])
      return p ? { ...unframed(m), p0: p[0]!, p1: p[1]! } : null
    }
    if (m.t === 'path') {
      const pieces = m.pieces.flatMap((pts) => {
        const c = cut(pts)
        return c ? [c] : []
      })
      return pieces.length ? { ...unframed(m), pieces } : null
    }
    if (m.t === 'rect') {
      const a = Math.max(y0, m.y)
      const b = Math.min(y1, m.y + m.h)
      return b > a + 1e-6 ? { ...unframed(m), y: a - y0, h: b - a } : null
    }
    return null
  }
  const marks = (ms: readonly Mark[]): Mark[] => ms.flatMap((m) => moved(m) ?? [])
  const lead = scene.text.find((t) => t.id === 'bra-lead')
  const text = scene.text
    .filter((t) => t.box.y0 >= y0 - 1e-6 && t.box.y1 <= y1 + 1e-6 && !(cue && t === lead))
    .map((t): SceneText => ({ ...t, y: t.y - y0, box: { ...t.box, y0: t.box.y0 - y0, y1: t.box.y1 - y0 } }))
  if (cue) {
    const y = capMid(g.bracketY + BRACKET_H / 2, SMALL) - y0
    const w = measure(cue.text, SMALL, 400)
    text.push({ id: 'fold-cue', x: 0, y, text: cue.text, size: SMALL, weight: 400, anchor: 'start', cls: 'sl-note sl-cue', w, box: textBox(0, y, w, SMALL, 'start'), title: cue.title })
  }
  return { w: g.w, h: g.footH, static: marks(scene.static), dynamic: marks(scene.dynamic), hit: [], text, counts: {}, frames: {}, regions: {} }
}

/**
 * Places the rows in a body `w` × `bodyH` (IN-sandhi §4). A body too short for the rows at their base pitch scrolls: the
 * drawing keeps the base pitch, its foot band is pinned as the footer under the last whole row (SCOPE C14), and the
 * drawing is padded under its stack so that the end of the scroll is a snap point whose view shows the last row whole
 * above the footer (IN-sandhi §6). Height left over once the pitch and the gaps reach their caps lies under the stack,
 * or, with `centre` (the day ladder, IN-sandhi §7), half above it.
 */
export function sandhiGeometry(w: number, bodyH: number, rows: readonly { id: string; group: string }[], withBar: boolean, withClocks = false, centre = false): SandhiGeometry {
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
  extra -= (gap - GAP_H) * groups.length
  const lift = centre ? Math.floor(extra / 2) : 0
  const barY = withBar ? 8 + lift : null
  const keyY = withBar ? 8 + lift + BAR_H + 3.5 + aboveKey : null
  const axisY = (keyY !== null ? keyY + KEYLINE_H + 5.5 + CAP_ROOM : 8 + lift) + aboveAxis
  const tickY0 = axisY + AXIS_H - 4.5
  const tickY1 = axisY + AXIS_H
  const out: RowBox[] = []
  // the probe's focus ring's cap begins 6 px above the axis row: the axis row's snap point shows it whole
  const snaps = withBar ? [0, axisY - PROBE_RING_TOP] : [0]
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
  const footH = (clocksY === null ? bracketY + BRACKET_H : clocksY + CLOCKS_H) - lanesBottom
  // a scrolling drawing ends where the body's view, resting at the first snap that shows the last row whole above the
  // footer (whose foot is then the stack's), ends
  const ends = snaps.filter((y) => y >= natural - bodyH)
  const h = scrolls ? Math.max(natural, (ends.length ? Math.min(...ends) : natural - bodyH) + bodyH) : bodyH
  return { w, h, x0: KEY_W, P: w - KEY_W - RIGHT_W, x1: w - RIGHT_W, barY, keyY, axisY, tickY0, tickY1, rows: out, lanesBottom, bracketY, clocksY, footH, scrolls, snaps }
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
  /** The ticks and their words: BT5's readings, null while they are in flight (the labels held, IN-sandhi §3). */
  ticks: readonly { ms: number; label: string | null }[]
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

/**
 * The bar's cell boxes (also the HTML overlay's buttons): each inset 1.5 px from its pitch, so cells stand 3 px apart
 * (IN-sandhi §4).
 */
export function barCells(g: SandhiGeometry, n: number): Box[] {
  if (g.barY === null) return []
  const pitch = g.P / n
  return Array.from({ length: n }, (_, i) => ({ x0: g.x0 + i * pitch + CELL_INSET, y0: g.barY! + 1, x1: g.x0 + (i + 1) * pitch - CELL_INSET, y1: g.barY! + BAR_H - 1 }))
}

/** A bar cell's inset from its pitch on each side. */
export const CELL_INSET = 1.5

/** A cell's words keep this much room from its edges, either side, for its suffix to stand (T1-06: `with 4 px to spare`). */
export const CELL_PAD = 4

/** A bar cell's words (IN-sandhi §4): its key, at 600, and its status's suffix, at 400, where the bar draws it. */
export interface CellWords {
  key: string
  suffix: string | null
}

/** A cell's suffix: the count of changes of a cell that flips within ±U (`>16` capped), `<2U` of one below resolution. */
function cellSuffix(c: BarCell, num: (s: string) => string): string | null {
  if (c.status === 'unstable') return num(c.count === null ? `>${MAX_CHART_CHANGES}` : String(c.count))
  return c.status === 'belowResolution' ? num('<2U') : null
}

/**
 * The word space between a cell's key and its suffix: read between two figures at 400, since the key and the suffix
 * are two texts and a lone space measures nothing in an SVG text (the kit's `wordGap`).
 */
export const cellSpace = (measure: MeasureFn): number => measure('0 0', SMALL, 400) - measure('00', SMALL, 400)

/** The advance of a cell's words: the key at 600, then a word space and the suffix at 400. */
export function cellWordsWidth(w: CellWords, measure: MeasureFn): number {
  return measure(w.key, SMALL, 600) + (w.suffix === null ? 0 : cellSpace(measure) + measure(w.suffix, SMALL, 400))
}

/**
 * The bar's words (IN-sandhi §4, T1-06): every cell says its key; one suffix rule per status, so a status's suffix
 * stands in every cell of that status where each fits its key, a space and the suffix with CELL_PAD either side, else in
 * none (the cell's title and its button's name always give its count). Figures in the display's numerals (`num`); the
 * varga key keeps its Latin digits.
 */
export function cellWords(cells: readonly BarCell[], boxes: readonly Box[], measure: MeasureFn, num: (s: string) => string = (x) => x): CellWords[] {
  const full = cells.map((c) => ({ key: c.varga, suffix: cellSuffix(c, num) }))
  const fits = (i: number): boolean => cellWordsWidth(full[i]!, measure) + 2 * CELL_PAD <= boxes[i]!.x1 - boxes[i]!.x0
  const fails = new Set(cells.flatMap((c, i) => (full[i]!.suffix !== null && !fits(i) ? [c.status] : [])))
  return full.map((w, i) => (fails.has(cells[i]!.status) ? { key: w.key, suffix: null } : w))
}

/** Pieces of a vertical stroke at x from y0 to y1, clear of the boxes. */
function vPieces(x: number, y0: number, y1: number, avoid: readonly Box[]): Pt[][] {
  return strokePieces([x, y0], [x, y1], avoid).map(([a, b]) => [a, b])
}

/** The probe's stem's shortest piece (IN-sandhi §4): a shorter one, left between two knock-outs, is not drawn. */
export const STEM_MIN = 4

/** The probe's stem's pieces (and t₀'s under it): vPieces less any piece shorter than STEM_MIN. */
function stemPieces(x: number, y0: number, y1: number, avoid: readonly Box[]): Pt[][] {
  return vPieces(x, y0, y1, avoid).filter(([a, b]) => Math.abs(b![1] - a![1]) >= STEM_MIN)
}

/** Vertical strokes gathered into one path, each vertex naming the instant (JD UT) its stroke stands at (frame `sl`). */
function vertical(): { add: (pieces: readonly Pt[][], jd: number) => void; draw: (sb: SceneBuilder, cls: string) => void } {
  const pieces: Pt[][] = []
  const path: FramePoint[][] = []
  return {
    add: (ps, jd) => {
      for (const p of ps) {
        pieces.push(p)
        path.push(p.map(() => ({ v: jd })))
      }
    },
    draw: (sb, cls) => {
      if (pieces.length) sb.path('static', pieces, cls, { frame: { name: 'sl', path } })
    },
  }
}

/**
 * A junction column's pieces (IN-sandhi §4): one per gap between two lanes from its first member's lane to its last's,
 * so it shows between the lanes and never in a lane's box (in a member's lane the member's own edge stands at its x);
 * broken clear of every text.
 */
function junctionPieces(x: number, lanes: readonly RowBox[], first: number, last: number, avoid: readonly Box[]): Pt[][] {
  return lanes.slice(first, last).flatMap((b, i) => vPieces(x, b.y + b.h - LANE_INSET, lanes[first + i + 1]!.y + LANE_INSET, avoid))
}

/** A lane's box (IN-sandhi §4): its row less LANE_INSET top and bottom. */
const laneBox = (b: Pick<RowBox, 'y' | 'h'>): { y: number; h: number } => ({ y: b.y + LANE_INSET, h: b.h - 2 * LANE_INSET })

/** A lane's outline (one closed piece of the lanes' path), its stroke on the lane box's first and last pixel rows. */
const outlineOf = (g: Pick<SandhiGeometry, 'x0' | 'x1'>, b: Pick<RowBox, 'y' | 'h'>): Pt[] => [
  [g.x0, b.y + OUTLINE_IN],
  [g.x1, b.y + OUTLINE_IN],
  [g.x1, b.y + b.h - OUTLINE_IN],
  [g.x0, b.y + b.h - OUTLINE_IN],
]

/**
 * The scene at rest (IN-sandhi §4): everything but the probe, the pins, the bracket line and the selection. With
 * `knock` false the strokes run whole through the plot's texts: SHIFT's frames, which hide those texts while the
 * window rescales, draw no gap round a word not drawn (IN-sandhi §6a).
 */
export function sandhiBase(d: SandhiData, g: SandhiGeometry, measure: MeasureFn, knock = true): Scene {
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
    const boxes = barCells(g, d.bar.length)
    const words = cellWords(d.bar, boxes, measure, d.num)
    boxes.forEach((b, i) => {
      const c = d.bar![i]!
      // T1-06's textures (INSTRUMENTS §1.5): a Lagna that holds is a solid cell, its words knocked out of it; one that
      // flips within ±U is outlined in --caution; one whose recorded sign lasts under 2U is the wash with a dotted
      // (conditional) outline
      const stable = c.status === 'stable'
      const cls = stable ? 'sl-cell sl-cell-s' : c.status === 'unstable' ? 'sl-cell sl-cell-u' : 'sl-cell sl-cell-b'
      sb.rect('static', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, cls, { stroked: true, data: { varga: c.varga } })
      // the key and its suffix centred together in the cell, the key at 600 and the suffix after a space at 400
      const w = words[i]!
      const tcls = stable ? 'sl-cell-t sl-cell-ts' : 'sl-cell-t'
      const ty = capMid((b.y0 + b.y1) / 2, SMALL)
      const kx = (b.x0 + b.x1) / 2 - cellWordsWidth(w, measure) / 2
      const k = put({ id: `cell-${c.varga}`, x: kx, y: ty, text: w.key, size: SMALL, weight: 600, cls: tcls })
      if (w.suffix !== null) put({ id: `cell-${c.varga}-n`, x: k.box.x1 + cellSpace(measure), y: ty, text: w.suffix, size: SMALL, weight: 400, cls: tcls })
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
        put({ id: `barkey-${i}`, x: x0 + SWATCH_W + 4, y: capMid(cy, SMALL), text: p.words, size: SMALL, weight: 400, cls: 'sl-note', data: { key: i } })
        x0 += SWATCH_W + 4 + p.w + 12
      })
    }
  }
  // the axis row: its caption and window in the key column, the tick labels over the ticks
  const acy = g.axisY + (AXIS_H - 4.5) / 2 + 0.25
  // the caption and the window share the key column (IN-sandhi §4): the caption shortens first (`IST UTC+05:30`), so
  // the window keeps its word under the bar's `U ±15 min` and the two figures are both named; then the window's
  // `Window` goes, for every preset alike (the longest preset's form decides); then the window's words (the header's
  // Window control still names the window)
  const fits = (cap: string, win: string): boolean => measure(cap, SMALL, 400) + 6 + measure(win, SMALL, 400) <= NOTE_X
  const pick =
    [d.axisCaption, d.axisCaptionShort].flatMap((c) => (fits(c, d.windowLongest) ? [{ cap: c, win: d.windowText }] : []))[0] ??
    [d.axisCaption, d.axisCaptionShort].flatMap((c) => (fits(c, d.windowShort) ? [{ cap: c, win: d.windowShort }] : []))[0] ??
    null
  put({ id: 'axis-cap', x: 0, y: capMid(acy, SMALL), text: pick?.cap ?? d.axisCaption, size: SMALL, weight: 400, cls: 'sl-note', title: d.axisCaption })
  if (pick) put({ id: 'axis-w', x: NOTE_X, y: capMid(acy, SMALL), text: pick.win, size: SMALL, weight: 400, cls: 'sl-note', anchor: 'end' })
  const wMs = d.windowMin * MS_PER_MIN
  let lastEnd = -Infinity
  for (const t of d.ticks) {
    const tx = x(t.ms)
    const anchor = t.ms <= -wMs ? 'start' : t.ms >= wMs ? 'end' : 'middle'
    // a label held while BT5 is in flight is not drawn (its band is the pending area, `pendingAreas`); the tick stands
    const box = t.label === null ? null : sb.textBoxAt(t.label, SMALL, 400, tx, capMid(acy, SMALL), anchor)
    if (t.label !== null && box && box.x0 >= lastEnd + 6) {
      put({ id: `tick-${t.ms}`, x: tx, y: capMid(acy, SMALL), text: t.label, size: SMALL, weight: t.ms === 0 ? 600 : 400, cls: t.ms === 0 ? 'sl-t0-t' : 'inst-tick-t', anchor })
      lastEnd = box.x1
    }
    // t₀'s tick is the t₀ hairline's head (sandhiState), broken as the probe's stem is where the probe stands on it: a
    // tick of its own showed a 2 px grey stub between the bold label's knock-out and the stem (S12 review 1)
    if (t.ms !== 0) sb.line('static', [tx, g.tickY0], [tx, g.tickY1], 'inst-fu', { frame: { name: 'sl', v: jdOf(d.jdUt, t.ms) } })
  }
  sb.count('ticks', d.ticks.length)
  // the band's caps on the axis (never full-height lines), where ±U ends inside the window
  if (d.uMs > 0 && d.uMs < wMs)
    for (const side of [-1, 1]) sb.line('static', [x(side * d.uMs), g.tickY0], [x(side * d.uMs), g.tickY1], 'sl-cap', { frame: { name: 'sl', v: jdOf(d.jdUt, side * d.uMs) } })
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
  // the stretches' words; no stretch draws a `<title>`: the plot's pointer title names the stretch under the pointer
  // (`stretchTitleAt`, SCOPE C36), so a hover anywhere over a stretch reads its title at one node for the whole drawing
  for (const { r, b } of lanes) {
    const cy = b.y + b.h / 2
    if (r.message) {
      put({ id: `msg-${r.id}`, x: g.x0 + LEAD, y: capMid(cy, SMALL), text: r.message, size: SMALL, weight: 400, cls: 'sl-msg', ...(r.messageTitle ? { title: r.messageTitle } : {}) })
      continue
    }
    // one form per row (IN-sandhi §4): the fullest form every stretch with room for any form can show, so once a
    // stretch of the row has room for its short name only, every stretch says its short name (a full name beside a
    // short one, `Aries Ta Ge`, read as two kinds of label), and the part names (BT2) stand in every stretch or none
    const formsOf = (s: SandhiSegment): string[] => [valueWords(r, s), stretchWords(r, s.value), stretchWords(r, s.value, true)]
    const fits = (s: SandhiSegment, words: string): boolean => LEAD + measure(words, VAL, s.birth ? 600 : 400) + TAIL <= x(s.to) - x(s.from)
    const form = Math.max(0, ...r.segments.filter((s) => s.listed).map((s) => formsOf(s).findIndex((w) => fits(s, w))))
    r.segments.forEach((s, i) => {
      const a = x(s.from)
      const room = x(s.to) - a
      if (!s.listed) {
        // a capped row's stretch past its listing says why, the cap's words (T1-06 Caps), the window dropped where
        // they have no room, then `not listed`; the stretch before the listing says `not listed` (IN-sandhi §4)
        const ladder = r.capped && i === r.segments.length - 1 ? [r.capped, r.cappedShort ?? r.capped, 'not listed'] : ['not listed']
        const words = ladder.find((wd) => LEAD + measure(wd, SMALL, 400) + TAIL <= room)
        if (words !== undefined) put({ id: `unl-${r.id}-${i}`, x: a + LEAD, y: capMid(cy, SMALL), text: words, size: SMALL, weight: 400, cls: 'sl-unl-t' })
        return
      }
      const weight = s.birth ? 600 : 400
      // the recorded vāra before sunrise says so where it is drawn (`Saturday, before sunrise`, the header's words, W17),
      // in the row's one form, before the words without the mark
      const own = formsOf(s).slice(form)
      const marked = s.birth && r.recordedMark ? [`${own[0]!}${r.recordedMark}`] : []
      const words = [...marked, ...own].find((wd) => fits(s, wd))
      if (words !== undefined)
        put({
          id: `val-${r.id}-${i}`,
          x: a + LEAD,
          y: capMid(cy, VAL),
          text: words,
          size: VAL,
          weight,
          cls: s.birth ? 'sl-v sl-v-rec' : 'sl-v',
          data: { row: r.id, ...(s.value !== null ? { value: s.value } : {}) },
        })
    })
  }
  const clear = knock ? texts.map((t) => grow(t.box, CLEAR)) : []
  // lanes: fills, the band over them, the junction columns, edges at the flips, outlines; each lane's box 1 px inside
  // its row, so the lanes stand apart (T1-06's lane grammar)
  for (const { r, b } of lanes) {
    // a message row (the polar Lagna, a vāra the engine does not give) takes no fill: it is drawn as a stretch not
    // listed is, the card's surface, the ±U band's plain wash over it (IN-sandhi §4): the engine lists no change for it
    if (r.message) continue
    const lb = laneBox(b)
    for (const s of r.segments) {
      const a = x(s.from)
      sb.rect('static', a, lb.y, x(s.to) - a, lb.h, !s.listed ? 'sl-unl' : s.alt ? 'inst-seg-b' : 'inst-seg-a', { data: { row: r.id, ...(s.value !== null ? { value: s.value } : {}) } })
      sb.count('laneSegments')
    }
  }
  // the ±U band, cut to the window: where U ≥ W it fills the plot, and the recorded stretch keeps its stronger step
  if (d.uMs > 0) {
    const ua = x(Math.max(-d.uMs, -wMs))
    const ub = x(Math.min(d.uMs, wMs))
    sb.rect('static', ua, g.tickY0, ub - ua, g.lanesBottom - g.tickY0, 'sl-band')
    for (const { r, b } of lanes) {
      const s = r.segments.find((z) => z.birth)
      if (!s) continue
      const a = Math.max(x(s.from), ua)
      const e = Math.min(x(s.to), ub)
      const lb = laneBox(b)
      if (e > a) sb.rect('static', a, lb.y, e - a, lb.h, 'sl-band-rec')
    }
  }
  // junction columns, behind the lanes (T1-06): one per flip two or more rows share, in the gaps between the lanes from
  // its first member's to its last's, so it never crosses a lane's box: a lane that does not flip there keeps its fill
  // whole, and in a member's lane the member's own edge stands at its x; all one path, each vertex naming its flip's
  // instant (IN-sandhi §4)
  const junctions = vertical()
  const boxes = lanes.map(({ b }) => b)
  for (const ms of d.shared) {
    const members = lanes.flatMap(({ r }, i) => (r.flips.includes(ms) ? [i] : []))
    if (members.length < 2) continue
    junctions.add(junctionPieces(x(ms), boxes, members[0]!, members[members.length - 1]!, clear), jdOf(d.jdUt, ms))
  }
  junctions.draw(sb, 'sl-junc')
  sb.count('junctions', d.shared.length)
  // the edges, in their lane's box, all one path, each vertex naming its flip's instant; the lane outlines one path
  // (IN-sandhi §4)
  const edges = vertical()
  for (const { r, b } of lanes) {
    const lb = laneBox(b)
    for (const ms of r.flips)
      edges.add(
        [
          [
            [x(ms), lb.y],
            [x(ms), lb.y + lb.h],
          ],
        ],
        jdOf(d.jdUt, ms),
      )
    sb.count('flips', r.flips.length)
  }
  edges.draw(sb, 'inst-fr')
  sb.path(
    'static',
    lanes.map(({ b }) => outlineOf(g, b)),
    'inst-lane',
    { closed: true },
  )
  // the bracket's words (its line is the state's: it must clear the pins' tags too)
  if (d.bracket) bracketTexts(sb, d, g, put)
  // the other clocks last: their lines run from the tick row down to the clocks row, clear of every text on the way
  if (g.clocksY !== null) otherClocksRow(sb, d, g, put, texts, knock)
  sb.count('rows', lanes.length)
  return sb.build()
}

/**
 * The title of the stretch under a point of the drawing (IN-sandhi §4), or null off the lanes: no stretch draws a
 * `<title>` (SCOPE C36), so the plot shows this as its own title wherever the pointer is over the stretch, its words
 * included.
 */
export function stretchTitleAt(d: Pick<SandhiData, 'rows' | 'windowMin' | 'num' | 'unlistedTitle'>, g: Pick<SandhiGeometry, 'x0' | 'P' | 'x1' | 'rows'>, x: number, y: number): string | null {
  const b = g.rows.find((r) => y >= r.y && y < r.y + r.h)
  const r = b && x >= g.x0 && x < g.x1 ? d.rows.find((z) => z.id === b.id) : undefined
  const s = r && !r.message ? segmentAt(r, msAt(g, d.windowMin, x)) : null
  return r && s ? segmentTitle(r, s, d.windowMin, d.num, d.unlistedTitle) : null
}

/**
 * The layers' held areas (R-R, IN-sandhi §3): each lane while BT1 is in flight, and the tick labels' band while BT5 is;
 * laid out at their final size, nothing drawn in them (ui/PendingSeries).
 */
export function pendingAreas(d: Pick<SandhiData, 'rows' | 'ticks'>, g: Pick<SandhiGeometry, 'x0' | 'x1' | 'rows' | 'axisY' | 'tickY0'>): { label: string; box: Box }[] {
  const out: { label: string; box: Box }[] = []
  const held = new Set(d.rows.filter((r) => r.pending).map((r) => r.id))
  for (const b of g.rows) if (held.has(b.id)) out.push({ label: WINDOW_LABEL, box: { x0: g.x0, y0: b.y, x1: g.x1, y1: b.y + b.h } })
  if (d.ticks.some((t) => t.label === null)) out.push({ label: CLOCK_LABEL, box: { x0: g.x0, y0: g.axisY, x1: g.x1, y1: g.tickY0 } })
  return out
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
function otherClocksRow(sb: SceneBuilder, d: SandhiData, g: SandhiGeometry, put: (t: Parameters<SceneBuilder['text']>[0]) => SceneText, texts: readonly SceneText[], knock: boolean): void {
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
  const clear = knock ? texts.map((t) => grow(t.box, CLEAR)) : []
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
  // inside the span an end's word stands 4 px in from a closed end's tick, OPEN_INSET from an open end's chevron tip
  const ia = span.openA ? OPEN_INSET : 4
  const ib = span.openB ? OPEN_INSET : 4
  const inside = span.b - span.a >= wl + wh + 16 + ia + ib
  const lo = inside ? { x: span.a + ia, anchor: 'start' as const } : span.a - 4 - wl >= g.x0 ? { x: span.a - 4, anchor: 'end' as const } : null
  const hi = inside ? { x: span.b - ib, anchor: 'end' as const } : span.b + 4 + wh <= g.x1 ? { x: span.b + 4, anchor: 'start' as const } : null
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

/**
 * The cap of the probe's focus ring (IN-sandhi §4): the target's ring (its 2 px stroke on the edge of the 24 px target
 * that starts PROBE_TOP above the axis row, and 1 px to spare), down to 1.5 px above the axis row, so the axis row's
 * texts grown by the knock-out's halo stay out of it. No pin's tag is placed in it, so no tag's knock-out cuts it.
 */
export function probeCapBox(g: Pick<SandhiGeometry, 'axisY'>, px: number): Box {
  return { x0: px - 14, y0: g.axisY - PROBE_TOP - 2, x1: px + 14, y1: g.axisY - CLEAR }
}

/**
 * The probe's focus ring (IN-sandhi §4; SCOPE C93: the probe always has one): the cap of its 24 px target's 2 px ring
 * over the head, centred on the stem, the area the mask draws. It always stands: the key line keeps CAP_ROOM over the
 * axis row, so no text grown by the knock-out's halo and no swatch of the bar's key stands in it, and no pin's tag is
 * placed in it (`placePinTags`). Null with no probe.
 */
export function probeRing(scene: Pick<Scene, 'hit'>, g: Pick<SandhiGeometry, 'axisY'>): Box | null {
  const hit = scene.hit.find((h) => h.key === 'probe')
  return hit ? probeCapBox(g, (hit.box.x0 + hit.box.x1) / 2) : null
}

/**
 * The pins' tags, placed in the axis row's band, the key line or the bracket row, within TAG_REACH of the pin (IN-sandhi
 * §4), clear of the probe's focus cap (`probeMs`) by the knock-out's halo.
 */
export function placePinTags(base: Scene, d: SandhiData, g: SandhiGeometry, pins: readonly number[], measure: MeasureFn, probeMs: number | null = null): PinTag[] {
  // every text, and the key line's swatches (a tag in the key line once sat on one)
  const swatches = base.static.flatMap((m): Box[] => (m.t === 'rect' && m.data?.key !== undefined ? [{ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h }] : []))
  const taken: Box[] = [...base.text.map((t) => t.box), ...swatches, ...(probeMs === null ? [] : [grow(probeCapBox(g, xOf(g, d.windowMin, probeMs)), CLEAR - 1)])]
  // (the cap is taken grown by the halo less the 1 px every tag keeps above and below, so a tag's knock-out, its box
  // grown 1.5 px, never meets it)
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

/**
 * The labels a drawn scene had no room for (SCOPE C21, IN-sandhi §5), in the words each would read in full: each other
 * clock's tag in the window or its edge chip beyond it, nearest t₀ first (`the War time −1:00:00 chip`), then each
 * pin's tag (`the P2 +4:12 tag`). Their lines stand; the card names these in its note, the drawing's name, the spoken
 * list and Copy as text.
 */
export function labelsLeftOut(scene: Scene, d: Pick<SandhiData, 'clocks' | 'num' | 'windowMin'>, pins: readonly number[]): string[] {
  const ids = new Set(scene.text.map((t) => t.id))
  const out: string[] = []
  // the clocks' row is drawn whenever the chart has other clocks; a run's shared tag names each of its clocks
  if (ids.has('alt-k')) {
    const drawn = new Set(scene.text.filter((t) => t.cls === 'sl-alt-t').flatMap((t) => t.text.split(' · ')))
    for (const c of d.clocks) {
      const words = otherClockTag(c, d.num)
      if (!drawn.has(words)) out.push(`the ${words} ${Math.abs(c.ms) < d.windowMin * MS_PER_MIN ? 'tag' : 'chip'}`)
    }
  }
  pins.forEach((ms, i) => {
    if (!ids.has(`pin-${i}`)) out.push(`the ${d.num(`P${i + 1} ${offsetSec(ms)}`)} tag`)
  })
  return out
}

/** A closed end's tick of the bracket: 6 px tall on its row's centre line. */
const tick = (x: number, cy: number): Pt[] => [
  [x, cy - 3],
  [x, cy + 3],
]

/** The scene at the instrument's state over its base: the bracket line, the pins, the selection, the probe; `knock` as sandhiBase's. */
export function sandhiState(base: Scene, d: SandhiData, g: SandhiGeometry, st: SandhiState, measure: MeasureFn, knock = true): { scene: Scene; tags: PinTag[] } {
  const sb = SceneBuilder.over(base, measure)
  const x = (ms: number): number => xOf(g, d.windowMin, ms)
  const tags = placePinTags(base, d, g, st.pins, measure, st.probeMs)
  const added: SceneText[] = []
  tags.forEach((t, i) => {
    if (t.text === null || t.box === null) return
    const left = t.box.x0 >= x(t.ms)
    added.push(sb.text({ id: `pin-${i}`, x: left ? t.box.x0 : t.box.x1, y: t.box.y0 + ASCENT * SMALL, text: t.text, size: SMALL, weight: PIN_TAG_WEIGHT, cls: 'sl-pin-t', anchor: left ? 'start' : 'end' }))
  })
  const clear = knock ? [...base.text, ...added].map((t) => grow(t.box, CLEAR)) : []
  // the probe's stem is broken wider than other strokes (its width): the 2 px stem PROBE_CLEAR, and focused the 4 px
  // stem as widely as its width (stemClear)
  const focused = st.focus === true
  const restClear = knock ? [...base.text, ...added].map((t) => grow(t.box, PROBE_CLEAR)) : []
  const stemClear = focused && knock ? [...base.text, ...added].map((t) => grow(t.box, CLEAR + PROBE_FOCUS_W / 2)) : restClear
  // t₀: a 1 px hairline from the tick row through the last lane, broken clear of every text; where the probe's stem
  // stands over it (the probe at t₀, the default), broken as widely as the stem, so no piece of t₀ shows at a break of
  // the stem (IN-sandhi §4)
  const t0x = x(0)
  const underStem = st.probeMs !== null && Math.abs(x(st.probeMs) - t0x) < (focused ? PROBE_FOCUS_W : 2) / 2 + 0.5
  const t0 = underStem ? stemPieces(t0x, g.tickY0, g.lanesBottom, stemClear) : vPieces(t0x, g.tickY0, g.lanesBottom, clear)
  if (t0.length) sb.path('dynamic', t0, 'sl-t0', { frame: { name: 'sl', v: d.jdUt } })
  // the bracket: a line broken clear of every text in its row (the pins' tags included; S12-A1), its end marks; a span
  // narrower than BRACKET_MIN_W is one tick at its centre, its ends said by their words (two ticks joined drew an `H`)
  if (d.bracket) {
    const cy = g.bracketY + BRACKET_H / 2
    const s = bracketSpan(d, g)
    // the line between the ends' words; at an open end its word stands by the chevron, with no line between them
    const loT = s.openA && knock ? base.text.find((t) => t.id === 'bra-lo' && t.box.x0 > s.a) : undefined
    const hiT = s.openB && knock ? base.text.find((t) => t.id === 'bra-hi' && t.box.x1 < s.b) : undefined
    const mid = (s.a + s.b) / 2
    if (!s.openA && !s.openB && s.b - s.a < BRACKET_MIN_W) sb.path('dynamic', [tick(mid, cy)], 'sl-bra')
    else {
      const pieces = strokePieces([s.a, cy], [s.b, cy], clear)
        .map(([a, b]) => [a, b] as Pt[])
        .filter(([a, b]) => !(loT && Math.max(a![0], b![0]) <= loT.box.x0) && !(hiT && Math.min(a![0], b![0]) >= hiT.box.x1))
      if (pieces.length) sb.path('dynamic', pieces, 'sl-bra')
      for (const [end, open, dir] of [
        [s.a, s.openA, -1],
        [s.b, s.openB, 1],
      ] as const) {
        const mark: Pt[] = open
          ? [
              [end - dir * 3.25, cy - 3],
              [end, cy],
              [end - dir * 3.25, cy + 3],
            ]
          : tick(end, cy)
        sb.path('dynamic', [mark], 'sl-bra', open ? {} : { frame: { name: 'sl', v: jdOf(d.jdUt, dir < 0 ? d.bracket.lo : d.bracket.hi) } })
      }
    }
  }
  // the pins: dashed lines from the tick row (or their tag's row) through the last lane, clear of every text; a pin
  // whose tag found no room is drawn all the same, its line whole (only the tag is left out). While the probe is
  // focused its cap stands between the key line and the axis row, and a pin's line is broken clear of it by the halo,
  // so a pin at the probe tagged in the key line keeps its tag and its line never enters the cap (S12 review 2 of wave
  // 4: the line ran through the cap's top stroke and on between the stroke and the head)
  const pinClear = focused && st.probeMs !== null ? [...clear, grow(probeCapBox(g, x(st.probeMs)), CLEAR)] : clear
  tags.forEach((t) => {
    const px = x(t.ms)
    const top = t.box === null ? g.tickY0 : Math.min(g.tickY0, t.box.y1 + 1)
    const bottom = t.box === null ? g.lanesBottom : Math.max(g.lanesBottom, t.box.y0 - 1)
    const pieces = vPieces(px, top, bottom, pinClear)
    if (pieces.length) sb.path('dynamic', pieces, 'sl-pin', { frame: { name: 'sl', v: jdOf(d.jdUt, t.ms) } })
    sb.count('pins')
  })
  // the selection (its 1.5 px ring inside the lane's box, over its outline) and the companion's link
  const sel = g.rows.find((r) => r.id === st.selected)
  if (sel) sb.rect('dynamic', g.x0, sel.y + LANE_INSET + 0.75, g.P, sel.h - 2 * LANE_INSET - 1.5, 'sl-selrow', { stroked: true })
  if (st.linked) {
    const row = d.rows.find((r) => r.id === st.linked!.row)
    const b = g.rows.find((r) => r.id === st.linked!.row)
    if (row && b)
      for (const s of row.segments)
        if (s.listed && s.value === st.linked.value) {
          const a = x(s.from)
          const lb = laneBox(b)
          sb.rect('dynamic', a, lb.y, x(s.to) - a, lb.h, 'sl-linked', { data: { row: row.id, value: s.value } })
          sb.count('linked')
        }
  }
  // the probe: the head above the axis row, the 2 px stem through the last lane, clear of every text by its knock-out;
  // focused, it is its own focus mark: the head 11 × 3 and over the 2 px stem a 4 px one, knocked out as widely, so
  // where a word stands too near for the 4 px stem (each lane's first words at −W) the 2 px stem shows and the focus
  // never takes length from the probe (the target's ring is the cap 1 px clear above the head, `probeRing`)
  if (st.probeMs !== null) {
    const px = x(st.probeMs)
    const top = g.axisY - 3
    const [hw, hh, foot] = focused ? PROBE_HEAD.focus : PROBE_HEAD.rest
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
      focused ? 'inst-now sl-now-f' : 'inst-now',
      { closed: true, stroked: false },
    )
    const at = jdOf(d.jdUt, st.probeMs)
    const rest = stemPieces(px, top + 3, g.lanesBottom, restClear)
    if (rest.length) sb.path('dynamic', rest, 'sl-probe', { frame: { name: 'sl', v: at } })
    const wide = focused ? stemPieces(px, top + 3, g.lanesBottom, stemClear) : []
    if (wide.length) sb.path('dynamic', wide, 'sl-probe sl-probe-f', { frame: { name: 'sl', v: at } })
    // the 24 px target, centred on the stem: the focus cap over the head is its ring's top (`probeRing`)
    sb.hit('probe', { x0: px - 12, y0: g.axisY - PROBE_TOP, x1: px + 12, y1: g.lanesBottom }, 'Trial time probe')
    sb.count('probe')
  }
  return { scene: sb.build(), tags }
}

// ---------------------------------------------------------------------------------------------- SHIFT

/** A SHIFT frame's mark: a tick of one window only carries its fade (kit/motion `MotionMark`). */
export type ShiftMark = Mark & { opacity?: number }

/** The marks drawn at an instant (or between instants): a window change rescales them; every other mark stands. */
const TIMED = new Set(['inst-seg-a', 'inst-seg-b', 'sl-unl', 'sl-band', 'sl-band-rec', 'inst-fr', 'sl-junc', 'sl-t0', 'inst-fu', 'sl-cap', 'sl-probe', 'inst-now', 'sl-pin', 'sl-bra', 'sl-linked', 'sl-alt'])

/**
 * SHIFT's frame for a window change (T1-06 Motion: an x rescale about t₀, IN-sandhi §6a): the marks of `union` (the
 * scene laid out at the wider window, `wUnion` min) at progress p from window `wFrom` to `wTo`, the scale's 1/W linear
 * in p. A timed mark's x is mapped about t₀ and cut to the plot (a vertical stroke outside it is left out); every
 * other mark stands. The two windows' ticks differ (±60 min ticks every 20 min, ±30 every 10): given `narrow`, the
 * scene laid out at the narrower window, a tick of one window only fades, out from the window left and in to the window
 * reached, as it moves (opacity 1 − p and p). At p = 0 the timed marks lie where the `wFrom` scene draws them, at p = 1
 * where the `wTo` scene does, its ticks and no others.
 */
export function windowShiftMarks(union: Scene, g: Pick<SandhiGeometry, 'x0' | 'P' | 'x1'>, wUnion: WindowMin, wFrom: WindowMin, wTo: WindowMin, p: number, narrow: Scene | null = null): ShiftMark[] {
  const c = g.x0 + g.P / 2
  const k = wUnion * ((1 - p) / wFrom + p / wTo)
  const X = (x: number): number => c + (x - c) * k
  const wNarrow = Math.min(wFrom, wTo)
  const tickAt = (m: Mark): number | null => (m.t === 'line' && m.cls.split(' ').includes('inst-fu') && m.frame && 'v' in m.frame ? m.frame.v : null)
  const ticksOf = (sc: Scene): Set<number> => new Set(sc.static.map(tickAt).filter((v): v is number => v !== null))
  const unionTicks = narrow && wNarrow !== wUnion ? ticksOf(union) : null
  const narrowTicks = narrow && wNarrow !== wUnion ? ticksOf(narrow) : null
  // a tick of the wider window only is in `union`: it fades out going to the narrower window, in coming from it
  const fadeOf = (toNarrow: boolean): number => (toNarrow === (wTo === wNarrow) ? p : 1 - p)
  const inside = (x: number): boolean => x >= g.x0 - 1e-6 && x <= g.x1 + 1e-6
  const clip = (x: number): number => Math.max(g.x0, Math.min(g.x1, x))
  const piece = (pts: readonly Pt[]): Pt[] | null => {
    const m = pts.map(([x, y]): Pt => [X(x), y])
    if (m.every(([x]) => inside(x))) return m
    // a stroke across the plot (the bracket) is cut to it; one standing outside it is left out
    return m.every(([, y]) => y === m[0]![1]) && m.some(([x]) => inside(x)) ? m.map(([x, y]): Pt => [clip(x), y]) : null
  }
  const out: ShiftMark[] = []
  for (const m of [...union.static, ...union.dynamic]) {
    const cls = m.cls.split(' ')
    // an edge chip's arrow goes with its words, hidden with the plot's texts while the window changes
    if (cls.includes('sl-alt-arw')) continue
    const tick = tickAt(m)
    if (!cls.some((c) => TIMED.has(c))) out.push(m)
    else if (m.t === 'line' && tick !== null && narrowTicks && !narrowTicks.has(tick)) {
      const pts = piece([m.p0, m.p1])
      if (pts) out.push({ ...m, p0: pts[0]!, p1: pts[1]!, opacity: fadeOf(false) })
    } else if (m.t === 'rect') {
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
      // a piece left out takes its vertices' values with it (the edges' and junctions' `FrameTag.path`)
      const kept = m.pieces.flatMap((pts, i) => {
        const q = piece(pts)
        return q ? [{ q, i }] : []
      })
      const vals = m.frame && 'path' in m.frame ? m.frame.path : null
      const tag = m.frame && vals ? { frame: { name: m.frame.name, path: kept.map(({ i }) => vals[i]!) } } : {}
      if (kept.length) out.push({ ...m, pieces: kept.map(({ q }) => q), ...tag })
    } else out.push(m)
  }
  // a tick of the narrower window only, placed where the union's layout would draw its instant, then mapped
  if (narrow && unionTicks)
    for (const m of narrow.static) {
      const tick = tickAt(m)
      if (m.t !== 'line' || tick === null || unionTicks.has(tick)) continue
      const xu = c + (m.p0[0] - c) * (wNarrow / wUnion)
      const pts = piece([
        [xu, m.p0[1]],
        [xu, m.p1[1]],
      ])
      if (pts) out.push({ ...m, p0: pts[0]!, p1: pts[1]!, opacity: fadeOf(true) })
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
  // the ticks' labels at one even step that keeps both ends of the day (IN-sandhi §7): every tick's where each label
  // stands 6 px clear of the next, else every second's, every fourth's, … (3, 6, 12 h), down to the two ends alone (and
  // the start alone where even they meet). A first-come pass kept `00:00` and dropped `03:00` and `24:00` at 1280 (S12
  // review 2 of wave 4). Every tick is drawn.
  const marks = d.ticks.map((t) => {
    const tx = timeX(tf, t.jd)
    const anchor = t.jd <= d.window.start ? 'start' : t.jd >= d.window.end ? 'end' : 'middle'
    return { t, tx, anchor, box: sb.textBoxAt(t.label, SMALL, 400, tx, capMid(acy, SMALL), anchor) } as const
  })
  const n = marks.length - 1
  const fits = (k: number): boolean => marks.every((m, i) => i % k !== 0 || i + k > n || marks[i + k]!.box.x0 >= m.box.x1 + 6)
  const step = Array.from({ length: Math.max(n, 0) }, (_, i) => i + 1).find((k) => n % k === 0 && fits(k)) ?? n + 1
  marks.forEach((m, i) => {
    if (i % step === 0) put({ id: `tick-${m.t.jd}`, x: m.tx, y: capMid(acy, SMALL), text: m.t.label, size: SMALL, weight: 400, cls: 'inst-tick-t', anchor: m.anchor })
    sb.line('static', [m.tx, g.tickY0], [m.tx, g.tickY1], 'inst-fu', { frame: { name: 'day', v: m.t.jd } })
  })
  const byId = new Map(d.rows.map((r) => [r.id, r]))
  let lastGroup = ''
  const lanes: { r: DayRow; b: RowBox }[] = []
  // the texts drawn over the Varies mark (W16), each with its rule's title
  const vys: { t: SceneText; title: string }[] = []
  for (const b of g.rows) {
    const r = byId.get(b.id)!
    lanes.push({ r, b })
    const cy = b.y + b.h / 2
    if (b.group !== lastGroup) {
      put({ id: `grp-${b.group}`, x: 0, y: capMid(cy, SMALL), text: b.group === 'dasha' ? 'DAŚĀ' : b.group.toUpperCase(), size: SMALL, weight: 600, cls: 'sl-grp' })
      lastGroup = b.group
    }
    const key = put({ id: `key-${r.id}`, x: KEY_X, y: capMid(cy, VAL), text: r.key, size: VAL, weight: 500, cls: 'sl-k', ...(r.note ? { title: r.note } : {}) })
    // a row whose head the birth time leaves open (Aṣṭottarī's applicability) keeps its key over the Varies mark (W16)
    if (r.note) vys.push({ t: key, title: r.note })
  }
  // the junctions' tags under the lanes, each centred on its column or moved into the plot (its column still under
  // it), 6 px clear of the last
  const junctions = dayJunctions(d.rows)
  const tagY = capMid(g.bracketY + BRACKET_H / 2, SMALL)
  const tags = new Map<number, SceneText>()
  let tagEnd = -Infinity
  for (const j of junctions) {
    const jx = timeX(tf, j.jd)
    const words = d.clockOf(j.jd)
    const half = measure(words, SMALL, 400) / 2
    const cx = Math.max(g.x0 + half, Math.min(g.x1 - half, jx))
    if (Math.abs(cx - jx) > half || cx - half < tagEnd + 6) continue
    const t = put({
      id: `junc-${j.jd}`,
      x: cx,
      y: tagY,
      text: words,
      size: SMALL,
      weight: 400,
      cls: 'sl-note',
      anchor: 'middle',
      title: `${j.rows.map((id) => byId.get(id)!.name).join(', ')} change at ${words}`,
    })
    tags.set(j.jd, t)
    tagEnd = t.box.x1
  }
  // the lanes' words, before the strokes that must clear them
  for (const { r, b } of lanes) {
    const cy = b.y + b.h / 2
    if (r.message) {
      vys.push({ t: put({ id: `msg-${r.id}`, x: g.x0 + LEAD, y: capMid(cy, SMALL), text: r.message, size: SMALL, weight: 400, cls: 'sl-msg sl-vyt', title: d.variesTitle }), title: d.variesTitle })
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
  // the lanes' fills first, each in its lane's box 1 px inside its row (T1-06's lane grammar, IN-sandhi §4)
  for (const { r, b } of lanes)
    if (!r.message)
      for (const s of r.segments) {
        const a = timeX(tf, s.start)
        const lb = laneBox(b)
        sb.rect('static', a, lb.y, timeX(tf, s.end) - a, lb.h, s.alt ? 'inst-seg-b' : 'inst-seg-a', { title: s.title, data: { row: r.id, ...(s.datum !== null ? { value: s.datum } : {}) } })
      }
  // junction columns behind the lanes, under the edges and the words: in the gaps between the lanes from the first
  // member's to the last's (a lane that does not change there keeps its fill whole); where the tag is drawn, a dashed
  // leader on down from the last member's lane through the lanes under it to the tag's top (cleared of it), so the tag
  // hangs from its own column (IN-sandhi §7)
  const boxes = lanes.map(({ b }) => b)
  for (const j of junctions) {
    const members = lanes.flatMap(({ r }, i) => (j.rows.includes(r.id) ? [i] : []))
    const jx = timeX(tf, j.jd)
    const last = boxes[members[members.length - 1]!]!
    const bottom = last.y + last.h - LANE_INSET
    const pieces = junctionPieces(jx, boxes, members[0]!, members[members.length - 1]!, clear)
    if (pieces.length) sb.path('static', pieces, 'sl-junc', { frame: { name: 'day', v: j.jd } })
    const tag = tags.get(j.jd)
    const lead = tag ? vPieces(jx, bottom, tag.box.y0 - CLEAR, clear) : []
    if (lead.length) sb.path('static', lead, 'sl-junc sl-lead', { frame: { name: 'day', v: j.jd } })
  }
  sb.count('junctions', junctions.length)
  for (const { r, b } of lanes) {
    const lb = laneBox(b)
    const outline = (): void => void sb.path('static', [outlineOf(g, b)], 'inst-lane', { closed: true })
    if (r.message) outline()
    else {
      for (const s of r.segments.slice(1)) sb.line('static', [timeX(tf, s.start), lb.y], [timeX(tf, s.start), lb.y + lb.h], 'inst-fr', { frame: { name: 'day', v: s.start } })
      outline()
      // the seed picked in the Daśā view (W10): a 1.5 px outline inside its stretch, over the lane's edges
      for (const s of r.segments)
        if (s.picked) {
          const a = timeX(tf, s.start)
          const e = timeX(tf, s.end)
          sb.rect('static', a + PICK_INSET, lb.y + PICK_INSET, e - a - 2 * PICK_INSET, lb.h - 2 * PICK_INSET, 'sl-picked', { stroked: true, title: s.title, data: { row: r.id, picked: 1 } })
          sb.count('picked')
        }
    }
    sb.hit(`row-${r.id}`, { x0: g.x0, y0: b.y, x1: g.x1, y1: b.y + b.h }, `${r.name}${r.message ? `: ${r.message}` : ''}`, { key: r.id })
  }
  // the Varies mark (W16): a dotted rule 3 px under each undetermined lane's words and each open row's key
  for (const v of vys) sb.line('static', [v.t.box.x0, v.t.y + VY_DROP], [v.t.box.x1, v.t.y + VY_DROP], 'sl-vy', { title: v.title })
  sb.count('rows', g.rows.length)
  return sb.build()
}
