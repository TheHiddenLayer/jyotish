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
import { BADGE_WORD } from '../kit/rule'
import { circleCaption, circleTheta, polar, wrap180, type CircleFrame, type WheelDirection, type WheelOrientation } from '../kit/frames'
import type { MotionFrame } from '../kit/motion'
import { ASCENT, DESCENT, arcPoints, grow, num, SceneBuilder, sectorD, type Box, type Data, type FramePoint, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { BAND_PX, EM, FIT_EPS, LINE_STEP, LOUPE_M_MAX, MARK_MIN, NS, R0, RINGS, RO_PX, RO_STEP, SLOT, LOUPE_SUB, VY_DROP, bandGeom, bands, clearEnd, fieldHolds, loupeRadii, loupeTheta, lordWidths, markInset, markWidth, pinGeom, polyDist, radii, readoutNeed, roLines, scaleOf, slotLon, slotMid, stubMin, subBands, type Band, type LoupeRadii, type PinSize, type Radii } from './geometry'
import { CELL_SELECTED, NODES_COUNT, SHOD_NAME, SHOD_STEPS, STAMP_PHASES, cellName, lordWords, numeralAt, numeralWords, pinWords, pointsWords, shodRow, shodWhy, signWords, slotsText, stampAt, stampDrops, stampSoFar, capFirst, movesWords, nodesUntracedTitle, theWords, traceSummary, type KxData, type NatalSigns, type ShodStep, type TraceChange, type TraceSummary, type Varies } from './model'

/** The sky frame's registered name (T-ANG reads the marks back through it; T-DIR reads `data-circle`). */
export const SKY = 'sky'
/**
 * The caption rows: line centres 7 px from the top, 14 px apart; 4 px of background from the rim at least, 10 px where
 * room allows. The body's top edge keeps the rim off it as a row does (`kxGeom`).
 */
const CAP_Y0 = 7
const CAP_DY = 14
const CAP_CLEAR = 4
export const CAP_HUG = 10
/** Left and right caption rows on one line keep this much background between them. */
const CAP_PAIR = 16
/**
 * A caption row with an outlined chip (the top-left `nodes` row's Badge, always its stack's last) stands this much
 * lower than its line: the chip (em + 2 px) is taller than the rows' 14 px pitch, and this keeps its outline 1 px of
 * background from the em box of the row above (IN-kakshya §6).
 */
const CHIP_DROP = 1
/** A caption swatch: 12 px wide, 3 px before its words. */
const SW_W = 12
const SW_GAP = 3
/** An outlined chip's padding either side of its words (the `conv` chip, T1-05's convention branch). */
const CV_PAD = 3
/**
 * The Unverified badge's padding either side of its words: the shared Badge's 4 px (controls.css `.badge`), so its
 * corners (rounded 3 px, `--r-xs`, by the stylesheet) keep clear of the words' em box (IN-kakshya §15).
 */
const UB_PAD = 4
/**
 * The shared arrow (W3; display §11.5: U+2192 is not in the bundled faces): Bhāveśa's and the Inspector's path
 * `M1 5h7.2M5.6 2.4 8.2 5 5.6 7.6` in a 10 × 10 box, its middle on the line's centre; ARW_W its advance.
 */
const ARW_W = 10
const arrowPieces = (x: number, mid: number): Pt[][] => [
  [
    [x + 1, mid],
    [x + 8.2, mid],
  ],
  [
    [x + 5.6, mid - 2.6],
    [x + 8.2, mid],
    [x + 5.6, mid + 2.6],
  ],
]
/** Text keeps this much background from a spoke or the Lagna radial (3 px), and the radial 1 px from the ink of a mark or bar. */
const TEXT_CLEAR = 3
const INK_CLEAR = 1
/** The Lagna radial's least piece (px). */
const LG_MIN = 6
/** The Lagna radial's half width (`.kx-lg-l`, a 1.5 px stroke, butt ends). */
const LG_HW = 0.75
/** Śodhana is offered from this field size (T1-05 `HUB_F`). */
export const HUB_F = 320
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
  /**
   * Whether a slot is open (dotted `--caution`, `may hold a point`): contributor c's slot of sign s on graha g's ring,
   * where the engine lists that prastāra cell (`ashtakavarga.prastara.<g>.<c>.<s>`, ruling C9), and every slot where it
   * judges the record only as a whole. Read here alone by the ring and loupe slots, `data-slots`, the cell names and the
   * pins (IN-kakshya §9).
   */
  open: (g: SevenPlanetId, c: AvContributor, s: number) => boolean
  /**
   * Whether a contributor's sign moves over the birth day (`ashtakavarga.prastara.<C>`, the union of its cells): the
   * Stamp never turns it, and the keys name the open mark wherever some contributor moves.
   */
  moves: (c: AvContributor) => boolean
  /**
   * The signs a contributor whose sign moves takes over the birth day, in time order, where the engine lists them (the
   * Moon's, UT-5 `unknownTime.moonSigns`); null where it lists none (the Lagna, another graha) or the sign holds.
   */
  movingSigns: (c: AvContributor) => readonly number[] | null
  glyph: 'digit' | 'rekha-bindu'
  savBands: boolean
  /** The numerals in force (Latin or Devanagari digits). */
  n: (s: string) => string
  /** The undetermined title (model/compare `UNDETERMINED_TITLE`) and the Lagna's (shell `LAGNA_VARIES_TITLE`). */
  undeterminedTitle: string
  lagnaVariesTitle: string
  /**
   * The same-lord reduction counts the nodes as occupants (the setting in force): without a trace, the top-left rows
   * end with `nodes` and the Unverified Badge after ekādhipatya (IN-kakshya §15).
   */
  nodesCount: boolean
  /** The contributors' signs the Stamp turns their houses to (the chart's; IR-AV §4). */
  natal: NatalSigns
  /** Whether the birth time is known (the next point is asked only then: AV1 refuses an unknown one). */
  timeKnown: boolean
  /**
   * Dates as the card prints them, one per month (the widest the next point's caption reserves, so no instant moves the
   * field), and the widest countdown.
   */
  dateSamples: readonly string[]
}

/** A transit pin: GO4's longitude at the view instant; its sign, slot and point the chart's at that instant (`kakshyaRow`). */
export interface KxPin {
  g: SevenPlanetId
  lon: number
  sign: number
  index: number
  lord: AvContributor
  /** 1 a point, 0 none, null open (its slot's prastāra cell moves with the unknown birth time). */
  point: 0 | 1 | null
}

/** The focus graha's next point (AV1), its date and countdown formatted by the card (the display's zone and numerals). */
export type KxNext =
  | { kind: 'pending' }
  | { kind: 'failed' }
  | { kind: 'unknown' }
  | { kind: 'none'; end: string }
  /** `countdown` as drawn (`in 8 d`), `said` in words for the spoken list (`in 8 days`, model `countdownWords`), `exact` for the title. */
  | { kind: 'at'; g: SevenPlanetId; sign: number; index: number; lord: AvContributor; back: boolean; date: string; countdown: string; said: string; exact: string; same: boolean }

/** The sky at the view instant (R-R: no pin is drawn until both of its requests have landed), and the next point. */
export interface KxSky {
  status: 'pending' | 'failed' | 'done'
  pins: Partial<Record<SevenPlanetId, KxPin>>
  next: KxNext
}

/** The Stamp's step (0…23; model `stampAt`) and the progress of its motion (1 at rest). */
export interface KxStamp {
  i: number
  q: number
}

export interface KxState {
  /** MORPH progress: 0 Graha, 1 Field (a frame's texts are the mode its progress is nearer: Field from 0.5). */
  p: number
  /** The graha whose ring Graha mode draws (and the readout names). */
  focus: SevenPlanetId
  /** The graha selected in the tab (its cells' names end `; selected`, `CELL_SELECTED`). */
  selected: SevenPlanetId | null
  /** The loupe's sign; null while its default (the transiting graha's sign) is computing: the hub says so. */
  sign: number | null
  /** Field's ring the readout names (the hovered ring, else the keyboard's), or null. */
  ring: SevenPlanetId | null
  step: ShodStep
  /** A linked hover (from the field or the tables): a sign, a ring, a cell or a slot. */
  hl: { g?: SevenPlanetId; s?: number; k?: number } | null
  /** The transit pins and the next point (absent: none drawn, as in 2A-2's tests). */
  sky?: KxSky | null
  /** The Stamp while it runs (Graha only), else absent. */
  stamp?: KxStamp | null
  /**
   * The cell that holds the keyboard (`g:s`), whose ring alone is broken around the ink near it (IN-kakshya §8); every
   * other cell's ring (not drawn) stays its whole outline, so a landing series changes no ring (R-R). Absent: none.
   */
  kbd?: string | null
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
  /** The bottom-right stack starts this many lines up (the same rule at the foot). */
  offB: number
  /** The body's least height: the rim's foot, or the bottom rows' where they need more (`fitHeight`). */
  foot: number
  /** The readout's lines: two, or four where four need less radius (`readoutRows`). */
  ro: 2 | 4
}

// ---------------------------------------------------------------------------------------------- captions

/**
 * A run of a caption line: its words, weight, class and language (`box`: in the outlined `conv` chip; `badge`: in the
 * shared Unverified badge's SVG form, W6); or a swatch (a key sample drawn before its words); or a Śodhana change.
 */
type Words = { text: string; weight: 400 | 600; cls: string; lang?: string; vy?: boolean; title?: string; box?: boolean; badge?: boolean }
/** A Śodhana change (IN-kakshya §15): its two figures joined by the shared arrow (W3), in the `conv` chip where the convention made it. */
type Chg = { chg: { before: string; after: string }; title: string; box: boolean }
/** A transit pin's kind: solid a point, a closed outline none, an open --caution chevron open, dashed the next point. */
export type PinKind = 'on' | 'off' | 'unk' | 'nx'
type Key = { sw: 'mean' | 'lane' | 'open' | 'band' } | { pin: PinKind }
type Run = Words | Key | Chg
const isKey = (r: Run): r is Key => 'sw' in r || 'pin' in r
/** A pin in the key: 8 × 7, tip down (the prototype's key glyph). */
const KEY_PIN = { w: 8, h: 7 }
/** The pins' classes (the stroke widths are the scene's: an outline or chevron pin's is twice its `ow`). */
const PIN_CLS: Readonly<Record<PinKind, string>> = { on: 'kx-pin', off: 'kx-pin kx-pin-off', unk: 'kx-pin kx-pin-unk', nx: 'kx-pin kx-nx' }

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

/** A words run's padding inside its chip: the badge's, the `conv` chip's, or none. */
const chipPad = (r: Words): number => (r.badge ? UB_PAD : r.box ? CV_PAD : 0)
/** Whether a line carries an outlined chip (the `conv` chip or the badge). */
const chipped = (l: readonly Run[]): boolean => l.some((r) => ('chg' in r && r.box) || ('text' in r && (r.box === true || r.badge === true)))

function runW(r: Run, measure: MeasureFn): number {
  if ('sw' in r) return SW_W
  if ('pin' in r) return KEY_PIN.w
  if ('chg' in r) return measure(r.chg.before, BAND_PX, 600) + 2 * wordSpace(measure, BAND_PX) + ARW_W + measure(r.chg.after, BAND_PX, 600) + (r.box ? 2 * CV_PAD : 0)
  return measure(r.text, BAND_PX, r.weight) + 2 * chipPad(r)
}

/** A line's width: its runs a word space apart (a swatch SW_GAP before its words). */
function lineW(runs: readonly Run[], measure: MeasureFn): number {
  const sp = wordSpace(measure, BAND_PX)
  let w = 0
  runs.forEach((r, i) => {
    if (i > 0) w += isKey(runs[i - 1]!) ? SW_GAP : sp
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
 * loupe's magnification `loupe × M` while the fan is drawn (M null: no fan); last, after ekādhipatya where no trace names
 * the pairs the nodes change and the setting counts them, `nodes` (the compact form of the hub's `nodes count`) and the
 * shared Unverified Badge (W6; SCOPE C102: beside words of its own; IN-kakshya §15), since the card cannot tell which
 * drawn numerals rest on the choice. The compact form leaves the field where it stands (§6).
 */
function tlRows(inp: KxInput, f: CircleFrame, field: boolean, focus: SevenPlanetId, M: number | null, step: ShodStep): Run[][] {
  const rows: Run[][] = [frameRow(inp, f)]
  if (field) rows.push([cap('outer to inner:'), ...RINGS.map((g) => cap(inp.labels.lord(g), g === focus ? 600 : 400))])
  else rows.push([cap('BAV of'), cap(inp.labels.lord(focus), 600), cap(`· ${inp.n(String(inp.data.bavTotal[focus]))} points`)])
  if (M !== null) rows.push([cap('loupe ×'), { ...cap(inp.n(String(M)), 600), title: inp.n(`The loupe at the centre: the sign magnified ${M} times`) }])
  if (step === 'ekadhipatya' && inp.nodesCount && !traceSummary(inp.av, step, focus)) {
    const title = nodesUntracedTitle(inp.timeKnown)
    rows.push([{ ...cap('nodes'), title }, { ...cap(BADGE_WORD, 600), cls: 'kx-cap kx-ub-t', badge: true, title }])
  }
  return rows
}

/** A caption row's line centre, CHIP_DROP lower where it carries a chip. */
const capY = (row: readonly Run[], line: number): number => CAP_Y0 + CAP_DY * line + (chipped(row) ? CHIP_DROP : 0)

/** Whether some slot is open: some contributor moves (its key is the union of its cells, IN-kakshya §9). */
const someOpen = (inp: KxInput): boolean => KAKSHYA_ORDER.some((c) => inp.moves(c))

/** Whether some sign-band numeral of a step is undetermined (the engine's keys). */
const someVaries = (inp: KxInput, step: ShodStep, focus: SevenPlanetId): boolean => Array.from({ length: 12 }, (_, s) => numeralAt(inp.av, inp, step, focus, s).v === null).some(Boolean)

/**
 * The top-right rows: the mark key, what the numerals and bars are, the mean and the lane, the bands, the open slots,
 * and, where some numeral is undetermined, the word `undetermined` in the shared Varies mark (the word over its dotted
 * rule, W16), as the readout writes it: the key is the mark itself, not a swatch beside a plain word.
 */
function trRows(inp: KxInput, step: ShodStep, focus: SevenPlanetId): Run[][] {
  const rows: Run[][] = [caps(inp.glyph === 'rekha-bindu' ? 'stroke = a point from the kakṣyā’s lord, dot = none' : 'stroke = a point from the kakṣyā’s lord')]
  if (step !== 'rest') rows.push([cap('numeral, bar ='), cap(inp.labels.lord(focus), 600), ...caps(`· ${SHOD_NAME[step]}`)])
  else rows.push([cap('numeral, bar = SAV')])
  if (step !== 'rest') rows.push([{ sw: 'lane' }, cap('lane ='), cap(inp.n(String(R0.bavMax)), 600)])
  else rows.push([{ sw: 'mean' }, cap('mean'), cap(inp.n(inp.data.mean), 600), cap('·'), { sw: 'lane' }, cap('lane ='), cap(inp.n(String(R0.savMax)), 600)])
  if (inp.savBands && step === 'rest') rows.push([{ sw: 'band' }, cap(inp.n('SAV 25 and 31'))])
  if (someOpen(inp)) rows.push([{ sw: 'open' }, cap('may hold a point')])
  if (someVaries(inp, step, focus)) rows.push([{ ...cap('undetermined'), vy: true, title: inp.undeterminedTitle }])
  return rows
}

// -- the bottom rows (IN-kakshya §14): the pins' key and the drawn graha's transit (BL), its next point (BR). Each stack's
// rows are listed top to bottom and stand on the body's foot, the last the lowest.

/**
 * The pins' key, its items ` · ` apart as the top-right key's (IN-kakshya §14): a solid pin a point, a closed outline
 * none, the open --caution chevron `may hold a point` (some slot open), the dashed next point.
 */
function keyRow(open: boolean, next: boolean): Run[] {
  const items: Run[][] = [
    [{ pin: 'on' }, cap('point')],
    [{ pin: 'off' }, cap('no point')],
  ]
  if (open) items.push([{ pin: 'unk' }, cap(pointCap(null))])
  if (next) items.push([{ pin: 'nx' }, cap('next point')])
  return items.flatMap((it, i) => (i ? [cap('·'), ...it] : it))
}

/** A pin's point in the caption's words (`point`, `no point`, `may hold a point`). */
const pointCap = (point: 0 | 1 | null): string => (point === null ? 'may hold a point' : point ? 'point' : 'no point')

/** The drawn graha's transit: `Su in Ar · kakṣyā of Ju · point` (the labels in the label script). */
function transitRow(inp: KxInput, g: string, sign: string, lord: string, point: string): Run[] {
  return [cap(g, 600), cap('in'), cap(sign), cap('·'), ...caps('kakṣyā of'), cap(lord), cap('·'), cap(point, 600)]
}

/** The bottom-left rows: the transit of the graha the readout names, over the key (or the pending or failed words). */
function blRows(inp: KxInput, st: KxState): Run[][] {
  const sky = st.sky
  if (!sky || st.stamp) return []
  const key = keyRow(someOpen(inp), inp.timeKnown && st.p < 0.5)
  if (sky.status !== 'done') return [caps(sky.status === 'pending' ? 'transits: computing' : 'transits: could not be computed'), key]
  const g = st.p >= 0.5 ? (st.ring ?? st.focus) : st.focus
  const pin = sky.pins[g]
  if (!pin) return [key]
  return [transitRow(inp, inp.labels.lord(g), inp.labels.sign[pin.sign] ?? '', inp.labels.lord(pin.lord), pointCap(pin.point)), key]
}

/** The words of a next point entered from the slot's later end (AV1's `motion`, the side entered from: never the vakra state, IR-AV §2.2). */
const BACK_WORDS = 'from its end'
const BACK_TITLE = 'Entered from the slot’s later end: its longitude was falling there. This is the side it entered from, not whether the graha is retrograde.'

/**
 * The slot the next point enters, the kakṣyā named before its sign so the verb's object is the slot, never the sign
 * (`enters the kakṣyā of Ju in Sg`; IN-kakshya §14), and the side it is entered from.
 */
function entryRow(again: boolean, lord: string, sign: string, back: boolean): Run[] {
  return [cap(again ? 're-enters' : 'enters'), ...caps('the kakṣyā of'), cap(lord), cap('in'), cap(sign), ...(back ? [cap('·'), { ...cap(BACK_WORDS), title: BACK_TITLE }] : [])]
}

/** The bottom-right rows: the focus graha's next point (AV1): its date and countdown over the slot it enters. */
function brRows(inp: KxInput, st: KxState): Run[][] {
  const sky = st.sky
  if (!sky || st.stamp) return []
  const nx = sky.next
  const who = cap(inp.labels.lord(st.focus), 600)
  if (nx.kind === 'unknown') return [caps('next point: needs the birth time')]
  if (nx.kind === 'pending') return [[who, ...caps('next point: computing')]]
  if (nx.kind === 'failed') return [[who, ...caps('next point: could not be computed')]]
  if (nx.kind === 'none') return [[who, ...caps('next point: none before')], [cap(nx.end, 600), ...caps('(the ephemeris’s end)')]]
  return [
    [who, cap('next point'), cap(nx.date, 600), cap('·'), { ...cap(nx.countdown), title: nx.exact }],
    entryRow(nx.same, inp.labels.lord(nx.lord), inp.labels.sign[nx.sign] ?? '', nx.back),
  ]
}

/** The widest of a set of labels (the run a row reserves for it). */
function widest(xs: readonly string[], measure: MeasureFn, weight: 400 | 600 = 400): string {
  return xs.reduce((a, x) => (measure(x, BAND_PX, weight) > measure(a, BAND_PX, weight) ? x : a), xs[0] ?? '')
}

/**
 * Every row in its widest state (any focus, mode, step, M, transit and next point), so the field never moves with the
 * state. Top rows by line from the top; bottom rows by line from the foot. `tlChip`: the top-left lines some state
 * draws with a chip (CHIP_DROP lower, its outline 1 px past the em box).
 */
function widestRows(inp: KxInput, f: CircleFrame, measure: MeasureFn): { tl: number[]; tr: number[]; bl: number[]; br: number[]; tlChip: boolean[] } {
  const tl: number[] = []
  const tr: number[] = []
  const bl: number[] = []
  const br: number[] = []
  const tlChip: boolean[] = []
  const put = (a: number[], rows: Run[][]): void => rows.forEach((r, i) => (a[i] = Math.max(a[i] ?? 0, lineW(r, measure))))
  const foot = (a: number[], rows: Run[][]): void => put(a, [...rows].reverse())
  for (const g of RINGS) {
    for (const field of [false, true])
      for (const M of [LOUPE_M_MAX, null])
        for (const st of SHOD_STEPS) {
          const rows = tlRows(inp, f, field, g, M, st)
          put(tl, rows)
          rows.forEach((r, i) => (tlChip[i] = tlChip[i] === true || chipped(r)))
        }
    for (const st of SHOD_STEPS) put(tr, trRows(inp, st, g))
  }
  const lords = RINGS.map((g) => inp.labels.lord(g))
  const lord = widest(lords, measure, 600)
  const anyLord = widest(KAKSHYA_ORDER.map((c) => inp.labels.lord(c)), measure)
  const sign = widest(inp.labels.sign, measure)
  const key = keyRow(someOpen(inp), inp.timeKnown)
  foot(bl, [transitRow(inp, lord, sign, anyLord, widest(([0, 1, null] as const).map(pointCap), measure, 600)), key])
  foot(bl, [caps('transits: could not be computed'), key])
  const date = widest(inp.dateSamples, measure, 600)
  const who = cap(lord, 600)
  // under an unknown birth time the next point has one state (AV1 is never asked; time-known is the chart's), so the
  // stack reserves that row alone (§14)
  const brStates: Run[][][] = inp.timeKnown
    ? [
        [[who, ...caps('next point: could not be computed')]],
        [[who, ...caps('next point: none before')], [cap(date, 600), ...caps('(the ephemeris’s end)')]],
        [
          [who, cap('next point'), cap(date, 600), cap('·'), cap(inp.n('in 00000 d'))],
          entryRow(true, anyLord, sign, true),
        ],
      ]
    : [[caps('next point: needs the birth time')]]
  for (const rows of brStates) foot(br, rows)
  return { tl, tr, bl, br, tlChip }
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
function readoutLines(inp: KxInput, measure: MeasureFn, n: 2 | 4): (readonly [number, number, number, boolean?])[] {
  const sp = wordSpace(measure, RO_PX)
  const out: (readonly [number, number, number, boolean?])[] = []
  const line = (w: number, y: number, rule = false): void => void out.push([w, y, RO_PX, rule])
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
        line(measure(UNDETERMINED, RO_PX, 400), y3[1]!, true)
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
 * every caption row's box and the body's top edge by CAP_CLEAR; the drawing then stands as high as they allow (CAP_HUG
 * from the rim where the body has room), its slack below. The top edge counts as a row: in the opened card the rows
 * stand beside the field, and without it the rim touched the title row (IN-kakshya §6).
 */
export function kxGeom(inp: KxInput, W: number, H: number, measure: MeasureFn): KxGeom {
  const f0 = skyFrame(inp, 0, 0)
  const abbr = Array.from({ length: 12 }, (_, s) => measure(inp.labels.sign[s] ?? '', BAND_PX, lagnaSign(inp, s) ? 600 : 500))
  const lift = Array.from({ length: 12 }, (_, s) => (inp.varySign === s ? LGV_LIFT : 0))
  const nums = Array.from({ length: 12 }, (_, s) => numW(inp, s, measure))
  const rows = widestRows(inp, f0, measure)
  const avail = W
  let offR = 0
  while (offR < 6 && rows.tr.some((w, i) => (rows.tl[i + offR] ?? 0) > 0 && rows.tl[i + offR]! + CAP_PAIR + w > avail)) offR++
  const hb = (EM * BAND_PX) / 2 + 0.5
  const boxes: Box[] = []
  // a chipped row's box reaches to its outline's foot: CHIP_DROP lower, the outline 1 px past the em box (hb's 0.5 and 0.5)
  rows.tl.forEach((w, i) => boxes.push({ x0: 0, x1: w, y0: CAP_Y0 + CAP_DY * i - hb, y1: CAP_Y0 + CAP_DY * i + hb + (rows.tlChip[i] ? CHIP_DROP + 0.5 : 0) }))
  rows.tr.forEach((w, i) => boxes.push({ x0: W - w, x1: W, y0: CAP_Y0 + CAP_DY * (i + offR) - hb, y1: CAP_Y0 + CAP_DY * (i + offR) + hb }))
  const cx = W / 2
  // the nearest of the rows and the body's top edge (y = 0, the whole width: cy from the centre)
  const near = (cy: number): number => Math.min(cy, ...boxes.map((b) => Math.hypot(Math.max(b.x0 - cx, 0, cx - b.x1), Math.max(b.y0 - cy, 0, cy - b.y1))))
  // the largest F (whole px below the box's own) whose rim clears the rows and the top with the field at its lowest
  let F = Math.min(600, W, H)
  while (F > 0 && near(H - F / 2) < F / 2 + CAP_CLEAR) F = Math.ceil(F) - 1
  // then the highest centre at which every row keeps CAP_HUG (or what the lowest leaves) from the rim
  const lowest = H - F / 2
  const want = F / 2 + Math.min(CAP_HUG, near(lowest) - F / 2)
  let a = F / 2
  let b = lowest
  for (let i = 0; i < 40; i++) [a, b] = near((a + b) / 2) >= want ? [a, (a + b) / 2] : [(a + b) / 2, b]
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
  // the bottom rows (§14): the right stack moves up a line while it would meet the left; the body's foot is the lowest
  // at which every row keeps CAP_HUG from the rim, never above the rim's own foot
  let offB = 0
  while (offB < 6 && rows.br.some((w, j) => (rows.bl[j + offB] ?? 0) > 0 && rows.bl[j + offB]! + CAP_PAIR + w > avail)) offB++
  const reach = F / 2 + CAP_HUG
  let foot = cy + F / 2
  const below = (x0: number, x1: number, j: number): void => {
    const dx = Math.max(x0 - cx, 0, cx - x1)
    foot = Math.max(foot, cy + Math.sqrt(Math.max(0, reach * reach - dx * dx)) + hb + CAP_Y0 + CAP_DY * j)
  }
  rows.bl.forEach((w, j) => below(0, w, j))
  rows.br.forEach((w, j) => below(W - w, W, j + offB))
  return { W, H, F, k, cx, cy, R, f: skyFrame(inp, cx, cy), shift, LR, holds, shod: F >= HUB_F, offR, offB, foot: Math.ceil(foot), ro }
}

/** A body this tall leaves the field its whole width: the geometry in it is the one the field needs (`fitHeight`). */
export const FIT_PROBE_H = 4096

/**
 * The body height the field needs (IN-kakshya §1, §14): to the rim's foot (cy + F/2), or lower where the bottom rows need
 * it, whole px. The card is that body and its chrome, so it ends under the field and its rows with no empty band;
 * `kxGeom` at (W, fitHeight) draws the same field.
 */
export const fitHeight = (g: Pick<KxGeom, 'foot'>): number => g.foot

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

/**
 * A pin's path pieces, its tip first (T-ANG reads it): the triangle, closed; for an open slot (`unk`) its two sides from
 * the tip, its base left out (IN-kakshya §14: the open chevron, its cue other than colour).
 */
const pinPieces = (P: readonly Pt[], kind: PinKind): Pt[][] =>
  kind === 'unk'
    ? [
        [P[0]!, P[1]!],
        [P[0]!, P[2]!],
      ]
    : [[...P]]

/**
 * An outlined chip from x0 to x1 about a line's em box (the `conv` chip, the badge): its 1 px outline just outside the
 * em box (a stroke inside a text's box reads as a crossing), so it reaches 1 px past the line (`hubYs`).
 */
function chipRect(sb: SceneBuilder, x0: number, x1: number, b: Box, cls: string): void {
  sb.rect('dynamic', x0 + 0.5, b.y0 - 0.5, x1 - x0 - 1, b.y1 - b.y0 + 1, cls, { stroked: true })
}

/** The draws of one caption line from (x, baseline y), left to right; swatches as marks, words as texts. */
function drawLine(sb: SceneBuilder, runs: readonly Run[], x: number, y: number, id: string, measure: MeasureFn, lang?: string, data?: Data): void {
  const sp = wordSpace(measure, BAND_PX)
  const mid = y - vc(BAND_PX)
  let cx = x
  runs.forEach((r, i) => {
    if (i > 0) cx += isKey(runs[i - 1]!) ? SW_GAP : sp
    if ('pin' in r) {
      const { w, h } = KEY_PIN
      const P: Pt[] = [
        [cx + w / 2, mid + h / 2],
        [cx, mid - h / 2],
        [cx + w, mid - h / 2],
      ]
      sb.path('dynamic', pinPieces(P, r.pin), PIN_CLS[r.pin], { closed: r.pin !== 'unk', stroked: r.pin !== 'on', data: { key: r.pin } })
      cx += w
      return
    }
    if ('chg' in r) {
      // the two figures 600, the shared arrow a word space from each (W3), the chip around all three where it is the convention's
      const pad = r.box ? CV_PAD : 0
      const t0 = sb.text({ id: `${id}-${i}`, x: cx + pad, y, text: r.chg.before, size: BAND_PX, weight: 600, cls: 'kx-cap kx-cap-k', title: r.title, ...(data ? { data } : {}) })
      const ax = t0.box.x1 + sp
      sb.path('dynamic', arrowPieces(ax, mid), 'kx-arw', { title: r.title, data: { ...data, arw: 1 } })
      const t1 = sb.text({ id: `${id}-${i}b`, x: ax + ARW_W + sp, y, text: r.chg.after, size: BAND_PX, weight: 600, cls: 'kx-cap kx-cap-k', title: r.title, ...(data ? { data } : {}) })
      if (r.box) chipRect(sb, t0.box.x0 - CV_PAD, t1.box.x1 + CV_PAD, t0.box, 'kx-cv')
      cx = t1.box.x1 + pad
      return
    }
    if ('sw' in r) {
      if (r.sw === 'lane') sb.rect('dynamic', cx + 0.5, mid - 3, SW_W - 1, 6, 'kx-lane', { stroked: true })
      else sb.line('dynamic', [cx, mid], [cx + SW_W, mid], r.sw === 'mean' ? 'kx-mean' : r.sw === 'band' ? 'kx-band' : 'kx-rk-o kx-sw')
      cx += SW_W
      return
    }
    const tag = r.lang ?? (lang && /[ऀ-ॿ]/.test(r.text) ? lang : undefined)
    const pad = chipPad(r)
    const t = sb.text({ id: `${id}-${i}`, x: cx + pad, y, text: r.text, size: BAND_PX, weight: r.weight, cls: r.cls, ...(tag ? { lang: tag } : {}), ...(r.title ? { title: r.title } : {}), ...(data ? { data } : {}) })
    if (r.vy) sb.line('dynamic', [t.box.x0, y + VY_DROP], [t.box.x1, y + VY_DROP], 'kx-vy')
    if (pad) chipRect(sb, t.box.x0 - pad, t.box.x1 + pad, t.box, r.badge ? 'kx-ub' : 'kx-cv')
    cx += t.w + 2 * pad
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

/** A pin as drawn: its band, polygon (the tip first, T-ANG), box, kind, outline, slot, and the marks it stands for. */
interface Pin {
  g: SevenPlanetId
  b: Band
  P: Pt[]
  box: Box
  kind: PinKind
  ow: number
  /** Its slot (8s + k), or −1 for the next point's dashed pin. */
  slot: number
  pin: KxPin | null
  /** The slots this pin stands for as their mark (`g|c|s|p` a point, `…|o` open): `data-cover`, T-COUNT and T-EQ. */
  covers: string[]
}

/** A pin's triangle: z.w wide and z.h deep, its base on radius rb, its tip toward the centre at λ (the first point). */
function tri(g: KxGeom, lon: number, rb: number, z: Pick<PinSize, 'w' | 'h'>): Pt[] {
  const t = (circleTheta(g.f, lon) * Math.PI) / 180
  const ux = Math.cos(t)
  const uy = Math.sin(t)
  const w2 = z.w / 2
  return [
    [g.cx + (rb - z.h) * ux, g.cy + (rb - z.h) * uy],
    [g.cx + rb * ux - w2 * uy, g.cy + rb * uy + w2 * ux],
    [g.cx + rb * ux + w2 * uy, g.cy + rb * uy - w2 * ux],
  ]
}

const boxOf = (P: readonly Pt[]): Box => ({ x0: Math.min(...P.map((p) => p[0])), y0: Math.min(...P.map((p) => p[1])), x1: Math.max(...P.map((p) => p[0])), y1: Math.max(...P.map((p) => p[1])) })

/**
 * The pins at a state (IN-kakshya §14): each drawn ring's own graha at the view instant (Graha: the focus ring alone), on
 * the band's outer edge at its size for the band (`pinGeom`); then, in Graha, the focus graha's next point as a dashed
 * pin at that slot's middle, unless it is the slot the graha stands in now (it re-enters) or it would come within
 * R0.pinClear of the graha's own pin. None while the Stamp runs or before both requests have landed (R-R).
 */
function pinsOf(g: KxGeom, st: KxState, bds: readonly Band[]): Pin[] {
  const sky = st.sky
  if (!sky || sky.status !== 'done' || st.stamp) return []
  const field = st.p >= 0.5
  const hw = markWidth(st.p) / 2
  const out: Pin[] = []
  for (const b of bds) {
    const pin = sky.pins[b.g]
    if (!pin || (!field && b.g !== st.focus)) continue
    const z = pinGeom(b.rOut - b.rIn, g.k, hw)
    if (z.h < 1) continue
    const P = tri(g, pin.lon, b.rOut - z.inset, z)
    const kind: PinKind = pin.point === null ? 'unk' : pin.point ? 'on' : 'off'
    out.push({ g: b.g, b, P, box: boxOf(P), kind, ow: kind === 'on' ? 0 : z.ow, slot: NS * pin.sign + pin.index, pin, covers: [] })
  }
  const nx = sky.next
  const b = bds.find((x) => x.g === st.focus)
  if (!field && b && nx.kind === 'at' && !nx.same && nx.g === st.focus) {
    const z = pinGeom(b.rOut - b.rIn, g.k, hw)
    const P = tri(g, slotMid(nx.sign, nx.index), b.rOut - z.inset, z)
    const near = out.some((q) => q.b === b && P.some((p, i) => polyDist(p, P[(i + 1) % 3]!, q.P) < R0.pinClear + z.ow + q.ow))
    if (z.h >= 1 && !near) out.push({ g: b.g, b, P, box: boxOf(P), kind: 'nx', ow: z.ow, slot: -1, pin: null, covers: [] })
  }
  return out
}

/**
 * A stroke at λ from r0 to r1 on a band, cleared of the band's pins (R0.pinClear of background, edge to edge, T1-05):
 * its outer end pulled in. Where a pin leaves it under MARK_MIN, or under its own slot's solid or open pin under
 * 6 × its half width, it is left out and recorded on that pin (`data-cover`: the pin is the slot's mark there), and
 * null is returned.
 */
function cleared(g: KxGeom, pins: readonly Pin[], lon: number, r0: number, r1: number, hw: number, slot: number, rec: string): [number, number] | null {
  let end = r1
  for (const pn of pins) {
    const e = clearEnd((r) => at(g, lon, r), r0, end, hw, pn.P, pn.ow)
    const least = pn.slot === slot && (pn.kind === 'on' || pn.kind === 'unk') ? stubMin(hw) : MARK_MIN
    if (e - r0 < least) {
      pn.covers.push(rec)
      return null
    }
    end = e
  }
  return [r0, end]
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
  // the loupe's sign, while the hub is the loupe (not the Stamp's ring, not Śodhana's account)
  const loupeShown = !st.stamp && !traceSummary(av, st.step, st.focus)
  if (loupeShown && st.sign !== null) skySector(sb, g, st.sign * 30, st.sign * 30 + 30, rInner, R.signIn, 'kx-lpw', { loupe: st.sign })
  const hl = st.hl
  if (hl) {
    const band = hl.g === undefined ? null : (bds.find((b) => b.g === hl.g) ?? null)
    if (hl.s !== undefined && hl.k !== undefined && band) skySector(sb, g, slotLon(hl.s, hl.k), slotLon(hl.s, hl.k + 1), band.rIn, band.rOut, 'kx-on')
    else if (hl.s !== undefined && band) skySector(sb, g, hl.s * 30, hl.s * 30 + 30, band.rIn, band.rOut, 'kx-on')
    else if (hl.s !== undefined) skySector(sb, g, hl.s * 30, hl.s * 30 + 30, rInner, R.signOut, 'kx-on')
    else if (band) sb.sector('dynamic', g.cx, g.cy, band.rIn, band.rOut, 0, 360, 'kx-on')
  }

  // -- the mean (SAV only), then the SAV (or Śodhana) bars and numerals: the mean is furniture (--chart-line) and lies
  // under the bars, facts that stay whole (IN-kakshya §2). A value the engine lists as moved by the birth time is
  // undetermined (no AV5): the Varies rule of a two-digit numeral's width in the numeral's place, and no bar
  const row = shodRow(av, st.step, st.focus)
  const max = row ? R0.bavMax : R0.savMax
  if (!row) sb.circle('dynamic', g.cx, g.cy, R.savIn + (R.span * inp.data.savSum) / 12 / R0.savMax, 'kx-mean', { stroked: true, data: { mean: inp.data.mean } })
  const bars: { lon: number; r1: number; P: Pt[] }[] = []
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
      bars.push({ lon, r1: R.savIn + L, P: barQuad(g, lon, R.savIn, L) })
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
      title: inp.n(`${signWords(s)}: ${numeralWords(st.step, st.focus, v, was, shodWhy(av, st.step, st.focus, s))}`),
      data: row ? { s, shod: v, step: st.step } : { s, sav: v },
    }))
  }
  sb.count('savBars', bars.length)

  // -- the ring edges, and the slot ticks at the field's two rims (one path each, every vertex at its boundary λ): an
  // edge broken across an open pin's opening, the ticks around every pin's ink, 1 px of background each (§14)
  const pins = pinsOf(g, st, bds)
  const openInk = pinInks(pins.filter((pn) => pn.kind === 'unk').flatMap((pn) => pinInk(pn.P, pn.kind, pn.ow)))
  const edges: number[] = []
  for (const b of bds) for (const r of [b.rIn, b.rOut]) if (!edges.some((e) => Math.abs(e - r) < 0.01)) edges.push(r)
  for (const r of edges) {
    const broken = edgePieces(g, r, openInk)
    if (broken) sb.path('dynamic', broken, 'inst-fu')
    else sb.circle('dynamic', g.cx, g.cy, r, 'inst-fu', { stroked: true })
  }
  const allInk = pinInks(pins.flatMap((pn) => pinInk(pn.P, pn.kind, pn.ow)))
  for (const [r0, r1, ring] of [
    [rOuter - 4, rOuter, 'out'],
    [rInner, rInner + 4, 'in'],
  ] as const) {
    const pieces: Pt[][] = []
    const vals: FramePoint[][] = []
    for (let s = 0; s < 12; s++)
      for (let j = 1; j < NS; j++) {
        const lon = slotLon(s, j)
        for (const pc of strokeClear(at(g, lon, r0), at(g, lon, r1), allInk, 0.5, STUB_MIN)) {
          pieces.push(pc)
          vals.push([{ v: lon }, { v: lon }])
        }
      }
    sb.path('dynamic', pieces, 'kx-tk', { frame: { name: SKY, path: vals }, data: { ticks: ring } })
  }

  // -- the marks: one path per ring (each vertex its slot's mid λ), the dots and the open strokes likewise; each cleared
  // of its band's pins (§14), a stroke a pin stands for left out and recorded on the pin. While the Stamp runs, the
  // focus ring holds only the contributors already stamped (the one dropping falls from the hub, `stampHub`).
  const wCls = field ? 'kx-rk kx-f' : 'kx-rk kx-g'
  const ink: { lon: number; r0: number; r1: number; hw: number }[] = []
  // the data's ink as polygons (the marks and open strokes with their widths, the dots, the bars, the pins' boxes): the
  // keyboard's ring keeps 1 px of background from it (§8)
  const data: Pt[][] = []
  const hw = markWidth(st.p) / 2
  const stamp = st.stamp ? stampAt(st.stamp.i) : null
  const stamped = (b: Band, kk: number): boolean => !stamp || b.g !== st.focus || kk < stamp.c
  for (const b of bds) {
    const sl = inp.data.slots[b.g]
    const bp = pins.filter((pn) => pn.b === b)
    const marks: Radials = { pieces: [], vals: [] }
    const open: Radials = { pieces: [], vals: [] }
    const dots: Pt[][] = []
    const ins = markInset(k, b.rOut - b.rIn)
    for (let s = 0; s < 12; s++)
      for (let kk = 0; kk < NS; kk++) {
        if (!stamped(b, kk)) continue
        const c = KAKSHYA_ORDER[kk]!
        const lon = slotMid(s, kk)
        const isOpen = inp.open(b.g, c, s)
        if (!isOpen && !sl[NS * s + kk]) {
          const q = at(g, lon, (b.rIn + b.rOut) / 2)
          if (inp.glyph === 'rekha-bindu' && !bp.some((pn) => polyDist(q, q, pn.P) < 1 + pn.ow + R0.pinClear)) {
            dots.push(dot(q, 1))
            data.push(dot(q, 1))
          }
          continue
        }
        let piece = markPiece(g, lon, b)
        if (piece && bp.length) {
          const kept = cleared(g, bp, lon, b.rIn + ins, b.rOut - ins, hw, NS * s + kk, `${b.g}|${c}|${s}|${isOpen ? 'o' : 'p'}`)
          piece = kept ? [at(g, lon, kept[0]), at(g, lon, kept[1])] : null
        }
        if (piece) data.push(strip(piece[0]!, piece[1]!, hw))
        if (isOpen) addRadial(open, piece, lon)
        else {
          addRadial(marks, piece, lon)
          if (piece) ink.push({ lon, r0: b.rIn, r1: b.rOut, hw })
        }
      }
    const slots = slotsText(sl, (c, s) => inp.open(b.g, c, s))
    sb.path('dynamic', marks.pieces, wCls, { frame: { name: SKY, path: marks.vals }, data: { g: b.g, slots: stamp && b.g === st.focus ? slots.replace(/./g, (ch, i: number) => (stamped(b, i % NS) ? ch : '-')) : slots } })
    sb.path('dynamic', open.pieces, `kx-rk-o${field ? ' kx-f' : ' kx-g'}`, { frame: { name: SKY, path: open.vals }, data: { g: b.g, open: open.pieces.length }, title: 'may hold a point' })
    if (dots.length) sb.path('dynamic', dots, 'kx-dot', { closed: true, stroked: false, data: { g: b.g } })
    // a ring at rest is counted (mid-MORPH a ring is opening or closing; the Stamp's ring is not yet whole)
    if ((st.p === 0 || st.p === 1) && !(stamp && b.g === st.focus)) {
      sb.count(`marks:${b.g}`, inp.data.marks[b.g])
      sb.count(`slots:${b.g}`, 12 * NS)
    }
  }
  sb.count('rings', field ? bds.length : 1)

  // -- the sign spokes, from the field's inner rim to the rim, 3 px clear of text and 1 px of background from a pin's ink
  const textClear = [...sgnBoxes, ...nums.map((t) => t.box)].map((b) => grow(b, TEXT_CLEAR))
  for (let s = 0; s < 12; s++)
    for (const [a, z] of strokePieces(at(g, s * 30, rInner), at(g, s * 30, R.signOut), textClear))
      for (const [p0, p1] of strokeClear(a, z, allInk, 0.5, STUB_MIN)) sb.line('dynamic', p0, p1, 'inst-fr', { frame: { name: SKY, v: s * 30 } })

  // -- the Lagna radial (known birth time only): 126·k to the rim, clear of text and of the marks' and bars' ink; its
  // drawn pieces are data ink the keyboard's ring keeps 1 px of background from (§8)
  const lagnaInk: Pt[][] = []
  if (inp.lagna) {
    const lon = inp.lagna.lon
    const cuts: [number, number][] = []
    const near = (l: number, r0: number, r1: number, half: number): void => {
      const d = Math.abs(Math.sin((wrap180(l - lon) * Math.PI) / 180))
      const reach = half + LG_HW + INK_CLEAR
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
      for (const [q0, q1] of strokePieces(at(g, lon, a), at(g, lon, z), textClear))
        for (const [p0, p1] of strokeClear(q0, q1, allInk, LG_HW, LG_MIN)) {
          sb.line('dynamic', p0, p1, 'kx-lg-l', { frame: { name: SKY, v: lon }, data: { lagna: 1 } })
          lagnaInk.push(strip(p0, p1, LG_HW))
        }
    }
    sb.count('lagnaLine')
  }

  // -- the pins (§14): each at its longitude, its tip first (T-ANG reads it), titled in words
  const r3 = (v: number): number => Math.round(v * 1000) / 1000
  for (const pn of pins) {
    const gc = field ? ' kx-f' : ' kx-g'
    if (pn.pin) {
      const p = pn.pin
      sb.path('dynamic', pinPieces(pn.P, pn.kind), PIN_CLS[pn.kind] + gc, {
        closed: pn.kind !== 'unk',
        stroked: pn.kind !== 'on',
        title: pinWords(p),
        data: { tr: p.g, lon: r3(p.lon), sign: p.sign, index: p.index, lord: p.lord, point: p.point === null ? 'o' : p.point, ...(pn.covers.length ? { cover: pn.covers.join(' ') } : {}) },
      })
      sb.count('pins')
      if (pn.covers.length) sb.count(`covered:${pn.g}`, pn.covers.length)
    } else if (st.sky?.next.kind === 'at') {
      const nx = st.sky.next
      sb.path('dynamic', [pn.P], PIN_CLS.nx + gc, { closed: true, title: `Next point: ${nx.date}, ${signWords(nx.sign)}, in ${theWords(nx.lord)}’s slot`, data: { next: nx.g, sign: nx.sign, index: nx.index, lord: nx.lord, lon: r3(slotMid(nx.sign, nx.index)) } })
    }
  }

  // -- the hub: the Stamp's offset ring while it runs, Śodhana's account while a reduction is shown, else the loupe
  const trace = stamp ? null : traceSummary(av, st.step, st.focus)
  let fan = false
  if (st.stamp) stampHub(sb, inp, g, st, st.stamp, measure)
  else if (trace) shodHub(sb, inp, g, st, trace, measure)
  else fan = loupe(sb, inp, g, st, measure)

  // -- captions: the left rows from the body's left edge, the right rows to its right edge, so their text stands on the
  // card's rail with the title and the rule line (§6; the drawing does not clip)
  const tl = tlRows(inp, g.f, field, st.focus, fan ? g.LR.M : null, st.step)
  const tr = trRows(inp, st.step, st.focus)
  tl.forEach((r, i) => drawLine(sb, r, 0, capY(r, i) + vc(BAND_PX), `cap-tl${i}`, measure, inp.labels.lang))
  tr.forEach((r, i) => drawLine(sb, r, g.W - lineW(r, measure), capY(r, i + g.offR) + vc(BAND_PX), `cap-tr${i}`, measure, inp.labels.lang))
  // the bottom stacks stand on the body's foot, line j from the bottom (§14)
  const footY = (j: number): number => g.H - CAP_Y0 - CAP_DY * j + vc(BAND_PX)
  const bl = blRows(inp, st)
  const br = brRows(inp, st)
  // a row that waits on a request carries its name (`data-pending`), so the cold view switch times its landing (§14, R-R)
  const footData = (foot: 'bl' | 'br', line: number, pending: string | null): Data => (pending !== null && line === 0 ? { foot, line, pending } : { foot, line })
  const pendBl = st.sky?.status === 'pending' ? 'transits' : null
  const pendBr = st.sky?.next.kind === 'pending' ? 'next point' : null
  bl.forEach((r, i) => drawLine(sb, r, 0, footY(bl.length - 1 - i), `cap-bl${i}`, measure, inp.labels.lang, footData('bl', i, pendBl)))
  br.forEach((r, i) => drawLine(sb, r, g.W - lineW(r, measure), footY(br.length - 1 - i + g.offB), `cap-br${i}`, measure, inp.labels.lang, footData('br', i, pendBr)))

  // -- the cells' hit targets (Graha: the ring's twelve; Field: 7 × 12): each its sector's oriented box (`cell`, the
  // target), its focus ring the sector's own outline (`cellRing`); named raw while the band shows a reduced row (§5).
  // The kit's grid (§8): a row per ring (its graha), outer to inner, each row's cells in sign order (the order → walks)
  const reduced = st.step === 'trikona' || st.step === 'ekadhipatya'
  const near = st.kbd ? [...data, ...bars.map((x) => x.P), ...lagnaInk, ...pins.flatMap((pn) => pinInk(pn.P, pn.kind, pn.ow))] : []
  for (const b of field ? bds : bds.filter((x) => x.g === st.focus)) {
    if (b.rOut - b.rIn < 1) continue
    const pin = pins.find((pn) => pn.b === b && pn.pin)?.pin ?? null
    for (let s = 0; s < 12; s++)
      sb.hitOutlined(`${b.g}:${s}`, sectorBox(g, s * 30, s * 30 + 30, b.rIn, b.rOut), cellRing(g, s, b, st.kbd === `${b.g}:${s}` ? near : []), `${cellName(av, b.g, s, inp.open, inp.cellVaries('bav', b.g, s), reduced)}${pin?.sign === s ? `; ${pinWords(pin, false)}` : ''}${b.g === st.selected ? CELL_SELECTED : ''}`, {
        g: b.g,
        s,
        cell: cellBox(g, s, b),
      }, b.g)
  }
  return sb.build()
}

/** The keyboard ring's half width (its 2 px stroke, `.inst-hit-ring`). */
const RING_HW = 1
/** The ring's centreline keeps this much from the data's ink: its half width and 1 px of background (§8). */
const RING_CLEAR = RING_HW + INK_CLEAR
/**
 * A piece of a broken keyboard ring shorter than this is not drawn: twice the ring's 2 px stroke, so a piece left between
 * two near breaks (beside a pin) never stands as a speck of accent (§8; green-up review 2 found one under 1.5 px).
 */
const RING_MIN = 4
/** The keyboard ring's polyline step where it is broken (px). */
const RING_STEP = 0.5
/** The target box's inset from its sector's arcs and spokes (`cellBox`). */
const BOX_INSET = 1.5

/** A straight stroke from a to b, hw either side, butt ends, as its ink's polygon. */
function strip(a: Pt, b: Pt, hw: number): Pt[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const nx = (-(b[1] - a[1]) / L) * hw
  const ny = ((b[0] - a[0]) / L) * hw
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ]
}

/**
 * A pin's ink as polygons (IN-kakshya §8, §14), what the keyboard's ring keeps 1 px of background from: the solid pin its
 * triangle; an outline pin (no point, the next point) its triangle grown by the outline's half width ow with mitred
 * corners, as `stroke-linejoin: miter` paints it (every pin's corners are wider than the 29° under which the default
 * miter limit of 4 would bevel them); the open chevron its two sides, each a strip ow either side, its tip mitred and
 * its two free ends round (a 32-gon about each, outside the round cap by under 0.005·ow), and its missing base, a
 * strip ow either side of the segment between its ends, so the ring does not run across the opening as the base the
 * open pin leaves out (wave-3 review 1). The base's butt ends lie inside the round ends, so it moves no end of a break.
 */
export function pinInk(P: readonly Pt[], kind: PinKind, ow: number): Pt[][] {
  if (kind === 'on' || ow === 0) return [[...P]]
  const tri = mitred(P, ow)
  if (kind !== 'unk') return [tri]
  const [tip, a, b] = [P[0]!, P[1]!, P[2]!]
  const side = (q: Pt): Pt[] => {
    const L = Math.hypot(q[0] - tip[0], q[1] - tip[1])
    const [nx, ny] = [(-(q[1] - tip[1]) / L) * ow, ((q[0] - tip[0]) / L) * ow]
    return [
      [tip[0] + nx, tip[1] + ny],
      [q[0] + nx, q[1] + ny],
      [q[0] - nx, q[1] - ny],
      [tip[0] - nx, tip[1] - ny],
    ]
  }
  const end = (q: Pt): Pt[] => Array.from({ length: 32 }, (_, i) => [q[0] + (ow / Math.cos(Math.PI / 32)) * Math.cos((i * Math.PI) / 16), q[1] + (ow / Math.cos(Math.PI / 32)) * Math.sin((i * Math.PI) / 16)] as Pt)
  // a side's outer corner at the tip: ow from the tip, square to the side, away from the other side
  const outer = (q: Pt, other: Pt): Pt => {
    const L = Math.hypot(q[0] - tip[0], q[1] - tip[1])
    const n: Pt = [(-(q[1] - tip[1]) / L) * ow, ((q[0] - tip[0]) / L) * ow]
    const away = n[0] * (other[0] - tip[0]) + n[1] * (other[1] - tip[1]) > 0 ? -1 : 1
    return [tip[0] + away * n[0], tip[1] + away * n[1]]
  }
  // the mitre at the tip: the tip, a side's outer corner, the grown triangle's tip (its first vertex), the other's corner
  return [side(a), side(b), end(a), end(b), [tip, outer(a, b), tri[0]!, outer(b, a)], strip(a, b, ow)]
}

/** A piece of a spoke, a slot tick or the Lagna radial shorter than this is not drawn: a speck, not a line (`strokePieces`'). */
const STUB_MIN = 1.5

/** A pin's ink polygon (`pinInk`) and its box. */
interface PinInk {
  P: readonly Pt[]
  box: Box
}
const pinInks = (ink: readonly (readonly Pt[])[]): PinInk[] => ink.map((P) => ({ P, box: boxOf(P) }))
/** Whether a step p → q keeps `reach` from every ink polygon given. */
const keepsClear =
  (ink: readonly PinInk[], reach: number) =>
  (p: Pt, q: Pt): boolean =>
    ink.every((x) => !segMeetsBox(p, q, grow(x.box, reach)) || polyDist(p, q, x.P) >= reach)

/**
 * A ring edge at radius r (IN-kakshya §2, §14): null, the whole circle, unless an open pin's ink (`pinInk`, its missing
 * base included) comes within the edge's 0.5 px half width and 1 px of background of it; then the circle's pieces that
 * keep that much from it, so 1 px of background stands beyond the chevron's ends and across its opening (wave-3 review 2:
 * the whole edge drew the base the open pin leaves out, its ink 0.2 px from the base's in Field at F = 477).
 */
function edgePieces(g: KxGeom, r: number, ink: readonly PinInk[]): Pt[][] | null {
  const reach = 0.5 + INK_CLEAR
  const c: Pt = [g.cx, g.cy]
  const near = ink.filter((x) => polyDist(c, c, x.P) - reach < r && Math.max(...x.P.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1]))) + reach > r)
  return near.length ? clearRuns(arcPoints(g.cx, g.cy, r, 0, 360), true, keepsClear(near, reach)) : null
}

/**
 * A straight stroke from a to z of half width hw (a slot tick, a spoke, the Lagna radial; IN-kakshya §2, §14): its pieces
 * that keep 1 px of background from every pin's ink (`pinInk`: the outline's mitred corners and the open chevron's
 * missing base included), each at least `min` long. Wave-3 review 2: in Graha a slot tick at the rim ran into the pin,
 * across the open chevron's opening and into the no-point pin's hollow, and a spoke broken around the pin's box stood
 * 0.35 px from an outline's mitred tip.
 */
function strokeClear(a: Pt, z: Pt, ink: readonly PinInk[], hw: number, min: number): [Pt, Pt][] {
  const reach = hw + INK_CLEAR
  const near = ink.filter((x) => segMeetsBox(a, z, grow(x.box, reach)) && polyDist(a, z, x.P) < reach)
  const along = (): Pt[] => {
    const n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / RING_STEP)
    return Array.from({ length: n + 1 }, (_, i): Pt => [a[0] + ((z[0] - a[0]) * i) / n, a[1] + ((z[1] - a[1]) * i) / n])
  }
  const runs = (near.length ? clearRuns(along(), false, keepsClear(near, reach)) : null) ?? [[a, z]]
  return runs.map((pc): [Pt, Pt] => [pc[0]!, pc[pc.length - 1]!]).filter((pc) => pieceLen(pc) >= min)
}

/** A convex polygon grown by d with mitred corners: each edge moved out by d, each vertex where its two moved edges meet. */
function mitred(P: readonly Pt[], d: number): Pt[] {
  const n = P.length
  const area = P.reduce((a, p, i) => a + p[0] * P[(i + 1) % n]![1] - P[(i + 1) % n]![0] * p[1], 0)
  const sg = area > 0 ? 1 : -1
  const normal = (p: Pt, q: Pt): Pt => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1])
    return [(sg * (q[1] - p[1])) / L, (-sg * (q[0] - p[0])) / L]
  }
  return P.map((v, i) => {
    const u = normal(P[(i + n - 1) % n]!, v)
    const w = normal(v, P[(i + 1) % n]!)
    const k = d / (1 + u[0] * w[0] + u[1] * w[1])
    return [v[0] + (u[0] + w[0]) * k, v[1] + (u[1] + w[1]) * k] as Pt
  })
}

/**
 * A cell's keyboard ring radii and SVG angles (IN-kakshya §8): its arcs on the band's edges, each moved out from the band
 * by what keeps RING_CLEAR from the marks' outer corners where the band's mark inset leaves less; its sides on the sign's
 * spokes. A mark is a strip up to markWidth(0) wide with butt ends, so its corners stand √(e² + hw²) − e past the end e of
 * its centreline, and a broken ring's chords (RING_STEP at most) come nearer the centre than the arc by their sagitta:
 * the close-out wave found the arcs moved by RING_CLEAR − inset alone, the corners 0.003 px inside RING_CLEAR, and the
 * keyboard's ring cut at every mark's outer end at 1280.
 */
function ringFrame(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>): { r0: number; r1: number; a0: number; a1: number } {
  const ins = markInset(g.k, b.rOut - b.rIn)
  const e = b.rOut - ins
  const corner = Math.hypot(e, markWidth(0) / 2) - e
  const sagitta = b.rOut - Math.sqrt(b.rOut * b.rOut - (RING_STEP * RING_STEP) / 4)
  const out = Math.max(0, RING_CLEAR + corner + sagitta - ins)
  const [a0, a1] = skyArc(g, s * 30, s * 30 + 30)
  return { r0: Math.max(0, b.rIn - out), r1: b.rOut + out, a0, a1 }
}

/** A cell's keyboard ring as a closed polyline (outer arc, spoke, inner arc, spoke), its points at most RING_STEP apart. */
export function ringLoop(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>): Pt[] {
  const { r0, r1, a0, a1 } = ringFrame(g, s, b)
  const steps = (len: number): number => Math.max(1, Math.ceil(len / RING_STEP))
  const arc = (r: number, from: number, to: number): Pt[] => {
    const n = steps((Math.abs(to - from) * Math.PI * r) / 180)
    return Array.from({ length: n + 1 }, (_, i) => polar(g.cx, g.cy, r, from + ((to - from) * i) / n) as Pt)
  }
  const spoke = (a: number, from: number, to: number): Pt[] => {
    const n = steps(Math.abs(to - from))
    return Array.from({ length: n + 1 }, (_, i) => polar(g.cx, g.cy, from + ((to - from) * i) / n, a) as Pt)
  }
  return [...arc(r1, a0, a1), ...spoke(a1, r1, r0).slice(1), ...arc(r0, a1, a0).slice(1), ...spoke(a0, r0, r1).slice(1)]
}

/**
 * The pieces of a cell's keyboard ring clear of the data's ink (IN-kakshya §8): the centreline stops where it comes
 * within RING_CLEAR of an ink polygon (a mark, an open stroke, a dot, a bar, the Lagna radial, a pin's own ink,
 * `pinInk`), so 1 px of background stays between the ring's ink and the data's and no more: a piece runs on into the
 * step it is cut in, as far as keeps RING_CLEAR (a bisection to under 0.001 px; the part of a step that keeps it only
 * shrinks as the part grows). A piece under RING_MIN is not drawn. Null where no ink comes that near (the ring is whole).
 */
export function cellRingPieces(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>, ink: readonly (readonly Pt[])[]): Pt[][] | null {
  // a cell that does not hold the keyboard is given no ink: its ring is whole, and its box is not reckoned (in Field 83
  // of 84 cells a state, a quarter of a scrub step's layout before this; green-up review 2)
  if (!ink.length) return null
  const { r0, r1 } = ringFrame(g, s, b)
  const cell = grow(sectorBox(g, s * 30, s * 30 + 30, r0, r1), RING_CLEAR)
  const near = ink.map((P) => ({ P, box: grow(boxOf(P), RING_CLEAR) })).filter((x) => x.box.x0 <= cell.x1 && x.box.x1 >= cell.x0 && x.box.y0 <= cell.y1 && x.box.y1 >= cell.y0)
  if (!near.length) return null
  const runs = clearRuns(ringLoop(g, s, b), true, (p, q) => near.every((x) => !segMeetsBox(p, q, x.box) || polyDist(p, q, x.P) >= RING_CLEAR))
  return runs && runs.filter((pc) => pieceLen(pc) >= RING_MIN)
}

/** A polyline's length. */
const pieceLen = (pc: readonly Pt[]): number => pc.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - pc[i]![0], q[1] - pc[i]![1]), 0)

/**
 * The runs of a polyline whose steps keep `clear` (the keyboard's ring, a ring edge, a slot tick), each carried on into
 * the cut step beside it as far as keeps `clear` (a bisection to under 0.001 of the step; the part of a step that keeps
 * it only shrinks as the part grows). A closed polyline's last point is its first, and a run that ends at its last step
 * runs on into the one from its first. Null where every step keeps `clear`.
 */
function clearRuns(pts: readonly Pt[], closed: boolean, clear: (p: Pt, q: Pt) => boolean): Pt[][] | null {
  // step i runs from at(i) to at(i + 1)
  const n = pts.length - 1
  const at = (i: number): Pt => pts[closed ? ((i % n) + n) % n : i]!
  const free = Array.from({ length: n }, (_, i) => clear(at(i), at(i + 1)))
  if (free.every(Boolean)) return null
  // from a run's end a into the cut step toward c: the farthest point that keeps `clear`, or null for none
  const reach = (a: Pt, c: Pt): Pt | null => {
    const mix = (t: number): Pt => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
    let lo = 0
    let hi = 1
    for (let k = 0; k < 10; k++) {
      const m = (lo + hi) / 2
      if (clear(a, mix(m))) lo = m
      else hi = m
    }
    return lo > 0 ? mix(lo) : null
  }
  const runs: [number, number][] = []
  free.forEach((ok, i) => {
    if (!ok) return
    const last = runs[runs.length - 1]
    if (last && last[1] === i - 1) last[1] = i
    else runs.push([i, i])
  })
  if (closed && runs.length > 1 && free[0] && free[n - 1]) {
    const last = runs.pop()!
    runs[0] = [last[0], runs[0]![1] + n]
  }
  return runs.map(([i0, i1]) => {
    const head = closed || i0 > 0 ? reach(at(i0), at(i0 - 1)) : null
    const tail = closed || i1 + 2 <= n ? reach(at(i1 + 1), at(i1 + 2)) : null
    const body = Array.from({ length: i1 - i0 + 2 }, (_, k) => at(i0 + k))
    return [...(head ? [head] : []), ...body, ...(tail ? [tail] : [])]
  })
}

/** Whether segment p → q meets box b (Liang–Barsky). */
function segMeetsBox(p: Pt, q: Pt, b: Box): boolean {
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  let t0 = 0
  let t1 = 1
  for (const [d, e] of [
    [-dx, p[0] - b.x0],
    [dx, b.x1 - p[0]],
    [-dy, p[1] - b.y0],
    [dy, b.y1 - p[1]],
  ] as const) {
    if (d === 0) {
      if (e < 0) return false
      continue
    }
    const r = e / d
    if (d < 0) t0 = Math.max(t0, r)
    else t1 = Math.min(t1, r)
    if (t0 > t1) return false
  }
  return true
}

/**
 * A cell's keyboard ring (IN-kakshya §8; the kit's `hitOutlined`, drawn as `.inst-hit-ring`): its sector's own outline,
 * its arcs on the band's edges (moved out where the marks' inset is under RING_CLEAR) and its sides on the sign's
 * spokes, so a Field ring's focus is that ring alone; broken around the data's ink near it (`cellRingPieces`) for the
 * cell that holds the keyboard (the card passes `ink` for that cell alone, none for the rest).
 */
export function cellRing(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>, ink: readonly (readonly Pt[])[] = []): string {
  const pieces = cellRingPieces(g, s, b, ink)
  if (pieces) return pieces.map((pc) => `M${pc.map((p) => `${num(p[0])} ${num(p[1])}`).join('L')}`).join('')
  const { r0, r1, a0, a1 } = ringFrame(g, s, b)
  return sectorD(g.cx, g.cy, r0, r1, a0, a1)
}

/**
 * A sign's sector of a band as its target's oriented box, `cx cy depth width angle` (px and SVG degrees, 2 places), at
 * least MIN_TARGET_PX deep and (at every radius the field draws a ring) wider than that, so its bounding box, the
 * target the audit reads, is at least MIN_TARGET_PX each way at any angle, and its centre (where a pointer is put on
 * it) is in its own cell. Where the sector holds that, it is the rectangle along the sign's mid-radius inscribed in the
 * sector BOX_INSET inside every edge: its inner edge BOX_INSET out from r_in, its half width where the inner corners
 * keep BOX_INSET from the sector's two spokes, its outer corners BOX_INSET inside r_out. Where the sector is too thin
 * (Field's 14·k px rings), it is MIN_TARGET_PX deep, centred on the band's mid-radius (the same spill into the ring
 * inside and the ring outside), its inner corners still BOX_INSET inside the spokes. The card sets the target on it
 * (Kakshya `hitProps`); the keyboard ring is the sector's own outline (`cellRing`), since this box spills into the
 * rings on either side in Field (IN-kakshya §8).
 */
export function cellBox(g: KxGeom, s: number, b: Pick<Band, 'rIn' | 'rOut'>): string {
  const a = circleTheta(g.f, s * 30 + 15)
  const h = (15 * Math.PI) / 180
  const halfAt = (u0: number): number => Math.max(0, (u0 * Math.sin(h) - BOX_INSET) / Math.cos(h))
  let u0 = b.rIn + BOX_INSET
  let half = halfAt(u0)
  let u1 = Math.max(u0, Math.sqrt(Math.max(0, (b.rOut - BOX_INSET) ** 2 - half ** 2)))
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

/**
 * The focus cross-fade's frame at progress q from the state scene `a` (the ring drawn before) to `b` (the ring drawn
 * now, committed): the marks and texts the two share stand as they are; `a`'s others fade out (opacity 1 − q) and `b`'s
 * fade in (q), `b`'s own nodes hidden meanwhile (IN-kakshya §3). The fading-out marks lie where `b`'s first changed
 * mark lies in its order, so they keep their place under the spokes, the loupe and the captions. Null when nothing
 * changes.
 */
export function focusFade(a: Scene, b: Scene): ((q: number) => MotionFrame) | null {
  const markKey = (m: Mark): string => JSON.stringify(m)
  const textKey = (t: SceneText): string => JSON.stringify(t)
  const had = new Set(a.dynamic.map(markKey))
  const has = new Set(b.dynamic.map(markKey))
  const out = a.dynamic.filter((m) => !has.has(markKey(m)))
  const fresh = new Set(b.dynamic.filter((m) => !had.has(markKey(m))))
  const before = new Map(a.text.map((t) => [t.id, textKey(t)]))
  const after = new Map(b.text.map((t) => [t.id, textKey(t)]))
  const textsOut = a.text.filter((t) => after.get(t.id) !== textKey(t))
  const textsIn = b.text.filter((t) => before.get(t.id) !== textKey(t))
  if (out.length === 0 && fresh.size === 0 && textsOut.length === 0 && textsIn.length === 0) return null
  const at = Math.max(0, b.dynamic.findIndex((m) => fresh.has(m)))
  return (q) => ({
    marks: [...b.dynamic.slice(0, at), ...out.map((m) => ({ ...m, opacity: 1 - q })), ...b.dynamic.slice(at).map((m) => (fresh.has(m) ? { ...m, opacity: q } : m))],
    texts: [...textsOut.map((t) => ({ ...t, id: `${t.id}-out`, opacity: 1 - q })), ...textsIn.map((t) => ({ ...t, id: `${t.id}-in`, opacity: q }))],
    replaces: ['dynamic'],
    hideTexts: textsIn.map((t) => t.id),
  })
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

/** The transit's slot ticks in the loupe (IN-kakshya §14): each at most TW_TICK px, and at most TW_SHARE of the mark band's depth. */
const TW_TICK = 5
const TW_SHARE = 0.28

/** The loupe (IN-kakshya §4): the fan where it fits, and the readout at the centre. Whether the fan is drawn. */
function loupe(sb: SceneBuilder, inp: KxInput, g: KxGeom, st: KxState, measure: MeasureFn): boolean {
  const LR = g.LR
  // its default sign is the transiting graha's (§14): until the pins land, the hub says so and holds its room
  if (st.sign === null) {
    centred(sb, { id: 'ro-pending', x: g.cx, cy: g.cy, text: 'transits: computing', size: RO_PX, weight: 400, cls: 'kx-ro kx-ro-w', data: { pending: 'transits' } })
    return false
  }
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
  // the slot the readout's graha transits, where it is in this sign: its two edges ticked on both rims and its lord 600 (§14)
  const ringG = field ? (st.ring ?? st.focus) : st.focus
  const tp = st.sky?.status === 'done' ? st.sky.pins[ringG] : undefined
  const tk = tp && tp.sign === s ? tp.index : null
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
        if (inp.open(b.g, KAKSHYA_ORDER[kk]!, s)) {
          if (piece) open.push(piece)
        } else if (sl[NS * s + kk]) {
          if (piece) marks.push(piece)
        } else if (inp.glyph === 'rekha-bindu') dots.push(dot(lpt(lon, (b.rIn + b.rOut) / 2), b.rOut - b.rIn >= 6 ? 1.5 : 1))
      }
      sb.path('dynamic', marks, `kx-rk ${fp >= 0.5 ? 'kx-f' : 'kx-g'}`, { data: { g: b.g, loupe: s } })
      sb.path('dynamic', open, `kx-rk-o ${fp >= 0.5 ? 'kx-f' : 'kx-g'}`, { data: { g: b.g, loupe: s }, title: 'may hold a point' })
      if (dots.length) sb.path('dynamic', dots, 'kx-dot', { closed: true, stroked: false })
    }
    if (tk !== null) {
      // a short tick at each edge on each rim of the mark band, open in the middle, over the slot ticks: never a fill,
      // which reads as a filled slot (the frozen prototype's `slotEdges`)
      const L = Math.min(TW_TICK, TW_SHARE * (LR.markOut - LR.markIn))
      const brackets = [slotLon(s, tk), slotLon(s, tk + 1)].flatMap((e): Pt[][] => [
        [lpt(e, LR.markIn), lpt(e, LR.markIn + L)],
        [lpt(e, LR.markOut - L), lpt(e, LR.markOut)],
      ])
      sb.path('dynamic', brackets, 'kx-tw', { data: { tw: ringG, index: tk } })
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
        weight: c === 'As' || kk === tk ? 600 : 500,
        cls: `kx-lord${c === 'As' ? ' kx-lg' : ''}${kk === tk ? ' kx-tw-l' : ''}`,
        ...(inp.labels.lang ? { lang: inp.labels.lang } : {}),
        ...(kk === tk && tp ? { title: pinWords(tp) } : {}),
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
  const bavWhat = `${theWords(ringG)}’s raw BAV in ${signWords(s)}, the strokes of its ring`
  const num = (v: number, title: string): RoRun => ({ text: inp.n(String(v)), weight: 600, cls: 'kx-ro', title: inp.n(`${title}: ${pointsWords(v)}`) })
  const signRun: RoRun = { text: inp.labels.sign[s] ?? '', weight: 600, cls: lg ? 'kx-ro kx-lg' : 'kx-ro', ...(lang ? { lang } : {}) }
  const savRuns: RoRun[] = [{ text: 'SAV', weight: 400, cls: 'kx-ro kx-ro-w' }, ...(savVy ? [] : [num(sav, savWhat)])]
  // where the fan stands down, the readout's graha carries what the fan would have shown: the ring's cell in words and
  // the sign's eight slots in order (SCOPE C11 (3); the spoken list's first line gives the order too)
  const down = fan ? null : `${cellName(inp.av, ringG, s, inp.open, bavVy, st.step === 'trikona' || st.step === 'ekadhipatya')}. The slots in order: ${KAKSHYA_ORDER.map(lordWords).join(', ')}`
  const lordRun: RoRun = { text: inp.labels.lord(ringG), weight: 600, cls: 'kx-ro', ...(lang ? { lang } : {}), ...(down ? { title: down } : {}) }
  const bavRuns: RoRun[] = [{ text: bavWord(st.step), weight: 400, cls: 'kx-ro kx-ro-w', ...(bavWord(st.step) === 'raw' ? { title: `${capFirst(bavWhat)}, before the reductions the sign band shows` } : {}) }, ...(bavVy ? [] : [num(bav, capFirst(bavWhat))])]
  if (savVy || bavVy) {
    const what = savVy && bavVy ? `${savWhat} and ${bavWhat}` : savVy ? savWhat : capFirst(bavWhat)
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

// ---------------------------------------------------------------------------------------------- the hub's other faces

/** The hub's text keeps this much from the hub's edge (126·k) and from the Stamp's ring. */
const HUB_PAD = 2

/**
 * Two hub lines that both carry an outlined chip stand this much further apart than RO_STEP: each outline reaches 1 px
 * past its em box (`chipRect`), so the two keep 2 px of background between them (IN-kakshya §15).
 */
const CHIP_GAP = 3
/**
 * A hub line with an outlined chip and a line without one stand this much further apart than RO_STEP, so the outline
 * keeps 1 px of background from the other line's em box both as the layout reckons it (ASCENT, DESCENT: 1.5 px) and as
 * the browser's getBBox reports it, whose descent reaches about 0.08 px lower (IN-kakshya §15; the close-out wave's
 * Badge met the descenders of `every sign kept` above it).
 */
const CHIP_EDGE = 1.5
/**
 * The hub lines' centres from the field's centre, top to bottom: RO_STEP apart, CHIP_GAP more between two chipped
 * lines, CHIP_EDGE more between a chipped line and one without a chip, the block centred.
 */
function hubYs(lines: readonly Run[][]): number[] {
  const ys = [0]
  for (let i = 1; i < lines.length; i++) {
    const [a, b] = [chipped(lines[i - 1]!), chipped(lines[i]!)]
    ys.push(ys[i - 1]! + RO_STEP + (a && b ? CHIP_GAP : a || b ? CHIP_EDGE : 0))
  }
  const mid = ys[ys.length - 1]! / 2
  return ys.map((y) => y - mid)
}

/** Whether centred lines (top to bottom at `hubYs`, a chip's outline 1 px past its em box) fit a disc of radius r. */
function linesFit(lines: readonly Run[][], r: number, measure: MeasureFn): boolean {
  const ys = hubYs(lines)
  return lines.every((l, i) => Math.hypot(lineW(l, measure) / 2, Math.abs(ys[i]!) + (EM * RO_PX) / 2 + (chipped(l) ? 1 : 0)) <= r)
}

/** Centred lines in the hub (each line's runs from drawLine, tagged `data-hub` and `data-line`), top to bottom at `hubYs`. */
function hubLines(sb: SceneBuilder, inp: KxInput, g: KxGeom, lines: readonly Run[][], id: string, measure: MeasureFn): void {
  const ys = hubYs(lines)
  lines.forEach((l, i) => drawLine(sb, l, g.cx - lineW(l, measure) / 2, g.cy + ys[i]! + vc(RO_PX), `${id}${i}`, measure, inp.labels.lang, { hub: id, line: i }))
}

/** A trace line's runs, each titled with the step's whole account (T1-05: the compact line's title is the account). */
const titled = (runs: Words[], title: string): Words[] => runs.map((r) => ({ ...r, title }))

/**
 * Śodhana's account in the hub while a reduction is shown (IN-kakshya §15; T1-05 Derive): `Śodhana · Su`, the step and
 * its row's total, then what the step did, in the first of these forms that fits the hub: trikoṇa `3 trines reduced, 1
 * kept` (compact `3 reduced, 1 kept`); ekādhipatya the signs it changed, before and after joined by the shared arrow,
 * two to a line (a change by the convention in the outlined `conv` chip), and `nodes count` followed by the Unverified
 * Badge where the nodes as occupants change a pair (W6; SCOPE C102: the Badge's word `Unverified` beside the words it
 * qualifies); compact `5 signs reduced`, `nodes` and the Badge. Every line's title is the step's whole account.
 */
function shodHub(sb: SceneBuilder, inp: KxInput, g: KxGeom, st: KxState, t: TraceSummary, measure: MeasureFn): void {
  const n = inp.n
  const head: Run[] = [...caps('Śodhana ·'), cap(inp.labels.lord(st.focus), 600)]
  const step = (long: boolean): Run[] => [...caps(long ? SHOD_NAME[t.step] : t.step === 'trikona' ? 'trikoṇa' : 'ekādhipatya'), cap('·'), cap(n(`Σ ${t.total}`), 600)]
  const forms: Run[][][] = []
  if (t.trines) {
    const { reduced, kept } = t.trines
    const long = `${reduced} trine${reduced === 1 ? '' : 's'} reduced${kept ? `, ${kept} kept` : ''}`
    forms.push([head, step(true), titled([cap(n(long))], t.words)], [head, step(false), titled([cap(n(`${reduced} reduced, ${kept} kept`))], t.words)])
  } else {
    const change = (c: TraceChange): Run[] => [{ ...cap(inp.labels.sign[c.s] ?? ''), title: t.words }, { chg: { before: n(String(c.before)), after: n(String(c.after)) }, title: c.conv ? `${signWords(c.s)}: ${CONV_WORDS}` : t.words, box: c.conv }]
    const pairs: Run[][] = []
    for (let i = 0; i < t.changed.length; i += 2) pairs.push([...change(t.changed[i]!), ...(t.changed[i + 1] ? [{ ...cap('·'), title: t.words }, ...change(t.changed[i + 1]!)] : [])])
    const nodes = (long: boolean): Run[][] => (t.nodes.length ? [[{ ...cap(long ? NODES_COUNT : 'nodes'), title: t.words }, { ...cap(BADGE_WORD, 600), cls: 'kx-cap kx-ub-t', badge: true, title: t.words }]] : [])
    const none = titled([cap('every sign kept')], t.words)
    forms.push(
      [head, step(true), ...(pairs.length ? pairs : [none]), ...nodes(true)],
      [head, step(false), titled([cap(n(t.changed.length ? `${t.changed.length} sign${t.changed.length === 1 ? '' : 's'} reduced` : 'every sign kept'))], t.words), ...nodes(false)],
    )
  }
  const r = g.R.hub - HUB_PAD
  const lines = forms.find((f) => linesFit(f, r, measure)) ?? forms[forms.length - 1]!
  hubLines(sb, inp, g, lines, 'shod', measure)
  sb.count('shodHub')
}

/**
 * The convention branch in words (its chip's title; Latin letters, no spec section: IN-kakshya §8), the setting named by
 * the case it decides, as the rule tag's title describes it beside the catalogue's name (model `shodRuleTags`).
 */
export const CONV_WORDS = 'equal with one occupied, the empty made 0 (a convention: the setting in force for a pair equal with one sign occupied, in the same-lord reduction)'

/**
 * The Stamp's offset ring at F = 600: 100–122 (the prototype's `patR`), its band at least the diagonal of the widest
 * house numeral's box (`12`, 600) and 2 px: a numeral stands at any angle, and its upright box reaches its diagonal's
 * half along the radius between the signs.
 */
const PAT_IN = 100
const PAT_OUT = 122

/** The Stamp's ring radii at scale k: the band never under the numerals' need. */
export function stampRadii(inp: Pick<KxInput, 'n'>, k: number, measure: MeasureFn): { rIn: number; rOut: number } {
  const rOut = PAT_OUT * k
  const w = Math.max(...Array.from({ length: 12 }, (_, h) => measure(inp.n(String(h + 1)), BAND_PX, 600)))
  return { rIn: Math.min(PAT_IN * k, rOut - (Math.hypot(w, EM * BAND_PX) + 2)), rOut }
}

/**
 * The turn of the Stamp's ring (degrees of longitude) for contributor C at a phase's progress q: none as it appears,
 * then from house 1 at Meṣa to house 1 at C's sign the shorter way round (the signed angle wrap180(30° × sign), as
 * ruling C92 (a) accepts in place of T1-05's forward turn: IN-kakshya §16), and held there while its points drop. A
 * contributor whose sign moves (the birth time unknown, `moves`) is never turned.
 */
export function stampTurn(inp: Pick<KxInput, 'natal' | 'moves'>, c: AvContributor, ph: (typeof STAMP_PHASES)[number], q: number): number {
  if (inp.moves(c) || ph === 'appear') return 0
  const full = wrap180(30 * inp.natal[c])
  return ph === 'rotate' ? full * q : full
}

/**
 * The Stamp (IN-kakshya §16; T1-05 Derive; R6 as ratified): for the focus graha, contributor by contributor in kakṣyā
 * order, its houses (the engine's offsets, AV3) as a 12-cell ring at the hub's edge, house 1 at Meṣa as it appears; the
 * ring turned to the contributor's sign; then each house that gives a point drops a stroke into the contributor's slot of
 * the sign it now covers. The hub's lines: `Stamp · Su`, the contributor and its sign (one whose sign moves, `varies` in
 * the shared Varies mark, W16), the points so far. The dropped strokes go into the engine's prastāra column
 * (`stampDrops`, D24: no house is counted here), an open stroke into each slot whose cell is open (ruling C9); the card
 * offers the Stamp only where the engine states that the turned ring's washed cells cover exactly those signs
 * (`bavOffsetsHold`, IR-AV §4.1, ruling C92), and a ring that is never turned washes no cell past its appearing.
 */
function stampHub(sb: SceneBuilder, inp: KxInput, g: KxGeom, st: KxState, sp: KxStamp, measure: MeasureFn): void {
  const { c, ph } = stampAt(sp.i)
  const C = KAKSHYA_ORDER[c]!
  const open = inp.moves(C)
  const houses = inp.av.bavOffsets?.table[st.focus]?.[C] ?? []
  const rho = stampTurn(inp, C, ph, sp.q)
  const { rIn, rOut } = stampRadii(inp, g.k, measure)
  // a contributor whose sign moves washes and numbers its houses as it appears (the pose before a turn), then, never
  // turned, its ring marks no sign: no cell washed and no house numeral, which would count its houses from Meṣa (its
  // houses in words, the hub's `varies` title and the step's; §16)
  const unsigned = open && ph !== 'appear'
  const on = new Set(unsigned ? [] : houses)
  for (let h = 1; h <= 12; h++) {
    const lo = 30 * (h - 1) + rho
    skySector(sb, g, lo, lo + 30, rIn, rOut, `kx-pat${on.has(h) ? ' kx-pat-on' : ''}${open ? ' kx-pat-o' : ''}`, { pat: h })
    if (unsigned) continue
    const [x, y] = at(g, lo + 15, (rIn + rOut) / 2)
    centred(sb, { id: `pat-${h}`, x, cy: y, text: inp.n(String(h)), size: BAND_PX, weight: on.has(h) ? 600 : 400, cls: on.has(h) ? 'kx-pat-n kx-pat-k' : 'kx-pat-n', data: { pat: h } })
  }
  sb.path('dynamic', [arcPoints(g.cx, g.cy, rIn, 0, 360), arcPoints(g.cx, g.cy, rOut, 0, 360)], 'inst-fu', { data: { pat: 'rims' } })
  // the points dropping: from the ring's outer edge out to the contributor's slot, along each slot's own longitude
  if (ph === 'drop') {
    const b = visibleBands(st, g.k).find((x) => x.g === st.focus)
    if (b) {
      const ins = markInset(g.k, b.rOut - b.rIn)
      const cellOpen = (s: number): boolean => inp.open(st.focus, C, s)
      const signs = stampDrops(inp.av, st.focus, C, cellOpen)
      const r0 = rOut + 2 + (b.rIn + ins - rOut - 2) * sp.q
      const r1 = rOut + 6 + (b.rOut - ins - rOut - 6) * sp.q
      // a point as a stroke, an open cell as an open stroke (each the ring's own mark at rest)
      for (const opened of [false, true]) {
        const drops: Radials = { pieces: [], vals: [] }
        const here = signs.filter((s) => cellOpen(s) === opened)
        for (const s of here) addRadial(drops, [at(g, slotMid(s, c), r0), at(g, slotMid(s, c), r1)], slotMid(s, c))
        if (here.length) sb.path('dynamic', drops.pieces, opened ? 'kx-rk-o kx-g' : 'kx-rk kx-g', { frame: { name: SKY, path: drops.vals }, data: { g: st.focus, drop: C, signs: here.join(' ') } })
      }
    }
  }
  const so = stampSoFar(inp.av, st.focus, sp.i)
  const lines: Run[][] = [
    [cap('Stamp ·'), cap(inp.labels.lord(st.focus), 600)],
    open ? [cap(inp.labels.lord(C), 600), cap('sign'), { ...cap('varies'), vy: true, title: C === 'As' ? inp.lagnaVariesTitle : `The birth time is unknown: ${movesWords(inp.av, st.focus, C, inp.movingSigns(C))}.` }] : ph === 'appear' ? [cap(inp.labels.lord(C), 600), cap('houses')] : [cap(inp.labels.lord(C), 600), cap('from'), cap(inp.labels.sign[inp.natal[C]] ?? '')],
    [cap(inp.n(`Σ ${so} of ${inp.av.expectedTotals.bav[st.focus]}`))],
  ]
  hubLines(sb, inp, g, lines, 'stamp', measure)
  sb.count('stampHub')
}
