/**
 * Deterministic chart-token packer (DESIGN.md §4.3–§4.5), ported from the prototype's chart.js `tokenWidth`, `llExtra`,
 * `bandInterval`, `distribute` and `pack` (the prototype's `selExtra` is gone with the pill's reserved room). Pure: the text metrics come in as a function, so the unit tests
 * run it on `testMeasure` and the app on the measured Inter advances (measure.ts).
 *
 * Ladder per region (reading order is always kept):
 *   numeral gap ngap → nminGap (outermost), then token gap gap → minGap, then detail dm → deg → none;
 *   inside each rung: rows 1…max (balanced, then greedy), each tried at a vertical nudge 0, −1, +1, −2, +2 … px.
 * The layout never depends on the selection: the focused graha's pill is an overlay the scene fits into the room the
 * static layout leaves (chartScene `pillOf`), so selecting a graha never moves a token (issue U2-qa1-12).
 *   Crowded rungs (`DenseRung`, DESIGN §4.4) before any fold: one cell, and (issue U2-q2-7) a cell of both natal and
 *   transit tokens as one stack (`denseStack`), before its transit group folds.
 *   Last resort (never on a shipped screen; verify() reports it): fold all but the protected tokens (As, the focused
 *   graha, the lagna lord) into one "+n" chip. A protected token is never folded: when even the protected tokens and the
 *   chip cannot pack, they are drawn anyway on the anchor (`unfit`), and verify() reports them instead of hiding them.
 */
import { chordAt, insetPoly, type Poly } from './geometry'

/** Text advance in CSS px of `text` at `size` px and `weight`, tabular figures, `ls` px letter-spacing after each glyph. */
export type TextWidth = (text: string, size: number, weight: 400 | 500 | 600, ls?: number) => number

/** Old single-size measure kept for measure.ts' DOM-less fallback: 0.6·f per code point. */
export type Measure = (text: string, fontSize: number) => number
export const testMeasure: Measure = (text, f) => 0.6 * f * [...text].length

/** testMeasure with the packer's signature (letter-spacing added after every glyph, as Chromium draws it). */
export const testTextWidth: TextWidth = (text, size, _weight, ls = 0) => testMeasure(text, size) + ls * [...text].length

export type Detail = 'dms' | 'dm' | 'deg' | 'none'

/** The size-class fields the packer reads (chartScene.ts `SizeClass`). */
export interface PackClass {
  ab: number
  dg: number
  mk: number
  /** Marker letter-spacing, MK_LS: Chromium adds it after every glyph, so a two-letter run reads apart. */
  mkLs: number
  /**
   * Space before the marker run: MK_LEAD_SUP (1 px) before a superscript (M and up); MK_LEAD_BASE (none) before a
   * baseline run (XS, S; D26), which is a suffix of its token: only the glyphs' own sidebearings (about 1 to 1.5 px of
   * ink) part `Ju` from its `R`, so the run never reads as a token of its own (issue U2-qa1-5).
   */
  mkLead: number
  /**
   * The least gap after a token that ends in a baseline marker run (MK_GAP, XS and S): at least three times the
   * run's own sidebearing gap, at every rung of the gap ladder, so `JuR Sa` never reads `Ju RSa`. Absent: the gap.
   */
  mkGap?: number
  /** Secondary point (special lagnas, ārūḍhas, upagrahas) size: max(min font, 0.85·ab), D26. */
  sec: number
  /** "+n" chip size. */
  chip: number
  row: number
  gap: number
  minGap: number
  details: readonly Detail[]
  /** The most a baseline or a rule can move when snapped to the device grid: ½ device px (¼ px at DPR 2). */
  snapPad: number
  /** The "+n" chip's text in the chart's numerals (`+३` under Devanagari numerals); Latin digits when absent. */
  chipLabel?: (n: number) => string
  /**
   * Ink top of a superscript marker run above its token's baseline, px, snap included (`supInkTop`): the 10 px floor's
   * marker (SCOPE I4) rises above the glyph's 0.78 ab at M, so the rows under a pill or a rule must leave it room. Absent or
   * 0: the class draws its markers on the baseline (XS, S).
   */
  supTop?: number
  /** The crowded cell's rungs (`DenseRung`), tried in order after the class's own ladder and before any chip. */
  dense?: readonly DenseRung[]
  /**
   * The least ink ground between two rows, where it is more than a clearance's own (LL_CLEAR under a rule, SUP_CLEAR
   * over a superscript): the figure's rings (chartScene `ringClass`, IN-yoga §2), which need room round each token's
   * ink. Absent: each clearance its own.
   */
  clear?: number
}

/**
 * A crowded cell's rung (issue U2-cf1-0: the traditional chart draws every graha in its house, however many share it).
 * Where the class's own ladder cannot pack a cell, it is packed again with the rows closed to the token box's pitch
 * (`row`, ab + 1: two rows' boxes still clear each other and their ink keeps about 3.5 px), the token gap and the gap
 * after a marker run at `gap` / `mkGap` (never under DENSE_GAP: the break between two tokens stays at least twice the
 * widest break inside one, issue U2-cq2), the cell lines at `inset` (measured square to each line, never along the
 * row: LINE_CLEAR, so a hovered house's 2 px line keeps 1 px of ground) and the numerals and furniture at `agap`, over
 * the cell's whole room (`PackRegion.dense`). Each row reserves only its own rule and each pitch only what the row
 * above it carries (`tryRows`). The last rung may need the chart's minimum font (`ab`, D26: 9 CSS px at DPR 2); the
 * scene then sets the whole chart at that type, never one cell apart (chartScene `buildScene`, issue U2-w2r-4: one
 * abbreviation size per chart), and a varga tile so set is drawn double. Only when every rung fails is a chip drawn,
 * and verify() still reports it.
 */
export interface DenseRung {
  row: number
  gap: number
  mkGap: number
  inset: number
  agap: number
  /**
   * The crowded rung's abbreviation size, where it is under the class's (`crowdedClass`): the chart's minimum font. A
   * cell packed on it sets the whole chart at that size (chartScene `buildScene`).
   */
  ab?: number
}

/** The least gap between two tokens on a crowded rung, and after a marker run (issue U2-cq2: 2 px read as one word). */
export const DENSE_GAP = 3
/**
 * How far every token box keeps from the centre of its cell's lines, square to the line: a hovered house's lines are
 * drawn 2 px wide (chartScene `HOVER_W`), so their ink reaches 1 px into the cell and 1 px of ground stays.
 */
export const LINE_CLEAR = 2

export interface PackToken {
  id: string
  abbr: string
  /** Text markers in their fixed order (R then C), already filtered for the size class; '' for none. */
  mk: string
  arrow: 'up' | 'down' | null
  /** Degree text per detail level ('' when the token has no degree). */
  degText: (d: Detail) => string
  kind: 'natal' | 'transit' | 'secondary' | 'more'
  as: boolean
  ll: boolean
  /** The focused graha: never folded into a chip. It takes no room of its own (its pill is an overlay). */
  sel: boolean
  /**
   * The dotted "varies with birth time" underline (unknown time, UT-7) runs in the lagna lord's rule slot, so the packer
   * reserves it like that rule: set only under an abbreviation with a descender (chartScene `VU_Y`; elsewhere the
   * underline sits inside the glyph's foot). Never set together with `ll` (a varying lagna lord's rule is dotted instead).
   */
  vu?: boolean
  /**
   * The abbreviation's ink hangs below the baseline (a Latin descender, a Devanagari u / ū / ṛ sign: chartScene
   * `hangsBelow`): its foot is HANG_DESC deep and a rule under it drops below that ink (`ruleY`), never through it.
   */
  hang?: boolean
  /** For a "+n" chip: the ids it hides. */
  hidden?: readonly string[]
}

export interface AvoidBox {
  x0: number
  y0: number
  x1: number
  y1: number
  /** Furniture that reserves its whole band (East triangles): no token row may touch it. */
  full?: boolean
  /**
   * A round piece of furniture (North's Moon ring, its clearance included): the shape the rows avoid and verify() holds
   * them off, the box being only its bounds. A row that passes over or under the ring's top or foot is cut by the ring's
   * own chord at the row's ink, not by the square round it, which cost a corner triangle holding the Moon's sign the
   * room of a whole token beside the ring (a North XS triangle with the Moon and two more grahas, one of them
   * retrograde, folded a chip at the 10 px floor).
   */
  circle?: { cx: number; cy: number; r: number }
}

/**
 * The x extent of an avoid shape inside the horizontal band [ya, yb], or null where the band misses it: the box's own
 * width, or a circle's widest chord over the band (its diameter where the band holds its centre's height).
 */
export function avoidSpan(a: AvoidBox, ya: number, yb: number): [number, number] | null {
  if (!(yb > a.y0 && ya < a.y1)) return null
  const c = a.circle
  if (!c) return [a.x0, a.x1]
  const d = c.cy < ya ? ya - c.cy : c.cy > yb ? c.cy - yb : 0
  if (d >= c.r) return null
  const hw = Math.sqrt(c.r * c.r - d * d)
  return [c.cx - hw, c.cx + hw]
}

/**
 * The ground between a box and an avoid shape: the larger of the two axis gaps for a box (negative where they overlap),
 * the distance from the box to a circle's edge for a round one (negative inside it).
 */
export function avoidGap(b: { x0: number; y0: number; x1: number; y1: number }, a: AvoidBox): number {
  const c = a.circle
  if (!c) return Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1)
  const dx = Math.max(b.x0 - c.cx, 0, c.cx - b.x1)
  const dy = Math.max(b.y0 - c.cy, 0, c.cy - b.y1)
  return Math.hypot(dx, dy) - c.r
}

export interface PackRegion {
  poly: Poly
  anchor: readonly [number, number]
  inset: number
  ymin: number
  ymax: number
  avoid: readonly AvoidBox[]
  /** Numeral / furniture clearances to try, in order (DESIGN §4.1 ngap → nminGap). */
  agaps: readonly number[]
  /**
   * The whole room a crowded rung (`DenseRung`) may use where it is larger than the region: South's whole cell (the rung
   * insets it) above its furniture, whose boxes in `avoid` reserve their whole band (`full`: the bhāva number keeps a
   * baseline of its own, issue U2-w2r-6); East's triangle above XS, whose corner furniture the crowded rung shares at
   * `agap` (the class's token gap: with the box's own 2 px, 7–8 px of ground, as XS already shares it, issue U2-f2-4).
   */
  dense?: Pick<PackRegion, 'poly' | 'anchor' | 'ymin' | 'ymax' | 'avoid'> & { agap?: number }
  /**
   * Where no lagna-lord rule (or rule-slot underline) may run: North's houses 2 and 12 beside the two lagna bars over
   * house 1. A rule at the bars' height reads as one saffron run with them (issue U2-cq2), so a row whose rule would
   * fall in a zone is moved (another nudge, another split) as if the room ended there.
   */
  ruleAvoid?: readonly AvoidBox[]
}

export interface PackedItem {
  t: PackToken
  w: number
  /** The gap after this item when another follows it in the row (`gapAfter`). */
  g: number
}
export interface PackedRow {
  y0: number
  iv: readonly [number, number]
  items: PackedItem[]
}
export interface PackLayout {
  rows: PackedRow[]
  detail: Detail
  gap: number
  agap: number
  pitch: number
  /** The row band height the rows were packed at (the class's `row`, or the crowded rung's). */
  row: number
  /** Packed on the crowded rung (`DenseRung`), in `PackRegion.dense` where the region has one. */
  dense?: boolean
  /** The abbreviation size the rows were packed at where a crowded rung set it under the class's (`crowdedClass`). */
  ab?: number
  /** Tokens folded into a chip (0 on every shipped screen). */
  more: number
  /**
   * Protected tokens (As, the focused graha, the lagna lord) drawn although they do not fit even beside the chip: they
   * stay visible on the anchor and verify() reports them (never hidden in the chip). Absent on every packed layout.
   */
  unfit?: readonly string[]
}

/** Letter-spacing of the marker run; Chromium adds it after every glyph, the last one included (DESIGN §4.3). */
export const MK_LS = 0.6
/** Space before a superscript marker (DESIGN §4.3 `1 + tw(mk)`). */
export const MK_LEAD_SUP = 1
/**
 * Space before a baseline marker run (XS, S; D26): none. The run is a suffix: the abbreviation's last glyph and the
 * marker's first part by their sidebearings alone (Inter 600: `u`+`R` 1.4 px of ink at 11 / 9 px, `e`+`C` 0.9), the
 * marker's grey and its 9 px set it apart from the letters, and the gap to the next token is MK_GAP or more.
 */
export const MK_LEAD_BASE = 0
/**
 * Least gap after a token ending in a baseline marker run (XS, S): with the next glyph's sidebearing (0.24 px at least)
 * it puts at least 4.2 px of ink between `R` and the next token, three times the widest run lead (1.4 px).
 */
export const MK_GAP = 4
/** Cap height of the bundled Inter per em (0.727; the marker run's own top is `SUP_CAP`, with a hair of slack). */
export const CAP_H = 0.727
/**
 * How far a baseline marker run (XS, S) is raised: until its capitals' top meets its token's (CAP_H · (ab − mk)), and
 * at least 1 px, so its foot floats clear of the baseline. On the baseline a 9 px C is exactly as tall as the 11 px
 * token's x-height, so `MeC` read as the lowercase word `Mec` (issue U2-qa2-2, in every theme: the grey alone is lost
 * in the high-contrast themes, where --text-2 is near the ink); raised to the cap line it reads as a capital mark.
 * The run's ink top stays at the token's cap (under the glyph's 0.78 ab box), so the packer reserves nothing for it.
 */
export function baselineRise(ab: number, mk: number): number {
  return Math.max(1, CAP_H * (ab - mk))
}
export const ARROW_W = 6
/** Lagna-lord underline: 1.5 px rule centred 2.5 px under the baseline, clearing the next row's ink by 1.5 px. */
export const LL_Y = 2.5
export const LL_W = 1.5
export const LL_CLEAR = 1.5
/**
 * Ink depth below the baseline of an abbreviation that hangs (`PackToken.hang`), per em of its size, measured in Chromium
 * on the bundled faces at 600: Noto Sans Devanagari ū 0.277, u 0.268, ṛ 0.268, nukta 0.201; Inter g 0.216, p / q / j
 * 0.204, y 0.208.
 */
export const HANG_DESC = 0.28
/** Ink kept between a hanging glyph's foot and the rule under it (the plain rule clears a Latin glyph's foot by 1.6). */
export const RULE_INK_CLEAR = 1.25
/** Baseline offset inside a row band, in ab: base = y0 + row/2 + BASE_K·ab. */
export const BASE_K = 0.364
/** A superscript marker's baseline rises SUP_RISE·ab above its token's (DESIGN §4.3 `base − 0.42·0.68·ab·1.35`). */
export const SUP_RISE = 0.42 * 0.68 * 1.35
/** Cap height of the marker face per em, with a hair of slack (Inter: 0.727). */
export const SUP_CAP = 0.74
/** What a superscript keeps clear of the ink of the row above it (a pill's foot, a chip, a glyph). */
export const SUP_CLEAR = 0.5

/** The class's `supTop`: a superscript run's ink top above the baseline, px, plus the ½ device px its own snap may add. */
export function supInkTop(ab: number, mk: number, snapPad: number): number {
  return SUP_RISE * ab + SUP_CAP * mk + snapPad
}

/** A token that carries a rule under its abbreviation: the lagna lord's, or the dotted "varies" underline. */
export function hasRule(t: Pick<PackToken, 'll' | 'vu'>): boolean {
  return t.ll || t.vu === true
}

/**
 * Where a token's rule is centred below its baseline: LL_Y (2.5 px), or under an abbreviation that hangs below the line
 * (a Devanagari u / ū sign, a Latin descender), past that ink: HANG_DESC of its size, RULE_INK_CLEAR, half the rule
 * (5.08 px at 11 px), so the rule never strikes through the glyph (issue U2-qa1-1).
 */
export function ruleY(t: Pick<PackToken, 'hang' | 'kind'>, z: PackClass): number {
  return ruleOffset(t.hang === true, abbrFont(t, z).size)
}

/** `ruleY` for an abbreviation set at `size` px (the legend's swatch draws the chart's own rule). */
export function ruleOffset(hang: boolean, size: number): number {
  return hang ? HANG_DESC * size + RULE_INK_CLEAR + LL_W / 2 : LL_Y
}

/** The lowest edge of any rule in a list, below the baseline (0 when none carries a rule). */
function ruleFoot(list: readonly PackToken[], z: PackClass): number {
  let f = 0
  for (const t of list) if (hasRule(t)) f = Math.max(f, ruleY(t, z) + LL_W / 2)
  return f
}

/** The gap after a token in a row: the class's MK_GAP after a baseline marker run (XS, S), else the rung's gap. */
export function gapAfter(t: Pick<PackToken, 'mk'>, z: PackClass, gap: number): number {
  return t.mk && z.mkGap !== undefined ? Math.max(gap, z.mkGap) : gap
}

/** Abbreviation font of a token kind: graha/lagna 600 ab, transit 500 ab, secondary 500 sec (D26). */
export function abbrFont(t: Pick<PackToken, 'kind'>, z: PackClass): { size: number; weight: 400 | 500 | 600 } {
  if (t.kind === 'transit') return { size: z.ab, weight: 500 }
  if (t.kind === 'secondary') return { size: z.sec, weight: 500 }
  if (t.kind === 'more') return { size: z.chip, weight: 600 }
  return { size: z.ab, weight: 600 }
}

/**
 * Advance a marker run takes in its token: the lead, then the run's measured advance less its trailing letter-spacing
 * (Chromium adds MK_LS after the last glyph too; that is space, not ink, so the arrow or the degree keeps its own lead
 * and the next token its gap). The `data-w` the e2e compares with the rendered advance stays the measured run.
 */
export function markerAdvance(mk: string, z: PackClass, tw: TextWidth): number {
  return z.mkLead + tw(mk, z.mk, 600, z.mkLs) - z.mkLs
}

/**
 * w(t) of DESIGN §4.3, with the marker run as `markerAdvance` (D26 lead, no trailing tracking). The focused graha takes
 * no pill pad: its pill is an overlay (chartScene `pillOf`), so the selection never reflows a cell.
 */
export function tokenWidth(t: PackToken, z: PackClass, detail: Detail, tw: TextWidth): number {
  if (t.kind === 'more') return tw(t.abbr, z.chip, 600) + 8
  const f = abbrFont(t, z)
  let w = tw(t.abbr, f.size, f.weight)
  if (t.mk) w += markerAdvance(t.mk, z, tw)
  if (t.arrow) w += 1.5 + ARROW_W
  const dt = detail !== 'none' && z.dg ? t.degText(detail) : ''
  if (dt) w += 2.5 + tw(dt, z.dg, 400)
  return w
}

/** Ink top of a token above its baseline, in ab (DESIGN §4.5): a "+n" chip 0.82, a glyph 0.78 (the pill is an overlay). */
export function inkTop(list: readonly PackToken[]): number {
  return list.some((t) => t.kind === 'more') ? 0.82 : 0.78
}

/** Ink top of a list's tokens above the baseline, px: `inkTop`, or a superscript marker run where it rises higher. */
export function inkTopPx(list: readonly PackToken[], z: PackClass): number {
  const sup = z.supTop && list.some((t) => t.mk) ? z.supTop : 0
  return Math.max(inkTop(list) * z.ab, sup)
}

/** Ink foot of one token below its baseline, in ab (DESIGN §4.5): a chip 0.28, a hanging glyph HANG_DESC, a glyph 0.24. */
function footOf(t: Pick<PackToken, 'kind' | 'hang'>): number {
  return t.kind === 'more' ? 0.28 : t.hang ? HANG_DESC : 0.24
}

/** Ink foot of a list's tokens below the baseline, in ab: a chip 0.28, a hanging glyph HANG_DESC, a glyph 0.24. */
export function inkFoot(list: readonly PackToken[]): number {
  return list.reduce((m, t) => Math.max(m, footOf(t)), 0.24)
}

/**
 * The extra pitch over `row` that keeps `span` px between two rows' baselines once each is snapped on its own to the
 * device grid (`snapBase`; a device px is 2 × snapPad): a whole px over `row` where `span` exceeds it, as before, and
 * more where the pitch is off the grid. Two baselines `p` apart snap to `p` rounded down to the grid or up: a South
 * cell's row of `ab + 2.5` (15.5 px in L) at DPR 1 drew rows 15 px apart where the lagna lord's rule needed 15.39
 * (verify: "the rule under Mo crowds Su", South D2 double tiles at s ≥ 444, DPR 1).
 */
function gridExtra(span: number, row: number, snapPad: number): number {
  let ex = span > row ? Math.ceil(span - row) : 0
  const q = 2 * snapPad
  if (q > 0 && Math.floor((row + ex) / q + 1e-9) * q < span - 1e-9) ex = Math.ceil(span / q - 1e-9) * q - row
  return ex
}

/** A clearance between two rows: its own, or the class's least ink ground where that is more (`PackClass.clear`). */
function rowClear(own: number, z: PackClass): number {
  return Math.max(own, z.clear ?? 0)
}

/**
 * Extra row pitch for a region holding the lagna lord (or a dotted "varies" underline), so the rule clears the row below
 * by LL_CLEAR (or the class's `clear`); a rule under a hanging abbreviation sits lower (`ruleY`). A superscript under the rule is `supExtra`'s.
 */
export function llExtra(list: readonly PackToken[], z: PackClass): number {
  if (!list.some(hasRule)) return 0
  // the next row's ink top: a glyph, or the last-resort chip (its box starts 0.82 ab up)
  const top = inkTop(list)
  // the rule is snapped on its own (snapStroke): it can sit up to snapPad lower than its offset
  return gridExtra(ruleFoot(list, z) + z.snapPad + rowClear(LL_CLEAR, z) + top * z.ab, z.row, z.snapPad)
}

/**
 * Extra row pitch so a superscript marker run (M and up) clears the row above it: SUP_CLEAR under a chip's foot (0.28
 * ab), a hanging glyph's (HANG_DESC) or a glyph's (0.24); under a token that carries a rule, LL_CLEAR below the lower of
 * its box's foot and the rule (`ruleY` + LL_W/2, snapped), as verify() measures it. Rows fill in reading order, so only
 * a token after the chip or the rule can sit in the row below it; a list whose only marker run comes first needs
 * nothing. 0 where the class draws its markers on the baseline.
 */
export function supExtra(list: readonly PackToken[], z: PackClass): number {
  const sup = z.supTop ?? 0
  if (!sup) return 0
  let foot = -Infinity
  let need = -Infinity
  for (const t of list) {
    if (t.mk && foot > -Infinity) need = Math.max(need, foot + sup)
    const ink = footOf(t) * z.ab
    foot = Math.max(foot, hasRule(t) ? Math.max(ink, ruleY(t, z) + LL_W / 2 + z.snapPad) + rowClear(LL_CLEAR, z) : ink + rowClear(SUP_CLEAR, z))
  }
  return need > -Infinity ? gridExtra(need, z.row, z.snapPad) : 0
}

/** The extra pitch of a list: the rule's and the superscript's needs, whichever is larger. */
export function rowExtra(list: readonly PackToken[], z: PackClass): number {
  return Math.max(llExtra(list, z), supExtra(list, z))
}

/**
 * Usable [L, R] of a horizontal band: the minimum chord over the band, inset, minus furniture (DESIGN §4.4). The chord is
 * taken over the row's ink (the band, `up` above and `down` below it: a rule, a chip's or a superscript's overhang and
 * the snap), not the band alone, so a box that hangs past its band never comes nearer a slanting line than the inset.
 */
export function bandInterval(region: PackRegion, y0: number, y1: number, agap: number, up = 0, down = 0): [number, number] | null {
  if (y0 < region.ymin - 1e-6 || y1 > region.ymax + 1e-6) return null
  // the ink's reach past the band, inside the polygon's own height (its top and bottom edges are the ymin / ymax inset's)
  const py = region.poly.map((p) => p[1])
  const ya = Math.max(y0 - up, Math.min(...py))
  const yb = Math.min(y1 + down, Math.max(...py))
  const ys = [ya, yb, ...py.filter((v) => v > ya && v < yb)]
  let L = -Infinity
  let R = Infinity
  for (const y of ys) {
    const c = chordAt(region.poly, y)
    if (!c) return null
    L = Math.max(L, c[0])
    R = Math.min(R, c[1])
  }
  L += region.inset
  R -= region.inset
  for (const bx of region.avoid) {
    // furniture is tested against the row's INK extent, not just its band; a round one by its chord there
    const sp = avoidSpan(bx, y0 - up, y1 + down)
    if (sp) {
      if (bx.full) return null
      const [x0, x1] = sp
      const ax = region.anchor[0]
      if (ax <= x0) R = Math.min(R, x0 - agap)
      else if (ax >= x1) L = Math.max(L, x1 + agap)
      else {
        const lw = x0 - agap - L
        const rw = R - x1 - agap
        if (lw >= rw) R = x0 - agap
        else L = x1 + agap
      }
    }
  }
  return R - L > 6 ? [L, R] : null
}

/**
 * Split `widths` over the row intervals: balanced first, then greedy; null when they do not fit. `after[j]` is the gap
 * after item j when another follows it in its row (`gapAfter`); `gap` where absent.
 */
export function distribute(widths: readonly number[], ivs: readonly (readonly [number, number])[], gap: number, after?: readonly number[]): number[][] | null {
  const n = widths.length
  const r = ivs.length
  const g = (j: number): number => after?.[j] ?? gap
  const fits = (idx: readonly number[], iv: readonly [number, number]): boolean =>
    idx.reduce((s, j, k) => s + (widths[j] as number) + (k < idx.length - 1 ? g(j) : 0), 0) <= iv[1] - iv[0] + 1e-6
  const per = Math.ceil(n / r)
  const bal: number[][] = []
  let j = 0
  for (let i = 0; i < r; i++) {
    const cnt = Math.max(Math.min(per, n - j - (r - i - 1)), 0)
    bal.push(Array.from({ length: cnt }, (_, k) => j + k))
    j += cnt
  }
  if (j === n && bal.every((idx, i) => idx.length > 0 && fits(idx, ivs[i] as readonly [number, number]))) return bal
  const out: number[][] = []
  j = 0
  for (let i = 0; i < r; i++) {
    const idx: number[] = []
    while (j < n && fits([...idx, j], ivs[i] as readonly [number, number])) {
      idx.push(j)
      j++
    }
    if (!idx.length) return null
    out.push(idx)
  }
  return j === n ? out : null
}

/** A packed row's drawn width: its items and the gap after each but the last. */
export function rowWidth(items: readonly PackedItem[]): number {
  return items.reduce((s, it, k) => s + it.w + (k < items.length - 1 ? it.g : 0), 0)
}

/** Ink of a row past its z.row band, above and below, plus what the baseline / rule snap can add (DESIGN §4.4). */
function inkOverhang(list: readonly PackToken[], z: PackClass): { up: number; down: number } {
  const bo = z.row / 2 + BASE_K * z.ab
  const rf = ruleFoot(list, z)
  const up = Math.max(0, inkTopPx(list, z) - bo) + z.snapPad
  const down = Math.max(0, bo + Math.max(inkFoot(list) * z.ab, rf ? rf + z.snapPad : 0) - z.row) + z.snapPad
  return { up, down }
}

/**
 * Where a packed row starts (the renderer draws it here, `renderRows`): centred on the anchor, kept inside its interval,
 * at a whole pixel where one fits, else at the exact start.
 */
export function rowStart(anchorX: number, iv: readonly [number, number], total: number): number {
  const cx = Math.min(Math.max(anchorX, iv[0] + total / 2), iv[1] - total / 2)
  let x = Math.round(cx - total / 2)
  if (x + total > iv[1] + 1e-6) x = Math.floor(iv[1] - total)
  if (x < iv[0] - 1e-6) x = Math.ceil(iv[0])
  if (x + total > iv[1] + 1e-6) x = Math.max(iv[0], Math.min(cx - total / 2, iv[1] - total))
  return x
}

/**
 * A row's rules stay out of the region's `ruleAvoid` zones: each rule (`ruleY` under the row's baseline, its 1.5 px
 * stroke and the snap), at the x span its token is drawn at (`rowStart`, then the widths and gaps before it), against
 * each zone.
 */
function rulesClear(region: PackRegion, y0: number, iv: readonly [number, number], items: readonly PackedItem[], z: PackClass): boolean {
  const zones = region.ruleAvoid
  if (!zones?.length || !items.some((it) => it.t.kind !== 'more' && hasRule(it.t))) return true
  const base = y0 + z.row / 2 + BASE_K * z.ab
  let x = rowStart(region.anchor[0], iv, rowWidth(items))
  for (const it of items) {
    const x0 = x
    x += it.w + it.g
    if (it.t.kind === 'more' || !hasRule(it.t)) continue
    const ry = base + ruleY(it.t, z)
    const a = ry - LL_W / 2 - z.snapPad
    const b = ry + LL_W / 2 + z.snapPad
    for (const q of zones) if (a < q.y1 && q.y0 < b && x0 - 0.5 < q.x1 && q.x0 < x0 + it.w + 0.5) return false
  }
  return true
}

function tryLayout(region: PackRegion, list: readonly PackToken[], z: PackClass, detail: Detail, gap: number, agap: number, tw: TextWidth): Omit<PackLayout, 'more' | 'agap'> | null {
  const widths = list.map((t) => tokenWidth(t, z, detail, tw))
  const gaps = list.map((t) => gapAfter(t, z, gap))
  const ex = rowExtra(list, z)
  // ink overhang of a row past its band (a chip's 0.82 ab, a superscript, the lagna-lord rule base + 3.25 or a hanging
  // glyph's lower rule), plus what the baseline snap can add (¼ px at DPR 2, ½ at DPR 1): furniture inside it is avoided,
  // as verify() demands
  const { up, down } = inkOverhang(list, z)
  const box = boxSpan(list, z)
  const maxRows = Math.max(1, Math.floor((region.ymax - region.ymin) / z.row))
  for (let r = 1; r <= Math.min(maxRows, list.length); r++) {
    const pitch = z.row + (r > 1 ? ex : 0)
    const H = (r - 1) * pitch + z.row
    const span = Math.ceil((region.ymax - region.ymin) / 2)
    for (let k = 0; k <= span; k++) {
      for (const dy of k ? [-k, k] : [0]) {
        const top = region.anchor[1] - H / 2 + dy
        const ivs: [number, number][] = []
        let ok = true
        for (let i = 0; i < r; i++) {
          const iv = clearsLevel(region, top + i * pitch, box) ? bandInterval(region, top + i * pitch, top + i * pitch + z.row, agap, up, down) : null
          if (!iv) {
            ok = false
            break
          }
          ivs.push(iv)
        }
        if (!ok) continue
        const dist = distribute(widths, ivs, gap, gaps)
        if (dist && dist.every((idx, i) => rulesClear(region, top + i * pitch, ivs[i] as [number, number], idx.map((jj) => ({ t: list[jj] as PackToken, w: widths[jj] as number, g: gaps[jj] as number })), z))) {
          return {
            rows: dist.map((idx, i) => ({ y0: top + i * pitch, iv: ivs[i] as [number, number], items: idx.map((jj) => ({ t: list[jj] as PackToken, w: widths[jj] as number, g: gaps[jj] as number })) })),
            detail,
            gap,
            pitch,
            row: z.row,
          }
        }
      }
    }
  }
  return null
}

/** One record per packed region, for the §4.4 test vectors (`{ids, rows:[{y0, ids}], gap, agap, pitch, detail}`). */
export interface PackLogEntry {
  ids: string
  rows: { y0: number; ids: string }[]
  gap: number
  agap: number
  pitch: number
  detail: Detail
  /** packed on a crowded rung (`PackClass.dense`) */
  dense?: boolean
  /** the crowded rung's own type where it is smaller than the class's (`DenseRung.ab`) */
  ab?: number
}

/** DESIGN §4.4 `pack(region, tokens, z)`. */
export function pack(region: PackRegion, tokens: readonly PackToken[], z: PackClass, tw: TextWidth, log?: PackLogEntry[]): PackLayout {
  if (!tokens.length) return { rows: [], detail: 'none', gap: z.gap, agap: region.agaps[0] ?? 2, pitch: z.row, row: z.row, more: 0 }
  const W = packWhole(region, tokens, z, tw, log)
  if (W) return W
  // last resort: fold tokens into a "+n" chip, the protected ones (As, the focused graha, the lagna lord) never; verify()
  // reports any chip. If even the protected tokens and the chip cannot pack, they are drawn anyway (`forced`) and verify()
  // reports them: a protected token is never hidden.
  const agap = region.agaps[region.agaps.length - 1] ?? 2
  const kept = tokens.filter(isProtected)
  const rest = tokens.filter((t) => !isProtected(t))
  for (let keep = rest.length - 1; keep >= 0; keep--) {
    const shown = new Set([...kept, ...rest.slice(0, keep)])
    const hidden = tokens.filter((t) => !shown.has(t))
    const list = [...tokens.filter((t) => shown.has(t)), chipOf(hidden, z)]
    const L = tryLayout(region, list, z, 'none', z.minGap, agap, tw)
    if (L) return { ...L, agap, more: hidden.length }
    // the crowded rung before one more token folds: a chip hides as few grahas as the cell can hold
    const C = denseRung(region, list, z, tw)
    if (C) return { ...C, more: hidden.length }
  }
  // the protected tokens and the chip, before they are forced: rows may run to LINE_CLEAR of the cell's lines (the
  // hover's 2 px line keeps its 1 px of ground) and touch (never overlap) the numeral's box, as a crowded cell already
  // does at nminGap
  if (kept.length) {
    const list = rest.length ? [...kept, chipOf(rest, z)] : [...kept]
    const L = tryLayout({ ...denseRoom(region, LINE_CLEAR), agaps: [0] }, list, z, 'none', z.minGap, 0, tw)
    if (L) return { ...L, agap: 0, more: rest.length }
  }
  return forced(region, kept, rest, z, agap, tw)
}

/** Every token drawn: the class's ladder (DESIGN §4.4), then the crowded rungs; null where neither holds them all. */
function packWhole(region: PackRegion, tokens: readonly PackToken[], z: PackClass, tw: TextWidth, log?: PackLogEntry[]): PackLayout | null {
  for (const agap of region.agaps) {
    for (const gap of [z.gap, z.minGap]) {
      for (const detail of z.details) {
        const L = tryLayout(region, tokens, z, detail, gap, agap, tw)
        if (L) {
          log?.push({
            ids: tokens.map((t) => t.id).join(' '),
            rows: L.rows.map((r) => ({ y0: Math.round(r.y0 * 100) / 100, ids: r.items.map((q) => q.t.id).join(' ') })),
            gap,
            agap,
            pitch: L.pitch,
            detail,
          })
          return { ...L, agap, more: 0 }
        }
      }
    }
  }
  // the crowded rung: the same type at the box's own pitch and the tightest legible gaps, over the cell's whole room
  const D = denseRung(region, tokens, z, tw)
  if (D) {
    log?.push({
      ids: tokens.map((t) => t.id).join(' '),
      rows: D.rows.map((r) => ({ y0: Math.round(r.y0 * 100) / 100, ids: r.items.map((q) => q.t.id).join(' ') })),
      gap: D.gap,
      agap: D.agap,
      pitch: D.pitch,
      detail: D.detail,
      dense: true,
      ...(D.ab !== undefined ? { ab: D.ab } : {}),
    })
    return D
  }
  return null
}

/**
 * The class at a crowded cell's type (`DenseRung.ab`): the abbreviation, and the marker, secondary point and chip where
 * they were larger, at `ab`; a superscript's reach recomputed for it. Everything else is the class's.
 */
export function crowdedClass(z: PackClass, ab: number): PackClass {
  const mk = Math.min(z.mk, ab)
  return { ...z, ab, mk, sec: Math.min(z.sec, ab), chip: Math.min(z.chip, ab), ...(z.supTop ? { supTop: supInkTop(ab, mk, z.snapPad) } : {}) }
}

/**
 * A cell's whole room `inset` from its lines: the region's own whole room (South's cell down to its furniture band), or
 * the region itself, every line `inset` away square to it (the polygon inset, so a slanting line keeps the same ground
 * as a level one; the rows' chords are taken over their ink, `bandInterval`), its top and bottom through ymin / ymax as
 * before.
 */
function denseRoom(region: PackRegion, inset: number): PackRegion {
  const R = region.dense
  const grow = region.inset - Math.min(region.inset, inset)
  const room = R ? { ...region, poly: R.poly, anchor: R.anchor, avoid: R.avoid, ymin: R.ymin + inset, ymax: R.ymax - inset } : { ...region, ymin: region.ymin - grow, ymax: region.ymax + grow }
  return { ...room, poly: insetPoly(room.poly, inset), inset: 0 }
}

/** The class and region of a crowded rung (`DenseRung`): the rung's type, pitch and gaps, the cell's whole room. */
function denseOf(region: PackRegion, z: PackClass, d: DenseRung): { r: PackRegion; z: PackClass } {
  // the furniture keeps the region's own floor (its last agap: East XS's numeral at the token gap, issue U2-qa1-9)
  // where wider; a whole room that names its own furniture clearance (East above XS) keeps that one
  const r: PackRegion = { ...denseRoom(region, d.inset), agaps: [Math.max(d.agap, region.dense?.agap ?? Math.min(...region.agaps))] }
  const zt = d.ab !== undefined && d.ab < z.ab ? crowdedClass(z, d.ab) : z
  return { r, z: { ...zt, row: d.row, gap: d.gap, minGap: d.gap, mkGap: z.mkGap === undefined ? undefined : Math.max(DENSE_GAP, Math.min(z.mkGap, d.mkGap)) } }
}

/** `pack` on the crowded rungs in order, or null where the class has none or the cell fits none of them. */
function denseRung(region: PackRegion, tokens: readonly PackToken[], z: PackClass, tw: TextWidth): PackLayout | null {
  for (const d of z.dense ?? []) {
    const q = denseOf(region, z, d)
    const agap = q.r.agaps[0] as number
    // an even stack first; where the cell's room is cut in its middle, rows set apart round the cut (`tryRowsFree`)
    const L = tryRows(q.r, tokens, q.z, Math.max(DENSE_GAP, d.gap), agap, tw) ?? tryRowsFree(q.r, tokens, q.z, Math.max(DENSE_GAP, d.gap), agap, tw)
    if (L) return { ...L, agap, dense: true, more: 0, ...(q.z.ab !== z.ab ? { ab: q.z.ab } : {}) }
  }
  return null
}

/** The step a free row (`tryRowsFree`) moves by: the baseline snap's own reach at DPR 2, as `tryRows` nudges. */
const FREE_STEP = 0.25

/**
 * The crowded rung's last arrangement, where no evenly pitched stack fits: a cell whose room is cut in its middle (a
 * North corner triangle round the Moon's ring, whose widest band the ring takes; an East triangle beside its corner
 * furniture) holds a wide token above or below the cut and a narrow one beside it, which a stack at one pitch cannot
 * give (the Moon, a retrograde Mars and Saturn in a North XS triangle: `MaR` fits only clear of the ring, so it folded
 * into a chip at the 10 px floor). The same splits in reading order as `tryRows`, each row placed on its own: as high
 * as it fits and at least its pitch under the row above (the earliest place leaves the most room to the rows after
 * it, so a split that fits anywhere fits so), then the stack moved down as one, by FREE_STEP, toward the anchor while
 * every row still fits. Of the splits that fit, the fewest rows, then the shortest stack, then the narrowest widest
 * row. Each row keeps its own ink inside the room and its rules clear, as `tryRows` keeps them.
 */
function tryRowsFree(region: PackRegion, list: readonly PackToken[], z: PackClass, gap: number, agap: number, tw: TextWidth): Omit<PackLayout, 'more' | 'agap'> | null {
  const n = list.length
  if (n < 2) return null
  const widths = list.map((t) => tokenWidth(t, z, 'none', tw))
  const gaps = list.map((t) => gapAfter(t, z, gap))
  const maxRows = Math.max(1, Math.floor((region.ymax - region.ymin) / z.row))
  const open = { ...region, ymin: -Infinity, ymax: Infinity }
  const itemsOf = (a: number, b: number): PackedItem[] => Array.from({ length: b - a }, (_, k) => ({ t: list[a + k] as PackToken, w: widths[a + k] as number, g: gaps[a + k] as number }))
  // a run's fit at a band top: its interval, or null (cached per run and ¼ px step)
  const cache = new Map<string, [number, number] | null>()
  const runInfo = new Map<string, { items: PackedItem[]; w: number; ink: { up: number; down: number }; box: { top: number; bot: number } }>()
  const info = (a: number, b: number): { items: PackedItem[]; w: number; ink: { up: number; down: number }; box: { top: number; bot: number } } => {
    const key = `${a}:${b}`
    let v = runInfo.get(key)
    if (!v) {
      const items = itemsOf(a, b)
      const ts = items.map((it) => it.t)
      v = { items, w: rowWidth(items), ink: inkOverhang(ts, z), box: boxSpan(ts, z) }
      runInfo.set(key, v)
    }
    return v
  }
  const fitAt = (a: number, b: number, y0: number): [number, number] | null => {
    const key = `${a}:${b}:${Math.round(y0 / FREE_STEP)}`
    if (cache.has(key)) return cache.get(key) ?? null
    const { items, w, ink, box } = info(a, b)
    let iv: [number, number] | null = null
    if (y0 + box.top >= region.ymin - 1e-6 && y0 + box.bot <= region.ymax + 1e-6) {
      const c = bandInterval(open, y0, y0 + z.row, agap, ink.up, ink.down)
      if (c && w <= c[1] - c[0] + 1e-6 && rulesClear(region, y0, c, items, z)) iv = c
    }
    cache.set(key, iv)
    return iv
  }
  // the earliest band top at or below `from` (on the ¼ px grid) where the run fits, or null
  const earliest = (a: number, b: number, from: number): number | null => {
    const { box } = info(a, b)
    const last = region.ymax - box.bot
    for (let y = Math.ceil(from / FREE_STEP - 1e-9) * FREE_STEP; y <= last + 1e-6; y += FREE_STEP) if (fitAt(a, b, y)) return y
    return null
  }
  for (let r = 2; r <= Math.min(maxRows, n); r++) {
    let best: { ys: number[]; bounds: number[]; score: [number, number] } | null = null
    const cuts: number[] = Array.from({ length: r - 1 }, (_, i) => i + 1)
    for (;;) {
      const bounds = [0, ...cuts, n]
      const ys: number[] = []
      for (let i = 0; i < r; i++) {
        const a = bounds[i] as number
        const b = bounds[i + 1] as number
        const from =
          i === 0
            ? region.ymin - info(a, b).box.top
            : (ys[i - 1] as number) + z.row + pairExtra(info(bounds[i - 1] as number, a).items.map((it) => it.t), info(a, b).items.map((it) => it.t), z)
        const y = earliest(a, b, from)
        if (y === null) break
        ys.push(y)
      }
      if (ys.length === r) {
        const rowW = Array.from({ length: r }, (_, i) => info(bounds[i] as number, bounds[i + 1] as number).w)
        const score: [number, number] = [(ys[r - 1] as number) - (ys[0] as number), Math.max(...rowW)]
        if (!best || score[0] < best.score[0] - 1e-9 || (Math.abs(score[0] - best.score[0]) < 1e-9 && score[1] < best.score[1] - 1e-9)) best = { ys, bounds, score }
      }
      let c = r - 2
      while (c >= 0 && (cuts[c] as number) >= n - (r - 1 - c)) c--
      if (c < 0) break
      cuts[c] = (cuts[c] as number) + 1
      for (let i = c + 1; i < r - 1; i++) cuts[i] = (cuts[i - 1] as number) + 1
    }
    if (best) {
      const { ys, bounds } = best
      const row = (i: number): [number, number] => [bounds[i] as number, bounds[i + 1] as number]
      // the stack moved down as one toward the anchor, while every row fits
      const centre = (d: number): number => Math.abs(((ys[0] as number) + (ys[r - 1] as number) + z.row) / 2 + d - region.anchor[1])
      let shift = 0
      for (let d = FREE_STEP; centre(d) < centre(shift) - 1e-9; d += FREE_STEP) {
        if (!ys.every((y, i) => fitAt(...row(i), y + d))) break
        shift = d
      }
      const rows: PackedRow[] = ys.map((y, i) => ({ y0: y + shift, iv: fitAt(...row(i), y + shift) as [number, number], items: info(...row(i)).items }))
      return { rows, detail: 'none', gap, pitch: (rows[1] as PackedRow).y0 - (rows[0] as PackedRow).y0, row: z.row }
    }
  }
  return null
}

/**
 * Whether a row's box (`boxSpan`) from its band's top `y0` keeps LINE_CLEAR inside the region's level top and foot
 * lines, as verify() holds every box: the band keeps the class's inset (ymin / ymax), but its ink may hang past it (a
 * rule, a superscript, the snap). Issue U2-f2-2: a row's box hung 1.33 px under its band at ymax, 1.83 px from East's
 * level leg, once XS's tucked bhāva number left that row its room. A polygon already inset (`denseRoom`) is that far in
 * itself.
 */
function clearsLevel(region: PackRegion, y0: number, b: { top: number; bot: number }): boolean {
  const py = region.poly.map((p) => p[1])
  const clear = Math.min(region.inset, LINE_CLEAR)
  return y0 + b.top >= Math.min(...py) + clear - 1e-6 && y0 + b.bot <= Math.max(...py) - clear + 1e-6
}

/** A row's box (DESIGN §4.5, the snap included) from its band's top: its glyph or superscript top, its foot or rule. */
function boxSpan(list: readonly PackToken[], z: PackClass): { top: number; bot: number } {
  const bo = z.row / 2 + BASE_K * z.ab
  const rf = ruleFoot(list, z)
  return { top: bo - inkTopPx(list, z) - z.snapPad, bot: bo + Math.max(inkFoot(list) * z.ab, rf ? rf + z.snapPad : 0) + z.snapPad }
}

/**
 * Extra pitch between two rows of the crowded rung: the upper row's rule over the lower row's ink, a superscript under a
 * foot. Rounded up to the device grid (2 × snapPad: ½ px at DPR 2, 1 px at DPR 1), where each row's baseline is snapped
 * on its own; a whole-pixel round cost a two-row triangle up to ½ px it needed (e2e North D2 at s = 202).
 */
function pairExtra(upper: readonly PackToken[], lower: readonly PackToken[], z: PackClass): number {
  const rf = ruleFoot(upper, z)
  const q = 2 * z.snapPad
  const rule = rf ? Math.max(0, Math.ceil((rf + z.snapPad + rowClear(LL_CLEAR, z) + inkTop(lower) * z.ab - z.row) / q - 1e-9) * q) : 0
  return Math.max(rule, supExtra([...upper, ...lower], z))
}

/**
 * The crowded rung's search (`DenseRung`): every split of the tokens, in reading order, into the fewest rows; each row
 * reserves only its own ink past its band (the lagna lord's rule under its own row, not under every row of the cell) and
 * each pitch only what the row above it carries; each stack tried at a vertical nudge of 0, ±¼, ±½ … px (the baseline
 * snap's own reach at DPR 2). Of the splits that fit, the one nearest the anchor, then the most even (the narrowest
 * widest row).
 */
function tryRows(region: PackRegion, list: readonly PackToken[], z: PackClass, gap: number, agap: number, tw: TextWidth): Omit<PackLayout, 'more' | 'agap'> | null {
  const n = list.length
  const widths = list.map((t) => tokenWidth(t, z, 'none', tw))
  const gaps = list.map((t) => gapAfter(t, z, gap))
  const maxRows = Math.max(1, Math.floor((region.ymax - region.ymin) / z.row))
  const span = Math.ceil(region.ymax - region.ymin)
  for (let r = 1; r <= Math.min(maxRows, n); r++) {
    let best: { rows: PackedRow[]; score: [number, number] } | null = null
    // the cuts between rows: r − 1 increasing indices in 1 … n − 1
    const cuts: number[] = Array.from({ length: r - 1 }, (_, i) => i + 1)
    for (;;) {
      const bounds = [0, ...cuts, n]
      const parts = Array.from({ length: r }, (_, i) => list.slice(bounds[i] as number, bounds[i + 1] as number))
      const rowW = parts.map((_, i) => {
        let w = 0
        for (let j = bounds[i] as number; j < (bounds[i + 1] as number); j++) w += (widths[j] as number) + (j < (bounds[i + 1] as number) - 1 ? (gaps[j] as number) : 0)
        return w
      })
      const ink = parts.map((p) => inkOverhang(p, z))
      const boxes = parts.map((p) => boxSpan(p, z))
      const offs: number[] = [0]
      for (let i = 1; i < r; i++) offs.push((offs[i - 1] as number) + z.row + pairExtra(parts[i - 1] as PackToken[], parts[i] as PackToken[], z))
      const H = (offs[r - 1] as number) + z.row
      for (let k = 0; k <= 4 * span; k++) {
        const dy = ((k % 2 ? -1 : 1) * Math.ceil(k / 2)) / 4
        if (best && Math.abs(dy) > best.score[0]) break
        const top = region.anchor[1] - H / 2 + dy
        const ivs: [number, number][] = []
        for (let i = 0; i < r; i++) {
          const y0 = top + (offs[i] as number)
          const { up, down } = ink[i] as { up: number; down: number }
          const b = boxes[i] as { top: number; bot: number }
          // the row's box, not just its band, stays inside the room (verify() checks every box corner)
          if (y0 + b.top < region.ymin - 1e-6 || y0 + b.bot > region.ymax + 1e-6) break
          const iv = bandInterval({ ...region, ymin: -Infinity, ymax: Infinity }, y0, y0 + z.row, agap, up, down)
          if (!iv || (rowW[i] as number) > iv[1] - iv[0] + 1e-6) break
          const its = Array.from({ length: (bounds[i + 1] as number) - (bounds[i] as number) }, (_, k2) => {
            const j = (bounds[i] as number) + k2
            return { t: list[j] as PackToken, w: widths[j] as number, g: gaps[j] as number }
          })
          if (!rulesClear(region, y0, iv, its, z)) break
          ivs.push(iv)
        }
        if (ivs.length < r) continue
        const score: [number, number] = [Math.abs(dy), Math.max(...rowW)]
        if (!best || score[0] < best.score[0] - 1e-9 || (Math.abs(score[0] - best.score[0]) < 1e-9 && score[1] < best.score[1] - 1e-9)) {
          best = {
            score,
            rows: parts.map((_, i) => ({
              y0: top + (offs[i] as number),
              iv: ivs[i] as [number, number],
              items: Array.from({ length: (bounds[i + 1] as number) - (bounds[i] as number) }, (_, k2) => {
                const j = (bounds[i] as number) + k2
                return { t: list[j] as PackToken, w: widths[j] as number, g: gaps[j] as number }
              }),
            })),
          }
        }
        break
      }
      // the next split: advance the last cut that can move, reset the ones after it
      let c = r - 2
      while (c >= 0 && (cuts[c] as number) >= n - (r - 1 - c)) c--
      if (c < 0) break
      cuts[c] = (cuts[c] as number) + 1
      for (let i = c + 1; i < r - 1; i++) cuts[i] = (cuts[i - 1] as number) + 1
    }
    if (best) return { rows: best.rows, detail: 'none', gap, pitch: r > 1 ? (best.rows[1] as PackedRow).y0 - (best.rows[0] as PackedRow).y0 : z.row, row: z.row }
  }
  return null
}

/** As, the focused graha and the lagna lord: never folded into a chip (DESIGN §4.4). */
function isProtected(t: PackToken): boolean {
  return t.as || t.sel || t.ll
}

/**
 * The protected tokens (and a chip for the rest) when nothing packs: one row on the anchor at the tightest gap, its
 * interval the row's chord or, where none is left, the row itself. It overflows its cell; verify() reports it (`unfit`).
 */
function forced(region: PackRegion, kept: readonly PackToken[], rest: readonly PackToken[], z: PackClass, agap: number, tw: TextWidth): PackLayout {
  const list = rest.length ? [...kept, chipOf(rest, z)] : [...kept]
  if (!list.length) return { rows: [], detail: 'none', gap: z.gap, agap, pitch: z.row, row: z.row, more: 0 }
  const items = list.map((t) => ({ t, w: tokenWidth(t, z, 'none', tw), g: gapAfter(t, z, z.minGap) }))
  const total = rowWidth(items)
  const y0 = region.anchor[1] - z.row / 2
  const iv = bandInterval({ ...region, ymin: -Infinity, ymax: Infinity }, y0, y0 + z.row, agap)
  const ax = region.anchor[0]
  const span: [number, number] = iv && iv[1] - iv[0] >= total ? iv : [ax - total / 2, ax + total / 2]
  return { rows: [{ y0, iv: span, items }], detail: 'none', gap: z.minGap, agap, pitch: z.row, row: z.row, more: rest.length, unfit: kept.map((t) => t.id) }
}

// ---------------------------------------------------------------------------------------------------
// Transit overlay (display §9.4, D26): the natal group, a dashed separator across the region, the transit group
// ---------------------------------------------------------------------------------------------------

/** Clearance between a group's ink and the transit separator, each side (the lagna-lord rule's LL_CLEAR). */
export const SEP_CLEAR = 1.5
/**
 * Clearance between a natal rule (the lagna lord's, a dotted underline) and the separator under it: two horizontal
 * strokes 1.5 px apart read as one double rule, so the separator keeps 4 px from it (issue U2-qa1-13).
 */
export const SEP_RULE_CLEAR = 4
/** Separator stroke width (chart.css `.tsep`). */
export const SEP_W = 1
/** The separator's dash and gap (chart.css `.tsep` `stroke-dasharray: 3 3`): its length is whole dashes. */
export const SEP_DASH = 3

export interface StackLayout extends PackLayout {
  /** Index of the first transit row in `rows`. */
  split: number
  /** The separator: centre line y (before snapping) and its usable x extent. */
  sep: { y: number; x1: number; x2: number }
}

function tryStack(region: PackRegion, natal: readonly PackToken[], transit: readonly PackToken[], z: PackClass, detail: Detail, gap: number, agap: number, tw: TextWidth): Omit<StackLayout, 'more' | 'agap'> | null {
  const wn = natal.map((t) => tokenWidth(t, z, detail, tw))
  const wt = transit.map((t) => tokenWidth(t, z, detail, tw))
  const gn = natal.map((t) => gapAfter(t, z, gap))
  const gt = transit.map((t) => gapAfter(t, z, gap))
  const exN = rowExtra(natal, z)
  const exT = rowExtra(transit, z)
  const inkN = inkOverhang(natal, z)
  const inkT = inkOverhang(transit, z)
  const all = [...natal, ...transit]
  const ink = inkOverhang(all, z)
  const box = boxSpan(all, z)
  // over the separator: SEP_CLEAR from the natal ink, SEP_RULE_CLEAR from a natal rule (which is that ink's foot)
  const clearN = natal.some(hasRule) ? SEP_RULE_CLEAR : SEP_CLEAR
  // band gap: the natal foot ink, clearance, the separator (snapped: up to snapPad either way), clearance, the transit top
  const sepGap = Math.ceil(inkN.down + clearN + SEP_W + 2 * z.snapPad + SEP_CLEAR + inkT.up)
  const maxRows = Math.max(1, Math.floor((region.ymax - region.ymin - sepGap) / z.row))
  const span = Math.ceil((region.ymax - region.ymin) / 2)
  for (let total = 2; total <= Math.min(maxRows, natal.length + transit.length); total++) {
    // fewest rows first; within a total, the natal group gets the rows first (it is read first)
    for (let rn = Math.min(natal.length, total - 1); rn >= 1; rn--) {
      const rt = total - rn
      if (rt > transit.length) continue
      const pn = z.row + (rn > 1 ? exN : 0)
      const pt = z.row + (rt > 1 ? exT : 0)
      const hn = (rn - 1) * pn + z.row
      const H = hn + sepGap + (rt - 1) * pt + z.row
      for (let k = 0; k <= span; k++) {
        for (const dy of k ? [-k, k] : [0]) {
          const top = region.anchor[1] - H / 2 + dy
          const y0s = [...Array.from({ length: rn }, (_, i) => top + i * pn), ...Array.from({ length: rt }, (_, j) => top + hn + sepGap + j * pt)]
          const ivs: [number, number][] = []
          for (const y0 of y0s) {
            const iv = clearsLevel(region, y0, box) ? bandInterval(region, y0, y0 + z.row, agap, ink.up, ink.down) : null
            if (!iv) break
            ivs.push(iv)
          }
          if (ivs.length !== y0s.length) continue
          const dn = distribute(wn, ivs.slice(0, rn), gap, gn)
          if (!dn || !dn.every((idx, i) => rulesClear(region, y0s[i] as number, ivs[i] as [number, number], idx.map((j) => ({ t: natal[j] as PackToken, w: wn[j] as number, g: gn[j] as number })), z))) continue
          const dt = distribute(wt, ivs.slice(rn), gap, gt)
          if (!dt) continue
          const ySep = top + hn + inkN.down + clearN + SEP_W / 2 + z.snapPad
          const siv = bandInterval({ ...region, ymin: -Infinity, ymax: Infinity }, ySep - SEP_W / 2, ySep + SEP_W / 2, agap)
          if (!siv) continue
          const rows: PackedRow[] = [
            ...dn.map((idx, i) => ({ y0: y0s[i] as number, iv: ivs[i] as [number, number], items: idx.map((j) => ({ t: natal[j] as PackToken, w: wn[j] as number, g: gn[j] as number })) })),
            ...dt.map((idx, i) => ({ y0: y0s[rn + i] as number, iv: ivs[rn + i] as [number, number], items: idx.map((j) => ({ t: transit[j] as PackToken, w: wt[j] as number, g: gt[j] as number })) })),
          ]
          return { rows, detail, gap, pitch: pn, row: z.row, split: rn, sep: { y: ySep, x1: siv[0], x2: siv[1] } }
        }
      }
    }
  }
  return null
}

/** Every split of `n` items, in reading order, into `r` non-empty runs: the bounds `[0, c1, …, n]`. */
function* splits(n: number, r: number): Generator<number[]> {
  if (r < 1 || r > n) return
  const cuts: number[] = Array.from({ length: r - 1 }, (_, i) => i + 1)
  for (;;) {
    yield [0, ...cuts, n]
    let c = r - 2
    while (c >= 0 && (cuts[c] as number) >= n - (r - 1 - c)) c--
    if (c < 0) return
    cuts[c] = (cuts[c] as number) + 1
    for (let i = c + 1; i < r - 1; i++) cuts[i] = (cuts[i - 1] as number) + 1
  }
}

/**
 * The crowded rung's stack (issue U2-q2-7: the 400 px Transits D1 folded transit grahas into a "+n" chip for a natal
 * stellium of four and two to four transits in one East triangle or South square): the natal rows, the separator and
 * the transit rows as `tryRows` packs one group, every split of each group in reading order into the fewest rows, each
 * row reserving only its own ink, each pitch only what the row above it carries, and the separator's band only what
 * the natal row above it and the transit row below it carry (SEP_RULE_CLEAR under a natal rule, SEP_CLEAR from either
 * row's ink, the stroke and its snap), rounded to the device grid; the stack nudged by ¼ px from the anchor. Of the
 * splits that fit, the one nearest the anchor, then the narrowest widest row; within a row count the natal group takes
 * the rows first, as `tryStack` gives them.
 */
function tryStackRows(region: PackRegion, natal: readonly PackToken[], transit: readonly PackToken[], z: PackClass, gap: number, agap: number, tw: TextWidth): Omit<StackLayout, 'more' | 'agap'> | null {
  const list = [...natal, ...transit]
  const nn = natal.length
  const n = list.length
  const widths = list.map((t) => tokenWidth(t, z, 'none', tw))
  const gaps = list.map((t) => gapAfter(t, z, gap))
  const q = 2 * z.snapPad
  const maxRows = Math.max(2, Math.floor((region.ymax - region.ymin) / z.row))
  const span = Math.ceil(region.ymax - region.ymin)
  const free = { ...region, ymin: -Infinity, ymax: Infinity }
  const itemsOf = (a: number, b: number): PackedItem[] => Array.from({ length: b - a }, (_, k) => ({ t: list[a + k] as PackToken, w: widths[a + k] as number, g: gaps[a + k] as number }))
  for (let total = 2; total <= Math.min(maxRows, n); total++) {
    for (let rn = Math.min(nn, total - 1); rn >= 1; rn--) {
      const rt = total - rn
      if (rt > transit.length) continue
      let best: { rows: PackedRow[]; sep: StackLayout['sep']; score: [number, number] } | null = null
      for (const bn of splits(nn, rn)) {
        for (const bt of splits(transit.length, rt)) {
          const bounds = [...bn, ...bt.slice(1).map((b) => b + nn)]
          const items = Array.from({ length: total }, (_, i) => itemsOf(bounds[i] as number, bounds[i + 1] as number))
          const parts = items.map((its) => its.map((it) => it.t))
          const rowW = items.map(rowWidth)
          const ink = parts.map((p) => inkOverhang(p, z))
          const boxes = parts.map((p) => boxSpan(p, z))
          const offs: number[] = [0]
          let sepOff = 0
          for (let i = 1; i < total; i++) {
            const prev = offs[i - 1] as number
            if (i === rn) {
              // the separator's band: the natal row's foot ink, its clearance (more under a rule), the stroke and its snap
              // either way, SEP_CLEAR, the transit row's top ink
              const clear = (parts[rn - 1] as PackToken[]).some(hasRule) ? SEP_RULE_CLEAR : SEP_CLEAR
              const down = (ink[rn - 1] as { down: number }).down
              sepOff = prev + z.row + down + clear + SEP_W / 2 + z.snapPad
              offs.push(prev + z.row + Math.ceil((down + clear + SEP_W + 2 * z.snapPad + SEP_CLEAR + (ink[rn] as { up: number }).up) / q - 1e-9) * q)
            } else offs.push(prev + z.row + pairExtra(parts[i - 1] as PackToken[], parts[i] as PackToken[], z))
          }
          const H = (offs[total - 1] as number) + z.row
          for (let k = 0; k <= 4 * span; k++) {
            const dy = ((k % 2 ? -1 : 1) * Math.ceil(k / 2)) / 4
            if (best && Math.abs(dy) > best.score[0]) break
            const top = region.anchor[1] - H / 2 + dy
            const ivs: [number, number][] = []
            for (let i = 0; i < total; i++) {
              const y0 = top + (offs[i] as number)
              const { up, down } = ink[i] as { up: number; down: number }
              const b = boxes[i] as { top: number; bot: number }
              if (y0 + b.top < region.ymin - 1e-6 || y0 + b.bot > region.ymax + 1e-6) break
              const iv = bandInterval(free, y0, y0 + z.row, agap, up, down)
              if (!iv || (rowW[i] as number) > iv[1] - iv[0] + 1e-6) break
              if (!rulesClear(region, y0, iv, items[i] as PackedItem[], z)) break
              ivs.push(iv)
            }
            if (ivs.length < total) continue
            const ySep = top + sepOff
            const siv = bandInterval(free, ySep - SEP_W / 2, ySep + SEP_W / 2, agap)
            if (!siv) continue
            const score: [number, number] = [Math.abs(dy), Math.max(...rowW)]
            if (!best || score[0] < best.score[0] - 1e-9 || (Math.abs(score[0] - best.score[0]) < 1e-9 && score[1] < best.score[1] - 1e-9)) {
              best = { score, sep: { y: ySep, x1: siv[0], x2: siv[1] }, rows: items.map((its, i) => ({ y0: top + (offs[i] as number), iv: ivs[i] as [number, number], items: its })) }
            }
            break
          }
        }
      }
      if (best) return { rows: best.rows, detail: 'none', gap, pitch: rn > 1 ? (best.rows[1] as PackedRow).y0 - (best.rows[0] as PackedRow).y0 : z.row, row: z.row, split: rn, sep: best.sep }
    }
  }
  return null
}

/**
 * `packStack` on the crowded rungs in order (`DenseRung`, as `denseRung` packs one group): the class's own type at the
 * box's pitch first, then the chart's minimum font (which sets the whole chart, chartScene `buildScene`); null where the
 * class has none or the stack fits none of them.
 */
function denseStack(region: PackRegion, natal: readonly PackToken[], transit: readonly PackToken[], z: PackClass, tw: TextWidth): StackLayout | null {
  for (const d of z.dense ?? []) {
    const q = denseOf(region, z, d)
    const agap = q.r.agaps[0] as number
    // the class's token gaps before the rung's own, as the class's ladder tries them (DESIGN §4.4: a wider gap on more
    // rows before a tighter one on fewer): a South square holds `Ra MaR / JuR SaR` at 6 px before one 3 px row wall to wall
    const floor = Math.max(DENSE_GAP, d.gap)
    for (const gap of [...new Set([z.gap, z.minGap, floor])].filter((g) => g >= floor)) {
      const L = tryStackRows(q.r, natal, transit, q.z, gap, agap, tw)
      if (L) return { ...L, agap, dense: true, more: 0, ...(q.z.ab !== z.ab ? { ab: q.z.ab } : {}) }
    }
  }
  return null
}

function chipOf(hidden: readonly PackToken[], z: PackClass): PackToken {
  const text = `+${z.chipLabel ? z.chipLabel(hidden.length) : hidden.length}`
  // the id names the folded tokens: a stacked cell can hold two chips of the same count
  return { id: `more:${hidden.map((t) => t.id).join(' ')}`, abbr: text, mk: '', arrow: null, degText: () => '', kind: 'more', as: false, ll: false, sel: false, hidden: hidden.map((t) => t.id) }
}

/**
 * Pack a cell that holds both natal and transit tokens (display §9.4): the natal rows, a separator, the transit rows,
 * centred as one stack on the region's anchor, on the same ladder as `pack`, then on the class's crowded rungs as one
 * stack (`denseStack`; issue U2-q2-7: the Transits view's 400 px D1 folded transit grahas into "+n" on ordinary dates,
 * 12 % of East and 6 % of South DPR 1 scenes over 33 dates and 12 charts, before the rung a single cell already had;
 * none after it over every day of 2026, chartScene.test.ts pins every fourth). If the two groups cannot both fit
 * there either, the transit group folds into a "+n" chip first (each count of kept transits tried on the ladder and
 * then the rungs), then the natal group (its protected tokens last); verify() reports it.
 */
export function packStack(region: PackRegion, natal: readonly PackToken[], transit: readonly PackToken[], z: PackClass, tw: TextWidth): StackLayout | null {
  for (const agap of region.agaps) {
    for (const gap of [z.gap, z.minGap]) {
      for (const detail of z.details) {
        const L = tryStack(region, natal, transit, z, detail, gap, agap, tw)
        if (L) return { ...L, agap, more: 0 }
      }
    }
  }
  // the crowded rung before any token folds (issue U2-q2-7), as a cell of one group takes it
  const D = denseStack(region, natal, transit, z, tw)
  if (D) return D
  const agap = region.agaps[region.agaps.length - 1] ?? 2
  for (let keep = transit.length - 1; keep >= 0; keep--) {
    const t = [...transit.slice(0, keep), chipOf(transit.slice(keep), z)]
    const L = tryStack(region, natal, t, z, 'none', z.minGap, agap, tw)
    if (L) return { ...L, agap, more: transit.length - keep }
    // the crowded rung before one more transit folds: a chip hides as few grahas as the cell can hold
    const C = denseStack(region, natal, t, z, tw)
    if (C) return { ...C, more: transit.length - keep }
  }
  // then the natal group, its protected tokens never (a cell where even they do not fit falls back to `pack`, which draws
  // them anyway and lets verify() report it)
  const rest = natal.filter((t) => !isProtected(t))
  for (let keep = rest.length - 1; keep >= 0; keep--) {
    const shown = new Set([...natal.filter(isProtected), ...rest.slice(0, keep)])
    const n = [...natal.filter((t) => shown.has(t)), chipOf(natal.filter((t) => !shown.has(t)), z)]
    const tc = [chipOf(transit, z)]
    const L = tryStack(region, n, tc, z, 'none', z.minGap, agap, tw)
    if (L) return { ...L, agap, more: natal.length - shown.size + transit.length }
    // the crowded rung before one more natal graha folds, as the transit group takes it: without it a 72 px East
    // triangle at s = 230 … 250 folded all four natal grahas into "+4" where the rung holds three of them
    const C = denseStack(region, n, tc, z, tw)
    if (C) return { ...C, more: natal.length - shown.size + transit.length }
  }
  return null
}
