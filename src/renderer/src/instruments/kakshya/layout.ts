/**
 * The Kakṣyā Field's pure layout (INSTRUMENTS T1-05; docs/spec/redesign/IN-kakshya.md): the base scene (the furniture
 * a change of state never moves: the sign band and its abbreviations, the SAV lanes, the frame caption) and the state
 * scene over it (`SceneBuilder.over`: the rings, the marks, the numerals and bars, the spokes, the Lagna radial, the
 * loupe, the captions and the hit targets). A MORPH frame is the state scene at its progress: radii move along r and
 * no angle depends on it. Every engine value comes from the `ashtakavarga` record (D24).
 */
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import type { AshtakavargaResult, AvContributor, SevenPlanetId } from '@shared/types'
import { iastRuns } from '../../model/format'
import { strokePieces } from '../../model/wheel'
import { MIN_TARGET_PX } from '../kit/audit'
import { circleCaption, circleTheta, polar, wrap180, type CircleFrame, type WheelDirection, type WheelOrientation } from '../kit/frames'
import { ASCENT, DESCENT, arcPoints, grow, SceneBuilder, type Box, type Data, type FramePoint, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { BAND_PX, EM, FIT_EPS, LINE_STEP, LOUPE_M_MAX, NS, R0, RINGS, RO_PX, SLOT, LOUPE_SUB, bandGeom, bands, fieldHolds, loupeRadii, loupeTheta, lordWidths, markInset, markWidth, radii, readoutNeed, roLines, scaleOf, slotLon, slotMid, subBands, type Band, type LoupeRadii, type Radii } from './geometry'
import { SHOD_NAME, SHOD_STEPS, cellName, lordWords, numeralAt, numeralWords, pointsWords, shodRow, signWords, slotsText, type KxData, type ShodStep, type Varies } from './model'

/** The sky frame's registered name (T-ANG reads the marks back through it; T-DIR reads `data-circle`). */
export const SKY = 'sky'
/** The caption rows: line centres 7 px from the top, 14 px apart; 4 px of background from the rim at least, 10 px where room allows. */
const CAP_Y0 = 7
const CAP_DY = 14
const CAP_CLEAR = 4
const CAP_HUG = 10
/** Left and right caption rows on one line keep this much background between them. */
const CAP_PAIR = 16
/** A caption swatch: 12 px wide, 3 px before its words. */
const SW_W = 12
const SW_GAP = 3
/** Text keeps this much background from a spoke or the Lagna radial (3 px), and the radial 1 px from the ink of a mark or bar. */
const TEXT_CLEAR = 3
const INK_CLEAR = 1
/** The Lagna radial's least piece (px). */
const LG_MIN = 6
/** Śodhana is offered from this field size (T1-05 `HUB_F`). */
export const HUB_F = 320
/** The Varies rule: 3 px under the baseline (the kit's SVG form of `.vy`). */
const VY_DROP = 3
/**
 * The working Lagna's mark under an unknown birth time (AvGrid's `lagnaVaries` head, IN-kakshya §9): a dotted 2 px bar
 * on the sign's abbreviation, ending half a px above its em box (about 2.5 px over the capitals, as the grid's bar ends
 * where its label's line box starts), in whole 2 px dashes 2 px apart.
 */
const LGV_LIFT = 2.5
const LGV_W = 2
const LGV_DASH = 2
/** Below the vertical centre of a text's em box, its baseline: (ASCENT − DESCENT)/2 em. */
const vc = (px: number): number => ((ASCENT - DESCENT) / 2) * px

export interface KxLabels {
  /** The twelve sign labels (`signShort`), Meṣa first. */
  sign: readonly string[]
  /**
   * A graha's or a contributor's label in the captions and the readout (`grahaShort`: under Devanagari labels its name,
   * U6.md §4b), and in the loupe's slots (`slotLord`: the charts' short form, as a chart's cell; a name does not fit a
   * slot at any M).
   */
  lord: (c: AvContributor) => string
  slotLord: (c: AvContributor) => string
  /** The language tag of those labels (`sa-Deva` under Devanagari labels), else none. */
  lang?: string
}

export interface KxInput extends Varies {
  av: AshtakavargaResult
  data: KxData
  labels: KxLabels
  orientation: WheelOrientation
  direction: WheelDirection
  /** The Lagna when the birth time is known (its sign is drawn 600 `--lagna`, its radial from 126·k); null otherwise. */
  lagna: { lon: number; sign: number } | null
  /** Under an unknown birth time, the working Lagna's sign: its sign-band cell carries the Varies mark. */
  varySign: number | null
  /**
   * The engine lists some aṣṭakavarga value as moved by the birth time (`avMarks`): the field keeps room for the Varies
   * rule. Which SAV and BAV values are undetermined is each value's own key (`savVaries`, `cellVaries`; no AV5).
   */
  varies: boolean
  /** Whether a contributor's slots are open (dotted `--caution`, `may hold a point`). */
  open: (c: AvContributor) => boolean
  glyph: 'digit' | 'rekha-bindu'
  savBands: boolean
  /** The numerals in force (Latin or Devanagari digits). */
  n: (s: string) => string
  /** The undetermined title (model/compare `UNDETERMINED_TITLE`) and the Lagna's (shell `LAGNA_VARIES_TITLE`). */
  undeterminedTitle: string
  lagnaVariesTitle: string
}

export interface KxState {
  /** MORPH progress: 0 Graha, 1 Field (a frame's texts are the mode its progress is nearer: Field from 0.5). */
  p: number
  /** The graha whose ring Graha mode draws (and the readout names). */
  focus: SevenPlanetId
  /** The graha selected in the tab (its cells `aria-pressed`). */
  selected: SevenPlanetId | null
  /** The loupe's sign. */
  sign: number
  /** Field's ring the readout names (the hovered ring, else the keyboard's), or null. */
  ring: SevenPlanetId | null
  step: ShodStep
  /** A linked hover (from the field or the tables): a sign, a ring, a cell or a slot. */
  hl: { g?: SevenPlanetId; s?: number; k?: number } | null
}

export interface KxGeom {
  W: number
  H: number
  F: number
  k: number
  cx: number
  cy: number
  R: Radii
  f: Extract<CircleFrame, { kind: 'sky' }>
  shift: readonly number[]
  LR: LoupeRadii
  /** Field holds in place at this size (else `G` opens the card). */
  holds: boolean
  /** Śodhana is offered (F ≥ HUB_F). */
  shod: boolean
  /** The right caption stack starts this many lines down (a left and a right row never meet). */
  offR: number
  /** The readout's lines: two, or four where four need less radius (`readoutRows`). */
  ro: 2 | 4
}

// ---------------------------------------------------------------------------------------------- captions

/** A run of a caption line: its words, weight, class and language; or a swatch (a key sample drawn before its words). */
type Words = { text: string; weight: 400 | 600; cls: string; lang?: string; vy?: boolean; title?: string }
type Run = Words | { sw: 'mean' | 'lane' | 'open' | 'band' | 'vy' }

const cap = (text: string, weight: 400 | 600 = 400): Words => ({ text, weight, cls: weight === 600 ? 'kx-cap kx-cap-k' : 'kx-cap' })

/** A caption's words as runs a word space apart, each IAST run its own text tagged `sa-Latn` (`Sky ·`, `Meṣa`, `top`). */
const caps = (text: string, weight: 400 | 600 = 400): Words[] =>
  iastRuns(text)
    .map((r) => ({ ...cap(r.text.trim(), weight), ...(r.sa ? { lang: 'sa-Latn' } : {}) }))
    .filter((r) => r.text !== '')

/**
 * A word space's advance at `px`: what a space adds between two figures. A space measured alone reads 0 (the SVG text
 * that measures drops a space at the start and end of its line, `white-space: normal`), so runs set "a space apart" by
 * it touched (`Sky ·Meṣatop`, S10 e2e round 2).
 */
const wordSpace = (measure: MeasureFn, px: number): number => measure('0 0', px, 400) - measure('00', px, 400)

function runW(r: Run, measure: MeasureFn): number {
  return 'sw' in r ? SW_W : measure(r.text, BAND_PX, r.weight)
}

/** A line's width: its runs a word space apart (a swatch SW_GAP before its words). */
function lineW(runs: readonly Run[], measure: MeasureFn): number {
  const sp = wordSpace(measure, BAND_PX)
  let w = 0
  runs.forEach((r, i) => {
    if (i > 0) w += 'sw' in runs[i - 1]! ? SW_GAP : sp
    w += runW(r, measure)
  })
  return w
}

/**
 * The frame caption: the kit's (`Sky · Meṣa top`, `Sky · Lagna east`), its IAST run tagged; under Devanagari labels its
 * sign or Lagna in the label script, as the sign band writes it (`Sky · मेष top`).
 */
function frameRow(inp: KxInput, f: CircleFrame): Words[] {
  const lang = inp.labels.lang
  if (!lang || f.kind !== 'sky') return caps(circleCaption(f))
  return f.orientation === 'aries-top' ? [cap('Sky ·'), { ...cap(inp.labels.sign[0] ?? ''), lang }, cap('top')] : [cap('Sky ·'), { ...cap(inp.labels.lord('As')), lang }, cap('east')]
}

/**
 * The top-left rows: the frame caption, then whose BAV the ring is (Graha) or the rings' order (Field), then the
 * loupe's magnification `loupe × M` while the fan is drawn (M null: no fan).
 */
function tlRows(inp: KxInput, f: CircleFrame, field: boolean, focus: SevenPlanetId, M: number | null): Run[][] {
  const rows: Run[][] = [frameRow(inp, f)]
  if (field) rows.push([cap('outer to inner:'), ...RINGS.map((g) => cap(inp.labels.lord(g), g === focus ? 600 : 400))])
  else rows.push([cap('BAV of'), cap(inp.labels.lord(focus), 600), cap(`· ${inp.n(String(inp.data.bavTotal[focus]))} points`)])
  if (M !== null) rows.push([cap('loupe ×'), { ...cap(inp.n(String(M)), 600), title: inp.n(`The loupe at the centre: the sign magnified ${M} times`) }])
  return rows
}

/** Whether some sign-band numeral of a step is undetermined (the engine's keys). */
const someVaries = (inp: KxInput, step: ShodStep, focus: SevenPlanetId): boolean => Array.from({ length: 12 }, (_, s) => numeralAt(inp.av, inp, step, focus, s).v === null).some(Boolean)

/**
 * The top-right rows: the mark key, what the numerals and bars are, the mean and the lane, the bands, the open slots,
 * and the Varies rule's key where some numeral is undetermined.
 */
function trRows(inp: KxInput, step: ShodStep, focus: SevenPlanetId): Run[][] {
  const rows: Run[][] = [[cap(inp.glyph === 'rekha-bindu' ? 'stroke = a point from the slot’s lord, dot = none' : 'stroke = a point from the slot’s lord')]]
  if (step !== 'rest') rows.push([cap('numeral, bar ='), cap(inp.labels.lord(focus), 600), ...caps(`· ${SHOD_NAME[step]}`)])
  else rows.push([cap('numeral, bar = SAV')])
  if (step !== 'rest') rows.push([{ sw: 'lane' }, cap('lane ='), cap(inp.n(String(R0.bavMax)), 600)])
  else rows.push([{ sw: 'mean' }, cap('mean'), cap(inp.n(inp.data.mean), 600), cap('·'), { sw: 'lane' }, cap('lane ='), cap(inp.n(String(R0.savMax)), 600)])
  if (inp.savBands && step === 'rest') rows.push([{ sw: 'band' }, cap(inp.n('SAV 25 and 31'))])
  if (KAKSHYA_ORDER.some((c) => inp.open(c))) rows.push([{ sw: 'open' }, cap('may hold a point')])
  if (someVaries(inp, step, focus)) rows.push([{ sw: 'vy' }, { ...cap('undetermined'), title: inp.undeterminedTitle }])
  return rows
}

/** Every top-left and top-right row in its widest state (any focus, mode, step and M), so the field never moves with the state. */
function widestRows(inp: KxInput, f: CircleFrame, measure: MeasureFn): { tl: number[]; tr: number[] } {
  const tl: number[] = []
  const tr: number[] = []
  const put = (a: number[], rows: Run[][]): void => rows.forEach((r, i) => (a[i] = Math.max(a[i] ?? 0, lineW(r, measure))))
  for (const g of RINGS) {
    put(tl, tlRows(inp, f, false, g, LOUPE_M_MAX))
    put(tl, tlRows(inp, f, true, g, LOUPE_M_MAX))
    for (const st of SHOD_STEPS) put(tr, trRows(inp, st, g))
  }
  return { tl, tr }
}

// ---------------------------------------------------------------------------------------------- geometry of a box

/**
 * Whether sign s is drawn as the Lagna's (600 `--lagna`, as AvGrid's `th.lg` head): the Lagna's sign when the birth time
 * is known, else the working Lagna's, which carries the dotted bar (IN-kakshya §9).
 */
const lagnaSign = (inp: KxInput, s: number): boolean => inp.lagna?.sign === s || inp.varySign === s

/** The sky frame about (cx, cy). */
function skyFrame(inp: KxInput, cx: number, cy: number): Extract<CircleFrame, { kind: 'sky' }> {
  return { kind: 'sky', cx, cy, orientation: inp.orientation, direction: inp.direction, asc: inp.lagna?.lon ?? 0 }
}

/**
 * The sign band's numeral advance: the SAV numeral's, at least a two-digit numeral's where the engine lists some value
 * as moved by the birth time (the Varies rule's width). Śodhana's numerals (0–8) are never wider.
 */
function numW(inp: KxInput, s: number, measure: MeasureFn): number {
  const w = measure(inp.n(String(inp.av.sav[s] ?? 0)), BAND_PX, 600)
  return inp.varies ? Math.max(w, measure(inp.n('00'), BAND_PX, 600)) : w
}

/**
 * The readout's word for a value the birth time leaves undetermined: the shared Varies mark, the word over its dotted
 * rule (W16), on a line of its own between the two lines whose figures it stands for, where it costs the hub the least
 * radius (IN-kakshya §4).
 */
const UNDETERMINED = 'undetermined'
/**
 * The readout's BAV line names its value: `BAV`, or `raw` while the sign band shows a reduced row (after trikoṇa or
 * ekādhipatya), since the readout's BAV is always the raw one, the strokes of the ring beside it (IN-kakshya §4, §5).
 */
const bavWord = (step: ShodStep): 'BAV' | 'raw' => (step === 'trikona' || step === 'ekadhipatya' ? 'raw' : 'BAV')

/**
 * The readout's lines for every sign and graha, [advance, line centre, size], for the loupe's inner arc. Where both
 * values are known, in two lines `Ar SAV 29` over `Ju BAV 6`, or in four `Ar`, `SAV 29`, `Ju`, `BAV 6` (`n`); where
 * the birth time leaves either undetermined, in three: `Ar SAV`, `undetermined`, `Ju BAV` (each with its figure where
 * it is known). The BAV line's word is the wider of `BAV` and `raw`, so no Śodhana step moves the readout's room.
 */
function readoutLines(inp: KxInput, measure: MeasureFn, n: 2 | 4): (readonly [number, number, number])[] {
  const sp = wordSpace(measure, RO_PX)
  const out: (readonly [number, number, number])[] = []
  const line = (w: number, y: number): void => void out.push([w, y, RO_PX])
  const word = Math.max(measure('BAV', RO_PX, 400), measure('raw', RO_PX, 400))
  const num = (v: number): number => sp + measure(inp.n(String(v)), RO_PX, 600)
  const [y3, y2, y4] = [roLines(3), roLines(2), roLines(4)]
  for (let s = 0; s < 12; s++) {
    const sign = measure(inp.labels.sign[s] ?? '', RO_PX, 600)
    const savVy = inp.savVaries(s)
    const sav = measure('SAV', RO_PX, 400) + (savVy ? 0 : num(inp.av.sav[s] ?? 0))
    for (const g of RINGS) {
      const lord = measure(inp.labels.lord(g), RO_PX, 600)
      const bavVy = inp.cellVaries('bav', g, s)
      const bav = word + (bavVy ? 0 : num(inp.av.bav[g][s] ?? 0))
      if (savVy || bavVy) {
        line(sign + sp + sav, y3[0]!)
        line(measure(UNDETERMINED, RO_PX, 400), y3[1]!)
        line(lord + sp + bav, y3[2]!)
      } else if (n === 2) {
        line(sign + sp + sav, y2[0]!)
        line(lord + sp + bav, y2[1]!)
      } else [sign, sav, lord, bav].forEach((w, i) => line(w, y4[i]!))
    }
  }
  return out
}

/** The readout's lines for known values (two, or four where four need at least half a px less radius) and its need. */
function readoutRows(inp: KxInput, measure: MeasureFn): { ro: 2 | 4; need: number } {
  const two = readoutNeed(readoutLines(inp, measure, 2))
  const four = readoutNeed(readoutLines(inp, measure, 4))
  return four < two - 0.5 ? { ro: 4, need: four } : { ro: 2, need: two }
}

/**
 * The field's size and place in a body W × H (IN-kakshya §6): F is the largest field ≤ min(600, W, H) whose rim clears
 * every caption row's box by CAP_CLEAR; the drawing then stands as high as its rows allow (CAP_HUG from the rim where
 * the body has room), its slack below.
 */
export function kxGeom(inp: KxInput, W: number, H: number, measure: MeasureFn): KxGeom {
  const f0 = skyFrame(inp, 0, 0)
  const abbr = Array.from({ length: 12 }, (_, s) => measure(inp.labels.sign[s] ?? '', BAND_PX, lagnaSign(inp, s) ? 600 : 500))
  const lift = Array.from({ length: 12 }, (_, s) => (inp.varySign === s ? LGV_LIFT : 0))
  const nums = Array.from({ length: 12 }, (_, s) => numW(inp, s, measure))
  const rows = widestRows(inp, f0, measure)
  const avail = W - 2
  let offR = 0
  while (offR < 6 && rows.tr.some((w, i) => (rows.tl[i + offR] ?? 0) > 0 && rows.tl[i + offR]! + CAP_PAIR + w > avail)) offR++
  const hb = (EM * BAND_PX) / 2 + 0.5
  const boxes: Box[] = []
  rows.tl.forEach((w, i) => boxes.push({ x0: 1, x1: 1 + w, y0: CAP_Y0 + CAP_DY * i - hb, y1: CAP_Y0 + CAP_DY * i + hb }))
  rows.tr.forEach((w, i) => boxes.push({ x0: W - 1 - w, x1: W - 1, y0: CAP_Y0 + CAP_DY * (i + offR) - hb, y1: CAP_Y0 + CAP_DY * (i + offR) + hb }))
  const cx = W / 2
  const near = (cy: number): number => Math.min(...boxes.map((b) => Math.hypot(Math.max(b.x0 - cx, 0, cx - b.x1), Math.max(b.y0 - cy, 0, cy - b.y1))))
  // the largest F (whole px below the box's own) whose rim clears the rows with the field at its lowest
  let F = Math.min(600, W, H)
  while (F > 0 && (H - F / 2 < F / 2 || near(H - F / 2) < F / 2 + CAP_CLEAR)) F = Math.ceil(F) - 1
  // then the highest centre at which every row keeps CAP_HUG (or what the lowest leaves) from the rim
  const lowest = H - F / 2
  const want = F / 2 + Math.min(CAP_HUG, near(lowest) - F / 2)
  let a = F / 2
  let b = lowest
  if (near(a) >= want) b = a
  else for (let i = 0; i < 40; i++) [a, b] = near((a + b) / 2) >= want ? [a, (a + b) / 2] : [(a + b) / 2, b]
  const cy = b
  // the sign band's depth about its mid radius, which depends on the depth: a few rounds settle it (to well under 0.01 px)
  const rO = F / 2 - 0.5
  const theta = (lon: number): number => circleTheta(f0, lon)
  let band = bandGeom(theta, abbr, nums, rO - R0.signW / 2, lift)
  for (let i = 0; i < 3; i++) band = bandGeom(theta, abbr, nums, radii(scaleOf(F, rO, band.need), rO, band.need).mid, lift)
  const { need, shift } = band
  const k = scaleOf(F, rO, need)
  const R = radii(k, rO, need)
  const holds = fieldHolds(k)
  const { ro, need: roNeed } = readoutRows(inp, measure)
  const LR = loupeRadii(k, lordWidths(inp.labels.slotLord, measure), roNeed, holds)
  return { W, H, F, k, cx, cy, R, f: skyFrame(inp, cx, cy), shift, LR, holds, shod: F >= HUB_F, offR, ro }
}

/** A body this tall leaves the field its whole width: the geometry in it is the one the field needs (`fitHeight`). */
export const FIT_PROBE_H = 4096

/**
 * The body height the field needs (IN-kakshya §1): to the rim's foot (cy + F/2), whole px. The card is that body and
 * its chrome, so it ends under the field with no empty band; `kxGeom` at (W, fitHeight) draws the same field.
 */
export const fitHeight = (g: Pick<KxGeom, 'cy' | 'F'>): number => Math.ceil(g.cy + g.F / 2)

/**
 * One geometry per box and fonts generation for one input, so the base layout, the state layer and the pointer read
 * the same field (`gen`: the kit's fonts generation; a new one measures again).
 */
export function kxGeomMemo(inp: KxInput, measure: MeasureFn): (w: number, h: number, gen: number) => KxGeom {
  const cache = new Map<string, KxGeom>()
  return (w, h, gen) => {
    const key = `${w}x${h}|${gen}`
    let g = cache.get(key)
    if (!g) cache.set(key, (g = kxGeom(inp, w, h, measure)))
    return g
  }
}

// ---------------------------------------------------------------------------------------------- drawing helpers

/** The point at longitude λ and radius r of the field's frame. */
const at = (g: KxGeom, lon: number, r: number): Pt => polar(g.cx, g.cy, r, circleTheta(g.f, lon)) as Pt

/** A text centred on a point (its em box's middle at y). */
function centred(sb: SceneBuilder, t: Omit<Parameters<SceneBuilder['text']>[0], 'anchor' | 'y'> & { cy: number }): SceneText {
  const { cy, ...rest } = t
  return sb.text({ ...rest, y: cy + vc(t.size), anchor: 'middle' })
}

/** The SVG angles of the arc from λ lo to hi, swept the way the frame turns. */
function skyArc(g: KxGeom, lo: number, hi: number): [number, number] {
  const a0 = circleTheta(g.f, lo)
  return [a0, a0 + (g.f.direction === 'anticlockwise' ? -1 : 1) * (hi - lo)]
}

/** The bounding box of an annular sector of the field's frame from λ lo to hi, r0 to r1. */
function sectorBox(g: KxGeom, lo: number, hi: number, r0: number, r1: number): Box {
  const [a0, a1] = skyArc(g, lo, hi)
  const pts = [...arcPoints(g.cx, g.cy, r1, a0, a1), ...arcPoints(g.cx, g.cy, r0, a0, a1)]
  return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) }
}

/** A sector of the field's frame from λ lo to hi. */
function skySector(sb: SceneBuilder, g: KxGeom, lo: number, hi: number, r0: number, r1: number, cls: string, data?: Data): void {
  const [a0, a1] = skyArc(g, lo, hi)
  sb.sector('dynamic', g.cx, g.cy, r0, r1, a0, a1, cls, data ? { data } : {})
}

/** A small filled circle as a closed 12-gon (the dots of `rekha-bindu`: one path per ring, not a node per dot). */
function dot(c: Pt, r: number): Pt[] {
  return Array.from({ length: 12 }, (_, i) => polar(c[0], c[1], r, i * 30) as Pt)
}

/** The 8 px bar quad at λ from r0 outward, L long. */
function barQuad(g: KxGeom, lon: number, r0: number, L: number, w = R0.barW): Pt[] {
  const t = (circleTheta(g.f, lon) * Math.PI) / 180
  const ux = Math.cos(t)
  const uy = Math.sin(t)
  const hw = w / 2
  return [
    [g.cx + r0 * ux - hw * uy, g.cy + r0 * uy + hw * ux],
    [g.cx + (r0 + L) * ux - hw * uy, g.cy + (r0 + L) * uy + hw * ux],
    [g.cx + (r0 + L) * ux + hw * uy, g.cy + (r0 + L) * uy - hw * ux],
    [g.cx + r0 * ux + hw * uy, g.cy + r0 * uy - hw * ux],
  ]
}

/** The draws of one caption line from (x, baseline y), left to right; swatches as marks, words as texts. */
function drawLine(sb: SceneBuilder, runs: readonly Run[], x: number, y: number, id: string, measure: MeasureFn, lang?: string): void {
  const sp = wordSpace(measure, BAND_PX)
  const mid = y - vc(BAND_PX)
  let cx = x
  runs.forEach((r, i) => {
    if (i > 0) cx += 'sw' in runs[i - 1]! ? SW_GAP : sp
    if ('sw' in r) {
      if (r.sw === 'lane') sb.rect('dynamic', cx + 0.5, mid - 3, SW_W - 1, 6, 'kx-lane', { stroked: true })
      // the Varies rule as the sign band draws it: under the baseline, where a numeral would stand
      else if (r.sw === 'vy') sb.line('dynamic', [cx, y + VY_DROP], [cx + SW_W, y + VY_DROP], 'kx-vy')
      else sb.line('dynamic', [cx, mid], [cx + SW_W, mid], r.sw === 'mean' ? 'kx-mean' : r.sw === 'band' ? 'kx-band' : 'kx-rk-o kx-sw')
      cx += SW_W
      return
    }
    const tag = r.lang ?? (lang && /[ऀ-ॿ]/.test(r.text) ? lang : undefined)
    const t = sb.text({ id: `${id}-${i}`, x: cx, y, text: r.text, size: BAND_PX, weight: r.weight, cls: r.cls, ...(tag ? { lang: tag } : {}), ...(r.title ? { title: r.title } : {}) })
    if (r.vy) sb.line('dynamic', [t.box.x0, y + VY_DROP], [t.box.x1, y + VY_DROP], 'kx-vy')
    cx += t.w
  })
}

// ---------------------------------------------------------------------------------------------- the base

/**
 * The scene at rest for the data, labels and settings at a box (IN-kakshya §2): the sign band (alternate fills, the two
 * rims, the twelve abbreviations: `data-sign`, `data-circle`), the SAV lanes, and the 25 and 31 circles when the bands
 * are on. The frame `sky` is registered here.
 */
export function kxBase(inp: KxInput, g: KxGeom, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.W, g.H, measure)
  sb.frame(SKY, { kind: 'circle', f: g.f })
  const { R } = g
  for (let s = 0; s < 12; s++) {
    const [a0, a1] = skyArc(g, s * 30, s * 30 + 30)
    sb.sector('static', g.cx, g.cy, R.signIn, R.signOut, a0, a1, s % 2 ? 'inst-bf-b' : 'inst-bf-a')
  }
  for (let s = 0; s < 12; s++) sb.path('static', [barQuad(g, s * 30 + 15, R.savIn, R.span)], 'kx-lane', { closed: true })
  if (inp.savBands) for (const v of [25, 31]) sb.circle('static', g.cx, g.cy, R.savIn + (R.span * v) / R0.savMax, 'kx-band', { stroked: true, data: { band: v } })
  sb.circle('static', g.cx, g.cy, R.signOut, 'inst-fr', { stroked: true })
  sb.circle('static', g.cx, g.cy, R.signIn, 'inst-fr', { stroked: true })
  const dy = LINE_STEP / 2
  for (let s = 0; s < 12; s++) {
    const lg = lagnaSign(inp, s)
    const [x, y] = at(g, s * 30 + 15, R.mid + (g.shift[s] ?? 0))
    const t = centred(sb, {
      id: `sgn-${s}`,
      x,
      cy: y - dy,
      text: inp.labels.sign[s] ?? '',
      size: BAND_PX,
      weight: lg ? 600 : 500,
      cls: lg ? 'kx-sgn kx-lg' : 'kx-sgn',
      ...(inp.labels.lang ? { lang: inp.labels.lang } : {}),
      data: { sign: s, circle: SKY },
    })
    // the working Lagna under an unknown birth time: AvGrid's `lagnaVaries` head, the label in --lagna 600 under a dotted
    // bar (whole dashes, centred on it), apart from the numeral's Varies rule below
    if (inp.varySign === s) {
      const dashes = Math.max(1, Math.floor((t.box.x1 - t.box.x0 + LGV_DASH) / (2 * LGV_DASH)))
      const half = (dashes * 2 * LGV_DASH - LGV_DASH) / 2
      const mx = (t.box.x0 + t.box.x1) / 2
      const by = t.box.y0 - LGV_LIFT + LGV_W / 2
      sb.line('static', [mx - half, by], [mx + half, by], 'kx-lgv', { data: { varies: s }, title: `${signWords(s)}: Lagna (time unknown). ${inp.lagnaVariesTitle}` })
    }
  }
  sb.count('signs', 12)
  return sb.build()
}

// ---------------------------------------------------------------------------------------------- the state

/** The bands drawn at progress p (a band under 0.25 px is not drawn). */
export function visibleBands(st: Pick<KxState, 'p' | 'focus'>, k: number): Band[] {
  return bands(st.p, RINGS.indexOf(st.focus), k).filter((b) => b.rOut - b.rIn > 0.25)
}

/** The radial pieces of a mark at λ on a band, inset from its edges. */
function markPiece(g: KxGeom, lon: number, b: { rIn: number; rOut: number }): Pt[] | null {
  const ins = markInset(g.k, b.rOut - b.rIn)
  const r0 = b.rIn + ins
  const r1 = b.rOut - ins
  return r1 - r0 >= 0.5 ? [at(g, lon, r0), at(g, lon, r1)] : null
}

/**
 * The scene at the instrument's state over its base (IN-kakshya §2–§6): ring fills and the linked wash, the SAV or
 * Śodhana bars and numerals, the mean, the ring edges, the slot ticks at the field's two rims, the marks (one path per
 * ring), the dots or the open strokes, the sign spokes, the Lagna radial, the loupe, the captions and the cells' hit
 * targets.
 */
export function kxState(base: Scene, inp: KxInput, g: KxGeom, st: KxState, measure: MeasureFn): Scene {
  const sb = SceneBuilder.over(base, measure)
  const { R, k } = g
  const av = inp.av
  const bds = visibleBands(st, k)
  const field = st.p >= 0.5
  const rInner = Math.min(...bds.map((b) => b.rIn))
  const rOuter = Math.max(...bds.map((b) => b.rOut))
  const sgnBoxes = base.text.filter((t) => t.id.startsWith('sgn-')).map((t) => t.box)

  // -- fills: the rings, the loupe's sign, the linked wash
  for (const b of bds) sb.sector('dynamic', g.cx, g.cy, b.rIn, b.rOut, 0, 360, b.i % 2 ? 'inst-bf-b' : 'inst-bf-a')
  skySector(sb, g, st.sign * 30, st.sign * 30 + 30, rInner, R.signIn, 'kx-lpw', { loupe: st.sign })
  const hl = st.hl
  if (hl) {
    const band = hl.g === undefined ? null : (bds.find((b) => b.g === hl.g) ?? null)
    if (hl.s !== undefined && hl.k !== undefined && band) skySector(sb, g, slotLon(hl.s, hl.k), slotLon(hl.s, hl.k + 1), band.rIn, band.rOut, 'kx-on')
    else if (hl.s !== undefined && band) skySector(sb, g, hl.s * 30, hl.s * 30 + 30, band.rIn, band.rOut, 'kx-on')
    else if (hl.s !== undefined) skySector(sb, g, hl.s * 30, hl.s * 30 + 30, rInner, R.signOut, 'kx-on')
    else if (band) sb.sector('dynamic', g.cx, g.cy, band.rIn, band.rOut, 0, 360, 'kx-on')
  }

  // -- the SAV (or Śodhana) bars and numerals, and the mean; a value the engine lists as moved by the birth time is
  // undetermined (no AV5): the Varies rule of a two-digit numeral's width in the numeral's place, and no bar
  const row = shodRow(av, st.step, st.focus)
  const max = row ? R0.bavMax : R0.savMax
  const bars: { lon: number; r1: number }[] = []
  const nums: SceneText[] = []
  const dy = LINE_STEP / 2
  for (let s = 0; s < 12; s++) {
    const lon = s * 30 + 15
    const [x, y] = at(g, lon, R.mid + (g.shift[s] ?? 0))
    const { v, was } = numeralAt(av, inp, st.step, st.focus, s)
    if (v === null) {
      const w = measure(inp.n('00'), BAND_PX, 600)
      const data: Data = row ? { s, shod: 'undetermined', step: st.step } : { s, sav: 'undetermined' }
      sb.line('dynamic', [x - w / 2, y + dy + vc(BAND_PX) + VY_DROP], [x + w / 2, y + dy + vc(BAND_PX) + VY_DROP], 'kx-vy', { data, title: `${signWords(s)}: ${numeralWords(st.step, st.focus, null, null)}. ${inp.undeterminedTitle}` })
      continue
    }
    const same = was !== null && was === v
    const L = (R.span * v) / max
    if (L > 0) {
      sb.path('dynamic', [barQuad(g, lon, R.savIn, L)], 'kx-bar', { closed: true, stroked: false, data: { s, v, max } })
      bars.push({ lon, r1: R.savIn + L })
    }
    nums.push(centred(sb, {
      id: `num-${s}`,
      x,
      cy: y + dy,
      text: inp.n(String(v)),
      size: BAND_PX,
      weight: same ? 400 : 600,
      // a numeral against the step before (none for raw BAV, or where that value is undetermined): changed or not
      cls: row ? (was === null ? 'kx-num' : same ? 'kx-num kx-same' : 'kx-num kx-chg') : 'kx-num',
      title: inp.n(`${signWords(s)}: ${numeralWords(st.step, st.focus, v, was)}`),
      data: row ? { s, shod: v, step: st.step } : { s, sav: v },
    }))
  }
  sb.count('savBars', bars.length)
  if (!row) sb.circle('dynamic', g.cx, g.cy, R.savIn + (R.span * inp.data.savSum) / 12 / R0.savMax, 'kx-mean', { stroked: true, data: { mean: inp.data.mean } })

  // -- the ring edges, and the slot ticks at the field's two rims (one path each, every vertex at its boundary λ)
  const edges: number[] = []
  for (const b of bds) for (const r of [b.rIn, b.rOut]) if (!edges.some((e) => Math.abs(e - r) < 0.01)) edges.push(r)
  for (const r of edges) sb.circle('dynamic', g.cx, g.cy, r, 'inst-fu', { stroked: true })
  for (const [r0, r1, ring] of [
    [rOuter - 4, rOuter, 'out'],
    [rInner, rInner + 4, 'in'],
  ] as const) {
    const pieces: Pt[][] = []
    const vals: FramePoint[][] = []
    for (let s = 0; s < 12; s++)
      for (let j = 1; j < NS; j++) {
        const lon = slotLon(s, j)
        pieces.push([at(g, lon, r0), at(g, lon, r1)])
        vals.push([{ v: lon }, { v: lon }])
      }
    sb.path('dynamic', pieces, 'kx-tk', { frame: { name: SKY, path: vals }, data: { ticks: ring } })
  }

  // -- the marks: one path per ring (each vertex its slot's mid λ), the dots and the open strokes likewise
  const wCls = field ? 'kx-rk kx-f' : 'kx-rk kx-g'
  const ink: { lon: number; r0: number; r1: number; hw: number }[] = []
  const hw = markWidth(st.p) / 2
  for (const b of bds) {
    const sl = inp.data.slots[b.g]
    const marks: Radials = { pieces: [], vals: [] }
    const open: Radials = { pieces: [], vals: [] }
    const dots: Pt[][] = []
    for (let s = 0; s < 12; s++)
      for (let kk = 0; kk < NS; kk++) {
        const lon = slotMid(s, kk)
        const piece = markPiece(g, lon, b)
        if (inp.open(KAKSHYA_ORDER[kk]!)) addRadial(open, piece, lon)
        else if (sl[NS * s + kk]) {
          addRadial(marks, piece, lon)
          if (piece) ink.push({ lon, r0: b.rIn, r1: b.rOut, hw })
        } else if (inp.glyph === 'rekha-bindu') dots.push(dot(at(g, lon, (b.rIn + b.rOut) / 2), 1))
      }
    sb.path('dynamic', marks.pieces, wCls, { frame: { name: SKY, path: marks.vals }, data: { g: b.g, slots: slotsText(sl, inp.open) } })
    sb.path('dynamic', open.pieces, `kx-rk-o${field ? ' kx-f' : ' kx-g'}`, { frame: { name: SKY, path: open.vals }, data: { g: b.g, open: open.pieces.length }, title: 'may hold a point' })
    if (dots.length) sb.path('dynamic', dots, 'kx-dot', { closed: true, stroked: false, data: { g: b.g } })
    // a ring at rest is counted (mid-MORPH a ring is opening or closing)
    if (st.p === 0 || st.p === 1) {
      sb.count(`marks:${b.g}`, inp.data.marks[b.g])
      sb.count(`slots:${b.g}`, 12 * NS)
    }
  }
  sb.count('rings', field ? bds.length : 1)

  // -- the sign spokes, from the field's inner rim to the rim, 3 px clear of text
  const textClear = [...sgnBoxes, ...nums.map((t) => t.box)].map((b) => grow(b, TEXT_CLEAR))
  for (let s = 0; s < 12; s++) for (const [a, z] of strokePieces(at(g, s * 30, rInner), at(g, s * 30, R.signOut), textClear)) sb.line('dynamic', a, z, 'inst-fr', { frame: { name: SKY, v: s * 30 } })

  // -- the Lagna radial (known birth time only): 126·k to the rim, clear of text and of the marks' and bars' ink
  if (inp.lagna) {
    const lon = inp.lagna.lon
    const cuts: [number, number][] = []
    const near = (l: number, r0: number, r1: number, half: number): void => {
      const d = Math.abs(Math.sin((wrap180(l - lon) * Math.PI) / 180))
      const reach = half + 0.75 + INK_CLEAR
      if (Math.abs(wrap180(l - lon)) >= 90) return
      const rc = d < 1e-12 ? Infinity : reach / d
      if (rc > r0) cuts.push([r0 - INK_CLEAR, Math.min(r1, rc) + INK_CLEAR])
    }
    for (const m of ink) near(m.lon, m.r0 + markInset(k, m.r1 - m.r0), m.r1 - markInset(k, m.r1 - m.r0), m.hw)
    for (const b of bars) near(b.lon, R.savIn, b.r1, R0.barW / 2)
    let spans: [number, number][] = [[R.hub, R.signOut]]
    for (const [c0, c1] of cuts) spans = spans.flatMap(([a, z]): [number, number][] => (c1 <= a || c0 >= z ? [[a, z]] : [...(c0 > a ? [[a, c0] as [number, number]] : []), ...(c1 < z ? [[c1, z] as [number, number]] : [])]))
    for (const [a, z] of spans) {
      if (z - a < LG_MIN) continue
      for (const [p0, p1] of strokePieces(at(g, lon, a), at(g, lon, z), textClear)) if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) >= LG_MIN) sb.line('dynamic', p0, p1, 'kx-lg-l', { frame: { name: SKY, v: lon }, data: { lagna: 1 } })
    }
    sb.count('lagnaLine')
  }

  // -- the loupe
  const fan = loupe(sb, inp, g, st, measure)

  // -- captions
  const tl = tlRows(inp, g.f, field, st.focus, fan ? g.LR.M : null)
  const tr = trRows(inp, st.step, st.focus)
  tl.forEach((r, i) => drawLine(sb, r, 1, CAP_Y0 + CAP_DY * i + vc(BAND_PX), `cap-tl${i}`, measure, inp.labels.lang))
  tr.forEach((r, i) => drawLine(sb, r, g.W - 1 - lineW(r, measure), CAP_Y0 + CAP_DY * (i + g.offR) + vc(BAND_PX), `cap-tr${i}`, measure, inp.labels.lang))

  // -- the cells' hit targets (Graha: the ring's twelve; Field: 7 × 12), each with its sector's oriented box (`cell`)
  for (const b of field ? bds : bds.filter((x) => x.g === st.focus)) {
    if (b.rOut - b.rIn < 1) continue
    for (let s = 0; s < 12; s++) sb.hit(`${b.g}:${s}`, sectorBox(g, s * 30, s * 30 + 30, b.rIn, b.rOut), cellName(av, b.g, s, inp.open, inp.cellVaries('bav', b.g, s)), { g: b.g, s, cell: cellBox(g, s, b) })
  }
  return sb.build()
}

/** The keyboard ring's inset from its sector's edges: half its 2 px stroke (`.inst-hit:focus-visible`) and 0.5 px. */
const RING_INSET = 1.5

/**
 * A sign's sector of a band as its keyboard ring's oriented box, `cx cy depth width angle` (px and SVG degrees, 2
 * places), at least MIN_TARGET_PX deep and (at every radius the field draws a ring) wider than that, so its bounding
 * box, the target the audit reads, is at least MIN_TARGET_PX each way at any angle. Where the sector holds that, it is the rectangle along the sign's mid-radius inscribed in the sector with its
 * 2 px ring 0.5 px inside every edge: its inner edge RING_INSET out from r_in, its half width where the inner corners
 * keep RING_INSET from the sector's two spokes, its outer corners RING_INSET inside r_out. Where the sector is too thin
 * (Field's 14·k px rings), it is MIN_TARGET_PX deep, centred on the band's mid-radius (the same spill into the ring
 * inside and the ring outside), its inner corners still RING_INSET inside the spokes. The card draws a cell's keyboard
 * ring on it (Kakshya `hitProps`); round 2's box, from r_in·cos 15° to r_out and r_out·sin 15° each side, reached 7°
 * past each spoke (IN-kakshya §8).
 */
export function cellBox(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>): string {
  const a = circleTheta(g.f, s * 30 + 15)
  const h = (15 * Math.PI) / 180
  const halfAt = (u0: number): number => Math.max(0, (u0 * Math.sin(h) - RING_INSET) / Math.cos(h))
  let u0 = b.rIn + RING_INSET
  let half = halfAt(u0)
  let u1 = Math.max(u0, Math.sqrt(Math.max(0, (b.rOut - RING_INSET) ** 2 - half ** 2)))
  if (u1 - u0 < MIN_TARGET_PX) {
    const mid = (b.rIn + b.rOut) / 2
    u0 = mid - MIN_TARGET_PX / 2
    u1 = mid + MIN_TARGET_PX / 2
    half = halfAt(u0)
  }
  const um = (u0 + u1) / 2
  const t = (a * Math.PI) / 180
  const r2 = (v: number): string => (Math.round(v * 100) / 100).toString()
  return [g.cx + um * Math.cos(t), g.cy + um * Math.sin(t), u1 - u0, 2 * half, a].map(r2).join(' ')
}

/** Radial pieces and, vertex for vertex, the longitude each stands for (the frame tag T-ANG reads them back by). */
interface Radials {
  pieces: Pt[][]
  vals: FramePoint[][]
}

function addRadial(r: Radials, piece: Pt[] | null, lon: number): void {
  if (!piece) return
  r.pieces.push(piece)
  r.vals.push(piece.map(() => ({ v: lon })))
}

// ---------------------------------------------------------------------------------------------- the loupe

/** The loupe (IN-kakshya §4): the fan where it fits, and the readout at the centre. Whether the fan is drawn. */
function loupe(sb: SceneBuilder, inp: KxInput, g: KxGeom, st: KxState, measure: MeasureFn): boolean {
  const LR = g.LR
  const s = st.sign
  const mid = s * 30 + 15
  const lo = s * 30
  const hi = lo + 30
  const th0 = circleTheta(g.f, mid)
  const cw = g.f.direction === 'clockwise'
  const lth = (lon: number): number => loupeTheta(th0, mid, LR.M, cw, lon)
  const lpt = (lon: number, r: number): Pt => polar(g.cx, g.cy, r, lth(lon)) as Pt
  const field = st.p >= 0.5
  const sub = (LR.markOut - LR.markIn) / RINGS.length
  // where Field cannot hold the fan's seven sub-bands, the fan stands down in Field, with its lords and `loupe × M`
  // (a MORPH frame draws Field's texts from p = 0.5, so the fan and its lords go and return together, §3)
  const fan = LR.fan && (!field || sub >= LOUPE_SUB - FIT_EPS)
  const fi = RINGS.indexOf(st.focus)
  if (fan) {
    sb.sector('dynamic', g.cx, g.cy, LR.in, LR.out, lth(lo), lth(hi), 'kx-lp-bg')
    // the sub-bands follow the MORPH where Field can hold them; where it cannot the fan keeps Graha's one band until it
    // stands down at p = 0.5 (above)
    const fp = sub >= LOUPE_SUB - FIT_EPS ? st.p : 0
    const sbs = subBands(fp, fi, LR.markIn, LR.markOut).filter((b) => b.rOut - b.rIn > 0.25)
    // the slot ticks at the mark band's two edges, the edges themselves and (Field) the sub-bands between
    const ticks: Pt[][] = []
    for (let kk = 1; kk < NS; kk++) {
      const lon = lo + SLOT * kk
      ticks.push([lpt(lon, LR.markIn), lpt(lon, LR.markIn + 4)], [lpt(lon, LR.markOut - 4), lpt(lon, LR.markOut)])
    }
    sb.path('dynamic', ticks, 'kx-tk', { data: { ticks: 'loupe' } })
    const edges: number[] = [LR.markIn, LR.markOut]
    for (const b of sbs) for (const r of [b.rIn, b.rOut]) if (!edges.some((e) => Math.abs(e - r) < 0.01)) edges.push(r)
    sb.path(
      'dynamic',
      edges.map((r) => arcPoints(g.cx, g.cy, r, lth(lo), lth(hi))),
      'inst-fu',
    )
    for (const b of sbs) {
      const sl = inp.data.slots[b.g]
      const marks: Pt[][] = []
      const open: Pt[][] = []
      const dots: Pt[][] = []
      const ins = Math.min(fp < 0.5 ? 2 : 1, (b.rOut - b.rIn) * 0.2)
      for (let kk = 0; kk < NS; kk++) {
        const lon = slotMid(s, kk)
        const piece = b.rOut - ins - (b.rIn + ins) >= 0.5 ? [lpt(lon, b.rIn + ins), lpt(lon, b.rOut - ins)] : null
        if (inp.open(KAKSHYA_ORDER[kk]!)) {
          if (piece) open.push(piece)
        } else if (sl[NS * s + kk]) {
          if (piece) marks.push(piece)
        } else if (inp.glyph === 'rekha-bindu') dots.push(dot(lpt(lon, (b.rIn + b.rOut) / 2), b.rOut - b.rIn >= 6 ? 1.5 : 1))
      }
      sb.path('dynamic', marks, `kx-rk ${fp >= 0.5 ? 'kx-f' : 'kx-g'}`, { data: { g: b.g, loupe: s } })
      sb.path('dynamic', open, `kx-rk-o ${fp >= 0.5 ? 'kx-f' : 'kx-g'}`, { data: { g: b.g, loupe: s }, title: 'may hold a point' })
      if (dots.length) sb.path('dynamic', dots, 'kx-dot', { closed: true, stroked: false })
    }
    // the slot lords on one radius (the Lagna's kakṣyā 600 --lagna)
    for (let kk = 0; kk < NS; kk++) {
      const c = KAKSHYA_ORDER[kk]!
      const [x, y] = lpt(slotMid(s, kk), LR.lab)
      centred(sb, {
        id: `lord-${kk}`,
        x,
        cy: y,
        text: inp.labels.slotLord(c),
        size: BAND_PX,
        weight: c === 'As' ? 600 : 500,
        cls: c === 'As' ? 'kx-lord kx-lg' : 'kx-lord',
        ...(inp.labels.lang ? { lang: inp.labels.lang } : {}),
        data: { lord: c, s },
      })
    }
    // the frame: two arcs and two radial edges
    sb.path('dynamic', [arcPoints(g.cx, g.cy, LR.in, lth(lo), lth(hi)), arcPoints(g.cx, g.cy, LR.out, lth(lo), lth(hi))], 'inst-fr')
    for (const e of [lo, hi]) sb.line('dynamic', lpt(e, LR.in), lpt(e, LR.out), 'inst-fr', { data: { edge: e } })
    sb.count('loupe')
  }
  // the readout: `Ar SAV 29` over `Ju BAV 6` (or the four lines `Ar`, `SAV 29`, `Ju`, `BAV 6`), each run its own text a
  // word space apart. The BAV is the ring's raw BAV in the sign, the strokes the ring and the fan draw, in every Śodhana
  // step (the sign band carries the step's numeral), its word `raw` while the band shows a reduced row. A value the birth
  // time leaves undetermined has no figure: `undetermined` in the shared Varies mark, the word over its dotted rule
  // (W16), then stands between the lines `Ar SAV` and `Ju BAV`.
  const ringG = field ? (st.ring ?? st.focus) : st.focus
  type RoRun = { text: string; weight: 400 | 600; cls: string; lang?: string; vy?: boolean; title?: string }
  const words = (y: number, runs: RoRun[], id: string): void => {
    const sp = wordSpace(measure, RO_PX)
    const total = runs.reduce((a, r, i) => a + (i ? sp : 0) + measure(r.text, RO_PX, r.weight), 0)
    let x = g.cx - total / 2
    runs.forEach((r, i) => {
      if (i) x += sp
      const t = sb.text({ id: `${id}-${i}`, x, y: g.cy + y + vc(RO_PX), text: r.text, size: RO_PX, weight: r.weight, cls: r.cls, ...(r.lang ? { lang: r.lang } : {}), ...(r.title ? { title: r.title } : {}) })
      if (r.vy) sb.line('dynamic', [t.box.x0, t.y + VY_DROP], [t.box.x1, t.y + VY_DROP], 'kx-vy', { data: { ro: id } })
      x += t.w
    })
  }
  const lang = inp.labels.lang
  const lg = inp.lagna?.sign === s
  const sav = inp.av.sav[s] ?? 0
  const bav = inp.av.bav[ringG][s] ?? 0
  const savVy = inp.savVaries(s)
  const bavVy = inp.cellVaries('bav', ringG, s)
  const savWhat = `SAV in ${signWords(s)}`
  const bavWhat = `${lordWords(ringG)}’s raw BAV in ${signWords(s)}, the strokes of its ring`
  const num = (v: number, title: string): RoRun => ({ text: inp.n(String(v)), weight: 600, cls: 'kx-ro', title: inp.n(`${title}: ${pointsWords(v)}`) })
  const signRun: RoRun = { text: inp.labels.sign[s] ?? '', weight: 600, cls: lg ? 'kx-ro kx-lg' : 'kx-ro', ...(lang ? { lang } : {}) }
  const savRuns: RoRun[] = [{ text: 'SAV', weight: 400, cls: 'kx-ro kx-ro-w' }, ...(savVy ? [] : [num(sav, savWhat)])]
  const lordRun: RoRun = { text: inp.labels.lord(ringG), weight: 600, cls: 'kx-ro', ...(lang ? { lang } : {}) }
  const bavRuns: RoRun[] = [{ text: bavWord(st.step), weight: 400, cls: 'kx-ro kx-ro-w', ...(bavWord(st.step) === 'raw' ? { title: `${bavWhat}, before the reductions the sign band shows` } : {}) }, ...(bavVy ? [] : [num(bav, bavWhat)])]
  if (savVy || bavVy) {
    const what = savVy && bavVy ? `${savWhat} and ${bavWhat}` : savVy ? savWhat : bavWhat
    const und: RoRun = { text: UNDETERMINED, weight: 400, cls: 'kx-ro kx-ro-w', vy: true, title: `${what}: undetermined. ${inp.undeterminedTitle}` }
    const y = roLines(3)
    ;[[signRun, ...savRuns], [und], [lordRun, ...bavRuns]].forEach((runs, i) => words(y[i]!, runs, `ro${i + 1}`))
    return fan
  }
  const y = roLines(g.ro)
  const rows = g.ro === 2 ? [[signRun, ...savRuns], [lordRun, ...bavRuns]] : [[signRun], savRuns, [lordRun], bavRuns]
  rows.forEach((runs, i) => words(y[i]!, runs, `ro${i + 1}`))
  return fan
}
