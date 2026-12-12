/**
 * The rules under the horā tile's tokens (Vargas `HoraFigure`), drawn as the charts draw them (chartScene `renderRows`):
 * the Lagna lord's 1.5 px rule centred `ruleY` under the baseline (LL_Y, or past the ink of an abbreviation that hangs
 * below the line), solid over the abbreviation's advance, or whole dashes of LL_DOTS under its ink while the lagna or the
 * token is open; the dotted "varies" underline of an open sign (1 px, whole DOT_RULE dashes under the abbreviation's
 * ink, inside the glyph foot at VU_Y, or in the row's rule slot where the row holds a rule); on a fixed sign the dotted
 * rule of each open R / C letter (under a superscript run's own baseline, MU_SUP_Y; a baseline run's on the row's line)
 * and of an open arrow. Every stroke is snapped to the device grid as a chart's (`snapStroke`), on the baseline the
 * glyphs are painted at (a baseline is drawn on a whole device pixel: `snapBase`).
 *
 * The tile is HTML (its tokens flow in a wrapped row box), so its rules were the browser's text-decoration: a dotted
 * underline ended in a part-dot (a 1 device px stub beside the charts' whole dashes) and the Lagna lord's sat 0.25 px or
 * more below the packer's model (layout LL_Y, LL_W), crowding the row under it (w2r #12, #25). The view measures each
 * token as laid out (its baseline, its abbreviation's advance and the ink of its runs, in their own faces) and this
 * module places the rules and returns each token's whole ink (glyphs, run, arrow and rules), round which the keyboard's
 * ring is drawn 1 px clear (w2r #26). Pure geometry: no astrology, no DOM.
 */
import { DOT_RULE, LL_DOTS, MU_LL_GAP, MU_SUP_Y, openLetterSpans, snapBase, snapStroke, VU_Y, wholeDashes, type Box, type InkOf, type MarkPart } from './chartScene'
import { LL_W, ruleOffset, type TextWidth } from './layout'

/** A horā token as laid out, CSS px in one frame (the page's): what the rules are placed from. */
export interface HoraTokLayout {
  id: string
  /** The abbreviation's advance (its box's left edge and width) and the baseline it is set on (unsnapped). */
  x: number
  wa: number
  base: number
  /** The abbreviation's text, drawn size and weight (the ink is measured in its face). */
  abbr: string
  size: number
  weight: 400 | 500 | 600
  /** The abbreviation hangs below the line (chartScene `hangsBelow`): its rule takes the slot past that ink. */
  hang: boolean
  /** Carries the Lagna lord's rule (the Lagna lord, the rule drawn). */
  ll: boolean
  /** Its sign is open (an unknown birth time). */
  varies: boolean
  /** The raised R / C run: its advance's left edge and width (the trailing tracking in it), its baseline (unsnapped), size, tracking and letters. */
  mk: { x: number; w: number; base: number; size: number; ls: number; text: string; parts: readonly MarkPart[] } | null
  /** The dignity arrow: its drawing's left edge and its foot (the token's baseline), the room its rule may take. */
  arrow: { x: number; foot: number; ab: number; lo: number; hi: number; varies: boolean } | null
}

/** One rule of a token: its class (`ll`, `ll vy`, `vu`, `mu`), span, centre line, stroke and dashes (none: solid). */
export interface HoraRule {
  cls: 'll' | 'll vy' | 'vu' | 'mu'
  x1: number
  x2: number
  y: number
  w: number
  dash: { dash: number; gap: number } | null
}

/** A token's rules and its whole ink (glyphs, run, arrow and rules), in the frame it was laid out in. */
export interface HoraTokRules {
  rules: HoraRule[]
  ink: Box
}

export interface HoraRuleOptions {
  /** The lagna is open: the Lagna lord's rule is dotted (chartScene `RowContext.lagnaVaries`). */
  lagnaVaries: boolean
  /** The class sets its marker run as a superscript (chartScene `SizeClass.superscript`). */
  superscript: boolean
  dpr: number
  /** Advance and ink of a run in the abbreviation's face and in the run's face. */
  tw: TextWidth
  ink: InkOf
  mkTw: TextWidth
  mkInk: InkOf
}

/** The chartScene arrow's ink (±2.3 px about its centre, 0.66 ab tall from 0.72 ab over the baseline, 1.3 px stroke). */
export const ARROW_HALF = 2.3
const ARROW_STROKE_HALF = 0.65

/** The rows of a half: tokens on one baseline (within half a pixel) are one row. */
function rowsOf(toks: readonly HoraTokLayout[], dpr: number): HoraTokLayout[][] {
  const rows: { base: number; toks: HoraTokLayout[] }[] = []
  for (const t of toks) {
    const b = snapBase(t.base, dpr)
    const row = rows.find((r) => Math.abs(r.base - b) < 0.5)
    if (row) row.toks.push(t)
    else rows.push({ base: b, toks: [t] })
  }
  return rows.map((r) => r.toks)
}

/**
 * Each token's rules (chartScene `renderRows`, the same rules on the same lines) and its whole ink. `toks` are one
 * half's tokens in any order; the rows are found from their baselines.
 */
export function horaRules(toks: readonly HoraTokLayout[], o: HoraRuleOptions): Map<string, HoraTokRules> {
  const out = new Map<string, HoraTokRules>()
  const dpr = o.dpr
  const snapX = (v: number): number => Math.round(v * Math.max(1, dpr)) / Math.max(1, dpr)
  for (const row of rowsOf(toks, dpr)) {
    // every rule of a row runs on one line (chartScene, issue U2-qa2-14): where the row holds a rule (the lagna lord's,
    // or a "varies" underline under a hanging abbreviation), its other underlines take that slot too
    let slot: number | null = null
    for (const t of row) if (t.ll || (t.varies && t.hang)) slot = Math.max(slot ?? -Infinity, ruleOffset(t.hang, t.size))
    for (const t of row) {
      const base = snapBase(t.base, dpr)
      const ga = o.ink(t.abbr, t.size, t.weight)
      const glyph: Box = { x0: t.x + ga.lsb, y0: base - ga.top, x1: t.x + t.wa - ga.rsb, y1: base + ga.foot }
      const ink: Box = { ...glyph }
      const grow = (b: Box): void => {
        ink.x0 = Math.min(ink.x0, b.x0)
        ink.y0 = Math.min(ink.y0, b.y0)
        ink.x1 = Math.max(ink.x1, b.x1)
        ink.y1 = Math.max(ink.y1, b.y1)
      }
      const rules: HoraRule[] = []
      const ry = slot ?? ruleOffset(t.hang, t.size)
      // the Lagna lord's rule: solid over the advance, or whole dashes under the ink while the lagna or the token is open
      let ll: HoraRule | null = null
      if (t.ll) {
        const open = o.lagnaVaries || t.varies
        const span = open ? wholeDashes(glyph.x0, glyph.x1, t.x, t.x + t.wa, LL_DOTS, dpr) : { x1: snapX(t.x), x2: snapX(t.x + t.wa) }
        ll = { cls: open ? 'll vy' : 'll', ...span, y: snapStroke(base + ry, LL_W, dpr), w: LL_W, dash: open ? LL_DOTS : null }
        rules.push(ll)
      }
      // the open sign's dotted underline, never beside the lagna lord's rule
      if (t.varies && !ll) {
        const span = wholeDashes(glyph.x0, glyph.x1, t.x, t.x + t.wa, DOT_RULE, dpr)
        rules.push({ cls: 'vu', ...span, y: snapStroke(base + (slot !== null ? ry : VU_Y), 1, dpr), w: 1, dash: DOT_RULE })
      }
      // the run's ink: its advance less the trailing tracking and the last glyph's sidebearing
      let mkBase = base
      if (t.mk) {
        mkBase = snapBase(t.mk.base, dpr)
        const gm = o.mkInk(t.mk.text, t.mk.size, 600)
        grow({ x0: t.mk.x + gm.lsb, y0: mkBase - gm.top, x1: t.mk.x + t.mk.w - t.mk.ls - gm.rsb, y1: mkBase + gm.foot })
      }
      let arrowInk: Box | null = null
      if (t.arrow) {
        const cx = t.arrow.x + (t.arrow.hi - t.arrow.x) / 2
        const foot = snapBase(t.arrow.foot, dpr)
        arrowInk = { x0: cx - ARROW_HALF - ARROW_STROKE_HALF, y0: foot - 0.72 * t.arrow.ab - ARROW_STROKE_HALF, x1: cx + ARROW_HALF + ARROW_STROKE_HALF, y1: foot - 0.06 * t.arrow.ab + ARROW_STROKE_HALF }
        grow(arrowInk)
      }
      // on a fixed sign, a dotted rule under each open letter of the run and under an open arrow
      if (!t.varies) {
        const rowY = snapStroke(base + (slot ?? VU_Y), 1, dpr)
        const add = (x1: number, x2: number, lo: number, hi: number, y: number): void => {
          const from = ll && Math.abs(y - ll.y) < 1 ? Math.max(lo, ll.x2 + MU_LL_GAP) : lo
          const span = wholeDashes(Math.max(x1, from), x2, from, hi, DOT_RULE, dpr)
          rules.push({ cls: 'mu', ...span, y, w: 1, dash: DOT_RULE })
        }
        if (t.mk) {
          const mk = { x: t.mk.x, y: mkBase, size: t.mk.size, ls: t.mk.ls, parts: [...t.mk.parts] }
          for (const sp of openLetterSpans(mk, o.mkTw, o.mkInk)) add(sp.x1, sp.x2, sp.lo, sp.hi, o.superscript ? snapStroke(mkBase + MU_SUP_Y, 1, dpr) : rowY)
        }
        if (arrowInk && t.arrow?.varies) add(arrowInk.x0, arrowInk.x1, t.arrow.lo, t.arrow.hi, rowY)
      }
      for (const r of rules) grow({ x0: r.x1, y0: r.y - r.w / 2, x1: r.x2, y1: r.y + r.w / 2 })
      out.set(t.id, { rules, ink })
    }
  }
  return out
}

/**
 * A rule placed in the page's frame, moved into the frame of the SVG it is drawn in, an SVG laid out at `origin` (page
 * px). The browser paints an SVG's content from its box's origin snapped to the device grid (Chromium pixel-snaps a
 * replaced box's paint offset), so a line is placed from that snapped origin, never from the layout origin: from a box
 * half a device pixel off the grid a rule placed on the grid in the page landed half a device pixel off it, in x and
 * in y, and every dot was drawn blurred, a fringe row above and below (Wave 2A residue, QA: each token's rules were
 * drawn in a 1 × 1 SVG at the token's own fractional origin). The origin snapped is a device-grid value, so a rule on
 * the grid in the page stays on it in the SVG's frame. Pure geometry.
 */
export function ruleInFrame(r: HoraRule, origin: { x: number; y: number }, dpr: number): HoraRule {
  const ox = snapBase(origin.x, dpr)
  const oy = snapBase(origin.y, dpr)
  return { ...r, x1: r.x1 - ox, x2: r.x2 - ox, y: r.y - oy }
}

/**
 * The keyboard ring round a token's whole ink (chart.css `.tring`: 1.5 px in the accent): its outer edges RING_OUT past
 * the ink (1 px of ground, then the stroke drawn inside the box), each on the device grid.
 */
export const RING_OUT = 2.5
export function ringBox(ink: Box, dpr: number): Box {
  const s = (v: number): number => snapBase(v, dpr)
  return { x0: s(ink.x0 - RING_OUT), y0: s(ink.y0 - RING_OUT), x1: s(ink.x1 + RING_OUT), y1: s(ink.y1 + RING_OUT) }
}
