/**
 * The Pañcāṅga Orrery's layout (INSTRUMENTS T1-01; INSTRUMENTS-PORT §6.7; docs/spec/redesign/IN-orrery.md §2–§5): the
 * pure functions from the model's values to the kit's Scene. The base is what does not move with the instant in the
 * view's frame (Sky: the sign band, the nakṣatra band with the janma outline and the gaṇḍānta points, the yoga ring and
 * the Lagna; Sun: the tithi and karaṇa bezels), each ring set with its circles drawn over its fills, and the legend;
 * the state lays over it the rings that turn with the Sun (with their circles), the hands, the yoga pointers, the hub MoonDisc, the current cells, the elapsed share and the
 * readout. A MORPH frame draws the whole dial at a spin between the two frames (`orrMorphFrame`).
 */
import { MIN_SLIVER } from '../../components/moonPath'
import { CAP_H } from '../../model/layout'
import { strokePieces, STROKE_CLEAR } from '../../model/wheel'
import { wrap180, wrap360 } from '../kit/frames'
import { ASCENT, DESCENT, SceneBuilder, arcPoints, grow, sectorD, type Box, type Layer, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { INSET, LAB_CAP, NAK_W, PADA_W, YOGA_BOTH, YOGA_W, dialPoint, dialTheta, orrGeometry, registeredFrame, sunSpin, type DialFrame, type OrrGeom, type Radii } from './geometry'
import type { DayPanchanga } from '@shared/types'
import {
  GLYPH_W,
  LABEL,
  RING_ORDER,
  RING_WORD,
  RO_PX,
  WORD_GAP,
  curIndex,
  fitForm,
  instantHead,
  joinParts,
  line1Forms,
  line2,
  line3Forms,
  line4Forms,
  line5Forms,
  nearMid,
  pa2OutWords,
  shareOf,
  standInText,
  tithiNumeral,
  withoutGlyphs,
  type Current,
  type Flags,
  type Near,
  type OrrNames,
  type Ring,
  type Sky,
  type Tok,
} from './model'

/** The legend's text: 400 10 px. */
const LG_PX = 10
/** A word space at the legend's 10 px (a two-word item drawn as two texts: one tagged Sanskrit, one English). */
const LG_SPACE = 3
/** Ring labels: 10 px. */
export const RING_PX = 10
/** A furniture piece shorter than this, left between two labels, reads as a glyph: dropped. */
export const STUB = 8
/**
 * The Varies mark (W16): a dotted 1 px rule this far under its words' baseline, its top edge 1 px under a 10 px label's
 * box (the box ends DESCENT under the baseline), so it clears the IAST under-dots (`ṣ`, `ṛ`, `ṇ`), which stand about
 * 2 px under the baseline (review 1: at 3 px a dot of the rule met `Puṣ`'s under-dot, and the label read `Pus`).
 */
const VY_DROP = DESCENT * RING_PX + 1.5
/** How far that rule's lower edge stands under a 10 px label's box (the box ends DESCENT under the baseline). */
const VY_BELOW = VY_DROP + 0.5 - DESCENT * RING_PX
/** The readout's room: the body less 1 px each side (the card's fit check reads the same). */
export const ROOM_PAD = 2

/** The baseline that centres a text of `size` px on y. */
export function midBaseline(y: number, size: number): number {
  return y + ((ASCENT - DESCENT) / 2) * size
}

export interface OrrInput {
  view: 'sky' | 'sun'
  orientation: 'aries-top' | 'lagna-left'
  direction: 'anticlockwise' | 'clockwise'
  /** The chart's Lagna (the Lagna-left frame's reference and its tick), or null under an unknown time. */
  lagna: number | null
  /** The tick's title (and its legend key's): the chart's basis named where it is not the calendar's. */
  lagnaTitle: string
  /** The Sun's sign at the instant (its label 600): part of the Sky view's base. */
  sunSign: number | null
  /** The janma nakṣatra(s): the chart's, or under an unknown time each `unknownTime.moonNakshatras` entry. */
  janma: readonly number[]
  /** Dashed with the Varies mark (two or more candidates). */
  janmaVaries: boolean
  janmaTitle: string
  /** PA4's fixed karaṇa cells (60), or null while PA2 is pending (no inner rules drawn yet). */
  fixed: readonly boolean[] | null
  n: OrrNames
  /** `?bare=1` (the T-COMP read): no readout, no legend, no key glyphs. */
  bare: boolean
  legendWords: LegendWords
}

export interface LegendWords {
  janma: string
  lagna: string
  gandanta: string
  instant: string
  elapsed: string
  paksha: string
  fixed: string
}

/**
 * A readout line: its tokens or forms, or the label of the series it waits for (`waits`: drawn as `<label>: computing`
 * and marked `data-pending="<label>"`, so the kit's view-switch and idle checks see the named exception; R-R), or of the
 * request that failed (`fails`: drawn as `<label>: could not be computed`, unmarked, as nothing is still to land).
 */
export type LineIn = { toks: Tok[] } | { waits: string } | { fails: string } | { forms: Tok[][] } | null

/** A line's stand-in for a request with no answer: waiting on it, or saying that it failed (`standInText`). */
export const standIn = (label: string, failed: boolean): LineIn => (failed ? { fails: label } : { waits: label })

/**
 * A line that says a failed request after the instant, which needs no record (IN-orrery §3: a failure is said once,
 * and the card keeps the instant its hands stand at in view): `<instant> · instant · <label>: could not be computed`,
 * or the failure's words alone where the two do not fit.
 */
export function failedAt(t: number, isNow: boolean, n: OrrNames, label: string): LineIn {
  const words: Tok = { t: standInText(label, true), k: true }
  return { forms: [joinParts(instantHead(t, isNow, n), [words]), [words]] }
}

/** A line's stand-in words (`<label>: computing` or `… could not be computed`), or null where it has its values. */
export const standInOf = (l: LineIn | undefined): string | null => (!l ? null : 'waits' in l ? standInText(l.waits, false) : 'fails' in l ? standInText(l.fails, true) : null)

/**
 * Line 3 where PA2 is not asked (IN-orrery §3; SCOPE C163): its full words where they fit, else the short ones titled
 * with them, in the key ink as every stand-in.
 */
function pa2OutLine(t: number, n: OrrNames): LineIn {
  const w = pa2OutWords(t, n)
  return { forms: [[{ t: w.full, k: true }], [{ t: w.short, k: true, title: w.full }]] }
}

/** What the Day's readout reads (IN-orrery §3): each request's answer, or whether it failed. */
export interface DayLinesIn {
  t: number
  isNow: boolean
  /** The day record holding the instant, or null. */
  pt: DayPanchanga | null
  sky: Sky | null
  cur: Current | null
  /** Whether PA1's series holds the instant. */
  series: boolean
  fl: Flags | null
  near: readonly Near[]
  /** Whether PA2 is asked at the instant (`pa2Askable`: none within its 70 days of the ephemeris's ends). */
  askable: boolean
  /** The requests that failed: PA1, PA2 and the view's day record (`dayFailed`, its error in the companion). */
  failed: { pa1: boolean; pa2: boolean; day: boolean }
  n: OrrNames
  sunriseTitle: string
  nearSecs: number
  fixed: readonly boolean[] | null
}

/**
 * The Day's five readout lines (line 4 reserved): each line's values once the requests it reads have answered, else
 * the words of the one it waits on, or of a failed one it reads (IK.md §11: a run that throws is a failed request,
 * never a view left `computing`; review 1 of wave 4: a failed day record left lines 1, 2 and 5 computing). A failure
 * is said once (§3; review 2 of wave 4: lines 1, 2 and 5 each said the day record failed, and no line named the
 * instant): the day record's on line 1 after the instant, lines 2 and 5 then empty. Line 2 reads PA1 and the day
 * record: it names PA1 where that failed, else the request it still waits on. Where PA2 is not asked, line 3 names its
 * limit (`pa2OutLine`) and line 4 is empty.
 */
export function dayLines(d: DayLinesIn): LineIn[] {
  const dayGone = !d.cur && d.failed.day
  const line2In: LineIn =
    d.sky && d.cur ? { toks: line2(d.sky, d.cur, d.n) } : !d.sky && d.failed.pa1 ? { fails: LABEL.pa1 } : dayGone ? null : { waits: d.series ? LABEL.day : LABEL.pa1 }
  return [
    d.pt ? { forms: line1Forms(d.t, d.isNow, d.pt, d.n, d.sunriseTitle) } : d.failed.day ? failedAt(d.t, d.isNow, d.n, LABEL.day) : { waits: LABEL.day },
    line2In,
    d.fl ? { forms: line3Forms(d.fl, d.n) } : d.askable ? standIn(LABEL.pa2, d.failed.pa2) : pa2OutLine(d.t, d.n),
    d.fl ? { forms: line4Forms(d.near, d.nearSecs, d.n) } : null,
    d.cur ? { forms: line5Forms(d.cur, (i) => d.fixed?.[i] ?? false, d.n) } : dayGone ? null : { waits: LABEL.day },
  ]
}

export interface OrrState {
  /** The values at the instant (reconciled), or null while PA1 is pending. */
  sky: Sky | null
  cur: Current | null
  /** The five readout lines (line 4 reserved: null or empty tokens leaves it empty). */
  lines: readonly LineIn[]
  /** The focused ring (↑ / ↓), its current cell washed. */
  focus: Ring | null
  /** A linked cell (the companion's hover, or the dial's own), outlined in the REVEAL tint. */
  link: { ring: Ring; index: number } | null
  /** The selected cell (a click or Enter, ruling C70), framed 2 px in the accent inside its edges. */
  pick: { ring: Ring; index: number } | null
}

export interface OrrGeomAt extends OrrGeom {
  frame: DialFrame
}

/** The geometry and the frame of a body at the input's view (the Sun view needs λ☉). */
export function orrGeomAt(inp: OrrInput, w: number, h: number, sun: number | null): OrrGeomAt {
  const g = orrGeometry(w, h)
  const sky = {
    kind: 'sky' as const,
    cx: g.cx,
    cy: g.cy,
    orientation: inp.orientation,
    direction: inp.direction,
    asc: inp.lagna ?? 0,
  }
  const spin = inp.view === 'sun' && sun !== null ? sunSpin(sky, sun) : 0
  return { ...g, frame: { sky, spin } }
}

// ---------------------------------------------------------------------------------------------- helpers

export function sector(
  sb: SceneBuilder,
  layer: Layer,
  f: DialFrame,
  v0: number,
  v1: number,
  r0: number,
  r1: number,
  cls: string,
  o: { stroked?: boolean; data?: Record<string, string | number> } = {},
): void {
  const [a0, a1] = sectorAngles(f, v0, v1)
  sb.sector(layer, f.sky.cx, f.sky.cy, r0, r1, a0, a1, cls, {
    ...(o.stroked ? { stroked: true } : {}),
    ...(o.data ? { data: o.data } : {}),
  })
}

/** A sector's SVG angles as `sector` draws it (its sweep signed by the frame's direction). */
function sectorAngles(f: DialFrame, v0: number, v1: number): [number, number] {
  const a0 = dialTheta(f, v0)
  return [a0, a0 + (f.sky.direction === 'anticlockwise' ? -1 : 1) * (v1 - v0)]
}

/** An arc at radius r from longitude v0 to v1 as a stroked path (the elapsed arc, a fixed karaṇa's rule). */
function arc(f: DialFrame, v0: number, v1: number, r: number): Pt[] {
  const s = f.sky.direction === 'anticlockwise' ? -1 : 1
  const a0 = dialTheta(f, v0)
  return arcPoints(f.sky.cx, f.sky.cy, r, a0, a0 + s * (v1 - v0))
}

/** A radial at longitude v from r0 to r1, broken round boxes, stubs under STUB dropped. */
export function radial(f: DialFrame, v: number, r0: number, r1: number, boxes: readonly Box[], min = 0): Pt[][] {
  return strokePieces(dialPoint(f, v, r0), dialPoint(f, v, r1), boxes)
    .filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) >= min)
    .map(([a, b]) => [a, b])
}

/** The boxes, grown by p, whose radial extent about the centre meets [r0, r1]. */
export function inBand(f: DialFrame, boxes: readonly Box[], r0: number, r1: number, p: number): Box[] {
  const { cx, cy } = f.sky
  return boxes
    .map((b) => grow(b, p))
    .filter((b) => {
      const nx = Math.max(b.x0, Math.min(cx, b.x1)) - cx
      const ny = Math.max(b.y0, Math.min(cy, b.y1)) - cy
      const fx = Math.max(Math.abs(b.x0 - cx), Math.abs(b.x1 - cx))
      const fy = Math.max(Math.abs(b.y0 - cy), Math.abs(b.y1 - cy))
      return Math.hypot(fx, fy) >= r0 && Math.hypot(nx, ny) <= r1
    })
}

/** A box's least and greatest distance from the centre. */
function radExt(cx: number, cy: number, b: Box): [number, number] {
  const nx = Math.max(b.x0, Math.min(cx, b.x1)) - cx
  const ny = Math.max(b.y0, Math.min(cy, b.y1)) - cy
  const fx = Math.max(Math.abs(b.x0 - cx), Math.abs(b.x1 - cx))
  const fy = Math.max(Math.abs(b.y0 - cy), Math.abs(b.y1 - cy))
  return [Math.hypot(nx, ny), Math.hypot(fx, fy)]
}

/** Whether the segment a → b meets the box (Liang–Barsky, with a length over 1e-6 px inside it). */
function segHits(a: Pt, b: Pt, box: Box): boolean {
  return strokePieces(a, b, [box]).reduce((len, [p, q]) => len + Math.hypot(q[0] - p[0], q[1] - p[1]), 0) < Math.hypot(b[0] - a[0], b[1] - a[1]) - 1e-6
}

/**
 * A ring label's place (the prototype's `labelRadii`): its nominal radius r0 at the cell's middle while its box lies
 * inside the band 1 px clear of both circles and of every segment in `avoid` (the pāda marks, by `clear`); else the
 * cheapest place that does, the radius within LAB_CAP px in 0.25 px steps, then a sideways shift in 0.25 px steps
 * inside the cell (≤ 30 % of it, clear of its edges). `o.below`: the box reaches that much further down (a Varies rule
 * under the label). Null: no place clears (a sign or nakṣatra label is left out and counted; a tithi numeral, which
 * avoids nothing, stands at its nominal place). Only static strokes are avoided: a place that dodged a moving stroke
 * would jump between neighbouring frames (ruling C117).
 */
function placeLabel(
  f: DialFrame,
  v: number,
  cellW: number,
  rIn: number,
  rOut: number,
  r0: number,
  w: number,
  avoid: readonly [Pt, Pt][],
  clear: number,
  o: { below?: number } = {},
): { r: number; dv: number } | null {
  const { cx, cy } = f.sky
  const h = (ASCENT + DESCENT) * RING_PX
  const below = o.below ?? 0
  const boxAt = (r: number, dv: number): Box => {
    const [x, y] = dialPoint(f, v + dv, r)
    return {
      x0: x - w / 2,
      y0: y - h / 2,
      x1: x + w / 2,
      y1: y + h / 2 + below,
    }
  }
  const edges: [Pt, Pt][] = [v - cellW / 2, v + cellW / 2].map((a) => [dialPoint(f, a, rIn), dialPoint(f, a, rOut)])
  const ok = (r: number, dv: number): boolean => {
    const b = boxAt(r, dv)
    const [lo, hi] = radExt(cx, cy, b)
    if (lo < rIn + 1 || hi > rOut - 1) return false
    if (avoid.some(([a, c]) => segHits(a, c, grow(b, clear)))) return false
    return !(dv !== 0 && edges.some(([a, c]) => segHits(a, c, grow(b, 1))))
  }
  for (let k = 0; k <= LAB_CAP * 4; k++) for (const r of k ? [r0 + 0.25 * k, r0 - 0.25 * k] : [r0]) if (ok(r, 0)) return { r, dv: 0 }
  // sideways in 0.25 px steps (1 px steps missed a numeral's place between the hand and its cell's edge)
  const step = (0.25 * 180) / (Math.PI * r0)
  for (let j = 1; j * step <= cellW * 0.3; j++)
    for (const dv of [j * step, -j * step]) for (let k = 0; k <= 4; k++) for (const r of k ? [r0 + 0.5 * k, r0 - 0.5 * k] : [r0]) if (ok(r, dv)) return { r, dv }
  return null
}

/** The ink of a label's em box: its advance across, `ink` px high about the box's middle (a run of digits: CAP_H). */
function inkBox(b: Box, ink: number): Box {
  const y = (b.y0 + b.y1) / 2
  return { x0: b.x0, x1: b.x1, y0: y - ink / 2, y1: y + ink / 2 }
}

/** A text centred on a point (anchor middle, the baseline that centres it). */
function centred(
  sb: SceneBuilder,
  id: string,
  p: readonly [number, number],
  text: string,
  weight: 400 | 500 | 600,
  cls: string,
  o: {
    lang?: string
    title?: string
    data?: Record<string, string | number>
    chip?: Box
  } = {},
): SceneText {
  return sb.text({
    id,
    x: p[0],
    y: midBaseline(p[1], RING_PX),
    text,
    size: RING_PX,
    weight,
    cls,
    anchor: 'middle',
    ...(o.lang ? { lang: o.lang } : {}),
    ...(o.title ? { title: o.title } : {}),
    ...(o.data ? { data: o.data } : {}),
    ...(o.chip ? { chip: o.chip } : {}),
  })
}

/** A numeral whose ink is CAP_H high: Latin digits, and the full- and new-moon cells' `P` and `A`. */
const LATIN_INK = /^[0-9PA]+$/

/** The Varies mark (W16): the dotted rule VY_DROP under a text's baseline, as wide as the text. */
function varies(sb: SceneBuilder, layer: Layer, t: SceneText, key: string | number, title: string): void {
  sb.line(layer, [t.box.x0, t.y + VY_DROP], [t.box.x1, t.y + VY_DROP], 'orr-vy', { data: { vy: key }, title })
}

// ---------------------------------------------------------------------------------------------- the F1 rings (sign, nakṣatra, yoga)

function f1Rings(sb: SceneBuilder, layer: Layer, f: DialFrame, R: Radii, inp: OrrInput, sunSign: number | null): void {
  const n = inp.n
  // fills: the sign band keeps the zodiac's alternation; the nakṣatra and yoga rings the chart fill
  for (let s = 0; s < 12; s++) sector(sb, layer, f, 30 * s, 30 * s + 30, R.s, R.b, s % 2 ? 'inst-bf-b orr-sg-b' : 'inst-bf-a')
  for (let i = 0; i < 27; i++) sector(sb, layer, f, i * NAK_W, i * NAK_W + NAK_W, R.n, R.s, 'inst-bf-a')
  for (let j = 0; j < 54; j++) sector(sb, layer, f, j * YOGA_W, j * YOGA_W + YOGA_W, R.yi, R.yo, 'inst-bf-a')
  circles(sb, layer, f, F1_CIRCLES(R))
  sb.count('signCells', 12)
  sb.count('nakshatraCells', 27)
  sb.count('yogaCells', 54)
  // the labels: sign abbreviations at r 217 (the Sun's sign 600), nakṣatra short names at r 184 placed clear of the pāda
  // marks; a label no place in its cell clears is left out and counted (`labelsLeft`, which the e2e holds at 0 in the
  // app's faces), never drawn across a stroke
  const texts: SceneText[] = []
  let left = 0
  for (let s = 0; s < 12; s++) {
    const t = signLabel(sb, f, R, n, s, s === sunSign)
    if (t) texts.push(t)
    else left += 1
  }
  // the pāda marks: 3 px on the band's outer edge; in a janma cell on the outline's (INSET inside it), so no mark
  // crosses the outline (review 3: they cut it)
  const tickR = (i: number): [number, number] => (inp.janma.includes(i) ? [R.pd - INSET, R.s - INSET] : [R.pd, R.s])
  const tick = (q: number): [Pt, Pt] => {
    const [r0, r1] = tickR(Math.floor(q / 4))
    return [dialPoint(f, q * PADA_W, r0), dialPoint(f, q * PADA_W, r1)]
  }
  const padas = (i: number): [Pt, Pt][] =>
    Array.from({ length: 5 }, (_, q) => {
      const [r0, r1] = tickR(i)
      return [dialPoint(f, i * NAK_W + q * PADA_W, r0), dialPoint(f, i * NAK_W + q * PADA_W, r1)] as [Pt, Pt]
    })
  const vys: [SceneText, number][] = []
  for (let i = 0; i < 27; i++) {
    const text = n.nakShort(i)
    const janma = inp.janma.includes(i)
    // a janma cell's label also clears its outline (INSET inside the band's circles), and a candidate's Varies rule with it
    const pad = janma ? INSET : 0
    const vy = janma && inp.janmaVaries
    const at = placeLabel(f, i * NAK_W + NAK_W / 2, NAK_W, R.n + pad, R.s - pad, R.nLab, sb.measure(text, RING_PX, 400), padas(i), 1, { below: vy ? VY_BELOW : 0 })
    if (!at) {
      left += 1
      continue
    }
    const t = centred(sb, `nk${i}`, dialPoint(f, i * NAK_W + NAK_W / 2 + at.dv, at.r), text, 400, 'inst-nak orr-nak', {
      lang: n.langOf(text),
      title: nakTitle(inp, i),
      data: { nak: i },
    })
    texts.push(t)
    if (vy) vys.push([t, i])
  }
  sb.count('labelsLeft', left)
  const boxes = texts.map((t) => t.box)
  // furniture: sign boundaries in the frame ink across the sign band; nakṣatra boundaries across the nakṣatra band; the
  // yoga ring's boundaries (its two zero boundaries, where the 27 repeat, in the frame ink); the 81 pāda marks, 3 px
  const fr: Pt[][] = []
  const fu: Pt[][] = []
  for (let s = 0; s < 12; s++) fr.push(...radial(f, 30 * s, R.s, R.b, inBand(f, boxes, R.s, R.b, 1), STUB))
  for (let i = 0; i < 27; i++) fu.push(...radial(f, i * NAK_W, R.n, R.s, inBand(f, boxes, R.n, R.s, 1), STUB))
  for (let j = 0; j < 54; j++) (j % 27 ? fu : fr).push(...radial(f, j * YOGA_W, R.yi, R.yo, [], STUB))
  const pd: Pt[][] = []
  for (let q = 0; q < 108; q++) if (q % 4) pd.push(tick(q))
  sb.path(layer, fr, 'inst-fr')
  sb.path(layer, fu, 'inst-fu')
  sb.path(layer, pd, 'inst-fu orr-pd')
  sb.count('padas', pd.length + 27)
  // gaṇḍānta points (0°, 120°, 240°) on the band's outer edge
  for (const v of [0, 120, 240]) {
    const [x, y] = dialPoint(f, v, R.s)
    sb.circle(layer, x, y, 1.5, 'orr-gd', { data: { gandanta: v } })
  }
  sb.count('gandanta', 3)
  // the janma nakṣatra(s), 1.5 px inside the cell's edges; dashed with the Varies mark under an unknown time (two or more)
  const ins = (INSET / R.n) * (180 / Math.PI)
  for (const i of inp.janma) {
    const v0 = i * NAK_W + ins
    const v1 = i * NAK_W + NAK_W - ins
    const outer = arc(f, v0, v1, R.s - INSET)
    const inner = arc(f, v1, v0, R.n + INSET)
    sb.path(layer, [[...outer, inner[0]!, ...inner, outer[0]!]], `orr-jan${inp.janmaVaries ? ' orr-jan-v' : ''}`, { closed: true, data: { janma: i }, title: inp.janmaTitle })
  }
  sb.count('janma', inp.janma.length)
  // two or more candidates: the shared Varies mark, the dotted rule under each candidate's label (W16)
  for (const [t, i] of vys) varies(sb, layer, t, i, inp.janmaTitle)
  // the chart's Lagna: a short tick outside the zodiac bezel (none under an unknown time), ending 1 px inside the dial's
  // focus ring (`dialTarget`: its stroke from 6 to 8 px out; review 1 of wave 3: the tick ended on the ring and read
  // as fused to it)
  if (inp.lagna !== null) {
    sb.line(layer, dialPoint(f, inp.lagna, R.b + 1), dialPoint(f, inp.lagna, R.b + 5), 'orr-lg', { frame: { name: 'dial', v: inp.lagna }, title: inp.lagnaTitle })
    sb.count('lagna')
  }
}

/** A sign label's pointer words (and its cell target's): the sign's name, and that it is the Sun's where it is. */
const signTitle = (n: OrrNames, s: number, su: boolean): string => `${n.sign(s)}${su ? ': the Sun’s sign (bold)' : ''}`
/** A nakṣatra label's pointer words (and its cell target's): its name, with the janma words on a janma nakṣatra. */
const nakTitle = (inp: Pick<OrrInput, 'n' | 'janma' | 'janmaTitle'>, i: number): string => `${inp.n.nak(i)}${inp.janma.includes(i) ? ` · ${inp.janmaTitle}` : ''}`
/** A tithi numeral's pointer words (and its cell target's): `Śukla Ṣaṣṭhī · tithi 6 of 30`. */
const tithiTitle = (n: OrrNames, i: number): string => `${n.tithi(i)} · tithi ${n.num(String(i + 1))} of ${n.num('30')}`

/**
 * A sign's abbreviation at r 217 in its cell (the Sun's sign 600), placed clear of the band's circles; null where no
 * place clears (left out and counted by the caller). The sign band's label in both scopes. Placed by its 600 width
 * whatever its weight, so the label stands where it stood when the record naming the Sun's sign lands (R-R; review 1
 * of wave 4).
 */
export function signLabel(sb: SceneBuilder, f: DialFrame, R: Radii, n: OrrNames, s: number, su: boolean): SceneText | null {
  const text = n.signAbbr(s)
  const at = placeLabel(f, 30 * s + 15, 30, R.s, R.b, R.sLab, sb.measure(text, RING_PX, 600), [], 1)
  if (!at) return null
  return centred(sb, `sg${s}`, dialPoint(f, 30 * s + 15 + at.dv, at.r), text, su ? 600 : 500, `inst-sgn orr-sgn${su ? ' orr-su' : ''}`, {
    lang: n.signLang(true),
    title: signTitle(n, s, su),
    data: { sign: s, circle: 'dial' },
  })
}

// ---------------------------------------------------------------------------------------------- the F2 bezels (tithi, karaṇa)

function f2Rings(sb: SceneBuilder, layer: Layer, f: DialFrame, R: Radii, sun: number, fixed: readonly boolean[] | null): void {
  for (let i = 0; i < 30; i++) sector(sb, layer, f, sun + 12 * i, sun + 12 * i + 12, R.ti, R.to, i < 15 ? 'inst-bf-a orr-pk-s' : 'inst-seg-b orr-pk-k', { data: { tithi: i } })
  for (let i = 0; i < 60; i++) sector(sb, layer, f, sun + 6 * i, sun + 6 * i + 6, R.ki, R.ko, i < 30 ? 'inst-bf-a orr-pk-s' : 'inst-seg-b orr-pk-k', { data: { karana: i } })
  circles(sb, layer, f, F2_CIRCLES(R))
  sb.count('tithiCells', 30)
  sb.count('karanaCells', 60)
  // boundaries: each tithi boundary across both bezels (the pakṣa boundaries, E 0° and 180°, in the frame ink); the odd karaṇa ones
  const fr: Pt[][] = []
  const fu: Pt[][] = []
  for (let i = 0; i < 30; i++) (i % 15 ? fu : fr).push([dialPoint(f, sun + 12 * i, R.ki), dialPoint(f, sun + 12 * i, R.to)])
  for (let i = 1; i < 60; i += 2) fu.push([dialPoint(f, sun + 6 * i, R.ki), dialPoint(f, sun + 6 * i, R.ko)])
  sb.path(layer, fr, 'inst-fr orr-pk-b')
  sb.path(layer, fu, 'inst-fu')
  // the fixed karaṇas (PA4): a 1 px inner rule 2.5 px inside the cell's inner edge
  if (fixed) {
    const rules: Pt[][] = []
    fixed.forEach((x, i) => {
      if (x) rules.push(arc(f, sun + 6 * i + 0.4, sun + 6 * i + 5.6, R.ki + 2.5))
    })
    sb.path(layer, rules, 'orr-fx')
    sb.count('fixedKarana', rules.length)
  }
}

/** The circles of the F1 rings (the bezel, the sign | nakṣatra and nakṣatra | gap edges, the yoga ring's two). */
const F1_CIRCLES = (R: Radii): [number, string][] => [
  [R.b, 'inst-fr'],
  [R.s, 'inst-fu'],
  [R.n, 'inst-fr'],
  [R.yo, 'inst-fu'],
  [R.yi, 'inst-fu'],
]
/** The circles of the Sun-locked bezels (the tithi bezel's outer edge, the tithi | karaṇa radius R14 shares, the karaṇa's inner). */
const F2_CIRCLES = (R: Radii): [number, string][] => [
  [R.to, 'inst-fr'],
  [R.ti, 'inst-fu'],
  [R.ki, 'inst-fr'],
]

/** Ring circles (frame independent), drawn after the fills they border: drawn before, an opaque fill covers them. */
export function circles(sb: SceneBuilder, layer: Layer, f: DialFrame, list: readonly [number, string][]): void {
  for (const [r, cls] of list) sb.circle(layer, f.sky.cx, f.sky.cy, r, `orr-ring ${cls}`)
}

// ---------------------------------------------------------------------------------------------- the legend (base)

export interface LegendItem {
  t: string
  lang?: string
  /** An English word after a Sanskrit `t`, its own untagged text a word space on (`saṃkrānti` `spoke`). */
  tail?: string
  title: string
  /** The key glyph's width (GW unless the glyph is narrower: the Lagna's tick). */
  gw?: number
  /** The Varies mark under the word, with this title (the janma of an unknown birth time, two or more candidates). */
  vy?: string
  draw: (sb: SceneBuilder, x: number, y: number) => void
}

export const GW = 12

export function legendRow(sb: SceneBuilder, g: OrrGeom, y: number, items: readonly LegendItem[], key: string): void {
  const room = g.W - ROOM_PAD
  const tailW = (it: LegendItem): number => (it.tail === undefined ? 0 : LG_SPACE + sb.measure(it.tail, LG_PX, 400))
  const widths = items.map((it) => (it.gw ?? GW) + 5 + sb.measure(it.t, LG_PX, 400) + tailW(it))
  const total = (gap: number): number => widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1)
  const gap = [16, 12, 8].find((q) => total(q) <= room) ?? 8
  let x = g.cx - total(gap) / 2
  items.forEach((it, i) => {
    it.draw(sb, x, y)
    const t = sb.text({
      id: `lg-${key}${i}`,
      x: x + (it.gw ?? GW) + 5,
      y: midBaseline(y, LG_PX),
      text: it.t,
      size: LG_PX,
      weight: 400,
      cls: 'orr-lg-t',
      title: it.title,
      data: { role: 'legend' },
      ...(it.lang ? { lang: it.lang } : {}),
    })
    if (it.tail !== undefined)
      sb.text({
        id: `lg-${key}${i}t`,
        x: t.box.x1 + LG_SPACE,
        y: midBaseline(y, LG_PX),
        text: it.tail,
        size: LG_PX,
        weight: 400,
        cls: 'orr-lg-t',
        title: it.title,
        data: { role: 'legend' },
      })
    if (it.vy !== undefined) varies(sb, 'static', t, 'legend', it.vy)
    x += widths[i]! + gap
  })
}

function legend(sb: SceneBuilder, g: OrrGeom, inp: OrrInput): void {
  const L = inp.legendWords
  const r1: LegendItem[] = [
    {
      t: L.janma,
      lang: 'sa-Latn',
      title: inp.janmaTitle,
      ...(inp.janmaVaries ? { vy: inp.janmaTitle } : {}),
      // drawn as on the dial, the outline 1.5 px inside its cell's edge: a form apart from the instant's single square
      draw: (s, x, y) => {
        s.rect('static', x, y - 5, GW, 10, 'inst-fu orr-lg-g', { stroked: true })
        s.rect('static', x + INSET, y - 5 + INSET, GW - 2 * INSET, 10 - 2 * INSET, `orr-jan${inp.janmaVaries ? ' orr-jan-v' : ''} orr-lg-g`, { stroked: true })
      },
    },
    // the Lagna's key is its tick alone, 5 px from its word as every key glyph (a tick centred in a 12 px slot stood
    // 10.75 px from it and read as a stray mark: review 3)
    ...(inp.lagna !== null
      ? [
          {
            t: L.lagna,
            lang: 'sa-Latn',
            title: `${inp.lagnaTitle}, outside the zodiac bezel`,
            gw: 1.5,
            draw: (s: SceneBuilder, x: number, y: number) => s.line('static', [x + 0.75, y + 2.5], [x + 0.75, y - 2.5], 'orr-lg orr-lg-g'),
          },
        ]
      : []),
    {
      t: L.gandanta,
      lang: 'sa-Latn',
      title: 'Gaṇḍānta: the three water–fire junctions of the zodiac (0°, 120°, 240°)',
      draw: (s, x, y) => {
        s.line('static', [x, y], [x + GW, y], 'inst-fu orr-lg-g')
        s.circle('static', x + 6, y, 1.5, 'orr-gd orr-lg-g')
      },
    },
    {
      t: L.instant,
      title: 'The current cell of each ring at the view instant',
      draw: (s, x, y) =>
        s.rect('static', x, y - 5, GW, 10, 'orr-cur orr-lg-g', {
          stroked: true,
        }),
    },
  ]
  const r2: LegendItem[] = [
    {
      t: L.elapsed,
      title: 'The current tithi’s elapsed share: its cell washed from its start to the Moon hand, with a 2 px arc on the bezel’s outer edge',
      draw: (s, x, y) => {
        s.rect('static', x, y - 5, 7, 10, 'orr-el-w orr-lg-g')
        s.rect('static', x, y - 5, GW, 10, 'orr-cur orr-lg-g', {
          stroked: true,
        })
        s.line('static', [x, y - 5], [x + 7, y - 5], 'orr-el-a orr-lg-g')
      },
    },
    {
      t: L.paksha,
      lang: 'sa-Latn',
      title: 'Pakṣa: the tithi and karaṇa cells of the bright fortnight (Śukla, E 0°–180°) and of the dark (Kṛṣṇa, E 180°–360°)',
      draw: (s, x, y) => {
        s.rect('static', x, y - 5, 6, 10, 'inst-bf-a orr-pk-s orr-lg-g')
        s.rect('static', x + 6, y - 5, 6, 10, 'inst-seg-b orr-pk-k orr-lg-g')
        s.rect('static', x, y - 5, GW, 10, 'inst-fu orr-lg-g', {
          stroked: true,
        })
        s.line('static', [x + 6, y - 5], [x + 6, y + 5], 'inst-fr orr-lg-g')
      },
    },
    {
      t: L.fixed,
      lang: 'sa-Latn',
      title: 'Fixed karaṇa: Kiṃstughna and the three of cells 58–60 (Settings: Fixed karaṇa order)',
      draw: (s, x, y) => {
        s.rect('static', x, y - 5, GW, 10, 'inst-fu orr-lg-g', {
          stroked: true,
        })
        s.line('static', [x + 1, y + 2.5], [x + 11, y + 2.5], 'orr-fx orr-lg-g')
      },
    },
  ]
  if (g.legend[0] !== undefined) legendRow(sb, g, g.legend[0], r1, 'a')
  if (g.legend[1] !== undefined) legendRow(sb, g, g.legend[1], r2, 'b')
}

/**
 * The part of a box on one side of the line through `c` and `h`, the side `ref` stands on: the box's corners on that side
 * and the points where its edges cross the line, in order (a closed polygon; fewer than 3 points where none of it is).
 */
export function boxSide(b: Box, c: Pt, h: Pt, ref: Pt): Pt[] {
  const side = (p: Pt): number => (h[0] - c[0]) * (p[1] - c[1]) - (h[1] - c[1]) * (p[0] - c[0])
  const s = Math.sign(side(ref))
  const corners: Pt[] = [
    [b.x0, b.y0],
    [b.x1, b.y0],
    [b.x1, b.y1],
    [b.x0, b.y1],
  ]
  const out: Pt[] = []
  for (let k = 0; k < 4; k++) {
    const p = corners[k]!
    const q = corners[(k + 1) % 4]!
    const sp = side(p) * s
    const sq = side(q) * s
    if (sp >= 0) out.push(p)
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const u = sp / (sp - sq)
      out.push([p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])])
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------- base and state

/**
 * The dial's region and its one Tab stop, in Day and in the Year (the dial's name, the reading at the instant, is the
 * host's: hitProps). Its focus ring is a circle 7 px outside the zodiac bezel: the 2 px stroke (6 to 8 px out) stays
 * inside the drawing, where the box's edge as the ring lost its outer half where the box meets the body's top, and it
 * meets no mark (the Lagna tick ends 5 px out, 1 px clear of it); the box's edge also stood as a line along the title row's controls
 * (review 2). Where the box is rounded to whole px a hair under 2 × (R.b + 8), the circle is drawn that hair smaller, so
 * the stroke still ends inside the drawing.
 */
export function dialTarget(sb: SceneBuilder, g: OrrGeomAt): void {
  const half = g.R.b + 8
  const box = { x0: g.cx - half, y0: g.cy - half, x1: g.cx + half, y1: g.cy + half }
  sb.region('dial', box)
  const ringR = Math.min(g.R.b + 7, g.cy - 1)
  sb.hitOutlined('dial', box, `M ${g.cx - ringR} ${g.cy} A ${ringR} ${ringR} 0 1 0 ${g.cx + ringR} ${g.cy} A ${ringR} ${ringR} 0 1 0 ${g.cx - ringR} ${g.cy} Z`, 'Pañcāṅga dial')
}

/**
 * The base: the rings that stand still in the view's frame, with their circles, and the legend. The Sun view's bezels are
 * laid out at λ☉ = 0 (`orrGeomAt(…, 0)`): turned to the Sun at the top they stand where they stand at every λ☉, so the
 * base does not change with the instant.
 */
export function orrBase(inp: OrrInput, g: OrrGeomAt, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.W, g.H, measure)
  dialTarget(sb, g)
  if (inp.view === 'sky') f1Rings(sb, 'static', g.frame, g.R, inp, inp.sunSign)
  else f2Rings(sb, 'static', g.frame, g.R, 0, inp.fixed)
  if (!inp.bare) legend(sb, g, inp)
  return sb.build()
}

/** A readout line's tokens set centred on the body, its key glyphs drawn beside their words. */
function readoutLine(sb: SceneBuilder, g: OrrGeom, i: number, toks: readonly Tok[], fixedOf: (index: number) => boolean): void {
  const y = g.lines[i]!
  const ws = toks.map((k) => (k.glyph ? GLYPH_W[k.glyph.kind] : sb.measure(k.t, RO_PX, 500)))
  const W = ws.reduce((a, w, j) => a + w + (j > 0 && !toks[j]!.ng ? WORD_GAP : 0), 0)
  let x = g.cx - W / 2
  toks.forEach((k, j) => {
    if (j > 0 && !k.ng) x += WORD_GAP
    if (k.glyph?.kind === 'yoga') sb.line('dynamic', [x + 1.5, y + 6], [x + 6.5, y - 6], 'orr-yp orr-lg-g')
    else if (k.glyph?.kind === 'karana') {
      sb.rect('dynamic', x, y - 5, 12, 10, `${k.glyph.index < 30 ? 'inst-bf-a orr-pk-s' : 'inst-seg-b orr-pk-k'} orr-lg-g`)
      if (fixedOf(k.glyph.index)) sb.line('dynamic', [x + 1, y + 2.5], [x + 11, y + 2.5], 'orr-fx orr-lg-g')
      sb.rect('dynamic', x, y - 5, 12, 10, 'orr-cur orr-lg-g', {
        stroked: true,
      })
    } else
      sb.text({
        id: `ro${i}-${j}`,
        x,
        y: midBaseline(y, RO_PX),
        text: k.t,
        size: RO_PX,
        weight: 500,
        cls: `orr-ro${k.k ? ' orr-ro-k' : ''}`,
        data: { line: i + 1, ...(k.data ?? {}) },
        ...(k.lang ? { lang: k.lang } : {}),
        ...(k.title ? { title: k.title } : {}),
      })
    x += ws[j]!
  })
}

/** The forms of a line as set under the input (no glyph under `?bare=1`), and the first that fits; null: none fits. */
export function pickLine(line: LineIn, inp: Pick<OrrInput, 'bare'>, room: number, measure: MeasureFn): Tok[] | null {
  if (line === null) return []
  if ('waits' in line) return [{ t: standInText(line.waits, false), k: true, data: { pending: line.waits } }]
  if ('fails' in line) return [{ t: standInText(line.fails, true), k: true }]
  const forms = 'forms' in line ? line.forms : [line.toks]
  const set = inp.bare ? forms.map(withoutGlyphs) : forms
  const i = fitForm(set, room, measure)
  return i === null ? null : set[i]!
}

export interface OrrStateOut {
  scene: Scene
  /** Lines that no form fits (the card fails closed). */
  overflow: number[]
}

/** The scene at the state, over the base (`SceneBuilder.over`): what moves with the instant, and the readout. */
export function orrState(base: Scene, inp: OrrInput, g: OrrGeomAt, st: OrrState, measure: MeasureFn): OrrStateOut {
  const sb = SceneBuilder.over(base, measure)
  drawMoving(sb, 'dynamic', inp, g, g.frame, st, {
    f1: inp.view === 'sun',
    f2: inp.view === 'sky',
  })
  cellTargets(sb, inp, g, g.frame, st)
  const overflow = readout(sb, inp, g, st, measure)
  sb.frame('dial', {
    kind: 'circle',
    f: registeredFrame(g.frame, inp.view, st.sky?.sun ?? 0),
  })
  return { scene: sb.build(), overflow }
}

/** The readout's lines, each in the first form that fits (none under `?bare=1`); the lines no form fits. */
export function readout(sb: SceneBuilder, inp: Pick<OrrInput, 'bare' | 'fixed'>, g: OrrGeom, st: Pick<OrrState, 'lines'>, measure: MeasureFn): number[] {
  const overflow: number[] = []
  if (!inp.bare)
    st.lines.forEach((line, i) => {
      const toks = pickLine(line, inp, g.W - ROOM_PAD, measure)
      if (toks === null) overflow.push(i + 1)
      else if (toks.length) readoutLine(sb, g, i, toks, (k) => inp.fixed?.[k] ?? false)
    })
  return overflow
}

/**
 * A ring's cell as drawn: its first longitude, its width in degrees, its inner and outer radii; the tithi and karaṇa
 * cells from λ☉, as the Sun-locked bezels turn with the Sun. The yoga ring's 54 cells are its two copies (`i + 27`).
 */
function cellOf(R: Radii, sky: Sky, ring: Ring, i: number): [number, number, number, number] {
  if (ring === 'sign') return [30 * i, 30, R.s, R.b]
  if (ring === 'nakshatra') return [i * NAK_W, NAK_W, R.n, R.s]
  if (ring === 'yoga') return [i * YOGA_W, YOGA_W, R.yi, R.yo]
  if (ring === 'tithi') return [sky.sun + 12 * i, 12, R.ti, R.to]
  return [sky.sun + 6 * i, 6, R.ki, R.ko]
}

/** The yoga ring's near copy (0 or 27): the one bisecting the hands, on which the current yoga is outlined. */
function yogaNear(sky: Sky): number {
  return wrap360(nearMid(sky)) >= 180 ? 27 : 0
}

/**
 * The largest box inside an annular sector about its middle (the mid-radius at the mid-angle), of its bounding box's
 * proportions: a cell's hit box, so a target covers its own cell and little of the rings round it (the marks' titles
 * there stay under the pointer).
 */
function sectorInBox(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Box {
  const pts = [...arcPoints(cx, cy, r1, a0, a1), ...arcPoints(cx, cy, r0, a1, a0)]
  const hx = (Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) / 2
  const hy = (Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]))) / 2
  const am = (a0 + a1) / 2
  const [mx, my] = [cx + ((r0 + r1) / 2) * Math.cos((am * Math.PI) / 180), cy + ((r0 + r1) / 2) * Math.sin((am * Math.PI) / 180)]
  const half = Math.abs(a1 - a0) / 2
  const inside = (x: number, y: number): boolean => {
    const r = Math.hypot(x - cx, y - cy)
    return r >= r0 && r <= r1 && Math.abs(wrap180((Math.atan2(y - cy, x - cx) * 180) / Math.PI - am)) <= half
  }
  const fits = (k: number): boolean => [-1, 1].every((sx) => [-1, 1].every((sy) => inside(mx + sx * k * hx, my + sy * k * hy)))
  let lo = 0
  let hi = 1
  for (let n = 0; n < 24; n++) {
    const k = (lo + hi) / 2
    if (fits(k)) lo = k
    else hi = k
  }
  return { x0: mx - lo * hx, y0: my - lo * hy, x1: mx + lo * hx, y1: my + lo * hy }
}

/**
 * How far a ring cell's focus ring stands outside the cell, px: its 2 px stroke 1 px clear of the cell's edge, apart
 * from the selection frame (`orr-pick`) inside it (review 1 of wave 3: on the edge, the ring read as the frame).
 */
export const RING_OUT = 2

/**
 * Each ring's current cell as a hit target of its own (IN-orrery §5, ruling C70): its box the largest inside its sector
 * (`sectorInBox`, grown to 24 px), its focus ring the sector grown `RING_OUT` px on every side, the yoga's on the copy
 * its current outline is drawn on; the host's `hitProps` keeps them out of the Tab order. Keyed by its ring (the cell's
 * index in its data), so a target that holds the focus is the same element when the instant moves into the next cell
 * (review 1 of wave 3: a key of ring and index replaced it, and the focus fell to the page). In the drawn order, outer
 * to inner (`RING_ORDER`, the ↑ / ↓ order), so the accessibility tree meets the rings in one order in both frames; an
 * inner target stands over the outer boxes its box meets, and no box reaches the middle radius of another ring, so each
 * target's centre reaches it. A target laid over its cell's label keeps the label's pointer words (`titleHit`, IK.md
 * §4): the sign's, the nakṣatra's and the tithi numeral's (wave 3: the target hid them); the yoga and karaṇa cells
 * hold no label.
 */
function cellTargets(sb: SceneBuilder, inp: OrrInput, g: OrrGeom, f: DialFrame, st: OrrState): void {
  const sky = st.sky
  if (!sky) return
  const { cx, cy } = f.sky
  for (const ring of RING_ORDER) {
    const i = curIndex(st.cur, ring)
    if (i === null) continue
    const [v0, w, r0, r1] = cellOf(g.R, sky, ring, ring === 'yoga' ? i + yogaNear(sky) : i)
    const [a0, a1] = sectorAngles(f, v0, v0 + w)
    // the radial edges moved out by the angle RING_OUT px subtends at the ring's inner radius, so at least that far
    const da = Math.sign(a1 - a0) * ((RING_OUT / (r0 - RING_OUT)) * 180) / Math.PI
    const ringD = sectorD(cx, cy, r0 - RING_OUT, r1 + RING_OUT, a0 - da, a1 + da)
    sb.hitOutlined(ring, sectorInBox(cx, cy, r0, r1, a0, a1), ringD, `${RING_WORD[ring]} ring`, { ring, index: i })
    const title = ring === 'sign' ? signTitle(inp.n, i, i === st.cur?.sunSign) : ring === 'nakshatra' ? nakTitle(inp, i) : ring === 'tithi' ? tithiTitle(inp.n, i) : null
    if (title !== null) sb.titleHit(ring, title)
  }
}

/**
 * What turns with the instant in the view's frame: the rings named in `rings` (Sky: the Sun-locked bezels; Sun: the
 * F1 rings; a MORPH frame: both), the tithi numerals, the current cells, the elapsed share, the yoga pointers, the
 * hands and the hub MoonDisc. The hands stop at the nakṣatra band's inner edge, so they meet no ring label but the
 * numerals, and are broken round those.
 */
function drawMoving(sb: SceneBuilder, layer: Layer, inp: OrrInput, g: OrrGeom, f: DialFrame, st: OrrState, rings: { f1: boolean; f2: boolean }): void {
  const { R, cx, cy } = g
  const sky = st.sky
  const cur = st.cur
  if (rings.f1) f1Rings(sb, layer, f, R, inp, cur?.sunSign ?? null)
  if (!sky) return
  if (rings.f2) f2Rings(sb, layer, f, R, sky.sun, inp.fixed)
  const n = inp.n
  const curT = cur?.tithi?.index ?? -1
  // the ring focus's wash: the focused ring's current cell; on the tithi ring (the current tithi, whose elapsed share is
  // the read) a 2 px arc along the cell's inner edge instead (IN-orrery §2)
  const cellAt = (ring: Ring, i: number): [number, number, number, number] => cellOf(R, sky, ring, i)
  const copies = (ring: Ring, i: number): number[] => (ring === 'yoga' ? [i, i + 27] : [i])
  if (st.focus) {
    const i = curIndex(cur, st.focus)
    if (i !== null && st.focus === 'tithi') sb.path(layer, [arc(f, sky.sun + 12 * i, sky.sun + 12 * i + 12, R.ti + 1)], 'orr-sel-a', { data: { sel: `tithi:${i}` } })
    else if (i !== null)
      for (const j of copies(st.focus, i)) {
        const [v0, w, r0, r1] = cellAt(st.focus, j)
        sector(sb, layer, f, v0, v0 + w, r0, r1, 'orr-sel', {
          data: { sel: `${st.focus}:${i}` },
        })
      }
  }
  // the elapsed share: the current tithi cell washed from its start to the Moon hand
  const share = curT >= 0 ? shareOf(sky, curT) : 0
  if (curT >= 0 && share > 0) sector(sb, layer, f, sky.sun + 12 * curT, sky.sun + 12 * curT + 12 * share, R.ti, R.to, 'orr-el-w')
  // the tithi numerals (the current 600), each at its cell's place in the band, which turns with the Sun and never
  // with the Moon hand (ruling C117): a numeral moves only as its cell does, so it stands still in the Sun view and
  // drifts with the Sun in the Sky view, through Play, the keys and a drag alike. (Wave 5, the user: placed clear of the
  // hand by a fresh search at each instant, radius then sideways, the numeral the hand neared jumped 0.5 to 7 px
  // between neighbouring frames, 86 times over one crossing, and leapt onto its chip and off.) Where the hand comes
  // within STROKE_CLEAR of a numeral's ink (Latin digits, `P` and `A` are CAP_H high; a Devanagari numeral keeps its
  // em box), or meets its em box, the numeral stands on a knock-out chip (DESIGN §4.7 rule 3): its ink box grown by
  // STROKE_CLEAR, in the ground under it (its pakṣa fill, and the elapsed wash on the washed side), the hand passing
  // behind it, so the hand is never seen nearer the ink than STROKE_CLEAR. A chip the hand crosses is washed on the
  // hand's elapsed side only, so the wash runs on to the hand across it (review 2: the chip cut a notch of bare fill
  // into the wash). Every numeral is placed, chipped and cleared by the strokes at its 600 width, the current
  // numeral's, so the day record that names the current tithi changes a numeral's weight alone: no numeral, chip or
  // broken stroke moves as it lands (R-R; review 1 of wave 4: measured at 500 until it landed, the current numeral and
  // its chip moved in the cold view switch)
  const hand: [Pt, Pt] = [dialPoint(f, sky.moon, R.ki), dialPoint(f, sky.moon, R.to)]
  const emH = (ASCENT + DESCENT) * RING_PX
  // the elapsed side of the hand's line: a point of the bezel a degree before the Moon
  const elapsedRef = dialPoint(f, sky.moon - 1, R.tLab)
  const chips: { box: Box; i: number; wash: 'whole' | 'part' | null }[] = []
  // the numerals' em boxes at the 600 width, which the Sun hand and the yoga's construction radial are broken round
  const boxes: Box[] = []
  for (let i = 0; i < 30; i++) {
    const on = i === curT
    const text = tithiNumeral(i, n)
    const w = sb.measure(text, RING_PX, 600)
    const v = sky.sun + 12 * i + 6
    const ink = LATIN_INK.test(text) ? CAP_H * RING_PX : emH
    // its place in the band (the cell and the Sun alone decide it: no stroke of the state is avoided)
    const at = placeLabel(f, v, 12, R.ti, R.to, R.tLab, w, [], 1) ?? { r: R.tLab, dv: 0 }
    const p = dialPoint(f, v + at.dv, at.r)
    const em: Box = {
      x0: p[0] - w / 2,
      y0: p[1] - emH / 2,
      x1: p[0] + w / 2,
      y1: p[1] + emH / 2,
    }
    boxes.push(em)
    const ko = grow(inkBox(em, ink), STROKE_CLEAR)
    const chip = segHits(hand[0], hand[1], ko) || segHits(hand[0], hand[1], em) ? ko : null
    if (chip)
      chips.push({
        box: chip,
        i,
        wash: !on || share <= 0 ? null : segHits(hand[0], hand[1], chip) ? 'part' : wrap180(v + at.dv - sky.moon) < 0 ? 'whole' : null,
      })
    centred(sb, `ti${i}`, p, text, on ? 600 : 500, `orr-ti${on ? ' orr-ti-cur' : ''}`, {
      ...(i === 14 || i === 29 ? { lang: n.langOf(text) } : {}),
      title: tithiTitle(n, i),
      data: { tithi: i },
      ...(chip ? { chip } : {}),
    })
  }
  // the current cells (1 px accent); the yoga's on the copy bisecting the hands (both within 3° of Pūrṇimā)
  const mNear = nearMid(sky)
  const both = Math.abs(wrap180(sky.elong - 180)) < YOGA_BOTH
  const near = yogaNear(sky)
  for (const ring of RING_ORDER) {
    const i = curIndex(cur, ring)
    if (i === null) continue
    const cps = ring === 'yoga' ? (both ? [i, i + 27] : [i + near]) : [i]
    for (const j of cps) {
      const [v0, w, r0, r1] = cellAt(ring, j)
      sector(sb, layer, f, v0, v0 + w, r0, r1, 'orr-cur', {
        stroked: true,
        data: { limb: ring, index: i },
      })
    }
  }
  // the link (REVEAL): the linked cell in the accent's line tint, 1 px inside it
  if (st.link) {
    for (const j of copies(st.link.ring, st.link.index)) {
      const [v0, w, r0, r1] = cellAt(st.link.ring, j)
      const ins = (1 / ((r0 + r1) / 2)) * (180 / Math.PI)
      sector(sb, layer, f, v0 + ins, v0 + w - ins, r0 + 1, r1 - 1, 'orr-rv', {
        stroked: true,
        data: { rv: `${st.link.ring}:${st.link.index}` },
      })
    }
  }
  // the selection (ruling C70): the selected cell framed 2 px in the accent inside its edges (its stroke's centre 1 px
  // in), over the current cell's 1 px outline on its edge and the REVEAL's frame; the yoga's on both its copies
  if (st.pick) {
    for (const j of copies(st.pick.ring, st.pick.index)) {
      const [v0, w, r0, r1] = cellAt(st.pick.ring, j)
      const ins = (1 / ((r0 + r1) / 2)) * (180 / Math.PI)
      sector(sb, layer, f, v0 + ins, v0 + w - ins, r0 + 1, r1 - 1, 'orr-pick', {
        stroked: true,
        data: { pick: `${st.pick.ring}:${st.pick.index}` },
      })
    }
  }
  // the elapsed arc: 2 px on the bezel's outer edge from the cell's start to the Moon hand (its end is λ☾)
  if (curT >= 0 && share > 0) sb.path(layer, [arc(f, sky.sun + 12 * curT, sky.sun + 12 * curT + 12 * share, R.to)], 'orr-el-a', { data: { share: Math.round(share * 1e6) / 1e6 } })
  // the yoga: index pointers at m and m + 180° on the ring (dash 2/2; the far one dimmed unless both bisect), and the
  // construction radial on the near copy from the hub to the bezels' inner edge
  for (const v of [mNear, mNear + 180]) sb.line(layer, dialPoint(f, v, R.yi), dialPoint(f, v, R.yo), `orr-yp${!both && v !== mNear ? ' orr-far' : ''}`, { frame: { name: 'dial', v: wrap360(v) } })
  for (const v of both ? [mNear, mNear + 180] : [mNear])
    sb.path(layer, radial(f, v, R.h0, R.ki, inBand(f, boxes, R.h0, R.ki, STROKE_CLEAR)), 'orr-yp orr-yc', { frame: { name: 'dial', v: wrap360(v) } })
  // the hands (F1): from r 28 to r 166, broken for their glyphs; the Sun hand round any text it meets, the Moon hand
  // whole, behind the numerals' chips
  const handPath = (lon: number, gR: number, half: number, cls: string, near: readonly Box[], o: { beneathChips?: true } = {}): void => {
    const pieces = [...radial(f, lon, R.h0, gR - half, near), ...radial(f, lon, gR + half, R.h1, near)]
    sb.path(layer, pieces, cls, {
      frame: { name: 'dial', v: wrap360(lon) },
      ...o,
    })
  }
  handPath(sky.sun, R.sunG, 7, 'orr-hand-su', inBand(f, boxes, R.h0, R.h1, STROKE_CLEAR))
  handPath(sky.moon, R.moonG, R.moonR + 2, 'orr-hand-mo', [], {
    beneathChips: true,
  })
  for (const c of chips) {
    const [x, y, cw, ch] = [c.box.x0, c.box.y0, c.box.x1 - c.box.x0, c.box.y1 - c.box.y0]
    sb.rect(layer, x, y, cw, ch, `${c.i < 15 ? 'inst-bf-a orr-pk-s' : 'inst-seg-b orr-pk-k'} orr-chip`, { data: { chip: c.i } })
    if (c.wash === 'whole') sb.rect(layer, x, y, cw, ch, 'orr-el-w orr-chip')
    if (c.wash === 'part') {
      const part = boxSide(c.box, [f.sky.cx, f.sky.cy], hand[1], elapsedRef)
      if (part.length >= 3) sb.path(layer, [part], 'orr-el-w orr-chip', { closed: true, stroked: false, data: { chipWash: c.i } })
    }
  }
  sb.count('chips', chips.length)
  const [sx, sy] = dialPoint(f, sky.sun, R.sunG)
  sb.circle(layer, sx, sy, 5, 'orr-su-g', {
    frame: { name: 'dial', v: wrap360(sky.sun) },
  })
  sb.circle(layer, sx, sy, 1.25, 'orr-su-d')
  const [mx, my] = dialPoint(f, sky.moon, R.moonG)
  sb.circle(layer, mx, my, R.moonR, 'orr-mo-g', {
    frame: { name: 'dial', v: wrap360(sky.moon) },
  })
  sb.count('hands', 2)
  // the hub MoonDisc: PA1's phase at the instant, its lit limb toward the Sun hand
  moonDisc(sb, layer, cx, cy, R.disc, sky.phaseK, dialTheta(f, sky.sun))
}

/** The hub MoonDisc (components/moonPath's rule and minimum sliver): the unlit disc and the lit part facing the SVG angle `th`. */
function moonDisc(sb: SceneBuilder, layer: Layer, cx: number, cy: number, r: number, k: number, th: number): void {
  sb.circle(layer, cx, cy, r, 'orr-mdisc')
  const kMin = MIN_SLIVER / (2 * r)
  const kd = k > 0.0005 && k < kMin ? kMin : k < 0.9995 && k > 1 - kMin ? 1 - kMin : k
  if (kd <= 0.0005) return
  const a = (th * Math.PI) / 180
  const u: Pt = [Math.cos(a), Math.sin(a)]
  const v: Pt = [-u[1], u[0]]
  const at = (x: number, y: number): Pt => [cx + x * u[0] + y * v[0], cy + x * u[1] + y * v[1]]
  const pts: Pt[] = []
  for (let d = -90; d <= 90; d += 2) pts.push(at(r * Math.cos((d * Math.PI) / 180), r * Math.sin((d * Math.PI) / 180)))
  for (let d = 90; d >= -90; d -= 2) pts.push(at((1 - 2 * kd) * r * Math.cos((d * Math.PI) / 180), r * Math.sin((d * Math.PI) / 180)))
  sb.path(layer, [pts], 'orr-lit', {
    closed: true,
    stroked: false,
    data: { phase: Math.round(k * 1e4) / 1e4 },
  })
}

/**
 * A MORPH frame (Sky ⇄ Sun): the whole dial at a spin between the two frames, every mark along its arc, the focus wash
 * and the link outline with it (the first builds dropped both for the whole MORPH, so the 100 % frame was not the cold
 * render: review 3). The frame stands in for the static and dynamic layers and the dial's texts, so it also draws the
 * marks of those layers that do not move: the legend's key glyphs and the readout's glyphs, where they stand at rest. The readout's and the
 * legend's texts are not in the frame: they stay as drawn.
 */
export function orrMorphFrame(inp: OrrInput, g: OrrGeom, sky0: DialFrame['sky'], spin: number, st: OrrState, measure: MeasureFn): { marks: Scene['dynamic']; texts: SceneText[] } {
  const sb = new SceneBuilder(g.W, g.H, measure)
  drawMoving(sb, 'dynamic', inp, g, { sky: sky0, spin }, st, {
    f1: true,
    f2: true,
  })
  if (!inp.bare) legend(sb, g, inp)
  readout(sb, inp, g, st, measure)
  const m = sb.build()
  return {
    marks: [...m.static, ...m.dynamic],
    texts: m.text.filter((t) => !isChromeText(t)),
  }
}

/** A readout or legend text: it stays as drawn through a MORPH (the frame draws only its glyphs). */
export const isChromeText = (t: Pick<SceneText, 'id'>): boolean => t.id.startsWith('ro') || t.id.startsWith('lg-')

/** The spin of a MORPH frame at progress p (0: Sky, 1: Sun): linear in p, every mark turning by −λ☉ along its arc. */
export function morphSpin(sky0: DialFrame['sky'], sun: number, p: number): number {
  return p * sunSpin(sky0, sun)
}
