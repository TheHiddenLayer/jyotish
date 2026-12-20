/**
 * The Gocara Strands' pure layout (INSTRUMENTS T1-03; docs/spec/redesign/IN-strands.md §3–§4, §6): the geometry (F4 ×
 * F5 over the plot, the Śani lane and the axis), the scene at rest (`stBase`: sign bands, gutter, staff lines, strands
 * with their widths, dashes, ghosts and labels, stations, BAV chips, contacts, kakṣyā dots, the lane and the axis) and
 * the scene at the tab's state (`stState`: the instant line, now, the hover preview and the selected strand in accent).
 *
 * Labels are placed, never forced: each tries its candidate slots in order and takes the first clear of every strand,
 * circle, ring, staff line and other text; one with none is left out and counted. Furniture (sign boundaries, kakṣyā
 * hairlines, year rules, staff lines, ghost strands) is broken around the texts the base places and passes under the
 * knock-out chips the state adds; strands, rings, circles and leaders are never broken and never pass under a text.
 */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { PlanetId, TransitContact, TransitLedger } from '@shared/types'
import { CAP_H } from '../../model/layout'
import { contraryWords } from '../../model/saturnCycle'
import { clipToBox, strokePieces } from '../../model/wheel'
import { lonStrandPath, lonY, scaleText, timeX, timeXInv, wrap180, wrap360, type LonFrame, type StrandSample, type TimeFrame } from '../kit/frames'
import type { MotionFrame, MotionMark, MotionText } from '../kit/motion'
import { pendingText } from '../kit/pending'
import { ASCENT, DESCENT, KIT_CLASS, SceneBuilder, grow, piecesD, type Box, type FramePoint, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { LANE_ZONES, WIDTH_PX, awaysIn, bySignLines, kxDotTitle, kxKeyTitle, laneKeyTitle, phaseWords, resumeWords, returnWords, returnsIn, widthClass, zonePassage, zoneWords, type GutterRow, type KxField, type LaneZone, type RefKind, type Staff, type StrandData, type Win, type ZoneOpen } from './model'

// ---------------------------------------------------------------------------------------------- geometry

/** Gutter width; the scene's top offset under the title row; the plot's height bounds; the bands below the plot. */
export const GUT = 56
export const TOPOFF = 7
export const HP_MAX = 552
export const HP_MIN = 300
/** Gap 4, lane 16, gap 4, axis 24. */
export const BELOW = 48
export const LANE_H = 16
/** The ghost margin beyond each seam, degrees. */
export const GHOST_DEG = 15
/** The chord tolerance (R16): no chord leaves the interpolant by more than this, px. */
export const CHORD_PX = 0.003
/** Station circle radius; contact ring radius; rings closer than this to a ring of a group join it (IN-strands §4). */
export const STN_R = 2.5
export const RING_R = 3
export const CT_GROUP = 12
/** A node's two hairlines, px off its unstroked centre (IN-strands §4): in the main band and its ghosts alike. */
const NODE_HAIRS = [-1, 1] as const

/** A node's two hairlines about its centre's pieces, clipped to the rows [y0, y1] (the plot, for a ghost). */
function nodeHairs(pieces: readonly (readonly Pt[])[], y0: number, y1: number): Pt[][] {
  return pieces.flatMap((pc) =>
    NODE_HAIRS.flatMap((o) =>
      clipBand(
        pc.map(([x, y]): Pt => [x, y + o]),
        y0,
        y1,
      ),
    ),
  )
}
/** Text sizes (IN-strands §4). */
const SL = { size: 11, weight: 600 } as const
const T10 = 10

/** The plot's height for a body of height h (IN-strands §3): `min(552, max(300, floor(h) − 55))`. */
export function plotHeight(h: number): number {
  return Math.min(HP_MAX, Math.max(HP_MIN, Math.floor(h) - TOPOFF - BELOW))
}

export interface StGeom {
  w: number
  h: number
  top: number
  hp: number
  /** px per degree, HP / 390. */
  k: number
  /** The plot's middle: the reference longitude. */
  yRef: number
  /** The main band (the 360° between the seams). */
  mainTop: number
  mainBot: number
  laneY: number
  axisY: number
  tf: TimeFrame
  lf: LonFrame
}

export function stGeom(w: number, h: number, win: Win, lonRef: number): StGeom {
  const hp = plotHeight(h)
  const k = hp / 390
  const yRef = TOPOFF + hp / 2
  return { w, h, top: TOPOFF, hp, k, yRef, mainTop: yRef - 180 * k, mainBot: yRef + 180 * k, laneY: TOPOFF + hp + 4, axisY: TOPOFF + hp + 24, tf: { x0: GUT, W: w - GUT, t0: win.start, t1: win.end }, lf: { yRef, k, lonRef } }
}

// ---------------------------------------------------------------------------------------------- strand sampling

/** A run of a strand with one width class and one dash: its samples in time order. */
export interface StrandRun {
  cls: 'w0' | 'w1' | 'w2' | 'w3' | 'nd'
  vakra: boolean
  sign: number
  samples: StrandSample[]
}

/**
 * A strand's runs over the window (IN-strands §3): cut at every ledger event (its sign entries and stations, where the
 * ledger's own longitude is drawn, R16), at its retrograde spans' ends and at the window's ends; each run's interpolant
 * is the series plus a linear blend of the ledger's corrections at its two ends (under 0.01°, so the run meets the
 * ledger's value at both), sampled until no chord leaves it by more than `tol` px.
 */
export function strandRuns(s: StrandData, g: StGeom, tol = CHORD_PX): StrandRun[] {
  const a0 = Math.max(g.tf.t0, s.series.start)
  const b0 = Math.min(g.tf.t1, s.series.end)
  if (!(b0 > a0)) return []
  const exact = new Map<number, number>()
  for (const e of s.exact) exact.set(e.t, e.lon)
  const cuts = new Set<number>([a0, b0])
  for (const e of s.exact) if (e.t > a0 && e.t < b0) cuts.add(e.t)
  for (const r of s.retro) {
    if (r.start > a0 && r.start < b0) cuts.add(r.start)
    if (r.end > a0 && r.end < b0) cuts.add(r.end)
  }
  const ts = [...cuts].sort((a, b) => a - b)
  const pxPerDay = g.tf.W / (g.tf.t1 - g.tf.t0)
  const out: StrandRun[] = []
  for (let i = 0; i + 1 < ts.length; i++) {
    const a = ts[i]!
    const b = ts[i + 1]!
    const sa = s.series.at(a)!
    const sb = s.series.at(b)!
    const ca = wrap180((exact.get(a) ?? sa) - sa)
    const cb = wrap180((exact.get(b) ?? sb) - sb)
    const f = (t: number): number => {
      const u = (t - a) / (b - a)
      return wrap360(s.series.at(t)! + ca * (1 - u) + cb * u)
    }
    const mid = (a + b) / 2
    const vakra = s.retro.some((r) => mid >= r.start && mid < r.end)
    const sign = Math.floor(f(mid) / 30) % 12
    const cls = s.node ? 'nd' : widthClass(s.bav ? s.bav[sign]! : null)
    out.push({ cls, vakra, sign, samples: sampleRun(f, a, b, pxPerDay, g.k, tol) })
  }
  return out
}

/** Adaptive samples of f over [a, b]: uniform at most 4 px apart, then halved wherever the chord misses the midpoint by more than tol px. */
function sampleRun(f: (t: number) => number, a: number, b: number, pxPerDay: number, k: number, tol: number): StrandSample[] {
  const n = Math.max(1, Math.ceil(((b - a) * pxPerDay) / 4))
  const pt = (t: number): StrandSample => ({ t, lon: f(t) })
  const out: StrandSample[] = [pt(a)]
  for (let i = 1; i <= n; i++) {
    const tb = i === n ? b : a + ((b - a) * i) / n
    // depth-first halving between the last sample and tb
    const stack: { s: StrandSample; d: number }[] = [{ s: pt(tb), d: 0 }]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const p = out[out.length - 1]!
      const tm = (p.t + top.s.t) / 2
      if (top.d < 18 && top.s.t - p.t > 1e-7) {
        const m = pt(tm)
        // the chord from p to top in px (unwrapped by the nearest difference), and the midpoint's distance from it
        const dx = (top.s.t - p.t) * pxPerDay
        const dy = -k * wrap180(top.s.lon - p.lon)
        const mx = (tm - p.t) * pxPerDay
        const my = -k * wrap180(m.lon - p.lon)
        const dev = Math.abs(dx * my - dy * mx) / Math.hypot(dx, dy)
        if (dev > tol) {
          stack.push({ s: m, d: top.d + 1 })
          continue
        }
      }
      out.push(top.s)
      stack.pop()
    }
  }
  return out
}

/** A polyline's pieces clipped to the horizontal band [ya, yb]. */
function clipBand(pts: readonly Pt[], ya: number, yb: number): Pt[][] {
  const out: Pt[][] = []
  let cur: Pt[] = []
  const box: Box = { x0: -1e9, x1: 1e9, y0: ya, y1: yb }
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i]!
    const q = pts[i + 1]!
    const span = clipToBox(p, q, box)
    if (!span) {
      if (cur.length > 1) out.push(cur)
      cur = []
      continue
    }
    const at = (u: number): Pt => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]
    const s0 = at(span[0])
    const s1 = at(span[1])
    if (span[0] > 0 || cur.length === 0) {
      if (cur.length > 1) out.push(cur)
      cur = [s0]
    }
    cur.push(s1)
    if (span[1] < 1) {
      if (cur.length > 1) out.push(cur)
      cur = []
    }
  }
  if (cur.length > 1) out.push(cur)
  return out
}

// ---------------------------------------------------------------------------------------------- obstacles

interface Seg {
  ax: number
  ay: number
  bx: number
  by: number
  half: number
  owner: string
}

/** An ink segment with its bounds, and the last query that read it (so a query reads it once across its x bins). */
interface BinSeg extends Seg {
  x0: number
  x1: number
  y0: number
  y1: number
  seen: number
}

const BIN = 16
const ptBox = (x: number, y: number, b: Box): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1))
function ptSeg(px: number, py: number, s: Seg): number {
  const dx = s.bx - s.ax
  const dy = s.by - s.ay
  const L = dx * dx + dy * dy
  const u = L ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / L)) : 0
  return Math.hypot(s.ax + u * dx - px, s.ay + u * dy - py)
}
function segBox(s: Seg, b: Box): number {
  if (clipToBox([s.ax, s.ay], [s.bx, s.by], b)) return 0
  return Math.min(ptBox(s.ax, s.ay, b), ptBox(s.bx, s.by, b), ptSeg(b.x0, b.y0, s), ptSeg(b.x1, b.y0, s), ptSeg(b.x0, b.y1, s), ptSeg(b.x1, b.y1, s))
}
function segsCross(a: Seg, p0: Pt, p1: Pt): boolean {
  const d = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  const d1 = d(p0[0], p0[1], p1[0], p1[1], a.ax, a.ay)
  const d2 = d(p0[0], p0[1], p1[0], p1[1], a.bx, a.by)
  const d3 = d(a.ax, a.ay, a.bx, a.by, p0[0], p0[1])
  const d4 = d(a.ax, a.ay, a.bx, a.by, p1[0], p1[1])
  return d1 * d2 <= 0 && d3 * d4 <= 0
}

/** The inks labels keep clear of: strand pieces (by x bins), circles and rings, staff lines. */
class Inks {
  private bins = new Map<number, BinSeg[]>()
  private rounds: { cx: number; cy: number; r: number; owner: string }[] = []
  private query = 0

  addLine(pts: readonly Pt[], half: number, owner: string): void {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!
      const b = pts[i + 1]!
      const s: BinSeg = { ax: a[0], ay: a[1], bx: b[0], by: b[1], half, owner, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), seen: 0 }
      const lo = Math.floor(Math.min(a[0], b[0]) / BIN)
      const hi = Math.floor(Math.max(a[0], b[0]) / BIN)
      for (let k = lo; k <= hi; k++) {
        const list = this.bins.get(k)
        if (list) list.push(s)
        else this.bins.set(k, [s])
      }
    }
  }

  addRound(cx: number, cy: number, r: number, owner: string): void {
    this.rounds.push({ cx, cy, r, owner })
  }

  /**
   * The segments whose ink can come within `reach` of the box, each once: a segment whose bounds stand farther than its
   * half width and `reach` from the box on either axis is farther than that from every point of it, so it is skipped.
   */
  private segsNear(b: Box, reach: number): BinSeg[] {
    const out: BinSeg[] = []
    const q = ++this.query
    for (let k = Math.floor((b.x0 - reach) / BIN); k <= Math.floor((b.x1 + reach) / BIN); k++)
      for (const s of this.bins.get(k) ?? []) {
        if (s.seen === q) continue
        s.seen = q
        const far = s.half + reach
        if (s.x0 - b.x1 > far || b.x0 - s.x1 > far || s.y0 - b.y1 > far || b.y0 - s.y1 > far) continue
        out.push(s)
      }
    return out
  }

  /** The least clearance (distance less half width) from each owner's ink to the box, for inks within `reach`. */
  clear(b: Box, reach: number): Map<string, number> {
    const out = new Map<string, number>()
    const put = (o: string, d: number): void => {
      if (d <= reach && d < (out.get(o) ?? Infinity)) out.set(o, d)
    }
    for (const s of this.segsNear(b, reach)) put(s.owner, segBox(s, b) - s.half)
    for (const c of this.rounds) put(c.owner, ptBox(c.cx, c.cy, b) - c.r - 0.5)
    return out
  }

  /** Whether the segment p0–p1 meets any ink but the owners in `except` (a leader's path). */
  meets(p0: Pt, p1: Pt, except: ReadonlySet<string>, pad: number): boolean {
    const b: Box = { x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), y0: Math.min(p0[1], p1[1]), y1: Math.max(p0[1], p1[1]) }
    for (const s of this.segsNear(b, 8)) {
      if (except.has(s.owner)) continue
      if (segsCross(s, p0, p1)) return true
      const lead: Seg = { ax: p0[0], ay: p0[1], bx: p1[0], by: p1[1], half: 0, owner: '' }
      if (Math.min(ptSeg(s.ax, s.ay, lead), ptSeg(s.bx, s.by, lead)) < s.half + pad) return true
    }
    for (const c of this.rounds) {
      if (except.has(c.owner)) continue
      const lead: Seg = { ax: p0[0], ay: p0[1], bx: p1[0], by: p1[1], half: 0, owner: '' }
      if (ptSeg(c.cx, c.cy, lead) < c.r + 0.5 + pad) return true
    }
    return false
  }
}

/** The gap between two boxes (negative where they overlap). */
const boxGap = (a: Box, b: Box): number => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1)

// ---------------------------------------------------------------------------------------------- input

/** One month start on the axis (in the transit place's zone): its instant, month 0–11 and year. */
export interface AxisTick {
  t: number
  month: number
  year: number
}

/** One day's start on the axis (a day mark, IN-strands §3): its instant, day of the month, month 0–11 and year. */
export interface DayTick extends AxisTick {
  day: number
}

/** A window this long or shorter (days) carries day marks between its month ticks (IN-strands §3). */
export const DAY_MARKS_DAYS = 100

export interface StLabels {
  /** A graha's or the Lagna's token in the label mode (`Sa`, `As`; Devanagari under `labels=hi`). */
  graha: (g: PlanetId | 'As') => string
  sign: (s: number) => string
  /** `sa-Deva` under Devanagari labels. */
  lang?: string
  num: (s: string) => string
  /** The house column's key: the reference's token. */
  refKey: string
  zone: (z: LaneZone) => { text: string; lang?: string }
  month: (m: number) => string
  /** A station's letter: `R`, `D`; `व`, `मा` under Devanagari labels (IN-strands §4). */
  station: (s: 'retrograde' | 'direct') => { text: string; lang?: string }
  /** The term in a node's `no aṣṭakavarga`, in the label script: `aṣṭakavarga` (`sa-Latn`), `अष्टकवर्ग` (`sa-Deva`). */
  avTerm: { text: string; lang: string }
}

export interface StTitles {
  /** A graha's English name, for titles. */
  graha: (g: PlanetId | 'As') => string
  /** A sign's full name, for the gutter's titles. */
  sign: (s: number) => string
  date: (jd: number) => string
  /** A GO5 contact in words (`contactWords`: by the Moon range's edge under an unknown time). */
  contact: (c: TransitContact) => string
  /** The contact as a screen reader hears it: the Moon range's edge in words, never °′″ (DESIGN §6; IN-strands §9). */
  contactSaid: (c: TransitContact) => string
  /** An unknown-time date's `i`-th Moon sign with its birth instants (`Words.moonSign`), for an open zone's title (§9). */
  moonSign: (i: number) => string
}

export interface StInput {
  win: Win
  ref: RefKind
  lonRef: number
  strands: readonly StrandData[]
  /** Strands whose series or ledger is pending (their area held, IN-strands §5). */
  pending: readonly PlanetId[]
  /** The ledger not landed yet: the Śani lane says `ledger: computing` (IN-strands §5). */
  ledgerPending: boolean
  contacts: readonly TransitContact[] | null
  staff: readonly Staff[]
  gutter: readonly GutterRow[]
  /** The focus graha's kakṣyā dots under `Background: Kakṣyā`, else null. */
  dots: KxField | null
  zones: TransitLedger['saturn'] | null
  /** Śani's zones the unknown birth time leaves open (`zonesOpen`): not drawn, said `undetermined` (IN-strands §9). */
  zonesOpen: readonly ZoneOpen[]
  ticks: readonly AxisTick[]
  /** The day starts inside the window where it is DAY_MARKS_DAYS or shorter, else none. */
  days: readonly DayTick[]
  /** The selected graha (its BAV chips shown, IN-strands §4). */
  selected: PlanetId | null
  labels: StLabels
  titles: StTitles
}

// ---------------------------------------------------------------------------------------------- base scene

const CLR = 2 // a label's clearance from any ink beyond its half width
const GAP = 5 // two labels apart
const KD_R = 1.5 // a kakṣyā dot's radius
const KD_INK = { on: KD_R, open: KD_R + 0.5 } as const // its ink's radius: the open dot's 1 px stroke straddles r
/**
 * A kakṣyā dot's x: the first, third, fifth and seventh kakṣyā of a sign at the plot's edge + 3, the others 4.5 px
 * further in (IN-strands §4). A kakṣyā is 2.9 px at HP 300, so one column fused neighbours; in two, the nearest dots
 * stand two kakṣyās apart in a column (5.8 px) or one apart across (√(4.5² + 2.9²) = 5.3 px), over the 4 px of two
 * open dots' inks and 1 px of clear space.
 */
const kdX = (k: number): number => GUT + 3 + (k % 2) * 4.5
const ASSOC = 2 // a label is nearer its own ink than any other by this much
const CO_PX = 2.5 // two strands this close read as one ink
const LEAD_CLR = 8 // a leader's letter keeps this far from every other mark
const RULE_CLR = 2 // a label keeps this far from a sign boundary where it can
const VY_DROP = 3 // the Varies mark's dotted rule under its words' baseline (W16)
const STUB_PX = 6 // a furniture piece shorter than this beside a text is left out
const STRAY_PX = 12 // and one shorter than this cut at both ends, or running from a cut to the plot's edge
const SEL_DROP = 1 // the selected strand label's underline under its text box, its ink clear of the box
const VY_SP = 3 // the word space between the undetermined zones' names and `undetermined`
const STAFF_HALF = 0.75 // a staff line's half width at the widest (the natal Candra's 1.5 px)

const textH = (size: number): number => (ASCENT + DESCENT) * size

/**
 * The pieces of a furniture line from p0 to p1, broken about texts and dots, that are drawn (IN-strands §4): the whole
 * line where nothing breaks it; else no piece under STUB_PX, and none under STRAY_PX that a break cuts at both ends or
 * that runs from a break to the plot's edge (it reads as a stray dash beside a label: `-Mo-As-`, `•–Mo`).
 */
function keptPieces(p0: Pt, p1: Pt, pieces: readonly [Pt, Pt][], plot: Box): [Pt, Pt][] {
  const same = (a: Pt, b: Pt): boolean => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6
  const edge = (q: Pt): boolean => q[0] <= plot.x0 + 1e-6 || q[0] >= plot.x1 - 1e-6 || q[1] <= plot.y0 + 1e-6 || q[1] >= plot.y1 - 1e-6
  return pieces.filter(([a, b]) => {
    const cutA = !same(a, p0)
    const cutB = !same(b, p1)
    if (!cutA && !cutB) return true
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    return len >= STUB_PX && (len >= STRAY_PX || !((cutA && cutB) || (cutA && edge(b)) || (cutB && edge(a))))
  })
}

interface Placer {
  sb: SceneBuilder
  inks: Inks
  taken: Box[]
  rules: number[]
  staffYs: number[]
  g: StGeom
  /** The least x a label's box may start at: inside the plot's keyboard ring (`ringLeft`) by 0.5 px, and 1 px in. */
  left: number
  /** The plot's texts placed so far, with their size and baseline: two on one baseline stand 2 em apart (`nearBeside`). */
  texts: { box: Box; size: number; base: number }[]
}

/** A text of the plot placed: its box taken, and its baseline kept for the beside-on-baseline spacing. */
function placeText(p: Placer, box: Box, size: number): void {
  p.taken.push(box)
  p.texts.push({ box, size, base: box.y1 - DESCENT * size })
}

/**
 * Whether a text box of `size` px stands beside a text placed before it on one baseline (their baselines within a line
 * of the larger) nearer than 2 em of the larger (ruling C21; IN-strands §4): `1 Ke` at 6 px reads as one word, and so
 * does a `1` 6 px above `Ke`'s baseline and 7 px left of it (review 2 of wave 3: half a line let it pass).
 */
function nearBeside(p: Placer, b: Box, size: number): boolean {
  const base = b.y1 - DESCENT * size
  return p.texts.some((t) => {
    const em = Math.max(size, t.size)
    return Math.abs(t.base - base) < em && Math.max(t.box.x0 - b.x1, b.x0 - t.box.x1) < 2 * em
  })
}

/**
 * Whether a box is a free slot for a label of `own` inks: inside the main band, clear of texts, inks, staff lines, and
 * (strict) the sign rules, and (`size`, a text's) 2 em from a text on its baseline. With `ink`, the clearances are the
 * text's ink's (a digit's cap height inside its box) and no ink enters the box itself. With `assoc`, its own ink is
 * nearer than any other by ASSOC, the staff lines in `lines` counted as other ink.
 */
function slotOk(p: Placer, b: Box, own: ReadonlySet<string>, o: { strict: boolean; staff: boolean; minOther: number; assoc: boolean; ink?: Box; lines?: readonly number[]; size?: number }): boolean {
  const { g } = p
  if (b.x0 < p.left || b.x1 > g.w - 1 || b.y0 < g.mainTop + 1 || b.y1 > g.mainBot - 1) return false
  if (p.taken.some((t) => boxGap(t, b) < GAP)) return false
  if (o.size !== undefined && nearBeside(p, b, o.size)) return false
  if (o.staff && p.staffYs.some((y) => y > b.y0 - CLR && y < b.y1 + CLR)) return false
  if (o.strict && p.rules.some((y) => y > b.y0 - RULE_CLR && y < b.y1 + RULE_CLR)) return false
  if (o.ink && [...p.inks.clear(b, 1).values()].some((d) => d < 0)) return false
  const near = p.inks.clear(o.ink ?? b, 40)
  let mine = Infinity
  let other = Infinity
  for (const [owner, d] of near) {
    if (own.has(owner)) mine = Math.min(mine, d)
    else other = Math.min(other, d)
  }
  if (mine < CLR - 1e-6 || other < o.minOther) return false
  if (!o.assoc) return true
  // the staff lines in `lines` are another owner's ink for the association: a letter or numeral across a staff line from
  // its own mark reads as the line's (IN-strands §4)
  const box = o.ink ?? b
  for (const y of o.lines ?? []) other = Math.min(other, Math.max(0, y - box.y1, box.y0 - y) - STAFF_HALF)
  return other >= mine + ASSOC
}

/** Whether a vertical leader from yS to yE meets a staff line's ink (its half width and 0.5 px about it). */
const crossesStaff = (p: Placer, yS: number, yE: number): boolean => p.staffYs.some((y) => y >= Math.min(yS, yE) - STAFF_HALF - 0.5 && y <= Math.max(yS, yE) + STAFF_HALF + 0.5)

/** The strand's y range over [x0, x1] (its polyline pieces), or null where it is not drawn there. */
function yRange(pieces: readonly (readonly Pt[])[], x0: number, x1: number): [number, number] | null {
  let lo = Infinity
  let hi = -Infinity
  for (const pc of pieces)
    for (let i = 0; i + 1 < pc.length; i++) {
      const a = pc[i]!
      const b = pc[i + 1]!
      if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1) continue
      const ya = a[0] < x0 && b[0] !== a[0] ? a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0]) : a[1]
      const yb = b[0] > x1 && b[0] !== a[0] ? a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0]) : b[1]
      lo = Math.min(lo, ya, yb)
      hi = Math.max(hi, ya, yb)
    }
  return lo <= hi ? [lo, hi] : null
}

/** A drawn strand: its main pieces by run (with its dash phase class), the pieces as one list, its half width at the widest. */
interface Drawn {
  s: StrandData
  runs: { run: StrandRun; pieces: Pt[][]; path: FramePoint[][]; cls: string }[]
  all: Pt[][]
  half: number
}

/** The vakra dash pattern's period (transits.css `.st-vk`: 4 on, 3 off), px. */
const VK_DASH = 7

/** A polyline's length, px. */
const polyLength = (pc: readonly Pt[]): number => pc.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pc[i - 1]![0], p[1] - pc[i - 1]![1]) : 0), 0)

const HALF = { w0: WIDTH_PX.w0 / 2, w1: WIDTH_PX.w1 / 2, w2: WIDTH_PX.w2 / 2, w3: WIDTH_PX.w3 / 2, nd: 1.375 } as const

/**
 * Each built scene's words for what it left out (`leftWords`): as shown, in the titles' printed words (the note line),
 * and as said (the drawing's name and the spoken list: a contact's Moon-range edge in words); a state over a base keeps
 * the base's.
 */
const LEFT = new WeakMap<Scene, { shown: readonly string[]; said: readonly string[] }>()

/**
 * What a scene left out for want of room, in words (ruling C21: never dropped silently), as shown or as `said`; none for
 * a scene not built here.
 */
export function leftWords(scene: Scene, said = false): readonly string[] {
  const l = LEFT.get(scene)
  return (said ? l?.said : l?.shown) ?? []
}

/** The scene at rest (IN-strands §3–§4). */
export function stBase(inp: StInput, g: StGeom, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.w, g.h, measure)
  // every text the base places, so the furniture can be broken around them
  const placed: SceneText[] = []
  const addText = (t: Parameters<SceneBuilder['text']>[0]): SceneText => {
    const r = sb.text(t)
    placed.push(r)
    return r
  }
  const { tf, lf, k } = g
  const L = inp.labels
  const lang = L.lang ? { lang: L.lang } : {}
  sb.frame('time', { kind: 'time', f: tf })
  sb.frame('lon', { kind: 'lon', f: lf, tf })
  const plot: Box = { x0: GUT, x1: g.w, y0: g.top, y1: g.top + g.hp }
  sb.region('plot', plot)
  // the date chips' room: the plot with the margin above it and the gap above the lane (IN-strands §3)
  sb.region('chips', { x0: GUT, x1: g.w, y0: 0, y1: g.laneY })
  sb.region('gutter', { x0: 0, x1: GUT, y0: 0, y1: g.top + g.hp })
  sb.region('lane', { x0: 0, x1: g.w, y0: g.laneY, y1: g.laneY + LANE_H })
  sb.region('axis', { x0: 0, x1: g.w, y0: g.axisY, y1: g.axisY + 24 })
  const xa = timeX(tf, Math.max(tf.t0, JD_UT_MIN))
  const xb = timeX(tf, Math.min(tf.t1, JD_UT_MAX))

  // -- sign bands (fills) and their boundaries' ys, main and ghost
  const bounds: { y: number; ghost: boolean }[] = []
  for (let s = 0; s < 12; s++) {
    const w0 = wrap180(30 * s - lf.lonRef)
    for (const off of [-360, 0, 360]) {
      const lo = Math.max(w0 + off, -180 - GHOST_DEG)
      const hi = Math.min(w0 + off + 30, 180 + GHOST_DEG)
      if (hi <= lo) continue
      const y0 = lf.yRef - k * hi
      const y1 = lf.yRef - k * lo
      for (const [a, b, ghost] of [
        [Math.max(y0, g.mainTop), Math.min(y1, g.mainBot), false],
        [y0, Math.min(y1, g.mainTop), true],
        [Math.max(y0, g.mainBot), y1, true],
      ] as const)
        if (b - a > 1e-9) sb.rect('static', GUT, a, g.w - GUT, b - a, `st-band ${s % 2 ? 'inst-bf-b' : 'inst-bf-a'}${ghost ? ' st-gh' : ''}`, { data: { sign: s } })
      const yb = lf.yRef - k * (w0 + off)
      if (yb > g.top + 1e-9 && yb < g.top + g.hp - 1e-9) bounds.push({ y: yb, ghost: yb < g.mainTop || yb > g.mainBot })
    }
  }
  const rules = bounds.filter((b) => !b.ghost).map((b) => b.y)

  // -- strands: runs, main pieces with their frame values, the obstacle index
  const inks = new Inks()
  const drawn: Drawn[] = inp.strands.map((s) => {
    // a vakra run after a vakra run (a cut at a sign entry) carries the dash pattern on from where the last one ended,
    // to the nearest px (the browser starts each piece's pattern at its dash offset), so no sliver of a dash stands at
    // the cut (IN-strands §4)
    let carry = 0
    let prevVakra = false
    const runs = strandRuns(s, g).map((run) => {
      const { pieces, path } = lonStrandPath(lf, tf, run.samples)
      const dp = run.vakra && prevVakra ? Math.round(carry) % VK_DASH : 0
      const last = pieces[pieces.length - 1]
      if (run.vakra && last) carry = (dp + polyLength(last)) % VK_DASH
      prevVakra = run.vakra && last !== undefined
      const cls = s.node ? 'st-nd' : `st-sd st-${run.cls}${run.vakra ? ` st-vk${dp ? ` st-dp${dp}` : ''}` : ''}`
      return { run, pieces, path, cls }
    })
    const all = runs.flatMap((r) => r.pieces)
    const half = s.node ? HALF.nd : Math.max(...runs.map((r) => HALF[r.run.cls]), HALF.w1)
    for (const r of runs) for (const pc of r.pieces) inks.addLine(pc, HALF[r.run.cls], s.body)
    return { s, runs, all, half }
  })

  // -- staff lines' ys (main band), the Moon range's band
  const staffY = (lon: number): number => lonY(lf, lon)
  const staffYs: number[] = []
  for (const st of inp.staff) {
    if (st.kind === 'moonRange') staffYs.push(staffY(st.lo), staffY(st.hi))
    else staffYs.push(staffY(st.lon))
  }

  // -- stations and contacts (circles and rings): ink for the placement
  const stations = drawn.flatMap((d) => d.s.stations.map((e) => ({ d, e, x: timeX(tf, e.jdUt), y: lonY(lf, e.lon) })))
  for (const st of stations) inks.addRound(st.x, st.y, STN_R, `stn:${st.e.body}:${st.e.jdUt}`)
  const contacts = (inp.contacts ?? []).map((c) => ({ c, x: timeX(tf, c.jdUt), y: lonY(lf, c.pointLon), key: `ct:${c.body}:${c.point}:${c.jdUt}` })).sort((a, b) => a.c.jdUt - b.c.jdUt)
  for (const ct of contacts) inks.addRound(ct.x, ct.y, RING_R, ct.key)
  // rings closer than 12 px to a ring of a group join it (one graha's or several): their inks under the 5 px two labels
  // keep, they read as one mark, and one numeral gives the group's passes (§4); a ring that joins two groups merges them
  const ctGroups: (typeof contacts)[] = []
  for (const ct of contacts) {
    const near = ctGroups.filter((q) => q.some((m) => Math.hypot(m.x - ct.x, m.y - ct.y) < CT_GROUP))
    const into = near[0] ?? []
    if (!near.length) ctGroups.push(into)
    for (const q of near.slice(1)) {
      into.push(...q)
      ctGroups.splice(ctGroups.indexOf(q), 1)
    }
    into.push(ct)
    into.sort((a, b) => a.c.jdUt - b.c.jdUt)
  }
  // the kakṣyā dots (Background Kakṣyā) down the plot's left edge: ink, so no label starts over them
  const kdots = (inp.dots?.dots ?? []).map((dot) => ({ dot, y: lonY(lf, 30 * dot.sign + 3.75 * dot.k + 1.875) })).filter((d) => d.y >= g.mainTop && d.y <= g.mainBot)
  for (const { dot, y } of kdots) inks.addRound(kdX(dot.k), y, KD_INK[dot.state], `kd:${dot.sign}:${dot.k}`)
  const P: Placer = { sb, inks, taken: [], rules, staffYs, g, left: GUT + 1, texts: [] }
  // each leader with the text it leads to (a SHIFT frame draws the two together)
  const leaders: { pts: Pt[]; for: string }[] = []

  // -- the gutter: key row in the top margin, then per sign part its sign, house and SAV
  const gutterTexts = (): void => {
    const keyY = g.mainTop - 4
    // the sign on the card's text edge (x 0); the columns' right edges, 31 and 53, each column 3 px clear of the one
    // before: a Devanagari sign abbreviation (वृश्चि) runs wider, and moves them right, the SAV column to 54.5 at most;
    // past that the two gaps shrink alike
    const signW = Math.max(...inp.gutter.map((r) => measure(L.sign(r.sign), T10, 500)))
    const houseW = Math.max(measure(L.num('12'), T10, 400), measure(L.num('1'), T10, 600))
    const savW = measure(L.num('00'), T10, 400)
    const gap = Math.min(3, (GUT - 1.5 - signW - houseW - savW) / 2)
    const houseX = Math.max(31, signW + gap + houseW)
    const savX = Math.max(53, houseX + gap + savW)
    // the keys: SAV over its column, the reference's right-aligned over the house column but 2 px short of SAV
    const savKeyX = savX - measure('SAV', T10, 400) - 2
    if (inp.gutter.some((r) => r.house !== null))
      P.taken.push(addText({ id: 'gk-h', x: Math.min(houseX, savKeyX), y: keyY, text: L.refKey, size: T10, weight: 400, cls: 'st-gk', anchor: 'end', region: 'gutter', title: 'House counted from the reference sign', ...lang }).box)
    if (inp.gutter.some((r) => r.sav !== null)) P.taken.push(addText({ id: 'gk-s', x: savX, y: keyY, text: 'SAV', size: T10, weight: 400, cls: 'st-gk', anchor: 'end', region: 'gutter', title: 'Natal sarvāṣṭakavarga of the sign' }).box)
    // the kakṣyā dots' key over the sign column (IN-strands §4): whose prastāra the dot column shows
    if (inp.dots) P.taken.push(addText({ id: 'gk-kx', x: 0, y: keyY, text: L.graha(inp.dots.focus), size: T10, weight: 400, cls: 'st-gk', region: 'gutter', title: kxKeyTitle(inp.dots.focus, inp.titles), ...lang }).box)
    for (const r of inp.gutter) {
      const w0 = wrap180(30 * r.sign - lf.lonRef)
      // the sign's part in the main band; split by a seam, its taller part
      const parts: [number, number][] = []
      for (const off of [-360, 0, 360]) {
        const lo = Math.max(w0 + off, -180)
        const hi = Math.min(w0 + off + 30, 180)
        if (hi > lo) parts.push([lf.yRef - k * hi, lf.yRef - k * lo])
      }
      const part = parts.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]
      if (!part || part[1] - part[0] < 14) continue
      const base = (part[0] + part[1]) / 2 + 3.6
      addText({ id: `gs-${r.sign}`, x: 0, y: base, text: L.sign(r.sign), size: T10, weight: 500, cls: 'st-gs', region: 'gutter', title: inp.titles.sign(r.sign), data: { sign: r.sign }, ...lang })
      if (r.house !== null) addText({ id: `gh-${r.sign}`, x: houseX, y: base, text: L.num(String(r.house)), size: T10, weight: r.house === 1 ? 600 : 400, cls: 'st-gh-n', anchor: 'end', region: 'gutter', data: { sign: r.sign, house: r.house } })
      if (r.sav !== null) addText({ id: `gv-${r.sign}`, x: savX, y: base, text: L.num(String(r.sav)), size: T10, weight: 400, cls: 'st-gv', anchor: 'end', region: 'gutter', data: { sign: r.sign, sav: r.sav } })
    }
  }
  gutterTexts()
  // every label of the plot stands inside its keyboard ring, whose left side clears the gutter's texts (IN-strands §6)
  P.left = Math.max(GUT + 1, ringLeft(placed) + 0.5)

  // -- the axis: month ticks, labels at the widest step that fits, the year at January; then the printed scale under the
  // gutter at the axis's left end, else at its right end, clear of every month label (IN-strands §3): the window's
  // months are labelled to its end. A January's year is never left out for another text. The first label the axis keeps
  // names its year where it is not a January (`Apr 2026`), unless that year would meet a January's label or tick (the
  // January after it names the year: review 2 of the green-up, `Oct 2026` across the 2027 rule)
  const ticks = inp.ticks.filter((t) => t.t >= tf.t0 && t.t < tf.t1)
  const monthPx = (30.44 * tf.W) / (tf.t1 - tf.t0)
  const widest = Math.max(measure('2088', T10, 500), ...Array.from({ length: 12 }, (_, m) => measure(L.month(m), T10, 400)))
  const step = [1, 2, 3, 6, 12].find((s) => s * monthPx >= widest + 8) ?? 12
  const monthTexts: { text: string; x: number; t: AxisTick; jan: boolean; box: Box }[] = []
  const yearXs: number[] = []
  const axisY = g.axisY + 16
  for (const t of ticks) {
    const x = timeX(tf, t.t)
    const jan = t.month === 0
    sb.line('static', [x, g.axisY], [x, g.axisY + (jan ? 6 : 4)], 'inst-fu', { frame: { name: 'time', v: t.t } })
    if (jan) yearXs.push(x)
    if (!jan && t.month % step !== 0) continue
    const text = jan ? L.num(String(t.year)) : L.month(t.month)
    const b = sb.textBoxAt(text, T10, jan ? 500 : 400, x + 2, axisY)
    if (b.x1 > g.w - 1 || monthTexts.some((o) => boxGap(o.box, b) < 4)) continue
    monthTexts.push({ text, x, t, jan, box: b })
  }
  // in the display's numerals, measured as drawn, as the axis's years beside it (INSTRUMENTS §1.10)
  const scaleWords = L.num(scaleText(1 / k))
  // the scale is no month label: it stands 2 em clear of every axis text on its baseline, as two labels side by side
  // (ruling C21's spacing; review 1 of wave 5: 6.5 to 9 px from the first month, `1 px = 0.70° Apr` read as one run)
  const SCALE_SP = 2 * T10
  // the end clear of every month label; else the end that meets no January's, in place of the labels it meets there;
  // else (a January's label within 2 em of each end) the end whose nearest January stands farthest from it, that
  // January kept where it stands 4 px clear: a January's year is never left out for the scale
  const scaleAt = ((): { x: number; anchor: 'start' | 'end' } => {
    const ends = (
      [
        { x: 0, anchor: 'start' },
        { x: g.w - 2, anchor: 'end' },
      ] as const
    ).map((at) => {
      const b = sb.textBoxAt(scaleWords, T10, 400, at.x, axisY, at.anchor)
      return { at, met: monthTexts.filter((o) => boxGap(o.box, b) < SCALE_SP), jan: Math.min(Infinity, ...monthTexts.filter((o) => o.jan).map((o) => boxGap(o.box, b))) }
    })
    return (ends.find((e) => e.met.length === 0) ?? ends.find((e) => !e.met.some((m) => m.jan)) ?? [...ends].sort((p, q) => q.jan - p.jan)[0]!).at
  })()
  const scale = addText({ id: 'ax-scale', x: scaleAt.x, y: axisY, text: scaleWords, size: T10, weight: 400, cls: 'st-ax', anchor: scaleAt.anchor, region: 'axis', title: 'The plot’s vertical scale (truncated)' })
  const kept = monthTexts.filter((m) => boxGap(scale.box, m.box) >= (m.jan ? 4 : SCALE_SP))
  // the first label kept, where it is not a January, followed by its year (500, a word space after the month) where that
  // year meets no January's label or tick; the later month labels the year's box meets left out
  const lead = kept[0]
  const leadYear = lead && !lead.jan ? { m: lead, x: lead.box.x1 + VY_SP, text: L.num(String(lead.t.year)) } : null
  const yearBox = leadYear ? sb.textBoxAt(leadYear.text, T10, 500, leadYear.x, axisY) : null
  const yearOk = yearBox !== null && yearBox.x1 <= g.w - 1 && boxGap(yearBox, scale.box) >= SCALE_SP && !kept.some((m) => m.jan && boxGap(yearBox, m.box) < 4) && !yearXs.some((x) => x >= yearBox.x0 - 1 && x <= yearBox.x1 + 1)
  const axisTexts: Box[] = [scale.box]
  // each month label's span along the axis, the first label's year after it (a word space on) in the same span
  const monthSpans: [number, number][] = []
  for (const m of kept) {
    if (yearOk && m !== lead && boxGap(yearBox, m.box) < 4) continue
    const b = addText({ id: `ax-${m.t.year}-${m.t.month}`, x: m.x + 2, y: axisY, text: m.text, size: T10, weight: m.jan ? 500 : 400, cls: m.jan ? 'st-axy' : 'st-ax', region: 'axis', title: inp.titles.date(m.t.t) }).box
    axisTexts.push(b)
    monthSpans.push([b.x0, yearOk && m === lead ? yearBox.x1 : b.x1])
  }
  if (yearOk && leadYear) axisTexts.push(addText({ id: `ax-${leadYear.m.t.year}-${leadYear.m.t.month}-y`, x: leadYear.x, y: axisY, text: leadYear.text, size: T10, weight: 500, cls: 'st-axy', region: 'axis', title: inp.titles.date(leadYear.m.t.t) }).box)
  // day marks (windows of 100 days or less): the densest of the prototype's sets whose labels and the month labels stand
  // 8 px apart; a day label with no month label before it names its month (`Mar 8`); one that meets a text is left out
  const days = inp.days.filter((d) => d.t > tf.t0 && d.t < tf.t1)
  const dayText = (d: DayTick, named: boolean): string => (named ? `${L.month(d.month)} ${L.num(String(d.day))}` : L.num(String(d.day)))
  const daySet = days.length
    ? [[6, 11, 16, 21, 26], [8, 15, 22], [15]].find((set) => {
        const xs = [...monthSpans, ...days.filter((d) => set.includes(d.day)).map((d): [number, number] => [timeX(tf, d.t) + 2, timeX(tf, d.t) + 2 + measure(dayText(d, false), T10, 400)])].sort((a, b) => a[0] - b[0])
        return xs.every(([x0], i) => i === 0 || x0 - xs[i - 1]![1] >= 8)
      })
    : undefined
  let named = false
  for (const d of daySet ? days.filter((q) => daySet.includes(q.day)) : []) {
    const x = timeX(tf, d.t)
    sb.line('static', [x, g.axisY], [x, g.axisY + 3], 'inst-fu', { frame: { name: 'time', v: d.t } })
    const text = dayText(d, !named && !monthSpans.some(([x0]) => x0 < x))
    const b = sb.textBoxAt(text, T10, 400, x + 2, axisY)
    if (b.x1 > g.w - 1 || axisTexts.some((o) => boxGap(o, b) < (o === scale.box ? SCALE_SP : 4))) continue
    named = true
    axisTexts.push(addText({ id: `ax-d-${d.year}-${d.month}-${d.day}`, x: x + 2, y: axisY, text, size: T10, weight: 400, cls: 'st-ax', region: 'axis', title: inp.titles.date(d.t) }).box)
    sb.count('dayMarks')
  }

  // what no place clears, in words (ruling C21): the card's note as shown; the spoken list, Copy as text and the
  // drawing's name as said (`said` differs only where a contact's Moon-range edge is in it)
  const left: string[] = []
  const leftSaid: string[] = []
  const leave = (shown: string, said = shown): void => {
    left.push(shown)
    leftSaid.push(said)
  }

  // -- the Śani lane: merged zone spans, Sāṛhe Sātī's phase ticks and numerals, names where they fit; where two zones'
  // passages overlap, the lane splits in halves over the overlap alone (IN-strands §4)
  const laneMarks: (() => void)[] = []
  const laneTexts: Box[] = []
  const openLane = inp.zonesOpen.filter((o): o is ZoneOpen & { zone: LaneZone } => (LANE_ZONES as readonly string[]).includes(o.zone))
  if (inp.zones) {
    const zones = inp.zones
    // the passages drawn: those the window shows half a px or more of, each with its x extent in the lane
    const spans = LANE_ZONES.filter((z) => !openLane.some((o) => o.zone === z))
      .flatMap((z) => zones[z].merged.filter((m) => m.end > tf.t0 && m.start < tf.t1).map((m) => ({ z, m, x0: Math.max(GUT, timeX(tf, m.start)), x1: Math.min(g.w, timeX(tf, m.end)) })))
      .filter((sp) => sp.x1 - sp.x0 >= 0.5)
    type LaneSpan = (typeof spans)[number]
    // the half a passage takes where it meets another: Sāṛhe Sātī the upper, Aṣṭama the lower, Kaṇṭaka the one the zone
    // it meets leaves
    const halfOf = (a: LaneSpan, b: LaneSpan): 'top' | 'bottom' => (a.z === 'sadeSati' ? 'top' : a.z === 'ashtama' ? 'bottom' : b.z === 'ashtama' ? 'top' : 'bottom')
    /**
     * A passage's stretches along the lane: the full height where it stands alone, its half where it meets another; and
     * `away` where Śani is out of the zone inside the passage (between its raw intervals, transits §4.2: the merged
     * passage bridges a retrograde exit), drawn open so the lane never claims the zone there (review 1 of wave 5).
     */
    const stretches = (sp: LaneSpan): { x0: number; x1: number; half: 'full' | 'top' | 'bottom'; away: boolean }[] => {
      const others = spans.filter((o) => o !== sp && o.m.start < sp.m.end && sp.m.start < o.m.end)
      const aways = awaysIn(zones[sp.z].raw, sp.m.start, sp.m.end, null)
        .filter((a) => a.raw === null)
        .map((a) => [Math.max(sp.x0, timeX(tf, a.start)), Math.min(sp.x1, timeX(tf, a.end))] as const)
        .filter(([a, b]) => b - a >= 0.5)
      const xs = [...new Set([sp.x0, sp.x1, ...[...others.flatMap((o) => [o.x0, o.x1]), ...aways.flat()].filter((x) => x > sp.x0 && x < sp.x1)])].sort((a, b) => a - b)
      const out: { x0: number; x1: number; half: 'full' | 'top' | 'bottom'; away: boolean }[] = []
      for (let i = 0; i + 1 < xs.length; i++) {
        const mid = (xs[i]! + xs[i + 1]!) / 2
        const o = others.find((q) => q.x0 < mid && q.x1 > mid)
        const half = o ? halfOf(sp, o) : 'full'
        const away = aways.some(([a, b]) => a < mid && b > mid)
        const last = out[out.length - 1]
        if (last && last.half === half && last.away === away) last.x1 = xs[i + 1]!
        else out.push({ x0: xs[i]!, x1: xs[i + 1]!, half, away })
      }
      return out
    }
    const topOf = (h: 'full' | 'top' | 'bottom'): number => g.laneY + (h === 'bottom' ? LANE_H / 2 : 0)
    const botOf = (h: 'full' | 'top' | 'bottom'): number => g.laneY + (h === 'top' ? LANE_H / 2 : LANE_H)
    const base = g.laneY + 11.5
    /** A text centred in one of `room`'s stretches, widest first, 2 px clear of its ends; null where none holds it. */
    const centredIn = (text: string, room: readonly (readonly [number, number])[]): number | null => {
      for (const [a, b] of [...room].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))) {
        const bx = sb.textBoxAt(text, T10, 600, (a + b) / 2, base, 'middle')
        if (bx.x0 >= a + 2 && bx.x1 <= b - 2) return (a + b) / 2
      }
      return null
    }
    // the passages the window's edges cut, and the full-height stretch at each cut end (the `‹`/`›` after the names)
    const cutEnds: { lo: readonly [number, number] | null; hi: readonly [number, number] | null; title: string; z: LaneZone; start: number }[] = []
    for (const sp of spans) {
      const { x0, x1 } = sp
      const parts = stretches(sp)
      const zname = L.zone(sp.z)
      const title = L.num(zonePassage(sp.z, sp.m, zones, inp.titles.date))
      const data = { zone: sp.z, start: sp.m.start, end: sp.m.end }
      // a zone the window's edge cuts is open on that side: its fill runs to the edge with no closing stroke there, so it
      // never reads as the passage's start or end (IN-strands §4; review 2)
      const cutLo = timeX(tf, sp.m.start) < GUT
      const cutHi = timeX(tf, sp.m.end) > g.w
      const whole = parts.length === 1 && parts[0]!.half === 'full' && !parts[0]!.away
      if (whole && !cutLo && !cutHi) laneMarks.push(() => sb.rect('static', x0, g.laneY, x1 - x0, LANE_H, `st-zn st-zn-${sp.z}`, { stroked: true, title, data: { ...data, half: 'full' } }))
      else {
        // its stretches unstroked, the outline drawn as lines: the top and foot of each stretch (dashed and unfilled where
        // Śani is out of the zone), a step where the height changes, and the ends the window does not cut
        laneMarks.push(() => {
          for (const p of parts) if (!p.away) sb.rect('static', p.x0, topOf(p.half), p.x1 - p.x0, botOf(p.half) - topOf(p.half), `st-zn st-zn-${sp.z} st-zn-part${cutLo || cutHi ? ' st-zn-cut' : ''}`, { title, data: { ...data, half: p.half } })
          parts.forEach((p, i) => {
            const edge = p.away ? 'st-ze st-ze-away' : 'st-ze'
            sb.line('static', [p.x0, topOf(p.half)], [p.x1, topOf(p.half)], edge, { title })
            sb.line('static', [p.x0, botOf(p.half)], [p.x1, botOf(p.half)], edge, { title })
            const q = parts[i + 1]
            if (!q) return
            for (const [ya, yb] of [
              [topOf(p.half), topOf(q.half)],
              [botOf(p.half), botOf(q.half)],
            ] as const)
              if (ya !== yb) sb.line('static', [p.x1, Math.min(ya, yb)], [p.x1, Math.max(ya, yb)], 'st-ze', { title })
          })
          const first = parts[0]!
          const last = parts[parts.length - 1]!
          if (!cutLo) sb.line('static', [x0, topOf(first.half)], [x0, botOf(first.half)], 'st-ze', { title })
          if (!cutHi) sb.line('static', [x1, topOf(last.half)], [x1, botOf(last.half)], 'st-ze', { title })
        })
      }
      const end = (p: (typeof parts)[number], cut: boolean): readonly [number, number] | null => (cut && p.half === 'full' ? [p.x0, p.x1] : null)
      if (cutLo || cutHi) cutEnds.push({ lo: end(parts[0]!, cutLo), hi: end(parts[parts.length - 1]!, cutHi), title, z: sp.z, start: sp.m.start })
      sb.count('zoneSpans')
      // the name stands in a full-height stretch (a half holds no 10 px text); one with none is counted (C21)
      const full = parts.filter((p) => p.half === 'full' && !p.away).map((p) => [p.x0, p.x1] as const)
      if (sp.z === 'sadeSati') {
        // a phase tick: the phase it starts in its data, on the stretch it stands in, where it falls inside the span drawn
        const tick = (t: number, phase: 1 | 2 | 3, title: string): void => {
          const a = timeX(tf, t)
          if (a <= x0 + 0.5 || a >= x1 - 0.5) return
          const at = parts.find((p) => a >= p.x0 && a < p.x1) ?? parts[parts.length - 1]!
          laneMarks.push(() => sb.line('static', [a, topOf(at.half)], [a, botOf(at.half)], 'st-ph', { frame: { name: 'time', v: t }, title: L.num(title), data: { phase } }))
        }
        // the full-height room inside [a, b], less the stretches in `out`
        const roomIn = (a: number, b: number, out: readonly (readonly [number, number])[]): (readonly [number, number])[] =>
          full.flatMap(([p, q]) => {
            let pieces: (readonly [number, number])[] = [[Math.max(p, a), Math.min(q, b)]]
            for (const [u, v] of out) pieces = pieces.flatMap(([c, d]) => (v <= c || u >= d ? [[c, d] as const] : [[c, u] as const, [v, d] as const]))
            return pieces.filter(([c, d]) => d > c)
          })
        for (const ph of sp.m.phases) {
          const a = Math.max(x0, timeX(tf, ph.start))
          const b = Math.min(x1, timeX(tf, ph.end))
          if (ph.start > sp.m.start) tick(ph.start, ph.phase, phaseWords(ph, sp.m, zones, inp.titles.date, false))
          // the phase's returns: where Śani is back in another phase's house inside it (the raw intervals stay
          // authoritative, transits §4.3); the phase's numeral never stands in one (IN-strands §4; review 2 of wave 5)
          const returns = returnsIn(zones.sadeSati.raw, ph)
          const retX = returns.map((r) => [Math.max(x0, timeX(tf, r.start)), Math.min(x1, timeX(tf, r.end))] as const)
          if (b - a >= 0.5) {
            const room = roomIn(a, b, retX)
            const phaseTitle = L.num(phaseWords(ph, sp.m, zones, inp.titles.date))
            const fullText = `${zname.text} ${L.num(String(ph.phase))}`
            const placed = [fullText, L.num(String(ph.phase))].some((text) => {
              const cx = centredIn(text, room)
              if (cx === null) return false
              laneTexts.push(addText({ id: `zn-${sp.m.start}-${ph.phase}`, x: cx, y: base, text, size: T10, weight: 600, cls: 'st-znt', anchor: 'middle', region: 'lane', title: phaseTitle, data: { phase: ph.phase }, ...(text === fullText && zname.lang ? { lang: zname.lang } : {}) }).box)
              return true
            })
            if (!placed) {
              sb.count('zoneNamesLeft')
              leave(`the phase numeral of ${phaseTitle}`)
            }
          }
          // each return: a tick at its start titled by the phase Śani is back in, one at its end by the phase he
          // resumes (where the phase goes on), and its own phase's numeral alone where a full-height stretch holds it
          returns.forEach((r, i) => {
            const title = returnWords(r, inp.titles.date)
            tick(r.start, r.raw.phase, title)
            if (r.end < ph.end) tick(r.end, ph.phase, resumeWords(ph, sp.m, zones, r.end, inp.titles.date))
            const [ra, rb] = retX[i]!
            if (rb - ra < 0.5) return
            const text = L.num(String(r.raw.phase))
            const cx = centredIn(text, roomIn(ra, rb, []))
            if (cx !== null) laneTexts.push(addText({ id: `zn-${sp.m.start}-${ph.phase}-r${r.start}`, x: cx, y: base, text, size: T10, weight: 600, cls: 'st-znt', anchor: 'middle', region: 'lane', title: L.num(title), data: { phase: r.raw.phase } }).box)
            else {
              sb.count('zoneNamesLeft')
              leave(`the phase numeral of ${L.num(title)}`)
            }
          })
        }
      } else {
        const cx = centredIn(zname.text, full)
        if (cx !== null) laneTexts.push(addText({ id: `zn-${sp.m.start}`, x: cx, y: base, text: zname.text, size: T10, weight: 600, cls: 'st-znt', anchor: 'middle', region: 'lane', title, ...(zname.lang ? { lang: zname.lang } : {}) }).box)
        else {
          sb.count('zoneNamesLeft')
          leave(`the name of ${title}`)
        }
      }
    }
    // the cut ends' `‹`/`›` (400 10, text-3), 2 px inside the cut end where the span holds it at full height 2 px clear of
    // its name: the passage goes on past the window (its title gives the passage's own dates)
    for (const c of cutEnds)
      for (const [room, glyph, anchor] of [
        [c.lo, '‹', 'start'],
        [c.hi, '›', 'end'],
      ] as const) {
        if (!room) continue
        const x = anchor === 'start' ? room[0] + 2 : room[1] - 2
        const b = sb.textBoxAt(glyph, T10, 400, x, g.laneY + 11.5, anchor)
        if (b.x0 < room[0] + 1 || b.x1 > room[1] - 1 || laneTexts.some((t) => boxGap(t, b) < 2)) continue
        laneTexts.push(addText({ id: `zn-cut-${c.z}-${c.start}-${anchor}`, x, y: g.laneY + 11.5, text: glyph, size: T10, weight: 400, cls: 'st-ax st-zn-go', anchor, region: 'lane', title: c.title }).box)
        sb.count('zoneCuts')
      }
    const s = inp.zones.search
    for (const [clipped, at, end] of [
      [s.clippedLo, s.lo, 'start'],
      [s.clippedHi, s.hi, 'end'],
    ] as const) {
      if (!clipped || at < tf.t0 || at > tf.t1) continue
      const x = timeX(tf, at)
      const anchor = end === 'start' ? 'start' : 'end'
      laneTexts.push(
        addText({ id: `zn-clip-${end}`, x: end === 'start' ? x + 2 : x - 2, y: g.laneY + 11.5, text: 'search clipped', size: T10, weight: 400, cls: 'st-ax', anchor, region: 'lane', title: 'The Śani periods’ search stops at the ephemeris limit' }).box,
      )
    }
    // the zones the birth time leaves open: their words in the Varies mark (W16) in the widest stretch the drawn zones
    // leave free (IN-strands §9)
    if (openLane.length) {
      const cuts = [...spans.map((sp) => [sp.x0, sp.x1] as const), ...laneTexts.map((b) => [b.x0 - 2, b.x1 + 2] as const)].sort((a, b) => a[0] - b[0])
      const gaps: [number, number][] = []
      let from = GUT
      for (const [a, b] of cuts) {
        if (a > from) gaps.push([from, a])
        from = Math.max(from, b)
      }
      if (g.w > from) gaps.push([from, g.w])
      const wide = gaps.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]
      // the zones by name in the label script (the lane's own zone words), then the UI word: `Aṣṭama, Kaṇṭaka
      // undetermined`, `अष्टम, कण्टक undetermined`; each name its own text in its own language (Sāṛhe Sātī Hindi, the
      // others Sanskrit; IN-strands §9), its comma with it; where the stretch is short, `undetermined` alone
      const names = openLane.map((o, i) => {
        const z = L.zone(o.zone)
        const text = i < openLane.length - 1 ? `${z.text},` : z.text
        return { text, lang: z.lang, w: measure(text, T10, 400) }
      })
      const word = 'undetermined'
      // the reason, then each Moon sign's passages after its condition (IN-strands §9), its dates in the display's numerals
      const title = L.num(openLane.map((o) => [`${zoneWords(o.zone)} undetermined: ${o.why}.`, ...bySignLines(o, inp.titles.moonSign, inp.titles.date)].join(' ')).join(' '))
      const wN = names.reduce((a, n) => a + n.w + VY_SP, 0)
      const wW = measure(word, T10, 400)
      const room = wide ? wide[1] - wide[0] - 4 : 0
      const both = wN + wW <= room
      if (wide && (both || wW <= room)) {
        let x = (wide[0] + wide[1]) / 2 - (both ? wN + wW : wW) / 2
        const first = both
          ? names.map((n, i) => {
              const t = addText({ id: `zn-open-z${i}`, x, y: base, text: n.text, size: T10, weight: 400, cls: 'st-znt st-vyt', region: 'lane', title, ...(n.lang ? { lang: n.lang } : {}) })
              x += n.w + VY_SP
              return t
            })[0]!
          : null
        const t = addText({ id: 'zn-open', x, y: base, text: word, size: T10, weight: 400, cls: 'st-znt st-vyt', region: 'lane', title })
        laneMarks.push(() => sb.line('static', [(first ?? t).box.x0, base + VY_DROP], [t.box.x1, base + VY_DROP], 'st-vy', { title }))
        sb.count('zonesOpen', openLane.length)
      } else {
        sb.count('laneLeft')
        leave(`the Śani lane’s words ${openLane.map((o) => zoneWords(o.zone)).join(', ')} undetermined`)
      }
    }
  }
  // the key's title in the display's numerals, its phases' figures as the lane draws them (INSTRUMENTS §1.10)
  addText({ id: 'lane-k', x: 0, y: g.laneY + 11.5, text: L.graha('Sa'), size: T10, weight: 600, cls: 'st-gk', region: 'lane', title: inp.zones ? L.num(laneKeyTitle(inp.zones)) : 'Śani’s zones (Sāṛhe Sātī, Aṣṭama, Kaṇṭaka)', ...lang })

  // -- staff labels (IN-strands §4). Staff lines under 2.5 px apart read as one ink: one group, its reference's line (else
  // the first) drawn across the plot and each other a short end-tick at the plot's edge, and one label names them all,
  // the drawn line's name last (the prototype's chained rule). A label stands on its line, at the
  // plot's left, else slid right across the plot's whole width; else above or below its outer line on a vertical
  // leader; the Moon's range on its upper edge, else its lower. A pin's label names it as natal (`natal Ju`)
  let staffLeft = 0
  type PointStaff = Extract<Staff, { lon: number }>
  const refId = inp.ref === 'lagna' ? 'As' : 'Mo'
  const groups: PointStaff[][] = []
  for (const st of inp.staff.filter((x): x is PointStaff => x.kind !== 'moonRange').sort((a, b) => staffY(a.lon) - staffY(b.lon))) {
    const last = groups[groups.length - 1]
    if (last && staffY(st.lon) - staffY(last[last.length - 1]!.lon) < CO_PX) last.push(st)
    else groups.push([st])
  }
  /** Each group's other lines: where its end-tick stops (2 px short of where the group's label may first stand). */
  const tickEnd = new Map<PointStaff, number>()
  // each word with its own point's kind: a group's label colours each name as its own line or end-tick (the Lagna's
  // `--lagna`), whichever line the group draws (IN-strands §4; review 2 of wave 5)
  type Word = { text: string; id: string; kind: Staff['kind']; lang?: string }
  const staffWords = (q: PointStaff): Word[] => [...(q.kind === 'pin' ? [{ text: 'natal', id: `sf-${q.id}-n`, kind: q.kind }] : []), { text: L.graha(q.id), id: `sf-${q.id}`, kind: q.kind, ...lang }]
  const natalName = (q: PointStaff): string => `natal ${inp.titles.graha(q.id)}`
  // a unit's words, the ys its label may stand on, and every y of its lines (a group's end-ticks' too)
  const units: { words: Word[]; ys: number[]; all: number[]; title: string; staff: string; left: string; ticks: PointStaff[] }[] = groups.map((gr) => {
    const order = (x: PointStaff): number => inp.staff.indexOf(x)
    const prim = gr.find((x) => x.id === refId) ?? gr.slice().sort((a, b) => order(a) - order(b))[0]!
    const ticks = gr.filter((x) => x !== prim).sort((a, b) => order(a) - order(b))
    const named = [...ticks, prim]
    const apart = Math.abs(staffY(gr[gr.length - 1]!.lon) - staffY(gr[0]!.lon))
    return {
      words: named.flatMap(staffWords),
      ys: [staffY(prim.lon)],
      all: gr.map((q) => staffY(q.lon)),
      title: ticks.length
        ? `${named.map((q) => (q.kind === 'pin' ? natalName(q) : `Natal ${inp.titles.graha(q.id)}`)).join(', ')}: their staff lines are ${L.num(apart.toFixed(1))} px apart, so the ${inp.titles.graha(prim.id)} line is drawn and ${ticks.length > 1 ? 'the others are short ticks' : 'the other is the short tick'} at the left`
        : `Natal ${inp.titles.graha(prim.id)}`,
      staff: prim.id,
      left: ticks.length ? `the staff label of ${named.map(natalName).join(' and ')}` : `the ${natalName(prim)} staff label`,
      ticks,
    }
  })
  for (const st of inp.staff)
    if (st.kind === 'moonRange')
      units.push({
        // under Devanagari labels the graha's name is Sanskrit and `range` English: two texts, each in its own language
        words: L.lang
          ? [
              { text: L.graha('Mo'), id: 'sf-Mo', kind: 'moonRange', ...lang },
              { text: 'range', id: 'sf-Mo-r', kind: 'moonRange' },
            ]
          : [{ text: `${L.graha('Mo')} range`, id: 'sf-Mo', kind: 'moonRange' }],
        ys: [staffY(st.hi), staffY(st.lo)],
        all: [staffY(st.hi), staffY(st.lo)],
        title: 'The natal Moon over the birth date (upper and lower edges)',
        staff: 'Mo',
        left: 'the natal Moon range’s staff label',
        ticks: [],
      })
  for (const u of units) {
    const text = u.words.map((w) => w.text).join(' ')
    const tw = measure(text, T10, 600)
    const hgt = textH(T10)
    // the words' x offsets: each after the words before it and a word space
    const offs = u.words.map((_, i) =>
      i === 0
        ? 0
        : measure(
            u.words
              .slice(0, i)
              .map((w) => w.text)
              .join(' ') +
              ' ' +
              u.words[i]!.text,
            T10,
            600,
          ) - measure(u.words[i]!.text, T10, 600),
    )
    // a box clear of every strand, mark and label by 2 px, and of every other unit's staff line
    const own = new Set(u.all.map((y) => y.toFixed(3)))
    const others = staffYs.filter((y) => !own.has(y.toFixed(3)))
    const free = (b: Box): boolean =>
      b.y0 >= g.mainTop + 1 && b.y1 <= g.mainBot - 1 && b.x1 <= g.w - 1 && ![...inks.clear(grow(b, 1), 6).values()].some((d) => d < CLR) && !P.taken.some((t) => boxGap(t, b) < GAP) && !nearBeside(P, b, T10) && !others.some((y) => y > b.y0 - CLR && y < b.y1 + CLR)
    // a group's label starts 2 px past its end-ticks, 10 px long (18 px, past the kakṣyā dots' columns, where they stand)
    const dx0 = u.ticks.length ? (kdots.length ? 20 : 12) : 4
    const onLine = ((): { x: number; base: number } | null => {
      for (const y of u.ys)
        for (let x = GUT + dx0; x + tw <= g.w - 1; x += 6) {
          const b = sb.textBoxAt(text, T10, 600, x, y + 3.6)
          if (b.y0 < g.mainTop + 1 || b.y1 > g.mainBot - 1) break
          if (free(b)) return { x, base: y + 3.6 }
        }
      return null
    })()
    // else beside its outer line, 3 to 39 px off it, on a 1 px vertical leader from the line to 2 px short of the label
    // (over the drawn line's own name) that meets no other ink, no text and no other staff line
    const onLeader = ((): { x: number; base: number; lead: Pt[] } | null => {
      if (onLine) return null
      const lastW = measure(u.words[u.words.length - 1]!.text, T10, 600)
      for (let d = 3; d <= 39; d += 3)
        for (const sd of [-1, 1] as const) {
          const yLine = sd < 0 ? Math.min(...u.all) : Math.max(...u.all)
          for (let x = GUT + dx0; x + tw <= g.w - 1; x += 6) {
            const b: Box = sd < 0 ? { x0: x, x1: x + tw, y0: yLine - d - hgt, y1: yLine - d } : { x0: x, x1: x + tw, y0: yLine + d, y1: yLine + d + hgt }
            if (!free(b) || u.all.some((y) => y > b.y0 - CLR && y < b.y1 + CLR)) continue
            const xm = x + offs[offs.length - 1]! + Math.min(lastW / 2, 6)
            const ya = yLine + sd * (STAFF_HALF + 0.5)
            const yb = sd < 0 ? b.y1 + 2 : b.y0 - 2
            if ((yb - ya) * sd < 3) continue
            if (inks.meets([xm, ya], [xm, yb], new Set(), 0.5)) continue
            if (others.some((y) => y >= Math.min(ya, yb) - STAFF_HALF - 0.5 && y <= Math.max(ya, yb) + STAFF_HALF + 0.5)) continue
            if (P.taken.some((t) => clipToBox([xm, ya], [xm, yb], grow(t, 1)) !== null)) continue
            return {
              x,
              base: b.y1 - DESCENT * T10,
              lead: [
                [xm, ya],
                [xm, yb],
              ],
            }
          }
        }
      return null
    })()
    const at = onLine ?? onLeader
    // the end-tick stops 2 px short of where the group's label may first stand, whatever its x: run up to a label slid
    // along the line it would lay one line over the other (the two-tone stripe, IN-strands §4)
    for (const q of u.ticks) tickEnd.set(q, GUT + dx0 - 2)
    if (!at) {
      staffLeft++
      leave(u.left)
      continue
    }
    const sf = { y: at.base, size: T10, weight: 600, region: 'plot', title: u.title, data: { staff: u.staff } } as const
    const placed = u.words.map((w, i) => addText({ id: w.id, x: at.x + offs[i]!, text: w.text, cls: `st-sft st-sft-${w.kind}`, ...sf, ...(w.lang ? { lang: w.lang } : {}) }))
    placeText(P, { ...placed[0]!.box, x1: placed[placed.length - 1]!.box.x1 }, T10)
    if (onLeader) {
      leaders.push({ pts: onLeader.lead, for: placed[0]!.id })
      inks.addLine(onLeader.lead, 0.5, `lead:sf-${u.staff}`)
    }
  }

  // -- the slots beside each station's circle (its letter's) and each sign entry (its BAV chip's), in the order each is
  // tried; a node's `no aṣṭakavarga` never takes the last of them still free (IN-strands §4; review 2 of wave 5)
  // a letter's slots: beside its circle, its ink 2 px from the circle's (its stroke's half included), then on a vertical
  // leader 12 to 40 px long, the letter 8 px clear of every other mark
  type LetterSlot = { box: Box; lead: [Pt, Pt] | null }
  const letterRooms = stations.map((st) => {
    const { text, lang: sl } = L.station(st.e.station)
    const tw = measure(text, T10, 600)
    const hgt = textH(T10)
    const near = STN_R + 0.5 + CLR
    const slots: LetterSlot[] = [
      { x0: st.x - tw / 2, x1: st.x + tw / 2, y0: st.y - near - hgt, y1: st.y - near },
      { x0: st.x - tw / 2, x1: st.x + tw / 2, y0: st.y + near, y1: st.y + near + hgt },
      { x0: st.x + near, x1: st.x + near + tw, y0: st.y - near - hgt + 2, y1: st.y - near + 2 },
      { x0: st.x - near - tw, x1: st.x - near, y0: st.y - near - hgt + 2, y1: st.y - near + 2 },
      { x0: st.x + near, x1: st.x + near + tw, y0: st.y + near - 2, y1: st.y + near + hgt - 2 },
      { x0: st.x - near - tw, x1: st.x - near, y0: st.y + near - 2, y1: st.y + near + hgt - 2 },
    ].map((box) => ({ box, lead: null }))
    for (const dir of [-1, 1] as const)
      for (let len = 12; len <= 40; len += 4) {
        const yS = st.y + dir * (STN_R + 1)
        const yE = st.y + dir * len
        const box: Box = dir < 0 ? { x0: st.x - tw / 2, x1: st.x + tw / 2, y0: yE - 2 - hgt, y1: yE - 2 } : { x0: st.x - tw / 2, x1: st.x + tw / 2, y0: yE + 2, y1: yE + 2 + hgt }
        slots.push({
          box,
          lead: [
            [st.x, yS],
            [st.x, yE],
          ],
        })
      }
    return { st, text, lang: sl, own: new Set([`stn:${st.e.body}:${st.e.jdUt}`]), slots }
  })
  /**
   * Whether a letter's slot is free now: beside its circle, nearer it than any other mark by 2 px, every staff line
   * counted as other ink (the letter never stands across one from its circle); on a leader, the letter 8 px clear of
   * every other mark and the leader meeting no ink, no staff line and no text. `strict`: 2 px clear of every sign rule.
   */
  const letterFree = (r: (typeof letterRooms)[number], c: LetterSlot, strict: boolean): boolean => {
    if (!c.lead) return slotOk(P, c.box, r.own, { strict, staff: true, minOther: CLR, assoc: true, lines: staffYs, size: T10 })
    const [[x, yS], [, yE]] = c.lead
    return (
      slotOk(P, c.box, r.own, { strict, staff: true, minOther: LEAD_CLR, assoc: false, size: T10 }) &&
      !inks.meets([x, yS], [x, yE], r.own, 0.5) &&
      !crossesStaff(P, yS, yE) &&
      !P.taken.some((t) => clipToBox([x, yS], [x, yE], grow(t, 1)) !== null)
    )
  }
  const chipRooms = drawn.flatMap((d) => {
    const s = d.s
    if (!s.bav || s.node) return []
    if (!CHIP_ALWAYS_SET.has(s.body) && inp.selected !== s.body) return []
    const xs = s.entries.map((e) => timeX(tf, e.jdUt))
    if (!CHIP_ALWAYS_SET.has(s.body) && xs.length > 1 && (xs[xs.length - 1]! - xs[0]!) / (xs.length - 1) < 24) return []
    return s.entries.map((e) => {
      const text = L.num(String(s.bav![e.to]!))
      const x = timeX(tf, e.jdUt)
      const cw = measure(text, T10, 600) + 6
      const ch = 13
      // the chip stands in the band of the sign entered, never across the boundary in the one left (IN-strands §4):
      // above the boundary for a direct entry, below it for a retrograde one, so that side is tried first
      const yb = lonY(lf, 30 * (e.motion === 'direct' ? e.to : e.from))
      const band = e.motion === 'direct' ? { y0: yb - 30 * k, y1: yb } : { y0: yb, y1: yb + 30 * k }
      const dirs = e.motion === 'direct' ? ([-1, 1] as const) : ([1, -1] as const)
      const slots: Box[] = []
      for (const dx of [0, 2, -2, 4, -4, 6, -6, 8, -8])
        for (const dir of dirs) {
          const cx = x + dx
          const r = yRange(d.all, cx - cw / 2 - 1, cx + cw / 2 + 1)
          if (!r) continue
          const c = CLR + d.half
          const box: Box = dir < 0 ? { x0: cx - cw / 2, x1: cx + cw / 2, y0: r[0] - c - ch, y1: r[0] - c } : { x0: cx - cw / 2, x1: cx + cw / 2, y0: r[1] + c, y1: r[1] + c + ch }
          if (box.y0 >= band.y0 && box.y1 <= band.y1) slots.push(box)
        }
      return { d, e, text, own: new Set([s.body]), slots }
    })
  })
  /**
   * Whether words in the box `w` would take every slot still free for a station's letter (a text keeps 5 px from it and,
   * on its baseline, 2 em; no leader runs through a text) or a sign entry's chip (5 px), where one is. Only the slots the
   * words would block are read for freedom, and only where no slot they leave is free. `known` keeps each slot's freedom
   * over one label's candidate boxes: nothing is placed between them, so a slot's answer holds for every box (the
   * reference chart's carried state, Maṅgala and a pin, read the same slots for each node label's candidates, at about 8
   * times the default state's layout cost; review 1 of the close-out wave).
   */
  const takesAll = <C extends object,>(slots: readonly C[], blocks: (c: C) => boolean, free: (c: C) => boolean, known: Map<object, boolean>): boolean => {
    const hit = slots.map(blocks)
    if (!hit.includes(true)) return false
    const freeNow = (c: C): boolean => {
      let v = known.get(c)
      if (v === undefined) known.set(c, (v = free(c)))
      return v
    }
    if (slots.some((c, i) => !hit[i] && freeNow(c))) return false
    return slots.some((c, i) => hit[i]! && freeNow(c))
  }
  const takesLast = (w: Box, known: Map<object, boolean>): boolean =>
    letterRooms.some((r) =>
      takesAll(
        r.slots,
        (c) => boxGap(w, c.box) < GAP || (Math.abs(w.y1 - c.box.y1) < T10 && Math.max(c.box.x0 - w.x1, w.x0 - c.box.x1) < 2 * T10) || (c.lead !== null && clipToBox(c.lead[0], c.lead[1], grow(w, 1)) !== null),
        (c) => letterFree(r, c, false),
        known,
      ),
    ) ||
    chipRooms.some((r) =>
      takesAll(
        r.slots,
        (c) => boxGap(w, c) < GAP,
        (c) => slotOk(P, c, r.own, { strict: false, staff: true, minOther: CLR, assoc: true }),
        known,
      ),
    )

  // -- strand labels: each strand's left end and every re-entry after a seam
  let labelsLeft = 0
  const labelHits: { key: string; box: Box; g: PlanetId; from: number }[] = []
  /** Each strand label placed, its words included: two grahas' labels within a line of each other stand 2 em apart. */
  const runs: { g: PlanetId; box: Box }[] = []
  const apart = (b: Box, body: PlanetId): boolean => runs.every((r) => r.g === body || Math.abs(r.box.y1 - b.y1) >= SL.size || Math.max(r.box.x0 - b.x1, b.x0 - r.box.x1) >= 2 * SL.size)
  // a label stays beside its own stretch [x, xEnd): the strand from a start to its next seam crossing (IN-strands §4)
  // `extra`: a node's `no aṣṭakavarga` on the first label placed (a stretch too short for both holds the name alone),
  // `no` in the page's English and the term in the label script, each its own text (IN-strands §4)
  const noW = measure('no', T10, 400)
  const placeLabel = (d: Drawn, x: number, xEnd: number, seq: number, extra: boolean): boolean => {
    const body = d.s.body
    const text = L.graha(body)
    const tw = measure(text, SL.size, SL.weight)
    const ew = extra ? 4 + noW + VY_SP + measure(L.avTerm.text, T10, 400) : 0
    const w = tw + ew
    const hgt = textH(SL.size)
    const own = new Set([body])
    const title = `${inp.titles.graha(body)}${d.s.node ? ': no aṣṭakavarga (double hairline, no width class)' : ''}`
    const emit = (b: Box, partner: PlanetId | null): void => {
      const base = b.y1 - DESCENT * SL.size
      const t = addText({
        id: `sl-${body}-${seq}`,
        x: b.x0,
        y: base,
        text,
        size: SL.size,
        weight: SL.weight,
        cls: `st-sl${partner ? ' st-sl-pt' : ''}`,
        region: 'plot',
        title: partner ? `${title}; runs with ${inp.titles.graha(partner)} as one line here` : title,
        data: { g: body },
        ...lang,
      })
      placeText(P, t.box, SL.size)
      labelHits.push({ key: `sl-${body}-${seq}`, box: t.box, g: body, from: timeXInv(tf, x) })
      let run = t.box
      if (extra) {
        const no = addText({ id: `sl-${body}-${seq}-x`, x: b.x0 + tw + 4, y: base, text: 'no', size: T10, weight: 400, cls: 'st-slx', region: 'plot', title, data: { g: body } })
        const term = addText({ id: `sl-${body}-${seq}-xt`, x: no.box.x1 + VY_SP, y: base, text: L.avTerm.text, size: T10, weight: 400, cls: 'st-slx', region: 'plot', title, data: { g: body }, lang: L.avTerm.lang })
        placeText(P, { ...no.box, x1: term.box.x1 }, T10)
        run = { ...t.box, x1: term.box.x1 }
      }
      runs.push({ g: body, box: run })
      sb.count('strandLabels')
    }
    const candidates = (dx0: number): Box[] => {
      const out: Box[] = []
      for (let dx = dx0; dx <= dx0 + 132; dx += 6) {
        const x0 = x + dx
        if (x0 + w + 2 >= xEnd) break
        const r = yRange(d.all, x0 - 2, x0 + w + 2)
        if (!r) continue
        const c = CLR + d.half
        out.push({ x0, x1: x0 + w, y0: r[0] - c - hgt, y1: r[0] - c }, { x0, x1: x0 + w, y0: r[1] + c, y1: r[1] + c + hgt })
      }
      return out
    }
    // the words' box beside the name on its baseline
    const wordsBox = (b: Box): Box => {
      const base = b.y1 - DESCENT * SL.size
      return { x0: b.x0 + tw + 4, x1: b.x1, y0: base - ASCENT * T10, y1: base + DESCENT * T10 }
    }
    // read last, as the costliest test: the words never take the last free slot of a station letter or a chip (each
    // slot's freedom read once over this label's candidates, which place nothing until one is taken)
    const known = new Map<object, boolean>()
    const keepsRoom = (b: Box): boolean => !extra || !takesLast(wordsBox(b), known)
    const cands = candidates(4).filter((b) => apart(b, body))
    for (const strict of [true, false])
      for (const b of cands)
        if (slotOk(P, b, own, { strict, staff: true, minOther: CLR, assoc: true, size: SL.size }) && keepsRoom(b)) {
          emit(b, null)
          return true
        }
    // a partner: another strand within 2.5 px of this one where it is named reads as one ink with it
    const r0 = x + 2 < xEnd ? yRange(d.all, x + 2, Math.min(x + 40, xEnd)) : null
    const partner = r0
      ? drawn.find((o) => {
          if (o === d) return false
          const r1 = yRange(o.all, x + 2, Math.min(x + 40, xEnd))
          return r1 !== null && Math.max(r0[0], r1[0]) - Math.min(r0[1], r1[1]) <= CO_PX + d.half + o.half
        })
      : undefined
    if (partner) {
      const both = new Set([body, partner.s.body])
      for (const strict of [true, false])
        for (const b of cands)
          if (slotOk(P, b, both, { strict, staff: true, minOther: CLR, assoc: true, size: SL.size }) && keepsRoom(b)) {
            emit(b, partner.s.body)
            return true
          }
      // the leader: a 1 px vertical from the strand's own line, crossing no third strand and no text
      for (let dx = 4; dx <= 64; dx += 6) {
        const lx = x + dx + 3
        if (lx >= xEnd) break
        const r = yRange(d.all, lx, lx)
        if (!r) continue
        for (const dir of [-1, 1] as const)
          for (let len = 12; len <= 40; len += 4) {
            const yS = dir < 0 ? r[0] - d.half : r[1] + d.half
            const yE = yS + dir * len
            const b: Box = dir < 0 ? { x0: lx - 3, x1: lx - 3 + w, y0: yE - 2 - hgt, y1: yE - 2 } : { x0: lx - 3, x1: lx - 3 + w, y0: yE + 2, y1: yE + 2 + hgt }
            if (!apart(b, body) || !slotOk(P, b, both, { strict: false, staff: true, minOther: LEAD_CLR, assoc: false, size: SL.size })) continue
            if (inks.meets([lx, yS], [lx, yE], both, 0.5)) continue
            if (P.taken.some((t) => clipToBox([lx, yS], [lx, yE], grow(t, 1)) !== null)) continue
            if (!keepsRoom(b)) continue
            emit(b, partner.s.body)
            leaders.push({
              pts: [
                [lx, yS],
                [lx, yE],
              ],
              for: `sl-${body}-${seq}`,
            })
            return true
          }
      }
    }
    return false
  }
  for (const d of drawn) {
    let seq = 0
    const starts: number[] = []
    const ordered = d.all.slice().sort((a, b) => a[0]![0] - b[0]![0])
    for (const pc of ordered) {
      const x = pc[0]![0]
      // a piece that starts where the last ended is a width or dash change, not a re-entry: a seam starts one at the far edge
      const prev = ordered[ordered.indexOf(pc) - 1]
      const reentry = prev !== undefined && Math.abs(prev[prev.length - 1]![1] - pc[0]![1]) > 1
      if (seq === 0 || reentry) starts.push(x)
      seq++
    }
    // the first label placed carries a node's `no aṣṭakavarga`; a stretch too short for both holds the name alone
    let carried = !d.s.node
    starts.forEach((x, i) => {
      const x0 = Math.max(GUT, x)
      const xEnd = starts[i + 1] ?? g.w
      if (!carried && placeLabel(d, x0, xEnd, i, true)) carried = true
      else if (!placeLabel(d, x0, xEnd, i, false)) {
        labelsLeft++
        leave(`the ${inp.titles.graha(d.s.body)} strand label from ${inp.titles.date(timeXInv(tf, x0))}`)
      }
    })
  }

  // -- contact numerals: one beside each group of rings, its ink 2 px from the rings' (IN-strands §4); its own ink the
  // group's rings and the strands through them (each runs through its ring), every other mark 2 px farther; else on a
  // vertical leader from the group's top or bottom ring edge, 8 px clear of every other mark. Placed before the station
  // letters: a letter moved off a sign rule took the slots two numerals needed in the 1987-08-24 range at 1280
  // (review 4)
  let contactsLeft = 0
  // the numerals set inside the Moon range's band: the furniture is broken around their box alone, not a grown one (the
  // band's edges pass by unbroken where it holds the box whole)
  const tight = new Set<SceneText>()
  ctGroups.forEach((gr, gi) => {
    const bodies = [...new Set(gr.map((m) => m.c.body))]
    const passesOf = (b: PlanetId): number[] => [...new Set(gr.filter((m) => m.c.body === b).map((m) => m.c.pass))]
    const passes = [...new Set(gr.map((m) => m.c.pass))]
    const same = bodies.every((b) => passesOf(b).join(' ') === passes.join(' '))
    const text = same ? L.num(passes.join(' ')) : bodies.map((b) => `${L.graha(b)} ${L.num(passesOf(b).join(' '))}`).join(' ')
    const tw = measure(text, T10, 400)
    const hgt = textH(T10)
    const rings = new Set(gr.map((m) => m.key))
    const own = new Set<string>([...bodies, ...rings])
    // the staff lines through none of the group's rings are other ink for the association: the numeral never stands
    // across one from its rings (IN-strands §4); a line through a ring is the ring's own
    const lines = staffYs.filter((y) => !gr.some((m) => Math.abs(m.y - y) < 0.5))
    const x0 = Math.min(...gr.map((m) => m.x)) - RING_R
    const x1 = Math.max(...gr.map((m) => m.x)) + RING_R
    const y0 = Math.min(...gr.map((m) => m.y)) - RING_R
    const y1 = Math.max(...gr.map((m) => m.y)) + RING_R
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const n = 0.5 + CLR
    const cands: Box[] = []
    for (const far of [0, 3])
      cands.push(
        { x0: cx - tw / 2, x1: cx + tw / 2, y0: y0 - n - far - hgt, y1: y0 - n - far },
        { x0: cx - tw / 2, x1: cx + tw / 2, y0: y1 + n + far, y1: y1 + n + far + hgt },
        { x0: x1 + n + far, x1: x1 + n + far + tw, y0: cy - hgt - 2.5, y1: cy - 2.5 },
        { x0: x0 - n - far - tw, x1: x0 - n - far, y0: cy - hgt - 2.5, y1: cy - 2.5 },
        { x0: x1 + n + far, x1: x1 + n + far + tw, y0: cy + 2.5, y1: cy + 2.5 + hgt },
        { x0: x0 - n - far - tw, x1: x0 - n - far, y0: cy + 2.5, y1: cy + 2.5 + hgt },
      )
    // under an unknown time, inside the Moon range's caution band beside the group, where the band holds the digits' ink
    // (their cap height) 2 px clear of both edges (IN-strands §4, §9): the slot is judged by that ink against the staff
    // lines, not by its box; where the band is too thin to hold the box whole, the edges break about it (as about any
    // text)
    const inBand: { box: Box; inkTop: number; inkBot: number }[] = []
    const ink = CAP_H * T10
    if (same)
      for (const st of inp.staff) {
        if (st.kind !== 'moonRange') continue
        const top = staffY(st.hi)
        const bot = staffY(st.lo)
        if (!gr.some((m) => m.y >= top - RING_R - 1 && m.y <= bot + RING_R + 1)) continue
        // the baselines whose ink clears both edges by 2 px: those whose box stands between the edges first (centred,
        // then lowest, highest), else the centred one
        const inkLo = top + CLR + ink
        const inkHi = bot - CLR
        if (inkHi < inkLo) continue
        const lo = Math.max(top + ASCENT * T10, inkLo)
        const hi = Math.min(bot - DESCENT * T10, inkHi)
        const bases = hi >= lo ? [...new Set([(lo + hi) / 2, hi, lo])] : [(inkLo + inkHi) / 2]
        // beside the group, then up to 9 px along the band (a strand that runs nearly along an edge keeps a slot at the
        // ring itself too close to its own ink)
        for (const far of [0, 3, 6, 9]) for (const base of bases) for (const bx0 of [x1 + n + far, x0 - n - far - tw]) inBand.push({ box: { x0: bx0, x1: bx0 + tw, y0: base - ASCENT * T10, y1: base + DESCENT * T10 }, inkTop: base - ink, inkBot: base })
      }
    // then about the group in 16 directions, 0 to 8 px farther: a crowded group's numeral may stand clear by its own
    // strand where every side of its rings is taken
    for (let e = 0; e <= 8; e += 2)
      for (let k = 0; k < 16; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 8
        const bx = cx + Math.cos(a) * ((x1 - x0) / 2 + n + e + tw / 2)
        const by = cy + Math.sin(a) * ((y1 - y0) / 2 + n + e + hgt / 2)
        cands.push({ x0: bx - tw / 2, x1: bx + tw / 2, y0: by - hgt / 2, y1: by + hgt / 2 })
      }
    const id = `ct-${gr[0]!.c.body}-${gr[0]!.c.jdUt}`
    const put = (b: Box, lead: Pt[] | null, inside = false): void => {
      const t = addText({
        id,
        x: (b.x0 + b.x1) / 2,
        y: b.y1 - DESCENT * T10,
        text,
        size: T10,
        weight: 400,
        cls: 'st-ctt',
        anchor: 'middle',
        region: 'plot',
        title: gr.map((m) => inp.titles.contact(m.c)).join('; '),
        data: { g: bodies.join(' '), grp: gi, ts: gr.map((m) => m.c.jdUt).join(' '), passes: passes.join(' '), lead: lead ? 1 : 0, band: inside ? 1 : 0 },
        ...(!same && L.lang ? { lang: L.lang } : {}),
      })
      placeText(P, t.box, T10)
      if (inside) tight.add(t)
      if (!lead) return
      leaders.push({ pts: lead, for: id })
      // ink for the chips placed after it
      inks.addLine(lead, 0.5, `lead:${gr[0]!.key}`)
    }
    const near = cands.slice(0, 12)
    const beside = (strict: boolean): boolean => {
      const b = near.find((c) => slotOk(P, c, own, { strict, staff: true, minOther: CLR, assoc: true, lines, size: T10 }))
      if (b) put(b, null)
      return !!b
    }
    const banded = (strict: boolean): boolean => {
      const b = inBand.find((c) => slotOk(P, c.box, own, { strict, staff: false, minOther: CLR, assoc: true, ink: { ...c.box, y0: c.inkTop, y1: c.inkBot }, size: T10 }) && P.staffYs.every((y) => y <= c.inkTop - CLR || y >= c.inkBot + CLR))
      if (b) put(b.box, null, true)
      return !!b
    }
    const about = (strict: boolean): boolean => {
      const b = cands.slice(12).find((c) => slotOk(P, c, own, { strict, staff: true, minOther: CLR, assoc: true, lines, size: T10 }))
      if (b) put(b, null)
      return !!b
    }
    // the leader from the ring whose edge is the group's top (or bottom) at the numeral's x
    const onLeader = (strict: boolean): boolean => {
      for (const dir of [-1, 1] as const) {
        const edge = dir < 0 ? gr.reduce((a, m) => (m.y < a.y ? m : a)) : gr.reduce((a, m) => (m.y > a.y ? m : a))
        for (let len = 12; len <= 40; len += 4) {
          const yS = edge.y + dir * (RING_R + 1)
          const yE = edge.y + dir * len
          const b: Box = dir < 0 ? { x0: edge.x - tw / 2, x1: edge.x + tw / 2, y0: yE - 2 - hgt, y1: yE - 2 } : { x0: edge.x - tw / 2, x1: edge.x + tw / 2, y0: yE + 2, y1: yE + 2 + hgt }
          if (!slotOk(P, b, rings, { strict, staff: true, minOther: LEAD_CLR, assoc: false, size: T10 })) continue
          if (inks.meets([edge.x, yS], [edge.x, yE], rings, 0.5)) continue
          if (crossesStaff(P, yS, yE)) continue
          if (P.taken.some((t) => clipToBox([edge.x, yS], [edge.x, yE], grow(t, 1)) !== null)) continue
          put(b, [
            [edge.x, yS],
            [edge.x, yE],
          ])
          return true
        }
      }
      return false
    }
    // a slot 2 px clear of every sign boundary first, beside, in the band, about the group or on a leader (the strict
    // pass); one on a boundary only where none is free (IN-strands §4, review 2)
    if ([true, false].some((strict) => [beside, banded, about, onLeader].some((kind) => kind(strict)))) return
    // no place (ruling C19): counted, its passes in its rings' titles and named in the card's words (C21), a group's
    // contacts joined by `and` (the list of what is left out is split at `; `)
    contactsLeft++
    leave(`the pass numeral of ${gr.map((m) => inp.titles.contact(m.c)).join(' and ')}`, `the pass numeral of ${gr.map((m) => inp.titles.contactSaid(m.c)).join(' and ')}`)
  })
  sb.count('contactGroups', ctGroups.length)

  // -- station letters: beside the circle, nearer it than any other mark by 2 px; else on a leader 8 px clear
  let lettersLeft = 0
  for (const r of letterRooms) {
    const { st, text, lang: sl } = r
    const title = `${inp.titles.graha(st.e.body)} turns ${st.e.station} ${inp.titles.date(st.e.jdUt)}`
    const id = `stn-${st.e.body}-${st.e.jdUt}`
    // a slot 2 px clear of every sign boundary first, beside or on a leader (the strict pass); one on a boundary only
    // where none is free (IN-strands §4, review 2)
    const at = r.slots.find((c) => letterFree(r, c, true)) ?? r.slots.find((c) => letterFree(r, c, false))
    if (at) {
      placeText(P, addText({ id, x: (at.box.x0 + at.box.x1) / 2, y: at.box.y1 - DESCENT * T10, text, size: T10, weight: 600, cls: 'st-stt', anchor: 'middle', region: 'plot', title, data: { g: st.e.body, t: st.e.jdUt }, ...(sl ? { lang: sl } : {}) }).box, T10)
      if (at.lead) leaders.push({ pts: at.lead, for: id })
    } else {
      lettersLeft++
      leave(`the station letter of ${title}`)
    }
  }

  // -- BAV chips at sign entries (Sa and Ju always; another graha while selected, where its entries are 24 px apart)
  let chipsLeft = 0
  const chips: { box: Box; text: SceneText }[] = []
  for (const { d, e, text, own, slots } of chipRooms) {
    const s = d.s
    const v = s.bav![e.to]!
    // the figure as the chip writes it, in the display's numerals (INSTRUMENTS §1.10)
    const title = `${inp.titles.graha(s.body)} enters ${inp.titles.sign(e.to)} ${inp.titles.date(e.jdUt)}${contraryWords(e) ? `, ${contraryWords(e)}` : ''}: BAV ${text} in ${inp.titles.sign(e.to)}`
    // a slot 2 px clear of every sign boundary first (the strict pass); on a boundary only where none is free
    const at = slots.find((b) => slotOk(P, b, own, { strict: true, staff: true, minOther: CLR, assoc: true })) ?? slots.find((b) => slotOk(P, b, own, { strict: false, staff: true, minOther: CLR, assoc: true }))
    if (at) {
      const t = addText({ id: `chip-${s.body}-${e.jdUt}`, x: (at.x0 + at.x1) / 2, y: (at.y0 + at.y1) / 2 + 3.6, text, size: T10, weight: 600, cls: 'st-chipt', anchor: 'middle', region: 'plot', title, data: { g: s.body, t: e.jdUt, bav: v, sign: e.to } })
      P.taken.push(at)
      chips.push({ box: at, text: t })
      sb.count('bavChips')
    } else {
      chipsLeft++
      leave(`the BAV chip of ${title}`)
    }
  }

  // -- beyond the ephemeris range: hatched, said once on each side where it fits
  const avoidBeyond: Box[] = []
  for (const [x0, x1, id] of [
    [GUT, xa, 'lo'],
    [xb, g.w, 'hi'],
  ] as const) {
    if (x1 - x0 < 1) continue
    const b = sb.textBoxAt('beyond ephemeris', T10, 400, (x0 + x1) / 2, g.yRef + 3.6, 'middle')
    if (b.x1 - b.x0 + 8 <= x1 - x0) avoidBeyond.push(addText({ id: `beyond-${id}`, x: (x0 + x1) / 2, y: g.yRef + 3.6, text: 'beyond ephemeris', size: T10, weight: 400, cls: 'st-ax', anchor: 'middle', region: 'plot' }).box)
  }
  // -- a pending series in its own area (IN-strands §5): the ledger in the Śani lane, the strands at the plot's middle
  // while every shown strand pends; placed last, so no other text moves when it goes. Each carries `data-pending` with
  // its series' name (SCOPE C76), so its leaving is that series' landing, not movement
  if (inp.ledgerPending) addText({ id: 'pend-ledger', x: GUT + 4, y: g.laneY + 11.5, text: pendingText('ledger'), size: T10, weight: 400, cls: 'st-ax', region: 'lane', data: { pending: 'ledger' } })
  if (inp.pending.length && !inp.strands.length) {
    const text = pendingText('strands')
    const b = sb.textBoxAt(text, T10, 400, (xa + xb) / 2, g.yRef + 3.6, 'middle')
    if (b.x0 >= xa + 4 && b.x1 <= xb - 4) avoidBeyond.push(addText({ id: 'pend-strands', x: (xa + xb) / 2, y: g.yRef + 3.6, text, size: T10, weight: 400, cls: 'st-ax', anchor: 'middle', region: 'plot', data: { pending: 'strands' } }).box)
  }

  // -- marks, in paint order: furniture broken around the texts, then the ink
  const avoid = placed.map((t) => (tight.has(t) ? t.box : grow(t.box, 1.5)))
  // a piece shorter than a stub, between two texts or between a text and the line's end, is left out: it reads as a
  // stray dash beside a label (`-Mo-As-`), not as the line
  // the horizontal furniture breaks about each kakṣyā dot too, its ink (a line's half width at the widest, the Moon's
  // 1.5 px staff line) 1 px clear of the dot's: a dot in a sign's first or last kakṣyā stands 1.875° from the sign rule,
  // under its ink radius and a gap at every plot height (IN-strands §4)
  const avoidH = [...avoid, ...kdots.map(({ dot, y }) => grow({ x0: kdX(dot.k), x1: kdX(dot.k), y0: y, y1: y }, KD_INK[dot.state] + 1 + STAFF_HALF))]
  const furn = (p0: Pt, p1: Pt, cls: string, o: { frame?: { name: string; v: number }; data?: Record<string, string | number>; title?: string } = {}, around = avoid): void => {
    for (const [a, b] of keptPieces(p0, p1, strokePieces(p0, p1, around), plot)) sb.line('static', a, b, cls, { beneathChips: true, ...o })
  }
  // the natal Moon's day-range band (an opaque wash) under every rule, so the kakṣyā hairlines, the year rules and the
  // sign rules run through it; its edges after them (IN-strands §4)
  for (const st of inp.staff)
    if (st.kind === 'moonRange' && staffY(st.lo) > staffY(st.hi)) sb.rect('static', GUT, staffY(st.hi), g.w - GUT, staffY(st.lo) - staffY(st.hi), 'inst-cau st-mr', { title: 'The natal Moon over the birth date' })
  if (inp.dots)
    for (let s = 0; s < 12; s++)
      for (let kk = 1; kk < 8; kk++) {
        const w = wrap180(30 * s + 3.75 * kk - lf.lonRef)
        const y = lf.yRef - k * w
        if (y > g.mainTop && y < g.mainBot) furn([GUT, y], [g.w, y], 'st-kx', {}, avoidH)
      }
  // the year rules under the sign rules, so a sign rule runs whole across them (IN-strands §4)
  for (const x of yearXs) furn([x, g.top], [x, g.top + g.hp], 'st-yr')
  for (const b of bounds) furn([GUT, b.y], [g.w, b.y], `st-sb${b.ghost ? ' st-gh' : ''}`, {}, avoidH)
  for (const st of inp.staff) {
    if (st.kind === 'moonRange') {
      furn([GUT, staffY(st.hi)], [g.w, staffY(st.hi)], 'st-sf st-sf-mr', { data: { staff: 'Mo', edge: 'hi' } }, avoidH)
      furn([GUT, staffY(st.lo)], [g.w, staffY(st.lo)], 'st-sf st-sf-mr', { data: { staff: 'Mo', edge: 'lo' } }, avoidH)
    } else {
      // a group's other line is a short end-tick at the plot's edge (IN-strands §4)
      const end = tickEnd.get(st)
      furn([GUT, staffY(st.lon)], [end ?? g.w, staffY(st.lon)], `st-sf st-sf-${st.kind}${end === undefined ? '' : ' st-sf-tick'}`, { data: { staff: st.id } }, avoidH)
    }
  }
  // the kakṣyā dots under the strands (a strand passing there keeps its ink, IN-strands §4), each titled
  for (const { dot, y } of kdots) {
    sb.circle('static', kdX(dot.k), y, KD_R, dot.state === 'on' ? 'st-kd' : 'st-kd-open', { stroked: dot.state === 'open', title: kxDotTitle(dot, inp.dots!.focus, inp.titles), data: { sign: dot.sign, k: dot.k, state: dot.state } })
    sb.count(dot.state === 'on' ? 'kakshyaDots' : 'kakshyaOpen')
  }
  // ghost strands (the 15° beyond each seam), then the strands; a node's ghost is its two hairlines, 1 px either side of
  // its centre's ghost as in the main band, inside the plot (review 1 of wave 5: one line, a third form of the node)
  for (const d of drawn)
    for (const r of d.runs) {
      const cls = r.cls
      const ghosts = r.pieces.flatMap((pc) => [
        ...clipBand(
          pc.map(([x, y]): Pt => [x, y - 360 * k]),
          g.top,
          g.mainTop,
        ),
        ...clipBand(
          pc.map(([x, y]): Pt => [x, y + 360 * k]),
          g.mainBot,
          g.top + g.hp,
        ),
      ])
      const inked = d.s.node ? nodeHairs(ghosts, g.top, g.top + g.hp) : ghosts
      if (inked.length) sb.path('static', inked, `${cls} st-gh`, { beneathChips: true, data: { g: d.s.body } })
    }
  for (const d of drawn) {
    const name = inp.titles.graha(d.s.body)
    for (const r of d.runs) {
      if (!r.pieces.length) continue
      const data = { g: d.s.body, cls: r.run.cls, vakra: r.run.vakra ? 1 : 0, sign: r.run.sign }
      if (d.s.node) {
        // the centre carries the frame (unstroked); the two hairlines stand 1 px either side of it
        sb.path('static', r.pieces, 'st-nc', { stroked: false, frame: { name: 'lon', path: r.path }, data, title: name })
        for (const o of NODE_HAIRS)
          sb.path(
            'static',
            r.pieces.map((pc) => pc.map(([x, y]): Pt => [x, y + o])),
            'st-nd',
            { data },
          )
      } else sb.path('static', r.pieces, r.cls, { frame: { name: 'lon', path: r.path }, data, title: `${name}${r.run.vakra ? ', retrograde' : ''}` })
    }
    sb.count('strands')
    sb.count('crossings', d.s.entries.length)
  }
  for (const st of stations) {
    sb.circle('static', st.x, st.y, STN_R, `st-stn st-stn-${st.e.station}`, {
      stroked: true,
      frame: { name: 'lon', v: st.e.lon, t: st.e.jdUt },
      title: `${inp.titles.graha(st.e.body)} turns ${st.e.station} ${inp.titles.date(st.e.jdUt)}`,
      data: { g: st.e.body, t: st.e.jdUt },
    })
    sb.count('stations')
  }
  ctGroups.forEach((gr, gi) => {
    for (const ct of gr) {
      sb.circle('static', ct.x, ct.y, RING_R, 'st-ct', { stroked: true, frame: { name: 'lon', v: ct.c.pointLon, t: ct.c.jdUt }, title: inp.titles.contact(ct.c), data: { g: ct.c.body, point: ct.c.point, pass: ct.c.pass, t: ct.c.jdUt, grp: gi } })
      sb.count('contacts')
    }
  })
  for (const c of chips) sb.rect('static', c.box.x0, c.box.y0, c.box.x1 - c.box.x0, c.box.y1 - c.box.y0, 'st-chip', { data: { for: c.text.id } })
  for (const l of leaders) {
    // 2 px short of its letter: the leader ends where its last point is given (already short of the box); the kit's
    // leader, carrying the id of the text it leads to
    sb.path('static', [l.pts], KIT_CLASS.leader, { data: { for: l.for } })
    sb.count('leaders')
  }
  for (const m of laneMarks) m()
  if (xa - GUT >= 1) sb.hatch('static', { x0: GUT, x1: xa, y0: g.top, y1: g.top + g.hp }, avoidBeyond)
  if (g.w - xb >= 1) sb.hatch('static', { x0: xb, x1: g.w, y0: g.top, y1: g.top + g.hp }, avoidBeyond)

  // -- counts the e2e reads (T-COUNT), and what was left out
  sb.count('labelsLeft', labelsLeft)
  sb.count('stationLetters', lettersLeft)
  sb.count('chipsLeft', chipsLeft)
  sb.count('contactsLeft', contactsLeft)
  sb.count('staffLeft', staffLeft)
  sb.count('pendingStrands', inp.pending.length)

  // -- hits: the plot (the one Tab stop), then the strand labels (select the graha)
  sb.hit('plot', plot, 'Gocara Strands plot')
  // a strand's labels named apart: the first `<graha> strand`, each after a seam `<graha> strand from <date>` (IN-strands §4)
  const hitNamed = new Set<PlanetId>()
  for (const h of labelHits) {
    sb.hit(h.key, h.box, `${inp.titles.graha(h.g)} strand${hitNamed.has(h.g) ? ` from ${inp.titles.date(h.from)}` : ''}`, { g: h.g })
    hitNamed.add(h.g)
  }
  const scene = sb.build()
  LEFT.set(scene, { shown: left, said: leftSaid })
  return scene
}

const CHIP_ALWAYS_SET: ReadonlySet<PlanetId> = new Set(['Sa', 'Ju'])

// ---------------------------------------------------------------------------------------------- state

/** The instant's, now's and the preview's half widths (transits.css: 1.5, 1 and 1 px). */
const LINE_HALF = { 'st-inst': 0.75, 'st-now': 0.5, 'st-pv': 0.5 } as const
/** A BAV chip's border's and a leader's half width, and a stroked circle's (transits.css, instruments.css: 1 px). */
const MARK_HALF = 0.5

export interface StState {
  instant: number
  now: number
  /** The hover preview's instant, or null. */
  preview: number | null
  selected: PlanetId | null
  /** The date the instant, now and preview chips say. */
  date: (jd: number) => string
  nowWord: string
}

/** The scene at the tab's state over its base (IN-strands §6). */
export function stState(base: Scene, st: StState, measure: MeasureFn): Scene {
  const sb = SceneBuilder.over(base, measure)
  const tf = (base.frames.time as { kind: 'time'; f: TimeFrame }).f
  const plot = base.regions.plot!
  const lane = base.regions.lane!
  // the instant, now and preview lines break around every text, every BAV chip (its knock-out box is wider than its
  // digits), every circle (a station, a contact ring, a kakṣyā dot), 1 px clear (review 1 of wave 5: the line through a
  // station's circle read as `⊖`), and every leader, 2 px clear (a leader beside the line would read as its
  // continuation), each ink to ink: here from the mark's ink, a line's own half width added where it is drawn
  // (IN-strands §4; review 2 of wave 5: from the centre lines, the instant stood half a px from a leader and a chip's
  // border)
  const avoid = [
    ...base.text.map((t) => grow(t.box, 1)),
    ...base.static.flatMap((m): Box[] => {
      const cls = m.cls.split(' ')
      if (m.t === 'rect' && cls.includes('st-chip')) return [grow({ x0: m.x, x1: m.x + m.w, y0: m.y, y1: m.y + m.h }, MARK_HALF + 1)]
      if (m.t === 'circle') return [grow({ x0: m.cx - m.r, x1: m.cx + m.r, y0: m.cy - m.r, y1: m.cy + m.r }, (m.stroked ? MARK_HALF : 0) + 1)]
      if (m.t === 'path' && cls.includes(KIT_CLASS.leader)) return m.pieces.map((pc) => grow({ x0: Math.min(...pc.map((p) => p[0])), x1: Math.max(...pc.map((p) => p[0])), y0: Math.min(...pc.map((p) => p[1])), y1: Math.max(...pc.map((p) => p[1])) }, MARK_HALF + 2))
      return []
    }),
  ]
  const ghostTop = { y0: plot.y0, y1: plot.y0 + (plot.y1 - plot.y0) * (15 / 390) }
  const ghostBot = { y0: plot.y1 - (plot.y1 - plot.y0) * (15 / 390), y1: plot.y1 }
  const inWin = (t: number): boolean => t >= tf.t0 && t <= tf.t1
  // the plot's keyboard ring: its left side, and its right 1 px in from the plot's edge (`plotRing`)
  const ringL = ringLeft(base.text)
  const ringR = plot.x1 - 1
  const chip = (id: string, t: number, text: string, band: { y0: number; y1: number }, cls: string): Box => {
    const x = timeX(tf, t)
    const w = measure(text, T10, 500)
    // centred on its line where it can be; held inside the ring, its box (2 px beyond the text) RING_CLEAR in from the
    // ring's centre line, so the ring's stroke stands 2 px clear of it (IN-strands §3)
    const cx = Math.min(ringR - RING_CLEAR - 2 - w / 2, Math.max(ringL + RING_CLEAR + 2 + w / 2, x))
    // centred on its ghost band and never into the main band: at HP 300 the band is 11.5 px and the chip 14.1, so the
    // chip runs past the plot's edge (IN-strands §3)
    const h = (ASCENT + DESCENT) * T10 + 2
    const centred = (band.y0 + band.y1 - h) / 2
    const y0 = band.y0 === plot.y0 ? Math.min(centred, band.y1 - h) : Math.max(centred, band.y0)
    const box: Box = { x0: cx - w / 2 - 2, x1: cx + w / 2 + 2, y0, y1: y0 + h }
    sb.rect('dynamic', box.x0, box.y0, box.x1 - box.x0, h, 'inst-ko st-ko')
    sb.text({ id, x: cx, y: y0 + 1 + ASCENT * T10, text, size: T10, weight: 500, cls, anchor: 'middle', region: 'chips', chip: box })
    return box
  }
  const chips: Box[] = []
  // the instant (accent) and now, through the plot and the lane, broken around every text; as the furniture, no piece
  // shorter than a stub beside a text (IN-strands §4)
  const line = (t: number, cls: keyof typeof LINE_HALF, title: string): void => {
    const x = timeX(tf, t)
    const pieces = strokePieces([x, plot.y0], [x, lane.y1], [...avoid.map((b) => grow(b, LINE_HALF[cls])), ...chips.map((c) => grow(c, 0.5))])
    for (const [a, b] of pieces) if (pieces.length === 1 || b[1] - a[1] >= STUB_PX) sb.line('dynamic', a, b, cls, { frame: { name: 'time', v: t }, title })
  }
  const atNow = Math.abs(st.instant - st.now) < 1 / 1440
  if (inWin(st.instant)) {
    chips.push(chip('st-inst-t', st.instant, atNow ? st.nowWord : st.date(st.instant), ghostBot, 'st-inst-t'))
  }
  if (!atNow && inWin(st.now)) {
    const x = timeX(tf, st.now)
    const w = measure(st.nowWord, T10, 500)
    const overlaps = chips.some((c) => c.x0 - 6 < x + w / 2 + 3 && c.x1 + 6 > x - w / 2 - 3)
    if (!overlaps) chips.push(chip('st-now-t', st.now, st.nowWord, ghostBot, 'st-now-t'))
  }
  if (st.preview !== null && inWin(st.preview)) chips.push(chip('st-pv-t', st.preview, st.date(st.preview), ghostTop, 'st-pv-t'))
  if (!atNow && inWin(st.now)) line(st.now, 'st-now', 'now')
  if (inWin(st.instant)) line(st.instant, 'st-inst', 'the view instant')
  if (st.preview !== null && inWin(st.preview)) line(st.preview, 'st-pv', 'the hover preview')
  // the selected strand in accent: its marks again, on top; and each of its labels underlined, the label's pressed
  // state drawn, so the colour is not the only sign of it (IN-strands §6)
  if (st.selected !== null) {
    for (const m of base.static) if (m.data?.g === st.selected && m.t === 'path' && m.stroked && !m.cls.includes('st-gh')) sb.path('dynamic', m.pieces, `${m.cls} st-sel`, { data: { g: st.selected } })
    for (const t of base.text)
      if (t.data?.g === st.selected && t.cls.split(' ').includes('st-sl')) {
        const y = t.box.y1 + SEL_DROP
        sb.line('dynamic', [t.box.x0, y], [t.box.x1, y], 'st-sel-u', { data: { for: t.id } })
      }
  }
  const built = sb.build()
  const scene: Scene = { ...built, hit: built.hit.map((h) => (h.key === 'plot' ? { ...h, outline: plotRing(h.box, ringL) } : h)) }
  LEFT.set(scene, { shown: leftWords(base), said: leftWords(base, true) })
  return scene
}

/** The plot's keyboard ring keeps its centre line this far from a text's box outside it: its 2 px stroke 2 px clear. */
const RING_CLEAR = 3
/**
 * The ring stands this far over the plot's top (in the 7 px margin above it) and under its foot (in the 4 px gap): its
 * 2 px stroke 0.5 px clear of the lane's top edge, whose 1 px stroke stands 4 px under the plot (IN-strands §6).
 */
const RING_TOP = 5
const RING_FOOT = 2

/** The ring's left side: on the plot's edge, else RING_CLEAR past the gutter's widest text (54.5 under Devanagari labels). */
function ringLeft(texts: readonly SceneText[]): number {
  return Math.max(GUT, ...texts.filter((t) => t.region === 'gutter').map((t) => t.box.x1 + RING_CLEAR))
}

/**
 * The plot's keyboard ring (IN-strands §6; the kit's `hitOutlined`, drawn as `.inst-hit-ring`): one closed outline, never
 * broken, about the plot's box: its left side at `left` (clear of the gutter's texts), its top RING_TOP over the plot (past
 * the preview's date chip, which runs into the margin at HP 300), its foot RING_FOOT under it (holding the instant's date,
 * whose chip runs into the gap above the lane there, its line 3.8 px from the lane's words), its right side 1 px in, so its
 * stroke stands inside the card. Every text of the plot stands inside it (no label slot starts left of `left` + 0.5).
 */
function plotRing(b: Box, left: number): string {
  return piecesD(
    [
      [
        [left, b.y0 - RING_TOP],
        [b.x1 - 1, b.y0 - RING_TOP],
        [b.x1 - 1, b.y1 + RING_FOOT],
        [left, b.y1 + RING_FOOT],
      ],
    ],
    true,
  )
}

/** The scene's px per degree of longitude, k = HP/390 (the SHIFT's distance per degree, the rule line's scale). */
export function lonK(base: Scene): number {
  return (base.frames.lon as { kind: 'lon'; f: LonFrame }).f.k
}

/** The instant a plot x stands for (the pointer's reading of F4). */
export function instantAt(base: Scene, x: number): number {
  const tf = (base.frames.time as { kind: 'time'; f: TimeFrame }).f
  return timeXInv(tf, Math.min(tf.x0 + tf.W, Math.max(tf.x0, x)))
}

// ---------------------------------------------------------------------------------------------- SHIFT

/** The marks a reference change moves: everything drawn in longitude (the time rules, lane and axis stand). */
const MOVES = ['st-band', 'st-sb', 'st-kx', 'st-sf', 'st-mr', 'st-sd', 'st-nd', 'st-stn', 'st-ct', 'st-chip', 'inst-leader', 'st-kd', 'st-kd-open']
/** The moved marks the rest scene repeats in the ghost margins: the strands, the sign bands and the sign rules. */
const GHOSTED = ['st-band', 'st-sb', 'st-sd']
/** The state's lines that stand through a SHIFT (x marks: a SHIFT moves y alone), each with its date chip. */
const STANDING = [
  ['st-inst', 'st-inst-t'],
  ['st-now', 'st-now-t'],
] as const
/** The hover preview's date: it waits for the commit with its line. */
const PREVIEW_TEXT = 'st-pv-t'

/** A mark moved dy px down, wrapped round the 390° and clipped to the plot's rows [y0, y1]. */
function moved(m: Mark, dy: number, y0: number, y1: number): MotionMark[] {
  if (m.t === 'rect') {
    const a = Math.max(y0, m.y + dy)
    const b = Math.min(y1, m.y + dy + m.h)
    return b - a > 1e-9 ? [{ ...m, y: a, h: b - a }] : []
  }
  if (m.t === 'line') return m.p0[1] + dy >= y0 && m.p0[1] + dy <= y1 ? [{ ...m, p0: [m.p0[0], m.p0[1] + dy], p1: [m.p1[0], m.p1[1] + dy] }] : []
  // a circle (a station, a contact ring, a kakṣyā dot) whole inside the band or not at all, as a text
  if (m.t === 'circle') return m.cy + dy - m.r >= y0 && m.cy + dy + m.r <= y1 ? [{ ...m, cy: m.cy + dy }] : []
  if (m.t === 'path') {
    const pieces = m.pieces.flatMap((pc) =>
      clipBand(
        pc.map(([x, y]): Pt => [x, y + dy]),
        y0,
        y1,
      ),
    )
    return pieces.length ? [{ ...m, pieces }] : []
  }
  return []
}

/**
 * A frame of the reference SHIFT (IN-strands §6) over the scene on screen (the state over its base): the plot's
 * longitude marks translated by `dy` px along the wrap, each with its copies a turn above and below, clipped to the main
 * band (a circle whole inside it or not at all); in the ghost margins, as at rest, the strands, sign bands and sign rules
 * a turn away as ghosts and nothing else (review 1 of wave 3: full-ink copies there and no ghosts made the plot's ends
 * flicker), and with them their texts (the staff and strand labels, station letters, contact numerals and BAV chips,
 * the gutter's signs and SAV) and the selected strand's accent, each copy drawn whole
 * inside the main band or not at all, a chip or leader only with its text; the lane and axis where they stand, and the
 * year rules, broken about the texts where they stand in the frame. The instant and now lines stand too, each drawn
 * unbroken from the plot's top to the lane's foot (the texts move past them) with its date chip; the gutter's house
 * column and its key (counted from the reference) and the hover preview wait for the commit (review 4: the instant line
 * went for the whole tween).
 */
export function shiftFrame(base: Scene, dy: number): MotionFrame {
  const plot = base.regions.plot!
  const lane = base.regions.lane!
  const lf = (base.frames.lon as { kind: 'lon'; f: LonFrame }).f
  const turn = 360 * lf.k
  const top = lf.yRef - 180 * lf.k
  const bot = lf.yRef + 180 * lf.k
  // the texts that move or wait: not `beyond ephemeris`, a pending series' words, the SAV key or the kakṣyā dots' key,
  // which stand
  const plotTexts = base.text.filter((t) => (t.region === 'plot' && !t.id.startsWith('beyond-') && !t.id.startsWith('pend-')) || (t.region === 'gutter' && t.id !== 'gk-s' && t.id !== 'gk-kx'))
  const travel = plotTexts.filter((t) => t.region === 'plot' || t.id.startsWith('gs-') || t.id.startsWith('gv-'))
  const offs = [-turn, 0, turn]
  const texts: MotionText[] = []
  const drawn = offs.map((off) => {
    const ids = new Set<string>()
    for (const t of travel) {
      const d = dy + off
      if (t.box.y0 + d < top || t.box.y1 + d > bot) continue
      texts.push({ ...t, y: t.y + d, box: { ...t.box, y0: t.box.y0 + d, y1: t.box.y1 + d } })
      ids.add(t.id)
    }
    return ids
  })
  // the year rules stand (x marks), each broken about the texts where they stand in this frame, a stub beside a text
  // left out as in the base, in the place of its first piece (review 4: a rule kept the holes of the labels that had
  // moved on and ran through them where they had come to)
  const avoid = [...texts, ...base.text.filter((t) => t.id.startsWith('beyond-') || t.id.startsWith('pend-'))].map((t) => grow(t.box, 1.5))
  const ruled = new Set<number>()
  const marks: MotionMark[] = []
  const margins = [
    [plot.y0, top],
    [bot, plot.y1],
  ] as const
  /** A mark's copies in the ghost margins, as the rest scene draws its ghosts: no frame or title, a stroke under the chips. */
  const ghosts = (m: Mark, d: number, cls: string): MotionMark[] =>
    margins.flatMap(([y0, y1]) => moved(m, d, y0, y1).map((q) => ({ ...q, cls, frame: undefined, title: undefined, ...(q.t === 'rect' ? {} : { stroked: true, beneathChips: true }) })))
  const sbYs = new Set<number>()
  for (const m of base.static) {
    const cls = m.cls.split(' ')
    if (cls.includes('st-gh')) continue
    if (m.t === 'line' && cls.includes('st-yr')) {
      const x = m.p0[0]
      if (ruled.has(x)) continue
      ruled.add(x)
      for (const [a, b] of keptPieces([x, plot.y0], [x, plot.y1], strokePieces([x, plot.y0], [x, plot.y1], avoid), plot)) marks.push({ ...m, p0: a, p1: b })
      continue
    }
    // a node's unstroked centre: its ghosts, its two hairlines 1 px either side of the centre's ghost as at rest (its
    // hairlines in the main band move as theirs)
    if (m.t === 'path' && cls.includes('st-nc')) {
      marks.push(m)
      for (const off of offs)
        for (const q of ghosts(m, dy + off, 'st-nd st-gh')) {
          if (q.t !== 'path') continue
          const pieces = nodeHairs(q.pieces, plot.y0, plot.y1)
          if (pieces.length) marks.push({ ...q, pieces })
        }
      continue
    }
    if (!MOVES.some((c) => cls.includes(c))) {
      marks.push(m)
      continue
    }
    const of = m.data?.for
    // a node's hairlines stand 1 px either side of its centre, which keeps to the main band
    const [y0, y1] = cls.includes('st-nd') ? ([top - 1, bot + 1] as const) : ([top, bot] as const)
    offs.forEach((off, i) => {
      if (of !== undefined && !drawn[i]!.has(String(of))) return
      marks.push(...moved(m, dy + off, y0, y1))
      if (!GHOSTED.some((c) => cls.includes(c))) return
      // a sign rule's ghost whole, as at rest (no text stands in the margins to break it), once for its line
      if (m.t === 'line' && cls.includes('st-sb')) {
        const y = m.p0[1] + dy + off
        if (sbYs.has(y)) return
        sbYs.add(y)
        marks.push(...ghosts({ ...m, p0: [plot.x0, m.p0[1]], p1: [plot.x1, m.p1[1]] }, dy + off, `${m.cls} st-gh`))
      } else marks.push(...ghosts(m, dy + off, `${m.cls} st-gh`))
    })
  }
  // the state's marks: the selected strand's accent moves with its strand, in the main band alone as at rest (its ghosts
  // in the margins stay grey); the instant and now lines stand, whole, with their date chips (the preview's line and chip
  // wait with its date)
  for (const m of base.dynamic) {
    const cls = m.cls.split(' ')
    if (cls.includes('st-sel')) for (const off of offs) marks.push(...moved(m, dy + off, top, bot))
    // a label's underline only with its label
    else if (cls.includes('st-sel-u'))
      offs.forEach((off, i) => {
        if (drawn[i]!.has(String(m.data?.for))) marks.push(...moved(m, dy + off, plot.y0, plot.y1))
      })
  }
  for (const [cls, textId] of STANDING) {
    const piece = base.dynamic.find((m) => m.t === 'line' && m.cls.split(' ').includes(cls))
    if (piece?.t === 'line') marks.push({ ...piece, p0: [piece.p0[0], plot.y0], p1: [piece.p0[0], lane.y1] })
    const chip = base.text.find((t) => t.id === textId)?.chip
    const ko = chip && base.dynamic.find((m) => m.t === 'rect' && m.cls.split(' ').includes('st-ko') && Math.abs(m.x - chip.x0) < 1e-6 && Math.abs(m.y - chip.y0) < 1e-6)
    if (ko) marks.push(ko)
  }
  return { marks, texts, replaces: ['static', 'dynamic'], hideTexts: [...plotTexts.map((t) => t.id), PREVIEW_TEXT] }
}

/**
 * The SHIFT's frame at p = 1 (C24): the target reference's scene itself, cold-laid at the same box, every layer drawn on
 * the motion layer in the committed order (its marks, then its texts), so the frame before the commit is the commit's
 * picture.
 */
export function shiftTarget(target: Scene): MotionFrame {
  return { marks: [...target.static, ...target.dynamic], texts: target.text, replaces: ['static', 'dynamic', 'text'] }
}
