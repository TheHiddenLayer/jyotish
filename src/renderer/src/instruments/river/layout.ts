/**
 * The Bhāva River's layout (T1-02; docs/spec/redesign/IN-river.md §3): pure functions from the river's data (./model)
 * and a width to a Scene. The base is the river at rest for a window (rows, link bodies, the relation strip, the
 * all-three row, the caption band, the gocara lanes, the axes and the now pin); the state adds the selected period's
 * wash and outline. Geometry is the prototype's as R11 records it (body px: top axis 0–20 · MD 20 · relation strip
 * 58–70 · AD 70 · PD 112 · all three 151–164 · caption 164–186.5 · Guru 186.5 · Śani 213.5 · bracket 245.5 · bottom
 * axis 249–269), each row a label band 22, a promise zone 12, a gap 2 and a rail 2.
 */
import { PIN, nowPin, pinChipBox } from '../../shell/timeline'
import { strokePieces } from '../../model/wheel'
import { timeX, type TimeFrame } from '../kit/frames'
import type { MotionMark } from '../kit/motion'
import { BELOW_RESOLUTION, BELOW_RESOLUTION_SHORT, LABEL_LEAD_PX, LABEL_TAIL_PX, LANE_DATE, LANE_KEY } from '../kit/lanes'
import { ASCENT, DESCENT, grow, SceneBuilder, type Box, type Data, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import type { TimeWindow } from '../kit/bus'
import { atTime, BOTH_PROVENANCE, BOTH_UNVERIFIED, emptyLaneWords, gocaraLegend, inWindow, LEVEL_IAST, LEVELS, linkCell, railNote, railSay, refFrom, transitAspectWords, withReading, type Link, type OPeriod, type Qual, type RiverRef, type RowBands, type RowRung, type RPeriod, type TransitSpan } from './model'

/** The river's geometry (body px). */
export const G = {
  x0: 164,
  keyX: 136,
  cardR: 120,
  rows: [20, 70, 112] as const,
  LB: 22,
  PZ: 12,
  RG: 2,
  RH: 2,
  rel: 58,
  stkY: 159.5,
  stkTop: 156.5,
  stkH: 6,
  capRule: 166.5,
  capT: 176.75,
  lanes: [
    ['Ju', 186.5],
    ['Sa', 213.5],
  ] as const,
  TLc: 6.5,
  TBy: 14,
  TB: 10,
  brY: 245.5,
  bot: 249,
  axT: 9,
  axB: 260.5,
} as const
/** The river's height without an opt-in row, and the control row above it inside the card's body (301 in all). */
export const RIVER_H = 269
export const CTL_H = 32
/** An opt-in block's height (INSTRUMENTS T1-02 Data: 82 px each), its MD and AD rows' tops in it (IN-river §11.3). */
export const OPT_H = 82
export const OPT_ROW_Y = [2, 42] as const
/**
 * The opt-in section's opening (IN-river §2, §11.3): 6 px where the bottom axis stood, under the double-transit bracket,
 * with a 1 px `--line-faint` rule at its middle (the caption band's, `br-cap-r`), so the bracket and the first block never run
 * together.
 */
export const OPT_SEC = 6
export const OPT_RULE_Y = G.bot + OPT_SEC / 2 - 0.5
/** The first opt-in block's top: under the section's opening (the bottom axis moves down below the last block). */
export const OPT_TOP = G.bot + OPT_SEC
export const optTop = (k: number): number => OPT_TOP + k * OPT_H
/** How far the opt-in section moves the bottom axis down with `n` blocks. */
const optDy = (n: number): number => (n ? OPT_SEC + n * OPT_H : 0)
/** The drawing's height with `n` opt-in blocks. */
export const riverH = (n: number): number => RIVER_H + optDy(n)
/** The card body's greatest height (INSTRUMENTS T1-02 Data): past it the drawing scrolls under the control row. */
export const BODY_MAX_H = 483
/** The card's least width: the 1280 tier's body (W = 744 + the 164 px of card and keys; the e2e reads W there). */
export const RIVER_MIN_W = 908
/** A row's full height (label band, promise zone, gap, rail). */
export const ROW_H = G.LB + G.PZ + G.RG + G.RH
/**
 * How far a row-mode note (`±` and the widest shift) ends before the row's left edge (G.x0), where the row's focus ring
 * (its hit's 2 px stroke) runs: the kit's ring check reads a text within 2 px of the ring's line as crossed by it, and
 * the key before the note keeps the 1 px text gap (IN-river §11.2).
 */
export const NOTE_CLEAR = 3

/** The fold cue's height (IN-river §11.3 Height): one 10 px line at the scrolled body's foot. */
export const FOLD_H = 14
/** The fold cue's box: the card and key columns, short of the time axis (the rows' segments start at G.x0). */
export const FOLD_W = 160
/**
 * The fold cue's words' room: 8 px short of the key column, so they never run under a key that stands just above the
 * cue (a key in view stands as little as 3 px over its top; under it the two read as one stacked label).
 */
export const FOLD_TEXT_W = G.keyX - 8

/**
 * The fold cue of a scrolled drawing (IN-river §11.3 Height; as T1-06's): the opt-in rows whose key (its ink, the foot
 * `KEY_FOOT` under the lane's top) is not wholly above `seen` (the drawing's y at the cue's top), by their blocks,
 * `↓ 5 more rows: Yoginī AD, Aṣṭottarī, Cara` (a block with only its AD row below is named with `AD`), then without
 * `more` (`↓ 4 rows: Aṣṭottarī, Cara`: every rung counts rows and says so), then `↓ 5 more rows`: the first that fits
 * its words' room (`FOLD_TEXT_W`); its title names every row. A row whose key stands above
 * the cue is never named: the cue covers the key column alone, and the lane's foot is then above the body's foot
 * (`G.LB` − `KEY_FOOT` < `FOLD_H`), its labels in view though its link body or rail lie under the cue. Null with no row
 * below (the end of the scroll). `names`: the blocks shown, in their order.
 */
export function foldCue(names: readonly string[], seen: number, num: (s: string) => string, measure: MeasureFn): { text: string; title: string; below: string[] } | null {
  const below: string[] = []
  const groups: string[] = []
  names.forEach((name, k) => {
    const hid = OPT_ROW_Y.map((y, lvl) => ({ lvl: lvl as 0 | 1, hid: optTop(k) + y + KEY_FOOT > seen + 0.5 })).filter((r) => r.hid)
    if (!hid.length) return
    groups.push(hid.length === 2 ? name : `${name} ${LEVELS[1]}`)
    for (const r of hid) below.push(`${name} ${LEVEL_IAST[r.lvl].toLowerCase()}`)
  })
  if (!below.length) return null
  const unit = below.length === 1 ? 'row' : 'rows'
  const count = num(`↓ ${below.length} more ${unit}`)
  const named = groups.join(', ')
  const text = [`${count}: ${named}`, `${num(`↓ ${below.length} ${unit}`)}: ${named}`].find((t) => measure(t, 10, 400) <= FOLD_TEXT_W) ?? count
  return { text, title: `Below the fold: ${below.join(', ')}`, below }
}

/** The PendingSeries box of each series (laid out at its final size, R-R); the card's rows' box is the scene's `cardPending` region, Aṣṭottarī's applicability word's its `applPending`. */
export type PendingKey = 'links' | 'pd' | 'stack' | 'Ju' | 'Sa' | 'both' | 'card' | 'bands' | 'appl'
/** The Varies rule's drop under a value's baseline (W16, as the sister instruments draw it). */
const VY_DROP = 3
/** The qualified rail's ring (C5): its radius, centred on the rail. */
const QUAL_R = 2
/**
 * The dotted rail's dot radius (dashas.css `.br-dot-r`: a 2 px stroke with round caps): its line is inset by this at
 * each end of its run, so the first and last dots stand inside the run (centred on the run's ends they reached past
 * them, before the period's boundary and left of the card's swatch).
 */
export const RAIL_DOT_R = 1
/** The dotted rail's dash (dashas.css `.br-dot-r` `stroke-dasharray: 0.01 3`): a line this long draws one dot. */
const RAIL_DASH = 0.01
/**
 * The narrowest qualified run that carries its ring (C5): the ring's 1 px stroke across 2 QUAL_R + 1, a 1 px gap and
 * one dot's 2 RAIL_DOT_R.
 */
const RING_RUN = 2 * QUAL_R + 1 + 1 + 2 * RAIL_DOT_R
/** Where a ringed run's first dot stands from its start: its one dash (`RAIL_DASH`) ends a dot's radius inside RING_RUN. */
const RING_DOT0 = RING_RUN - RAIL_DOT_R - RAIL_DASH
/**
 * A qualified rail's run from xa to xe (C5): its ring at the start where the run holds the ring and a dot clear of it
 * (RING_RUN, 8 px, or more), its dotted line then starting past the ring (at least one dash long, so a run that holds
 * one dot draws it, the dot 0.99 px clear of the ring's stroke), else its dots from the start with no ring (the run's
 * title still says the qualifier). The dots started under the ring, which hid them: a run of 5 to 8 px, and the card's
 * 8 px swatch, showed the ring with no dot.
 */
export function qualRun(xa: number, xe: number): { ring: boolean; d0: number; d1: number } {
  if (xe - xa >= RING_RUN) return { ring: true, d0: xa + RING_DOT0, d1: xe - RAIL_DOT_R }
  return { ring: false, d0: xa + RAIL_DOT_R, d1: xe - RAIL_DOT_R }
}
/**
 * How far the promise card's qualified rail sits below its plain rail's centre (the swatch's top + 10): its ring's
 * stroke, out to QUAL_R + 0.5 from the centre, then starts 1 px under the 8 px swatch (8 + 1 + 2.5 − 10).
 */
const QUAL_RING_DROP = 1.5
/** How far a promise-card note under a qualified rail's ring drops, so its box clears the ring by 1 px or more. */
const QUAL_NOTE_DROP = 3
/** The ring's class by its qualifier (C5): `excepted` an open ring, `disputed` a filled one (shape, not colour alone). */
export const QUAL_CLS: Record<Qual, string> = { excepted: 'br-lq br-lq-x', disputed: 'br-lq br-lq-d' }
/** The promise card's swatches: the link bodies' classes and this one, so an X or Ref change snaps them with the card's text. */
export const CARD_SW = 'br-pc-sw'
/**
 * The class every mark of the rows' link bodies carries (drawBodies: the solids, tints, their rules, perforations and
 * dots, the rails and their rings), so the fade finds them; the promise card's swatches (`CARD_SW`), the all-three row's
 * and the lanes' dots and perforations take their marks' classes without it.
 */
const LINK_BODY = 'br-lb'
/**
 * A mark of the rows' link bodies: what an X or Ref change cross-fades (INSTRUMENTS T1-02 Motion), never the promise
 * card's swatches, which snap with the card's text, nor the all-three row's or the lanes' marks, which snap with their spans.
 */
export function isLinkBody(m: { cls: string }): boolean {
  return m.cls.split(' ').includes(LINK_BODY)
}

/** A link body as drawn: its kind, class and geometry (its title, data and opacity left out), so one drawn alike in two scenes is one body. */
export function bodyKey(m: MotionMark): string {
  return JSON.stringify(m, (k, v: unknown) => (k === 'title' || k === 'data' || k === 'opacity' ? undefined : v))
}

/** Whether two scenes' link bodies are drawn alike (the same bodies, each as often): an X or Ref change that moves none fades nothing. */
export function sameBodies(a: readonly MotionMark[], b: readonly MotionMark[]): boolean {
  if (a.length !== b.length) return false
  const ka = a.map(bodyKey).sort()
  const kb = b.map(bodyKey).sort()
  return ka.every((k, i) => k === kb[i])
}

/**
 * An X or Ref change's frame at p (IN-river §7): the latest scene's static marks in their own order, with the old link
 * bodies the latest scene does not draw fading out (1 − p) under the new ones the old scene did not draw fading in (p)
 * where the bodies stand, after the rows and before the pin, the knock-out chips and every later mark; a body both
 * scenes draw alike stands at full opacity throughout (`bodyKey`). Where the latest scene has no bodies yet (DA1 for a
 * new reference on its way), the old ones stand at `at`, the index the old scene drew them at. At p = 1 the latest
 * scene itself, so the tween's last frame and the committed scene raster alike (C24).
 */
export function fadeMarks(now: readonly Mark[], from: readonly Mark[], at: number, p: number): MotionMark[] {
  if (p >= 1) return [...now]
  const i0 = now.findIndex(isLinkBody)
  const i = i0 < 0 ? Math.min(at, now.length) : i0
  const kept = new Set(now.filter(isLinkBody).map(bodyKey))
  const was = new Set(from.map(bodyKey))
  const old = from.filter((m) => !kept.has(bodyKey(m))).map((m) => ({ ...m, opacity: 1 - p }))
  return [...now.slice(0, i), ...old, ...now.slice(i).map((m) => (isLinkBody(m) && !was.has(bodyKey(m)) ? { ...m, opacity: p } : m))]
}

const F = {
  key: { size: LANE_KEY.size, weight: LANE_KEY.weight },
  date: { size: LANE_DATE.size, weight: LANE_DATE.weight },
  ax: { size: 10, weight: 400 },
  axb: { size: 10, weight: 600 },
  tr: { size: 10, weight: 600 },
  stk: { size: 10, weight: 500 },
  pcT: { size: 12, weight: 600 },
  pcR: { size: 12, weight: 400 },
  pcN: { size: 10, weight: 400 },
} as const
type Font = { size: number; weight: 400 | 500 | 600 }

/** The baseline that centres a text of `size` on `yc` (Inter's em box, ASCENT over DESCENT). */
const base = (yc: number, size: number): number => yc + ((ASCENT - DESCENT) / 2) * size
/**
 * A row key's ink foot under its lane's top (the fold cue's measure, IN-river §11.3): its baseline, the key centred 11
 * px down; `MD` and `AD` are capitals, flat on the line with nothing under it.
 */
export const KEY_FOOT = base(11, F.key.size)

/** One card row (`kv`): its key, value, swatch and rail, and the note under it. */
export interface CardRow {
  k: string
  v: string
  sw: 'solid' | 'tint' | null
  rail: boolean
  /**
   * The rail's qualifier (C5): the swatch's rail dotted with the ring, null or absent for a plain rail; `title`, the
   * ring's, its words and a disputed rail's reading (C31).
   */
  qual?: { q: Qual; title: string } | null
  /** The swatch drawn dotted: the birth time can change the link it stands for (`linkOpen`). */
  open?: boolean
  /** The value itself can change with the birth time (`cardOpen`, R-K): the shared Varies rule under it. */
  vy?: boolean
  title: string
  note?: string
  /** The value is the SAV: its 28 px 0–56 bar with a tick at the mean. */
  sav?: { v: number; mean: number }
  /**
   * A `graha in house` phrase set as the prototype sets it: the words before the graha and after it at 400 in
   * --text-2, the graha at 600 (`['', 'Ma', ' in 2']`, `['L10 ', 'Me', ' in 2']`); `v` is the three together.
   */
  runs?: readonly [string, string, string]
  data?: Record<string, string | number>
}

/** The promise card (x 0–120): X itself, before any timing. */
export interface CardData {
  title: string
  titleTitle: string
  sign: string
  /** X's sign (0..11, DA1's, else OV1's) the sign line names, or null before either lands. */
  signIndex: number | null
  signTitle: string
  from: string
  /** Lines under `from` (the polar note, X depending on the birth time), each in --caution or plain. */
  notes: { text: string; cau: boolean; title: string }[]
  /** The rows the chart already holds (OV1: the lord, the occupants). */
  rows: CardRow[]
  /** The rows DA1 gives (dṛṣṭi, SAV, the matter varga): null while DA1 is pending. */
  linkRows: CardRow[] | null
}

/** What the layout reads, all formatted (D24): the model's periods, links and spans, and the words. */
export interface RiverInput {
  w: number
  win: TimeWindow
  birth: number
  /** The view instant (the now pin), or null outside the window. */
  instant: number
  instantLabel: string
  x: number
  /** The reference X is counted from (the gocara keys' titles name it). */
  ref: RiverRef
  rows: readonly [readonly RPeriod[], readonly RPeriod[], readonly RPeriod[] | null]
  rungs: readonly [RowRung, RowRung, RowRung]
  /** Each period's link (null while DA1 is pending). */
  linkOf: ((g: RPeriod['key']) => Link) | null
  /** Each Viṃśottarī row's caution bands (DA2; null: not asked, or pending; IN-river §11.2). */
  bands: readonly (RowBands | null)[]
  /** The opt-in blocks shown, in their order (IN-river §11.3). */
  opt: readonly OptBlock[]
  /** X itself depends on the birth time: the card's sign in --caution, the gocara bars and the bracket dotted. */
  xOpen: boolean
  /**
   * Every Viṃśottarī period depends on the birth time (seeded by the Lagna beyond the polar rule, model.ts
   * `polarSeeded`): each label of its rows gets the Varies rule, as Cara's under a Lagna not stable within ±U.
   */
  vimVaries?: boolean
  /** Whether the birth time can change a lord's link (`linkOpen`): its bodies perforated, its tints and rail dotted. */
  open: (g: RPeriod['key']) => boolean
  /** The AD lord's place from the MD lord's (DA4); `open`: either lord's sign can change (the glyph gets the Varies rule). */
  relation: (ad: RPeriod) => { n: number; m: number; glyph: 'down' | 'up' | null; open: boolean; title: string }
  /** `open`: a span whose lords' links the birth time can change (drawn dotted). */
  stack: {
    spans: readonly [number, number][]
    open: (s: number, e: number) => boolean
    /** `varies`: the span's start is a boundary a picked seed's span moves (its date run drawn in the Varies mark, IN-river §8). */
    pointer: { dir: -1 | 0 | 1; runs: readonly [string, string, string]; title: string; varies: boolean } | null
    title: (s: number, e: number) => string
  } | null
  lanes: { Ju: readonly TransitSpan[] | null; Sa: readonly TransitSpan[] | null }
  bracket: readonly [number, number][] | null
  /** The transits are fetched only from birth: a view that ends before it has no lanes to wait for. */
  transitsFrom: number
  /** … and to here (the engine's longest window after birth): the lanes past it are hatched. */
  transitsTo: number
  caption: string[]
  /**
   * The ±U key at the caption band's right end (ruling C73; IN-river §2): its words (`±5 min: where a boundary can
   * fall`), its short form (the window as the ±U chip writes it) and its title; null where the chip gives no figure (an
   * unknown time, U = 0).
   */
  uKey?: { text: string; short: string; title: string } | null
  card: CardData
  fmt: RiverFmt
}

export interface RiverFmt {
  key: (g: RPeriod['key']) => string
  ym: (jd: number) => string
  /**
   * Under a picked seed, a Viṃśottarī start's title (the months it can fall between, `varies with birth time`): its
   * label's date is drawn in the Varies mark (R-K, W8; IN-river §8); null for a start the birth time does not move.
   */
  startVaries: (jd: number) => string | null
  segTitle: (p: RPeriod) => string
  signAbbr: (s: number) => string
  laneTitle: (q: TransitSpan) => string
  graha: (g: 'Ju' | 'Sa') => string
  ticks: (t0: number, t1: number, px: number) => { jd: number; label: string }[]
  birthdays: (t0: number, t1: number) => { jd: number; k: number }[]
  ageAt: (jd: number) => string | null
  /** The balance chip at birth; `open` under a picked seed whose span moves it (the Varies rule, the range in `title`). */
  balance: { text: string; open: boolean; title: string } | null
  scale: string
  /** The numerals setting over a text: every figure the river writes goes through it, as the tree's and the inspector's. */
  num: (s: string) => string
}

/** The time frame of a window at a width. */
export function frameOf(w: number, win: TimeWindow): TimeFrame {
  return { x0: G.x0, W: w - G.x0, t0: win.start, t1: win.end }
}

/**
 * The pending boxes of the series not yet landed, at their final size (R-R), with `n` opt-in blocks: the link bodies'
 * and the caution bands' have one box per group of rows (the Viṃśottarī rows, then each block's).
 */
export function pendingBoxes(w: number, n = 0): Record<PendingKey, Box[]> {
  const X1 = w
  const row = (lvl: number): Box => ({ x0: G.x0, y0: G.rows[lvl]!, x1: X1, y1: G.rows[lvl]! + ROW_H })
  const blocks = Array.from({ length: n }, (_, k) => optTop(k))
  return {
    links: [{ x0: G.x0, y0: G.rows[0] + G.LB, x1: X1, y1: G.rows[2] + ROW_H }, ...blocks.map((t) => ({ x0: G.x0, y0: t + OPT_ROW_Y[0] + G.LB, x1: X1, y1: t + OPT_ROW_Y[1] + ROW_H }))],
    bands: [{ x0: G.x0, y0: G.rows[0], x1: X1, y1: G.rows[2] + G.LB }, ...blocks.map((t) => ({ x0: G.x0, y0: t + OPT_ROW_Y[0], x1: X1, y1: t + OPT_ROW_Y[1] + G.LB }))],
    pd: [row(2)],
    stack: [{ x0: G.x0, y0: G.stkTop - 2, x1: X1, y1: G.stkTop + G.stkH + 2 }],
    Ju: [{ x0: G.x0, y0: G.lanes[0][1], x1: X1, y1: G.lanes[0][1] + G.TBy + G.TB }],
    Sa: [{ x0: G.x0, y0: G.lanes[1][1], x1: X1, y1: G.lanes[1][1] + G.TBy + G.TB }],
    both: [{ x0: G.x0, y0: G.brY - 5, x1: X1, y1: G.brY + 1 }],
    // the card's rows: placed by the card's lines above them (the scene's `cardPending` region); this is its fallback
    card: [{ x0: 0, y0: 60, x1: G.cardR, y1: G.axB - 8 }],
    // Aṣṭottarī's applicability word: the scene's `applPending` region, drawn only with its block (none without it)
    appl: [],
  }
}

interface Ctx {
  sb: SceneBuilder
  tf: TimeFrame
  X1: number
  pin: { d: string; x0: number; x1: number; x: number } | null
  /** Boxes of the texts placed so far (the hatch breaks clear of them). */
  boxes: Box[]
  /**
   * The knock-out chips of the texts the pin crosses, each with its fill class: drawn after the pin (the texts are a
   * layer above every mark, so a chip drawn before the pin left its stem across the words; DESIGN §4.7 rule 3), and
   * the caution wash laid back over it where a band covers it (`wash`, IN-river §11.2).
   */
  chips: { box: Box; cls: string; wash: Box[] }[]
  /** Marks drawn over the chips: a relation glyph or a rail's ring the pin crosses, on its own chip, over its stem. */
  late: (() => void)[]
  fmt: RiverFmt
  input: RiverInput
  /** How far the bottom axis moves down: the opt-in section's height (IN-river §11.3). */
  dy: number
}

const xOf = (c: Ctx, t: number): number => timeX(c.tf, t)

/** The least clear space (px) between a caution band's dotted end and a label's box: nearer, the end cuts the label (IN-river §11.2). */
export const CUT_CLEAR = 2

/** A row's caution bands as a chip reads them (IN-river §11.2): the intervals' x and the wash's top and foot. */
interface WashBand {
  iv: readonly (readonly [number, number])[]
  y0: number
  y1: number
}

/**
 * A text centred on `yc`, its box kept for the hatch. A text the pin crosses, or one a caution band's end would cut
 * (`cut`, the ends' x; IN-river §11.2), carries a knock-out chip (`ko` its fill class) that those strokes pass beneath;
 * where a band of its row (`wash`) covers the chip, the wash is laid back over it, so the words read on the wash.
 */
function txt(c: Ctx, id: string, x: number, yc: number, text: string, f: Font, cls: string, o: { anchor?: 'start' | 'middle' | 'end'; title?: string; data?: Record<string, string | number>; ko?: string; cut?: readonly number[]; wash?: WashBand } = {}): SceneText {
  const y = base(yc, f.size)
  const w = c.sb.measure(text, f.size, f.weight)
  const anchor = o.anchor ?? 'start'
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
  let chip: Box | undefined
  if (o.ko) {
    const k = c.pin ? pinChipBox(c.pin, x0, y, w, f.size) : null
    // an end's 1 px stroke within CUT_CLEAR of the words cuts them: the chip covers that stroke whole (x ± 1), so a
    // dotted end never stands against a glyph (at 0.5 to 1 px it read as part of the letter)
    const ends = (o.cut ?? []).filter((e) => e + 0.5 > x0 - CUT_CLEAR && e - 0.5 < x0 + w + CUT_CLEAR)
    const cut = ends.length > 0
    if (k || cut) {
      const y0 = y - ASCENT * f.size
      const y1 = y + DESCENT * f.size
      const wb = o.wash
      const washOver = (k0: Box): Box[] => (wb ? wb.iv.map(([a, b]) => ({ x0: Math.max(a, k0.x0), y0: Math.max(wb.y0, k0.y0), x1: Math.min(b, k0.x1), y1: Math.min(wb.y1, k0.y1) })).filter((q) => q.x1 > q.x0 && q.y1 > q.y0) : [])
      // the pin's chip and an end's chip are two rects: the pin's stands as it stood when the caution bands land and an
      // end comes to cut the words (R-R: nothing that stood moves as a series lands; one chip grown to hold both moved)
      const pinChip = k ? { x0: k[0], y0: Math.min(k[1], y0), x1: k[2], y1: Math.max(k[3], y1) } : null
      const cutChip = cut ? { x0: Math.min(x0 - 1, ...ends.map((e) => e - 1)), y0, x1: Math.max(x0 + w + 1, ...ends.map((e) => e + 1)), y1 } : null
      if (pinChip) c.chips.push({ box: pinChip, cls: `inst-ko ${o.ko}`, wash: washOver(pinChip) })
      if (cutChip) {
        c.chips.push({ box: cutChip, cls: `inst-ko ${o.ko} br-lab-ko`, wash: washOver(cutChip) })
        c.sb.count('labelChips')
      }
      chip = cutChip ?? pinChip ?? undefined
    }
  }
  const t = c.sb.text({ id, x, y, text, size: f.size, weight: f.weight as 400 | 500 | 600, cls, anchor, ...(o.title !== undefined ? { title: o.title } : {}), ...(o.data ? { data: o.data } : {}), ...(chip ? { chip } : {}) })
  c.boxes.push(t.box)
  return t
}

/** Whether a box [a, b] (x) stays clear of the pin by `pad`. */
const clearOfPin = (c: Ctx, a: number, b: number, pad = PIN.head / 2 + 2): boolean => !c.pin || b + pad <= c.pin.x || a - pad >= c.pin.x

/** The river at rest for its data and window. */
export function riverBase(input: RiverInput, measure: MeasureFn): Scene {
  const n = input.opt.length
  const sb = new SceneBuilder(input.w, riverH(n), measure)
  const tf = frameOf(input.w, input.win)
  sb.frame('time', { kind: 'time', f: tf })
  const X1 = input.w
  const px = input.instant >= input.win.start && input.instant <= input.win.end ? timeX(tf, input.instant) : null
  // the pin's stem runs to the Śani lane, or through the opt-in blocks to the last one's AD row
  const pinEnd = n ? optTop(n - 1) + OPT_ROW_Y[1] + ROW_H : G.lanes[1][1] + G.TBy + G.TB
  const pin = px === null ? null : { ...nowPin(px, G.rows[0], pinEnd), x: px }
  const c: Ctx = { sb, tf, X1, pin, boxes: [], chips: [], late: [], fmt: input.fmt, input, dy: optDy(n) }
  const vim = [vimRow(c, 0), vimRow(c, 1), vimRow(c, 2)]
  const opt = input.opt.flatMap((b, k) => optRows(c, b, k))
  for (const r of vim) drawRow(c, r)
  for (const r of opt) drawRow(c, r)
  for (const r of vim) drawBodies(c, r)
  for (const r of opt) drawBodies(c, r)
  if (n) sb.line('static', [G.x0, OPT_RULE_Y], [X1, OPT_RULE_Y], 'br-cap-r')
  input.opt.forEach((b, k) => optHead(c, b, k))
  relationStrip(c)
  stackRow(c)
  captionBand(c)
  laneRows(c)
  bracketRow(c)
  topAxis(c)
  bottomAxis(c)
  promiseCard(c)
  // before birth: the hatch over the rows and the lanes (the transits are computed from birth), clear of every text
  const xB = Math.min(X1, xOf(c, input.birth))
  if (xB > G.x0) {
    sb.hatch('static', { x0: G.x0, y0: G.rows[0], x1: xB, y1: G.rows[2] + ROW_H }, c.boxes)
    for (const [, ty] of G.lanes) sb.hatch('static', { x0: G.x0, y0: ty, x1: xB, y1: ty + G.TBy + G.TB }, c.boxes)
    for (let k = 0; k < n; k++) sb.hatch('static', { x0: G.x0, y0: optTop(k) + OPT_ROW_Y[0], x1: xB, y1: optTop(k) + OPT_ROW_Y[1] + ROW_H }, c.boxes)
  }
  // past the transits' reach (120 years after birth): the lanes and the bracket hatched, never read as empty
  const xT = Math.max(G.x0, xOf(c, input.transitsTo))
  if (xT < X1) {
    for (const [, ty] of G.lanes) sb.hatch('static', { x0: xT, y0: ty, x1: X1, y1: ty + G.TBy + G.TB }, c.boxes)
    sb.hatch('static', { x0: xT, y0: G.brY - 5, x1: X1, y1: G.brY + 1 }, c.boxes)
    sb.count('beyondTransits')
  }
  if (pin) {
    const top = G.rows[0] - PIN.over
    const stem = { x0: pin.x0, x1: pin.x1, y0: top, y1: pinEnd + PIN.over }
    const head = { x0: pin.x - PIN.head / 2, x1: pin.x + PIN.head / 2, y0: top, y1: top + PIN.headH }
    sb.pin('static', pin.d, stem, head, 'inst-now')
    sb.count('nowMarks')
  }
  // the knock-out chips, over the pin's stem and the caution bands' ends, each with the wash laid back where a band
  // covers it (IN-river §11.2)
  for (const k of c.chips) {
    sb.rect('static', k.box.x0, k.box.y0, k.box.x1 - k.box.x0, k.box.y1 - k.box.y0, k.cls)
    for (const w of k.wash) sb.rect('static', w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0, 'br-ko-w')
  }
  for (const f of c.late) f()
  // the roving targets: each row's field not on its midline (a click reads the period under the pointer; a pending PD
  // row's field keeps the focus that stands on it), the opt-in rows' too (ruling C45: their periods are selectable as
  // the main rows' are), and the pointer
  for (let lvl = 0; lvl < 3; lvl++) {
    if (input.rungs[lvl] === 'mid') continue
    sb.hit(`row-${lvl}`, { x0: G.x0, y0: G.rows[lvl]!, x1: X1, y1: G.rows[lvl]! + ROW_H }, `${LEVELS[lvl]} row`, { lvl })
  }
  input.opt.forEach((b, k) => {
    for (const lvl of [0, 1] as const) {
      if (b.rungs[lvl] === 'mid') continue
      const y0 = optTop(k) + OPT_ROW_Y[lvl]
      sb.hit(optRowKey(b.sys, lvl), { x0: G.x0, y0, x1: X1, y1: y0 + ROW_H }, `${b.name} ${LEVELS[lvl]} row`, { lvl, sys: b.sys })
    }
  })
  return sb.build()
}

// ---------------------------------------------------------------------------------------------- the rows

/** A period as a row draws it (the Viṃśottarī rows' `RPeriod`, the opt-in rows' `OPeriod`). */
interface Seg {
  id: string
  s: number
  e: number
  alt: boolean
}

/** A row as drawRow and drawBodies draw it: a Viṃśottarī row or an opt-in row (IN-river §11.3). */
interface RowSpec<P extends Seg> {
  y: number
  keyId: string
  key: string
  keyTitle: string
  rung: RowRung
  /** The row's periods (null: the PD row's, pending). */
  level: readonly P[] | null
  /** The segment's data (its id, level and key; an opt-in row's system). */
  data: (p: P) => Record<string, string | number>
  /** Each period's link (null while DA1 is pending). */
  link: ((p: P) => Link) | null
  open: (p: P) => boolean
  label: (p: P) => string
  /** Writes the tree's Link cell on each segment (`data-cell`, T-EQ): the Viṃśottarī rows only. */
  cell: boolean
  /** The row's segment count's name (`segMD`; an opt-in row's `segyoginiMD`). */
  count: string
  /** The row's caution bands (DA2), or null (none asked, or pending). */
  bands: RowBands | null
  /** Every period of the row depends on the birth time (Cara under a Lagna not stable within ±U): each label gets the Varies rule. */
  varies: boolean
}

/** An opt-in block (IN-river §11.3): the system's MD and AD rows, its name and reading in the card column. */
export interface OptBlock {
  sys: string
  name: string
  /** Its reading, one or two lines under its name (`by her graha`; `by its lord`, `applies`). */
  reading: readonly string[]
  readingTitle: string
  /** Lines in --caution under the reading (`no caution bands`; Cara's `depends on birth time within ±5 min`), each titled why. */
  notes: readonly { text: string; title: string }[]
  /** Every period of the block depends on the birth time (`charaVaries`): its labels carry the Varies rule. */
  varies: boolean
  /**
   * The reading line the birth time can change (Aṣṭottarī's applicability, `useAshtottariSpread`), its index: `open`,
   * drawn with the Varies rule (its title the reading's, which says why); `pending`, its words drawn and its rule held
   * in the scene's `applPending` region while the engine's reads are on their way. Null for every other block.
   */
  vary: { line: number; state: 'open' | 'pending' } | null
  rows: readonly [readonly OPeriod[], readonly OPeriod[]]
  rungs: readonly [RowRung, RowRung]
  link: ((p: OPeriod) => Link) | null
  open: (p: OPeriod) => boolean
  label: (p: OPeriod) => string
  title: (p: OPeriod) => string
  bands: readonly [RowBands | null, RowBands | null]
}

/** An opt-in row's hit key (`row-yogini-0`): a row's hit as the Viṃśottarī rows' (`row-0`), its system named. */
export const optRowKey = (sys: string, lvl: 0 | 1): string => `row-${sys}-${lvl}`
/** A row's hit key: a Viṃśottarī row's (`row-1`, its level) or an opt-in row's (`row-yogini-0`, its system and level). */
export const ROW_KEY = /^row-(?:([a-z]+)-)?([0-2])$/

/**
 * The plot's pointer title over a row (C43, as the Sandhi Ladder's `stretchTitleAt`, C36): the words of the period
 * under the pointer at `t`, the title a segment carried as a `<title>` (a Viṃśottarī row's `segTitle`, an opt-in
 * block's `title`), then, over a caution band drawn on the row, a line break and the band's words (IN-river §11.2,
 * C97): one node for the drawing. Null off a row, on a row on its midline, and where neither a period nor a band is.
 */
export function rowTitleAt(input: Pick<RiverInput, 'rows' | 'rungs' | 'opt' | 'fmt' | 'bands'>, key: string, t: number): string | null {
  const m = ROW_KEY.exec(key)
  if (!m) return null
  const lvl = Number(m[2])
  const said = (seg: string | null, bands: RowBands | null | undefined): string | null => {
    const iv = bands?.mode === 'each' ? bands.iv.find(([a, b]) => a <= t && t <= b) : undefined
    const band = iv ? bands!.title(iv[0], iv[1]) : null
    return seg !== null && band !== null ? `${seg}\n${band}` : (seg ?? band)
  }
  if (m[1] === undefined) {
    const level = input.rows[lvl as 0 | 1 | 2]
    if (!level || input.rungs[lvl as 0 | 1 | 2] === 'mid') return null
    const p = atTime(level, t)
    return said(p ? input.fmt.segTitle(p) : null, input.bands[lvl as 0 | 1 | 2])
  }
  const b = input.opt.find((q) => q.sys === m[1])
  if (!b || lvl >= 2 || b.rungs[lvl as 0 | 1] === 'mid') return null
  const p = atTime(b.rows[lvl as 0 | 1], t)
  return said(p ? b.title(p) : null, b.bands[lvl as 0 | 1])
}

/** The Viṃśottarī row of a level. */
function vimRow(c: Ctx, lvl: 0 | 1 | 2): RowSpec<RPeriod> {
  const { input } = c
  return {
    y: G.rows[lvl],
    keyId: `key-${lvl}`,
    key: LEVELS[lvl],
    keyTitle: LEVEL_IAST[lvl],
    rung: input.rungs[lvl],
    level: input.rows[lvl],
    data: (p) => ({ id: p.id, lvl, key: p.key }),
    link: input.linkOf ? (p) => input.linkOf!(p.key) : null,
    open: (p) => input.open(p.key),
    label: (p) => c.fmt.key(p.key),
    cell: true,
    count: `seg${LEVELS[lvl]}`,
    bands: input.bands[lvl] ?? null,
    varies: input.vimVaries === true,
  }
}

/** The rows of an opt-in block (`k`, its index among those shown): its MD row at the block's top + 2, its AD row at + 42. */
function optRows(c: Ctx, b: OptBlock, k: number): [RowSpec<OPeriod>, RowSpec<OPeriod>] {
  const top = optTop(k)
  const row = (lvl: 0 | 1): RowSpec<OPeriod> => ({
    y: top + OPT_ROW_Y[lvl],
    keyId: `key-${b.sys}-${lvl}`,
    key: LEVELS[lvl],
    keyTitle: `${b.name} ${LEVEL_IAST[lvl].toLowerCase()}`,
    rung: b.rungs[lvl],
    level: b.rows[lvl],
    data: (p) => ({ id: p.id, lvl, sys: b.sys, key: String(p.key) }),
    link: b.link,
    open: b.open,
    label: b.label,
    cell: false,
    count: `seg${b.sys}${LEVELS[lvl]}`,
    bands: b.bands[lvl],
    varies: b.varies,
  })
  return [row(0), row(1)]
}

function drawRow<P extends Seg>(c: Ctx, r: RowSpec<P>): void {
  const { sb, input } = c
  const y = r.y
  const rung = r.rung
  const level = r.level
  const rowMode = r.bands?.mode === 'row'
  // in row mode (its `±` and figure drawn: a row with its periods) the key turns --caution, `±` after it (IN-river §11.2)
  txt(c, r.keyId, G.keyX, y + 11, r.key, F.key, rowMode && rung !== 'mid' && !!level ? 'br-k br-cau' : 'br-k', { title: r.keyTitle })
  // the outline's right stroke kept inside W (centred 0.5 px in): a scrolling drawing's box clips at W, which took the
  // outer half of a stroke centred on it (IN-river §11.3 Height)
  const outline = (): void => sb.rect('static', G.x0, y, c.X1 - 0.5 - G.x0, G.LB, 'inst-lane', { stroked: true })
  // a row on its midline reads no period (the PD row then asks for none); a pending row's box is held empty in its outline
  if (rung !== 'mid' && !level) {
    outline()
    return
  }
  if (rung === 'mid') {
    sb.rect('static', G.x0, y, c.X1 - G.x0, G.LB, 'inst-seg-b')
    const xB = Math.max(G.x0, Math.min(c.X1, xOf(c, input.birth)))
    let x = xB + 6
    const words = [BELOW_RESOLUTION, BELOW_RESOLUTION_SHORT].find((w) => x + sb.measure(w, LANE_DATE.size, 400) + LABEL_TAIL_PX <= c.X1 - 4)
    const avoid: Box[] = []
    if (words !== undefined) {
      const tw = sb.measure(words, LANE_DATE.size, 400)
      if (c.pin && !clearOfPin(c, x, x + tw)) x = c.pin.x + PIN.head / 2 + 6
      if (x + tw <= c.X1 - 4) {
        const t = txt(c, `mid-${r.keyId.slice(4)}`, x, y + 11, words, F.date, 'inst-mid-t')
        avoid.push(grow(t.box, 3))
      }
    }
    if (c.pin) avoid.push({ x0: c.pin.x - 4, y0: y, x1: c.pin.x + 4, y1: y + G.LB })
    for (const [p0, p1] of strokePieces([G.x0 + 1, y + 11], [c.X1 - 1, y + 11], avoid)) sb.line('static', p0, p1, 'inst-mid', words === undefined ? { title: BELOW_RESOLUTION } : {})
    sb.count('laneMidlines')
    sb.count(r.count, 0)
    outline()
    return
  }
  const segs = inWindow(level!, input.win)
  for (const p of segs) {
    const xa = xOf(c, Math.max(p.s, input.win.start))
    const xe = xOf(c, Math.min(p.e, input.win.end))
    const l = r.link ? r.link(p) : null
    const before = p.e <= input.birth
    const data: Record<string, string | number> = { ...r.data(p), link: before ? 'before' : l ? (l.tier ?? 'none') : 'pending' }
    if (l && !before) {
      data.why = l.why ?? ''
      data.rail = l.rail ?? ''
      // the words the tree's Link column and the inspector write for it (T-EQ), and whether they mark it Varies
      if (r.cell) data.cell = linkCell(l, input.x)
      if (r.open(p)) data.open = 1
    }
    // no `<title>` per segment: the row's hit lies over it, and the plot's pointer title carries its words (`rowTitleAt`, C43)
    sb.rect('static', xa, y, xe - xa, G.LB, p.alt ? 'inst-seg-b' : 'inst-seg-a', { data, ...(p.s >= input.win.start ? { frame: { name: 'time', v: p.s } } : {}) })
  }
  sb.count(r.count, segs.length)
  // the caution bands (DA2, IN-river §11.2): the union of the boundaries' pieces over the label band, under the
  // boundaries and the labels, each end a dotted --caution line where the interval is 3 px wide or more
  const edges: number[] = []
  const washIv: [number, number][] = []
  if (r.bands && r.bands.mode === 'each') {
    for (const [a, b] of r.bands.iv) {
      const xa = xOf(c, a)
      const xb = xOf(c, b)
      // no `<title>` on the wash or its ends: the row's hit lies over them, and the plot's pointer title carries the
      // band's words (`rowTitleAt`, C97, C43)
      sb.rect('static', xa, y + 0.5, xb - xa, G.LB - 1, 'br-cau-w', { data: { band: r.keyId, a, b }, ...(a > input.win.start ? { frame: { name: 'time', v: a } } : {}) })
      if (xb - xa >= 3) {
        if (a > input.win.start) sb.line('static', [xa, y + 0.5], [xa, y + G.LB - 0.5], 'br-cau-e', { frame: { name: 'time', v: a }, beneathChips: true })
        if (b < input.win.end) sb.line('static', [xb, y + 0.5], [xb, y + G.LB - 0.5], 'br-cau-e', { frame: { name: 'time', v: b }, beneathChips: true })
      }
      edges.push(xa, xb)
      washIv.push([xa, xb])
      sb.count('bands')
    }
  }
  // boundaries inside the window (each at its engine instant, T-TIME); ≥ 3 px apart; as one path at every rung, each
  // boundary a piece with its instant (C43; a labelled row's too, C97: fewer nodes per block)
  const fu = bodySink(c, true)
  let last = -Infinity
  for (const p of segs) {
    if (p.s <= input.win.start || p.s >= input.win.end) continue
    const x = xOf(c, p.s)
    if (x - last < 3) continue
    last = x
    fu.line([x, y], [x, y + G.LB], 'inst-fu', undefined, p.s)
  }
  fu.flush()
  outline()
  // the period at the view instant: a 1 px accent outline inside its segment, after the lane's outline (DESIGN §4.7,
  // as the Periods lanes' `.cur-o`); the pin, drawn later, overhangs it
  const run = atTime(segs, input.instant)
  if (run) {
    const xa = xOf(c, Math.max(run.s, input.win.start))
    const xe = xOf(c, Math.min(run.e, input.win.end))
    if (xe - xa >= 3) sb.rect('static', xa + 0.5, y + 0.5, xe - xa - 1, G.LB - 1, 'br-cur-o', { stroked: true, data: { cur: String(r.data(run).id) } })
  }
  // row mode: the intervals are not drawn; the key says `±` and the widest shift in whole days under it, in --caution,
  // ending NOTE_CLEAR before the row's left edge, where its focus ring runs
  if (rowMode && r.bands) {
    txt(c, `${r.keyId}-pm`, G.x0 - NOTE_CLEAR, y + 11, '±', F.key, 'br-k br-cau', { anchor: 'end', title: r.bands.rowTitle, data: { gpm: r.keyId } })
    txt(c, `${r.keyId}-gn`, G.x0 - NOTE_CLEAR, y + G.LB + G.PZ / 2, c.fmt.num(r.bands.widest), F.date, 'br-cau-n', { anchor: 'end', title: r.bands.rowTitle, data: { gnote: r.keyId } })
    sb.count('rowNotes')
  }
  if (rung !== 'label') return
  // the bands as a label's chip reads them: the wash laid back over the chip where an interval covers it
  const wash: WashBand = { iv: washIv, y0: y + 0.5, y1: y + G.LB - 0.5 }
  // labels: key + yyyy-mm on one line → key → fill only (A1); a period before birth has none (the tree names it)
  for (const p of segs) {
    if (p.e <= input.birth) continue
    const xs = xOf(c, Math.max(p.s, input.win.start, input.birth)) + LABEL_LEAD_PX
    const xe = xOf(c, Math.min(p.e, input.win.end))
    const room = xe - xs - LABEL_TAIL_PX
    const k = r.label(p)
    const kw = sb.measure(k, LANE_KEY.size, LANE_KEY.weight)
    const d = c.fmt.ym(p.s)
    const gap = 3
    const dw = sb.measure(d, LANE_DATE.size, LANE_DATE.weight)
    const both = p.s >= input.birth && room >= kw + gap + dw
    if (!both && room < kw) {
      sb.count('fillOnly')
      continue
    }
    const ko = p.alt ? 'inst-seg-b' : 'inst-seg-a'
    const dd = r.data(p)
    const ld = { id: p.id, lvl: Number(dd.lvl), ...(dd.sys !== undefined ? { sys: dd.sys } : {}) }
    // its ink by its time, as the Periods lanes' keys (`.tl .seg-t`): run (`br-past`), at the view instant (`br-cur`), to come
    const when = p.e <= input.instant ? ' br-past' : p.s <= input.instant ? ' br-cur' : ''
    const placed: Box[] = [txt(c, `lab-${p.id}`, xs, y + 11, k, F.key, `inst-lane-key br-lab${when}`, { data: ld, ko, cut: edges, wash }).box]
    sb.count('labels')
    let end = xs + kw
    // a start a picked seed's span moves (IN-river §8): its date in the Varies mark, the months it can fall between in
    // its title
    const dv = both && r.cell ? c.fmt.startVaries(p.s) : null
    if (both) {
      const t = txt(c, `dat-${p.id}`, xs + kw + gap, y + 11, d, F.date, dv ? 'inst-lane-date vy' : 'inst-lane-date', { data: ld, ko, cut: edges, wash, ...(dv ? { title: dv } : {}) }).box
      placed.push(t)
      // its own Varies rule, under the date alone (the key is certain)
      if (dv && !r.varies) sb.line('static', [t.x0, t.y1 + 0.5], [t.x1, t.y1 + 0.5], 'br-vy', { data: { vy: `dat-${p.id}` } })
      end += gap + dw
    }
    // a period the birth time can change whole (Cara under a Lagna not stable within ±U): the shared Varies rule under
    // its key and date (W16, R-K), clear of their descenders (the label band holds it: 22 px)
    if (r.varies) {
      const vy = Math.max(...placed.map((q) => q.y1)) + 0.5
      sb.line('static', [xs, vy], [end, vy], 'br-vy', { data: { vy: `lab-${p.id}` } })
    }
    // the rail's lordship after the label where it fits (`L8 from 10`, R-P)
    const l = r.link?.(p)
    if (l?.rail) {
      const s = c.fmt.num(railNote(l.rail, input.x))
      const sw = sb.measure(s, LANE_DATE.size, 400)
      if (end + gap + sw <= xe - LABEL_TAIL_PX) placed.push(txt(c, `rl-${p.id}`, end + gap, y + 11, s, F.date, 'inst-lane-date br-rl', { data: ld, ko, cut: edges, wash }).box)
    }
  }
}

/** Runs of equal value over touching pieces. */
function runs<T>(items: readonly { xa: number; xe: number; v: T | null }[]): { v: T; xa: number; xe: number }[] {
  const out: { v: T; xa: number; xe: number }[] = []
  for (const it of items) {
    if (it.v === null) continue
    const l = out[out.length - 1]
    if (l && l.v === it.v && Math.abs(l.xe - it.xa) < 1e-9) l.xe = it.xe
    else out.push({ v: it.v, xa: it.xa, xe: it.xe })
  }
  return out
}

/**
 * A row's link bodies: tier runs at the promise zone's full height, the rail under them; a lord's whose link the birth
 * time can change (`r.open`) perforated (solid) or dotted (its tint's rule and its rail), and only those (W8).
 */
function drawBodies<P extends Seg>(c: Ctx, r: RowSpec<P>): void {
  const { sb, input } = c
  const level = r.level
  const linkOf = r.link
  if (!level || !linkOf || r.rung === 'mid') return
  const y = r.y + G.LB
  const items: { xa: number; xe: number; tier: Link['tier']; rail: Link['rail']; qual: Link['qual']; occ: boolean; rul: boolean; open: boolean }[] = []
  let solid = 0
  for (const p of inWindow(level, input.win)) {
    if (p.e <= input.birth) continue
    const xa = xOf(c, Math.max(p.s, input.win.start, input.birth))
    const xe = xOf(c, Math.min(p.e, input.win.end))
    if (xe <= xa) continue
    const l = linkOf(p)
    const ins = xe - xa >= 6 ? 1 : 0
    if (l.tier === 'solid') solid++
    items.push({ xa: xa + ins, xe: xe - ins, tier: l.tier, rail: l.rail, qual: l.qual, occ: l.occupies, rul: l.rules, open: r.open(p) })
  }
  // a fill row's bodies, one path per class and data (C43); a labelled row's, a mark per run
  const out = bodySink(c, r.rung === 'fill')
  // a run is one tier and one openness (a key of both), so an open lord's body never dots its certain neighbour's
  const key = <T>(v: T | null, open: boolean): string | null => (v === null ? null : `${String(v)}|${open ? 1 : 0}`)
  for (const q of runs(items.map((i) => ({ xa: i.xa, xe: i.xe, v: key(i.tier, i.open) })))) {
    if (q.xe - q.xa < 1) continue
    const [tier, open] = q.v.split('|')
    const dotted = open === '1'
    if (tier === 'solid') {
      out.rect(q.xa, y, q.xe - q.xa, G.PZ, `br-ls ${LINK_BODY}`, dotted ? { open: 1 } : undefined)
      if (dotted && q.xe - q.xa >= 4) out.line([q.xa + 1.5, y + G.PZ / 2], [q.xe - 1.5, y + G.PZ / 2], `br-perf ${LINK_BODY}`)
    } else {
      out.rect(q.xa, y, q.xe - q.xa, G.PZ, `br-lt ${LINK_BODY}`, dotted ? { open: 1 } : undefined)
      if (!dotted) out.rect(q.xa, y, q.xe - q.xa, 1, `br-ltr ${LINK_BODY}`)
      else out.line([q.xa, y + 0.75], [Math.max(q.xa + 0.001, q.xe), y + 0.75], `br-dot ${LINK_BODY}`)
    }
  }
  // the rail: a run is one lordship, one qualifier and its reading (C5, C31, C54) and one openness; a qualified or open rail
  // is dotted (§1.13 conditional), a qualified one with its ring at the run's start, titled its words and reading (on a
  // fill row the ring alone keeps the title: the rail is a piece of its path, and the pointer title says the period's
  // link with its rail, C43)
  const ry = y + G.PZ + G.RG
  const railKey = (i: (typeof items)[number]): string | null => (i.rail === null ? null : `${i.rail}|${i.qual ?? ''}|${i.qual && i.occ ? 1 : 0}|${i.qual && i.rul ? 1 : 0}|${i.open ? 1 : 0}`)
  const rings: (() => void)[] = []
  for (const q of runs(items.map((i) => ({ xa: i.xa, xe: i.xe, v: railKey(i) })))) {
    if (q.xe - q.xa < 4) continue
    const [rs, qs, occ, rul, open] = q.v.split('|')
    const rail = Number(rs) as 6 | 8 | 12
    const qual = (qs || null) as Qual | null
    const data = { rail, ...(qual ? { qual } : {}) }
    const facts = { qual, occupies: occ === '1', rules: rul === '1', rail }
    const title = qual ? c.fmt.num(withReading(`The lord ${railSay(rail, input.x, facts)}`, facts)) : undefined
    // a qualified run's dots from past its ring (`qualRun`), an open one's from its start
    const dq = qual ? qualRun(q.xa, q.xe) : { ring: false, d0: q.xa + RAIL_DOT_R, d1: q.xe - RAIL_DOT_R }
    if (open !== '1' && !qual) out.rect(q.xa, ry, q.xe - q.xa, G.RH, `br-lr ${LINK_BODY}`, data)
    else out.line([dq.d0, ry + G.RH / 2], [dq.d1, ry + G.RH / 2], `br-dot br-dot-r ${LINK_BODY}`, data, undefined, title)
    if (qual && dq.ring) {
      // over its rail: drawn after the row's paths; a ring the pin's stem crosses stands on a knock-out chip over the
      // stem, as a relation glyph does (DESIGN §4.7 rule 3; the stem half covered a ring at a PD start under the view
      // instant, S18 port-C review 1 item 23)
      const cx = q.xa + QUAL_R + 0.5
      const cy = ry + G.RH / 2
      const ring = (): void => sb.circle('static', cx, cy, QUAL_R, `${QUAL_CLS[qual]} ${LINK_BODY}`, { stroked: true, data, title: title! })
      const e = QUAL_R + 1.5
      const pin = c.pin
      if (pin && cx + e > pin.x0 && cx - e < pin.x1) {
        c.chips.push({ box: { x0: cx - e, y0: cy - e, x1: cx + e, y1: cy + e }, cls: 'inst-ko br-lq-ko', wash: [] })
        sb.count('qualChips')
        c.late.push(ring)
      } else rings.push(ring)
      sb.count('qualMarks')
    }
    sb.count('rails')
  }
  out.flush()
  for (const ring of rings) ring()
  sb.count('solid', solid)
}

/**
 * Where a row's boundaries or link bodies go: a mark each on a labelled row; on a fill row one path per class and data,
 * each mark a piece of it (a rect a closed piece, a line an open one; a boundary's instant kept on its piece's frame),
 * in the order each path's first piece came, with no `<title>` (C43: at the whole life the three opt-in rows' fill rows
 * drew 3,476 nodes at 904 px, against the kit's 2,500).
 */
function bodySink(c: Ctx, merge: boolean): {
  rect: (x: number, y: number, w: number, h: number, cls: string, data?: Data) => void
  line: (p0: Pt, p1: Pt, cls: string, data?: Data, v?: number, title?: string) => void
  flush: () => void
} {
  const { sb } = c
  const paths = new Map<string, { cls: string; data?: Data; closed: boolean; pieces: Pt[][]; vs: number[] }>()
  const piece = (cls: string, data: Data | undefined, closed: boolean, pts: Pt[], v?: number): void => {
    const k = `${cls}|${closed ? 1 : 0}|${data ? JSON.stringify(data) : ''}`
    let g = paths.get(k)
    if (!g) paths.set(k, (g = { cls, closed, pieces: [], vs: [], ...(data ? { data } : {}) }))
    g.pieces.push(pts)
    if (v !== undefined) g.vs.push(v)
  }
  return {
    rect: (x, y, w, h, cls, data) => {
      if (merge)
        piece(cls, data, true, [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ])
      else sb.rect('static', x, y, w, h, cls, data ? { data } : {})
    },
    line: (p0, p1, cls, data, v, title) => {
      if (merge) piece(cls, data, false, [p0, p1], v)
      else sb.line('static', p0, p1, cls, { ...(data ? { data } : {}), ...(v !== undefined ? { frame: { name: 'time', v } } : {}), ...(title ? { title } : {}) })
    },
    flush: () => {
      for (const g of paths.values()) {
        const frame = g.vs.length === g.pieces.length ? { frame: { name: 'time', path: g.vs.map((v) => [{ v }, { v }]) } } : {}
        sb.path('static', g.pieces, g.cls, { closed: g.closed, stroked: !g.closed, ...(g.data ? { data: g.data } : {}), ...frame })
      }
      paths.clear()
    },
  }
}

/** An opt-in block's name and reading in the card column, level with its MD row (IN-river §11.3). */
function optHead(c: Ctx, b: OptBlock, k: number): void {
  const y = optTop(k) + OPT_ROW_Y[0]
  txt(c, `opt-${b.sys}`, 0, y + 11, b.name, F.pcT, 'br-pc-t br-opt-t', { title: b.readingTitle, data: { opt: b.sys } })
  b.reading.forEach((r, i) => {
    const t = txt(c, `opt-${b.sys}-r${i}`, 0, y + 26 + 14 * i, r, F.pcN, 'br-pc-n', { title: b.readingTitle })
    if (b.vary?.line !== i) return
    // a reading the birth time can change: the shared Varies rule under its words (W16), or its place held while pending
    if (b.vary.state === 'open') c.sb.line('static', [t.box.x0, t.y + VY_DROP], [t.box.x1, t.y + VY_DROP], 'br-vy', { data: { vy: t.id } })
    else c.sb.region('applPending', { x0: t.box.x0, y0: t.box.y0, x1: t.box.x1, y1: t.y + VY_DROP + 1 })
  })
  b.notes.forEach((n, i) => txt(c, `opt-${b.sys}-n${i}`, 0, y + 26 + 14 * (b.reading.length + i), n.text, F.pcN, 'br-pc-n br-cau', { title: n.title, data: { optnote: b.sys } }))
}

// ---------------------------------------------------------------------------------------------- the relation strip (DA4)

function relationStrip(c: Ctx): void {
  const { sb, input } = c
  const ads = input.rows[1].filter((p) => p.s >= input.win.start && p.s < input.win.end && p.s >= input.birth)
  const xs = ads.map((p) => xOf(c, p.s))
  let gap = Infinity
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, xs[i]! - xs[i - 1]!)
  if (gap < 7 || input.rungs[1] === 'mid') {
    sb.count('relGlyphs', 0)
    return
  }
  const y0 = G.rel + 4
  const y1 = G.rel + 8
  ads.forEach((p, i) => {
    const r = input.relation(p)
    const g = r.glyph
    if (!g) return
    const x = xs[i]!
    // a glyph the pin's stem crosses stands on a knock-out chip over the stem, as a text the pin crosses does (DESIGN
    // §4.7 rule 3): the stem half covered the ▵ at an AD start under the view instant
    const pin = c.pin
    if (pin && x + 3.5 > pin.x0 && x - 3.5 < pin.x1) {
      c.chips.push({ box: { x0: x - 3.5, y0: y0 - 1, x1: x + 3.5, y1: y1 + (r.open ? 3.5 : 1) }, cls: 'inst-ko br-rel-ko', wash: [] })
      sb.count('relChips')
      c.late.push(() => glyph(c, p, r, g, x))
    } else glyph(c, p, r, g, x)
    sb.count('relGlyphs')
  })
}

/** One relation glyph (▾ filled, ▵ outlined) at x, with the Varies rule under it where the count can change. */
function glyph(c: Ctx, p: RPeriod, r: ReturnType<RiverInput['relation']>, g: 'down' | 'up', x: number): void {
  const { sb } = c
  const y0 = G.rel + 4
  const y1 = G.rel + 8
  const data = { id: p.id, n: r.n, m: r.m, glyph: g, ...(r.open ? { open: 1 } : {}) }
  if (g === 'down')
    sb.path(
      'static',
      [
        [
          [x - 2.5, y0],
          [x + 2.5, y0],
          [x, y1],
        ],
      ],
      'br-rel-f',
      { closed: true, stroked: false, title: r.title, data },
    )
  else
    sb.path(
      'static',
      [
        [
          [x - 2.5, y1],
          [x + 2.5, y1],
          [x, y0],
        ],
      ],
      'br-rel-o',
      { closed: true, title: r.title, data },
    )
  // a count either lord's open sign can change: the shared Varies rule (a dotted rule) under the glyph, not colour alone
  if (r.open) {
    sb.line('static', [x - 2.5, y1 + 2.5], [x + 2.5, y1 + 2.5], 'br-rel-v', { title: r.title, data: { id: p.id } })
    sb.count('relOpen')
  }
}

// ---------------------------------------------------------------------------------------------- all three (the stack row)

function stackRow(c: Ctx): void {
  const { sb, input } = c
  const key = txt(c, 'key-stk', G.keyX, G.stkY, c.fmt.num('all 3'), F.key, 'br-k', { title: c.fmt.num(`Where the mahādaśā, antardaśā and pratyantardaśā lords all rule or occupy ${input.x}, from birth`) }).box
  const st = input.stack
  if (!st) return
  const yc = G.stkTop + G.stkH / 2
  let n = 0
  for (const [s0, e0] of st.spans) {
    if (!(e0 > input.win.start && s0 < input.win.end)) continue
    const xa = xOf(c, Math.max(s0, input.win.start))
    let xe = xOf(c, Math.min(e0, input.win.end))
    const minW = xe - xa < 1
    if (minW) xe = xa + 1
    const data = { s: s0, e: e0 }
    const title = st.title(s0, e0)
    const dotted = st.open(s0, e0) && !minW && xe - xa >= 3
    sb.rect('static', xa, yc - 1.5, xe - xa, 3, dotted ? 'br-stk-u' : 'br-stk', { data, title, ...(s0 >= input.win.start ? { frame: { name: 'time', v: s0 } } : {}) })
    if (dotted) sb.line('static', [xa + 1.5, yc], [xe - 1.5, yc], 'br-dot')
    if (!minW) {
      if (s0 >= input.win.start) sb.rect('static', xa, yc - 4, 1, 8, 'br-stk', { frame: { name: 'time', v: s0 } })
      if (e0 <= input.win.end) sb.rect('static', xe - 1, yc - 4, 1, 8, 'br-stk')
    }
    n++
  }
  sb.count('stack', n)
  const q = st.pointer
  if (!q) return
  // its runs: the words, the spread ` ±N d` in --caution (the ±U chip's figure, INSTRUMENTS T1-02), the tail ` ›`; a
  // run's leading space is drawn as one word space between texts, not as ink (the measurer gives an end space no
  // width, and texts stay 1 px apart)
  const m = (t: string): number => sb.measure(t, F.stk.size, F.stk.weight)
  const space = m('0 0') - m('00')
  const parts = q.runs.map((r) => ({ s: r.trimStart(), lead: r.trimStart() !== r ? space : 0 }))
  const ws = parts.map((p) => (p.s ? p.lead + m(p.s) : 0))
  const w = ws[0]! + ws[1]! + ws[2]!
  // its least x: 4 px into life, and 4 px after the row's key `all 3`, whose words can run past the time field's edge
  const lo = Math.max(G.x0, Math.min(c.X1, xOf(c, input.birth)), key.x1) + 4
  let x = q.dir > 0 ? c.X1 - 4 - w : lo
  const hw = PIN.head / 2 + 4
  const clash = (a: number): boolean => !!c.pin && a - 2 < c.pin.x + hw && a + w + 2 > c.pin.x - hw
  if (clash(x)) x = q.dir > 0 ? c.pin!.x - hw - 2 - w : c.pin!.x + hw + 2
  // no room beside the pin and within life: counted, so the card's note and the summary name it (ruling C21)
  if (x < lo || x + w > c.X1 - 2 || clash(x)) {
    sb.count('stkPtrLeft')
    return
  }
  // its date in the Varies mark where a picked seed's span moves the span's start (IN-river §8): greyed, its rule under
  // the date alone, the word before it (`next `, `‹ last `) plain, as a lane label's key stands plain over its date
  const cls = ['br-stk-p', 'br-stk-p br-cau', 'br-stk-p']
  let at = x
  parts.forEach((p, i) => {
    if (!p.s) return
    const o = { title: q.title, data: { ptr: q.dir } }
    const dated = i === 0 && q.dir !== 0 && q.varies ? /^(.*\s)(\S+)$/.exec(p.s) : null
    if (dated) {
      const word = dated[1]!.trimEnd()
      txt(c, 'stk-ptr', at + p.lead, G.stkY, word, F.stk, 'br-stk-p', o)
      const t = txt(c, 'stk-ptr-d', at + p.lead + m(word) + space, G.stkY, dated[2]!, F.stk, 'br-stk-p vy', o).box
      sb.line('static', [t.x0, t.y1 + 0.5], [t.x1, t.y1 + 0.5], 'br-vy', { data: { vy: 'stk-ptr' } })
    } else txt(c, i ? `stk-ptr-${i}` : 'stk-ptr', at + p.lead, G.stkY, p.s, F.stk, q.dir ? cls[i]! : 'br-stk-n', o)
    at += ws[i]!
  })
  if (q.dir) sb.hit('stk-ptr', { x0: x - 2, y0: G.stkTop - 2, x1: x + w + 2, y1: G.stkTop + G.stkH + 2 }, q.title, { ptr: q.dir })
}

// ---------------------------------------------------------------------------------------------- the caption band and the gocara lanes

/**
 * The shared Unverified Badge drawn after the double-transit key (W6, IN-river §1): the component it marks stands beside
 * it (the rule line carries none: the kit draws an unverified tag as its word alone, which after the K. N. Rao tag read
 * as that tag's). Its words 600 in --caution, 4 px in from a --bg-sunken box with a --line-strong outline (controls.css
 * `.badge.badge-unverified`), 6 px after the key's words; `ubW` its width with that gap. Set at the caption band's 10 px
 * with its box 1 px past the words' box (13 px), as the Kakṣyā Field's `kx-ub` is set at its hub line's size: the HTML
 * badge's 10.5 px and 17 px box would fill the 20 px band from its rule to the Guru lane.
 */
const UB = { word: 'Unverified', pad: 4, gap: 6, font: { size: 10, weight: 600 } as Font }
const ubW = (sb: SceneBuilder): number => UB.gap + UB.pad + sb.measure(UB.word, UB.font.size, UB.font.weight) + UB.pad

function captionBand(c: Ctx): void {
  const { sb, input } = c
  sb.line('static', [G.x0, G.capRule], [c.X1, G.capRule], 'br-cap-r')
  const y = G.capT
  const legs = gocaraLegend(input.x).map((l) => l.map(c.fmt.num))
  const rungs: [number, number][] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [3, 2],
  ]
  const clear = (x0: number, w: number): number => (c.pin && x0 - 4 < c.pin.x && c.pin.x < x0 + w + 4 ? c.pin.x + 4 + 4 : x0)
  // the ±U key's forms, widest first (C73): its words, then its short form, then none (named in the note, C21); the
  // Unverified Badge after the double-transit key (`UB`), the card's one mark that the double transit is unverified,
  // gives way last, after the key's every form (counted, so the note and the summary name it: C21)
  const uk = input.uKey ?? null
  const keyed = uk ? [c.fmt.num(uk.text), c.fmt.num(uk.short)] : []
  const tries: { fi: number; form: string | null; ub: boolean }[] = [
    ...keyed.map((form, fi) => ({ fi, form, ub: true })),
    { fi: keyed.length, form: null, ub: true },
    { fi: keyed.length, form: null, ub: false },
  ]
  for (const [ti, { fi, form, ub }] of tries.entries()) {
    // the key's x (its swatch 1 px in, its words 18 px in): its words end at the drawing's edge, else 4 px before the pin
    const kw = form === null ? 0 : 18 + sb.measure(form, F.ax.size, F.ax.weight)
    let kx = c.X1 - kw
    if (form !== null && c.pin && kx + 1 - 4 < c.pin.x && c.pin.x < c.X1 + 4) kx = c.pin.x - 4 - kw
    // the caption and the legend end 2 px inside the edge, or 16 px before the key's swatch
    const room = form === null ? c.X1 - 2 : kx + 1 - 16
    // the caption's last rung (no aspects, so no K. N. Rao) only once the key has taken its short form: the key's
    // full words never cost the caption its aspects
    const nr = fi === 0 && form !== null ? rungs.length - 1 : rungs.length
    for (let ri = 0; ri < nr; ri++) {
      const [ci, li] = rungs[ri]!
      const cap = c.fmt.num(input.caption[Math.min(ci, input.caption.length - 1)]!)
      const plan: { kind: 'cap' | 's' | 'o' | 'b'; x: number; s: string }[] = []
      let x: number = G.x0
      const cw = sb.measure(cap, F.ax.size, F.ax.weight)
      x = clear(x, cw)
      plan.push({ kind: 'cap', x, s: cap })
      x += cw + 16
      const kinds = ['s', 'o', 'b'] as const
      // the legend kept clear of the pin as one group: a key pushed past it alone stood ~90 px from the key before it,
      // the legend's 12 px read as two groups (S18 item 45)
      // the double-transit key's width holds its Unverified Badge
      const lws = legs[li]!.map((s, k) => 14 + 4 + sb.measure(s, F.ax.size, F.ax.weight) + (k === 2 && ub ? ubW(sb) : 0))
      x = clear(x, lws.reduce((a, w) => a + w, 0) + 12 * (lws.length - 1))
      legs[li]!.forEach((s, k) => {
        plan.push({ kind: kinds[k]!, x, s })
        x += lws[k]! + 12
      })
      if (x - 12 > room && (ti < tries.length - 1 || ri < nr - 1)) continue
      for (const it of plan) {
        if (it.kind === 'cap') {
          txt(c, 'cap', it.x, y, it.s, F.ax, 'br-ax br-cap-t', { title: c.fmt.num(`Gocara of ${c.fmt.graha('Ju')} and ${c.fmt.graha('Sa')} to ${input.x}, counted from ${refFrom(input.ref)}: whole sign; the gocara aspects follow K. N. Rao, a modern convention: ${transitAspectWords(c.fmt.graha)}`) })
          continue
        }
        const sx = it.x
        if (it.kind === 's') sb.rect('static', sx + 1, y - 4, 12, 8, 'br-trs')
        else if (it.kind === 'o') sb.rect('static', sx + 1.5, y - 3.5, 11, 7, 'br-tro', { stroked: true })
        else {
          sb.line('static', [sx + 1, y + 3.5], [sx + 13, y + 3.5], 'br-dt')
          sb.line('static', [sx + 1.5, y - 0.5], [sx + 1.5, y + 3.5], 'br-dt')
          sb.line('static', [sx + 12.5, y - 0.5], [sx + 12.5, y + 3.5], 'br-dt')
        }
        const title = it.kind === 's' ? `The graha transits ${input.x}` : it.kind === 'o' ? `The graha aspects ${input.x} from its transit sign (${transitAspectWords(c.fmt.graha)}): a transit aspect, not the daśā rows' tint` : `Double transit: ${c.fmt.graha('Ju')} and ${c.fmt.graha('Sa')} both occupy or aspect ${input.x} (${BOTH_PROVENANCE})`
        const t = txt(c, `leg-${it.kind}`, sx + 18, y, it.s, F.ax, 'br-ax br-cap-t', { title: c.fmt.num(title), data: { leg: it.kind } })
        if (it.kind === 'b' && ub) {
          const title = c.fmt.num(BOTH_UNVERIFIED)
          const w = txt(c, 'leg-ub', t.box.x1 + UB.gap + UB.pad, y, UB.word, UB.font, 'br-ub-t', { title, data: { ub: 'both' } }).box
          sb.rect('static', w.x0 - UB.pad + 0.5, w.y0 - 0.5, w.x1 - w.x0 + 2 * UB.pad - 1, w.y1 - w.y0 + 1, 'br-ub', { stroked: true, title })
        }
      }
      if (!ub) sb.count('ubLeft')
      if (uk && form !== null) {
        // the swatch as a band is drawn (§11.2): a segment chip under the wash, each end a dotted --caution line
        const title = c.fmt.num(uk.title)
        sb.rect('static', kx + 1, y - 4, 12, 8, 'inst-seg-a')
        sb.rect('static', kx + 1, y - 4, 12, 8, 'br-cau-w', { title })
        sb.line('static', [kx + 1.5, y - 4], [kx + 1.5, y + 4], 'br-cau-e')
        sb.line('static', [kx + 12.5, y - 4], [kx + 12.5, y + 4], 'br-cau-e')
        txt(c, 'ukey', kx + 18, y, form, F.ax, 'br-ax br-cap-t', { title, data: { ukey: fi === 0 ? 'full' : 'short' } })
      } else if (uk) sb.count('uKeyLeft')
      return
    }
  }
}

function laneRows(c: Ctx): void {
  const { sb, input } = c
  const holdsBirth = input.win.start < input.birth
  for (const [g, ty] of G.lanes) {
    const yb = ty + G.TBy
    txt(c, `key-${g}`, G.keyX, ty + (G.TBy + G.TB) / 2, c.fmt.key(g), F.key, 'br-k', { title: c.fmt.num(`${c.fmt.graha(g)} in gocara to ${input.x}, counted from ${refFrom(input.ref)}`) })
    sb.line('static', [G.x0, yb + G.TB - 0.5], [c.X1, yb + G.TB - 0.5], 'br-tr-k')
    const spans = input.lanes[g]
    if (!spans) continue
    const inView = spans.filter((q) => q.end > input.win.start && q.start < input.win.end)
    let n = 0
    for (const q of inView) {
      let xa = xOf(c, Math.max(q.start, input.win.start))
      let xe = xOf(c, Math.min(q.end, input.win.end))
      const minW = xe - xa < 1
      if (minW) xe = xa + 1
      xa = Math.max(G.x0, xa)
      const data = { lane: g, kind: q.kind, s: q.start, e: q.end, ...(q.nth !== null ? { nth: q.nth } : {}) }
      const frame = q.start >= input.win.start ? { frame: { name: 'time', v: q.start } } : {}
      if (q.kind === 'occupy') {
        sb.rect('static', xa, yb, xe - xa, G.TB, 'br-trs', { data, title: c.fmt.laneTitle(q), ...frame })
        if (input.xOpen && xe - xa >= 4) sb.line('static', [xa + 1.5, yb + G.TB / 2], [xe - 1.5, yb + G.TB / 2], 'br-perf')
      } else {
        // an outlined bar that runs on past the window keeps its right stroke inside W, as the rows' outlines do, where
        // that leaves its 1 px least width; one that starts within W's last 1.5 px keeps that width (IN-river §11.3)
        const xr = xa <= c.X1 - 1.5 ? Math.min(xe, c.X1 - 0.5) : xe
        sb.rect('static', xa, yb + 0.5, xr - xa, G.TB - 1, input.xOpen ? 'br-tro br-tro-u' : 'br-tro', { stroked: true, data, title: c.fmt.laneTitle(q), ...frame })
      }
      n++
    }
    sb.count(`span${g}`, n)
    // sign labels: a span carries its sign where the label fits inside it; the span at the view instant always does:
    // inside it, else right-aligned to its end, else just clear of the pin (right, then left; IN-river §2)
    const placed: [number, number][] = []
    const free = (a: number, b: number): boolean => a >= G.x0 && b <= c.X1 && placed.every(([p, q]) => b + 4 <= p || a >= q + 4) && clearOfPin(c, a, b, 3)
    const run = inView.find((q) => q.start <= input.instant && input.instant < q.end)
    const order = run ? [run, ...inView.filter((q) => q !== run)] : inView
    for (const q of order) {
      if (q.sign === null) continue
      const lab = c.fmt.signAbbr(q.sign)
      const w = sb.measure(lab, F.tr.size, F.tr.weight)
      const xa = xOf(c, Math.max(q.start, input.win.start, input.birth))
      const xe = xOf(c, Math.min(q.end, input.win.end))
      const fits = xe - xa >= w + 5
      if (!fits && q !== run) continue
      // beside the pin: the stem's clearance (`free`'s 3 px) and 1 px more
      const at = q !== run ? [xa + 3] : [fits ? xa + 3 : null, Math.max(G.x0, Math.min(xe, c.X1) - w), ...(c.pin ? [c.pin.x + 4, c.pin.x - 4 - w] : [])]
      const x = at.find((a): a is number => a !== null && free(a, a + w))
      if (x === undefined) continue
      placed.push([x, x + w])
      txt(c, `tr-${g}-${q.start}`, x, ty + G.TLc, lab, F.tr, 'br-tr-t', { title: c.fmt.laneTitle(q), data: { lane: g } })
    }
    sb.count(`trLabels${g}`, placed.length)
    // an empty lane keeps the window's scope: `no relation to X in view[ after birth]`, else shorter (from birth)
    if (!inView.length && input.win.end > input.birth && input.win.start < input.transitsTo) {
      const x = Math.max(G.x0, xOf(c, Math.max(input.win.start, input.birth))) + 3
      const words = emptyLaneWords(input.x, holdsBirth).map(c.fmt.num).find((s) => {
        const w = sb.measure(s, F.ax.size, F.ax.weight)
        return x + w <= c.X1 - 2 && clearOfPin(c, x, x + w, 3)
      })
      if (words) txt(c, `trn-${g}`, x, ty + G.TLc, words, F.ax, 'br-ax br-tr-n', { title: c.fmt.num(`${c.fmt.graha(g)} in gocara: neither in ${input.x} nor aspecting it in this window${holdsBirth ? ' after birth' : ''} (counted from ${refFrom(input.ref)})`), data: { lane: g } })
    }
  }
}

function bracketRow(c: Ctx): void {
  const { sb, input } = c
  txt(c, 'key-both', G.keyX, G.brY - 2, 'both', F.key, 'br-k', { title: c.fmt.num(`Double transit: ${c.fmt.graha('Ju')} and ${c.fmt.graha('Sa')} both occupy or aspect ${input.x} in gocara, counted from ${refFrom(input.ref)} (${BOTH_PROVENANCE})`) })
  if (!input.bracket) return
  const y = G.brY
  let n = 0
  for (const [s, e] of input.bracket) {
    if (!(e > input.win.start && s < input.win.end)) continue
    const xa = xOf(c, Math.max(s, input.win.start))
    const xe0 = xOf(c, Math.min(e, input.win.end))
    // a span under a pixel is drawn 1 px wide; its end tick then stands for no instant (not framed)
    const xe = Math.max(xe0, xa + 1)
    const cls = input.xOpen ? 'br-dt br-dt-u' : 'br-dt'
    sb.line('static', [xa, y], [xe, y], cls, { data: { s, e }, ...(s >= input.win.start ? { frame: { name: 'time', v: s } } : {}) })
    if (s >= input.win.start) sb.line('static', [xa, y - 4], [xa, y], cls, { frame: { name: 'time', v: s } })
    if (e <= input.win.end) sb.line('static', [xe, y - 4], [xe, y], cls, xe === xe0 ? { frame: { name: 'time', v: e } } : {})
    n++
  }
  sb.count('both', n)
}

// ---------------------------------------------------------------------------------------------- the axes

/** The top axis's band: from the drawing's top to the now pin's (the MD row's top less the pin's overhang). */
export const AXIS_BAND_H = G.rows[0] - PIN.over

/**
 * The top axis's marks and texts (IN-river §11.3 Height): the lines and texts right of the keys' column that start above
 * `AXIS_BAND_H` (the now label, the birth line, the balance and its Varies rule, the scale, the year ticks), which a
 * sticky band keeps in view while the drawing scrolls.
 */
export function axisBand(sc: Scene): { marks: Mark[]; text: SceneText[] } {
  return {
    marks: sc.static.filter((m) => m.t === 'line' && Math.min(m.p0[1], m.p1[1]) < AXIS_BAND_H && Math.min(m.p0[0], m.p1[0]) >= G.keyX),
    text: sc.text.filter((t) => t.box.y0 < AXIS_BAND_H && t.box.x0 >= G.keyX),
  }
}

function topAxis(c: Ctx): void {
  const { sb, input } = c
  const y = G.axT
  const res: [number, number][] = []
  if (c.pin) {
    const w = sb.measure(input.instantLabel, F.axb.size, F.axb.weight)
    const x = Math.max(G.x0 + w / 2, Math.min(c.X1 - w / 2, c.pin.x))
    const t = txt(c, 'now', x, y, input.instantLabel, F.axb, 'br-now-t', { anchor: 'middle' })
    res.push([t.box.x0 - 8, t.box.x1 + 8])
  }
  if (input.birth > input.win.start && input.birth < input.win.end) {
    const bx = xOf(c, input.birth)
    sb.line('static', [bx, 16], [bx, G.rows[0]], 'br-birth', { frame: { name: 'time', v: input.birth } })
    const bal = c.fmt.balance
    if (bal) {
      const w = sb.measure(bal.text, F.ax.size, F.ax.weight)
      const x = bx + 6 + w + 4 <= c.X1 ? bx + 6 : bx - 6 - w >= G.x0 + 4 ? bx - 6 - w : null
      if (x !== null && !res.some((r) => x - 4 < r[1] && x + w + 4 > r[0])) {
        const t = txt(c, 'bal', x, y, bal.text, F.ax, 'br-ax br-bal', { title: bal.title, ...(bal.open ? { data: { open: 1 } } : {}) })
        // a balance the picked seed's span moves: the shared Varies rule under it (R-K, W16)
        if (bal.open) sb.line('static', [t.box.x0, t.y + VY_DROP], [t.box.x1, t.y + VY_DROP], 'br-vy', { data: { vy: 'bal' } })
        res.push([t.box.x0 - 8, t.box.x1 + 8])
      } else sb.count('balLeft')
    }
  }
  {
    // the zoom printed on the axis (INSTRUMENTS §1.2): at the right end, else the left, else the first place clear of
    // the now label and the balance, after the one and then before it; with no place, counted, so the card's note and
    // the summary name it (C21; it was dropped with no word where the now label and the balance held both ends). Clear
    // means 16 px or more from each (8 px each side; an overlap under 1e-6 px is rounding, not an overlap)
    const s = c.fmt.scale
    const w = sb.measure(s, F.ax.size, F.ax.weight)
    const free = (a: number, b: number): boolean => a >= G.x0 && b <= c.X1 && !res.some((r) => Math.min(b + 8, r[1]) - Math.max(a - 8, r[0]) > 1e-6)
    const at = [c.X1 - w, G.x0, ...res.map((r) => r[1] + 8), ...res.map((r) => r[0] - 8 - w)].find((a) => free(a, a + w)) ?? null
    if (at !== null) {
      const t = txt(c, 'scale', at, y, s, F.ax, 'br-ax br-scale', { title: `Scale of this zoom: ${s}` })
      res.push([t.box.x0 - 8, t.box.x1 + 8])
    } else sb.count('scaleLeft')
  }
  let last = -Infinity
  for (const q of c.fmt.ticks(input.win.start, input.win.end, c.tf.W)) {
    const x = xOf(c, q.jd)
    if (c.pin && Math.abs(x - c.pin.x) < PIN.head / 2 + 4) continue
    const w = sb.measure(q.label, F.ax.size, F.ax.weight)
    const a = x - w / 2
    const b = x + w / 2
    if (res.some((r) => a < r[1] && b > r[0])) continue
    sb.line('static', [x, 16], [x, G.rows[0]], 'br-tick', { frame: { name: 'time', v: q.jd } })
    sb.count('ticks')
    if (a < G.x0 || b > c.X1 || a < last + 10) continue
    txt(c, `tk-${q.jd}`, x, y, q.label, F.ax, 'br-ax', { anchor: 'middle' })
    last = b
  }
}

function bottomAxis(c: Ctx): void {
  const { sb, input } = c
  const y = G.axB + c.dy
  const bot = G.bot + c.dy
  txt(c, 'key-age', G.keyX, y, 'age', F.ax, 'br-ax', { title: 'Age in civil years from the birth date (chart zone)' })
  const res: [number, number][] = []
  if (c.pin) {
    const lab = c.fmt.ageAt(input.instant)
    if (lab) {
      const w = sb.measure(lab, F.axb.size, F.axb.weight)
      const x = Math.max(G.x0 + w / 2, Math.min(c.X1 - w / 2, c.pin.x))
      const t = txt(c, 'age-now', x, y, lab, F.axb, 'br-age-t', { anchor: 'middle', title: 'Age at the view instant' })
      res.push([t.box.x0 - 8, t.box.x1 + 8])
    }
  }
  let last = -Infinity
  for (const q of c.fmt.birthdays(input.win.start, input.win.end)) {
    const x = xOf(c, q.jd)
    const lab = c.fmt.num(String(q.k))
    const w = sb.measure(lab, F.ax.size, F.ax.weight)
    const a = x - w / 2
    const b = x + w / 2
    if (res.some((r) => a < r[1] && b > r[0])) continue
    if (!c.pin || Math.abs(x - c.pin.x) >= PIN.head / 2 + 4) {
      sb.line('static', [x, bot], [x, bot + 4], 'br-tick', { frame: { name: 'time', v: q.jd } })
      sb.count('ageTicks')
    }
    if (a < G.x0 || b > c.X1 || a < last + 8) continue
    txt(c, `age-${q.k}`, x, y, lab, F.ax, 'br-ax', { anchor: 'middle' })
    last = b
  }
}

// ---------------------------------------------------------------------------------------------- the promise card

/**
 * A card value in runs (`CardRow.runs`) at x, its baseline row y: the words before the graha and after it at 400 in
 * --text-2 (`br-pc-r`), the graha at 600, one word space between runs drawn as a gap (the page's measurer gives an end
 * space no width); the graha's text carries the row's data, each run its title, and a value the birth time can change
 * the Varies rule under the three.
 */
function valueRuns(c: Ctx, r: CardRow, x: number, y: number): void {
  const [before, graha, after] = r.runs!
  const m = (t: string): number => c.sb.measure(t, F.pcR.size, F.pcR.weight)
  const space = m('0 0') - m('00')
  const id = `pc-v-${r.k}-0`
  const runs = [
    { s: before.trim(), f: F.pcR, cls: 'br-pc-v br-pc-r', id: `${id}-a`, gap: before.trim() ? (before.trimEnd() !== before ? space : 0) : 0, data: undefined },
    { s: graha, f: F.pcT, cls: 'br-pc-v', id, gap: after.trimStart() !== after ? space : 0, data: r.data || r.vy ? { ...r.data, ...(r.vy ? { vy: 1 } : {}) } : undefined },
    { s: after.trim(), f: F.pcR, cls: 'br-pc-v br-pc-r', id: `${id}-b`, gap: 0, data: undefined },
  ]
  let at = x
  let x0 = Infinity
  let x1 = -Infinity
  let yb = y
  for (const q of runs) {
    if (!q.s) continue
    const t = txt(c, q.id, at, y, q.s, q.f, q.cls, { title: r.title, ...(q.data ? { data: q.data } : {}) })
    x0 = Math.min(x0, t.box.x0)
    x1 = Math.max(x1, t.box.x1)
    yb = t.y
    at = t.box.x1 + q.gap
  }
  // a value the birth time can change: the shared Varies rule under its words (W16, R-K)
  if (r.vy) c.sb.line('static', [x0, yb + VY_DROP], [x1, yb + VY_DROP], 'br-vy', { data: { vy: String(r.data?.pc ?? r.k) } })
}

/** The card's rows, 17 apart; a note sits 15 under its row; values at 48, swatches at 36. */
function promiseCard(c: Ctx): void {
  const { sb, input } = c
  const card = input.card
  const SX = 36
  const VX = 48
  const RX = G.cardR
  let y = G.axT
  txt(c, 'pc-title', 0, y, card.title, F.pcT, 'br-pc-t', { title: card.titleTitle })
  sb.hit('card-x', { x0: 0, y0: 0, x1: RX, y1: y + 9 }, card.titleTitle, { card: 'x' })
  y += 18
  txt(c, 'pc-sign', 0, y, card.sign, F.pcR, input.xOpen ? 'br-pc-v br-cau' : 'br-pc-v', { title: card.signTitle, ...(card.signIndex !== null ? { data: { sign: card.signIndex } } : {}) })
  y += 15
  txt(c, 'pc-from', 0, y, card.from, F.pcN, 'br-pc-n')
  card.notes.forEach((n, i) => {
    y += 14
    txt(c, `pc-note-${i}`, 0, y, n.text, F.pcN, n.cau ? 'br-pc-n br-cau' : 'br-pc-n', { title: n.title })
  })
  y += 6
  const swatch = (tier: 'solid' | 'tint', yc: number, r: CardRow): void => {
    const yy = yc - 4
    const open = !!r.open
    // the link bodies' marks, kept the card's own (CARD_SW): an X or Ref change snaps them with the card's text
    const k = (cls: string): string => `${cls} ${CARD_SW}`
    if (tier === 'solid') {
      sb.rect('static', SX, yy, 8, 8, k('br-ls'))
      if (open) sb.line('static', [SX + 1.5, yc], [SX + 6.5, yc], k('br-perf'))
    } else {
      sb.rect('static', SX, yy, 8, 8, k('br-lt'))
      if (!open) sb.rect('static', SX, yy, 8, 1, k('br-ltr'))
      else sb.line('static', [SX, yy + 0.75], [SX + 8, yy + 0.75], k('br-dot'))
    }
    if (!r.rail) return
    // the rail as the river draws it: plain, or dotted with the ring for a qualified rail (C5); the ring (its stroke
    // reaching QUAL_R + 0.5 from its centre) keeps 1 px clear of the swatch, so the dotted rail runs QUAL_RING_DROP lower
    if (!r.qual) sb.rect('static', SX, yy + 9, 8, 2, k('br-lr'))
    else {
      const data = { qual: r.qual.q, pc: String(r.data?.pc ?? '') }
      const ry = yy + 10 + QUAL_RING_DROP
      // the ring and one dot clear of it within the 8 px swatch (`qualRun`): the dots under the ring left it alone
      const dq = qualRun(SX, SX + 8)
      sb.line('static', [dq.d0, ry], [dq.d1, ry], k('br-dot br-dot-r'), { data })
      sb.circle('static', SX + QUAL_R + 0.5, ry, QUAL_R, k(QUAL_CLS[r.qual.q]), { stroked: true, data, title: c.fmt.num(r.qual.title) })
      sb.count('qualMarks')
    }
  }
  /** Wraps a space-separated value to the value column (graha lists) in its font. */
  const wrap = (v: string, f: Font): string[] => {
    const out: string[] = []
    let cur = ''
    for (const wd of v.split(' ')) {
      const t = cur ? `${cur} ${wd}` : wd
      if (cur && sb.measure(t, f.size, f.weight) > RX - VX) {
        out.push(cur)
        cur = wd
      } else cur = t
    }
    if (cur) out.push(cur)
    return out
  }
  const rowsOf = (rows: readonly CardRow[]): void => {
    for (const r of rows) {
      y += 17
      txt(c, `pc-k-${r.k}`, 0, y, r.k, F.pcR, 'br-pc-k')
      if (r.sw) swatch(r.sw, y, r)
      // the prototype's weights: a graha list (holds, dṛṣṭi) and the SAV figure 600; a `graha in house` phrase (the lord
      // `Ma in 2`, the matter varga `L10 Me in 2`) in runs, its graha 600 and its words 400 in --text-2 (`runs`); a phrase
      // (`varies`) 400; an empty value `—` as the shared None, --text-3 400 (its .pc-v.none: `—` was set in --text-1, and
      // the SAV figure at 400)
      const none = r.v === '—'
      const f = !none && (r.sw || r.sav) ? F.pcT : F.pcR
      const lines = r.runs ? [] : r.sav ? [r.v] : wrap(r.v, f)
      if (r.runs) valueRuns(c, r, VX, y)
      lines.forEach((ln, i) => {
        if (i) y += 16
        const t = txt(c, `pc-v-${r.k}-${i}`, VX, y, ln, f, none ? 'br-pc-v br-pc-none' : 'br-pc-v', { title: r.title, ...(r.data || r.vy ? { data: { ...r.data, ...(r.vy ? { vy: 1 } : {}) } } : {}) })
        // a value the birth time can change: the shared Varies rule under its words (W16, R-K)
        if (r.vy) sb.line('static', [t.box.x0, t.y + VY_DROP], [t.box.x1, t.y + VY_DROP], 'br-vy', { data: { vy: String(r.data?.pc ?? r.k) } })
        if (r.sav && i === 0) {
          const bx = t.box.x1 + 6
          const by = y - 2
          const k = 28 / 56
          sb.rect('static', bx, by, 28, 4, 'br-sav-k')
          sb.rect('static', bx, by, r.sav.v * k, 4, 'br-sav-v')
          sb.line('static', [bx + r.sav.mean * k, by - 3], [bx + r.sav.mean * k, by + 7], 'br-sav-m')
        }
      })
      if (r.note) {
        // under a qualified rail's ring the note drops 3 px, so its box clears the lowered ring by 1 px or more (whole
        // pixels, the baselines kept whole); under the ring centred on the plain rail it cleared it by 0.4 px
        y += 15 + (r.rail && r.qual ? QUAL_NOTE_DROP : 0)
        txt(c, `pc-n-${r.k}`, SX, y, r.note, F.pcN, 'br-pc-n', { title: r.title })
      }
    }
  }
  rowsOf(card.rows)
  if (card.linkRows) rowsOf(card.linkRows)
  else {
    // the DA1 rows while DA1 is pending (R-R): their least final size under the lines above (dṛṣṭi, SAV and its mean;
    // under Candra the lord and holds rows too), never late and unannounced
    const n = 2 + (card.rows.length ? 0 : 2)
    const y0 = y + 17 - 8
    sb.region('cardPending', { x0: 0, y0, x1: RX, y1: Math.min(G.axB - 8, y0 + n * 17 + 15) })
  }
}

// ---------------------------------------------------------------------------------------------- the state

/** The selection bar's height: 2 px on the lane's bottom edge, inside the label band (the link body starts under it). */
const SEL_BAR = 2

/**
 * The selected period as the state layer draws it: its id and span, and its row's top and rung (a Viṃśottarī row's,
 * `G.rows[lvl]`; an opt-in row's, `optTop(k) + OPT_ROW_Y[lvl]`, ruling C45).
 */
export interface RiverSel {
  id: string
  s: number
  e: number
  y: number
  rung: RowRung
}

/**
 * The selected period over the base (INSTRUMENTS T1-02 Colour: selection `--accent-wash` plus the bold accent key; IN-river
 * §2): the wash over its segment and a 2 px accent bar on its lane's bottom edge, the Periods lanes' selection mark (a
 * shape distinct from the running period's 1 px outline, `br-cur-o`); the base's label of the period (`lab-<id>`) takes
 * `br-lab-sel`, a new text object, so only that label is drawn again.
 */
export function riverState(baseScene: Scene, sel: RiverSel | null, w: number, win: TimeWindow, measure: MeasureFn): Scene {
  const sb = SceneBuilder.over(baseScene, measure)
  const on = !!sel && sel.rung !== 'mid' && sel.e > win.start && sel.s < win.end
  if (sel && on) {
    const tf = frameOf(w, win)
    const y = sel.y
    const xa = timeX(tf, Math.max(sel.s, win.start))
    const xe = timeX(tf, Math.min(sel.e, win.end))
    const ww = Math.max(2, xe - xa)
    const xm = (xa + xe) / 2
    sb.rect('dynamic', xm - ww / 2, y, ww, G.LB, 'br-sel-w')
    sb.rect('dynamic', xm - ww / 2, y + G.LB - SEL_BAR, ww, SEL_BAR, 'br-sel-bar')
    sb.count('selected')
  }
  const scene = sb.build()
  const lab = on ? `lab-${sel!.id}` : null
  if (lab === null || !scene.text.some((t) => t.id === lab)) return scene
  return { ...scene, text: scene.text.map((t) => (t.id === lab ? { ...t, cls: `${t.cls} br-lab-sel` } : t)), counts: { ...scene.counts, selectedKey: 1 } }
}
