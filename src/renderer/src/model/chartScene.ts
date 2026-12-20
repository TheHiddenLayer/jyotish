/**
 * Chart scene (DESIGN.md §4): size classes, DPR-aware snapping, the North / South / East scenes and `verifyScene`, the
 * run-time self-check after every render. Ported from the prototype's chart.js; pure and DOM-free, so the unit tests
 * build and verify real scenes on `testTextWidth` and the app on measured Inter advances.
 *
 * Plan-final deltas over DESIGN, applied here:
 * - D26: markers are max(min font, DESIGN mk); in XS and S they are no superscript but a suffix of their token (no
 *   lead: `JuR`), raised to the token's cap line (`baselineRise`, so `MeC` never reads as the word `Mec`, issue
 *   U2-qa2-2), tracked like the superscript, and the next token keeps MK_GAP or more, so the run never reads as a token
 *   of its own (`Ju R Sa`, issue U2-qa1-5); XS draws R alone. That suffix is the Latin run's: a Devanagari run (व, अ)
 *   is a superscript in every class (`superscriptMarks`, issue U2-w2c-1: raised only to its token's headline it joined
 *   it, and retrograde Saturn read as the word `शव`). Secondary points max(min font, 0.85·ab); ↑/↓ from S up;
 *   transit tokens weight 500 in their own band under a dashed separator, no ring (the ring means only the Moon's
 *   sign). The run's trailing tracking is not counted (it is no ink).
 * - The focused graha's pill is an overlay on the static layout (`pillOf`): selecting never moves a token.
 * - SCOPE I4 (DESIGN §2.2 Floor, superseding PR U2 acceptance 2's 9 px at DPR 2): no chart text under 10 CSS px at any
 *   DPR (`MIN_CHART_FONT`): the D26 markers, North's numerals, the chip, East's and South's furniture and the centre.
 * - The chart's degrees obey `labels.chartDegrees` as a cap on the class's detail ladder.
 */
import { clipToRect, eastCell, houseOfSign, inConvex, insetPoly, northHouse, NV, pointInPolygon, polyPoints, r2, signOfHouse, southRowCol, type ChartStyle, type Poly, type Pt, type SouthVariant } from './geometry'
import { inCell, type ChartToken, type ChartTokenSet, type FocusFlags } from './labels'
import {
  abbrFont,
  ARROW_W,
  avoidGap,
  avoidSpan,
  BASE_K,
  bandInterval,
  baselineRise,
  crowdedClass,
  DENSE_GAP,
  HANG_DESC,
  LINE_CLEAR,
  LL_CLEAR,
  LL_W,
  markerAdvance,
  MK_GAP,
  MK_LEAD_BASE,
  MK_LEAD_SUP,
  MK_LS,
  pack,
  packStack,
  rowStart,
  rowWidth,
  ruleY,
  SEP_CLEAR,
  SEP_RULE_CLEAR,
  SEP_DASH,
  SEP_W,
  SUP_CAP,
  SUP_RISE,
  supInkTop,
  type AvoidBox,
  type Detail,
  type PackClass,
  type PackLayout,
  type PackLogEntry,
  type PackRegion,
  type PackToken,
  type TextWidth,
} from './layout'

// ---------------------------------------------------------------------------------------------------
// Size classes (DESIGN §4.1 + D26)
// ---------------------------------------------------------------------------------------------------

export type SizeKey = 'XS' | 'S' | 'M' | 'L' | 'XL'

export interface SizeClass extends PackClass {
  k: SizeKey
  /** North numeral size. */
  sn: number
  ngap: number
  nminGap: number
  /** Text markers drawn: R only (XS) or R and C. */
  marks: 'R' | 'RC'
  /** ↑ / ↓ dignity arrows (S and up, D26). */
  arrows: boolean
  /**
   * Markers raised as superscripts: from M up, and in every class for a Devanagari run (`superscriptMarks`); a Latin run
   * in XS and S is a suffix raised to the token's cap line (D26, `baselineRise`).
   */
  superscript: boolean
  /** Smallest text the chart may draw: MIN_CHART_FONT (10 CSS px at every DPR, SCOPE I4). */
  minFont: number
  /** South furniture (sign abbreviation, bhāva number). */
  southFurn: number
  /** East furniture: sn − 1 (DESIGN; its 8 px in XS is under the floor), floored at minFont. */
  eastFurn: number
}

interface ClassRow {
  k: SizeKey
  below: number
  ab: number
  dg: number
  mk: number
  sn: number
  row: number
  gap: number
  minGap: number
  ngap: number
  nminGap: number
  details: readonly Detail[]
}

/** DESIGN §4.1, verbatim. */
export const SIZE_TABLE: readonly ClassRow[] = [
  { k: 'XS', below: 216, ab: 10, dg: 0, mk: 7, sn: 8.5, row: 12, gap: 4, minGap: 3, ngap: 5, nminGap: 3, details: ['none'] },
  { k: 'S', below: 324, ab: 11, dg: 0, mk: 7.5, sn: 9, row: 13, gap: 5, minGap: 3, ngap: 4, nminGap: 3, details: ['none'] },
  { k: 'M', below: 444, ab: 12, dg: 10, mk: 8.2, sn: 10, row: 15, gap: 6, minGap: 4, ngap: 3, nminGap: 2, details: ['deg', 'none'] },
  { k: 'L', below: 600, ab: 13, dg: 11, mk: 8.8, sn: 11, row: 17, gap: 7, minGap: 4, ngap: 3, nminGap: 2, details: ['dm', 'deg', 'none'] },
  { k: 'XL', below: Infinity, ab: 14, dg: 12, mk: 9.5, sn: 12, row: 18, gap: 8, minGap: 5, ngap: 3, nminGap: 2, details: ['dm', 'deg', 'none'] },
]

/**
 * The smallest text a chart draws, at every device pixel ratio (SCOPE I4, DESIGN §2.2 "Floor and steps": data text is
 * never under 10 px, with no exceptions). PR U2 acceptance 2 had allowed 9 px at DPR 2; the floor supersedes it, so a
 * crowded cell never sets a smaller type than 10 px: a varga tile that holds its load only below it is drawn double, and
 * the crowded rung (`SizeClass.dense`) sets 10 px only under a class whose own type is larger (S and up: 11 to 14 px).
 */
export const MIN_CHART_FONT = 10

/** A run with a letter of the Devanagari block (the marker letters व and अ; the Devanagari label script's abbreviations). */
export function isDevanagariRun(text: string): boolean {
  return /[\u0900-\u097f]/.test(text)
}

/**
 * Whether a class sets its marker run as a superscript (D26): from M up in every script. In XS and S a Latin run is a
 * suffix raised to its token's cap line (`baselineRise`), where a capital beside lowercase letters reads as a mark. A
 * Devanagari run is a superscript there too: its letters hang from one headline, and letters joined along a headline
 * are a word, so the cap-line rule, which lifts the 10 px व only until its headline meets the token's (0.4 px apart in
 * S, 1 px in XS), set retrograde Saturn as the word `शव` (issue U2-w2c-1). Raised SUP_RISE·ab, as every superscript,
 * its headline sits 2.9 px (XL) to 3.9 px (XS) above the token's before the snap, and the packer keeps the row above
 * clear of it.
 */
export function superscriptMarks(k: SizeKey, deva: boolean): boolean {
  return deva || (k !== 'XS' && k !== 'S')
}

/**
 * The size class of a chart drawn at edge `s` (its shorter edge) at `dpr`. `deva`: its marker run is Devanagari
 * (`superscriptMarks`); the class's type is the same in either script.
 */
export function sizeClass(s: number, dpr = 2, deva = false): SizeClass {
  const c = SIZE_TABLE.find((r) => s < r.below) as ClassRow
  const m = MIN_CHART_FONT
  const up = (v: number): number => Math.max(m, v)
  const superscript = superscriptMarks(c.k, deva)
  const snapPad = 0.5 / Math.max(1, dpr)
  return {
    k: c.k,
    ab: up(c.ab),
    dg: c.dg ? up(c.dg) : 0,
    mk: up(c.mk),
    sec: up(Math.round(0.85 * c.ab * 100) / 100),
    chip: up(c.ab - 1),
    sn: up(c.sn),
    row: c.row,
    gap: c.gap,
    minGap: c.minGap,
    ngap: c.ngap,
    nminGap: c.nminGap,
    details: c.details,
    snapPad,
    marks: c.k === 'XS' ? 'R' : 'RC',
    arrows: c.k !== 'XS',
    superscript,
    // the superscript's ink top (the 10 px marker rises past the glyph's 0.78 ab): the packer keeps the row above clear
    supTop: superscript ? supInkTop(c.ab, up(c.mk), snapPad) : 0,
    // the baseline run (a Latin run in XS, S) is a suffix of its token: no lead (the sidebearings part `Ju` from its
    // `R`), the superscript's tracking, its grey, and at least MK_GAP to the next token, three times the run's own gap
    mkLs: MK_LS,
    mkLead: superscript ? MK_LEAD_SUP : MK_LEAD_BASE,
    ...(superscript ? {} : { mkGap: MK_GAP }),
    // a crowded cell's rungs (U2-cf1-0): rows at the box's pitch (ab + 1: two rows' boxes clear, their ink by about
    // 3.5 px); DENSE_GAP (3 px) between tokens and after a marker run, never less (issue U2-cq2: at 2 px `Ra Ke Ma` read
    // with 2.5 px of ink between words against up to 1.5 inside one); every line LINE_CLEAR away square to it, so the
    // hover's 2 px line keeps 1 px of ground. First the class's own type; then, where the minimum chart font is smaller
    // (10 px under S and up's 11 to 14), that size, which then sets the whole chart (`buildScene`: one abbreviation size
    // per chart, issue U2-w2r-4). The numerals and furniture keep the region's own floor where it is wider (North's nminGap 3,
    // East XS's gap 4; South 2)
    dense: [
      { row: up(c.ab) + 1, gap: DENSE_GAP, mkGap: DENSE_GAP, inset: LINE_CLEAR, agap: 2 },
      ...(m < up(c.ab) ? [{ ab: m, row: m + 1, gap: DENSE_GAP, mkGap: DENSE_GAP, inset: LINE_CLEAR, agap: 2 }] : []),
    ],
    minFont: m,
    southFurn: up(10),
    eastFurn: up(c.sn - 1),
  }
}

/** The class ladder capped by `labels.chartDegrees` ('dms' is tried first where the class draws minutes). */
export function detailLadder(z: Pick<SizeClass, 'details'>, cap: Detail): Detail[] {
  if (cap === 'none') return ['none']
  if (cap === 'deg') return z.details.filter((d) => d === 'deg' || d === 'none')
  if (cap === 'dm') return [...z.details]
  return z.details.includes('dm') ? ['dms', ...z.details] : [...z.details]
}

// ---------------------------------------------------------------------------------------------------
// Snapping (DESIGN §4.1): odd device stroke widths → floor + ½ device px; even → round; baselines round
// ---------------------------------------------------------------------------------------------------

export function snapStroke(v: number, w: number, dpr: number): number {
  return Math.round(w * dpr) % 2 === 1 ? (Math.floor(v * dpr) + 0.5) / dpr : Math.round(v * dpr) / dpr
}

/**
 * The hovered house's own lines, redrawn this wide in --chart-frame over the 1 px chart lines (issue U2-cq2: an outline
 * inset inside the cell ran through the token rows and, cut by the knock-out, broke into glyph-like chevrons). Its ink
 * reaches HOVER_W / 2 each side of a line's centre; every token box keeps LINE_CLEAR and every numeral NUM_CLEAR from
 * that centre, so 1 px of ground stays between the hover and any text.
 */
export const HOVER_W = 2

export function snapBase(v: number, dpr: number): number {
  return Math.round(v * dpr) / dpr
}

/**
 * The dashes of the chart's dotted rules (chart.css; a unit test holds the two equal): the "varies" underline and an open
 * mark's rule (`.vu`, `.mu`, `.lg-vu`, `.lg-mu`: 1 1.5) and the open lagna's lord rule (`.ll.vy`, `.lg-ll.vy`: 1.5 1.5).
 */
export const DOT_RULE = { dash: 1, gap: 1.5 } as const
export const LL_DOTS = { dash: 1.5, gap: 1.5 } as const

/**
 * A dotted rule of whole dashes (Wave 2A close, QA U2-q1 item 3): its length k·(dash + gap) + dash for a whole k ≥ 1, so
 * it starts and ends on a full dash. A length off the period ended in a part-dot, a sliver under one device pixel drawn
 * faint by anti-aliasing (Mercury's dotted lagna-lord rule frayed after its sixth dot, visible at 2x). The count is
 * the one nearest the ink's length `x0 … x1` that fits inside `lo … hi` (the advance the rule may use: never under a
 * neighbour), centred under the ink. Its start is on the device grid (so at DPR 2 every dash is) wherever a start on
 * the grid fits the room, the one nearest the centred start; else (a room less than a device pixel longer than the rule
 * and off the grid) the centred start, every dash then alike. Two dashes are the least (`verifyScene` holds a mark's
 * rule to 2 px or more); where even two do not fit, the span is returned as given.
 */
export function wholeDashes(x0: number, x1: number, lo: number, hi: number, dots: { dash: number; gap: number }, dpr: number): { x1: number; x2: number } {
  const p = dots.dash + dots.gap
  const d = Math.max(1, dpr)
  let k = Math.max(1, Math.round((x1 - x0 - dots.dash) / p))
  while (k >= 1 && k * p + dots.dash > hi - lo + 1e-9) k--
  if (k < 1) return { x1: x0, x2: x1 }
  const len = k * p + dots.dash
  const c = (x0 + x1) / 2 - len / 2
  const g0 = Math.ceil(lo * d - 1e-9) / d
  const g1 = Math.floor((hi - len) * d + 1e-9) / d
  const a = g0 <= g1 + 1e-9 ? Math.min(Math.max(Math.round(c * d) / d, g0), g1) : Math.min(Math.max(c, lo), hi - len)
  return { x1: a, x2: a + len }
}

/**
 * The open Moon ring's dash (chart.css `.cring.vy`, `.lg-ring.vy`: `--ring-dash` on and off), nearest the lagna mark's
 * open 2 px (`.lagna-mark.vy`) that closes the circle in whole periods: a dash pattern starts at the ring's 3 o'clock
 * point, and a circumference off the period ended there in a part-dash beside a whole one.
 */
export function ringDash(r: number): number {
  const c = 2 * Math.PI * r
  return c / (2 * Math.max(2, Math.round(c / 4)))
}

/**
 * An aṣṭakavarga number's audited ink box (DESIGN §4.5 glyph ink), centred on `x`. `rule`: the depth under the
 * baseline of an open number's dotted rule (`avRuleDepth`, its 1 px stroke's centre), which the box holds, so the
 * placement and verify() clear the rule as they clear the figure.
 */
function avBox(x: number, base: number, w: number, size: number, id: string, rule: number | null = null): Box & { id: string; ll: boolean } {
  return { x0: x - w / 2, y0: base - 0.78 * size, x1: x + w / 2, y1: base + Math.max(0.24 * size, rule === null ? 0 : rule + 0.5), id, ll: false }
}

/**
 * The depth under the baseline of the dotted rule under an open aṣṭakavarga number (unknown time, W14: the engine
 * leaves that sign's value open), its 1 px stroke's centre on the device grid: VU_Y, as a token's underline in its
 * glyph's foot, or deeper where the figure's ink hangs below the line (a Devanagari digit), so the stroke keeps
 * RULE_GLYPH_MIN of ground under the ink (verify(): the rule never strikes its glyph). The baseline is on the device grid
 * (`snapBase`), so the depth snapped from 0 is the stroke's snapped depth under any baseline; a snap that would come
 * up into the ground is taken one device pixel lower.
 */
export function avRuleDepth(g: Ink, dpr: number): number {
  const want = Math.max(VU_Y, g.foot + RULE_GLYPH_MIN + 0.5)
  const at = snapStroke(want, 1, dpr)
  return at < want - 1e-9 ? at + 1 / dpr : at
}

/** How far (px) an aṣṭakavarga number may move off its cell's anchor to clear the furniture, and the step it moves by. */
const AV_REACH = 48
const AV_STEP = 0.5

/**
 * Where an aṣṭakavarga number sits in its cell (display §8.4 c): on the region's anchor where its ink is inside the
 * room and `gap` or more clear of every numeral and furniture box, else the nearest place that is, by ½ px steps out to
 * AV_REACH. The number is never cut by the bhāva number: SCOPE I4's 10 px floor widened East's corner furniture at size
 * class S (9 to 10 px), and a number fixed at the anchor ran into it in four triangles at s = 266. Where no place
 * clears, the anchor (verify() reports it).
 */
function avNumberAt(region: PackRegion, w: number, size: number, gap: number, dpr: number, rule: number | null): { x: number; base: number } {
  const [ax, ay] = region.anchor
  const fits = (x: number, base: number): boolean => {
    const b = avBox(x, base, w, size, '', rule)
    if (![[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].every(([px, py]) => inConvex(region.poly, px as number, py as number, 0))) return false
    return region.avoid.every((a) => avoidGap(b, a) >= gap - 1e-9)
  }
  const base0 = snapBase(ay + BASE_K * size, dpr)
  if (fits(ax, base0)) return { x: ax, base: base0 }
  const n = Math.round(AV_REACH / AV_STEP)
  let best: { x: number; base: number; d: number } | null = null
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const d = Math.hypot(i, j) * AV_STEP
      if (d > AV_REACH || (best && d >= best.d)) continue
      const x = ax + i * AV_STEP
      const base = snapBase(ay + j * AV_STEP + BASE_K * size, dpr)
      if (fits(x, base)) best = { x, base, d }
    }
  }
  return best ? { x: best.x, base: best.base } : { x: ax, base: base0 }
}

// ---------------------------------------------------------------------------------------------------
// Scene types
// ---------------------------------------------------------------------------------------------------

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface SceneCell {
  sign: number
  house: number
  poly: Pt[]
  points: string
  /** The cell cut to the frame's centre-line rectangle (`Scene.clip`): the keyboard ring and the East lagna edge. */
  vis: string
  /**
   * The hover's line (issue U2-cq2): `vis` with its level and upright sides on the lines' device grid, so the house's
   * own lines are redrawn `HOVER_W` wide exactly over them (and a slanting side over its unsnapped diagonal).
   */
  hover: string
  /** The focus bhāva fill. */
  focus: boolean
  /** Lit by a related-object hover (`highlightSigns`). */
  lit: boolean
  /** Hatched now (the focused graha's dṛṣṭi, or an extra highlight). */
  hatch: boolean
  /** Grahas whose dṛṣṭi falls here (space-separated ids): the CSS hover hatch reads it. */
  from: string
  /** SAV band of the AV form. */
  band: 'A' | 'B' | 'C' | null
  rect: boolean
  /** The figure's marks on this bhāva (`SceneOptions.marks`, IN-yoga §13.1). Absent without marks. */
  fig?: CellFig
}

/**
 * A bhāva's figure marks (IN-yoga §13.1), each with the Show how steps of the clauses that mark it (ascending; empty:
 * not marked): lit (a shown passing clause's), dashed (a failing one's), dotted (a clause the birth time decides);
 * `veto` the steps of the cancellations that hatch it, each shown at its own step only; `vetoDot` those of them whose
 * condition here the birth time decides, its edge dotted at that step with the hatch; `vetoOpen` those whose
 * cancellation does not apply (or, on an absent item, does not hold), its hatch broken.
 */
export interface CellFig {
  lit: readonly number[]
  dash: readonly number[]
  dot: readonly number[]
  veto: readonly number[]
  vetoDot: readonly number[]
  vetoOpen: readonly number[]
}

/**
 * A figure mark of Show how step `step` shows at step `upTo` (IN-yoga §13.4): from its step on; at rest (null) always.
 * With `only` (a clause isolated from the legend, §13.10), at that step alone.
 */
export function stepShown(step: number, upTo: number | null, only = false): boolean {
  return upTo === null || (only ? step === upTo : step <= upTo)
}

/**
 * Which of a bhāva's figure marks show at Show how step `upTo` (IN-yoga §13.1, §13.4; null: at rest): the lit fill and
 * the dotted edge from their steps on; the dashed edge from its step until a dotted edge shows there (the dotted edge
 * replaces it); the veto hatch at its cancellation's step only, whole (`veto`) where the cancellation applies or holds,
 * broken (`open`) where it does not (`vetoOpen`), and with it the dotted edge where that cancellation's condition varies
 * (`vetoDot`). With `only` (a clause isolated, §13.10), the marks of step `upTo`'s clause alone. ChartView draws by it
 * and the key reads it (§13.7).
 */
export function figShown(f: CellFig, upTo: number | null, only = false): { lit: boolean; dash: boolean; dot: boolean; veto: boolean; open: boolean } {
  const shows = (steps: readonly number[]): boolean => steps.some((k) => stepShown(k, upTo, only))
  const at = (steps: readonly number[]): boolean => upTo !== null && steps.includes(upTo)
  const dot = shows(f.dot) || at(f.vetoDot)
  const open = at(f.vetoOpen)
  return { lit: shows(f.lit), dash: !dot && shows(f.dash), dot, veto: at(f.veto) && !open, open }
}

/**
 * A polygon's sides (`x,y x,y …`), each as a subpath drawn from its lesser end (by x, then y), so a dash pattern, which
 * starts again at each subpath, starts at the same end of a line whichever bhāva's edge draws it: two bhāvas edged on
 * one line dash it in one phase, their halves meeting dash to dash (IN-yoga §13.1). A side's `key` is its subpath, the
 * same for the two cells that share it (their sides meet end to end on one line or not at all).
 */
export function polygonSides(points: string): string[] {
  const pts = points
    .trim()
    .split(/\s+/)
    .map((p) => p.split(',').map(Number) as [number, number])
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length]!
    const [p, q] = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? [a, b] : [b, a]
    return `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`
  })
}

/** A polygon's sides as one path of subpaths (`polygonSides`). */
export function sidesPath(points: string): string {
  return polygonSides(points).join('')
}

/**
 * A figure edge's sides at a step (IN-yoga §13.1), so every side is drawn at one weight: `halves`, the sides a
 * neighbouring cell also edges at this step (`shared`: its side shown by another cell), each drawn by both cells
 * clipped inside itself, the two halves making the stroke; `whole`, every other side, drawn whole by its one cell. Each
 * a path of subpaths (`polygonSides`), '' where it has none.
 */
export function edgeSides(points: string, shared: (side: string) => boolean): { whole: string; halves: string } {
  const sides = polygonSides(points)
  return { whole: sides.filter((d) => !shared(d)).join(''), halves: sides.filter(shared).join('') }
}

/** A bhāva the figure edges at some step (IN-yoga §13.1): a dashed or a dotted edge, a cancellation's dotted one included. */
export function edged(f: CellFig | undefined): f is CellFig {
  return !!f && (f.dash.length > 0 || f.dot.length > 0 || f.vetoDot.length > 0)
}

/**
 * Every edged cell's sides at Show how step `upTo` (IN-yoga §13.1), by sign (`edgeSides`): a side another cell edges
 * at this step (`figShown`: dashed or dotted), or a side of East's Lagna cell (`lagna`, its sign: its edge stands on
 * its Lagna band), as two halves, each clipped inside its cell; every other side whole by its one cell. The cells'
 * sides meet end to end on one line or not at all, so a side's neighbour is the cell with the same side.
 */
export function figureEdgeSides(cells: readonly Pick<SceneCell, 'sign' | 'hover' | 'fig'>[], lagna: number | null, upTo: number | null, only = false): Map<number, { whole: string; halves: string }> {
  const shows = (c: Pick<SceneCell, 'sign' | 'fig'>): boolean => {
    if (c.sign === lagna) return true
    if (!edged(c.fig)) return false
    const o = figShown(c.fig, upTo, only)
    return o.dash || o.dot
  }
  const showing = cells.filter(shows).map((c) => ({ sign: c.sign, sides: polygonSides(c.hover) }))
  return new Map(cells.filter((c) => edged(c.fig)).map((c) => [c.sign, edgeSides(c.hover, (d) => showing.some((n) => n.sign !== c.sign && n.sides.some((e) => sameSide(d, e))))]))
}

/** A side's ends (`polygonSides`'s subpath `Mx yLx y`). */
function sideEnds(d: string): [number, number, number, number] {
  const v = d.match(/-?[\d.]+/g)?.map(Number) ?? []
  return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0]
}

/**
 * Two cells' sides are one side (IN-yoga §13.1): on one line and meeting end to end, to the snapping of the cells'
 * corners (each end within SIDE_SNAP of the other's: East's corner triangles end their sides on the unsnapped third,
 * the squares beside them on the snapped one, 0.17 px apart at 395).
 */
export function sameSide(a: string, b: string): boolean {
  const [ax, ay, bx, by] = sideEnds(a)
  const [cx, cy, dx, dy] = sideEnds(b)
  const near = (x: number, y: number, u: number, v: number): boolean => Math.hypot(x - u, y - v) <= SIDE_SNAP
  return (near(ax, ay, cx, cy) && near(bx, by, dx, dy)) || (near(ax, ay, dx, dy) && near(bx, by, cx, cy))
}

/** How far apart two cells' ends of one side may stand (the snapping of their corners; IN-yoga §13.1). */
export const SIDE_SNAP = 0.5

export interface SceneText {
  x: number
  y: number
  text: string
  cls: string
  size: number
  anchor: 'start' | 'middle' | 'end'
  /** Advance the scene assumed (DESIGN §4.3 `data-w`), when measured. */
  w?: number
  sign?: number
  /** A second run (East furniture `Sg 1`, the centre name's Devanagari). */
  tail?: { text: string; cls: string; dx: number; lang?: string; size?: number }
  lang?: string
  /**
   * The dotted rule of the shared varies mark (W14) under a part of the run the birth time leaves open: the centre
   * caption's Lagna under an unknown time (`ctrLagna`), a number counted from an open lagna (`numVaries`, C17), whole
   * dashes under that part's ink.
   */
  vu?: { x1: number; x2: number; y: number } | null
}

/**
 * An aṣṭakavarga number of the chart form. `vu`: the engine leaves this sign's value open (unknown time, W14;
 * `SceneOptions.numbersVaries`), so the figure carries the shared varies mark: its class adds `vy` (chart.css greys it
 * at --text-2, the grey that keeps 4.5:1 on every band) over a dotted rule of whole dashes under its ink (`.av-vu`, at
 * `avRuleDepth`). Null: a value the birth time does not move, drawn plain.
 */
export interface SceneAvNumber extends SceneText {
  vu: { x1: number; x2: number; y: number } | null
}

export interface SceneToken {
  id: string
  point: string | null
  kind: 'natal' | 'transit' | 'secondary' | 'more'
  sign: number
  base: number
  box: Box
  abbr: { x: number; text: string; size: number; weight: 400 | 500 | 600; w: number }
  /**
   * The marker run, and its letters one by one (`parts`: the R, then the C) with whether the birth time leaves each open
   * (`vy`): an open C greys alone beside a fixed R, as an open R does beside a fixed C (ruling W8, QA U2-q1 item 3).
   */
  mk: { x: number; y: number; text: string; size: number; ls: number; w: number; parts: readonly MarkPart[] } | null
  arrow: string | null
  deg: { x: number; text: string; size: number; w: number } | null
  /** The focused graha's pill: an overlay around its ink (`pillOf`), never part of the layout. */
  pill: { x: number; y: number; w: number; h: number } | null
  /**
   * The pill is the figure's ring (`ringPill`, IN-yoga §2): drawn for every ring-able token, shown where the token is
   * ringed (`sel`), at no opacity elsewhere (chart.css), so a yoga change cross-fades the rings.
   */
  ring?: boolean
  /** The token's ink: the abbreviation, its marker run, arrow, degree and rule (the pill and verify() measure from it). */
  ink: Box
  /** The lagna lord's rule; `varies`: the lagna is open (unknown time), so the rule is drawn dotted. */
  ll: { x1: number; x2: number; y: number; varies: boolean } | null
  /** The dotted "sign varies with birth time" underline (unknown time), in the rule's slot. */
  vu: { x1: number; x2: number; y: number } | null
  /**
   * Unknown time, the token's sign fixed: a dotted rule under each open mark (`markRules`: its open R or C letters, its
   * open D1 arrow). With the mark's grey it says the mark is open; alone where the grey is not drawn (Increase Contrast,
   * where `--text-3` is `--text-2`; the focused graha's pill, where an open letter takes `--text-2` for its contrast), so
   * colour is never the only signal (Wave 2A U2-f3 item 2). Empty where nothing of a fixed-sign token is open.
   */
  mu: readonly MarkRule[]
  halo: { cx: number; cy: number; r: number } | null
  chip: { x: number; y: number; w: number; h: number; rx: number; hidden: readonly string[] } | null
  as: boolean
  sel: boolean
  dim: boolean
  /**
   * Unknown time: the sign is open (the token is grey), the arrow alone is open, the whole marker run is open (each of its
   * letters: a run of which only some letters are open greys those letters alone, `mk.parts`).
   */
  varies: boolean
  arrowVaries: boolean
  mkVaries: boolean
  /**
   * Unknown time, the sign fixed: the drawn degree, at the detail the chart draws (`deg.text`), can read otherwise at
   * another birth time on the date (`ChartToken.degVaries`, W8 / W14): grey over a dotted rule of its own (`mu`, `deg`).
   * False where no degree is drawn, and where the sign is open (the whole token is grey then, over its underline).
   */
  degVaries: boolean
  spoken: string
}

/** A letter of a marker run (the R or the C) and whether the birth time leaves it open. */
export interface MarkPart {
  text: string
  vy: boolean
}

/**
 * A 1 px dotted rule under an open mark (`SceneToken.mu`, chart.css `.mu`): its span and its stroke's centre line. `deg`:
 * the rule is the drawn degree's (`SceneToken.degVaries`), not an R, C or arrow's.
 */
export interface MarkRule {
  x1: number
  x2: number
  y: number
  deg?: true
}

/**
 * Ink left between a dotted mark rule and the end of the lagna lord's rule on the same line (a baseline marker run in
 * XS / S has no lead, so the C's dots would run on from the saffron rule under its abbreviation): one gap of the dots.
 */
export const MU_LL_GAP = 1.5

/**
 * Where a superscript run's dotted mark rule runs: 2.5 px under the letters' own baseline, its 1 px stroke's top 2 px
 * under it, near the table's dotted underline under the same letter (chart.css, the shared W18 depth `--vy-offset`:
 * 3 px under Latin, 0.42em beside Devanagari; the SVG has no text-decoration, so it is drawn here). At VU_Y its
 * dots sat 1 px under a 10 px C and read as part of the glyph, a cedilla (measured at DPR 2). A baseline run's (XS, S)
 * rule runs on the row's line instead, 2.5 px under its letters (they are raised 1 px), so both read alike.
 */
export const MU_SUP_Y = 2.5

/**
 * The open letters of a drawn marker run, each maximal run of them as one span under its ink (`MarkRule` x1, x2) and
 * that ink (`over`): the letter's advance in the run (Chromium adds the tracking after every glyph, the last one too)
 * less its own sidebearings, so the dots stand under the letter, never under the gap beside it. `lo`, `hi`: the
 * letters' advance less the trailing tracking, the room a rule of whole dashes may take (`wholeDashes`), never under a
 * neighbouring letter.
 */
export function openLetterSpans(mk: Pick<NonNullable<SceneToken['mk']>, 'x' | 'y' | 'size' | 'ls' | 'parts'>, tw: TextWidth, ink: InkOf): { x1: number; x2: number; lo: number; hi: number; over: Box }[] {
  const out: { x1: number; x2: number; lo: number; hi: number; over: Box }[] = []
  let pre = ''
  let cur: { x1: number; x2: number; lo: number; hi: number; over: Box } | null = null
  for (const q of mk.parts) {
    const start = mk.x + (pre ? tw(pre, mk.size, 600, mk.ls) : 0)
    pre += q.text
    const end = mk.x + tw(pre, mk.size, 600, mk.ls) - mk.ls
    if (!q.vy) {
      cur = null
      continue
    }
    const g = ink(q.text, mk.size, 600)
    const x1 = start + g.lsb
    const x2 = end - g.rsb
    const top = mk.y - g.top
    const foot = mk.y + g.foot
    if (cur) {
      cur.x2 = x2
      cur.hi = end
      cur.over = { x0: cur.over.x0, y0: Math.min(cur.over.y0, top), x1: x2, y1: Math.max(cur.over.y1, foot) }
    } else {
      cur = { x1, x2, lo: start, hi: end, over: { x0: x1, y0: top, x1: x2, y1: foot } }
      out.push(cur)
    }
  }
  return out
}

/**
 * The letters of a token's drawn marker run: the R where the token is retrograde, then whatever of the run follows it
 * (the C where the class draws one). `vy`: the engine leaves that fact open (`retroVaries`, `combustVaries`).
 */
export function markParts(run: string, t: Pick<ChartToken, 'retro' | 'retroVaries' | 'combustVaries'>, letters: { R: string; C: string }): MarkPart[] {
  const r = t.retro && run.startsWith(letters.R) ? letters.R : ''
  const rest = run.slice(r.length)
  return [...(r ? [{ text: r, vy: t.retroVaries }] : []), ...(rest ? [{ text: rest, vy: t.combustVaries }] : [])]
}

/**
 * One window of the knock-out mask (DESIGN §4.1 numerals / tokens on a hatch): the hatch layer is masked by a clean
 * window round every row of tokens (its ink, chips, the pill), every separator, numeral, piece of furniture and
 * aṣṭakavarga number, KO_PAD past the ink on the device grid, and a disc round the Moon ring. A hatch line or a band's
 * dot stops at a straight edge on whatever ground lies under it (the chart fill, the focus wash, the hover layer, an AV
 * band), never in a ragged outline of the glyphs or between them (issues U2-w2r-2, U2-w2r-10), and no text ever
 * carries a stroke.
 */
export type KoShape = { k: 'rect'; x: number; y: number; w: number; h: number } | { k: 'disc'; cx: number; cy: number; r: number }

export interface AuditRegion {
  poly: Pt[]
  avoid: AvoidBox[]
  /**
   * Token boxes (DESIGN §4.5). `ll`: the box carries a rule under its abbreviation (the lagna lord's, or the dotted
   * "varies" underline). `sup`: the ink of its superscript marker run, which the box must contain. `glyph`: the
   * abbreviation's own ink and `rule`: the rule's stroke, which must clear it (a Devanagari u / ū sign, issue U2-qa1-1).
   * `ink`: the token's whole ink (the pill keeps clear of it). `marks`: each dotted rule under an open mark
   * (`SceneToken.mu`) with the ink of the mark above it, which it must clear and its box must hold.
   */
  boxes: (Box & { id: string; ll: boolean; more?: readonly string[]; sup?: Box; glyph?: Box; rule?: Box; ink?: Box; marks?: readonly { rule: Box; over: Box }[] })[]
  /** The transit separator drawn across this region (display §9.4), snapped. */
  sep?: { x1: number; x2: number; y: number }
  /** The cell's own polygon (the pill must stay inside it). */
  cell?: Pt[]
  /** The focused graha's pill in this region. */
  pill?: Box & { id: string }
  /** The figure overlay's ring pills in this region (`SceneOptions.ring`; docs/spec/redesign/IN-yoga.md §2). */
  rings?: (Box & { id: string })[]
  /** The figure's badges placed in this region (IN-yoga §13.2): each with what it must read as (its anchor). */
  badges?: AuditBadge[]
  /** The furniture's own boxes where `avoid` reserves more for the rows (`CellPlan.furniture`): a badge keeps clear of these. */
  furniture?: AvoidBox[]
}

/** A placed badge as verify() holds it (IN-yoga §13.2): its box, its anchor's box and the grahas its clause names. */
export interface AuditBadge extends Box {
  id: string
  anchor: Box
  /** Its graha's mark (the token's ink, ring and chip), which its leader ends LEADER_SHORT short of; else its anchor. */
  mark: Box
  /** Its leader, where it reads as its graha's by the leader rather than by nearness (IN-yoga §13.2). */
  leader: Leader | null
  subject: string | null
  names: readonly string[]
  /** The graha tokens of its cell (their ink), which it must stand farther from than from its anchor unless named. */
  grahas: readonly (Box & { id: string })[]
  /** Every token's ink in its cell: a row its box reaches into it stands on (`onRows`). */
  rows: readonly Box[]
}

export interface NumClear {
  poly: Pt[]
  x: number
  y: number
  hw: number
  hh: number
  r: number
  label: string
}

export interface Audit {
  style: ChartStyle
  key: string
  s: number
  regions: AuditRegion[]
  drawn: string[]
  expected: string[]
  chips: number
  /** Protected tokens (As, the focused graha, the lagna lord) drawn without room (`PackLayout.unfit`); each is a note too. */
  unfit: number
  /** The numerals' avoid shapes (the Moon's sign's is its ring, round: `AvoidBox.circle`). */
  numerals: AvoidBox[]
  numClear: NumClear[]
  /** Problems the builder knows of (a protected token that does not fit, an aṣṭakavarga form without twelve numbers). */
  notes: string[]
  /** The North lagna bars' ink (two 1 px strokes): no rule may run on with them (`LAGNA_RUN_V`, `LAGNA_RUN_H`). */
  bars: Box[]
  /**
   * The abbreviation size the whole chart was set at where a crowded cell needed the chart's minimum font (one size per
   * chart, DESIGN §4.1); absent at the class's own type. A varga tile so set is not whole (`drawsWhole`).
   */
  crowdAb?: number
}

export interface Scene {
  style: ChartStyle
  /** Unknown birth time: the sign of house 1 is open, so the lagna mark is drawn dashed (`ChartTokenSet.lagnaVaries`). */
  lagnaVaries: boolean
  s: number
  /**
   * The drawing's height edge: `s` for every chart but a double varga tile, which fills its two tracks and two rows
   * exactly (`SceneOptions.sh`, `doubleTileSpan`).
   */
  sh: number
  pad: number
  /** Drawing width s + 2·pad (the SVG width). */
  W: number
  /** Drawing height sh + 2·pad (the SVG height; W but for a double varga tile). */
  H: number
  z: SizeClass
  dpr: number
  /** Detail actually drawn by the widest-detail region ('none' when no degree is drawn anywhere). */
  drewDegrees: boolean
  cells: SceneCell[]
  ortho: string | null
  diag: string | null
  /** The frame (DESIGN §4.2); null for an East chart under `east.frame` off. */
  frame: { x: number; y: number; w: number; h: number } | null
  /**
   * What fills, hatches, halos and lines are clipped to: the frame's centre-line square (the square itself without a
   * frame). The frame's centre lines are the cells' square, pad … pad + s, snapped to the device grid (issue U2-qa2-3),
   * so an unclipped fill or hatch would show past the frame's centre by at most the snap.
   */
  clip: { x: number; y: number; w: number; h: number }
  /**
   * The chart's ground (`rect.chart-bg`, --chart-fill): the drawing's own rectangle, pad … pad + s by pad … pad + sh,
   * under the frame's centre lines on every side. Issue U2-q3-n1: ChartView drew it s × s, so a double tile taller than
   * wide (sh > s: 423 × 432 at 1440 with the inspector, 411 × 432 at 1280) showed the canvas's ground in a band inside
   * the bottom of its frame (4.5 to 47 CSS px).
   */
  ground: { x: number; y: number; w: number; h: number }
  lagnaLines: { x1: number; y1: number; x2: number; y2: number }[]
  /** East: the lagna cell's 3 px edge, clipped inside the cell. */
  lagnaEdge: string | null
  /**
   * North's ring round the Moon's sign's numeral (D26). `varies`: unknown time, the engine leaves the Moon's sign in this
   * chart open (its token is drawn open), so the ring is dashed and grey as the lagna mark is (`ringDash`; ruling W8).
   */
  ring: { cx: number; cy: number; r: number; varies: boolean } | null
  numerals: SceneText[]
  furniture: SceneText[]
  centre: SceneText[]
  tokens: SceneToken[]
  separators: { x1: number; x2: number; y: number }[]
  /** Keyboard house ring (4 px accent, clipped inside the cell). */
  kring: string | null
  /** The aṣṭakavarga form's numbers, one per sign (`SceneOptions.numbers`), each with its open rule (`numbersVaries`). */
  av: SceneAvNumber[]
  /** The knock-out mask of the hatch layer (`KoShape`): the dṛṣṭi, hover and band B hatches. */
  ko: KoShape[]
  /**
   * The band C dots' knock-out windows, per cell (`sign`): one round each text's ink on the dot grid (`dotWindow`), so
   * each edge runs between two columns or rows of dots, no dot is cut and the text sits centred in its clearing. Each
   * cell's dots take only its own windows (ChartView draws a mask per cell), so a clearing that reaches past a cell's
   * line never takes a neighbour's dots. Empty without bands.
   */
  koDots: (KoShape & { sign: number })[]
  /** The figure's badges placed on the chart (IN-yoga §13.2), in the order given; empty without marks. */
  badges: SceneBadge[]
  /** The figure's badges that found no place (listed in words by the card, IN-yoga §13.3). */
  unplaced: UnplacedBadge[]
  audit: Audit
}

/**
 * A badge of the figure (IN-yoga §13.2): one shown clause's words in a bhāva, by the graha it is about (`subject`) or,
 * with none, by the number of bhāva `house` or, where `cellOf` names a graha, of the cell that graha's token stands in;
 * `names` the grahas its clause names, its subject first (it may stand nearer those, and a relation's badge stands by
 * another of them where its own has no room, in that graha's words `by`); `step` the Show how step from which it shows.
 */
export interface BadgeSpec {
  key: string
  text: string
  /** The words' title where they hold a term S2 titles (`no tārāgraha`: the five it names, S2 §6), its hover title. */
  title?: string
  house: number
  subject: string | null
  cellOf: string | null
  names: readonly string[]
  /** A relation's words where it stands by another graha its clause names (`aspected by Sa` by Jupiter). */
  by: Readonly<Record<string, string>>
  pass: boolean
  varies: boolean
  step: number
}

/** A badge that found no place (IN-yoga §13.3), with the bhāva it would have stood in: its graha's, else its own. */
export interface UnplacedBadge extends BadgeSpec {
  at: number
}

/** What the chart drew of a figure's marks (IN-yoga §13.5, §13.7): its placed badges, the unplaced, its marked bhāvas. */
export interface FigureDrawn {
  placed: readonly { key: string; pass: boolean; step: number }[]
  unplaced: readonly UnplacedBadge[]
  cells: readonly { house: number; fig: CellFig }[]
}

/** A scene's figure marks as drawn (ChartView's report, IN-yoga §13.5): the badges it placed and could not, each marked bhāva. */
export function figureDrawn(scene: Pick<Scene, 'badges' | 'unplaced' | 'cells'>): FigureDrawn {
  return {
    placed: scene.badges.map((b) => ({ key: b.key, pass: b.pass, step: b.step })),
    unplaced: scene.unplaced,
    cells: scene.cells.flatMap((c) => (c.fig && (c.fig.lit.length > 0 || c.fig.dash.length > 0 || c.fig.dot.length > 0 || c.fig.veto.length > 0) ? [{ house: c.house, fig: c.fig }] : [])),
  }
}

/** A placed badge: its outer box (the 1 px outline inside it), its leader, and its text's start and baseline. */
export interface SceneBadge extends BadgeSpec {
  box: Box
  leader: Leader | null
  tx: number
  ty: number
  sign: number
}

/**
 * One bhāva a clause marks, from Show how step `step` (IN-yoga §13.1); a cancellation's (`veto`) with whether the birth
 * time decides its condition there (`varies`: its edge dotted at its step) and whether it applies or holds (`holds`
 * false: its hatch broken).
 */
export interface FigureMark {
  house: number
  step: number
  varies?: boolean
  holds?: boolean
}

/** The figure's marks (IN-yoga §13.1): unions of the engine's refs, formed by the card; the scene only places them. */
export interface FigureMarks {
  lit: readonly FigureMark[]
  dash: readonly FigureMark[]
  dot: readonly FigureMark[]
  /** Bhāvas hatched: each cancellation's, with its Show how step (drawn at that step only, `figShown`). */
  veto: readonly FigureMark[]
  badges: readonly BadgeSpec[]
}

/** The badge's type and box (IN-yoga §13.2): 500 10 px, 4 px padding each side, 14 px high, radius 3. */
export const BADGE_PX = 10
export const BADGE_PAD = 4
export const BADGE_H = 14
export const BADGE_RX = 3
/** Ground between a badge's outer edge and any other ink, ring, number, furniture or badge. */
export const BADGE_CLEAR = 2
/** The badge search's vertical step. */
const BADGE_STEP = 0.5
/** How far a badge's centre may stand from the centre of a token row its box reaches into (verify()'s bound). */
export const BADGE_ROW_TOL = 1

/**
 * Whether a badge at `box` stands on the rows it reaches into (IN-yoga §13.2): where its height overlaps a token's ink
 * (`rows`), its centre within `tol` of that ink's centre, so its words share the row's line; where it overlaps a badge
 * placed in its cell, the same top. Two rows it would overlap at different centres leave it no place there.
 */
function onRows(box: Box, rows: readonly Box[], placed: readonly Box[], tol: number): boolean {
  const cy = (box.y0 + box.y1) / 2
  const over = (q: Box): boolean => q.y1 > box.y0 + 1e-6 && q.y0 < box.y1 - 1e-6
  return rows.every((r) => !over(r) || Math.abs((r.y0 + r.y1) / 2 - cy) <= tol + 1e-6) && placed.every((q) => !over(q) || Math.abs(q.y0 - box.y0) < 1e-6)
}

/**
 * A badge's leader (IN-yoga §13.2): a 1 px rule, straight down or across, from the badge's outline to LEADER_SHORT
 * short of its graha's mark, crisp on the device grid (`leaderTo`). Drawn where no place by the graha reads as its own by
 * nearness alone (a row of tokens as wide as the badge, whose neighbours stand as near).
 */
export interface Leader {
  x1: number
  y1: number
  x2: number
  y2: number
}
/** Leaders end 2 px short of the mark they point to (T1-09 Labels), and are at least 3 px long. */
export const LEADER_SHORT = 2
const LEADER_MIN = 3

/** A leader's 1 px ink as a box. */
export function leaderBox(l: Leader): Box {
  const across = l.y1 === l.y2
  return { x0: Math.min(l.x1, l.x2) - (across ? 0 : 0.5), y0: Math.min(l.y1, l.y2) - (across ? 0.5 : 0), x1: Math.max(l.x1, l.x2) + (across ? 0 : 0.5), y1: Math.max(l.y1, l.y2) + (across ? 0.5 : 0) }
}

/** The smallest box holding both. */
function union(a: Box, b: Box): Box {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
}

/** The gap between two boxes (0 where they touch or overlap). */
export function boxGap(a: Box, b: Box): number {
  return Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1))
}

/** The signed axis gap between two boxes (negative where they overlap), as the rings' audit measures it. */
function axisGap(a: Box, b: Box): number {
  return Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1)
}

/**
 * Whether a badge at `box` reads as its own by nearness (IN-yoga §13.2): every graha token its clause does not name,
 * and every badge drawn as another graha's that its clause does not name, lies farther from it than its anchor.
 */
function readsNear(box: Box, anchorGap: number, b: Pick<BadgeSpec, 'names'>, grahas: readonly (Box & { id: string })[], placed: readonly AuditBadge[]): boolean {
  for (const g of grahas) if (!b.names.includes(g.id) && boxGap(box, g) <= anchorGap) return false
  for (const p of placed) if (p.subject !== null && !b.names.includes(p.subject) && boxGap(box, p) <= anchorGap) return false
  return true
}

/** Whether a badge at `box` leaves every badge placed before it that reads by nearness still reading as its own. */
function keepsReading(box: Box, b: Pick<BadgeSpec, 'subject'>, placed: readonly AuditBadge[]): boolean {
  return placed.every((p) => p.leader !== null || b.subject === null || p.names.includes(b.subject) || boxGap(p, box) > boxGap(p, p.anchor))
}

/**
 * How far inside a badge's ends its leader's foot stands at least (IN-yoga §13.2): past the outline's rounded corner
 * (BADGE_RX) by a pixel, so the leader meets the outline's straight run, never its corner or its extreme end.
 */
export const LEADER_FOOT = BADGE_RX + 1

/** Whether a leader stands vertical (down or up from its badge) rather than across. */
export function leaderDown(l: Leader): boolean {
  return l.x1 === l.x2 && l.y1 !== l.y2
}

/**
 * The leader from a badge at `box` to its graha's mark (IN-yoga §13.2): down or up where they share LEADER_SHORT of the
 * mark's width each side and LEADER_FOOT of the badge's (at the mark's centre where the badge spans it), across where
 * they share height so; crisp on the device grid inside that range (its 1 px centred on a device pixel at DPR 1, on a
 * boundary between two at DPR 2); null where they share neither or stand too close for a leader of LEADER_MIN.
 */
function leaderTo(box: Box, mark: Box, dpr: number): Leader | null {
  // the centre of a 1 px rule on the device grid nearest `v` inside [a, b] (a device pixel's centre where the rule is an
  // odd count of device pixels wide, DPR 1; a boundary between two where it is even, DPR 2), or null where none is
  const off = (Math.round(dpr) % 2) / 2
  const mid = (v: number, a: number, b: number): number | null => {
    for (const k of [Math.floor(v * dpr), Math.floor(v * dpr) + 1, Math.floor(v * dpr) - 1]) {
      const m = (k + off) / dpr
      if (m >= a - 1e-9 && m <= b + 1e-9) return m
    }
    return null
  }
  const x0 = Math.max(box.x0 + LEADER_FOOT, mark.x0 + LEADER_SHORT)
  const x1 = Math.min(box.x1 - LEADER_FOOT, mark.x1 - LEADER_SHORT)
  const x = x1 >= x0 ? mid(Math.min(Math.max((mark.x0 + mark.x1) / 2, x0), x1), x0, x1) : null
  if (x !== null) {
    if (box.y1 + LEADER_MIN + LEADER_SHORT <= mark.y0) return { x1: x, y1: box.y1, x2: x, y2: mark.y0 - LEADER_SHORT }
    if (mark.y1 + LEADER_MIN + LEADER_SHORT <= box.y0) return { x1: x, y1: box.y0, x2: x, y2: mark.y1 + LEADER_SHORT }
  }
  const y0 = Math.max(box.y0 + LEADER_FOOT, mark.y0 + LEADER_SHORT)
  const y1 = Math.min(box.y1 - LEADER_FOOT, mark.y1 - LEADER_SHORT)
  const y = y1 >= y0 ? mid(Math.min(Math.max((mark.y0 + mark.y1) / 2, y0), y1), y0, y1) : null
  if (y !== null) {
    if (box.x1 + LEADER_MIN + LEADER_SHORT <= mark.x0) return { x1: box.x1, y1: y, x2: mark.x0 - LEADER_SHORT, y2: y }
    if (mark.x1 + LEADER_MIN + LEADER_SHORT <= box.x0) return { x1: box.x0, y1: y, x2: mark.x1 + LEADER_SHORT, y2: y }
  }
  return null
}

/**
 * The graha a led badge stands centred on (IN-yoga §13.2), or null: a token of its cell its clause does not name whose
 * span across the leader (its ink's x span under a vertical leader, its y span beside a horizontal one) holds the
 * badge's centre and which stands at least as near the badge as the badge's own graha's ink. Such a badge reads as that
 * graha's, its leader the only tie to its own.
 */
function centredOn(box: Box, leader: Leader, anchor: Box, names: readonly string[], grahas: readonly (Box & { id: string })[]): string | null {
  const down = leaderDown(leader)
  const c = down ? (box.x0 + box.x1) / 2 : (box.y0 + box.y1) / 2
  const own = boxGap(box, anchor)
  const g = grahas.find((t) => !names.includes(t.id) && (down ? t.x0 <= c && c <= t.x1 : t.y0 <= c && c <= t.y1) && boxGap(box, t) <= own)
  return g?.id ?? null
}

/**
 * The graha a badge without a leader stands centred on rather than its own (IN-yoga §13.2), or null, measured on its
 * drawn box: null where its centre lies in its own mark's span (`mark`: its graha's ink, ring and chip, or the bhāva's
 * number; over or under it the x span, beside it the y span), or nearer its anchor's centre than the centre of every
 * token its clause does not name; else the nearest such token. Box gaps alone let a wide badge whose end came near its
 * own graha stand centred over another (Delhi 1962 North at 1440: the Moon's `7 from As` over the Sun's ink).
 */
function centredElsewhere(box: Box, mark: Box, anchor: Box, names: readonly string[], grahas: readonly (Box & { id: string })[]): string | null {
  const cx = (box.x0 + box.x1) / 2
  const cy = (box.y0 + box.y1) / 2
  if ((mark.x0 <= cx && cx <= mark.x1) || (mark.y0 <= cy && cy <= mark.y1)) return null
  const dist = (b: Box): number => Math.hypot((b.x0 + b.x1) / 2 - cx, (b.y0 + b.y1) / 2 - cy)
  const own = dist(anchor)
  const near = grahas.filter((g) => !names.includes(g.id) && dist(g) <= own).sort((a, b) => dist(a) - dist(b))
  return near[0]?.id ?? null
}

/** Whether a led badge's centre lies inside its own graha's mark span across the leader (IN-yoga §13.2). */
function centredOver(box: Box, leader: Leader, mark: Box): boolean {
  if (leaderDown(leader)) {
    const c = (box.x0 + box.x1) / 2
    return mark.x0 <= c && c <= mark.x1
  }
  const c = (box.y0 + box.y1) / 2
  return mark.y0 <= c && c <= mark.y1
}

/**
 * The room a badge may stand in (IN-yoga §13.2): the cell's whole crowded room where it has one (South's whole cell, its
 * furniture boxed; East's shared triangle), LINE_CLEAR in from its lines, else the packing region. A badge is a mark,
 * not a row of tokens, so it may stand beside a piece of furniture that keeps a band of its own from the rows: where the
 * cell gives its furniture's own boxes (`furniture`: East's square cells, whose packing reserves the band from their
 * furniture to the cell's foot), the badge keeps clear of those boxes alone.
 */
function badgeRoom(r: PackRegion, furniture?: readonly AvoidBox[]): PackRegion {
  const d = r.dense
  const room = d ? { ...r, poly: d.poly, anchor: d.anchor, inset: Math.max(r.inset, LINE_CLEAR), ymin: d.ymin + LINE_CLEAR, ymax: d.ymax - LINE_CLEAR, avoid: d.avoid } : r
  return furniture ? { ...room, avoid: furniture } : room
}

/** Where a badge's search may stand it: the ink to keep clear of, and what it must read as. */
interface BadgeRoom {
  region: PackRegion
  cell: Poly
  /** Every token's mark (ink, ring, chip) of the cell and the badges and leaders placed before it. */
  obstacles: readonly Box[]
  /** Its graha's mark, which a leader may point to; null for a badge by its bhāva's number (no leader). */
  mark: Box | null
  anchor: Box
  grahas: readonly (Box & { id: string })[]
  /** Every token's ink in the cell: the rows a badge beside them stands on (`onRows`). */
  rows: readonly Box[]
  placed: readonly AuditBadge[]
}

/**
 * Place one badge in its cell (IN-yoga §13.2): in the cell's region (the packing room, its lines' inset kept), clear by
 * BADGE_CLEAR of every token's ring place and ink, of the furniture and of the badges and leaders placed before it;
 * LINE_CLEAR from the cell's lines; on the rows it stands beside (`onRows`: centred on a token row's ink within half the
 * search's step, so on the nearest place to that centre, and on the top of a badge beside it). Each row's free spans are tried at the place centred on the anchor and at each place
 * just past a token or badge it must not read as. A place reads as its own by nearness, or by a leader to its graha's
 * mark that keeps BADGE_CLEAR of every other mark, meets the badge LEADER_FOOT or more from its ends, leaves it not
 * centred on a graha its clause does not name and stands it centred over its graha's mark; a place by nearness stands it
 * centred as its own (`centredElsewhere` null). Then the place nearest its anchor by the gap between the boxes, one that
 * reads by nearness before one that needs a leader, the nearer row, the nearer across. Null when no place is left: the
 * clause is listed in words (§13.3).
 */
function placeBadge(b: Pick<BadgeSpec, 'subject' | 'names'>, w: number, room: BadgeRoom, dpr: number): { box: Box; leader: Leader | null } | null {
  const { region, cell, obstacles, mark, anchor, grahas, rows, placed } = room
  const h = BADGE_H
  const bare: PackRegion = { ...region, avoid: [] }
  const acx = (anchor.x0 + anchor.x1) / 2
  const acy = (anchor.y0 + anchor.y1) / 2
  // the box on whole device pixels, so its 1 px outline is crisp
  const step = Math.max(BADGE_STEP, 1 / dpr)
  const grid = (v: number, f: (u: number) => number): number => f(v * dpr) / dpr
  const others = mark ? obstacles.filter((o) => o !== mark) : obstacles
  const clear = (l: Leader): boolean => {
    const lb = leaderBox(l)
    return others.every((o) => axisGap(lb, o) >= BADGE_CLEAR - 1e-6) && region.avoid.every((a) => avoidGap(lb, a) >= BADGE_CLEAR - 1e-6)
  }
  // a place ranks by the gap, then nearness before a leader, the row and the badge's centre nearest its anchor's across
  let best: { box: Box; leader: Leader | null; gap: number; dy: number; dx: number } | null = null
  const better = (gap: number, led: boolean, dy: number, dx: number): boolean => {
    if (!best) return true
    if (Math.abs(gap - best.gap) > 1e-9) return gap < best.gap
    if (led !== (best.leader !== null)) return !led
    if (Math.abs(dy - best.dy) > 1e-9) return dy < best.dy
    return dx < best.dx - 1e-9
  }
  // the places across a free span: the one centred on its anchor, and each just past a token or badge it must not read
  // as (the nearest place that clears it), on whole device pixels
  const rivals = [...grahas.filter((g) => !b.names.includes(g.id)), ...placed.filter((p) => p.subject !== null && !b.names.includes(p.subject))]
  const across = (lo: number, hi: number): number[] => {
    const xs = [grid(acx - w / 2, Math.round), ...rivals.flatMap((g) => [grid(g.x1 + 1e-6, Math.ceil) + step, grid(g.x0 - w - 1e-6, Math.floor) - step])]
    return [...new Set(xs.map((x) => Math.min(Math.max(x, lo), hi)))]
  }
  for (let y0 = grid(region.ymin, Math.ceil); y0 + h <= region.ymax + 1e-9; y0 += step) {
    const iv = bandInterval(bare, y0, y0 + h, 0)
    if (!iv) continue
    // the free spans of the row: the room's chord less every obstacle (grown by BADGE_CLEAR) and the furniture
    let spans: [number, number][] = [[iv[0], iv[1]]]
    const cut = (x0: number, x1: number): void => {
      spans = spans.flatMap(([l, r]): [number, number][] => (x1 <= l || x0 >= r ? [[l, r]] : [...(x0 > l ? [[l, x0] as [number, number]] : []), ...(x1 < r ? [[x1, r] as [number, number]] : [])]))
    }
    for (const o of obstacles) if (o.y1 + BADGE_CLEAR > y0 && o.y0 - BADGE_CLEAR < y0 + h) cut(o.x0 - BADGE_CLEAR, o.x1 + BADGE_CLEAR)
    for (const a of region.avoid) {
      const sp = avoidSpan(a, y0 - BADGE_CLEAR, y0 + h + BADGE_CLEAR)
      if (sp) cut(sp[0] - BADGE_CLEAR, sp[1] + BADGE_CLEAR)
    }
    for (const [l, r] of spans) {
      const lo = grid(l, Math.ceil)
      const hi = grid(r - w, Math.floor)
      if (hi < lo) continue
      for (const x0 of across(lo, hi)) {
        const box = { x0, y0, x1: x0 + w, y1: y0 + h }
        const gap = boxGap(box, anchor)
        const dy = Math.abs(y0 + h / 2 - acy)
        const dx = Math.abs(x0 + w / 2 - acx)
        if (!better(gap, false, dy, dx)) continue
        if (numClearance(cell, x0 + w / 2, y0 + h / 2, w / 2, h / 2, 0) < LINE_CLEAR + 0.01) continue
        if (region.avoid.some((a) => avoidGap(box, a) < BADGE_CLEAR - 1e-6)) continue
        if (!onRows(box, rows, placed, step / 2)) continue
        if (!keepsReading(box, b, placed)) continue
        if (readsNear(box, gap, b, grahas, placed) && centredElsewhere(box, mark ?? anchor, anchor, b.names, grahas) === null) {
          best = { box, leader: null, gap, dy, dx }
          continue
        }
        const leader = mark ? leaderTo(box, mark, dpr) : null
        if (!leader || !mark || !centredOver(box, leader, mark)) continue
        if (better(gap, true, dy, dx) && clear(leader) && centredOn(box, leader, anchor, b.names, grahas) === null) best = { box, leader, gap, dy, dx }
      }
    }
  }
  return best ? { box: best.box, leader: best.leader } : null
}

export interface CentreCaption {
  key: string
  iast: string
  deva: string | null
  lagna: string
  /** A shorter lagna line for an East centre too narrow for `lagna` at 0.85 × (`Lagna Aq` for `Lagna = Moon Aq`). */
  lagnaShort?: string
}

/** The centre caption's lagna line: 11 px, 500 (chart.css `.ctr-l`). */
const CTR_L = 11
/**
 * East's centre name: 12 px in the display face (SCOPE I4: never the prototype's 11.5), its Devanagari 11 px, 5 px
 * after it, as South sets the pair at 13 / 11 in its wider centre.
 */
export const CTR_NAME_EAST = 12
const CTR_DEVA = 11
const CTR_DEVA_DX = 5

/** A run's advance in a centre face (`SceneOptions.faceW`). */
export type FaceWidth = (text: string, size: number, face: 'display' | 'deva') => number

/**
 * A centre run's advance where no face is measured (unit tests): 0.62 em a code point, wider than Source Serif 4 sets
 * IAST (a precomposed `ā` is one code point, a decomposed one two) and than Noto Sans Devanagari sets a word (its
 * vowel signs are code points of their own), so a pair is never given room it would not have.
 */
export const faceWidthFallback: FaceWidth = (text, size) => 0.62 * size * [...text].length

/** South's centre name: 13 px in the display face, its Devanagari 11 px (the prototype's `.ctr-name`). */
export const CTR_NAME_SOUTH = 13

/**
 * The centre name in a centre `room` px wide, at `size` (East 12, South 13; the review's East `Rāśi` without `राशि`):
 * the IAST and Devanagari pair where both fit at their sizes; else the IAST alone (the chart's heading carries the
 * pair); else the IAST a whole type step smaller that fits (DESIGN §2.2 steps: never a 11.5 / 12.5 stray), never under
 * `minFont`; else none (`Dvādaśa-dvādaśāṃśa` in East's 80 px square at s = 266 ran across its lines: the chart key
 * above it names the chart). Text never crosses a line.
 */
export function fitCentreName(c: Pick<CentreCaption, 'iast' | 'deva'>, room: number, size: number, minFont: number, fw: FaceWidth): { size: number; deva: boolean } | null {
  if (!c.iast) return null
  const w = fw(c.iast, size, 'display')
  if (c.deva && w + CTR_DEVA_DX + fw(c.deva, CTR_DEVA, 'deva') <= room) return { size, deva: true }
  for (let at = size; at >= minFont; at--) if (fw(c.iast, at, 'display') <= room) return { size: at, deva: false }
  return null
}
/** Ground between the East centre's lagna line and the square's lines: 4 px, plus the line's half width. */
const CTR_INSET = 4.5

/**
 * East's lagna line in a centre square `room` px wide: at 11 px where it fits, else a whole type step smaller that
 * fits, down to 0.85 × (never under the minimum chart font: with the 10 px floor, 10 px), each width measured at its
 * own size; else the short line likewise (issue U2-qa2-18: `Lagna = Moon Aq` is 92 px at 11 px; the square holds 81 at
 * s = 270). Whole steps only (DESIGN §2.2, SCOPE I4; issue U2-q1): the line had been scaled in quarter pixels, so the
 * e2e chart's D9 `Lagna Vi 17°46′` (84.5 px at 11) was set at 10.5 px beside the D1's 11 px line at the 1280 workspace.
 */
export function fitCentreLagna(c: Pick<CentreCaption, 'lagna' | 'lagnaShort'>, room: number, minFont: number, tw: TextWidth): { text: string; size: number } {
  const floor = Math.ceil(Math.max(minFont, 0.85 * CTR_L))
  for (const text of [c.lagna, c.lagnaShort ?? c.lagna]) {
    for (let at = CTR_L; at >= floor; at--) if (tw(text, at, 500) <= room) return { text, size: at }
  }
  return { text: c.lagnaShort ?? c.lagna, size: floor }
}

/**
 * The centre caption's Lagna line (`Lagna Sc 2°44′`), centred on `x`, its advance noted where the style measures it
 * (East fits it to its centre square: `measured`). Under an unknown time (`varies`: the engine leaves the lagna open)
 * it carries the shared varies mark (W14, W16), as a token of an open sign does: grey (`vy`) over a dotted rule of
 * whole dashes under its value (the sign and degree, after `Lagna `), at `avRuleDepth` under that ink, so the working
 * moment's lagna never reads as the birth's by its grey alone.
 */
function ctrLagna(text: string, x: number, y: number, size: number, varies: boolean, measured: boolean, tw: TextWidth, ink: InkOf, dpr: number): SceneText {
  const t: SceneText = { x, y, text, cls: varies ? 'ctr-l vy' : 'ctr-l', size, anchor: 'middle', ...(measured ? { w: tw(text, size, 500) } : {}) }
  const parts = /^(\S+ )(.+)$/.exec(text)
  if (!varies || !parts) return t
  // the value's start from the line's end: the measure drops a text's trailing space, so `Lagna ` would measure `Lagna`
  // and start the rule a word space early, under the space before the value
  const w = t.w ?? tw(text, size, 500)
  const hi = x + w / 2
  const lo = hi - tw(parts[2]!, size, 500)
  const g = ink(parts[2]!, size, 500)
  const dash = wholeDashes(lo + g.lsb, hi - g.rsb, lo, hi, DOT_RULE, dpr)
  return { ...t, vu: { ...dash, y: y + avRuleDepth(g, dpr) } }
}

export interface SceneOptions {
  style: ChartStyle
  s: number
  /**
   * The drawing's height edge where it is not `s`: a double varga tile drawn to its span's rectangle (issue U2-q2-3:
   * a square left 5 to 21 px of the span's width or height undrawn, off its neighbours' frame lines). Every proportion
   * of the style runs on its own axis (North's diamonds, South's 4 × 4 cells, East's 3 × 3 with the corners split on
   * their diagonals); the size class, the insets and every type size follow the shorter edge.
   */
  sh?: number
  pad: number
  dpr: number
  dark: boolean
  set: ChartTokenSet
  focus: FocusFlags
  /**
   * The figure overlay (docs/spec/redesign/IN-yoga.md §2): the ids of the natal tokens shown ringed (a yoga's
   * participants). Given (even empty), `focus.sel` draws no pill, the chart packs at `ringClass` in `ringRoom` (a cell
   * that room cannot hold whole as the plain chart packs it), and every ring-able token (a natal graha's, never As's)
   * carries its ring (`ringPill`, RING_PAD round its ink), shown where it is in this set: a token's ring is the same
   * whichever set rings it, and two rings never touch. Absent: no figure.
   */
  ring?: ReadonlySet<string>
  /**
   * The figure's marks (IN-yoga §13): lit, dashed and dotted bhāvas, hatched (veto) bhāvas and badges, by bhāva number.
   * Only with `ring`. They never move a token: the packing does not read them, and each badge is placed in the room
   * the packed cell leaves (`placeBadge`).
   */
  marks?: FigureMarks
  /** Extra hatched signs 1..12 (e.g. rāśi-dṛṣṭi targets from a table row). */
  extraHatch: readonly number[]
  /** Signs 1..12 lit like the focus bhāva (inspector Related chips, kārakāṃśa). */
  lit: readonly number[]
  /** Per sign 1..12, the grahas whose dṛṣṭi falls on it (the CSS hover hatch); empty when aspects are off. */
  hoverHatch: ReadonlyMap<number, readonly string[]>
  kbdSign: number | null
  southVariant: SouthVariant
  southLagnaMarker: 'corner-slash' | 'full-diagonal' | 'text-only'
  /** `fixedSign.showSignLabels`: the South and East sign abbreviations beside the bhāva numbers. */
  signLabels: boolean
  /** The frame around the chart (`east.frame` for East; always on in North and South). */
  frame: boolean
  lagnaLordUnderline: boolean
  moonRing: boolean
  /** South / East centre caption; null draws none (always none in XS). */
  centre: CentreCaption | null
  detailCap: Detail
  /** The natal tokens' order inside a cell (ChartView's `cellOrder`); a transit band keeps `ChartTokenSet.transitOrder`. */
  order: 'longitude' | 'canonical'
  markerLetters: { R: string; C: string }
  degText: (deg: number | null, d: Detail) => string
  signAbbr: (sign: number) => string
  numeral: (n: number) => string
  /** AV chart form: one number per sign index 0..11; tokens are not drawn. */
  numbers: readonly number[] | null
  /**
   * Unknown birth time (W14): per sign index 0..11, whether the engine leaves that sign's number open (its own key,
   * `ashtakavarga.sav.<s>` or `ashtakavarga.bav.<P>.<s>`; model/ashtakavarga `avMarks`). An open number carries the
   * shared varies mark (`SceneAvNumber.vu`); absent or false: drawn plain.
   */
  numbersVaries?: readonly boolean[] | null
  bands: ((n: number) => 'A' | 'B' | 'C') | null
  tw: TextWidth
  /**
   * Ink of a text run (sidebearings, height above and depth below the baseline), measured on the drawn face in the app
   * (ChartView, Chromium's text metrics); absent: `fallbackInk`, from the faces' measured proportions.
   */
  ink?: InkOf
  /**
   * The advance of a centre-name run in its own face (chart.css `.ctr-name`: the display face; `.ctr-deva`: the
   * Devanagari face), measured in the app (ChartView); absent: `faceWidthFallback`, never narrower than the faces set.
   */
  faceW?: FaceWidth
  packLog?: PackLogEntry[]
  /**
   * The least edge this chart may be drawn at (a varga tile's 202, U2.md §6): a smaller edge is reported by verify()
   * by name (`below the tile floor`), never left to surface as a "+n" chip in a crowded cell.
   */
  floor?: number
}

/** Ink of a text run: its left and right sidebearings, its height above and depth below the baseline, CSS px. */
export interface Ink {
  lsb: number
  rsb: number
  top: number
  foot: number
}

export type InkOf = (text: string, size: number, weight: 400 | 500 | 600) => Ink

/**
 * The ink of a run from the faces' proportions (measured in Chromium on the bundled faces at 600): Inter's cap height
 * 0.737 em with overshoot and a 0.011 em foot; Devanagari's headline 0.632 em, 0.896 with a sign above it (i, ī, e, ai,
 * o, au, anusvāra, candrabindu, reph); a hanging sign or descender HANG_DESC. Sidebearings are taken as none. Every
 * chart run is upright: only the upright Inter is bundled, so a transit token is not italic (issue U2-qa2-13).
 */
export function fallbackInk(text: string, size: number): Ink {
  const deva = isDevanagariRun(text)
  const above = /[\u0900-\u0902\u093f\u0940\u0945-\u0948\u0949-\u094c]|\u0930\u094d/.test(text)
  const top = deva ? (above ? 0.9 : 0.64) : 0.74
  return { lsb: 0, rsb: 0, top: top * size, foot: (hangsBelow(text) ? HANG_DESC : 0.015) * size }
}

// ---------------------------------------------------------------------------------------------------
// Numeral clearance (DESIGN §4.2 `clearNumeral`)
// ---------------------------------------------------------------------------------------------------

/**
 * A numeral's ink (or the Moon ring's) from the centre of every line of its cell: 2 px, so the hover's 2 px line (ink 1
 * px each side) leaves 1 px of ground (issue U2-cq2: at 1.5 the hover outline stubbed into the North numerals).
 */
export const NUM_CLEAR = 2
/**
 * What the Moon ring adds to its radius for its clearance: half its own 1 px stroke and half the cell line's, so its ink
 * clears the line's ink by NUM_CLEAR (2.5 px from the line's centre, 1.5 from a hovered line's ink; it read 1.37 at S,
 * issue U2-qa1-10).
 */
export const RING_INK = 1

/** Smallest inward distance from the numeral's ink (box corners, or the ring) to any edge of its convex cell. */
export function numClearance(poly: Poly, x: number, y: number, hw: number, hh: number, ringR: number): number {
  const cx = poly.reduce((t, p) => t + p[0], 0) / poly.length
  const cy = poly.reduce((t, p) => t + p[1], 0) / poly.length
  const inward = (a: Pt, b: Pt, px: number, py: number): number => {
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const L = Math.hypot(ex, ey) || 1
    const sg = Math.sign(ex * (cy - a[1]) - ey * (cx - a[0]))
    return (sg * (ex * (py - a[1]) - ey * (px - a[0]))) / L
  }
  const pts: Pt[] = ringR
    ? [[x, y]]
    : [
        [x - hw, y - hh],
        [x + hw, y - hh],
        [x - hw, y + hh],
        [x + hw, y + hh],
      ]
  let m = Infinity
  for (let i = 0; i < poly.length; i++) for (const [px, py] of pts) m = Math.min(m, inward(poly[i] as Pt, poly[(i + 1) % poly.length] as Pt, px, py))
  return ringR ? m - ringR : m
}

/**
 * Smallest inward distance from a rounded rectangle (centre, half extents, corner radius) to the edges of its convex cell:
 * its support along each edge's inward normal, the corners' arcs included (a 3.5 px corner reaches 1.45 px less far
 * toward a 45° line than the square corner would).
 */
export function roundRectClearance(poly: Poly, cx: number, cy: number, hw: number, hh: number, rx: number): number {
  const gx = poly.reduce((t, p) => t + p[0], 0) / poly.length
  const gy = poly.reduce((t, p) => t + p[1], 0) / poly.length
  const r = Math.min(rx, hw, hh)
  let m = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Pt
    const b = poly[(i + 1) % poly.length] as Pt
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const L = Math.hypot(ex, ey) || 1
    // the inward unit normal (towards the cell's centroid)
    let nx = -ey / L
    let ny = ex / L
    if (nx * (gx - a[0]) + ny * (gy - a[1]) < 0) {
      nx = -nx
      ny = -ny
    }
    const d = nx * (cx - a[0]) + ny * (cy - a[1])
    const support = Math.abs(nx) * (hw - r) + Math.abs(ny) * (hh - r) + r
    m = Math.min(m, d - support)
  }
  return m
}

/**
 * The dotted rule a North numeral carries on an open lagna (`numRule`), as `clearNumeral` reserves it: its centre `dy`
 * under the numeral's centre and its half-length `hw` (at most the numeral's half advance).
 */
export interface NumeralRule {
  dy: number
  hw: number
}

/**
 * Push a numeral away from its nearest cell vertex until its box (or ring) clears every edge by NUM_CLEAR, and the
 * dotted rule under it (`rule`, an open lagna's numeral: U2 §5 deviation 8) by the same.
 */
export function clearNumeral(poly: Poly, nx: number, ny: number, hw: number, hh: number, ringR: number, rule: NumeralRule | null = null): Pt {
  const V = poly.reduce((b, p) => (Math.hypot(p[0] - nx, p[1] - ny) < Math.hypot(b[0] - nx, b[1] - ny) ? p : b))
  const d0 = Math.hypot(nx - V[0], ny - V[1]) || 1
  const ux = (nx - V[0]) / d0
  const uy = (ny - V[1]) / d0
  const clear = (x: number, y: number): number => Math.min(numClearance(poly, x, y, hw, hh, ringR), rule ? numClearance(poly, x, y + rule.dy, rule.hw, 0.5, 0) : Infinity)
  let best: Pt = [nx, ny]
  let bc = clear(nx, ny)
  for (let d = d0; bc < NUM_CLEAR && d < d0 + 40; d += 0.25) {
    const x = V[0] + ux * d
    const y = V[1] + uy * d
    const c = clear(x, y)
    if (c > bc) {
      bc = c
      best = [x, y]
    }
  }
  return best
}

/**
 * The shared varies mark's dotted rule under a drawn number counted from an open lagna (U2 §5 deviation 8, ruling C17:
 * North's sign numeral, South's and East's bhāva number, the tail of East's `Sg 1`): whole dashes of DOT_RULE under
 * the number's ink inside its advance, at `avRuleDepth` under its baseline.
 */
function numRule(t: SceneText, tw: TextWidth, ink: InkOf, dpr: number): { x1: number; x2: number; y: number } {
  const num = t.tail ? t.tail.text : t.text
  const size = t.tail?.size ?? t.size
  const wNum = tw(num, size, 400)
  const all = t.tail ? (t.w ?? tw(t.text, t.size, 400)) + t.tail.dx + wNum : (t.w ?? wNum)
  const left = t.anchor === 'start' ? t.x : t.anchor === 'middle' ? t.x - all / 2 : t.x - all
  const lo = left + all - wNum
  const g = ink(num, size, 400)
  return { ...wholeDashes(lo + g.lsb, lo + wNum - g.rsb, lo, lo + wNum, DOT_RULE, dpr), y: t.y + avRuleDepth(g, dpr) }
}

/** The most a marked bhāva number rises inside its furniture box, and the ground it keeps under the box's top. */
export const NUM_RISE_MAX = 2
const NUM_RISE_KEEP = 1.5

/**
 * South's and East's bhāva number on an open lagna (U2 §5 deviation 8, ruling C17) with its rule (`numRule`), at no
 * room: its furniture box is the one an unmarked chart reserves (`boxTop`, that box's top; the rule lies inside its
 * foot), and the run rises inside it, a device pixel at a time and by NUM_RISE_MAX at most (keeping NUM_RISE_KEEP under
 * the box's top), by the least that keeps the rule's ink NUM_CLEAR from its cell's lines, never bringing its own ink
 * nearer them than NUM_CLEAR (or than it stood). Where no rise does, the one that clears the rule most (verify() then
 * names it).
 */
function numVaries(t: SceneText, poly: Poly, boxTop: number, tw: TextWidth, ink: InkOf, dpr: number): SceneText {
  const r = numRule(t, tw, ink, dpr)
  const inkAt = (up: number): number => {
    const b = textInkBox({ ...t, y: t.y - up }, 400, tw, ink)
    return numClearance(poly, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, 0)
  }
  const ruleAt = (up: number): number => numClearance(poly, (r.x1 + r.x2) / 2, r.y - up, (r.x2 - r.x1) / 2, 0.5, 0)
  const inkFloor = Math.min(NUM_CLEAR, inkAt(0))
  const step = 1 / Math.max(1, dpr)
  const most = Math.min(NUM_RISE_MAX, textInkBox(t, 400, tw, ink).y0 - boxTop - NUM_RISE_KEEP)
  let rise = 0
  let best = -Infinity
  for (let up = 0; up <= most + 1e-9; up += step) {
    if (inkAt(up) < inkFloor - 1e-9) break
    const c = ruleAt(up)
    if (c > best + 1e-9) {
      best = c
      rise = up
    }
    if (c >= NUM_CLEAR - 1e-9) break
  }
  return { ...t, y: t.y - rise, vu: { ...r, y: r.y - rise } }
}

// ---------------------------------------------------------------------------------------------------
// Rows → drawn tokens (DESIGN §4.4 "Rendering a row", §4.5 boxes)
// ---------------------------------------------------------------------------------------------------

/** Shape-only dignity mark (neutral ink, never red/green): h = 0.66 ab, top = base − 0.72 ab, centred 3 px in. */
export function arrowPath(x: number, base: number, dir: 'up' | 'down', ab: number): string {
  const h = ab * 0.66
  const top = base - ab * 0.72
  const cx = x + ARROW_W / 2
  return dir === 'up'
    ? `M${r2(cx)} ${r2(top + h)}V${r2(top)}M${r2(cx - 2.3)} ${r2(top + 2.4)}L${r2(cx)} ${r2(top)}L${r2(cx + 2.3)} ${r2(top + 2.4)}`
    : `M${r2(cx)} ${r2(top)}V${r2(top + h)}M${r2(cx - 2.3)} ${r2(top + h - 2.4)}L${r2(cx)} ${r2(top + h)}L${r2(cx + 2.3)} ${r2(top + h - 2.4)}`
}

interface TokenMeta {
  t: ChartToken
  sel: boolean
  dim: boolean
}

/**
 * Where the dotted "varies" underline runs: 1.5 px under the baseline, inside the glyph's foot (0.24 ab ≥ 2.4 px), for an
 * abbreviation that does not hang below the line, so it costs no row pitch; under one that does (`Vy`, the Devanagari
 * `गु` whose u sign hangs below the line) it takes the rule's slot under that ink (`ruleY`), which the packer reserves.
 * In a row that holds a rule (the lagna lord's, or such a slotted underline) every underline takes the row's slot, so
 * two dotted lines of one row never sit 1 px apart (issue U2-qa2-14).
 */
export const VU_Y = 1.5

/**
 * An abbreviation whose ink hangs below the baseline: a Latin descender (g j p q y) or a Devanagari sign drawn under its
 * letter (u, ū, vocalic ṛ, nukta). `चं`, `रा`, `के` sit on the line; `गु`, `बु`, `शु`, `सू`, `बृ` hang (HANG_DESC).
 */
export function hangsBelow(text: string): boolean {
  return /[gjpqy]|\u0941|\u0942|\u0943|\u093c/.test(text)
}

/** Least ink between a rule and the glyph above it (verify(): the rule under a hanging glyph must not strike it). */
export const RULE_GLYPH_MIN = 0.75

/**
 * A lagna-lord rule (or a rule-slot underline) beside North's lagna bars: within LAGNA_RUN_H of them it keeps LAGNA_RUN_V
 * of ink above or below their height, so the two saffron strokes never line up as one run (issue U2-cq2: Mo's rule 1 px
 * off the lower bar's height and 8.5 px from its end read as one dashed line through the diagonal; issue U2-w2r-5: the
 * 4 px the packer once fell back to, where a crowded cell could not keep 16, left e2e North D2's Mo rule running into
 * the bars). The packer and verify() hold both everywhere; a cell that cannot is not whole (`drawsWhole`), so a varga
 * tile takes the double tile instead.
 */
export const LAGNA_RUN_V = 2
export const LAGNA_RUN_H = 16

/** The superscript run's ink box: its advance less the trailing tracking, from its baseline up to the cap. */
function supBox(mk: NonNullable<SceneToken['mk']>): Box {
  return { x0: mk.x, y0: mk.y - SUP_CAP * mk.size, x1: mk.x + mk.w - mk.ls, y1: mk.y }
}

interface RowContext {
  /** The cell's sign (a chip carries it: hover, the keyboard and the popover find the chip's house by it). */
  sign: number
  anchorX: number
  lagnaLord: boolean
  /** The lagna is open (unknown time): the lagna lord's rule is drawn dotted. */
  lagnaVaries: boolean
  dark: boolean
  dpr: number
  tw: TextWidth
  ink: InkOf
  meta: ReadonlyMap<string, TokenMeta>
  /** The marker letters (R, C) in the chart's script: a run is split into them to grey an open letter alone. */
  letters: { R: string; C: string }
}

function renderRows(L: PackLayout, z: SizeClass, o: RowContext, out: SceneToken[], region: AuditRegion): void {
  for (const row of L.rows) {
    // centred on the anchor, a whole-pixel start inside the packed interval (the packer judges a row's rules here too)
    let x = rowStart(o.anchorX, row.iv, rowWidth(row.items))
    const base = snapBase(row.y0 + L.row / 2 + BASE_K * z.ab, o.dpr)
    // every rule of a row runs on one line (issue U2-qa2-14): where the row holds a rule (the lagna lord's, or a
    // "varies" underline in the rule's slot under a hanging abbreviation), its other "varies" underlines take that slot
    // too, never the glyph's foot 1 px higher. The packer reserves the deepest slot of the cell, so nothing moves.
    let slot: number | null = null
    for (const it of row.items) if (it.t.kind !== 'more' && ((it.t.ll && o.lagnaLord) || it.t.vu)) slot = Math.max(slot ?? -Infinity, ruleY(it.t, z))
    for (const it of row.items) {
      const pt = it.t
      if (pt.kind === 'more') {
        const box = { x0: x, y0: base - z.ab * 0.82, x1: x + it.w, y1: base + z.ab * 0.28 }
        const chip = { x, y: base - z.ab * 0.82, w: it.w, h: z.ab * 1.1, rx: z.ab * 0.55, hidden: pt.hidden ?? [] }
        const ink = { x0: chip.x - 0.5, y0: chip.y - 0.5, x1: chip.x + chip.w + 0.5, y1: chip.y + chip.h + 0.5 }
        out.push({
          id: pt.id, point: null, kind: 'more', sign: o.sign, base, box, ink,
          abbr: { x: x + it.w / 2, text: pt.abbr, size: z.chip, weight: 600, w: o.tw(pt.abbr, z.chip, 600) },
          mk: null, arrow: null, deg: null, pill: null, ll: null, vu: null, mu: [], halo: null, chip,
          as: false, sel: false, dim: false, varies: false, arrowVaries: false, mkVaries: false, degVaries: false, spoken: `${pt.hidden?.length ?? 0} more`,
        })
        region.boxes.push({ ...box, id: pt.abbr, ll: false, more: pt.hidden ?? [], ink })
        x += it.w + it.g
        continue
      }
      const m = o.meta.get(pt.id) as TokenMeta
      const x0 = x
      const f = abbrFont(pt, z)
      const wa = o.tw(pt.abbr, f.size, f.weight)
      const ga = o.ink(pt.abbr, f.size, f.weight)
      const llOn = pt.ll && o.lagnaLord
      // the rule's offset: 2.5 px, or past the ink of an abbreviation that hangs below the line (`ruleY`); the row's
      // common slot where it holds a rule
      const ry = slot ?? ruleY(pt, z)
      const glyph: Box = { x0: x + ga.lsb, y0: base - ga.top, x1: x + wa - ga.rsb, y1: base + ga.foot }
      // an open lagna (unknown time) leaves its lord open too: the rule is dotted, as is a varying lagna lord's own. A
      // solid rule spans the abbreviation's advance; a dotted one is whole dashes centred under its ink (`wholeDashes`)
      const llVaries = o.lagnaVaries || m.t.varies
      const ll = llOn ? { ...(llVaries ? wholeDashes(glyph.x0, glyph.x1, x, x + wa, LL_DOTS, o.dpr) : { x1: x, x2: x + wa }), y: snapStroke(base + ry, LL_W, o.dpr), varies: llVaries } : null
      // the dotted "varies" underline (never beside a rule), whole dashes under the abbreviation's ink: in the row's rule
      // slot where it has one (reserved by the packer: the lagna lord's, or `pt.vu` under an abbreviation that hangs below
      // the line), else inside the glyph's foot
      const vuSlot = slot !== null
      const vu = m.t.varies && !ll ? { ...wholeDashes(glyph.x0, glyph.x1, x, x + wa, DOT_RULE, o.dpr), y: snapStroke(base + (vuSlot ? ry : VU_Y), 1, o.dpr) } : null
      const ink: Box = { ...glyph }
      const grow = (b: Box): void => {
        ink.x0 = Math.min(ink.x0, b.x0)
        ink.y0 = Math.min(ink.y0, b.y0)
        ink.x1 = Math.max(ink.x1, b.x1)
        ink.y1 = Math.max(ink.y1, b.y1)
      }
      if (ll) grow({ x0: ll.x1, y0: ll.y - LL_W / 2, x1: ll.x2, y1: ll.y + LL_W / 2 })
      if (vu) grow({ x0: vu.x1, y0: vu.y - 0.5, x1: vu.x2, y1: vu.y + 0.5 })
      let xx = x + wa
      let mk: SceneToken['mk'] = null
      const parts = pt.mk ? markParts(pt.mk, m.t, o.letters) : []
      if (pt.mk) {
        const wm = o.tw(pt.mk, z.mk, 600, z.mkLs)
        // a superscript from M up, and a Devanagari run in every class (its headline clear of the token's, issue
        // U2-w2c-1); a Latin run in XS and S is raised to its token's cap line (`baselineRise`), never a superscript's
        // height, so a C never reads as the lowercase c (issue U2-qa2-2)
        mk = { x: xx + z.mkLead, y: snapBase(base - (z.superscript ? SUP_RISE * z.ab : baselineRise(z.ab, z.mk)), o.dpr), text: pt.mk, size: z.mk, ls: z.mkLs, w: wm, parts }
        const gm = o.ink(pt.mk, z.mk, 600)
        // the run's ink ends at its last glyph: the advance less the trailing tracking and that glyph's sidebearing
        grow({ x0: mk.x + gm.lsb, y0: mk.y - gm.top, x1: mk.x + wm - mk.ls - gm.rsb, y1: mk.y + gm.foot })
        xx += markerAdvance(pt.mk, z, o.tw)
      }
      let arrow: string | null = null
      let arrowInk: Box | null = null
      // the arrow's advance (its lead and ARROW_W): the room its dotted rule may take
      let arrowRoom: [number, number] = [xx, xx]
      if (pt.arrow) {
        arrow = arrowPath(xx + 1.5, base, pt.arrow, z.ab)
        // the stroked arrow: ±2.3 px about its centre, 0.66 ab tall, its 1.3 px round-capped stroke
        const acx = xx + 1.5 + ARROW_W / 2
        arrowInk = { x0: acx - 2.3 - 0.65, y0: base - z.ab * 0.72 - 0.65, x1: acx + 2.3 + 0.65, y1: base - z.ab * 0.06 + 0.65 }
        grow(arrowInk)
        arrowRoom = [xx, xx + 1.5 + ARROW_W]
        xx += 1.5 + ARROW_W
      }
      let deg: SceneToken['deg'] = null
      let degInk: Box | null = null
      const dt = L.detail !== 'none' && z.dg ? pt.degText(L.detail) : ''
      if (dt) {
        deg = { x: xx + 2.5, text: dt, size: z.dg, w: o.tw(dt, z.dg, 400) }
        const gd = o.ink(dt, z.dg, 400)
        degInk = { x0: deg.x + gd.lsb, y0: base - gd.top, x1: deg.x + deg.w - gd.rsb, y1: base + gd.foot }
        grow(degInk)
      }
      // the drawn degree, its sign fixed, open at the detail drawn (W8 / W14: `2°` all day is plain, `2°14′` is not)
      const degOpen = !m.t.varies && deg !== null && L.detail !== 'none' && m.t.degVaries[L.detail]
      // unknown time, the sign fixed: a dotted rule under each open mark (`SceneToken.mu`), as the table dots its letter.
      // A superscript run's letters take theirs under their own baseline (MU_SUP_Y, as the table's underline sits under
      // the same letter); a baseline run's (XS, S) and the arrow's run on the row's line, the slot where the row holds a rule,
      // else inside the glyph foot (VU_Y), so two dotted lines of a row never sit 1 px apart (issue U2-qa2-14). Neither
      // costs room: under a superscript the rule is inside the token's box; on the row's line it is inside the glyph
      // foot or in the slot the packer reserves for the row's rule. Apart from a lagna-lord rule on the same line by
      // MU_LL_GAP. Each is whole dashes centred under its mark's ink, inside the mark's advance (`wholeDashes`). An open
      // degree takes its rule on the row's line too, under its figures (which stand on the baseline: the rule's 1 px
      // stroke is 1 px under them, as under the arrow), inside its own advance.
      const mu: MarkRule[] = []
      const marks: { rule: Box; over: Box }[] = []
      let muInSlot = false
      if (!m.t.varies) {
        const rowY = snapStroke(base + (slot ?? VU_Y), 1, o.dpr)
        const add = (x1: number, x2: number, lo: number, hi: number, y: number, over: Box, ofDeg = false): void => {
          const from = ll && Math.abs(y - ll.y) < 1 ? Math.max(lo, ll.x2 + MU_LL_GAP) : lo
          const w = wholeDashes(Math.max(x1, from), x2, from, hi, DOT_RULE, o.dpr)
          mu.push(ofDeg ? { x1: w.x1, x2: w.x2, y, deg: true } : { x1: w.x1, x2: w.x2, y })
          const rule = { x0: w.x1, y0: y - 0.5, x1: w.x2, y1: y + 0.5 }
          marks.push({ rule, over })
          grow(rule)
          if (slot !== null && y === rowY) muInSlot = true
        }
        if (mk) for (const sp of openLetterSpans(mk, o.tw, o.ink)) add(sp.x1, sp.x2, sp.lo, sp.hi, z.superscript ? snapStroke(mk.y + MU_SUP_Y, 1, o.dpr) : rowY, sp.over)
        if (arrowInk && m.t.arrowVaries) add(arrowInk.x0, arrowInk.x1, arrowRoom[0], arrowRoom[1], rowY, arrowInk)
        if (deg && degInk && degOpen) add(degInk.x0, degInk.x1, deg.x, deg.x + deg.w, rowY, degInk, true)
      }
      const bot = Math.max((pt.hang ? HANG_DESC : 0.24) * z.ab, ll ? ll.y + LL_W / 2 - base : 0, vu ? vu.y + 0.5 - base : 0, ...mu.map((u) => u.y + 0.5 - base))
      // the box holds the token's whole ink (DESIGN §4.5): a superscript marker run rises above the glyph's 0.78 ab
      const sup = mk && z.superscript ? supBox(mk) : null
      const box = { x0, y0: Math.min(base - z.ab * 0.78, sup ? sup.y0 : Infinity), x1: x0 + it.w, y1: base + bot }
      out.push({
        id: pt.id, point: m.t.point, kind: pt.kind, sign: m.t.sign, base, box, ink,
        abbr: { x, text: pt.abbr, size: f.size, weight: f.weight, w: wa },
        mk, arrow, deg, pill: null, ll, vu, mu, halo: null, chip: null,
        as: pt.as, sel: m.sel, dim: m.dim, varies: m.t.varies, arrowVaries: m.t.arrowVaries && !m.t.varies, mkVaries: !m.t.varies && parts.length > 0 && parts.every((q) => q.vy), degVaries: degOpen, spoken: m.t.spoken,
      })
      const inSlot = !!vu && vuSlot
      const rule = ll ? { x0: ll.x1, y0: ll.y - LL_W / 2, x1: ll.x2, y1: ll.y + LL_W / 2 } : inSlot && vu ? { x0: vu.x1, y0: vu.y - 0.5, x1: vu.x2, y1: vu.y + 0.5 } : null
      // a mark rule in the row's slot is a rule of the row as the lagna lord's is (`ll`: it must clear the row below)
      region.boxes.push({ ...box, id: pt.id, ll: llOn || inSlot || muInSlot, ...(sup ? { sup } : {}), glyph, ...(rule ? { rule } : {}), ink, ...(marks.length ? { marks } : {}) })
      x = x0 + it.w + it.g
    }
  }
}

/** The focused graha's pill (DESIGN §4.5 fill and stroke): this far round its ink where the static layout has room. */
export const PILL_PAD = 4
/** The least pad a pill keeps round its ink in a crowded cell (its four pads stay equal: they shrink together). */
export const PILL_MIN = 1
/**
 * Ground the pill's stroke keeps outside it, measured from the 1 px stroke's outer edge (not its centre line): 2 px to
 * another token's ink where the static layout leaves the room; in a crowded cell no less than the ground inside it,
 * and never under PILL_CLEAR_MIN. From a cell line's centre the pill's edge keeps PILL_EDGE.
 */
export const PILL_CLEAR = 2
export const PILL_CLEAR_MIN = 0.5
export const PILL_EDGE = 1.5
/** Half the pill's 1 px accent stroke: its ink reaches this far past the rect's edge, both ways. */
export const PILL_HALF = 0.5
/** The pill's corner radius (DESIGN §4.5 rx 3.5). */
export const PILL_RX = 3.5

/**
 * The pill of the focused graha, an overlay fitted to the static layout (issues U2-qa1-11, -12, U2-qa2-4): one pad p
 * on all four sides of the token's ink (the abbreviation, its marker run, arrow, degree and rule), measured to the
 * stroke's centre line. PILL_PAD where the cell has the room, else the largest p (by ¼ px, at least PILL_MIN) that
 * keeps the stroke's outer edge PILL_CLEAR from every other token's ink and never leaves less ground outside the pill
 * than inside it (a gap g to a neighbour gives p ≤ g / 2: inner ground p − ½, outer g − p − ½), stays off the numeral
 * and furniture boxes and PILL_EDGE inside the cell (its rounded corners counted as drawn). Its edges sit on the
 * device grid, rounded so the two pads of an axis stay within a device pixel of each other and never past the room.
 * With the stroke's outer half counted, `Ke [Mo] Me` no longer fuses into one word at S.
 */
export function pillOf(ink: Box, others: readonly Box[], avoid: readonly AvoidBox[], cell: Poly, dpr: number): { x: number; y: number; w: number; h: number } {
  const gapTo = (b: Box): number => Math.max(b.x0 - ink.x1, ink.x0 - b.x1, b.y0 - ink.y1, ink.y0 - b.y1)
  let room = Infinity
  for (const b of others) {
    const g = gapTo(b)
    room = Math.min(room, Math.min(g - PILL_HALF - PILL_CLEAR, g / 2))
  }
  // the numeral and furniture boxes carry their own 2–3 px margin round the ink; a round one (the Moon ring) holds a box
  // grown by p on every side off it while p√2 stays within the ground (a corner comes nearest)
  for (const b of avoid) room = Math.min(room, b.circle ? avoidGap(ink, b) / Math.SQRT2 : gapTo(b))
  const d = Math.max(1, dpr)
  const axis = (a0: number, a1: number, p: number): [number, number] => {
    let best: [number, number] | null = null
    let score = Infinity
    for (const lo of [Math.floor((a0 - p) * d) / d, Math.ceil((a0 - p) * d) / d]) {
      for (const hi of [Math.floor((a1 + p) * d) / d, Math.ceil((a1 + p) * d) / d]) {
        // never past the room; then equal pads, then the pads nearest p
        if (a0 - lo > room + 1e-9 || hi - a1 > room + 1e-9) continue
        const sc = Math.abs(a0 - lo - (hi - a1)) * 10 + Math.abs(a0 - lo - p) + Math.abs(hi - a1 - p)
        if (sc < score - 1e-9) {
          score = sc
          best = [lo, hi]
        }
      }
    }
    return best ?? [Math.ceil((a0 - p) * d) / d, Math.floor((a1 + p) * d) / d]
  }
  let p = Math.max(PILL_MIN, Math.min(PILL_PAD, room))
  for (;;) {
    const [x0, x1] = axis(ink.x0, ink.x1, p)
    const [y0, y1] = axis(ink.y0, ink.y1, p)
    const fits = roundRectClearance(cell, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, PILL_RX) >= PILL_EDGE
    if (fits || p <= PILL_MIN) return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    p = Math.max(PILL_MIN, p - 0.25)
  }
}

/** The figure's ring stroke (IN-yoga §2, T1-09 Figure: a 1.5 px accent ring), and half of it. */
export const RING_W = 1.5
export const RING_HALF = RING_W / 2
/**
 * The figure's ring (IN-yoga §2): one pad on every side of every ring-able token's ink, the same for every token and
 * every cell, from the ink to the stroke's centre line: 2.75 px, so 2 px of ground stays between the ink (its marker
 * run and rules included) and the stroke's inner edge.
 */
export const RING_PAD = 2 + RING_HALF
/** The least ground between two rings' strokes, outer edge to outer edge. */
export const RING_SEP = 1
/** The least ground between a ring's stroke and any other ink (As, a transit token, a chip), outer edge to ink. */
export const RING_OUT = 2
/**
 * The ink ground two ring-able tokens keep in the figure's packing: each ring's pad and half its stroke (RING_PAD +
 * RING_HALF each side) and RING_SEP between the strokes: 8 px, across a row and between two rows.
 */
export const RING_GROUND = 2 * (RING_PAD + RING_HALF) + RING_SEP
/**
 * The figure's token gap, after a marker run too: RING_GROUND as an advance gap (the ink lies inside each advance, so
 * the ink gap is never less).
 */
export const RING_GAP = RING_GROUND
/**
 * The figure's least ink ground under a rule and over a superscript (`PackClass.clear`): RING_GROUND, and 1 px for the
 * rule's own snap to the device grid.
 */
export const RING_CLEAR = RING_GROUND + 1
/**
 * How far the figure draws a cell's room in from its lines: RING_PAD round the ink, the ring's stroke past the focus
 * pill's, and PILL_EDGE from a line's centre, less the LINE_CLEAR the packer already keeps.
 */
export const RING_EDGE = RING_PAD + RING_HALF - PILL_HALF + PILL_EDGE - LINE_CLEAR

/**
 * A ring-able token's ring (IN-yoga §2): its ink grown by RING_PAD on every side, exact (never shrunk to a crowded
 * cell's room: the figure's packing leaves the room, and verify() reports a cell that did not).
 */
export function ringPill(ink: Box): { x: number; y: number; w: number; h: number } {
  return { x: ink.x0 - RING_PAD, y: ink.y0 - RING_PAD, w: ink.x1 - ink.x0 + 2 * RING_PAD, h: ink.y1 - ink.y0 + 2 * RING_PAD }
}

/**
 * The pitch a row of the figure needs (baseline to baseline): the tallest ink a row of the class holds above its
 * baseline and below it, with RING_GROUND between the two rows' inks. Above: the glyph's (Latin 0.78 ab; Devanagari
 * `deva` 0.9, a sign over the headline) or the marker run's, whichever is higher: a superscript's `supTop`, or a
 * baseline run's cap raised `baselineRise` (at the 10 px floor the run is the token's own size, 1 px up: 0.84 ab, issue
 * S13 fix 2, a retrograde Saturn over a Sun 0.6 px short). Below: the Latin foot 0.02 ab, a hanging sign HANG_DESC.
 */
export function ringRowPitch(z: Pick<SizeClass, 'ab' | 'mk' | 'superscript' | 'supTop' | 'snapPad'>, deva: boolean): number {
  const glyph = (deva ? 0.9 : 0.78) * z.ab
  const mark = z.superscript ? (z.supTop ?? 0) : baselineRise(z.ab, z.mk) + SUP_CAP * z.mk + z.snapPad
  return Math.ceil(Math.max(glyph, mark) + (deva ? HANG_DESC : 0.02) * z.ab + RING_GROUND)
}

/**
 * How far the ink of the figure's ring-able tokens reaches past their advances (IN-yoga §2), px: the most any
 * abbreviation's ink does on its left and any abbreviation's or marker run's on its right, at the class's size and
 * weight, from the chart's own ink. The packer spaces tokens by their advances, and Inter keeps its ink inside them, but
 * a Devanagari sign can hang past its advance (issue S13 fix 2: under Devanagari labels सू's ū and a marker run's अ
 * left two rings in North 1.56 px short of RING_SEP, which the faces' proportions, `fallbackInk`, do not show).
 */
export function ringOverhang(tokens: readonly Pick<ChartToken, 'kind' | 'as' | 'point' | 'abbr'>[], z: Pick<SizeClass, 'ab' | 'mk'>, marks: readonly string[], ink: InkOf): { left: number; right: number } {
  let left = 0
  let right = 0
  for (const t of tokens) {
    if (t.kind !== 'natal' || t.as || t.point === null) continue
    const g = ink(t.abbr, z.ab, 600)
    left = Math.max(left, -g.lsb)
    right = Math.max(right, -g.rsb)
  }
  for (const m of marks) if (m) right = Math.max(right, -ink(m, z.mk, 600).rsb)
  return { left, right }
}

/**
 * The class the figure packs at (IN-yoga §2): rows at `ringRowPitch` (never closer than the class's own), RING_CLEAR
 * under a rule and over a superscript (`PackClass.clear`), RING_GAP and the ink's overhang (`ringOverhang`, `over`: its
 * left and right reach added) between tokens, on the class's own ladder and its crowded rungs, so any two ring-able
 * tokens leave the room two rings need. The same for every ring set, so the figure's chart never moves between yogas;
 * it differs from the plain chart in a cell of two or more tokens. `deva`: the chart's abbreviations are Devanagari.
 */
export function ringClass(z: SizeClass, deva: boolean, over: number): SizeClass {
  const gap = RING_GAP + over
  return {
    ...z,
    row: Math.max(z.row, ringRowPitch(z, deva)),
    clear: RING_CLEAR,
    gap: Math.max(z.gap, gap),
    minGap: Math.max(z.minGap, gap),
    ...(z.mkGap !== undefined ? { mkGap: Math.max(z.mkGap, gap) } : {}),
    ...(z.dense ? { dense: z.dense.map((r) => ({ ...r, row: Math.max(r.row, ringRowPitch(r.ab !== undefined && r.ab < z.ab ? { ...z, ...crowdedClass(z, r.ab) } : z, deva)), gap: Math.max(r.gap, gap), mkGap: Math.max(r.mkGap, gap) })) } : {}),
  }
}

/** An avoid shape grown by g on every side: a round one by g√2, the reach of a box corner g out on both axes. */
function grownAvoid(a: AvoidBox, g: number): AvoidBox {
  const c = a.circle
  const d = c ? g * Math.SQRT2 : g
  return { ...a, x0: a.x0 - d, y0: a.y0 - d, x1: a.x1 + d, y1: a.y1 + d, ...(c ? { circle: { ...c, r: c.r + d } } : {}) }
}

/**
 * The room the figure packs a cell in (IN-yoga §2): the region and its crowded room drawn in by RING_EDGE and the ink's
 * overhang past an advance (`over`, the larger of `ringOverhang`'s two) from their lines, and their furniture grown by
 * RING_PAD, half the ring's stroke and that overhang, so a ring round any natal token keeps PILL_EDGE from the cell's
 * lines and never touches the furniture. The scene is audited in the cell's own room.
 */
export function ringRoom(r: PackRegion, over: number): PackRegion {
  const d = r.dense
  const edge = RING_EDGE + over
  const grow = RING_PAD + RING_HALF + over
  return {
    ...r,
    poly: insetPoly(r.poly, edge),
    ymin: r.ymin + edge,
    ymax: r.ymax - edge,
    avoid: r.avoid.map((a) => grownAvoid(a, grow)),
    ...(d ? { dense: { ...d, poly: insetPoly(d.poly, edge), ymin: d.ymin + edge, ymax: d.ymax - edge, avoid: d.avoid.map((a) => grownAvoid(a, grow)) } } : {}),
  }
}

/** A token the figure overlay can ring (`SceneOptions.ring`): a natal graha's, never As's, a chip or a secondary point. */
export function ringable(t: Pick<SceneToken, 'kind' | 'as' | 'point' | 'chip'>): boolean {
  return t.kind === 'natal' && !t.as && t.point !== null && t.chip === null
}

/**
 * Ground a knock-out window keeps past the ink (`KoShape`): the stroked glyph copies it replaces kept 1.75 px (a token's
 * 3.5 px halo) and 1.5 px (a numeral's 3 px); a window keeps at least this on every side, more in the counters.
 */
export const KO_PAD = 2
/**
 * Two windows of one cell less than this apart (the hatch's 5 px period) are joined, the upper running down to the
 * lower: a gap so narrow shows a stray dash of hatch between two rows, not the hatch.
 */
export const KO_JOIN = 5
/** The band C dots (ChartView's pattern, in the chart's user space): a dot of radius DOT_R centred in each DOT_PITCH square. */
export const DOT_PITCH = 6
export const DOT_R = 1

/** The ink of a numeral, a piece of furniture or an aṣṭakavarga number (its second run, `tail`, included). */
export function textInkBox(t: SceneText, weight: 400 | 500 | 600, tw: TextWidth, ink: InkOf): Box {
  const w0 = t.w ?? tw(t.text, t.size, weight)
  const ts = t.tail?.size ?? t.size
  const all = t.tail ? w0 + t.tail.dx + tw(t.tail.text, ts, weight) : w0
  const left = t.anchor === 'start' ? t.x : t.anchor === 'middle' ? t.x - all / 2 : t.x - all
  const g = ink(t.text, t.size, weight)
  const b: Box = { x0: left + g.lsb, y0: t.y - g.top, x1: left + w0 - g.rsb, y1: t.y + g.foot }
  if (t.tail) {
    const gt = ink(t.tail.text, ts, weight)
    b.x1 = left + all - gt.rsb
    b.y0 = Math.min(b.y0, t.y - gt.top)
    b.y1 = Math.max(b.y1, t.y + gt.foot)
  }
  return b
}

/** A knock-out window: KO_PAD round the ink, out to the device grid (a hatch line ends on a whole device pixel). */
function koWindow(b: Box, dpr: number): Box {
  const d = Math.max(1, dpr)
  return { x0: Math.floor((b.x0 - KO_PAD) * d) / d, y0: Math.floor((b.y0 - KO_PAD) * d) / d, x1: Math.ceil((b.x1 + KO_PAD) * d) / d, y1: Math.ceil((b.y1 + KO_PAD) * d) / d }
}

/**
 * One cell's windows, joined: a window with another below it that overlaps it across and lies less than KO_JOIN under
 * it runs down to the nearest such, so the hatch shows no stray dash between two rows (or a row and its numeral).
 */
export function joinWindows(ws: readonly Box[]): Box[] {
  const out = ws.map((b) => ({ ...b })).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
  for (const a of out) {
    let to = Infinity
    for (const b of out) {
      const gap = b.y0 - a.y1
      if (b !== a && gap > 1e-9 && gap < KO_JOIN && Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0)) to = Math.min(to, b.y0)
    }
    if (Number.isFinite(to)) a.y1 = to
  }
  return out
}

/** The least ground between a text's ink and the nearest band C dot left standing (`dotWindow`). */
export const DOT_CLEAR = 4

/**
 * The band C dots' window round a text's ink (issues U2-w2r-2, U2-q1-7): each edge runs on a multiple of DOT_PITCH,
 * midway between two columns or rows of dots, so no dot is cut; every dot left standing keeps DOT_CLEAR or more of
 * ground from the ink; and each edge is the nearest such, so each side's ground lies in [DOT_CLEAR, DOT_CLEAR +
 * DOT_PITCH) and the two sides of an axis differ by less than one pitch: the text sits centred in its clearing to
 * within the grid (each side snapped past KO_PAD alone left `22` with 2 px of ground on its left and 7 on its right).
 */
export function dotWindow(ink: Box): Box {
  // the ground from an edge on the grid to the dots beyond it: half a pitch less the dot's radius
  const edge = DOT_PITCH / 2 - DOT_R
  const axis = (a0: number, a1: number): [number, number] => [
    Math.floor((a0 + edge - DOT_CLEAR) / DOT_PITCH) * DOT_PITCH,
    Math.ceil((a1 - edge + DOT_CLEAR) / DOT_PITCH) * DOT_PITCH,
  ]
  const [x0, x1] = axis(ink.x0, ink.x1)
  const [y0, y1] = axis(ink.y0, ink.y1)
  return { x0, y0, x1, y1 }
}

const koRect = (b: Box): KoShape => ({ k: 'rect', x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 })

// ---------------------------------------------------------------------------------------------------
// Scene builder
// ---------------------------------------------------------------------------------------------------

function packToken(t: ChartToken, meta: TokenMeta, z: SizeClass, o: SceneOptions): PackToken {
  const mk = (t.retro ? o.markerLetters.R : '') + (t.combust && z.marks === 'RC' ? o.markerLetters.C : '')
  return {
    id: t.id,
    abbr: t.abbr,
    mk,
    arrow: z.arrows ? t.arrow : null,
    degText: (d) => (t.kind === 'secondary' ? '' : o.degText(t.deg, d)),
    kind: t.kind,
    as: t.as,
    ll: t.ll && o.lagnaLordUnderline,
    // the figure draws no focused pill: its rings are overlays on its own packing (`ringClass`, `ringRoom`; IN-yoga §2)
    sel: o.ring ? false : meta.sel,
    // the "varies" underline reserves the rule's slot only under a descender (VU_Y); a lagna lord's own rule is dotted instead
    vu: t.varies && !(t.ll && o.lagnaLordUnderline) && hangsBelow(t.abbr),
    hang: hangsBelow(t.abbr),
  }
}

interface CellPlan {
  sign: number
  house: number
  poly: Pt[]
  region: PackRegion
  /** Row band height override (South: min(row, ab + 2.5)). */
  row: number | null
  rect: boolean
  /**
   * The furniture's own boxes, where the region's `avoid` reserves more than them for the token rows (East's square
   * cells: the band from the furniture to the cell's foot, whole width): a figure's badge keeps clear of these alone.
   */
  furniture?: AvoidBox[]
}

/** Pack a cell: its natal tokens, or (display §9.4, D26) natal rows, a dashed separator and the transit rows as one stack. */
function packCell(plan: CellPlan, natal: PackToken[], transit: PackToken[], z: SizeClass, o: SceneOptions): { L: PackLayout; sep: { x1: number; x2: number; y: number } | null } {
  const region = plan.region
  if (!transit.length || !natal.length) return { L: pack(region, natal.length ? natal : transit, z, o.tw, o.packLog), sep: null }
  const L = packStack(region, natal, transit, z, o.tw)
  // no stack fits even with the natal band folded to its protected tokens, or the stack hides more grahas than one pack
  // of both bands does (a 72 px East triangle at s = 216 held Ve Su Ma as one pack but folded all four natal grahas
  // into "+4" beside "+2" as a stack): one pack of both bands, without the separator (verify() reports its chip or
  // unfit tokens). Every graha the cell can hold is drawn.
  if (!L || L.more > 0) {
    const P = pack(region, [...natal, ...transit], z, o.tw, o.packLog)
    if (!L || P.more < L.more) return { L: P, sep: null }
  }
  return { L, sep: { x1: L.sep.x1, x2: L.sep.x2, y: snapStroke(L.sep.y, SEP_W, o.dpr) } }
}

/** Build the scene of one chart. */
export function buildScene(o: SceneOptions): Scene {
  const { s, pad, dpr, set } = o
  // the height edge (a double tile's span; `s` for every other chart), and the shorter edge, which sets the size class,
  // the insets and the type: the proportions run on their own axis (`P`)
  const sh = o.sh ?? s
  const se = Math.min(s, sh)
  // a Devanagari marker run is a superscript in every class (`superscriptMarks`, issue U2-w2c-1)
  const z0 = sizeClass(se, o.dpr, isDevanagariRun(o.markerLetters.R + o.markerLetters.C))
  // the chip's count in the chart's numerals (Devanagari digits under the Devanagari numeral setting)
  const z: SizeClass = { ...z0, details: detailLadder(z0, o.detailCap), chipLabel: (n) => o.numeral(n) }
  const W = s + 2 * pad
  const H = sh + 2 * pad
  const P = (u: number, v: number): Pt => [pad + u * s, pad + v * sh]
  const ink: InkOf = o.ink ?? ((text, size) => fallbackInk(text, size))
  const cells: SceneCell[] = []
  const numerals: SceneText[] = []
  const furniture: SceneText[] = []
  const centre: SceneText[] = []
  const tokens: SceneToken[] = []
  const separators: Scene['separators'] = []
  const lagnaLines: Scene['lagnaLines'] = []
  const av: SceneAvNumber[] = []
  let lagnaEdge: string | null = null
  let ring: Scene['ring'] = null
  let kring: string | null = null
  const audit: Audit = { style: o.style, key: set.from === 'moon' ? 'Candra' : set.varga, s, regions: [], drawn: [], expected: [], chips: 0, unfit: 0, numerals: [], numClear: [], notes: [], bars: [] }
  if (o.floor !== undefined && s < o.floor) audit.notes.push(`drawn at s=${s}, below the tile floor ${o.floor}`)
  const hatchSet = new Set([...o.focus.hatchSigns, ...o.extraHatch])
  // the aṣṭakavarga form: twelve finite numbers, or none drawn (never a 0 standing in for a number not computed)
  const nums = o.numbers && o.numbers.length === 12 && o.numbers.every((n) => typeof n === 'number' && Number.isFinite(n)) ? o.numbers : null
  if (o.numbers && !nums) audit.notes.push(`aṣṭakavarga numbers not computed (${o.numbers.length} values)`)
  const bandOf = (sign: number): 'A' | 'B' | 'C' | null => (nums && o.bands ? o.bands(nums[sign - 1] as number) : null)
  const litSet = new Set(o.lit)
  const meta = new Map<string, TokenMeta>()
  for (const t of [...set.tokens, ...set.transit]) meta.set(t.id, { t, sel: o.ring ? o.ring.has(t.id) : o.focus.sel === t.id, dim: o.focus.dim.has(t.id) })
  // a cell's natal tokens in the cells' order (`o.order`), its transit band in the band's (labels `cellTokens`)
  const bySign = (list: readonly ChartToken[], sign: number, order: 'longitude' | 'canonical'): PackToken[] => inCell(list, sign, order).map((t) => packToken(t, meta.get(t.id) as TokenMeta, z, o))
  // unknown birth time: the Moon's sign in this chart is open where its token's is (`vargas.<K>.Mo.sign`, D1 `bodies.Mo.sign`),
  // and the ring that marks it says so as the token does (ruling W8)
  const moonOpen = set.tokens.some((t) => t.kind === 'natal' && t.point === 'Mo' && t.varies)
  // South's and East's bhāva number (`boxTop`, its furniture box's top): on an open lagna it carries the varies mark
  // (C17), and verify() holds its rule off the cell's lines
  const markNum = (t: SceneText, poly: Pt[], boxTop: number, house: number): SceneText => {
    if (!set.lagnaVaries) return t
    const m = numVaries(t, poly, boxTop, o.tw, ink, dpr)
    if (m.vu) audit.numClear.push({ poly, x: (m.vu.x1 + m.vu.x2) / 2, y: m.vu.y, hw: (m.vu.x2 - m.vu.x1) / 2, hh: 0.5, r: 0, label: `bhāva ${house} rule` })
    return m
  }
  const plans: CellPlan[] = []

  // ------------------------------------------------------------------------------------------- geometry per style
  if (o.style === 'north') {
    const ins = Math.max(3, 0.012 * se)
    // the two lagna bars over house 1 (DESIGN §4.2), 1.5 px inside the diagonals; a rule in house 2 or 12 keeps
    // LAGNA_RUN_V of ink above and below their height wherever it comes within LAGNA_RUN_H of them (issues U2-cq2,
    // U2-w2r-5)
    const tx = pad + 0.5 * s
    // the apex's half-width per px of depth (1 in a square: the diagonals run at 45°)
    const apex = s / sh
    for (const d of [0.034 * sh, 0.054 * sh]) {
      const y = snapStroke(pad + d, 1, dpr)
      const hw = (y - pad) * apex
      lagnaLines.push({ x1: tx - hw + 1.5, x2: tx + hw - 1.5, y1: y, y2: y })
      audit.bars.push({ x0: tx - hw + 1.5, y0: y - 0.5, x1: tx + hw - 1.5, y1: y + 0.5 })
    }
    const runZone = (h: number): AvoidBox => ({
      x0: Math.min(...audit.bars.map((b) => b.x0)) - h,
      x1: Math.max(...audit.bars.map((b) => b.x1)) + h,
      y0: Math.min(...audit.bars.map((b) => b.y0)) - LAGNA_RUN_V,
      y1: Math.max(...audit.bars.map((b) => b.y1)) + LAGNA_RUN_V,
    })
    for (let h = 1; h <= 12; h++) {
      const Hn = northHouse(h)
      const sign = signOfHouse(h, set.lagnaSign)
      const poly = Hn.poly.map((v) => P(NV[v][0], NV[v][1]))
      const nt = o.numeral(sign)
      const nw = o.tw(nt, z.sn, 400)
      // the ring marks the Moon's sign (D26); the aṣṭakavarga form draws no graha, so no ring
      const hasRing = o.moonRing && sign === set.moonSign && set.from !== 'moon' && !o.numbers
      const ringR = z.sn * 0.92
      // an open lagna (C17): which sign stands in this house is the working chart's, so its numeral carries the varies
      // mark, its rule cleared from the cell's lines with it (its centre under the baseline's lowest snap, its length at
      // most the advance); the Moon's sign's lies inside the ring, which clears for both
      const rule: NumeralRule | null = set.lagnaVaries && !hasRing ? { dy: BASE_K * z.sn + 0.5 / Math.max(1, dpr) + avRuleDepth(ink(nt, z.sn, 400), dpr), hw: nw / 2 } : null
      const [nx, ny] = clearNumeral(poly, pad + Hn.n[0] * s, pad + Hn.n[1] * sh, nw / 2, 0.37 * z.sn, hasRing ? ringR + RING_INK : 0, rule)
      const num0: SceneText = { x: nx, y: snapBase(ny + BASE_K * z.sn, dpr), text: nt, cls: 'snum sign-num', size: z.sn, anchor: 'middle', w: nw, sign }
      const num: SceneText = set.lagnaVaries ? { ...num0, vu: numRule(num0, o.tw, ink, dpr) } : num0
      numerals.push(num)
      if (rule && num.vu) audit.numClear.push({ poly, x: (num.vu.x1 + num.vu.x2) / 2, y: num.vu.y, hw: (num.vu.x2 - num.vu.x1) / 2, hh: 0.5, r: 0, label: `${sign} rule` })
      if (hasRing) ring = { cx: nx, cy: ny, r: ringR, varies: moonOpen }
      const bp = z.k === 'XS' ? 2 : 3
      // the numeral's box (DESIGN §4.2 `avoid`); for the Moon's sign the ring itself, round, widened by 1.5 px (the ring
      // holds the numeral's ink inside it, so it is the whole of that furniture): rows are cut by its chord at their ink,
      // never by the square round it (`AvoidBox.circle`)
      const ringOut = ringR + 1.5
      const box: AvoidBox = hasRing
        ? { x0: nx - ringOut, y0: ny - ringOut, x1: nx + ringOut, y1: ny + ringOut, circle: { cx: nx, cy: ny, r: ringOut } }
        : { x0: nx - nw / 2 - bp, y0: ny - z.sn * 0.8, x1: nx + nw / 2 + bp, y1: ny + z.sn * 0.8 }
      audit.numerals.push(box)
      audit.numClear.push({ poly, x: nx, y: ny, hw: nw / 2, hh: 0.37 * z.sn, r: hasRing ? ringR + RING_INK : 0, label: String(sign) })
      const ys = poly.map((p) => p[1])
      plans.push({
        sign,
        house: h,
        poly,
        rect: false,
        row: null,
        region: {
          poly,
          anchor: P(Hn.a[0], Hn.a[1]),
          inset: ins,
          ymin: Math.min(...ys) + (h === 1 ? 0.075 * sh : ins),
          ymax: Math.max(...ys) - ins,
          avoid: [box],
          agaps: [z.ngap, z.nminGap],
          ...(h === 2 || h === 12 ? { ruleAvoid: [runZone(LAGNA_RUN_H)] } : {}),
        },
      })
    }
  } else if (o.style === 'south') {
    // a cell's width and height (one edge in a square chart), and the shorter, for what keeps its angle or its size
    const cs = s / 4
    const cy = sh / 4
    const cm = Math.min(cs, cy)
    const i = 0.08 * cs
    const iy = 0.08 * cy
    const b = (z.k === 'XS' ? 0.2 : 0.22) * cy
    for (let sign = 1; sign <= 12; sign++) {
      const [row, col] = southRowCol(sign, o.southVariant)
      const x0 = pad + col * cs
      const y0 = pad + row * cy
      const poly: Pt[] = [
        [x0, y0],
        [x0 + cs, y0],
        [x0 + cs, y0 + cy],
        [x0, y0 + cy],
      ]
      const bh = houseOfSign(sign, set.lagnaSign)
      const fy = snapBase(y0 + cy - 0.075 * cy, dpr)
      const fsz = z.southFurn
      // the furniture's boxes for the crowded rung (ink + 2 px, as East's corner furniture): each reserves its whole band,
      // so the bhāva number keeps a baseline of its own and the rung's rows end above it (issue U2-w2r-6: South D2's
      // `MeR` beside the `2` read as one line `MeR 2`)
      const furnBox: AvoidBox[] = []
      // `fixedSign.showSignLabels`: the sign abbreviation beside the bhāva number (never in XS)
      if (z.k !== 'XS' && o.signLabels) {
        const fx = x0 + 0.08 * cs
        furniture.push({ x: fx, y: fy, text: o.signAbbr(sign), cls: 'sabbr', size: fsz, anchor: 'start' })
        furnBox.push({ x0: fx - 2, y0: fy - fsz * 0.75 - 3, x1: fx + o.tw(o.signAbbr(sign), fsz, 400) + 2, y1: fy + 3, full: true })
      }
      const nx = x0 + cs - (z.k === 'XS' ? 0.07 : 0.08) * cs
      const nb: AvoidBox = { x0: nx - o.tw(o.numeral(bh), fsz, 400) - 2, y0: fy - fsz * 0.75 - 3, x1: nx + 2, y1: fy + 3, full: true }
      furniture.push(markNum({ x: nx, y: fy, text: o.numeral(bh), cls: 'bnum', size: fsz, anchor: 'end' }, poly, nb.y0, bh))
      furnBox.push(nb)
      const isL = sign === set.lagnaSign
      const chamfer = isL && o.southLagnaMarker === 'corner-slash'
      if (isL) {
        if (o.southLagnaMarker === 'corner-slash') for (const d of [0.2 * cm, 0.27 * cm]) lagnaLines.push({ x1: x0 + d, y1: y0 + 0.5, x2: x0 + 0.5, y2: y0 + d })
        // display §5.3's `/`, (x, y + 95)–(x + 95, y), from the bottom-left corner (SCOPE C100)
        else if (o.southLagnaMarker === 'full-diagonal') lagnaLines.push({ x1: x0 + 0.5, y1: y0 + cy - 0.5, x2: x0 + cs - 0.5, y2: y0 + 0.5 })
      }
      const rpoly: Pt[] = chamfer
        ? [
            [x0 + 0.33 * cm, y0 + iy],
            [x0 + cs - i, y0 + iy],
            [x0 + cs - i, y0 + cy - b],
            [x0 + i, y0 + cy - b],
            [x0 + i, y0 + 0.33 * cm],
          ]
        : [
            [x0 + i, y0 + iy],
            [x0 + cs - i, y0 + iy],
            [x0 + cs - i, y0 + cy - b],
            [x0 + i, y0 + cy - b],
          ]
      const ys = rpoly.map((p) => p[1])
      // the crowded rungs' room: the whole cell (each rung insets it) above the furniture's band (its boxes reserve it),
      // the lagna corner cut at the region's 0.33 cs, so the rung's inset keeps a box corner off the outer slash (0.27 cs)
      const ch = 0.33 * cm
      const dpoly: Pt[] = chamfer
        ? [
            [x0 + ch, y0],
            [x0 + cs, y0],
            [x0 + cs, y0 + cy],
            [x0, y0 + cy],
            [x0, y0 + ch],
          ]
        : [...poly]
      plans.push({
        sign,
        house: bh,
        poly,
        rect: true,
        row: Math.min(z.row, z.ab + 2.5),
        region: {
          poly: rpoly,
          anchor: [x0 + cs / 2, y0 + (iy + cy - b) / 2],
          inset: 0,
          ymin: Math.min(...ys),
          ymax: Math.max(...ys),
          avoid: [],
          agaps: [2],
          dense: { poly: dpoly, anchor: [x0 + cs / 2, y0 + cy / 2], ymin: y0, ymax: y0 + cy, avoid: furnBox },
        },
      })
    }
    if (o.centre && z.k !== 'XS') {
      const mx = pad + s / 2
      const my = pad + sh / 2
      centre.push({ x: mx, y: snapBase(my - 0.06 * sh, dpr), text: o.centre.key, cls: 'ctr-key', size: r2(cm * 0.3), anchor: 'middle' })
      // the centre square, two cells a side, less CTR_INSET each side
      const nm = fitCentreName(o.centre, Math.min(s, sh) / 2 - 2 * CTR_INSET, CTR_NAME_SOUTH, z.minFont, o.faceW ?? faceWidthFallback)
      if (nm) centre.push({ x: mx, y: snapBase(my + 0.035 * sh, dpr), text: o.centre.iast, cls: 'ctr-name', size: nm.size, anchor: 'middle', lang: 'sa-Latn', ...(nm.deva && o.centre.deva ? { tail: { text: o.centre.deva, cls: 'ctr-deva', dx: CTR_DEVA_DX, lang: 'sa-Deva', size: CTR_DEVA } } : {}) })
      centre.push(ctrLagna(o.centre.lagna, mx, snapBase(my + 0.1 * sh, dpr), 11, set.lagnaVaries, false, o.tw, ink, dpr))
    }
  } else {
    // a cell's width and height (one edge in a square chart), and the shorter, for the corner furniture's inset
    const t = s / 3
    const ty = sh / 3
    const tm = Math.min(t, ty)
    const fsz = z.eastFurn
    const ins = Math.max(3, 0.014 * se)
    for (let sign = 1; sign <= 12; sign++) {
      const E = eastCell(sign)
      const poly = E.poly.map(([u, v]) => P(u, v))
      const bh = houseOfSign(sign, set.lagnaSign)
      const avoid: AvoidBox[] = []
      let own: AvoidBox[] | undefined
      const abbr = o.signAbbr(sign)
      const num = o.numeral(bh)
      if (E.rect) {
        const [x0, y0] = poly[0] as Pt
        const fy = snapBase(y0 + ty - 0.07 * ty, dpr)
        if (o.signLabels) furniture.push({ x: x0 + 0.07 * t, y: fy, text: abbr, cls: 'sabbr', size: fsz, anchor: 'start' })
        furniture.push(markNum({ x: x0 + t - 0.07 * t, y: fy, text: num, cls: 'bnum', size: fsz, anchor: 'end' }, poly, fy - fsz * 0.75 - 3, bh))
        avoid.push({ x0, y0: fy - fsz - 2, x1: x0 + t, y1: y0 + ty })
        // the furniture's own boxes (a badge's, IN-yoga §13.2), as South boxes its furniture: ink and 2–3 px
        const sx = x0 + 0.07 * t
        const nx = x0 + t - 0.07 * t
        own = [
          ...(o.signLabels ? [{ x0: sx - 2, y0: fy - fsz * 0.75 - 3, x1: sx + o.tw(abbr, fsz, 400) + 2, y1: fy + 3 }] : []),
          { x0: nx - o.tw(num, fsz, 400) - 2, y0: fy - fsz * 0.75 - 3, x1: nx + 2, y1: fy + 3 },
        ]
      } else if (E.f) {
        const [fx, fy0, corner] = E.f
        const [px, py] = P(fx, fy0)
        // XS keeps only the bhāva number, as South does, and lets tokens share its band at the numeral gap (`ngap`), in
        // a crowded cell the token gap, never less (issue U2-qa1-9): with the box's own 2 px that is 6 px of ground
        // between the number and a token, more than any two tokens keep. A 67 px triangle cannot give the furniture a
        // row of its own and still hold four grahas
        const xs = z.k === 'XS'
        // the number alone in XS, and wherever `fixedSign.showSignLabels` is off; the band is reserved the same way
        const bare = xs || !o.signLabels
        const w = bare ? o.tw(num, fsz, 400) : o.tw(abbr, fsz, 400) + 3 + o.tw(num, fsz, 400)
        // DESIGN's 0.05 t + 2 along both legs; in XS South's own bhāva-number inset (0.07 of its cell, s / 4: 3.5 px at
        // 202 against 5.4), as South draws it at the same edge (issue U2-f2-2: the 1.9 px it gives back let e2e D1's Leo
        // and D3's crowded triangle, four grahas with three R, pack at the class's 10 px type at DPR 2)
        const fi = xs ? 0.07 * (se / 4) : 0.05 * tm + 2
        const right = corner.includes('r')
        const bottom = corner.includes('b')
        const x = right ? px - fi : px + fi
        const y = snapBase(bottom ? py - fi : py + fi + fsz * 0.74, dpr)
        if (bare) furniture.push(markNum({ x, y, text: num, cls: 'efurn bnum', size: fsz, anchor: right ? 'end' : 'start' }, poly, y - fsz * 0.75 - 3, bh))
        else furniture.push(markNum({ x, y, text: abbr, cls: 'efurn sabbr', size: fsz, anchor: right ? 'end' : 'start', tail: { text: num, cls: 'bnum', dx: 3 } }, poly, y - fsz * 0.75 - 3, bh))
        // above XS the corner furniture reserves its whole band (ink + 3 px): tokens start on the next row, never beside
        // it, so no token cut to one side reads as part of "Sg 1"
        avoid.push({ x0: right ? x - w - 2 : x - 2, y0: y - fsz * 0.75 - 3, x1: right ? x + 2 : x + w + 2, y1: y + 3, full: !xs })
      }
      const ys = poly.map((p) => p[1])
      // a crowded triangle above XS shares its furniture's band as XS does, at the class's token gap (issue U2-f2-4: the
      // Overview slot's D2 Leo and Cancer, six grahas with R at 266 ≤ s < 324, drew a "+n" chip or fell to the 9 px floor
      // with the band kept whole); the class ladder still keeps the band whole, so only a cell that fits nowhere else
      // shares it
      const shared = !E.rect && z.k !== 'XS'
      const anchor = P(E.a[0], E.a[1])
      plans.push({
        sign,
        house: bh,
        poly,
        rect: E.rect,
        row: null,
        ...(own ? { furniture: own } : {}),
        region: {
          poly,
          anchor,
          inset: ins,
          ymin: Math.min(...ys) + ins,
          ymax: Math.max(...ys) - ins,
          avoid,
          agaps: z.k === 'XS' ? [z.ngap, z.gap] : [2],
          ...(shared ? { dense: { poly, anchor, ymin: Math.min(...ys), ymax: Math.max(...ys), avoid: avoid.map((b) => ({ ...b, full: false })), agap: z.gap } } : {}),
        },
      })
    }
    if (o.centre && z.k !== 'XS') {
      const mx = pad + s / 2
      const my = pad + sh / 2
      centre.push({ x: mx, y: snapBase(my - 0.035 * sh, dpr), text: o.centre.key, cls: 'ctr-key', size: r2(tm * 0.22), anchor: 'middle' })
      const room = t - 2 * CTR_INSET
      const nm = fitCentreName(o.centre, room, CTR_NAME_EAST, z.minFont, o.faceW ?? faceWidthFallback)
      if (nm) centre.push({ x: mx, y: snapBase(my + 0.04 * sh, dpr), text: o.centre.iast, cls: 'ctr-name sm', size: nm.size, anchor: 'middle', lang: 'sa-Latn', ...(nm.deva && o.centre.deva ? { tail: { text: o.centre.deva, cls: 'ctr-deva', dx: CTR_DEVA_DX, lang: 'sa-Deva', size: CTR_DEVA } } : {}) })
      const lg = fitCentreLagna(o.centre, room, z.minFont, o.tw)
      centre.push(ctrLagna(lg.text, mx, snapBase(my + 0.1 * sh, dpr), lg.size, set.lagnaVaries, true, o.tw, ink, dpr))
    }
  }

  // the figure's marks (IN-yoga §13.1) by the chart's own bhāva numbering; the veto hatch is its own mark (`fig.veto`)
  const marks = o.ring ? o.marks : undefined
  const stepsOf = (list: readonly FigureMark[], house: number): number[] => [...new Set(list.filter((m) => m.house === house).map((m) => m.step))].sort((a, b) => a - b)

  // ------------------------------------------------------------------------------------------- frame and clip
  // the frame's centre lines are the cells' own square, pad … pad + s (issue U2-qa2-3: on pad … pad + s − 1, as DESIGN
  // §4.2 and the prototype draw it, the diagonals met the right and bottom edges 1 px past it, so North's right and
  // bottom vertices opened, South's and East's last column and row were 1 px narrow and the drawing sat 1 px left of
  // centre in its W = s + 2·pad box). Fills, hatches and the cell-edge rings are cut to that centre line.
  const fr = snapStroke(pad, 1, dpr)
  const frame = o.frame ? { x: fr, y: fr, w: snapStroke(pad + s, 1, dpr) - fr, h: snapStroke(pad + sh, 1, dpr) - fr } : null
  const clip = frame ?? { x: pad, y: pad, w: s, h: sh }
  const ground = { x: pad, y: pad, w: s, h: sh }

  // ------------------------------------------------------------------------------------------- cells and tokens
  let drewDegrees = false
  // one abbreviation size per chart (DESIGN §4.1; issue U2-w2r-4: a crowded North D2 house was set at 9 px beside 10 px
  // houses, before SCOPE I4's 10 px floor). Every cell is packed at the class's type; where a crowded cell fits only on the rung at the chart's minimum
  // font (`DenseRung.ab`), the whole chart is packed again at that type, so no cell is set apart. A varga tile so set is
  // not whole (`drawsWhole`): the grid draws it double, at a class that holds it at its own type.
  // the figure's rows clear a Devanagari abbreviation's signs above and below its line (`ringRowPitch`), and its gaps
  // and room the ink that reaches past an advance (`ringOverhang`), measured once at the class's size for every cell
  const ringDeva = set.tokens.some((t) => t.kind === 'natal' && isDevanagariRun(t.abbr))
  const hang = o.ring ? ringOverhang(set.tokens, z, [o.markerLetters.R, o.markerLetters.C, o.markerLetters.R + o.markerLetters.C], ink) : { left: 0, right: 0 }
  const packAll = (zc: SizeClass, log?: PackLogEntry[]): (ReturnType<typeof packCell> | null)[] =>
    plans.map((plan) => {
      if (o.numbers) return null
      const zr = plan.row === null ? zc : { ...zc, row: plan.row }
      const natal = bySign(set.tokens, plan.sign, o.order)
      const transit = bySign(set.transit, plan.sign, set.transitOrder)
      const plain = (): ReturnType<typeof packCell> => packCell(plan, natal, transit, zr, { ...o, packLog: log })
      if (!o.ring) return plain()
      // the figure (IN-yoga §2): the ring's room, unlogged; a cell it cannot hold whole (a chip, a graha drawn without
      // room) is packed as the plain chart packs it, every graha drawn, its rings as near as that room allows (verify()
      // reports any that touch). Which cells fall back depends on the chart alone, never on the ring set.
      const ringed = packCell({ ...plan, region: ringRoom(plan.region, Math.max(hang.left, hang.right)) }, natal, transit, ringClass(zr, ringDeva, hang.left + hang.right), { ...o, packLog: undefined })
      return ringed.L.more > 0 || ringed.L.unfit?.length ? plain() : ringed
    })
  const firstLog: PackLogEntry[] | undefined = o.packLog ? [] : undefined
  let packs = packAll(z, firstLog)
  const crowdAb = Math.min(...packs.map((p) => p?.L.ab ?? Infinity))
  let zChart: SizeClass = z
  if (Number.isFinite(crowdAb)) {
    // the chart at the crowded rung's type, its rungs that type's own (the rung that set it, without the size change)
    const dense = (z.dense ?? []).filter((d) => d.ab === crowdAb).map((d) => ({ row: d.row, gap: d.gap, mkGap: d.mkGap, inset: d.inset, agap: d.agap }))
    zChart = { ...z, ...crowdedClass(z, crowdAb), dense }
    audit.crowdAb = crowdAb
    const log: PackLogEntry[] | undefined = o.packLog ? [] : undefined
    packs = packAll(zChart, log)
    // the log records the type every cell was packed at (§4.4 test vectors)
    if (log) o.packLog?.push(...log.map((e) => ({ ...e, ab: crowdAb })))
  } else if (firstLog) o.packLog?.push(...firstLog)
  const regionOf = new Map<number, AuditRegion>()
  for (const [pi, plan] of plans.entries()) {
    const { sign, poly } = plan
    const cut = clipToRect(poly, clip.x, clip.y, clip.x + clip.w, clip.y + clip.h)
    const vis = polyPoints(cut)
    // a horizontal or vertical side on the device grid the ortho lines use, so the outline's straight runs are as crisp
    // as the lines; a diagonal's ends stay where the (unsnapped) diagonal lines run
    const onGrid = cut.map(([x, y], i): Pt => {
      const a = cut[(i + cut.length - 1) % cut.length] as Pt
      const b = cut[(i + 1) % cut.length] as Pt
      const sx = Math.abs(a[0] - x) < 1e-9 || Math.abs(b[0] - x) < 1e-9
      const sy = Math.abs(a[1] - y) < 1e-9 || Math.abs(b[1] - y) < 1e-9
      return [sx ? snapStroke(x, 1, dpr) : x, sy ? snapStroke(y, 1, dpr) : y]
    })
    const hover = polyPoints(onGrid)
    cells.push({
      sign,
      house: plan.house,
      poly,
      points: polyPoints(poly),
      vis,
      hover,
      focus: o.focus.focusSign === sign,
      lit: litSet.has(sign),
      hatch: hatchSet.has(sign),
      from: (o.hoverHatch.get(sign) ?? []).join(' '),
      band: bandOf(sign),
      rect: plan.rect,
      ...(marks
        ? {
            fig: {
              lit: stepsOf(marks.lit, plan.house),
              dash: stepsOf(marks.dash, plan.house),
              dot: stepsOf(marks.dot, plan.house),
              veto: stepsOf(marks.veto, plan.house),
              vetoDot: stepsOf(marks.veto.filter((m) => m.varies === true), plan.house),
              vetoOpen: stepsOf(marks.veto.filter((m) => m.holds === false), plan.house),
            },
          }
        : {}),
    })
    if (o.kbdSign === sign) kring = vis
    if (o.style === 'east' && sign === set.lagnaSign) lagnaEdge = vis
    if (o.numbers) {
      // display §8.4 (c): one centred number per sign over the full chart style (numerals, lagna mark), no graha
      if (!nums) continue
      const size = z.ab + 4
      const text = o.numeral(nums[sign - 1] as number)
      const w = o.tw(text, size, 600)
      // unknown birth time (W14): a number the engine leaves open is placed with its dotted rule under it
      const g = ink(text, size, 600)
      const ruleDy = o.numbersVaries?.[sign - 1] === true ? avRuleDepth(g, dpr) : null
      const { x: ax, base } = avNumberAt(plan.region, w, size, z.minGap, dpr, ruleDy)
      // the rule: whole dashes centred under the figure's ink, inside its advance (as a token's underline)
      const glyph: Box = { x0: ax - w / 2 + g.lsb, y0: base - g.top, x1: ax + w / 2 - g.rsb, y1: base + g.foot }
      const vu = ruleDy === null ? null : { ...wholeDashes(glyph.x0, glyph.x1, ax - w / 2, ax + w / 2, DOT_RULE, dpr), y: base + ruleDy }
      const t: SceneAvNumber = { x: ax, y: base, text, cls: vu ? 'av-num vy' : 'av-num', size, anchor: 'middle', w, sign, vu }
      av.push(t)
      // audited like a token box (DESIGN §4.5 glyph ink): inside its cell, clear of the numeral and the furniture; an
      // open number's box holds its rule, which must run under the figure's ink, never through it
      const box = avBox(ax, base, w, size, `SAV ${text}`, ruleDy)
      audit.regions.push({ poly: [...plan.region.poly], avoid: [...plan.region.avoid], boxes: [vu ? { ...box, glyph, rule: { x0: vu.x1, y0: vu.y - 0.5, x1: vu.x2, y1: vu.y + 0.5 } } : box], cell: poly })
      continue
    }
    const zz: SizeClass = plan.row === null ? zChart : { ...zChart, row: plan.row }
    const packed = packs[pi] as ReturnType<typeof packCell>
    // a cell packed on the crowded rung is audited in the room that rung used (South: down to the bhāva number's band)
    const room = packed.L.dense && plan.region.dense ? plan.region.dense : plan.region
    const aregion: AuditRegion = { poly: [...room.poly], avoid: [...room.avoid], boxes: [], cell: poly, ...(plan.furniture ? { furniture: plan.furniture } : {}) }
    if (packed.L.rows.length && packed.L.detail !== 'none') drewDegrees = true
    const first = tokens.length
    renderRows(packed.L, zz, { sign, anchorX: plan.region.anchor[0], lagnaLord: o.lagnaLordUnderline, lagnaVaries: set.lagnaVaries, dark: o.dark, dpr, tw: o.tw, ink, meta, letters: o.markerLetters }, tokens, aregion)
    // the focused graha's pill and halo: overlays fitted to the cell's static layout
    const mine = tokens.slice(first)
    const st = o.ring ? undefined : mine.find((t) => t.sel)
    if (o.ring) {
      // the figure's rings (IN-yoga §2): every ring-able token's, drawn whatever the ring set (the ringed shown, the rest
      // at no opacity, so a yoga change cross-fades them, chart.css) and audited all together. The rings of one row share
      // one top and one bottom, its tallest ring-able ink's and its lowest's, so a row's rings are one height
      const rings = mine.filter(ringable)
      const rowInk = new Map<number, { y0: number; y1: number }>()
      for (const t of rings) {
        const e = rowInk.get(t.base)
        rowInk.set(t.base, e ? { y0: Math.min(e.y0, t.ink.y0), y1: Math.max(e.y1, t.ink.y1) } : { y0: t.ink.y0, y1: t.ink.y1 })
      }
      for (const t of rings) {
        const row = rowInk.get(t.base) ?? t.ink
        const pill = ringPill({ ...t.ink, y0: row.y0, y1: row.y1 })
        t.pill = pill
        t.ring = true
        ;(aregion.rings ??= []).push({ x0: pill.x, y0: pill.y, x1: pill.x + pill.w, y1: pill.y + pill.h, id: t.id })
        if (o.dark) t.halo = { cx: pill.x + pill.w / 2, cy: t.base - zz.ab * 0.36, r: Math.max(pill.w, 22) * 0.95 }
      }
    }
    if (st) {
      const pill = pillOf(st.ink, mine.filter((t) => t !== st).map((t) => t.ink), plan.region.avoid, poly, dpr)
      st.pill = pill
      aregion.pill = { x0: pill.x, y0: pill.y, x1: pill.x + pill.w, y1: pill.y + pill.h, id: st.id }
      if (o.dark) st.halo = { cx: pill.x + pill.w / 2, cy: st.base - zz.ab * 0.36, r: Math.max(pill.w, 22) * 0.95 }
    }
    if (packed.L.unfit?.length) {
      audit.unfit += packed.L.unfit.length
      audit.notes.push(`house ${plan.house}: ${packed.L.unfit.join(' ')} drawn without room`)
    }
    if (packed.sep) {
      // the separator divides the stack, not the house (issue U2-qa2-12): it spans the rows' drawn extent and one token
      // gap past it on each side, inside the band the packer cleared for it, on whole device pixels
      const d = Math.max(1, dpr)
      const lo = Math.min(...mine.map((t) => t.box.x0)) - zz.gap
      const hi = Math.max(...mine.map((t) => t.box.x1)) + zz.gap
      const x1 = Math.max(Math.ceil(packed.sep.x1 * d) / d, Math.round(lo * d) / d)
      const x2 = Math.min(Math.floor(packed.sep.x2 * d) / d, Math.round(hi * d) / d)
      // whole dashes: a length of n periods plus one dash, so both ends are a full dash, never a stray dot
      const L = x2 - x1
      const whole = L >= SEP_DASH ? Math.floor((L - SEP_DASH) / (2 * SEP_DASH)) * 2 * SEP_DASH + SEP_DASH : L
      const trim = Math.round(((L - whole) / 2) * d) / d
      const sep = { x1: x1 + trim, x2: x1 + trim + whole, y: packed.sep.y }
      separators.push(sep)
      aregion.sep = sep
    }
    audit.regions.push(aregion)
    regionOf.set(sign, aregion)
  }

  // ------------------------------------------------------------------------------------------- the figure's badges
  // IN-yoga §13.2: in clause order, each by its graha's token (or, with none, by its bhāva's number) in the room its
  // packed cell leaves; a badge with no place is handed back for the card to list in words
  const badges: SceneBadge[] = []
  const unplaced: UnplacedBadge[] = []
  // a badge about two grahas (a relation: conjunct, aspect, exchange) stands by either: its own graha's token where
  // there is room, else another graha's its clause names, in the words that stand there (T1-09: an exchange's badge in
  // both bhāvas). A badge about no graha stands by its bhāva's number: `house`'s, or the cell `cellOf`'s token stands in
  const natalOf = (id: string | null): SceneToken | undefined => (id === null ? undefined : tokens.find((t) => t.kind === 'natal' && t.id === id))
  const homeOf = (b: BadgeSpec): number => {
    const t = natalOf(b.subject ?? b.cellOf)
    return (t && plans.find((p) => p.sign === t.sign)?.house) || b.house
  }
  const place = (b: BadgeSpec, subject: string | null): boolean => {
    const own = natalOf(subject)
    const plan = subject === null ? plans.find((p) => p.house === homeOf(b)) : own ? plans.find((p) => p.sign === own.sign) : undefined
    const ar = plan ? regionOf.get(plan.sign) : undefined
    if (!plan || !ar) return false
    const mine = tokens.filter((t) => t.sign === plan.sign)
    const region = badgeRoom(plan.region, plan.furniture)
    // a badge about no graha stands by its cell's number: the numeral's box (the Moon's ring round it, where it has one)
    // or, South, the furniture its bhāva number stands in
    const furn = region.avoid
    const ax = region.anchor
    const anchor: Box = own ? own.ink : furn.length ? furn.reduce<Box>((u, a) => union(u, a), furn[0] as Box) : { x0: ax[0], y0: ax[1], x1: ax[0], y1: ax[1] }
    // each token's mark: its ink, its ring's outer edge and its chip
    const markOf = (t: SceneToken): Box => {
      const p = t.pill
      const c = t.chip
      const k = p ? union(t.ink, { x0: p.x - RING_HALF, y0: p.y - RING_HALF, x1: p.x + p.w + RING_HALF, y1: p.y + p.h + RING_HALF }) : t.ink
      return c ? union(k, { x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h }) : k
    }
    const marksOf = mine.map((t) => ({ id: t.id, box: markOf(t) }))
    const mark = own ? (marksOf.find((m) => m.id === own.id)?.box ?? null) : null
    const placed = ar.badges ?? []
    const obstacles: Box[] = [...marksOf.map((m) => m.box), ...placed, ...placed.flatMap((q) => (q.leader ? [leaderBox(q.leader)] : []))]
    const grahas = mine.filter(ringable).map((t) => ({ ...t.ink, id: t.id }))
    const rows = mine.map((t) => t.ink)
    const text = subject === null || subject === b.subject ? b.text : (b.by[subject] ?? b.text)
    const w = Math.ceil((o.tw(text, BADGE_PX, 500) + 2 * BADGE_PAD) * dpr) / dpr
    const at = placeBadge({ subject, names: b.names }, w, { region, cell: plan.poly, obstacles, mark, anchor, grahas, rows, placed }, dpr)
    if (!at) return false
    const { box, leader } = at
    ;(ar.badges ??= []).push({ ...box, id: b.key, anchor, mark: mark ?? anchor, leader, subject, names: b.names, grahas, rows })
    badges.push({ ...b, text, subject, box, leader, tx: box.x0 + BADGE_PAD, ty: snapBase(box.y0 + BADGE_H / 2 + BASE_K * BADGE_PX, dpr), sign: plan.sign })
    return true
  }
  for (const b of marks?.badges ?? []) {
    const by = b.subject === null ? [null] : [b.subject, ...b.names.filter((n) => n !== b.subject && n in b.by)]
    if (by.some((subject) => place(b, subject))) continue
    unplaced.push({ ...b, at: homeOf(b) })
  }

  // ------------------------------------------------------------------------------------------- knock-out windows
  // per cell: one window per row of tokens (its ink, chips and the pill's stroke), per separator, numeral, piece of
  // furniture and aṣṭakavarga number; the Moon ring's disc. The band C dots take the same windows on their own grid.
  const wins = new Map<number, Box[]>()
  // the ink each window is cut round, per cell: the band C dots' windows are fitted to it (`dotWindow`)
  const inks = new Map<number, Box[]>()
  const win = (sign: number | undefined, b: Box): void => {
    const sg = sign ?? cells.find((c) => pointInPolygon([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], c.poly))?.sign ?? 0
    wins.set(sg, [...(wins.get(sg) ?? []), koWindow(b, dpr)])
    inks.set(sg, [...(inks.get(sg) ?? []), b])
  }
  // a marked number's window holds its dotted rule (C17), as an open aṣṭakavarga number's does
  const withRule = (t: SceneText, g: Box): Box => (t.vu ? { x0: Math.min(g.x0, t.vu.x1), y0: g.y0, x1: Math.max(g.x1, t.vu.x2), y1: Math.max(g.y1, t.vu.y + 0.5) } : g)
  for (const t of numerals) win(t.sign, withRule(t, textInkBox(t, 400, o.tw, ink)))
  for (const t of furniture) win(undefined, withRule(t, textInkBox(t, 400, o.tw, ink)))
  // an open number's window holds its dotted rule too, so no hatch line or dot runs through the rule
  for (const t of av) {
    const g = textInkBox(t, 600, o.tw, ink)
    win(t.sign, t.vu ? { x0: Math.min(g.x0, t.vu.x1), y0: g.y0, x1: Math.max(g.x1, t.vu.x2), y1: Math.max(g.y1, t.vu.y + 0.5) } : g)
  }
  for (const l of separators) win(undefined, { x0: l.x1, y0: l.y - SEP_W / 2, x1: l.x2, y1: l.y + SEP_W / 2 })
  const rows = new Map<string, { sign: number; b: Box }>()
  for (const t of tokens) {
    const p = t.pill
    const b = p ? union(t.ink, { x0: p.x - PILL_HALF, y0: p.y - PILL_HALF, x1: p.x + p.w + PILL_HALF, y1: p.y + p.h + PILL_HALF }) : t.ink
    const key = `${t.sign}|${t.base}`
    const r = rows.get(key)
    rows.set(key, { sign: t.sign, b: r ? union(r.b, b) : b })
  }
  for (const r of rows.values()) win(r.sign, r.b)
  const ko: KoShape[] = [...wins.values()].flatMap((ws) => joinWindows(ws).map(koRect))
  if (ring) ko.push({ k: 'disc', cx: ring.cx, cy: ring.cy, r: ring.r + 0.5 + KO_PAD })
  const koDots: Scene['koDots'] = cells.filter((c) => c.band === 'C').flatMap((c) => (inks.get(c.sign) ?? []).map((b) => ({ ...koRect(dotWindow(b)), sign: c.sign })))

  // ------------------------------------------------------------------------------------------- lines
  let ortho: string | null = null
  let diag: string | null = null
  const q = (u: number, v: number): string => {
    const [x, y] = P(u, v)
    return `${r2(x)} ${r2(y)}`
  }
  if (o.style === 'north') {
    diag = `M${q(0, 0)}L${q(1, 1)}M${q(1, 0)}L${q(0, 1)}M${q(0.5, 0)}L${q(1, 0.5)}L${q(0.5, 1)}L${q(0, 0.5)}Z`
  } else if (o.style === 'south') {
    const cs = s / 4
    const cy = sh / 4
    const X = (k: number): number => snapStroke(pad + k * cs, 1, dpr)
    const Y = (k: number): number => snapStroke(pad + k * cy, 1, dpr)
    const e = pad + s
    const f = pad + sh
    ortho =
      `M${pad} ${Y(1)}H${e}M${pad} ${Y(3)}H${e}M${pad} ${Y(2)}H${X(1)}M${X(3)} ${Y(2)}H${e}` +
      `M${X(1)} ${pad}V${f}M${X(3)} ${pad}V${f}M${X(2)} ${pad}V${Y(1)}M${X(2)} ${Y(3)}V${f}`
  } else {
    const t = s / 3
    const ty = sh / 3
    const gx = (k: number): number => snapStroke(pad + k * t, 1, dpr)
    const gy = (k: number): number => snapStroke(pad + k * ty, 1, dpr)
    const e = pad + s
    const f = pad + sh
    ortho = `M${gx(1)} ${pad}V${f}M${gx(2)} ${pad}V${f}M${pad} ${gy(1)}H${e}M${pad} ${gy(2)}H${e}`
    diag = `M${q(0, 0)}L${q(1 / 3, 1 / 3)}M${q(1, 0)}L${q(2 / 3, 1 / 3)}M${q(0, 1)}L${q(1 / 3, 2 / 3)}M${q(1, 1)}L${q(2 / 3, 2 / 3)}`
  }

  // ------------------------------------------------------------------------------------------- audit
  if (!o.numbers) {
    audit.expected = [...set.tokens, ...set.transit].map((t) => t.id)
    for (const r of audit.regions) {
      for (const b of r.boxes) {
        if (b.more) {
          audit.chips++
          audit.drawn.push(...b.more.map((id) => `(${id})`))
        } else audit.drawn.push(b.id)
      }
    }
  }
  return {
    style: o.style, lagnaVaries: set.lagnaVaries, s, sh, pad, W, H, z, dpr, drewDegrees, cells, ortho, diag, frame, clip, ground, lagnaLines, lagnaEdge, ring, numerals, furniture, centre, tokens, separators, kring, av, ko, koDots, badges, unplaced, audit,
  }
}

// ---------------------------------------------------------------------------------------------------
// verify() (DESIGN §4.6)
// ---------------------------------------------------------------------------------------------------

/**
 * A varga tile's edge (ChartView's `compact` ref, the Vargas grid's 204 px track less the pad). DESIGN §5 Vargas sets
 * the grid's floor where CHART1's D7 bhāva 5 (Ve Su Ma Sa Me) still packs: 200 with the prototype's 8.5 px XS numerals.
 * SCOPE I4's 10 px minimum widens that numeral's box by 1.5 px; at 202 the [Ma Sa] row packs on the crowded rung (the
 * same 10 px type), and every North Ṣoḍaśavarga of CHART1 is still clean.
 */
export const TILE_EDGE = 202
/**
 * A double varga tile's edge, for a tile that is not whole at TILE_EDGE (`drawsWhole`, ChartView `onFit`), before its
 * span is measured (`doubleTileEdge`): two 204 px tracks and the 1440 grid's 20.5 px gap, less the pad (the compact tier
 * measures it at 411 … 413). Size class M, where the lagna and the nine grahas in any one cell pack in every style at DPR
 * 1 and 2 (chartScene.test.ts; U2.md §6).
 */
export const TILE_DOUBLE_EDGE = 426
/**
 * The greatest edge a double tile is drawn at: the double tile holds any load at every edge from 411 up to here, class M
 * and L, DPR 1 and 2, sign labels on and off (chartScene.test.ts; U2.md §6). Two 224 px rows and their 6 px gap less the
 * 20 px title row and the pad give 432; a foot row (an extra varga's) adds its own height to each row.
 */
export const TILE_DOUBLE_MAX = 470

/**
 * A double tile's edge from the span it is given (issue U2-f2-3: it was asked for TILE_DOUBLE_EDGE whatever its cell,
 * so where the grid's gap is wider than 1440's 20.5 px the drawing stopped short of its two rows and of the frame lines
 * its neighbours keep): the smaller of the span's width (two tracks and the gap between them) and its height under the
 * tile's title row (two rows and the gap, less that row), less the drawing's pad (s + 2 fills the box), floored to a
 * whole pixel, at most TILE_DOUBLE_MAX. 1440: 428.5 × 434, so 426; a wider gap: the rows bind, 432, a drawing 454 px
 * high with its title row, the two rows exactly. Every double in one grid has the same span, so they share one edge and
 * one height. ChartView floors its edge to the width it is given as well (`size` is the cap).
 */
export function doubleTileEdge(width: number, height: number): number {
  return Math.min(TILE_DOUBLE_MAX, Math.floor(Math.min(width, height) - 2))
}

/**
 * The widest a double tile is drawn: two 204 px tracks and the widest gap a grid spreads between them (four tracks in
 * a canvas just short of five: (5 · 204 + 4 · 10 − 4 · 204) / 3 ≈ 81 px), less the pad. The size class follows the
 * shorter edge (the height, at most TILE_DOUBLE_MAX), so a wider drawing only gives its cells more room.
 */
export const TILE_DOUBLE_MAX_W = 500

/**
 * A double tile's drawing (issue U2-q2-3): its span's width (two tracks and the gap between them) and its height under
 * the title row (two rows and the gap between them, less that row), each less the pad and floored, the height at most
 * TILE_DOUBLE_MAX and the width at most TILE_DOUBLE_MAX_W. The host draws the chart to that rectangle (ChartView `size`
 * `s` and `height` `sh`), so its frame stands on its two tracks' outer column lines and its two rows' row lines at
 * every window width. A square (`doubleTileEdge`) could not: the grid spreads its tracks edge to edge, so the span is
 * square only where the column gap is the row gap plus the title row (26 px), and was 428.5 × 434 at 1440 with the
 * inspector, 447 × 434 without it, 446 × 434 and 413 × 434 at 1280: the drawing stopped 5 to 21 px short of a frame
 * line beside it. The rectangle differs from a square by at most a few per cent (1.3 % at 1440 with the inspector);
 * every proportion runs on its own axis (`SceneOptions.sh`).
 */
export function doubleTileSpan(width: number, height: number): { s: number; sh: number } {
  return { s: Math.min(TILE_DOUBLE_MAX_W, Math.floor(width - 2)), sh: Math.min(TILE_DOUBLE_MAX, Math.floor(height - 2)) }
}

/**
 * A double tile's drawing from its span's measured edges (page px) and the device pixel ratio (QA coh-q2: the free side
 * of a double one device pixel inside its column partner's frame line). The grid spreads its tracks with a fractional
 * gap, and the browser sets each drawing on the device grid (a replaced box's paint offset is snapped to the device
 * pixel), so a partner's frame line is its device-snapped cell edge less the pad. Floored to a whole CSS px
 * (`doubleTileSpan`), the span's width left the free side 0.4 CSS px short, a device pixel at DPR 2: measured 443 for a
 * 445.4 px span at 1440 and 411 for 413.4 at 1280, the double's right line at device x 1388 / 1260 against its partners'
 * 1389 / 1261. The width edge here is the span's device-snapped width less the pad: a whole number of device pixels
 * (411.5 at DPR 2 for that 1280 span), so both side lines fall on the partners' wherever the drawing stands (its first
 * track's line or its last's), at most TILE_DOUBLE_MAX_W. The height edge is `doubleTileSpan`'s: the rows are whole px.
 */
export function doubleTileSpanAt(left: number, right: number, height: number, dpr: number): { s: number; sh: number } {
  const d = dpr > 0 ? dpr : 1
  const w = (Math.round(right * d) - Math.round(left * d)) / d
  return { s: Math.min(TILE_DOUBLE_MAX_W, w - 2), sh: Math.min(TILE_DOUBLE_MAX, Math.floor(height - 2)) }
}

/**
 * Whether a drawn chart is its fit edge's square, so that its own scene answers `onFit` (ChartView): drawn at the fit
 * edge, and square. Round U2-f4: the drawn scene answered wherever its width was the fit edge, so a double tile whose
 * stage still lagged at the single cell's width was judged at 202 × its span's 432, a taller drawing with more room,
 * where the e2e chart's D2 is whole in every style (it is not at the 202 square): the tile turned single, then double
 * again, without end (React's update-depth error after the Scheme menu's round trip).
 */
export function isFitSquare(s: number, sh: number | undefined, fitEdge: number): boolean {
  return s === fitEdge && (sh === undefined || sh === s)
}

/**
 * The edges a chart is drawn at in its stage (ChartView): the width edge `s` is the reference edge, or the stage's
 * width less the pad where that is narrower (floored, never under `min`; the reference before the stage is measured).
 * The height edge `sh` is the host's `height` (a Vargas double tile's span under its title row, `doubleTileSpan`),
 * floored, where the stage holds the reference edge; where it is narrower, the host's rectangle is drawn smaller as a
 * whole (`height · s / ref`, floored, never under `min`), never stretched; undefined (square) without a host height.
 *
 * So the drawn height never exceeds the host's (s ≤ ref): a stage that lags its host's layout can only shorten the
 * drawing for that moment, never raise the box a host measures. Round U2-f4 (QA q3 new defect 2) asked for the height
 * to be the host's whatever the stage: that drew the e2e's narrowed D2 tile (a 140 px stage) at 138 × 432, three times
 * as tall as wide, where the uniform scale draws 138 × 133; the latch the QA measured (448 and 470 against the rows'
 * 432) was the grid's measure of the tile's own box, which the grid now takes from the single tiles' rows.
 *
 * Where the stage holds the reference edge, the edge is the reference itself, not floored: a host may give a double
 * tile's width at device-pixel resolution (`doubleTileSpanAt`, 411.5 at DPR 2), and flooring it to 411 put the free side
 * a device pixel off its partner's line (QA coh-q2). For a whole-pixel reference nothing changes (floor(room) ≥ ref
 * exactly when room ≥ ref).
 */
export function stageEdges(ref: number, stage: number | null, pad: number, min: number, height?: number): { s: number; sh: number | undefined } {
  const room = stage === null ? ref : stage - 2 * pad
  const s = stage === null ? ref : Math.max(min, room >= ref ? ref : Math.floor(room))
  if (height === undefined) return { s, sh: undefined }
  return { s, sh: Math.max(min, s === ref ? Math.floor(height) : Math.floor((height * s) / ref)) }
}

/**
 * Whether a chart draws every body in its own cell at its class's own type: no "+n" chip, no protected token drawn
 * without room (verify() reports both) and no chart set at the minimum font for a crowded cell (`Audit.crowdAb`, issue
 * U2-w2r-4). It is room, not geometry: a chart that is not whole at its edge (ChartView `onFit`) is drawn at a larger
 * one (the Vargas grid's one edge, `vargaView.searchTileEdge`; the Home brief's and the intake preview's ladder), where
 * its load packs at its class's type (U2.md §6), never a chip or a smaller type. This is the one rule every host reads
 * (issue U2-f2-2): no host keeps a list of vargas of its own. Under the 10 px floor at every DPR (SCOPE I4) DPR 2 holds
 * what DPR 1 holds, and what is not whole at 202 is structurally crowded: Parāśara's D2 puts all ten bodies in two signs
 * (not whole for 31 %, 47 % and 33 % of 300 seeded births in North, South and East at DPR 2, U2.md §6), D30 uses ten
 * signs (CHART1 in South and East), and a crowded D1 or D3 cell (the e2e chart's East Leo) is not whole either.
 */
export function drawsWhole(A: Pick<Audit, 'chips' | 'unfit' | 'crowdAb'>): boolean {
  return A.chips === 0 && A.unfit === 0 && A.crowdAb === undefined
}

/** Problems of one rendered chart; [] when it is clean. */
export function verifyScene(A: Audit): string[] {
  const out: string[] = []
  const tag = `${A.key} ${A.style} s=${A.s}`
  for (const n of A.notes) out.push(`${tag}: ${n}`)
  const drawn = A.drawn.filter((x) => !x.startsWith('('))
  if (A.chips) out.push(`${tag}: overflow chip used (${A.drawn.filter((x) => x.startsWith('(')).join(' ')})`)
  else if ([...drawn].sort().join(',') !== [...A.expected].sort().join(',')) out.push(`${tag}: drawn set ${[...drawn].sort().join(',')} ≠ engine set ${[...A.expected].sort().join(',')}`)
  const all = A.regions.flatMap((r) => r.boxes)
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i] as Box & { id: string }
      const b = all[j] as Box & { id: string }
      if (a.x0 < b.x1 - 0.3 && b.x0 < a.x1 - 0.3 && a.y0 < b.y1 - 0.3 && b.y0 < a.y1 - 0.3) out.push(`${tag}: overlap ${a.id}/${b.id}`)
    }
  }
  for (const a of all) {
    if (!a.ll) continue
    for (const b of all) if (b !== a && a.x0 < b.x1 - 0.3 && b.x0 < a.x1 - 0.3 && b.y0 > a.y0 && b.y0 < a.y1 + LL_CLEAR - 0.05) out.push(`${tag}: the rule under ${a.id} crowds ${b.id}`)
  }
  // a superscript marker run is ink of its token: its box must hold it, so the checks above see it (D26, DESIGN §4.6 rule 3)
  for (const a of all) {
    const u = a.sup
    if (u && (u.x0 < a.x0 - 0.05 || u.x1 > a.x1 + 0.05 || u.y0 < a.y0 - 0.05 || u.y1 > a.y1 + 0.05)) out.push(`${tag}: the superscript of ${a.id} leaves its token box`)
  }
  for (const r of A.regions) {
    for (const b of r.boxes) {
      for (const [x, y] of [
        [b.x0, b.y0],
        [b.x1, b.y0],
        [b.x0, b.y1],
        [b.x1, b.y1],
      ] as const) {
        if (!inConvex(r.poly, x, y, 1)) {
          out.push(`${tag}: ${b.id} leaves its region`)
          break
        }
      }
      for (const nb of [...A.numerals, ...r.avoid]) {
        if (avoidGap(b, nb) < -1e-6) {
          out.push(`${tag}: ${b.id} touches furniture`)
          break
        }
      }
    }
  }
  // a rule (the lagna lord's, a dotted underline in its slot) runs under its glyph's ink, never through it (issue U2-qa1-1)
  for (const b of all) {
    const g = b.glyph
    const u = b.rule
    if (g && u && u.x0 < g.x1 && g.x0 < u.x1 && u.y0 - g.y1 < RULE_GLYPH_MIN - 0.01) out.push(`${tag}: the rule under ${b.id} strikes its glyph (${r2(u.y0 - g.y1)} px)`)
  }
  // an open mark's dotted rule (Wave 2A U2-f3 item 2): under its mark's ink by RULE_GLYPH_MIN, never through it, as long
  // as that ink, and inside its token's box (so the checks above see it)
  for (const b of all) {
    for (const k of b.marks ?? []) {
      const u = k.rule
      if (u.y0 - k.over.y1 < RULE_GLYPH_MIN - 0.01) out.push(`${tag}: the dotted rule under an open mark of ${b.id} strikes it (${r2(u.y0 - k.over.y1)} px)`)
      if (u.x1 - u.x0 < 2) out.push(`${tag}: the dotted rule under an open mark of ${b.id} is ${r2(u.x1 - u.x0)} px long`)
      if (u.x0 < b.x0 - 0.05 || u.x1 > b.x1 + 0.05 || u.y0 < b.y0 - 0.05 || u.y1 > b.y1 + 0.05) out.push(`${tag}: the dotted rule under an open mark of ${b.id} leaves its token box`)
    }
  }
  for (const r of A.regions) {
    if (!r.sep) continue
    const { x1, x2, y } = r.sep
    // the separator must clear every token's ink by SEP_CLEAR (less a hair for float noise), and stay in its cell
    for (const b of r.boxes) if (b.x0 < x2 && x1 < b.x1 && b.y0 < y + SEP_W / 2 + SEP_CLEAR - 0.05 && y - SEP_W / 2 - SEP_CLEAR + 0.05 < b.y1) out.push(`${tag}: ${b.id} crowds the transit separator`)
    // and a natal rule above it by SEP_RULE_CLEAR, so the two strokes never read as one double rule (issue U2-qa1-13)
    for (const b of r.boxes) {
      const u = b.rule
      if (u && u.x0 < x2 && x1 < u.x1 && u.y1 <= y && y - SEP_W / 2 - u.y1 < SEP_RULE_CLEAR - 0.05) out.push(`${tag}: the transit separator crowds the rule under ${b.id} (${r2(y - SEP_W / 2 - u.y1)} px)`)
    }
    if (!inConvex(r.poly, x1, y, 1) || !inConvex(r.poly, x2, y, 1)) out.push(`${tag}: transit separator leaves its region`)
  }
  // the focused graha's pill: the ground outside its stroke (to every other token's ink) is PILL_CLEAR, or in a crowded
  // cell at least the ground inside it, never under PILL_CLEAR_MIN (issue U2-qa2-4: `Ke [Mo] Me` read as one word with
  // 3.6 px inside the stroke and 1.7 outside); off the numerals and furniture; PILL_EDGE inside its cell
  for (const r of A.regions) {
    const pl = r.pill
    if (!pl) continue
    const own = r.boxes.find((b) => b.id === pl.id)?.ink
    const inner = own ? Math.min(own.x0 - pl.x0, pl.x1 - own.x1, own.y0 - pl.y0, pl.y1 - own.y1) - PILL_HALF : PILL_CLEAR
    const need = Math.max(PILL_CLEAR_MIN, Math.min(PILL_CLEAR, inner))
    for (const b of r.boxes) {
      if (b.id === pl.id) continue
      const k = b.ink ?? b
      const outer = Math.max(k.x0 - pl.x1, pl.x0 - k.x1, k.y0 - pl.y1, pl.y0 - k.y1) - PILL_HALF
      if (outer < need - 0.01) out.push(`${tag}: the pill of ${pl.id} crowds ${b.id} (${r2(outer)} px outside its stroke, ${r2(inner)} inside)`)
    }
    for (const nb of r.avoid) if (avoidGap(pl, nb) < -1e-6) out.push(`${tag}: the pill of ${pl.id} touches furniture`)
    if (r.cell && roundRectClearance(r.cell, (pl.x0 + pl.x1) / 2, (pl.y0 + pl.y1) / 2, (pl.x1 - pl.x0) / 2, (pl.y1 - pl.y0) / 2, PILL_RX) < PILL_EDGE - 0.01) out.push(`${tag}: the pill of ${pl.id} crowds its cell's lines`)
  }
  // the figure's rings (IN-yoga §2), every ring-able token's whatever the ring set: RING_PAD round its own ink (2 px
  // between the ink and the stroke's inner edge); RING_SEP between two rings' strokes; RING_OUT from the stroke to any
  // other ink; off the numerals and furniture; PILL_EDGE from its cell's lines to its stroke's outer edge's
  for (const r of A.regions) {
    const rings = r.rings ?? []
    const ringIds = new Set(rings.map((q) => q.id))
    for (const [i, pl] of rings.entries()) {
      const own = r.boxes.find((b) => b.id === pl.id)?.ink
      const inner = own ? Math.min(own.x0 - pl.x0, pl.x1 - own.x1, own.y0 - pl.y0, pl.y1 - own.y1) - RING_HALF : -Infinity
      if (inner < RING_PAD - RING_HALF - 0.01) out.push(`${tag}: the ring of ${pl.id} keeps ${r2(inner)} px inside its stroke (${RING_PAD - RING_HALF})`)
      for (const b of r.boxes) {
        if (b.id === pl.id || ringIds.has(b.id)) continue
        const k = b.ink ?? b
        const outer = Math.max(k.x0 - pl.x1, pl.x0 - k.x1, k.y0 - pl.y1, pl.y0 - k.y1) - RING_HALF
        if (outer < RING_OUT - 0.01) out.push(`${tag}: the ring of ${pl.id} crowds ${b.id} (${r2(outer)} px outside its stroke)`)
      }
      for (const q of rings.slice(i + 1)) {
        const between = Math.max(q.x0 - pl.x1, pl.x0 - q.x1, q.y0 - pl.y1, pl.y0 - q.y1) - 2 * RING_HALF
        if (between < RING_SEP - 0.01) out.push(`${tag}: the rings of ${pl.id} and ${q.id} touch (${r2(between)} px between their strokes)`)
      }
      for (const nb of r.avoid) if (avoidGap(pl, nb) < RING_HALF - 1e-6) out.push(`${tag}: the ring of ${pl.id} touches furniture`)
      if (r.cell && roundRectClearance(r.cell, (pl.x0 + pl.x1) / 2, (pl.y0 + pl.y1) / 2, (pl.x1 - pl.x0) / 2, (pl.y1 - pl.y0) / 2, PILL_RX) < PILL_EDGE + RING_HALF - PILL_HALF - 0.01) out.push(`${tag}: the ring of ${pl.id} crowds its cell's lines`)
    }
  }
  // the figure's badges (IN-yoga §13.2): inside the cell by LINE_CLEAR, BADGE_CLEAR from every ink, ring, piece of
  // furniture, other badge and leader, and reading as its own: by nearness (no graha its clause does not name, and no
  // badge of such a graha, nearer than its anchor; its centre in its mark's span or nearer its anchor's centre than any
  // such graha's), or by its leader, which ends LEADER_SHORT short of its graha's mark, keeps BADGE_CLEAR of every other
  // mark and stands the badge centred over that mark
  for (const r of A.regions) {
    const bs = r.badges ?? []
    for (const [i, bd] of bs.entries()) {
      const at = `${tag}: the badge ${bd.id}`
      const inks: { box: Box; what: string; own: boolean }[] = [
        ...r.boxes.map((b) => ({ box: b.ink ?? b, what: b.id, own: b.id === bd.subject })),
        ...(r.rings ?? []).map((q) => ({ box: { x0: q.x0 - RING_HALF, y0: q.y0 - RING_HALF, x1: q.x1 + RING_HALF, y1: q.y1 + RING_HALF }, what: `the ring of ${q.id}`, own: q.id === bd.subject })),
      ]
      if (r.cell && numClearance(r.cell, (bd.x0 + bd.x1) / 2, (bd.y0 + bd.y1) / 2, (bd.x1 - bd.x0) / 2, (bd.y1 - bd.y0) / 2, 0) < LINE_CLEAR - 0.01) out.push(`${at} crowds its cell's lines`)
      for (const k of inks) {
        const g = axisGap(bd, k.box)
        if (g < BADGE_CLEAR - 0.01) out.push(`${at} crowds ${k.what} (${r2(g)} px)`)
      }
      const furn = r.furniture ?? r.avoid
      for (const a of furn) if (avoidGap(bd, a) < BADGE_CLEAR - 0.01) out.push(`${at} touches furniture`)
      for (const q of bs.slice(i + 1)) if (axisGap(bd, q) < BADGE_CLEAR - 0.01) out.push(`${at} and the badge ${q.id} touch`)
      // on its rows: its centre within BADGE_ROW_TOL of each token row's it reaches into, its top a badge's beside it
      for (const t of bd.rows) if (t.y1 > bd.y0 + 1e-6 && t.y0 < bd.y1 - 1e-6 && Math.abs((t.y0 + t.y1) / 2 - (bd.y0 + bd.y1) / 2) > BADGE_ROW_TOL + 0.01) out.push(`${at} stands ${r2(Math.abs((t.y0 + t.y1) / 2 - (bd.y0 + bd.y1) / 2))} px off the centre of the token row beside it`)
      for (const q of bs.slice(i + 1)) if (q.y1 > bd.y0 + 1e-6 && q.y0 < bd.y1 - 1e-6 && Math.abs(q.y0 - bd.y0) > 0.01) out.push(`${at} and the badge ${q.id} beside it have tops ${r2(Math.abs(q.y0 - bd.y0))} px apart`)
      for (const q of bs) if (q !== bd && q.leader && axisGap(bd, leaderBox(q.leader)) < BADGE_CLEAR - 0.01) out.push(`${at} crowds the leader of ${q.id}`)
      if (bd.leader) {
        const l = bd.leader
        const lb = leaderBox(l)
        const end = l.y1 === l.y2 ? Math.min(Math.abs(l.x2 - bd.mark.x0), Math.abs(l.x2 - bd.mark.x1)) : Math.min(Math.abs(l.y2 - bd.mark.y0), Math.abs(l.y2 - bd.mark.y1))
        const starts = l.y1 === l.y2 ? l.x1 === bd.x0 || l.x1 === bd.x1 : l.y1 === bd.y0 || l.y1 === bd.y1
        if (!starts || Math.abs(end - LEADER_SHORT) > 0.01 || boxGap(lb, bd.mark) < LEADER_SHORT - 0.01) out.push(`${at}: its leader does not run from the badge to ${LEADER_SHORT} px short of its graha`)
        // its foot on the outline's straight run, LEADER_FOOT inside the badge's ends (never its rounded corner)
        const foot = leaderDown(l) ? Math.min(l.x1 - bd.x0, bd.x1 - l.x1) : Math.min(l.y1 - bd.y0, bd.y1 - l.y1)
        if (foot < LEADER_FOOT - 0.01) out.push(`${at}: its leader meets the badge ${r2(foot)} px from its end (${LEADER_FOOT} at least)`)
        // centred on another graha at least as near as its own, it reads as that graha's
        const on = centredOn(bd, l, bd.anchor, bd.names, bd.grahas)
        if (on !== null) out.push(`${at} stands centred on ${on}, which its clause does not name, as near as its own graha`)
        if (!centredOver(bd, l, bd.mark)) out.push(`${at} is not centred over its graha's mark across its leader`)
        for (const k of inks) if (!k.own && axisGap(lb, k.box) < BADGE_CLEAR - 0.01) out.push(`${at}: its leader crowds ${k.what}`)
        for (const a of furn) if (avoidGap(lb, a) < BADGE_CLEAR - 0.01) out.push(`${at}: its leader touches furniture`)
        for (const q of bs) if (q !== bd && axisGap(lb, q) < BADGE_CLEAR - 0.01) out.push(`${at}: its leader crowds the badge ${q.id}`)
        for (const q of bs) if (q !== bd && q.leader && axisGap(lb, leaderBox(q.leader)) < BADGE_CLEAR - 0.01) out.push(`${at}: its leader and the leader of ${q.id} touch`)
        continue
      }
      const own = boxGap(bd, bd.anchor)
      for (const g of bd.grahas) if (!bd.names.includes(g.id) && boxGap(bd, g) <= own) out.push(`${at} stands nearer ${g.id}, which its clause does not name, than its own mark`)
      const off = centredElsewhere(bd, bd.mark, bd.anchor, bd.names, bd.grahas)
      if (off !== null) out.push(`${at} stands centred nearer ${off}, which its clause does not name, than its own mark`)
      for (const q of bs) if (q !== bd && q.subject !== null && !bd.names.includes(q.subject) && boxGap(bd, q) <= own) out.push(`${at} stands nearer the badge ${q.id} of ${q.subject} than its own mark`)
    }
  }
  for (const n of A.numClear) {
    const c = numClearance(n.poly, n.x, n.y, n.hw, n.hh, n.r)
    if (c < NUM_CLEAR - 0.01) out.push(`${tag}: numeral ${n.label}${n.r ? ' ring' : ''} only ${r2(c)} px from a cell edge`)
  }
  // every box keeps LINE_CLEAR from its cell's lines, square to each (issue U2-cq2): the hovered house's lines are
  // HOVER_W wide, so 1 px of ground stays between their ink and any token, chip or aṣṭakavarga number
  for (const r of A.regions) {
    if (!r.cell) continue
    for (const b of r.boxes) {
      const c = numClearance(r.cell, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, 0)
      if (c < LINE_CLEAR - 0.01) out.push(`${tag}: ${b.id} crowds its cell's lines (${r2(c)} px from a line's centre; the hover's ${HOVER_W} px line needs ${LINE_CLEAR})`)
    }
  }
  // a rule beside North's lagna bars stays off their height (issue U2-cq2): two saffron strokes in line read as one run
  for (const b of all) {
    const u = b.rule
    if (!u) continue
    for (const bar of A.bars) {
      const dx = Math.max(bar.x0 - u.x1, u.x0 - bar.x1)
      const dy = Math.max(bar.y0 - u.y1, u.y0 - bar.y1)
      if (dx < LAGNA_RUN_H - 0.01 && dy < LAGNA_RUN_V - 0.01) out.push(`${tag}: the rule under ${b.id} runs on with a lagna bar (${r2(dy)} px off its height, ${r2(Math.max(0, dx))} px from it)`)
    }
  }
  return out
}
