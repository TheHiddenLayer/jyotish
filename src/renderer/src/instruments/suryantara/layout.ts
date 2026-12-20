/**
 * The Sūryāntara Dial's layout (INSTRUMENTS T1-10; docs/spec/redesign/IN-suryantara.md §3–§5): a pure function from the
 * model (model.ts) and the box to a Scene, in frame F2 (the Sun at the top; e = signedDiff(λ, λ☉) east anticlockwise
 * under the North and East Indian styles, clockwise under the South Indian, I2). Radii are the spec's at B = 600 and
 * scale by B/600; text does not scale.
 *
 * Label placement follows T1-10's precedence (ruling R-H): (1) never across the Sun's axis from the dot; (2) never on
 * the graha's own drawn track past one of its own arc end ticks from the dot, tested against the lane as drawn at that
 * angle, and never on Budha's or Śukra's own lane that its mark does not stand on (IN-suryantara §9 delta 73); (3)
 * never in the hub keep-out, never over another label, chip, numeral, caption or dot, and crossing no stroke the audit
 * counts, and off every other dialled graha's drawn track or lane wherever a place holds so (IN-suryantara §9 delta 18:
 * first at every reach, then on a track only where no place off them holds); (4) within
 * 38 px of the dot, else on a leader that lengthens on the dot's side, crossing no label or chip and at most one other
 * track, and ending 1 px clear of the label's nearest glyph box. A label is never dropped and never moves its dot:
 * where no place meets 1–3 the layout throws `LabelPlacementError`, naming the graha (fail closed).
 */
import { ASCENT, DESCENT, SceneBuilder, grow, piecesD, type Box, type MeasureFn, type Pt, type Scene } from '../kit/scene'
import { polar, sunTheta, wrap180, type WheelDirection } from '../kit/frames'
import { boxGap, clipToBox } from '../../model/wheel'
import { DIALLED, LANE_REACH, isInner, seriesName, type DialArc, type DialKind, type Dialled, type GrahaDraw, type Lane, type Sense } from './model'

/** The spec's radii at B = 600 (INSTRUMENTS T1-10 Geometry). */
export const RADII = {
  bezel0: 262,
  bezel1: 270,
  tick30: 258,
  Sa: 244,
  Ju: 222,
  Ma: 200,
  Su: 178,
  VeFar: 156,
  VeNear: 140,
  MeFar: 118,
  MeNear: 102,
  Mo: 76,
} as const

/** Text sizes (unscaled): labels 12 / 600, superscripts and captions 10. */
export const LABEL_PX = 12
export const SUP_PX = 10
export const CAPTION_PX = 10
export const NUMERAL_PX = 10
/** The dot, the ☉ glyph, the chip pad, the capsule's half width. */
export const DOT_R = 4
export const SUN_R = 7
const CHIP_PAD = 2
const CAP_HALF = 4.75
/** The steps of a capsule's round end (a half circle). */
const CAP_STEPS = 10
/**
 * A capsule piece shorter than this along its track is a hollow ring about its middle, with no hairlines (§9 deltas 27,
 * 45): a longer one keeps its hairlines at least this far apart.
 */
const CAP_MIN = 4
/** The hover ring's stroke stands this far outside its mark (§9 delta 30): a 1 px stroke, 1.5 px clear of the mark. */
const HOVER_OUT = 2
/** The focus ring's centreline stands this far outside its mark (§9 delta 55): its 2 px stroke ends at the hover ring's edge. */
const FOCUS_OUT = 1.5
/** Each stroke's half width as painted (strength.css): a chip clears a stroke's centreline grown by it (§9 delta 24). */
const HALF = {
  hair: 0.5,
  asta: 1.5,
  vakra: 0.75,
  cap: 0.75,
  chev: 0.75,
} as const
/** The length of each of Budha's and Śukra's lane ends no chip may cover (px along the lane; §9 delta 24). */
const LANE_END = 6
/** A leader within this of one of its own graha's tracks for more than ALONG_MAX px runs along it (§9 delta 25). */
const ALONG_NEAR = 2
const ALONG_MAX = 4
/**
 * A dot's leader that leaves the dot less than this far off its track's tangent (degrees) runs along it too: the two
 * lines would leave the dot as a fork (§9 delta 102).
 */
const ALONG_ANGLE = 20
/** The leader is read every this many px for ALONG_NEAR. */
const ALONG_STEP = 0.25
/** Rule 4: a label stays within this of its dot unless no place there meets rules 1–3. */
export const RING_MAX = 38
/** The longest leader tried before the layout fails closed. */
export const LEADER_MAX = 110
/**
 * The shortest leader drawn (px, as drawn): a shorter one reads as a hyphen or a stray tick, so a label that near its
 * mark stands beside it with none (§9 delta 91).
 */
export const LEADER_MIN = 8

/** The hub keep-out: inside the Moon's track less this (rule 3). */
const HUB_INSET = 9
/** A numeral's box clear of the bezel's rim (px). */
const NUMERAL_GAP = 2
/** Places counted per graha to order the labels (the fewest first); a graha with this many is not crowded. */
const FEW_CAP = 8
/** The gap between a label's lines (px). */
const WORDS_GAP = 1.5
/** The corner captions' line pitch (px): a 10 px line's box is 12.1 px tall, so 1.9 px between boxes. */
const CAPTION_ROW = 14
/**
 * A legend swatch's length: a line's 11 px (the vakra's dash · gap · dash, 4 · 3 · 4), the capsule's the ring, a gap of
 * SWATCH_RING_GAP and a 14 px stadium (§9 delta 45); each ends SWATCH_GAP before its word (§9 delta 39).
 */
const SWATCH_LINE = 11
const SWATCH_CAP = 14
const SWATCH_RING_GAP = 3
const SWATCH_RANGE = 2 * CAP_HALF + SWATCH_RING_GAP + SWATCH_CAP
const SWATCH_GAP = 5
/**
 * A chip's extra gap from the ☉ glyph (§9 delta 52): a label beside the Sun is not read as the Sun's. Each tier group
 * is tried with it first, then without it (`Tier.sunGap`).
 */
const SUN_GAP = 4
/** A leader's gap from another graha's chevron (§9 delta 52). */
const CHEV_CLEAR = 2
/** The hub's last line for a series that has not landed: a focused graha's value line (§9 delta 35), the pending list's last (delta 44). */
export const PENDING_WORD = 'computing'
/** A refused cycle's words (T1-03's wording; §9 delta 50): the hub's refused list's last line and a refused readout's (delta 63). */
export const BEYOND = 'beyond ephemeris'
/** A series that will not land (§9 delta 83): the hub's failed list's last line, a failed readout's and spoken line's word. */
export const FAILED_WORD = 'could not be computed'
/** A caution stub shorter than this (px along its track) with both ends events has one end tick, at its outer end (§9 delta 52). */
const STUB_MIN = 3
/** The travel chevron: its length along the track, its half width, and its gap from the dot. */
const CHEV_LEN = 7
const CHEV_HALF = 3.5
const CHEV_GAP = 4
/** An end tick's and an orb mark's reach about the track. */
const END_HALF = 5
const ORB_IN = 3
const ORB_OUT = 7

export class LabelPlacementError extends Error {
  constructor(readonly graha: Dialled) {
    super(`label placement: no place for ${seriesName(graha)}'s label meets rules 1–3 at any leader length`)
    this.name = 'LabelPlacementError'
  }
}

/** What the layout draws (the component builds it from the model and the display). */
export interface DialInput {
  kind: DialKind
  direction: WheelDirection
  /** Combustion measured in kālāṃśa: no asta arc and no orb mark is drawn (the orb is not a longitude). */
  kalamsha: boolean
  /** Each dialled graha's abbreviation in the label mode. */
  abbr: Readonly<Record<Dialled, string>>
  lang: string | null
  /** The C and R superscripts' letters in the label script (the chart's `mk` style: `C`, `R`, or `अ`, `व`). */
  letters: { C: string; R: string }
  focus: Dialled | null
  /** The grahas whose series has landed; a graha absent here is pending, or failed (nothing of it is drawn). */
  grahas: Readonly<Partial<Record<Dialled, GrahaDraw>>>
  /** The combustion orbs (SU3, with the chart) under the longitude measure, where the track or lanes they mark are drawn, a refused Budha's or Śukra's excepted (§9 deltas 50, 82, 90). */
  orbs: Readonly<Partial<Record<Dialled, { direct: number; retrograde: number }>>>
  /** A graha's part-day words (unknown time): the label's lines under its abbreviation. */
  words: Readonly<Partial<Record<Dialled, readonly string[]>>>
  /** Each graha's spoken line (its hit target's name and the dot's title). */
  spoken: Readonly<Partial<Record<Dialled, string>>>
  /**
   * `kalamsha`: the legend's line in place of the asta key under kālāṃśa (no asta arc is drawn: IN-suryantara §9 delta
   * 13); `range`: the capsule's key over the birth day (§9 delta 27), null at a moment; `stub`: the stubs' key, null
   * where no stub is drawn (§9 delta 62); `termLang`: the asta and vakra keys' `lang` in the label mode, null under
   * English and IAST labels (§9 delta 74); `legend`: whether the legend's rows are drawn, never beyond the charts'
   * range, where no arc, lane or capsule is drawn to key (§9 delta 95).
   */
  captions: {
    east: string
    west: string
    mode: string
    zone: string
    zoneTitle: string | null
    frame: string
    asta: string
    vakra: string
    termLang: string | null
    lanes: string
    kalamsha: string
    range: string | null
    stub: { text: string; title: string } | null
    legend: boolean
  }
  /** The focus graha's readout in the hub. */
  readout: Readout | null
  /**
   * With no graha focused, the pending series, listed in the hub (§9 delta 44): each one's name in the label mode, and
   * its series' name, which marks the list's lines as its held area (`data-pending`, delta 68).
   */
  pending: readonly { name: string; series: string }[] | null
  /** With no graha focused, the grahas whose series will not land, in the label mode, listed where none is pending (§9 delta 83). */
  failed: readonly string[] | null
  /** With no graha focused, the refused grahas' names in the label mode, listed in the hub where none is pending or failed (§9 delta 63). */
  refused: readonly string[] | null
  /** An e in words (`elongWords`), for a short stub's end tick's title (§9 delta 52). */
  eWords: (e: number) => string
  /** Digits in the numerals in force. */
  figs: (s: string) => string
}

/**
 * The focus graha's readout in the hub (§9 delta 26): its name, its value on one line and the same on two (`split`,
 * taken where the one line does not fit the keep-out), and its lane and whole-day flags.
 */
export interface Readout {
  name: string
  value: string
  split: readonly string[]
  state: string | null
  /** A refused graha's last line, `beyond ephemeris` (§9 delta 63). */
  note: string | null
}

/** The dial's geometry in a box. */
export interface DialGeom {
  w: number
  h: number
  B: number
  k: number
  cx: number
  cy: number
  direction: WheelDirection
}

export function dialGeom(box: { w: number; h: number }, direction: WheelDirection): DialGeom {
  // a pixel of paper each side of the bezel's numerals: B = 600 in the 1440 card's 602 × 607 body, 520 in the 1280 one
  const B = Math.max(0, Math.min(box.w, box.h) - 2)
  return {
    w: box.w,
    h: box.h,
    B,
    k: B / 600,
    cx: box.w / 2,
    cy: box.h / 2,
    direction,
  }
}

/** A graha's track radius (Budha's and Śukra's by lane). */
export function trackR(g: DialGeom, p: Dialled, lane: Lane): number {
  if (p === 'Ve') return (lane === 'near' ? RADII.VeNear : RADII.VeFar) * g.k
  if (p === 'Me') return (lane === 'near' ? RADII.MeNear : RADII.MeFar) * g.k
  return RADII[p] * g.k
}

/** The SVG angle of an elongation. */
export const thetaOf = (g: DialGeom, e: number): number => sunTheta(wrap180(e), g.direction)
/** The SVG angle of an elongation without the wrap (a run along an arc). */
const thetaRun = (g: DialGeom, e: number): number => (g.direction === 'anticlockwise' ? -90 - e : -90 + e)
const at = (g: DialGeom, r: number, e: number): Pt => polar(g.cx, g.cy, r, thetaRun(g, e))
/** The frame value of an elongation: the F2 frame is registered with the Sun at 0°, so a value is its e in [0°, 360°). */
const fv = (e: number): number => ((e % 360) + 360) % 360

/**
 * Budha's or Śukra's lanes' span: SU1's ±GE, else, refused (§9 deltas 50, 58), its greatest reach, the lanes' ends open.
 */
const laneSpan = (d: GrahaDraw | undefined, p: 'Me' | 'Ve'): { east: number; west: number } | null =>
  d?.refused ? { east: LANE_REACH[p], west: -LANE_REACH[p] } : (d?.ends ?? null)

/** The points of an arc of elongations e0 → e0 + sweep at radius r, at most 1 px apart, with each vertex's e. */
export function arcRun(g: DialGeom, r: number, e0: number, sweep: number): { pts: Pt[]; es: number[] } {
  const n = Math.max(1, Math.ceil((Math.abs(sweep) * Math.PI * r) / 180))
  const pts: Pt[] = []
  const es: number[] = []
  for (let i = 0; i <= n; i++) {
    const e = e0 + (sweep * i) / n
    es.push(e)
    pts.push(at(g, r, e))
  }
  return { pts, es }
}

// ---------------------------------------------------------------------------------------------- obstacles

/** A polyline as an obstacle: its box, and its runs of CHUNK segments each with its own box (most tests stop at a box). */
interface Poly {
  bb: Box
  chunks: { bb: Box; pts: readonly Pt[] }[]
  /** The graha whose end tick or orb mark this is: its own leader may cross it, last (§9 delta 6). */
  mark?: Dialled
  /** The stroke's half width as painted (a chip clears the centreline grown by it: §9 delta 24). */
  half: number
}

/** Segments in a chunk of an obstacle polyline (an arc is drawn a vertex a pixel). */
const CHUNK = 12

const boxOf = (pts: readonly Pt[]): Box => {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1 }
}

const polyOf = (pts: readonly Pt[], half: number = HALF.hair, mark?: Dialled): Poly => {
  const chunks: Poly['chunks'] = []
  for (let i = 0; i < pts.length - 1; i += CHUNK) {
    const run = pts.slice(i, Math.min(pts.length, i + CHUNK + 1))
    chunks.push({ bb: boxOf(run), pts: run })
  }
  return mark ? { bb: boxOf(pts), chunks, half, mark } : { bb: boxOf(pts), chunks, half }
}

const overlaps = (a: Box, b: Box, gap = 0): boolean => boxGap(a, b) < gap

/** Whether a polyline passes through a box (more than a touch). */
function polyHits(p: Poly, b: Box): boolean {
  // a vertical or horizontal stroke's box has no width or height: a gap of 0 is still a meeting
  if (boxGap(p.bb, b) > 0) return false
  for (const c of p.chunks) {
    if (boxGap(c.bb, b) > 0) continue
    for (let i = 1; i < c.pts.length; i++) {
      const t = clipToBox(c.pts[i - 1]!, c.pts[i]!, b)
      if (t && t[1] - t[0] > 1e-9) return true
    }
  }
  return false
}

/** Whether two segments cross (proper or touching). */
function segsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o = (p: Pt, q: Pt, r: Pt): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const d1 = o(c, d, a)
  const d2 = o(c, d, b)
  const d3 = o(a, b, c)
  const d4 = o(a, b, d)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** Whether a segment crosses a polyline. */
function segHitsPoly(a: Pt, b: Pt, p: Poly): boolean {
  const bb: Box = {
    x0: Math.min(a[0], b[0]),
    y0: Math.min(a[1], b[1]),
    x1: Math.max(a[0], b[0]),
    y1: Math.max(a[1], b[1]),
  }
  if (!overlaps(p.bb, bb, 0.001)) return false
  for (const c of p.chunks) {
    if (!overlaps(c.bb, bb, 0.001)) continue
    for (let i = 1; i < c.pts.length; i++) if (segsCross(a, b, c.pts[i - 1]!, c.pts[i]!)) return true
  }
  return false
}

/** Whether a segment passes through a box. */
const segHitsBox = (a: Pt, b: Pt, box: Box): boolean => {
  const c = clipToBox(a, b, box)
  return !!c && c[1] - c[0] > 1e-9
}

/** A track as drawn: radius, owner and the e span it covers with its polyline (a whole circle: null). */
interface Track {
  r: number
  p: Dialled
  lane: Lane
  span: { west: number; east: number } | null
  poly: Poly | null
}

/** An end tick of a graha's own arcs, for rule 2: its lane's radius and its e. */
interface OwnTick {
  r: number
  e: number
}

/** The obstacles a label and a leader keep clear of. */
interface Obstacles {
  /**
   * Boxes no label or leader may meet: texts, chips, dots, the ☉, chevrons. A chip keeps SUN_GAP more from the ☉, a
   * leader CHEV_CLEAR from another graha's chevron (§9 delta 52).
   */
  boxes: { box: Box; owner: Dialled | null; kind?: 'sun' | 'chev' }[]
  /** Strokes no label and no leader may cross: end ticks, orb marks, connectors, the bezel, leaders, chevrons, swatches. */
  strokes: Poly[]
  /**
   * Strokes along a track (the asta and vakra arcs, the capsules): no label may cross one; a leader may, as part of
   * crossing that track (rule 4 counts the track; its own graha's lanes are not counted).
   */
  along: Poly[]
  tracks: Track[]
  hubR: number
  /** The text boxes and chips of the placed labels (a leader may cross none). */
  labels: Box[]
}

// ---------------------------------------------------------------------------------------------- the label unit

interface Unit {
  w: number
  h: number
  /** Texts relative to the unit's top-left corner. */
  parts: {
    text: string
    size: number
    weight: 400 | 500 | 600
    dx: number
    base: number
    w: number
    cls: string
    sup: boolean
  }[]
}

/** A graha's label unit: its abbreviation and whole-moment superscripts on one line, its part-day words a line each below. */
function labelUnit(inp: DialInput, d: GrahaDraw, measure: MeasureFn): Unit {
  const abbr = inp.abbr[d.p]
  const sup = `${d.C.kind === 'all' && d.C.on ? inp.letters.C : ''}${d.R.kind === 'all' && d.R.on ? inp.letters.R : ''}`
  const wa = measure(abbr, LABEL_PX, 600)
  const ws = sup ? measure(sup, SUP_PX, 600) : 0
  const w1 = wa + (sup ? 1 + ws : 0)
  const words = inp.words[d.p] ?? []
  const ww = words.map((x) => measure(x, CAPTION_PX, 500))
  const w = Math.max(w1, ...ww)
  // the superscript rises 4 px: its box's top is the line's
  const lift = 4
  const top1 = Math.max(ASCENT * LABEL_PX, ASCENT * SUP_PX + (sup ? lift : 0))
  const base1 = top1
  const parts: Unit['parts'] = [
    {
      text: abbr,
      size: LABEL_PX,
      weight: 600,
      dx: (w - w1) / 2,
      base: base1,
      w: wa,
      cls: 'inst-g',
      sup: false,
    },
  ]
  if (sup)
    parts.push({
      text: sup,
      size: SUP_PX,
      weight: 600,
      dx: (w - w1) / 2 + wa + 1,
      base: base1 - lift,
      w: ws,
      cls: 'sy-sup',
      sup: true,
    })
  // each words line WORDS_GAP below the box above it (the audit's text gap is 1 px)
  let h = base1 + DESCENT * LABEL_PX
  words.forEach((text, i) => {
    const base = h + WORDS_GAP + ASCENT * CAPTION_PX
    parts.push({
      text,
      size: CAPTION_PX,
      weight: 500,
      dx: (w - ww[i]!) / 2,
      base,
      w: ww[i]!,
      cls: 'sy-words',
      sup: false,
    })
    h = base + DESCENT * CAPTION_PX
  })
  return { w, h, parts }
}

/** The box of a unit centred at (x, y). */
const unitBox = (u: Unit, x: number, y: number): Box => ({
  x0: x - u.w / 2,
  y0: y - u.h / 2,
  x1: x + u.w / 2,
  y1: y + u.h / 2,
})

/**
 * The glyph boxes of a unit placed in a box: each text's own box (the abbreviation, a superscript, a words line), its em
 * box, which the kit's audit holds every stroke off (kit/audit `auditScene`'s crossings; §9 delta 91).
 */
const glyphBoxes = (u: Unit, box: Box): Box[] =>
  u.parts.map((t) => ({
    x0: box.x0 + t.dx,
    y0: box.y0 + t.base - ASCENT * t.size,
    x1: box.x0 + t.dx + t.w,
    y1: box.y0 + t.base + DESCENT * t.size,
  }))

/** The bundled Inter's cap height (1490 of 2048 units; §9 delta 91): a glyph's letters stand from its baseline up to it. */
const INK_CAP = 1490 / 2048

/**
 * Where a leader from `from` ends (§9 deltas 52, 101): on its way toward the nearest point of a glyph's letters (its
 * advance from its baseline up to the cap height), 1 px clear of that glyph's box (`glyphs`, the unit's glyph boxes
 * grown by 1), so it enters no text's box and, carried on, meets the letters. The glyph is the abbreviation or a words
 * line whose leader is the shortest and enters no other glyph box; the superscript only where each of those enters one;
 * else, as before, the nearest point of the nearest glyph box, which no other lies before.
 */
function leaderEnd(u: Unit, box: Box, glyphs: readonly Box[], from: Pt): Pt {
  let main: Pt | null = null
  let mainD = Infinity
  let sup: Pt | null = null
  let supD = Infinity
  for (let i = 0; i < u.parts.length; i++) {
    const t = u.parts[i]!
    const aim = nearest({ x0: box.x0 + t.dx, y0: box.y0 + t.base - INK_CAP * t.size, x1: box.x0 + t.dx + t.w, y1: box.y0 + t.base }, from)
    const c = clipToBox(from, aim, glyphs[i]!)
    const end: Pt = c ? [from[0] + (aim[0] - from[0]) * c[0], from[1] + (aim[1] - from[1]) * c[0]] : from
    if (glyphs.some((b, j) => j !== i && segHitsBox(from, end, b))) continue
    const d = Math.hypot(end[0] - from[0], end[1] - from[1])
    if (t.sup && d < supD) {
      sup = end
      supD = d
    } else if (!t.sup && d < mainD) {
      main = end
      mainD = d
    }
  }
  return main ?? sup ?? nearestOf(glyphs, from)
}

/** The point of a set of boxes nearest a point. */
function nearestOf(boxes: readonly Box[], p: Pt): Pt {
  let best: Pt = p
  let d = Infinity
  for (const b of boxes) {
    const q = nearest(b, p)
    const dq = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (dq < d) {
      d = dq
      best = q
    }
  }
  return best
}

// ---------------------------------------------------------------------------------------------- where a graha is

/** A graha as placed: its anchor (the dot, or the capsule's middle), its lane radius, side and angular extent in e. */
interface Anchor {
  p: Dialled
  pt: Pt
  r: number
  lane: Lane
  /** Every lane the mark stands on (a capsule over the birth day may run along both of Budha's or Śukra's). */
  lanes: readonly Lane[]
  /** The e span the graha's mark covers (a dot: its e twice). */
  lo: number
  hi: number
  /** The side of the Sun's axis (+1 right, −1 left, 0 on it or across it over the day). */
  side: number
  /** Unit vector of travel along the track at the leading end, and the leading end's e. */
  lead: number
  trail: number
  sense: Sense
  /** The box the mark takes (dot or capsule). */
  box: Box
}

/**
 * A capsule piece's outline (IN-suryantara §9 delta 19): a stadium along the track, its round ends centred on the
 * range's ends with the capsule's half width as radius, so no end tick or orb mark has its shape.
 */
function capsuleOutline(g: DialGeom, r: number, lo: number, hi: number, half: number): Pt[] {
  const outer = arcRun(g, r + half, lo, hi - lo).pts
  const inner = arcRun(g, r - half, hi, lo - hi).pts
  // a half circle about the range's end at e, from the outer side round the end (`out`: +1 past hi, −1 before lo)
  const cap = (e: number, out: number): Pt[] => {
    const [x, y] = at(g, r, e)
    const ur: Pt = [(x - g.cx) / r, (y - g.cy) / r]
    // the unit tangent toward rising e
    const [x1, y1] = at(g, r, e + 1e-3)
    const tl = Math.hypot(x1 - x, y1 - y)
    const ut: Pt = [(out * (x1 - x)) / tl, (out * (y1 - y)) / tl]
    const pts: Pt[] = []
    for (let i = 1; i < CAP_STEPS; i++) {
      const f = (i / CAP_STEPS) * Math.PI
      const c = out > 0 ? Math.cos(f) : -Math.cos(f)
      pts.push([x + half * (c * ur[0] + Math.sin(f) * ut[0]), y + half * (c * ur[1] + Math.sin(f) * ut[1])])
    }
    return pts
  }
  return [...outer, ...cap(hi, 1), ...inner, ...cap(lo, -1)]
}

/**
 * A capsule piece as drawn (§9 delta 27): its lane's radius, its middle, whether it is short (a ring about its middle,
 * under CAP_MIN along the track) and its outline at a half width (`half`: the capsule's, or the hover ring's).
 */
function pieceForm(g: DialGeom, p: Dialled, pc: { lane: Lane; lo: number; hi: number }, half: number): { r: number; mid: Pt; ring: boolean; outline: Pt[] } {
  const r = trackR(g, p, pc.lane)
  const m = (pc.lo + pc.hi) / 2
  const ring = ((pc.hi - pc.lo) * Math.PI * r) / 180 < CAP_MIN
  return {
    r,
    mid: at(g, r, m),
    ring,
    outline: ring ? capsuleOutline(g, r, m, m, half) : capsuleOutline(g, r, pc.lo, pc.hi, half),
  }
}

/** A level stadium from a to b (its round ends' centres) at a half width: the legend's capsule swatch. */
function stadium(a: Pt, b: Pt, half: number): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i <= CAP_STEPS; i++) {
    const f = Math.PI / 2 + (i / CAP_STEPS) * Math.PI
    pts.push([a[0] + half * Math.cos(f), a[1] - half * Math.sin(f)])
  }
  for (let i = 0; i <= CAP_STEPS; i++) {
    const f = -Math.PI / 2 + (i / CAP_STEPS) * Math.PI
    pts.push([b[0] + half * Math.cos(f), b[1] - half * Math.sin(f)])
  }
  return pts
}

/** A legend swatch: the asta arc, the vakra arc, the birth day's capsule. */
type Swatch = 'asta' | 'vakra' | 'range' | 'stub'

function anchorOf(g: DialGeom, d: GrahaDraw): Anchor {
  if (d.at.kind === 'point') {
    const r = trackR(g, d.p, d.at.lane)
    const pt = at(g, r, d.at.e)
    const side = Math.abs(pt[0] - g.cx) < 0.5 ? 0 : Math.sign(pt[0] - g.cx)
    return {
      p: d.p,
      pt,
      r,
      lane: d.at.lane,
      lanes: [d.at.lane],
      lo: d.at.e,
      hi: d.at.e,
      side,
      lead: d.at.e,
      trail: d.at.e,
      sense: d.sense,
      box: {
        x0: pt[0] - DOT_R,
        y0: pt[1] - DOT_R,
        x1: pt[0] + DOT_R,
        y1: pt[1] + DOT_R,
      },
    }
  }
  // the day: the capsule piece of the day's end carries the label and the chevron
  const last = d.at.pieces[d.at.pieces.length - 1]!
  const r = trackR(g, d.p, last.lane)
  const mid = (last.lo + last.hi) / 2
  const pt = at(g, r, mid)
  // the drawn enclosure, as the capsule (IN-suryantara §9 delta 106): the label stands beside what is drawn
  const { lo, hi } = d.at.drawn
  const allEast = wrap180(lo) > 0 && wrap180(hi) > 0 && hi - lo < 180
  const allWest = wrap180(lo) < 0 && wrap180(hi) < 0 && hi - lo < 180
  const east = g.direction === 'anticlockwise' ? -1 : 1
  const side = allEast ? east : allWest ? -east : 0
  const lead = d.sense === 'east' ? last.hi : last.lo
  const trail = d.sense === 'east' ? last.lo : last.hi
  const box = boxOf(d.at.pieces.flatMap((pc) => pieceForm(g, d.p, pc, CAP_HALF).outline))
  return {
    p: d.p,
    pt,
    r,
    lane: last.lane,
    lanes: [...new Set(d.at.pieces.map((pc) => pc.lane))],
    lo,
    hi,
    side,
    lead,
    trail,
    sense: d.sense,
    box,
  }
}

// ---------------------------------------------------------------------------------------------- the chevron

interface Chevron {
  pts: Pt[]
  box: Box
}

/** A chevron on radius r with its tip at e, pointing the travel way. */
function chevronAt(g: DialGeom, r: number, eTip: number, sense: Sense): Chevron {
  const back = ((sense === 'east' ? -1 : 1) * ((CHEV_LEN / r) * 180)) / Math.PI
  const tip = at(g, r, eTip)
  const b0 = at(g, r + CHEV_HALF, eTip + back)
  const b1 = at(g, r - CHEV_HALF, eTip + back)
  const pts: Pt[] = [b0, tip, b1]
  return { pts, box: grow(polyOf(pts).bb, 0.75) }
}

/** The e reached a distance (px along the track) from e0 the travel way (sign +1) or against it (−1). */
const eAlong = (r: number, e0: number, px: number, sense: Sense, sign: number): number => e0 + (sign * (sense === 'east' ? 1 : -1) * ((px / r) * 180)) / Math.PI

/** Whether an e lies strictly between two others along the shorter run (all unwrapped near each other). */
const between = (x: number, a: number, b: number): boolean => {
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  for (const s of [-360, 0, 360]) if (x + s > lo && x + s < hi) return true
  return false
}

// ---------------------------------------------------------------------------------------------- the layout

/** Everything placed for one graha. */
interface Placed {
  unit: Unit
  cx: number
  cy: number
  box: Box
  chip: Box
  leader: Pt[] | null
  /** Placed on another graha's track: no place off them held (§9 delta 18's last tier). */
  onTrack: boolean
  /** Its leader runs along its own track: no place without that held (§9 delta 25). */
  alongOwn: boolean
  /** Within SUN_GAP of the ☉ glyph's gap: no place with it held (§9 delta 52). */
  nearSun: boolean
}

/** How many places a chevron may step past its first (ahead, behind, beside). */
const CHEV_PLACES = 3

/** A chevron as placed: its shape, and where it stands (ahead of the mark, behind it, or beside it). */
interface ChevPlace {
  c: Chevron
  at: 'ahead' | 'behind' | 'beside'
}

/**
 * The scene at rest for the data, the box and the fonts (`state` adds the hover ring): a pure function of its inputs, so
 * the grahas, which land together (§9 delta 72), are laid out once and a card mounted again stands as it stood. Where a
 * graha's label has no place, the layout is tried again with that graha's chevron at its next place; it fails closed
 * only when the chevron has none (§9 delta 7).
 */
export function layoutDial(inp: DialInput, box: { w: number; h: number }, measure: MeasureFn): Scene {
  const skip = new Map<Dialled, number>()
  for (;;) {
    try {
      return buildDial(inp, box, measure, skip)
    } catch (e) {
      if (!(e instanceof LabelPlacementError) || (skip.get(e.graha) ?? 0) >= CHEV_PLACES - 1) throw e
      skip.set(e.graha, (skip.get(e.graha) ?? 0) + 1)
    }
  }
}

/** The scene with each graha's chevron `skip` places past its first unblocked one. */
function buildDial(inp: DialInput, box: { w: number; h: number }, measure: MeasureFn, skip: ReadonlyMap<Dialled, number>): Scene {
  const g = dialGeom(box, inp.direction)
  const sb = new SceneBuilder(g.w, g.h, measure)
  sb.frame('sun', {
    kind: 'circle',
    f: { kind: 'sun', cx: g.cx, cy: g.cy, direction: g.direction, sun: 0 },
  })
  const ob: Obstacles = {
    boxes: [],
    strokes: [],
    along: [],
    tracks: [],
    hubR: (RADII.Mo - HUB_INSET) * g.k,
    labels: [],
  }
  const tag = (e: number): { frame: { name: string; v: number } } => ({
    frame: { name: 'sun', v: fv(e) },
  })

  // ------------------------------------------------------------------ the bezel: ticks every 10°, 30° ticks longer
  const bezel: Pt[][] = []
  const bezelV: { v: number }[][] = []
  for (let i = -17; i <= 18; i++) {
    const e = i * 10
    const r0 = (i % 3 === 0 ? RADII.tick30 : RADII.bezel0) * g.k
    const seg = [at(g, r0, e), at(g, RADII.bezel1 * g.k, e)]
    bezel.push(seg)
    bezelV.push([{ v: fv(e) }, { v: fv(e) }])
    ob.strokes.push(polyOf(seg))
  }
  sb.path('static', bezel, 'sy-bezel', {
    frame: { name: 'sun', path: bezelV },
  })
  sb.count('bezelTicks', bezel.length)
  // each numeral NUMERAL_GAP clear of the bezel's rim: its centre out by the box's own extent along the radius
  let rClear = 0
  for (let i = -5; i <= 6; i++) {
    const e = i * 30
    const text = inp.figs(i === 0 ? '0°' : i === 6 ? '180°' : `${i > 0 ? '+' : '−'}${Math.abs(e)}°`)
    const hw = measure(text, NUMERAL_PX, 400) / 2
    const hh = ((ASCENT + DESCENT) / 2) * NUMERAL_PX
    const th = (thetaOf(g, e) * Math.PI) / 180
    const d = RADII.bezel1 * g.k + NUMERAL_GAP + Math.abs(hw * Math.cos(th)) + Math.abs(hh * Math.sin(th))
    const [x, y] = at(g, d, e)
    const t = sb.text({
      id: `num-${e}`,
      x,
      y: y + ((ASCENT - DESCENT) / 2) * NUMERAL_PX,
      text,
      size: NUMERAL_PX,
      weight: 400,
      cls: 'sy-num',
      anchor: 'middle',
      data: { e },
    })
    ob.boxes.push({ box: t.box, owner: null })
    rClear = Math.max(rClear, d + Math.hypot(hw, hh))
  }

  // ------------------------------------------------------------------ captions in the corners
  const eastLeft = g.direction === 'anticlockwise'
  const capBoxes: { text: string; box: Box }[] = []
  // `x`: the text's start where it is set as part of a block (the legend), else flush to its corner's side
  const corner = (id: string, text: string, row: number, top: boolean, left: boolean, swatch: Swatch | null = null, xAt: number | null = null, title: string | null = null, lang: string | null = null): void => {
    const y = top ? 3 + ASCENT * CAPTION_PX + row * CAPTION_ROW : g.h - 3 - DESCENT * CAPTION_PX - row * CAPTION_ROW
    const sw = swatch ? SWATCH_GAP + (swatch === 'range' ? SWATCH_RANGE : SWATCH_LINE) : 0
    const tw = measure(text, CAPTION_PX, 400)
    const x = xAt ?? (left ? sw : g.w - tw)
    const t = sb.text({
      id,
      x,
      y,
      text,
      size: CAPTION_PX,
      weight: 400,
      cls: 'sy-cap-t',
      anchor: 'start',
      data: { cap: id },
      ...(title ? { title } : {}),
      ...(lang ? { lang } : {}),
    })
    ob.boxes.push({ box: t.box, owner: null })
    capBoxes.push({ text, box: { ...t.box, x0: t.box.x0 - sw } })
    if (swatch) {
      const sy = y - ((ASCENT - DESCENT) / 2) * CAPTION_PX
      const x1 = t.box.x0 - SWATCH_GAP
      if (swatch === 'range') {
        // the short piece's hollow ring, then a capsule along a level track: round ends of the capsule's half width (§9 delta 45)
        const rx = x1 - SWATCH_RANGE + CAP_HALF
        const ring = Array.from({ length: 4 * CAP_STEPS + 1 }, (_, i): Pt => [rx + CAP_HALF * Math.cos((i * Math.PI) / (2 * CAP_STEPS)), sy + CAP_HALF * Math.sin((i * Math.PI) / (2 * CAP_STEPS))])
        sb.circle('dynamic', rx, sy, CAP_HALF, 'sy-cap sy-cap-ring', {
          stroked: true,
        })
        ob.strokes.push(polyOf(ring, HALF.cap))
        const pts = [...stadium([x1 - SWATCH_CAP + CAP_HALF, sy], [x1 - CAP_HALF, sy], CAP_HALF)]
        sb.path('dynamic', [pts], 'sy-cap', { closed: true })
        ob.strokes.push(polyOf([...pts, pts[0]!], HALF.cap))
      } else {
        // a stub's key: the asta arc's width in the stub's dots (§9 delta 62)
        const x0 = x1 - SWATCH_LINE
        sb.line('dynamic', [x0, sy], [x1, sy], { asta: 'sy-asta', vakra: 'sy-vak', stub: 'sy-asta sy-stub' }[swatch])
        ob.strokes.push(
          polyOf(
            [
              [x0, sy],
              [x1, sy],
            ],
            swatch === 'vakra' ? HALF.vakra : HALF.asta,
          ),
        )
      }
    }
  }
  corner('cap-east', inp.captions.east, 0, true, eastLeft)
  corner('cap-west', inp.captions.west, 0, true, !eastLeft)
  corner('cap-frame', inp.captions.frame, 0, false, true)
  corner('cap-mode', inp.captions.mode, 1, false, true)
  // the zone above the mode line: at B = 600 that row holds 143 px clear of the numerals; the mode line's row (169 px)
  // would not hold the mode line and the zone together (§9 delta 41)
  corner('cap-zone', inp.captions.zone, 2, false, true, null, null, inp.captions.zoneTitle)
  // rows are set from the bottom: the stubs' key, the one row that comes only with a landing, is the top row, so its
  // arrival lifts no other (§9 delta 68)
  // the asta and vakra keys carry their term's `lang` in the label mode (§9 delta 74)
  const legend: [Swatch | null, string, string?, string?][] = []
  if (inp.captions.legend) {
    if (inp.captions.stub) legend.push(['stub', inp.captions.stub.text, inp.captions.stub.title])
    if (!inp.kalamsha) legend.push(['asta', inp.captions.asta, undefined, inp.captions.termLang ?? undefined])
    legend.push(['vakra', inp.captions.vakra, undefined, inp.captions.termLang ?? undefined])
    if (inp.captions.range) legend.push(['range', inp.captions.range])
    legend.push([null, inp.captions.lanes])
    // under kālāṃśa the bottom row, the corner's widest room clear of the numerals
    if (inp.kalamsha) legend.push([null, inp.captions.kalamsha])
  }
  // the keys (the rows with a swatch) are one block, flush right (§9 delta 21): their texts left-aligned at the widest
  // key's start, their swatches in one column before them; a row without a swatch (a note) stands flush right
  const keys = legend.filter(([sw]) => sw !== null).map(([, text]) => measure(text, CAPTION_PX, 400))
  const keyX = keys.length ? g.w - Math.max(...keys) : null
  legend.forEach(([sw, text, title, lang], i) => corner(`cap-leg-${i}`, text, legend.length - 1 - i, false, false, sw, sw ? keyX : null, title ?? null, lang ?? null))
  // the corners stay clear of the numerals' ring
  for (const c of capBoxes) {
    const n = nearest(c.box, [g.cx, g.cy])
    if (Math.hypot(n[0] - g.cx, n[1] - g.cy) < rClear) throw new CaptionError(c.text)
  }

  // ------------------------------------------------------------------ the Sun at the top
  const sun = at(g, RADII.Su * g.k, 0)
  sb.circle('static', sun[0], sun[1], SUN_R, 'sy-sun', {
    stroked: true,
    title: 'Sūrya, at the top: every graha is drawn at its elongation from it',
    ...tag(0),
  })
  sb.circle('static', sun[0], sun[1], 1.5, 'sy-sun-c', tag(0))
  ob.boxes.push({
    box: {
      x0: sun[0] - SUN_R - 1,
      y0: sun[1] - SUN_R - 1,
      x1: sun[0] + SUN_R + 1,
      y1: sun[1] + SUN_R + 1,
    },
    owner: null,
    kind: 'sun',
  })

  // ------------------------------------------------------------------ tracks (with the chart) and lanes (with SU1)
  for (const p of ['Sa', 'Ju', 'Ma', 'Mo'] as const) {
    const r = trackR(g, p, null)
    sb.circle('static', g.cx, g.cy, r, inp.focus === p ? 'sy-trk sy-focus-trk' : 'sy-trk', { stroked: true, beneathChips: true, data: { track: p } })
    ob.tracks.push({ r, p, lane: null, span: null, poly: null })
  }
  // each graha's lane connectors are a path of their own, so one landing never redraws another's (§9 delta 68)
  const connectors: ['Ve' | 'Me', Pt[][]][] = []
  for (const p of ['Ve', 'Me'] as const) {
    const d = inp.grahas[p]
    const ends = laneSpan(d, p)
    if (!ends) continue
    const { east, west } = ends
    for (const lane of ['far', 'near'] as const) {
      const r = trackR(g, p, lane)
      const run = arcRun(g, r, west, east - west)
      sb.path('dynamic', [run.pts], inp.focus === p ? 'sy-trk sy-focus-trk' : 'sy-trk', {
        beneathChips: true,
        data: { track: p, lane },
        frame: { name: 'sun', path: [run.es.map((e) => ({ v: fv(e) }))] },
      })
      ob.tracks.push({
        r,
        p,
        lane,
        span: { west, east },
        poly: polyOf(run.pts),
      })
      // the lane's ends, where it meets its connector: no chip covers them, its own included (§9 delta 24)
      const end = ((LANE_END / r) * 180) / Math.PI
      ob.along.push(polyOf(arcRun(g, r, west, end).pts), polyOf(arcRun(g, r, east, -end).pts))
    }
    // a refused graha's lanes' ends are open: where it changes lane is not known (§9 delta 58)
    if (d?.refused) continue
    const segs = [west, east].map((e) => [at(g, trackR(g, p, 'near'), e), at(g, trackR(g, p, 'far'), e)])
    for (const seg of segs) ob.strokes.push(polyOf(seg))
    connectors.push([p, segs])
  }
  // a connector takes its lanes' stroke: the accent under the focus (§9 delta 77)
  for (const [p, segs] of connectors) sb.path('dynamic', segs, inp.focus === p ? 'sy-conn sy-focus-conn' : 'sy-conn', { data: { graha: p } })

  // ------------------------------------------------------------------ orb marks (SU3, with the chart; longitude only)
  if (!inp.kalamsha)
    for (const p of DIALLED) {
      const o = inp.orbs[p]
      if (!o) continue
      const marks: [number, Lane][] = []
      const lanes: Lane[] = isInner(p) ? ['far', 'near'] : [null]
      for (const lane of lanes) {
        const orbs = isInner(p) ? [lane === 'far' ? o.direct : o.retrograde] : [...new Set([o.direct, o.retrograde])]
        for (const v of orbs) marks.push([v, lane], [-v, lane])
      }
      const pieces: Pt[][] = []
      const vals: { v: number }[][] = []
      for (const [e, lane] of marks) {
        const r = trackR(g, p, lane)
        const outward = !isInner(p) || lane === 'far'
        const seg = outward ? [at(g, r + ORB_IN * g.k, e), at(g, r + ORB_OUT * g.k, e)] : [at(g, r - ORB_IN * g.k, e), at(g, r - ORB_OUT * g.k, e)]
        pieces.push(seg)
        vals.push([{ v: fv(e) }, { v: fv(e) }])
        ob.strokes.push(polyOf(seg, HALF.hair, p))
      }
      sb.path('static', pieces, 'sy-orb', {
        frame: { name: 'sun', path: vals },
        data: { orb: p },
      })
      sb.count('orbMarks', pieces.length)
    }

  // ------------------------------------------------------------------ each landed graha: arcs, end ticks, its mark
  const anchors: Anchor[] = []
  const ownTicks = new Map<Dialled, OwnTick[]>()
  for (const p of DIALLED) {
    const d = inp.grahas[p]
    if (!d) continue
    const ticks: OwnTick[] = []
    let drawn = 0
    const tick = (r: number, e: number, cls: string, title: string | null): void => {
      drawn++
      const seg = [at(g, r - END_HALF * g.k, e), at(g, r + END_HALF * g.k, e)]
      // one mark a tick, keyed for T-ANG: its e is the engine's event e (an asta, udaya or station)
      sb.path('dynamic', [seg], cls, {
        frame: { name: 'sun', path: [[{ v: fv(e) }, { v: fv(e) }]] },
        data: { graha: p, e, id: `end-${p}-${drawn}` },
        ...(title ? { title } : {}),
      })
      ob.strokes.push(polyOf(seg, HALF.hair, p))
    }
    const sameE = (x: number, y: number): boolean => Math.abs(wrap180(x - y)) < 1e-6
    const drawArcs = (kind: DialArc['kind']): void => {
      for (const a of d.arcs) {
        if (a.kind !== kind || (kind === 'asta' && inp.kalamsha)) continue
        const r = trackR(g, p, isInner(p) ? a.lane : null)
        const run = arcRun(g, r, a.e0, a.sweep)
        const cls = `${kind === 'asta' ? 'sy-asta' : 'sy-vak'}${a.stub ? ' sy-stub' : ''}`
        sb.path('dynamic', [run.pts], cls, {
          frame: { name: 'sun', path: [run.es.map((e) => ({ v: fv(e) }))] },
          data: { graha: p, arc: kind, e0: a.e0, e1: a.e0 + a.sweep },
        })
        sb.count(a.stub ? 'stubs' : kind === 'asta' ? 'astaArcs' : 'vakraArcs')
        ob.along.push(polyOf(run.pts, kind === 'asta' ? HALF.asta : HALF.vakra))
        const ends = [
          [a.e0, a.end0],
          [a.e0 + a.sweep, a.end1],
        ] as const
        const fresh = ends.filter(([e, end]) => end && !ticks.some((t) => t.r === r && sameE(t.e, e))).map(([e]) => e)
        for (const e of fresh) ticks.push({ r, e })
        if (a.stub && fresh.length === 2 && (Math.abs(a.sweep) * Math.PI * r) / 180 < STUB_MIN) {
          // two ticks this close read as one thick one (§9 delta 52): one, at the outer end (the end no plain arc of the
          // kind and lane shares; else the one farther from the Sun), in the stub's caution colour
          const shared = (e: number): boolean => d.arcs.some((o) => !o.stub && o.kind === a.kind && o.lane === a.lane && (sameE(o.e0, e) || sameE(o.e0 + o.sweep, e)))
          const [e0, e1] = fresh as [number, number]
          const outer = shared(e0) !== shared(e1) ? (shared(e0) ? e1 : e0) : Math.abs(wrap180(e1)) > Math.abs(wrap180(e0)) ? e1 : e0
          const inner = outer === e0 ? e1 : e0
          tick(r, outer, 'sy-end sy-stub', `The cycles at the birth day’s start and end differ here: one ends ${inp.eWords(outer)}, the other ${inp.eWords(inner)}`)
          sb.count('stubTicks')
        } else for (const e of fresh) tick(r, e, 'sy-end', null)
      }
    }
    drawArcs('asta')
    drawArcs('vakra')
    sb.count('endTicks', drawn)
    ownTicks.set(p, ticks)
    const a = anchorOf(g, d)
    anchors.push(a)
    const focus = inp.focus === p ? ' sy-focus' : ''
    if (d.at.kind === 'point') {
      sb.circle('dynamic', a.pt[0], a.pt[1], DOT_R, `sy-dot${focus}`, {
        ...tag(d.at.e),
        data: { graha: p, e: d.at.e, id: `dot-${p}` },
        ...(inp.spoken[p] ? { title: inp.spoken[p] } : {}),
      })
      sb.count('dots')
    } else {
      for (const pc of d.at.pieces) {
        const f = pieceForm(g, p, pc, CAP_HALF)
        ob.along.push(polyOf([...f.outline, f.outline[0]!], HALF.cap))
        if (f.ring) {
          // shorter than CAP_MIN: the capsule with no length, a hollow ring about the piece's middle (§9 deltas 27, 45)
          sb.circle('dynamic', f.mid[0], f.mid[1], CAP_HALF, `sy-cap sy-cap-ring${focus}`, {
            stroked: true,
            ...tag((pc.lo + pc.hi) / 2),
            data: { graha: p, lo: pc.lo, hi: pc.hi },
          })
          sb.count('capsuleRings')
          continue
        }
        sb.path('dynamic', [f.outline], `sy-cap${focus}`, {
          closed: true,
          data: { graha: p, lo: pc.lo, hi: pc.hi },
        })
        // the exact ends: a radial hairline inside the capsule at each (its round ends are centred on them)
        const edges = [pc.lo, pc.hi].map((e) => [at(g, f.r - CAP_HALF, e), at(g, f.r + CAP_HALF, e)])
        sb.path('dynamic', edges, 'sy-cap-edge', {
          frame: {
            name: 'sun',
            path: [pc.lo, pc.hi].map((e) => [{ v: fv(e) }, { v: fv(e) }]),
          },
          data: { graha: p },
        })
        for (const s of edges) ob.strokes.push(polyOf(s))
      }
      sb.count('capsules', d.at.pieces.length)
    }
    ob.boxes.push({ box: grow(a.box, 1), owner: p })
  }

  // ------------------------------------------------------------------ chevrons, then labels
  const units = new Map<Dialled, Unit>()
  for (const a of anchors) units.set(a.p, labelUnit(inp, inp.grahas[a.p]!, measure))
  const chevrons = new Map<Dialled, ChevPlace>()
  // a graha's chevron places, ahead, behind and beside, each with whether it is blocked by what stands now
  const chevPlaces = (a: Anchor): { at: ChevPlace['at']; c: Chevron; blocked: boolean }[] => {
    const ticks = ownTicks.get(a.p) ?? []
    // on Budha's and Śukra's lane a chevron ahead or behind ends within [−GE, +GE], where the lane is drawn (§9 delta 38)
    const ends = a.p === 'Me' || a.p === 'Ve' ? laneSpan(inp.grahas[a.p], a.p) : null
    const offLane = (e: number): boolean => ends !== null && (wrap180(e) < ends.west - 1e-9 || wrap180(e) > ends.east + 1e-9)
    const blocked = (c: Chevron, from: number, to: number): boolean =>
      offLane(to) ||
      ob.boxes.some((b) => b.owner !== a.p && overlaps(b.box, c.box, 1)) ||
      [...chevrons.values()].some((o) => overlaps(o.c.box, c.box, 1)) ||
      ticks.some((t) => Math.abs(t.r - a.r) < 0.5 && between(t.e, from, to)) ||
      c.box.x0 < 0 ||
      c.box.y0 < 0 ||
      c.box.x1 > g.w ||
      c.box.y1 > g.h
    // a dot's half width along the track, or a capsule's round end
    const markHalf = a.lo === a.hi ? DOT_R : CAP_HALF
    const tipAhead = eAlong(a.r, a.lead, markHalf + CHEV_GAP + CHEV_LEN, a.sense, 1)
    const ahead = chevronAt(g, a.r, tipAhead, a.sense)
    const tipBehind = eAlong(a.r, a.trail, markHalf + CHEV_GAP, a.sense, -1)
    const behind = chevronAt(g, a.r, tipBehind, a.sense)
    // beside, off the track: outward, but the far lane stands 16·k outward of the near lane, where an outward chevron
    // stood on the graha's own far lane, so the near lane's goes inward (§9 delta 38)
    const off = DOT_R + CHEV_GAP + CHEV_HALF + 2
    const beside = chevronAt(g, a.r + (a.lane === 'near' ? -off : off), a.lead, a.sense)
    return [
      { at: 'ahead', c: ahead, blocked: blocked(ahead, a.lead, tipAhead) },
      { at: 'behind', c: behind, blocked: blocked(behind, a.trail, eAlong(a.r, a.trail, markHalf + CHEV_GAP + CHEV_LEN, a.sense, -1)) },
      { at: 'beside', c: beside, blocked: false },
    ]
  }
  const drawChev = (a: Anchor, pick: ChevPlace): void => {
    chevrons.set(a.p, pick)
    sb.path('dynamic', [pick.c.pts], `sy-chev${inp.focus === a.p ? ' sy-focus' : ''}`, { data: { graha: a.p, sense: a.sense } })
    sb.count('chevrons')
    ob.boxes.push({ box: pick.c.box, owner: a.p, kind: 'chev' })
    ob.strokes.push(polyOf(pick.c.pts, HALF.chev))
  }
  // ahead, else behind, where each is clear; beside last (a graha whose label had no place takes its next one)
  for (const a of anchors) {
    const places = chevPlaces(a).filter((x) => !x.blocked)
    const n = skip.get(a.p) ?? 0
    if (n >= places.length) throw new LabelPlacementError(a.p)
    drawChev(a, { at: places[n]!.at, c: places[n]!.c })
  }

  const inHub = (b: Box): boolean => Math.hypot(Math.max(Math.abs(b.x0 - g.cx), Math.abs(b.x1 - g.cx)), Math.max(Math.abs(b.y0 - g.cy), Math.abs(b.y1 - g.cy))) <= ob.hubR + 1e-6
  // the hub readout, inside the keep-out: the value on one line where every line's box fits it, else on two (§9 delta 26)
  if (inp.readout) {
    const ro = inp.readout
    type Line = {
      text: string
      size: number
      weight: 400 | 500 | 600
      name: boolean
    }
    const stack = (value: readonly string[]): Line[] => [
      { text: ro.name, size: LABEL_PX, weight: 600, name: true },
      ...value.map((text): Line => ({
        text,
        size: LABEL_PX,
        weight: 500,
        name: false,
      })),
      ...[ro.state, ro.note].filter((text) => text !== null).map((text): Line => ({ text, size: CAPTION_PX, weight: 400, name: false })),
    ]
    const place = (lines: Line[]): { line: Line; y: number; box: Box }[] => {
      const lineH = lines.map((l) => l.size * (ASCENT + DESCENT) + 1)
      let y = g.cy - lineH.reduce((s, x) => s + x, 0) / 2
      return lines.map((line, i) => {
        const base = y + ASCENT * line.size
        y += lineH[i]!
        return {
          line,
          y: base,
          box: sb.textBoxAt(line.text, line.size, line.weight, g.cx, base, 'middle'),
        }
      })
    }
    const one = place(stack([ro.value]))
    const lines = one.every((l) => inHub(l.box)) ? one : place(stack(ro.split))
    lines.forEach(({ line, y }, i) => {
      const t = sb.text({
        id: `hub-${i}`,
        x: g.cx,
        y,
        text: line.text,
        size: line.size,
        weight: line.weight,
        cls: line.name ? 'sy-hub sy-hub-name' : 'sy-hub',
        anchor: 'middle',
        ...(line.name && inp.lang ? { lang: inp.lang } : {}),
      })
      if (!inHub(t.box)) sb.count('readoutOutside')
    })
  }
  // with no graha focused, the pending series in the hub (§9 delta 44), else the grahas whose series will not land (delta
  // 83), else the refused grahas (delta 63): their names in 10 px lines broken to fit the keep-out, then the word
  // `computing`, `could not be computed` or `beyond ephemeris` on one line, or broken at its last space where one line
  // will not hold inside the keep-out
  // a pending list's names each carry their series' name (§9 delta 68); a failed or refused list's are drawing
  const list = inp.pending?.length
    ? { names: inp.pending.map((x) => x.name), series: inp.pending.map((x) => x.series), word: PENDING_WORD, key: 'pending', id: 'hub-pend' }
    : inp.failed?.length
      ? { names: inp.failed, series: null, word: FAILED_WORD, key: 'failed', id: 'hub-fail' }
      : inp.refused?.length
        ? { names: inp.refused, series: null, word: BEYOND, key: 'refused', id: 'hub-ref' }
        : null
  if (list) {
    const names = list.names.map((x, i) => (i < list.names.length - 1 ? `${x},` : x))
    const pitch = CAPTION_PX * (ASCENT + DESCENT) + 1
    const cut = list.word.lastIndexOf(' ')
    const wordings = cut < 0 ? [[list.word]] : [[list.word], [list.word.slice(0, cut), list.word.slice(cut + 1)]]
    // each line's text and the index of the last name on it (a word line: the list's last), and the number of name lines
    const set = (maxW: number, word: readonly string[]): { lines: string[]; lastOf: number[]; named: number; boxes: Box[] } => {
      const lines: string[] = []
      const lastOf: number[] = []
      names.forEach((n, i) => {
        const last = lines[lines.length - 1]
        if (last !== undefined && measure(`${last} ${n}`, CAPTION_PX, 400) <= maxW) {
          lines[lines.length - 1] = `${last} ${n}`
          lastOf[lastOf.length - 1] = i
        } else {
          lines.push(n)
          lastOf.push(i)
        }
      })
      const named = lines.length
      for (const w of word) {
        lines.push(w)
        lastOf.push(names.length - 1)
      }
      const y0 = g.cy - (lines.length * pitch) / 2
      return {
        lines,
        lastOf,
        named,
        boxes: lines.map((text, i) => sb.textBoxAt(text, CAPTION_PX, 400, g.cx, y0 + i * pitch + ASCENT * CAPTION_PX, 'middle')),
      }
    }
    // the widest lines that hold inside the keep-out, narrowed a pixel at a time, the word whole where it can be
    const fitted = (word: readonly string[]): ReturnType<typeof set> => {
      let fit = set(2 * ob.hubR, word)
      for (let w = 2 * ob.hubR - 1; w > 0 && !fit.boxes.every(inHub); w--) fit = set(w, word)
      return fit
    }
    let fit = fitted(wordings[0]!)
    if (!fit.boxes.every(inHub) && wordings[1]) fit = fitted(wordings[1])
    fit.lines.forEach((text, i) => {
      const b = fit.boxes[i]!
      const word = i >= fit.named
      const t = sb.text({
        id: `${list.id}-${i}`,
        x: g.cx,
        y: b.y0 + ASCENT * CAPTION_PX,
        text,
        size: CAPTION_PX,
        weight: 400,
        cls: 'sy-hub',
        anchor: 'middle',
        // a pending list's line is a held area of the series last named on it (`data-pending`, its series' name: the
        // kit's page checks read it as that series, §9 delta 68); `data-list` and `data-line` name the list and the line
        data: { list: list.key, line: word ? 'word' : 'names', ...(list.series ? { pending: list.series[fit.lastOf[i]!]! } : {}) },
        ...(!word && inp.lang ? { lang: inp.lang } : {}),
      })
      if (!inHub(t.box)) sb.count('readoutOutside')
    })
  }

  const placed = placeLabels(g, anchors, ob, ownTicks, units)
  for (const a of anchors) {
    sb.hitOutlined(a.p, a.box, focusRing(g, inp.grahas[a.p]!, a), inp.spoken[a.p] ?? a.p, { graha: a.p })
    const pl = placed.get(a.p)!
    sb.rect('dynamic', pl.chip.x0, pl.chip.y0, pl.chip.x1 - pl.chip.x0, pl.chip.y1 - pl.chip.y0, 'sy-ko')
    if (pl.leader) {
      sb.leader('dynamic', pl.leader)
      sb.count('leaders')
    }
    pl.unit.parts.forEach((t, i) =>
      sb.text({
        id: `lbl-${a.p}-${i}`,
        x: pl.box.x0 + t.dx,
        y: pl.box.y0 + t.base,
        text: t.text,
        size: t.size,
        weight: t.weight,
        cls: `${t.cls}${inp.focus === a.p && i === 0 ? ' sy-focus-lbl' : ''}`,
        anchor: 'start',
        chip: pl.chip,
        data: { graha: a.p, part: t.sup ? 'sup' : i === 0 ? 'abbr' : 'words' },
        ...((i === 0 || t.sup) && inp.lang ? { lang: inp.lang } : {}),
        ...(i === 0 && inp.spoken[a.p] ? { title: inp.spoken[a.p] } : {}),
      }),
    )
    sb.count('labels')
    if (pl.onTrack) sb.count('labelsOnTracks')
    if (pl.nearSun) sb.count('labelsNearSun')
    if (pl.alongOwn) sb.count('leadersAlongOwn')
  }
  return sb.build()
}

/**
 * A graha's focus ring (§9 delta 55): on its mark, not the edge of its 24 px hit box, which ran through a label beside
 * the dot. A circle about the dot, or each capsule piece's outline, FOCUS_OUT wider each way.
 */
function focusRing(g: DialGeom, d: GrahaDraw, a: Anchor): string {
  if (d.at.kind === 'point') return piecesD([capsuleOutline(g, a.r, a.lo, a.lo, DOT_R + FOCUS_OUT)], true)
  return piecesD(d.at.pieces.map((pc) => pieceForm(g, d.p, pc, CAP_HALF + FOCUS_OUT).outline), true)
}

/** A caption that cannot stand in its corner clear of the numerals (the card is too small for the dial). */
export class CaptionError extends Error {
  constructor(readonly caption: string) {
    super(`caption “${caption}” does not fit in its corner clear of the numerals`)
    this.name = 'CaptionError'
  }
}

// ---------------------------------------------------------------------------------------------- label placement

interface Candidate {
  cx: number
  cy: number
  box: Box
  chip: Box
  leader: Pt[] | null
  cost: number
  reach: number
}

/** The nearest point of a box to a point. */
const nearest = (b: Box, p: Pt): Pt => [Math.max(b.x0, Math.min(p[0], b.x1)), Math.max(b.y0, Math.min(p[1], b.y1))]

/** Rule 1: the chip on the dot's side of the Sun's axis (the vertical through the centre). */
const sideOk = (g: DialGeom, a: Anchor, chip: Box): boolean => (a.side > 0 ? chip.x0 >= g.cx : a.side < 0 ? chip.x1 <= g.cx : true)

/** Rule 2: the chip on one of the graha's own drawn lanes at an angle past one of its own end ticks from its mark. */
function pastOwnTick(g: DialGeom, a: Anchor, chip: Box, tracks: readonly Track[], ticks: readonly OwnTick[]): boolean {
  const corners: Pt[] = [
    [chip.x0, chip.y0],
    [chip.x1, chip.y0],
    [chip.x0, chip.y1],
    [chip.x1, chip.y1],
  ]
  const n = nearest(chip, [g.cx, g.cy])
  const rMin = Math.hypot(n[0] - g.cx, n[1] - g.cy)
  const rMax = Math.max(...corners.map(([x, y]) => Math.hypot(x - g.cx, y - g.cy)))
  // the chip's e span, relative to the mark's middle
  const eMid = (a.lo + a.hi) / 2
  const eOf = ([x, y]: Pt): number => {
    const th = (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI
    const e = g.direction === 'anticlockwise' ? -90 - th : th + 90
    return eMid + wrap180(e - eMid)
  }
  const es = corners.map(eOf)
  // a chip over the centre's vertical gets the run through its middle too
  const lo = Math.min(...es)
  const hi = Math.max(...es)
  for (const t of tracks) {
    if (t.p !== a.p || t.r < rMin || t.r > rMax) continue
    // the lane as drawn at that angle (Budha's and Śukra's span only [west, east])
    if (t.span) {
      const inLane = (e: number): boolean => wrap180(e) >= t.span!.west && wrap180(e) <= t.span!.east
      if (!inLane(lo) && !inLane(hi) && !inLane((lo + hi) / 2)) continue
    }
    for (const tk of ticks) {
      if (Math.abs(tk.r - t.r) > 0.5) continue
      const te = eMid + wrap180(tk.e - eMid)
      // between the mark and the chip's far side (the mark's own span excluded)
      if (hi < a.lo) {
        if (te >= lo - 1e-9 && te < a.lo) return true
      } else if (lo > a.hi) {
        if (te > a.hi && te <= hi + 1e-9) return true
      } else if (te >= lo && te <= hi) return true
    }
  }
  return false
}

/**
 * Rule 2's other half (§9 delta 73): whether a chip of Budha or Śukra meets one of its own lanes that its mark does not
 * stand on, as drawn (within its span), its 1 px stroke included: the name there reads as the graha on that side.
 */
function onOwnOtherLane(a: Anchor, chip: Box, tracks: readonly Track[]): boolean {
  const b = grow(chip, HALF.hair)
  return tracks.some((t) => t.p === a.p && t.poly !== null && !a.lanes.includes(t.lane) && polyHits(t.poly, b))
}

/** The other grahas' tracks a leader crosses (its own lanes aside; Budha's or Śukra's two lanes are one track, T1-10's ring table). */
function tracksCrossed(g: DialGeom, a: Anchor, p0: Pt, p1: Pt, tracks: readonly Track[]): number {
  const r0 = Math.hypot(p0[0] - g.cx, p0[1] - g.cy)
  const r1 = Math.hypot(p1[0] - g.cx, p1[1] - g.cy)
  // the least radius along the segment
  const dx = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  const t = Math.max(0, Math.min(1, ((g.cx - p0[0]) * dx + (g.cy - p0[1]) * dy) / (dx * dx + dy * dy || 1)))
  const rm = Math.hypot(p0[0] + t * dx - g.cx, p0[1] + t * dy - g.cy)
  const lo = Math.min(r0, r1, rm)
  const hi = Math.max(r0, r1)
  const crossed = new Set<Dialled>()
  for (const tr of tracks) if (tr.p !== a.p && tr.r > lo && tr.r < hi) crossed.add(tr.p)
  return crossed.size
}

/**
 * Rule 3's rings (IN-suryantara §9 delta 18): whether a chip stands on another dialled graha's drawn track (a whole
 * circle, at any angle) or lane (Budha's and Śukra's, as drawn within [−GE, +GE]), its 1 px stroke included.
 */
function onOtherTrack(g: DialGeom, a: Anchor, chip: Box, tracks: readonly Track[]): boolean {
  const b = grow(chip, 0.5)
  const n = nearest(b, [g.cx, g.cy])
  const rMin = Math.hypot(n[0] - g.cx, n[1] - g.cy)
  const rMax = Math.max(...[b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - g.cx, y - g.cy))))
  for (const t of tracks) {
    if (t.p === a.p || t.r < rMin || t.r > rMax) continue
    // a box that does not hold the centre meets the circle of every radius between its nearest and farthest points
    if (!t.poly || polyHits(t.poly, b)) return true
  }
  return false
}

/**
 * Whether a chip is clear of every obstacle (rule 3, the audits; with `offTracks`, of the other grahas' tracks; with
 * `sunGap`, SUN_GAP further from the ☉) and inside the scene.
 */
function chipClear(g: DialGeom, a: Anchor, chip: Box, ob: Obstacles, offTracks: boolean, sunGap: boolean): boolean {
  if (chip.x0 < 0 || chip.y0 < 0 || chip.x1 > g.w || chip.y1 > g.h) return false
  const n = nearest(chip, [g.cx, g.cy])
  if (Math.hypot(n[0] - g.cx, n[1] - g.cy) < ob.hubR) return false
  if (offTracks && onOtherTrack(g, a, chip, ob.tracks)) return false
  for (const b of ob.boxes) if (overlaps(b.box, chip, b.kind === 'sun' && sunGap ? 1 + SUN_GAP : b.owner === a.p ? 0.5 : 1)) return false
  if (chipMeets(chip, ob.labels, ob.strokes)) return false
  for (const s of ob.along) if (polyHits(s, grow(chip, s.half))) return false
  return true
}

/** Whether a chip meets a label or a stroke: the chip as painted against each stroke as painted, its centreline grown by its half width (§9 delta 24). */
function chipMeets(chip: Box, labels: readonly Box[], strokes: readonly Poly[]): boolean {
  for (const l of labels) if (overlaps(l, chip, 1)) return true
  for (const s of strokes) if (polyHits(s, grow(chip, s.half))) return true
  return false
}

/**
 * Whether a leader is clear: it meets no box but its own label's and its own mark's, no label, no stroke but the arcs
 * and capsules along the tracks it crosses (and, with `crossOwn`, its own graha's end ticks and orb marks: §9 delta 6),
 * and at most one other graha's track; unless `alongOk`, it does not run along its own track (§9 delta 25). It ends
 * inside its own chip, 1 px clear of the nearest glyph box, so it crosses none of the label's lines (`nearestOf`).
 */
function leaderClear(g: DialGeom, a: Anchor, p0: Pt, p1: Pt, ob: Obstacles, crossOwn: boolean, alongOk: boolean): boolean {
  for (const b of ob.boxes) if (b.owner !== a.p && segHitsBox(p0, p1, b.kind === 'chev' ? grow(b.box, CHEV_CLEAR) : b.box)) return false
  if (leaderMeets(a, p0, p1, ob.labels, ob.strokes, crossOwn)) return false
  // never through the hub keep-out
  const dx = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  const t = Math.max(0, Math.min(1, ((g.cx - p0[0]) * dx + (g.cy - p0[1]) * dy) / (dx * dx + dy * dy || 1)))
  if (Math.hypot(p0[0] + t * dx - g.cx, p0[1] + t * dy - g.cy) < ob.hubR) return false
  if (!alongOk && alongOwn(g, a, p0, p1, ob.tracks)) return false
  return tracksCrossed(g, a, p0, p1, ob.tracks) <= 1
}

/** Whether a leader meets a label or a stroke (with `crossOwn`, its own graha's end ticks and orb marks aside: §9 delta 6). */
function leaderMeets(a: Anchor, p0: Pt, p1: Pt, labels: readonly Box[], strokes: readonly Poly[], crossOwn: boolean): boolean {
  for (const l of labels) if (segHitsBox(p0, p1, grow(l, 0.5))) return true
  for (const s of strokes) if (!(crossOwn && s.mark === a.p) && segHitsPoly(p0, p1, s)) return true
  return false
}

/**
 * Whether a leader runs along one of its own graha's tracks or lanes (as drawn): within ALONG_NEAR px of it for more
 * than ALONG_MAX px, where the two lines would read as one frayed wedge (§9 delta 25), or, from a dot, leaving it less
 * than ALONG_ANGLE off its track's tangent, where they would leave it as a fork (§9 delta 102).
 */
function alongOwn(g: DialGeom, a: Anchor, p0: Pt, p1: Pt, tracks: readonly Track[]): boolean {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
  if (a.lo === a.hi && len > 0) {
    // the sine of the leader's angle off the tangent at the dot: its share along the dot's radius
    const r = Math.hypot(a.pt[0] - g.cx, a.pt[1] - g.cy)
    const off = Math.abs(((p1[0] - p0[0]) * (a.pt[0] - g.cx) + (p1[1] - p0[1]) * (a.pt[1] - g.cy)) / (len * r))
    if (off < Math.sin((ALONG_ANGLE * Math.PI) / 180)) return true
  }
  const n = Math.max(1, Math.ceil(len / ALONG_STEP))
  for (const t of tracks) {
    if (t.p !== a.p) continue
    let run = -1
    for (let i = 0; i <= n; i++) {
      const x = p0[0] + ((p1[0] - p0[0]) * i) / n
      const y = p0[1] + ((p1[1] - p0[1]) * i) / n
      const near = Math.abs(Math.hypot(x - g.cx, y - g.cy) - t.r) < ALONG_NEAR && (!t.span || inSpan(g, t.span, [x, y]))
      // the length of the run of near samples so far
      run = near ? run + 1 : -1
      if (run > 0 && (run * len) / n > ALONG_MAX) return true
    }
  }
  return false
}

/** The e a point on the dial stands at (the inverse of `at`). */
function eOf(g: DialGeom, [x, y]: Pt): number {
  const th = (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI
  return wrap180(g.direction === 'anticlockwise' ? -90 - th : th + 90)
}

/** Whether a point's angle lies within a lane's span of e (Budha's and Śukra's lanes are drawn within [west, east]). */
function inSpan(g: DialGeom, span: { west: number; east: number }, p: Pt): boolean {
  const e = eOf(g, p)
  return e >= span.west && e <= span.east
}

/** The candidate places of a graha's label, best first within each reach (rule 4's tiers: ≤ RING_MAX, then longer). */
function candidates(g: DialGeom, a: Anchor, u: Unit): { near: Candidate[]; far: Candidate[] } {
  const near: Candidate[] = []
  const far: Candidate[] = []
  const add = (cx: number, cy: number, cost: number): void => {
    const box = unitBox(u, cx, cy)
    const chip = grow(box, CHIP_PAD)
    const markBox = grow(a.box, 1.5)
    const gap = boxGap(markBox, chip)
    let leader: Pt[] | null = null
    let reach = Math.max(0, gap)
    // the leader would end 1 px clear of the label's nearest glyph box (§9 delta 18), inside the chip's pad
    const glyphs = glyphBoxes(u, box).map((b) => grow(b, 1))
    let line: Pt[]
    let len: number
    if (a.lo !== a.hi) {
      // a capsule's leader starts at its edge: the nearest point of its box (the glyph nearest that point ends it)
      const s2 = nearest(grow(a.box, 1), nearestOf(glyphs, a.pt))
      const end = leaderEnd(u, box, glyphs, s2)
      line = [s2, end]
      len = Math.hypot(end[0] - s2[0], end[1] - s2[1])
    } else {
      // a dot's leader starts 1.5 px outside it
      const end = leaderEnd(u, box, glyphs, a.pt)
      const d = Math.hypot(end[0] - a.pt[0], end[1] - a.pt[1])
      line = [[a.pt[0] + ((end[0] - a.pt[0]) / d) * (DOT_R + 1.5), a.pt[1] + ((end[1] - a.pt[1]) / d) * (DOT_R + 1.5)], end]
      len = d - (DOT_R + 1.5)
    }
    // one shorter than LEADER_MIN is not drawn: the label stands beside its mark (§9 delta 91)
    if (len >= LEADER_MIN) {
      reach = a.lo !== a.hi ? len : len + DOT_R + 1.5
      if (reach > LEADER_MAX) return
      leader = line
      cost += 8 + reach
    }
    ;(reach <= RING_MAX ? near : far).push({
      cx,
      cy,
      box,
      chip,
      leader,
      cost: cost + reach * 0.2,
      reach,
    })
  }
  const eMid = a.lo === a.hi ? a.lo : (a.lead + a.trail) / 2
  const half = a.lo === a.hi ? 0 : (Math.abs(a.lead - a.trail) * Math.PI * a.r) / 360
  // on the track behind the mark, then ahead past the chevron (the chip over the track: tracks pass under chips)
  for (const sign of [-1, 1])
    for (let d = 6; d <= RING_MAX + 4; d += 2) {
      const e = eAlong(a.r, eMid, half + d + u.w / 4, a.sense, sign)
      const [x, y] = at(g, a.r, e)
      add(x, y, sign < 0 ? d * 0.5 : d * 0.5 + 6)
    }
  // radially out and in from the mark
  for (const sign of [1, -1])
    for (let d = 8; d <= RING_MAX + 8; d += 2) {
      const [x, y] = at(g, a.r + sign * d, eMid)
      add(x, y, d * 0.6 + (sign < 0 ? 2 : 0))
    }
  // a lattice about the mark, then farther out on the dot's side for a longer leader
  for (let dr = -RING_MAX; dr <= RING_MAX; dr += 6)
    for (let ds = -RING_MAX; ds <= RING_MAX; ds += 6) {
      if (Math.hypot(dr, ds) > RING_MAX + 6 || (dr === 0 && Math.abs(ds) < 8)) continue
      const [x, y] = at(g, a.r + dr, eMid + ((ds / a.r) * 180) / Math.PI)
      add(x, y, 4 + Math.hypot(dr, ds) * 0.8)
    }
  // the long leaders: every 11.25° about the mark, every 6 px out to LEADER_MAX (a short radial tick blocks few of them)
  for (let rr = RING_MAX + 6; rr <= LEADER_MAX; rr += 6)
    for (let k = 0; k < 32; k++) {
      const ang = (k / 32) * 2 * Math.PI
      const x = a.pt[0] + rr * Math.cos(ang)
      const y = a.pt[1] + rr * Math.sin(ang)
      add(x, y, 20 + rr)
    }
  near.sort((x, y) => x.cost - y.cost)
  far.sort((x, y) => x.cost - y.cost)
  return { near, far }
}

/**
 * A placement tier: whether a leader may cross its own graha's marks (§9 delta 6), whether the chip keeps off the other
 * grahas' tracks (§9 delta 18), whether a leader may run along its own track (§9 delta 25), and whether the chip keeps
 * SUN_GAP further from the ☉ (§9 delta 52).
 */
interface Tier {
  crossOwn: boolean
  offTracks: boolean
  alongOk: boolean
  sunGap: boolean
}

/** Whether a candidate meets rules 1–3 (and a leader's terms) at a tier against the obstacles as they stand. */
function valid(g: DialGeom, a: Anchor, c: Candidate, ob: Obstacles, ticks: readonly OwnTick[], tier: Tier): boolean {
  if (!sideOk(g, a, c.chip)) return false
  if (!chipClear(g, a, c.chip, ob, tier.offTracks, tier.sunGap)) return false
  if (pastOwnTick(g, a, c.chip, ob.tracks, ticks)) return false
  if (onOwnOtherLane(a, c.chip, ob.tracks)) return false
  if (c.leader && !leaderClear(g, a, c.leader[0]!, c.leader[1]!, ob, tier.crossOwn, tier.alongOk)) return false
  return true
}

/**
 * Whether a candidate valid against the held obstacles stays valid with the labels placed so far, their chips and
 * leaders: `valid`'s terms against those alone, so `valid` over both is the two read apart.
 */
function placedClear(a: Anchor, c: Candidate, chips: readonly Box[], leaders: readonly Poly[], crossOwn: boolean): boolean {
  if (chipMeets(c.chip, chips, leaders)) return false
  return !c.leader || !leaderMeets(a, c.leader[0]!, c.leader[1]!, chips, leaders, crossOwn)
}

/**
 * The tiers in eight groups, in order: off the other grahas' tracks with no leader along its own track; the same with
 * one allowed along it (§9 delta 25); on another track with none along; the same with one along (§9 delta 18); each
 * first with the ☉'s extra gap, then without it (§9 delta 52). Within each group, a place within RING_MAX, the same
 * crossing its own marks, a longer leader, the same crossing its own marks (§9 delta 6).
 */
const TIER_GROUPS: readonly (readonly { tier: Tier; far: boolean }[])[] = [
  [true, false],
  [true, true],
  [false, false],
  [false, true],
].flatMap(([offTracks, alongOk]) =>
  [true, false].map((sunGap) =>
    [
      { crossOwn: false, far: false },
      { crossOwn: true, far: false },
      { crossOwn: false, far: true },
      { crossOwn: true, far: true },
    ].map((x) => ({
      tier: { crossOwn: x.crossOwn, offTracks: offTracks!, alongOk: alongOk!, sunGap },
      far: x.far,
    })),
  ),
)

/**
 * The labels' places: the grahas with the fewest places first, each at the first tier with a valid place, its best
 * there. Where a graha is left with no place, the order is tried again with it first. Every order is tried with the
 * first tier group alone, then with the first two, and so on to all eight (TIER_GROUPS): a label stands on another
 * track, a leader runs along its own, or a chip stands within the ☉'s extra gap only where no order places every label
 * without it. If no order places every label, the layout fails closed naming the graha.
 */
function placeLabels(g: DialGeom, anchors: readonly Anchor[], held: Obstacles, ticks: ReadonlyMap<Dialled, OwnTick[]>, units: ReadonlyMap<Dialled, Unit>): Map<Dialled, Placed> {
  const cands = new Map<Dialled, { near: Candidate[]; held: (t: Tier, i: number) => boolean; far: (t: Tier) => Candidate[] }>()
  const few = new Map<Dialled, number>()
  for (const a of anchors) {
    const u = units.get(a.p)!
    const all = candidates(g, a, u)
    const own = ticks.get(a.p) ?? []
    // a place valid among the labels is valid without them, so the candidates are sifted as they are tried, each against
    // the held obstacles once a tier (every order reads only the placed labels' chips and leaders anew: placedClear);
    // the order needs only how few places a graha has, counted up to FEW_CAP
    const memo = new Map<Tier, Int8Array>()
    const heldOk = (t: Tier, i: number): boolean => {
      const m = memo.get(t) ?? memo.set(t, new Int8Array(all.near.length)).get(t)!
      if (m[i] === 0) m[i] = valid(g, a, all.near[i]!, held, own, t) ? 1 : -1
      return m[i] === 1
    }
    let n = 0
    for (let i = 0; i < all.near.length; i++) if (heldOk(TIER_GROUPS[0]![0]!.tier, i) && ++n >= FEW_CAP) break
    few.set(a.p, n)
    // the long leaders are tried only where no place within RING_MAX holds (rule 4), so they are sifted only then, once a tier
    const sifted = new Map<Tier, Candidate[]>()
    cands.set(a.p, {
      near: all.near,
      held: heldOk,
      far: (t) =>
        sifted.get(t) ??
        sifted
          .set(
            t,
            all.far.filter((c) => valid(g, a, c, held, own, t)),
          )
          .get(t)!,
    })
  }
  // the places of the labels, else the graha left with no place in the last order tried
  const search = (byFew: readonly Anchor[]): Map<Dialled, Placed> | Dialled => {
    let failed: Dialled | null = null
    // every order is tried with each label off the other grahas' tracks and no leader along its own before either is
    // allowed (§9 deltas 18, 25)
    for (let groups = 1; groups <= TIER_GROUPS.length; groups++) {
      const tiers = TIER_GROUPS.slice(0, groups).flat()
      let order = byFew
      for (let attempt = 0; attempt < byFew.length + 1; attempt++) {
        // the chips and leaders of the labels placed in this order
        const chips: Box[] = []
        const leaders: Poly[] = []
        const out = new Map<Dialled, Placed>()
        failed = null
        for (const a of order) {
          const c = cands.get(a.p)!
          let pick: Candidate | undefined
          let at: Tier | null = null
          for (const { tier, far } of tiers) {
            const clear = (x: Candidate): boolean => placedClear(a, x, chips, leaders, tier.crossOwn)
            pick = far ? c.far(tier).find(clear) : c.near.find((x, i) => c.held(tier, i) && clear(x))
            at = tier
            if (pick) break
          }
          if (!pick) {
            failed = a.p
            break
          }
          // counted where the tier's allowance was used: on another track, a leader along its own, or the ☉'s gap
          const along = at!.alongOk && !!pick.leader && alongOwn(g, a, pick.leader[0]!, pick.leader[1]!, held.tracks)
          const chip = pick.chip
          const nearSun = !at!.sunGap && held.boxes.some((b) => b.kind === 'sun' && overlaps(b.box, chip, 1 + SUN_GAP))
          out.set(a.p, {
            unit: units.get(a.p)!,
            cx: pick.cx,
            cy: pick.cy,
            box: pick.box,
            chip: pick.chip,
            leader: pick.leader,
            onTrack: !at!.offTracks,
            alongOwn: along,
            nearSun,
          })
          chips.push(pick.chip)
          if (pick.leader) leaders.push(polyOf(pick.leader))
        }
        if (failed === null) return out
        const f = failed
        order = [byFew.find((x) => x.p === f)!, ...order.filter((x) => x.p !== f)]
      }
    }
    return failed!
  }
  const out = search([...anchors].sort((x, y) => few.get(x.p)! - few.get(y.p)!))
  if (typeof out === 'string') throw new LabelPlacementError(out)
  return out
}

// ---------------------------------------------------------------------------------------------- state

/** The scene at the dial's state over its base: a ring round the hovered or linked graha's mark. */
export function dialState(base: Scene, inp: DialInput, hover: Dialled | null, box: { w: number; h: number }, measure: MeasureFn): Scene {
  if (!hover || !inp.grahas[hover]) return base
  const g = dialGeom(box, inp.direction)
  const sb = SceneBuilder.over(base, measure)
  const d = inp.grahas[hover]!
  // HOVER_OUT outside the mark, inside its chevron's gap (§9 delta 30): a circle about a dot, about a capsule its outline
  if (d.at.kind === 'point') {
    const a = anchorOf(g, d)
    sb.circle('dynamic', a.pt[0], a.pt[1], DOT_R + HOVER_OUT, 'sy-hover', {
      stroked: true,
      data: { hover },
    })
  } else
    for (const pc of d.at.pieces) {
      const f = pieceForm(g, hover, pc, CAP_HALF + HOVER_OUT)
      sb.path('dynamic', [f.outline], 'sy-hover', {
        closed: true,
        stroked: true,
        data: { hover },
      })
    }
  return sb.build()
}
