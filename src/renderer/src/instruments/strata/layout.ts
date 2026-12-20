/**
 * The Varga Strata's pure layout (INSTRUMENTS T1-04; docs/spec/redesign/IN-strata.md §2–§6): the engine's Viṃśopaka
 * contributions as one stratum per scored graha, a skyline whose column widths are the scheme's weights
 * (w_j = S·weight_j/20) and whose step heights are the graha's viśva (h·viśva_j/20), so the filled area is the score
 * (Σ weight × viśva / 20) and the level line marks it as a height.
 *
 * D24: every value is the engine's (`vargas.vimshopaka`, `vargas.charts`, `dignity`, `indeterminate`, the unknown-time
 * day range `unknownTime.vimshopakaDayRange` (VA2) and the signs' birth-time sensitivity `sensitivity.vargaCells`
 * (VA1)); this module looks words up, truncates numbers for display and turns engine numbers into lengths. The checks
 * compare engine numbers with each other (weights with 20, points with the score, the day range with the record).
 * `strataData` reads the chart; `layoutStrata` lays the scene at rest out at a box; `strataState` lays the focus, hover
 * and row keys over it; `morphFrame` draws an in-between frame of a scheme change.
 */
import { citedNumerals, toNumerals } from '@shared/format'
import type { CalcSettings, ChartResult, DisplaySettings, PlanetId, SensitivityChange, VargaKey, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { grahaCellName, VARIES_TITLE } from '../../components/planetFacts'
import { fromRecordedTimeText } from '../../model/intakeView'
import { CALC_SETTING_CATALOGUE } from '../../model/settingsMeta'
import { pointAbbr, signAbbr, signName, type LabelMode } from '../../model/names'
import { SAPTAVARGA_WEIGHTS_NAMES, VARGA_NAMES, methodInfo, partName } from '../../model/vargaNames'
import {
  amsaVaries,
  arrowVaries,
  drawnArrow,
  type DayRange,
  EXALT_OPEN_WORDS,
  gradeBand,
  gradeBandsTitle,
  gradesDayTitle,
  gradeText,
  gradeWords,
  outlineVaries,
  pointWord,
  sameOpenWords,
  sameWords,
  scoreDayText,
  scoreRangeTitle,
  signVaries,
  truncFixed,
  UNDETERMINED,
  vargaArrow,
  vargaSign,
  variesOf,
  VIMSHOPAKA_SCHEMES,
  vimshopakaDay,
  weightsLabel,
} from '../../model/vargaView'
import { strokePieces } from '../../model/wheel'
import { settingWords } from '../kakshya/model'
import { checkVimshopaka, fail, pass, type CheckResult } from '../kit/checks'
import { leftOutRungs, leftOutText } from '../kit/leftOut'
import { lerp, type MotionFrame, type MotionMark, type MotionText } from '../kit/motion'
import { pack1d } from '../kit/pack1d'
import { ASCENT, DESCENT, SceneBuilder, type Box, type HitTarget, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'
import { uWithin } from '../sandhi/model'

export type Grading = CalcSettings['vargas']['vimshopaka']['grading']

/** The node dignity scheme (`jaimini.dignity.nodeScheme`): which signs are a node's own, exaltation and the rest. */
export type NodeScheme = CalcSettings['jaimini']['dignity']['nodeScheme']

/** The instrument's registry id, collapse key and bus id. */
export const STRATA_ID = 'strata'

/**
 * A cell's focus ring (IN-strata §7): its column's two sides, each `G.ringIn` inside the column, over its target's top
 * and foot (the row's pitch). It holds the cell's label and marks whole and stands `labPad` + `ringIn` or more from its
 * neighbours', where the box of a narrow column's 24 px target reaches into its neighbours and through their labels. A
 * side stops at the target's centre where that centre lies less than `ringIn` inside the column, so the ring stays on
 * its target. Null for a target of no column.
 */
export function cellRing(geo: Pick<StrataGeo, 'cols'>, h: Pick<HitTarget, 'box' | 'data'>): Box | null {
  const c = geo.cols.find((x) => x.varga === h.data?.varga)
  if (!c) return null
  const tc = (h.box.x0 + h.box.x1) / 2
  return { x0: Math.min(c.x + G.ringIn, tc), y0: h.box.y0, x1: Math.max(c.x + c.w - G.ringIn, tc), y1: h.box.y1 }
}

/** A stored scheme (the bus's `mode`) that names one of the four. */
export const isScheme = (x: string | undefined): x is VimshopakaScheme => VIMSHOPAKA_SCHEMES.some((s) => s.id === x)

// ---------------------------------------------------------------------------------------------- geometry (IN-strata §2)

/** T1-04's fixed sizes (CSS px): the body's columns, the header rows, a stratum's bands, the score block's pitch. */
export const G = {
  /** Row keys, axis labels, the strip's gap to the score column, the score column. */
  keyW: 64,
  /** The row key's left; its abbreviation's and name's em centres above and below the stratum's middle. */
  keyX: 8,
  keyC: 7,
  nameC: 7.5,
  axW: 20,
  gapS: 12,
  scoreW: 96,
  /**
   * Header keys 0–24, fan leaders 24–36. A leader stops 6 px over the first label band (y 30), so the corners of its butt
   * end (0.5 px over it at most) stand 1.5 px or more over the ink of the first row's focus ring (its line at y 33, the
   * gap's middle over the band, `rowPitch`).
   */
  headH: 24,
  top0: 36,
  leaderEnd: 6,
  /** A key needs a leader only once it stands this far or more off its column's centre (and off its column). */
  leaderMin: 1.5,
  /** A leader starts this far under its key's box. */
  keyClear: 2,
  /**
   * The label band, the stratum at full height (2.6 px a viśva point), the gap under it. Nine strata do not fit 607 px
   * at h = 52: h goes to the largest ½ px that fits, and the band and the gap stay (they hold the labels, their rings and
   * the focus ring's line).
   */
  labH: 17,
  h: 52,
  gap: 6,
  /**
   * An unscored graha's glyph row, at least: it holds its same-sign ring and 1 px clear over the ring of the row under it
   * (`glyphRowH`).
   */
  glyphH: 16,
  /**
   * A label's em centre under its band's top: 6.665 px (10.335 over the stratum's top), so a Devanagari sign's varies
   * rule (W18: 0.42 em, its 1 px from 4.2 to 5.2 px under the baseline, the baseline emLift(10) = 3.635 under the em
   * centre) ends 1 px over the band top's ink (16.5), and the same-sign ring (`RING`) stands 2.34 px or more under the
   * band's top, which is 3 px under the gap's middle: the band's top 3 px hold the focus ring's line in the gap's middle,
   * its 2 px ink 1.34 px or more clear of the rings and 1.5 px of the base of the stratum above (`rowPitch`, `cellRing`).
   * The annotation's em centre over the band base (R9).
   */
  labC: 6.665,
  /** The same-sign ring's 1 px stroke (vargas.css `.st-ol`); under Devanagari its ink keeps this clear of the sign's. */
  ringW: 1,
  ringClear: 1,
  /**
   * How far a cell's focus ring's sides stand inside its column (`cellRing`): half the ring's 2 px stroke, so its ink
   * stays in the column, and `labPad` + 1 px from a neighbour's label or mark, which the label rule allows `labPad` from
   * the column's side.
   */
  ringIn: 1,
  /** The focus ring's stroke (vargas.css `.st-ring`), whose ink stops this clear of a same-sign ring's (`focusRing`). */
  focusW: 2,
  focusClear: 1,
  markC: 6.5,
  /** A label shows iff its width + 2 × labPad fits its column (the label rule). */
  labPad: 2,
  /** Header keys stand this far apart (pack1d). */
  keyGap: 4,
  /** The score block: the score to a 10 px line, a 10 px line to the next, the band's gap after the score. */
  scToLine: 14.5,
  linePitch: 13.5,
  bandGap: 3,
  /** The level line stops this short of the score column (its numeral stands on it there). */
  lvlEnd: 3,
  /** A mark's ink keeps this clear of the level line and of a step edge it stands on. */
  lvlClear: 1.5,
  /**
   * A step top whose clear gap to the level line is under this is the line there: the level line breaks over the
   * column and its step edge is drawn (the two never read as a doubled rule, and the fill never ends short of a line).
   */
  lvlNear: 3,
  edgeW: 1.5,
  lvlW: 1,
  /** An open column's dotted caution outline (IN-strata §4). */
  cauW: 1,
  /**
   * Two strokes whose inks come under this near each other touch: a band's dotted top and a line over the column, which
   * then stands for the top (IN-strata §4); a step edge and the level line beside it, which then closes a box (§2).
   */
  touch: 1,
  /**
   * A level-line piece between two touching step edges, over columns that all fall under it, shorter than this (two 24 px
   * pointer targets) is not drawn: it closed the notch under it into a box with a lid (IN-strata §2).
   */
  notchW: 48,
  /**
   * A mark its step cannot hold on the row's line stands inside on its own line where that is under this much lower: two
   * baselines under 1 px apart do not show (IN-strata §3).
   */
  lineSlack: 1,
  /**
   * Two level lines whose centres stand under this far apart rasterise as one: a vertical join at their ends by the
   * numeral, at least this tall, spans them (IN-strata §4).
   */
  lvlJoin: 3,
  joinH: 5,
  /** The last stratum's block keeps this clear of the first node row. */
  nodeClear: 4,
  /**
   * The varies rule's depth under a 10 px text's baseline (W18, base.css `.vy`: 3 px under Latin, 0.42 em under
   * Devanagari), its 1 px rule under that; an open arrow's rule's gap under its ink.
   */
  vyLatin: 3,
  vyDeva: 4.2,
  ulRule: 1,
  /**
   * The arrow annotation: the Matrix's `arrowu` / `arrowd` icon (components/Icon, a 16-unit path at 10 px, scale 0.625):
   * half its shaft (5 units), half its head's width and its head's depth (3.75 units each), its stroke (1.3 units),
   * round caps and joins.
   */
  arrowShaft: 3.125,
  arrowW: 2.34375,
  arrowStroke: 0.8125,
  /** A lord's abbreviation and the arrow beside it in one column stand this far apart. */
  markGap: 2,
  /** A mark's ink keeps this clear of the band base's ink (the base is a 1 px stroke). */
  baseClear: 1,
  baseW: 1,
  /** The least pointer target (WCAG 2.5.8). */
  hit: 24,
  /** The least gap between two rows' score zones. */
  zoneGap: 1,
  /**
   * The least clear gap from the foot of a row's score block to the next row's block (about three times the 1.39 px
   * between two lines of one block, so two blocks never read as one; IN-strata §3).
   */
  blockGap: 4,
  /** The focus row's accent edge (the tables' selected-row edge, tables.css). */
  selW: 2,
} as const

/** The em-box centre's offset above the baseline for a text of `size` px: (ascent − descent) / 2 · size. */
const emLift = (size: number): number => ((ASCENT - DESCENT) / 2) * size

/** The half height of a text's box about its em centre. */
const emHalf = (size: number): number => ((ASCENT + DESCENT) / 2) * size

/**
 * The ink of the twelve Devanagari sign abbreviations, 500 10 px, over and under the baseline, as measured in the bundled
 * Noto Sans Devanagari (Chromium's actualBoundingBox at 1x; IN-strata §3): 8.96 px over (the ि of मि, सिं and वृश्चि,
 * the े of मे, the ी of मी, the reph of कर्क) and 2.68 under (the ृ of वृष and वृश्चि, the ु of तु and कुं).
 */
const DEVA_SIGN_INK = { up: 8.96, down: 2.68 }

/**
 * The same-sign ring's strokes' centres over and under the label's em centre (IN-strata §3). Latin: the Matrix's ring
 * about the em box, 6.5 px over (clear of the box's 6.055) and 7 under; its ink ends 2.335 px over the band top's ink and
 * starts 5.165 px under the base ink of the stratum above. Devanagari, whose ink the em box does not hold: fitted to the
 * abbreviations' ink box, each stroke's ink 1 px clear of it (6.825 over, 7.815 under), so one ring, centred on the
 * script's ink, holds every sign; its ink ends 1.52 px over the band top's ink and starts 4.84 px under the stratum
 * above's base ink.
 */
export const RING: Readonly<Record<'latin' | 'deva', { up: number; down: number }>> = {
  latin: { up: 6.5, down: 7 },
  deva: { up: DEVA_SIGN_INK.up - emLift(10) + G.ringClear + G.ringW / 2, down: DEVA_SIGN_INK.down + emLift(10) + G.ringClear + G.ringW / 2 },
}

/** The ring of the label script (`StrataData.abLang`). */
export const ringOf = (lang: string | undefined): { up: number; down: number } => (lang === 'sa-Deva' ? RING.deva : RING.latin)

/**
 * A glyph row's height under the label script (IN-strata §2): its ring and 1 px clear over the ring of the row under it,
 * in whole px, at least 16 (T1-04): 16 under Latin labels, 17 under Devanagari (Rāhu and Ketu, always opposite, often
 * stand in their D1 signs in the same vargas, so two rings often stand in one column of the node rows).
 */
export function glyphRowH(lang: string | undefined): number {
  const r = ringOf(lang)
  return Math.max(G.glyphH, Math.ceil(r.up + r.down + G.ringW + G.ringClear - 1e-9))
}

// ---------------------------------------------------------------------------------------------- data (engine lookups)

/**
 * A column's dignity marks (IN-strata §3): the lord's abbreviation (D2 under Parāśara's method, D30) and the exaltation or
 * debilitation arrow the Matrix draws for the cell, both facts of the varga sign. Where the birth day decides the sign,
 * both are the working moment's: the arrow grey over a varies rule, as the Matrix greys the arrow of its open sign
 * (`arrowOpen`; too where the day decides the arrow while the sign holds, the Matrix's dotted arrow, vargaView
 * `arrowVaries`), and the lord so where the engine says the lord itself varies (`lordOpen`, vargaView `amsaVaries`).
 * `exaltOpen`: no arrow at the working moment while the day decides one, its sign held (the Matrix's third arrow case:
 * the engine's `dignity.<P>.exalted` on a D1 cell, `arrowVaries`): `arrow` is then the exaltation's, `up`, drawn open
 * as the Matrix draws it (vargaView `drawnArrow`; SCOPE C98), and said `whether it is exalted varies with birth time`.
 */
export interface StrataMarks {
  lord: { text: string; word: string } | null
  lordOpen: boolean
  arrow: 'up' | 'down' | null
  arrowOpen: boolean
  exaltOpen: boolean
}

/**
 * The marks' arrow facts of a cell, as the Matrix's `matrixRows` decides them (IN-strata §3): the arrow drawn, the
 * working moment's, grey where the day decides its sign or (its sign held) the arrow itself; and the third case, no
 * arrow at the working moment while the day decides one, its exaltation arrow drawn grey (`drawnArrow`, SCOPE C98).
 */
function arrowFacts(chart: ChartResult, vr: ReturnType<typeof variesOf>, varga: VargaKey, graha: PlanetId, signOpen: boolean, display: Pick<DisplaySettings, 'markers'>): Pick<StrataMarks, 'arrow' | 'arrowOpen' | 'exaltOpen'> {
  const now = vargaArrow(chart, varga, graha, display)
  const varies = !signOpen && arrowVaries(vr, varga, graha, display)
  const arrow = drawnArrow(now, varies)
  return { arrow, arrowOpen: arrow !== null && (signOpen || varies), exaltOpen: now === null && varies }
}

/**
 * A sign's changes within the birth-time uncertainty (VA1, IN-strata §4a): `within` the uncertainty as the Sandhi Ladder
 * writes it after "within" (W9: `the assumed ±5 min` for the Settings default, `±15 min` where the chart records it),
 * `words` each change (`Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the recorded time`), joined by `; `. Latin
 * figures: the callers put them in the Numerals setting's digits (`StrataData.figs`).
 */
export interface SignChanges {
  within: string
  words: string
}

export interface StrataCell {
  varga: VargaKey
  weight: number
  /** The engine's sign (contribution.sign), 0..11. */
  sign: number
  /** The record's viśva (the working moment's under an unknown time: drawn only where `day` holds it alone). */
  vishwa: number
  /**
   * The viśva over the birth day (VA2, IN-strata §4): under a known time the record's; under an unknown time the
   * engine's day range of this contribution; null where the engine gave no day range of the row (fail closed: the
   * `viśva day range` check withholds the card).
   */
  day: DayRange | null
  points: number
  /** The sign's abbreviation in the label script and its name in the label mode. */
  ab: string
  name: string
  /** The sign is the graha's D1 sign (the Matrix's outline). */
  same: boolean
  /** Whether the sign is the D1 sign changes with an unknown birth time (the Matrix's dotted ring, `outlineVaries`). */
  outlineOpen: boolean
  /** The sign itself changes with an unknown birth time (`signVaries`, the Matrix's grey sign). */
  signOpen: boolean
  /** The sign's changes within ±U under a known time (VA1, `sensitivity.vargaCells`); null where it holds over ±U. */
  changes: SignChanges | null
  /** The birth day changes the viśva (R19, IN-strata §4): `day` is a range (`lo < hi`), or there is none (`day` null). */
  open: boolean
  marks: StrataMarks
}

export interface StrataRow {
  graha: PlanetId
  /** The row key (the chart abbreviation), the name as the tables' graha cell writes it, the English word of the sentences. */
  key: string
  name: string
  /** The name's language tag (`sa-Latn`, `sa-Deva`; none for English). */
  nameLang: string | undefined
  word: string
  score: number
  grade: string
  /**
   * The score over the birth day (VA2): under a known time the record's; under an unknown time the engine's day range;
   * null where there is none and `vargas.vimshopaka.<scheme>.<P>` is listed (no value is shown, R-U).
   */
  scoreDay: DayRange | null
  /**
   * Every grade the score takes over the birth day, in band order (VA2's `grades`); the record's alone under a known
   * time; null where there is no day range and `vargas.vimshopaka.<scheme>.<P>.grade` is listed.
   */
  grades: string[] | null
  /** The birth day changes the score: `scoreDay` is a range, or null. */
  open: boolean
  /** The birth day changes the grade: `grades` has several, or is null (an open score may keep its grade). */
  gradeOpen: boolean
  /**
   * Under an unknown time, the engine gave the row's day range (VA2) of its record (`dayRangeOf`); true under a known
   * time, where none is needed.
   */
  dayRange: boolean
  cells: StrataCell[]
}

/**
 * What a sign label states (IN-strata §3, §4a): the sign, the Matrix's same-sign ring, their varies marks, and the
 * sign's changes within ±U.
 */
export type SignFacts = Pick<StrataCell, 'ab' | 'name' | 'same' | 'outlineOpen' | 'signOpen' | 'changes'>

export interface GlyphCell extends SignFacts {
  varga: VargaKey
  sign: number | null
  /** The Matrix's arrow of the sign (IN-strata §3, An unscored row's arrows); a glyph row draws no lord. */
  marks: StrataMarks
}

/** A graha the scheme does not score (the nodes unless `includeNodes`): its signs only. */
export interface GlyphRow {
  graha: PlanetId
  key: string
  name: string
  nameLang: string | undefined
  word: string
  cells: GlyphCell[]
}

export interface StrataColumn {
  varga: VargaKey
  weight: number
}

export interface StrataData {
  scheme: VimshopakaScheme
  schemeName: string
  count: number
  weightsWords: string
  grading: Grading
  columns: StrataColumn[]
  rows: StrataRow[]
  glyphs: GlyphRow[]
  /** The chart's birth time is unknown (the engine listed indeterminate facts). */
  unknown: boolean
  /**
   * The birth-time uncertainty after "within" (W9: `the assumed ±5 min`, `±15 min`) where the chart has VA1
   * (`sensitivity.vargaCells`: a known time); null otherwise (no sensitivity line is spoken).
   */
  within: string | null
  checks: CheckResult[]
  /**
   * The rule line's tags (IN-strata §5): the set, the grading, each varga of the set charted by a method other than
   * Parāśara's, and each Viṃśopaka setting in force that is disputed, unverified or the app's convention; no Badge.
   */
  tags: StrataTag[]
  /** Numbers in the Numerals setting's digits. */
  num: (s: string) => string
  /**
   * The figures of a sentence in the Numerals setting's digits, a varga's key (`D9`, `D60`) kept as every surface writes
   * it and a citation in Latin digits (ruling C23, `@shared/format` `citedNumerals`): the spoken list, the cells' names, the titles and the
   * rule line.
   */
  figs: (s: string) => string
  /** The language of the sign and graha abbreviations (Devanagari under the `hi` script). */
  abLang: string | undefined
}

/**
 * A rule-line tag (the kit's `RuleTag`): a variant in force (an UNVERIFIED setting among them, its title saying so) or a
 * disputed or app-convention rule; `note` is how the spoken list qualifies it (`disputed`, `unverified`, `app
 * convention`), none for a plain variant. None is the kit's unverified kind: the line carries no Badge, and an
 * UNVERIFIED setting's Badge stands beside its words in the view's rules note (`unverifiedRules`; SCOPE C118).
 */
export interface StrataTag {
  text: string
  kind: 'variant' | 'convention'
  title?: string
  note?: string
}

/** A tag's words held together by no-break spaces (the kit sets a tag's runs as flex items, which drop a plain space). */
const tagWords = (s: string): string => s.replace(/ /g, '\u00A0')

/**
 * The nodes' rule as the engine scores them under the settings in force (vargas §7.2, IN-strata §5): 20 in the node's
 * own signs and 10 elsewhere; under `exaltMtOwnFull` 20 in its exaltation, mūlatrikoṇa or own signs and 0 in its
 * debilitation sign; the signs those of the node dignity scheme, which under `none` gives a node none (10 everywhere).
 * The scheme is named as the Settings view names it, as the other cards' setting titles do.
 */
export function nodeRuleWords(dignityMode: CalcSettings['vargas']['vimshopaka']['dignityMode'], nodeScheme: NodeScheme): string {
  const w = settingWords(CALC_SETTING_CATALOGUE, 'jaimini.dignity.nodeScheme', nodeScheme)
  const rule =
    nodeScheme === 'none'
      ? 'This node dignity scheme gives a node no signs of its own, so a node scores 10 in every sign.'
      : dignityMode === 'exaltMtOwnFull'
        ? 'A node scores 20 in its exaltation, mūlatrikoṇa or own signs, 0 in its debilitation sign and 10 in any other, its signs those of the node dignity scheme.'
        : 'A node scores 20 in its own signs and 10 in any other, its own signs those of the node dignity scheme.'
  return `${rule} Setting in force. ${w ? `${w.item}: ${w.value}` : `Node dignity scheme: ${nodeScheme}`}.`
}

/** The UNVERIFIED Viṃśopaka settings (vargas §7.1–7.2): the words their tags draw, and why, citing the book (SCOPE C31, C46). */
const UNVERIFIED_SETTING = {
  weights: { setting: 'weights', text: `weights ${SAPTAVARGA_WEIGHTS_NAMES.chapter6Order}`, title: 'Unverified: the weights of BPHS 7.18–19 read in the chapter 6 order of the vargas; no printed translation gives this order.' },
  dignity: { setting: 'dignity', text: 'exalted, mūlatrikoṇa or own: full', title: 'Unverified: exaltation, mūlatrikoṇa and own sign score viśva 20 and debilitation 0; BPHS 7.21–25 name the own sign only.' },
  hora: { setting: 'hora', text: 'special horā', title: 'Unverified as part of Viṃśopaka: the D2 scores 20 in the horā a graha is effective in, by BPHS 7.13–16.' },
} as const

/**
 * An UNVERIFIED Viṃśopaka setting in force, as the view's rules note draws it beside its Badge (IN-strata §5): the
 * setting it names (`weights`, the Saptavarga's, which the Viṃśopaka bala table's note then names once, SCOPE C152).
 */
export interface UnverifiedRule {
  setting: 'weights' | 'dignity' | 'hora'
  text: string
  title: string
}

/**
 * The view's rules note (IN-strata §5, SCOPE C118): each UNVERIFIED Viṃśopaka setting in force, in the rule line's
 * order, its words beside the shared Unverified Badge, which the rule line does not carry. One list for the chart,
 * whichever set is shown, so the Saptavarga's weights are named with their set.
 */
export function unverifiedRules(v: CalcSettings['vargas']['vimshopaka']): UnverifiedRule[] {
  const U = UNVERIFIED_SETTING
  return [
    ...(v.saptavargaWeights === 'chapter6Order' ? [{ ...U.weights, text: `Saptavarga ${U.weights.text}` }] : []),
    ...(v.dignityMode === 'exaltMtOwnFull' ? [U.dignity] : []),
    ...(v.horaSpecial ? [U.hora] : []),
  ]
}

/** An UNVERIFIED setting's tag: a setting tag (a variant in force) whose title says it is unverified (SCOPE C118). */
const unverifiedTag = (u: UnverifiedRule): StrataTag => ({ text: tagWords(u.text), kind: 'variant', note: 'unverified', title: u.title })

/**
 * The Viṃśopaka settings in force that change the drawn values and that vargas §7.1–7.2 mark disputed, UNVERIFIED or
 * the app's own (INSTRUMENTS §1.9): the Saptavarga weights' order (under the Saptavarga), the dignity mode that scores
 * exaltation, mūlatrikoṇa and own sign full, the special horā rule, and the nodes scored (worded by the dignity mode
 * and the node dignity scheme in force). Each title cites the book, never the app's spec (SCOPE C31, C46; IN-strata §5).
 */
export function settingTags(scheme: VimshopakaScheme, v: CalcSettings['vargas']['vimshopaka'], nodeScheme: NodeScheme): StrataTag[] {
  const out: StrataTag[] = []
  if (scheme === 'saptavarga')
    out.push(
      v.saptavargaWeights === 'santhanamTable'
        ? { text: tagWords(`weights ${SAPTAVARGA_WEIGHTS_NAMES.santhanamTable}`), kind: 'convention', note: 'disputed', title: 'Disputed: BPHS 7.18–19 give the seven weights without naming the varga of each; this is the order of R. Santhanam’s printed table (BPHS-S p. 97).' }
        : unverifiedTag(UNVERIFIED_SETTING.weights),
    )
  if (v.dignityMode === 'exaltMtOwnFull') out.push(unverifiedTag(UNVERIFIED_SETTING.dignity))
  if (v.horaSpecial) out.push(unverifiedTag(UNVERIFIED_SETTING.hora))
  if (v.includeNodes) out.push({ text: tagWords('Rāhu and Ketu scored'), kind: 'convention', note: 'app convention', title: `The app’s rule: BPHS gives no Viṃśopaka rule for the nodes. ${nodeRuleWords(v.dignityMode, nodeScheme)}` })
  return out
}

/**
 * The day-range check (IN-strata §4; fail closed): under an unknown time every scored graha has the engine's day range
 * (VA2) of its record (`dayRangeOf`), which alone tells a viśva that holds over the birth day from one that does not and
 * gives the range the strata draw.
 */
export function checkDayRange(rows: readonly { word: string; dayRange: boolean }[]): CheckResult {
  const label = 'viśva day range'
  for (const r of rows) if (!r.dayRange) return fail('Day range', label, `the engine gave no day range of ${r.word}'s viśva, so no varga's viśva can be shown as fixed over the birth day`)
  return pass('Day range', label)
}

/**
 * The unknown-time check (IN-strata §4; fail closed): a graha whose score the birth day changes has a varga whose viśva
 * the day changes. Otherwise every step would be drawn as known, and the filled area would show one score as the day's
 * when the day has a range of them (R-K).
 */
export function checkOpenScores(rows: readonly { word: string; open: boolean; cells: readonly { open: boolean }[] }[]): CheckResult {
  const label = 'no noon area'
  for (const r of rows) if (r.open && !r.cells.some((c) => c.open)) return fail('Open score', label, `${r.word}'s score varies with the birth time, but no varga's viśva does, so its strata would draw the working moment's score as known`)
  return pass('Open score', label)
}

/** The points check (IN-strata §5): every scored graha's points sum to its score within 1e-9. */
export function checkPoints(rows: readonly { word: string; score: number; points: readonly number[] }[]): CheckResult {
  const label = 'points sum to score'
  for (const r of rows) {
    const sum = r.points.reduce((a, b) => a + b, 0)
    if (!(Math.abs(sum - r.score) <= 1e-9)) return fail('Points', label, `${r.word}'s points sum to ${truncFixed(sum, 6)}, its score is ${truncFixed(r.score, 6)}`)
  }
  return pass('Points', label)
}

/**
 * The weights check over every scored graha (IN-strata §5): each graha's weights sum to 20 (`checkVimshopaka`), and every
 * graha has the first one's columns in the same order with the same weights, so the strip is one partition.
 */
export function checkWeights(rows: readonly { word: string; columns: readonly StrataColumn[] }[], schemeName: string): CheckResult {
  const first = rows[0]?.columns ?? []
  for (const r of rows) {
    const c = checkVimshopaka(
      r.columns.map((x) => x.weight),
      schemeName,
    )
    if (!c.ok) return c
    const same = r.columns.length === first.length && r.columns.every((x, j) => x.varga === first[j]!.varga && x.weight === first[j]!.weight)
    if (!same) return fail('Viṃśopaka', 'weights sum to 20', `${r.word}'s columns (${r.columns.map((x) => `${x.varga} ${x.weight}`).join(', ')}) differ from ${rows[0]!.word}'s`)
  }
  return rows.length ? checkVimshopaka(first.map((x) => x.weight), schemeName) : checkVimshopaka([], schemeName)
}

/** A row's name as the tables' graha cell writes it (`Guru`; Rāhu tagged IAST in English), with its language tag. */
function nameOf(graha: PlanetId, mode: LabelMode): { name: string; nameLang: string | undefined } {
  const n = grahaCellName(graha, mode)
  return { name: n.text, nameLang: n.mode === 'hi' ? 'sa-Deva' : n.mode === 'iast' ? 'sa-Latn' : undefined }
}

/** The engine's data for one scheme, looked up and worded (D24). */
export function strataData(chart: ChartResult, scheme: VimshopakaScheme, display: Pick<DisplaySettings, 'labels' | 'markers' | 'format'>, mode: LabelMode): StrataData {
  const table = chart.vargas.vimshopaka[scheme]
  const sch = VIMSHOPAKA_SCHEMES.find((s) => s.id === scheme)!
  const vr = variesOf(chart)
  const script = display.labels.script
  const settings = chart.settings.vargas
  const scored = PLANET_IDS.filter((p) => table[p])
  const columns: StrataColumn[] = (scored[0] ? table[scored[0]]!.contributions : []).map((c) => ({ varga: c.varga, weight: c.weight }))
  const lordCol = (v: VargaKey): boolean => (v === 'D2' && chart.vargas.charts.D2?.method === 'parashara') || v === 'D30'
  // under a known time, each sign's changes within ±U (VA1), by varga and graha
  const sens = chart.sensitivity?.vargaCells
  const within = sens ? uWithin(chart.sensitivity!) : null
  const moves = new Map((sens ?? []).map((x) => [`${x.varga}:${x.body}`, x.changes]))
  const changesOf = (varga: VargaKey, graha: PlanetId): SignChanges | null => {
    const cs = moves.get(`${varga}:${graha}`)
    return within !== null && cs?.length ? { within, words: changeWords(varga, cs, mode) } : null
  }
  const rows: StrataRow[] = scored.map((graha) => {
    const v = table[graha]!
    const d1 = vargaSign(chart, 'D1', graha)
    // under an unknown time the engine's day range (VA2) where it is of the record, the record's value under a known
    // time; with no day range a listed score or grade has no value (fail closed: the card is withheld). The Vargas
    // view's own surfaces read the same lookup (IN-strata §4, The host surfaces).
    const { range: day, dayRange, score: scoreDay, grades } = vimshopakaDay(chart, scheme, graha, vr)!
    const cells = v.contributions.map((c, j): StrataCell => {
      const signOpen = signVaries(vr, c.varga, graha)
      const vd: DayRange | null = day ? day.contributions[j]!.vishwa : dayRange ? { lo: c.vishwa, hi: c.vishwa } : null
      // the lord and the arrow are facts of the varga sign: held wherever the sign holds, an open viśva or not (W8). The
      // arrow is marked as varying with the sign where the sign does not hold (the Matrix's grey arrow on an open sign);
      // the lord only where the engine's part key says the lord varies (`vargas.<K>.<P>.amsa`: in the D2 and the D30 the
      // walk of the lord itself), since two signs the day takes can share it (the D30's Libra and Taurus, Venus's)
      const lord = lordCol(c.varga) ? chart.vargas.charts[c.varga]?.positions[graha]?.lord : undefined
      const marks: StrataMarks = {
        lord: lord ? { text: pointAbbr(lord, display), word: pointWord(lord) } : null,
        lordOpen: !!lord && amsaVaries(vr, c.varga, graha),
        ...arrowFacts(chart, vr, c.varga, graha, signOpen, display),
      }
      return {
        varga: c.varga,
        weight: c.weight,
        sign: c.sign,
        vishwa: c.vishwa,
        day: vd,
        points: c.points,
        ab: signAbbr(c.sign, script),
        name: signName(c.sign, mode),
        same: c.varga !== 'D1' && c.sign === d1,
        outlineOpen: outlineVaries(vr, c.varga, graha, c.sign, d1),
        signOpen,
        changes: changesOf(c.varga, graha),
        open: vd === null || vd.lo < vd.hi,
        marks,
      }
    })
    return {
      graha,
      key: pointAbbr(graha, display),
      ...nameOf(graha, mode),
      word: pointWord(graha),
      score: v.score,
      grade: v.grade,
      scoreDay,
      grades,
      open: scoreDay === null || scoreDay.lo < scoreDay.hi,
      gradeOpen: grades === null || grades.length > 1,
      dayRange,
      cells,
    }
  })
  // the unscored grahas' signs, with the Matrix's same-sign ring, varies marks and arrows (its node rows draw them too;
  // a node's arrow only under `markers.nodesDignity`, as `vargaArrow` gives it)
  const glyphs: GlyphRow[] = PLANET_IDS.filter((p) => !table[p]).map((graha) => {
    const d1 = vargaSign(chart, 'D1', graha)
    return {
      graha,
      key: pointAbbr(graha, display),
      ...nameOf(graha, mode),
      word: pointWord(graha),
      cells: columns.map(({ varga }): GlyphCell => {
        const sign = vargaSign(chart, varga, graha)
        const signOpen = signVaries(vr, varga, graha)
        return {
          varga,
          sign,
          ab: sign === null ? '' : signAbbr(sign, script),
          name: sign === null ? '' : signName(sign, mode),
          same: varga !== 'D1' && sign !== null && sign === d1,
          outlineOpen: outlineVaries(vr, varga, graha, sign, d1),
          signOpen,
          changes: sign === null ? null : changesOf(varga, graha),
          marks: { lord: null, lordOpen: false, ...arrowFacts(chart, vr, varga, graha, signOpen, display) },
        }
      }),
    }
  })
  const checks = [
    checkWeights(
      rows.map((r) => ({ word: r.word, columns: r.cells.map((c) => ({ varga: c.varga, weight: c.weight })) })),
      sch.name,
    ),
    checkPoints(rows.map((r) => ({ word: r.word, score: r.score, points: r.cells.map((c) => c.points) }))),
    ...(vr.any ? [checkDayRange(rows), checkOpenScores(rows)] : []),
  ]
  const grading = gradingTag(settings.vimshopaka.grading)
  const tags: StrataTag[] = [
    { text: tagWords(`set ${sch.name}`), kind: 'variant' },
    { text: tagWords(grading.text), kind: 'variant', title: grading.title },
    ...columns
      .map(({ varga }) => ({ varga, method: chart.vargas.charts[varga]?.method }))
      .filter((m): m is { varga: VargaKey; method: string } => !!m.method && m.method !== 'parashara')
      .map((m): StrataTag => ({ text: tagWords(`${m.varga} ${methodInfo(m.varga, m.method).name}`), kind: 'variant' })),
    ...settingTags(scheme, settings.vimshopaka, chart.settings.jaimini.dignity.nodeScheme),
  ]
  const numerals = display.format.numerals
  return {
    scheme,
    schemeName: sch.name,
    count: columns.length,
    weightsWords: weightsLabel(scheme, settings.vimshopaka.saptavargaWeights),
    grading: settings.vimshopaka.grading,
    columns,
    rows,
    glyphs,
    unknown: vr.any,
    within,
    checks,
    tags,
    num: (s) => toNumerals(s, numerals),
    figs: (s) => citedNumerals(s, numerals),
    abLang: script === 'hi' ? 'sa-Deva' : undefined,
  }
}

// ---------------------------------------------------------------------------------------------- words

/** The words before item i of a list of n, as a list is said: `A`, `A and B`, `A, B and C`. */
export const listSep = (i: number, n: number): string => (i === 0 ? '' : i === n - 1 ? ' and ' : ', ')

/** Words joined as a list is said. */
const joinAnd = (xs: readonly string[]): string => xs.map((x, i) => `${listSep(i, xs.length)}${x}`).join('')

/** The score block's words (R9, as amended R-P; under an unknown time VA2's day, IN-strata §4). */
export interface ScoreWords {
  /** The score as printed: `9.82`; the day's range `9.15–14.00`; `undetermined` where there is no value. */
  score: string
  /** The bands the day's grades take, the first and the last (`a` = `b` where one grade holds), of `n`; null where none is known. */
  bands: { a: number; b: number; n: number } | null
  /** `band 2 of 4`, the day's `bands 2–3 of 4`; null where `bands` is. */
  band: string | null
  /** The grade word where one grade holds; null where the day takes several, or none is known. */
  word: string | null
  lang: 'en' | 'sa'
  /** The one band's range as `gradeBandsTitle` words it (`5 to under 10`); null where the day takes several. */
  range: string | null
  /** Every grade the day takes, in words (`Some good effects and Middling`), where it takes several; else null. */
  grades: string | null
  /** Every grade the day takes (the one grade under a known time), each in its words and language, in band order. */
  gradeList: { text: string; lang: 'en' | 'sa' }[]
}

/** The score block's lines and the row's name: the score, the band or bands, the grade word or words. */
export function scoreWords(d: Pick<StrataData, 'grading'>, row: Pick<StrataRow, 'scoreDay' | 'grades'>): ScoreWords {
  const score = scoreDayText(row.scoreDay)
  const gs = row.grades ?? []
  const first = gs.length ? gradeBand(d.grading, gs[0]!) : null
  const last = gs.length ? gradeBand(d.grading, gs[gs.length - 1]!) : null
  const bands = first && last ? { a: first.k, b: last.k, n: first.n } : null
  const band = bands ? (bands.a === bands.b ? `band ${bands.a} of ${bands.n}` : `bands ${bands.a}–${bands.b} of ${bands.n}`) : null
  const gradeList = gs.map(gradeText)
  if (gs.length !== 1) return { score, bands, band, word: null, lang: gradeList[0]?.lang ?? 'en', range: null, grades: gs.length ? joinAnd(gs.map(gradeWords)) : null, gradeList }
  const g = gradeList[0]!
  return { score, bands, band, word: g.text, lang: g.lang, range: first ? first.range : null, grades: null, gradeList }
}

/**
 * The score's title (IN-strata §4): the grades' bands (`gradeBandsTitle`), after `Over the birth day: 9.15 to 14.00 (the
 * birth time is unknown).` where the day changes the score, so hovering a range says it is the day's.
 */
export function scoreTitle(d: Pick<StrataData, 'grading'>, sd: DayRange | null): string {
  return sd !== null && sd.lo < sd.hi ? `${scoreRangeTitle(sd)} ${gradeBandsTitle(d.grading)}` : gradeBandsTitle(d.grading)
}

/**
 * The row's accessible name (T1-04): `Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)`; under an unknown
 * time, where the day changes the score, `Moon: 9.15 to 14.00 over the birth day (the birth time is unknown), Some good
 * effects and Middling, bands 2 to 3 of 4`, or with its one grade as a known row has it (IN-strata §4); with no day
 * range, `undetermined over the birth day`.
 */
export function rowName(d: Pick<StrataData, 'grading'>, row: StrataRow): string {
  const w = scoreWords(d, row)
  const sd = row.scoreDay
  const score = !row.open ? w.score : `${sd ? `${truncFixed(sd.lo, 2)} to ${truncFixed(sd.hi, 2)}` : UNDETERMINED} over the birth day (the birth time is unknown)`
  const b = w.bands
  const grade = w.word !== null ? `, ${w.word}${w.band ? `, ${w.band} (${w.range})` : ''}` : w.grades !== null ? `, ${w.grades}${b ? `, bands ${b.a} to ${b.b} of ${b.n}` : ''}` : ''
  return `${row.word}: ${score}${grade}`
}

/**
 * A varga sign's changes within ±U in words (VA1, IN-strata §4a): `Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the
 * recorded time`: the signs in the label mode, the parts' names where the engine gives them (BT2) as every view writes
 * them (model/vargaNames `partName`, SCOPE C37: Devanagari under the Devanagari labels), the instant as the intake's
 * stability sheet writes it (whole seconds, truncated); the changes joined by `; `.
 */
export function changeWords(varga: VargaKey, cs: readonly SensitivityChange[], mode: LabelMode): string {
  return cs
    .map((c) => `${c.from === null ? '' : signName(c.from, mode)} to ${c.to === null ? '' : signName(c.to, mode)}${c.part ? ` (${partName(varga, c.part.fromName, mode)} to ${partName(varga, c.part.toName, mode)})` : ''} ${fromRecordedTimeText(c.atMs)}`)
    .join('; ')
}

/**
 * A sign's changes within ±U as a glyph row's label title says them (a scored row's cell's name says them after its
 * marks, IN-strata §7): `D27 sign changes within the assumed ±5 min: Vṛṣabha to Mithuna …`.
 */
export const changesTitle = (varga: VargaKey, c: SignChanges): string => `${varga} sign changes within ${c.within}: ${c.words}`

/** A weight in figures (`3`, `0.5`, `3.5`): the engine's number as written (the Viṃśopaka bala table's too). */
export const weightText = (w: number): string => String(w)

/**
 * The arrow's words (`exalted`, `debilitated`), `open` after them where the day decides it, or the third case's words
 * (its drawn arrow the day's exaltation, never the working moment's); null where the cell has none.
 */
function arrowWords(m: Pick<StrataMarks, 'arrow' | 'arrowOpen' | 'exaltOpen'>, open: string): string | null {
  return m.exaltOpen ? EXALT_OPEN_WORDS : m.arrow ? `${m.arrow === 'up' ? 'exalted' : 'debilitated'}${m.arrowOpen ? open : ''}` : null
}

/** A column's marks in words (`, lord Moon, exalted`), as its cell's name says them; none where it has none. */
export function marksWords(m: StrataMarks): string {
  return [m.lord ? `lord ${m.lord.word}${m.lordOpen ? ' (varies with birth time)' : ''}` : null, arrowWords(m, ' (varies with birth time)')]
    .filter((x) => x !== null)
    .map((x) => `, ${x}`)
    .join('')
}

/** The same-sign ring's words in a cell's name: `, vargottama`, `, same sign as D1 (varies with birth time)`, … (§3). */
export function sameNote(varga: VargaKey, c: Pick<SignFacts, 'same' | 'outlineOpen'>): string {
  return c.same ? `, ${sameWords(varga)}${c.outlineOpen ? ' (varies with birth time)' : ''}` : c.outlineOpen ? `, ${sameOpenWords(varga)}` : ''
}

/**
 * The cell's accessible name (T1-04): `Jupiter in D9: Vṛṣabha, viśva 5 of 20, weight 3, 0.750 points`, with the
 * column's marks after the sign (`Jupiter in D2: Karka, lord Moon, exalted, …`), an open column's too (they are the
 * sign's, IN-strata §4), in the Matrix's cell's order (W17, IN-strata §8): the sign's varies words, the lord and the
 * arrow, the same-sign ring; then a VA1 change. Latin figures: the callers put them in the Numerals setting's digits
 * (`StrataData.figs`).
 */
export function cellName(row: StrataRow, c: StrataCell): string {
  const moves = c.changes ? `, sign changes within ${c.changes.within}: ${c.changes.words}` : ''
  const sign = `${c.name}${c.signOpen ? ', sign varies with birth time' : ''}${marksWords(c.marks)}${sameNote(c.varga, c)}${moves}`
  // an open column: the day's lowest and highest viśva, and no points (the engine gives no range of them, IN-strata §4)
  if (c.open) return `${row.word} in ${c.varga}: ${sign}, viśva ${c.day ? `${c.day.lo} to ${c.day.hi}` : UNDETERMINED} over the birth day, weight ${weightText(c.weight)}`
  return `${row.word} in ${c.varga}: ${sign}, viśva ${c.vishwa} of 20, weight ${weightText(c.weight)}, ${truncFixed(c.points, 3)} points`
}

/**
 * The card's frame (INSTRUMENTS §1.2, §1.9; IN-strata §4, §5): the caption, what each dimension of the strata is, and the
 * rule line's formula and what the area is. Under an unknown time each step is the day's lowest viśva, so the area is
 * the day's lowest points, not the score, and the two level lines are the day's score range.
 */
export function frameWords(d: Pick<StrataData, 'unknown'>): { caption: string; what: string; whatShort: string } {
  const formula = 'Viṃśopaka = sum of weight × viśva / 20'
  return d.unknown
    ? { caption: 'width = weight · height = lowest viśva · area = lowest points', what: `${formula} · area = the day’s lowest points`, whatShort: formula }
    : { caption: 'width = weight · height = viśva · area = points · level = score', what: `${formula} · area = score`, whatShort: formula }
}

/**
 * The rule's source (INSTRUMENTS §1.9): BPHS ch. 7, the Viṃśopaka weights (vv. 17–25), the viśva of the varga dignity
 * (vv. 21–25) and the formula (vv. 26–27), as vargas §7.1–7.3 cite them. Written as the grading tag beside it writes
 * the work (`grading BPHS 7.26–27`), so the line names it one way, as the Kāraka Ladder's and the River's rule lines cite
 * theirs (`BPHS 32.3–8`; S9 green-up review 2: the source read `Bṛhat Parāśara Horā Śāstra 7.17–27` beside the tag).
 */
export const RULE_SOURCE = 'BPHS 7.17–27'

/** The drawing's accessible name (the card's title and the set). */
export function drawingName(d: Pick<StrataData, 'schemeName'>): string {
  return `Varga Strata, ${d.schemeName}`
}

/**
 * An unscored graha's spoken line (IN-strata §8): every sign it holds in the set, with what its label's marks and its
 * arrow say: `Rāhu, not scored in the Ṣoḍaśavarga: D1 Mīna, D2 Karka (same sign as D1), …, D16 Vṛṣabha (exalted), …`.
 */
export function glyphLine(d: Pick<StrataData, 'schemeName'>, g: GlyphRow): string {
  const signs = g.cells.filter((c) => c.sign !== null).map((c) => `${c.varga} ${glyphWords(c)}`)
  return `${g.word}, not scored in the ${d.schemeName}: ${signs.join(', ')}`
}

/**
 * A sign with what its label's marks say and an unscored row's arrow (`arrow`), in the Matrix's cell's order (W17,
 * IN-strata §8): `Mīna`, `Karka (same sign as D1)`, `Siṃha (vargottama)` on the D9, `Kanyā (sign varies with birth time;
 * whether it is the D1 sign varies with birth time)`, `Vṛścika (debilitated)`. The ring's words are `sameNote`'s, one
 * form of one fact (IN-strata §3): a working-moment D1 sign the day decides is `same sign as D1, varies with birth
 * time` (the comma for the cell name's parenthesis, as an arrow's inside this one), never `whether it is the D1 sign …`.
 */
function signWords(varga: VargaKey, c: Pick<SignFacts, 'name' | 'same' | 'outlineOpen' | 'signOpen'>, arrow: string | null = null): string {
  const ring = c.same ? `${sameWords(varga)}${c.outlineOpen ? ', varies with birth time' : ''}` : c.outlineOpen ? sameOpenWords(varga) : null
  const notes = [c.signOpen ? 'sign varies with birth time' : null, arrow, ring].filter((n) => n !== null)
  return `${c.name}${notes.length ? ` (${notes.join('; ')})` : ''}`
}

/**
 * An unscored row's sign in words with its arrow (`Vṛścika (debilitated)`, `…; exalted, varies with birth time)`, `…;
 * whether it is exalted varies with birth time)`).
 */
function glyphWords(c: GlyphCell): string {
  return signWords(c.varga, c, arrowWords(c.marks, ', varies with birth time'))
}

/** One rung of the card note's ladder: the caption (whole or its first three terms), then what was left out. */
export interface LeftRung {
  caption: string
  /** What was left out, as shown. */
  left: string
  /** The same said to a screen reader, where the shown form is not words (`+12`). */
  said?: string
}

/**
 * The card note's ladder where the drawing left something out for want of room (IN-strata §5; SCOPE C21, C64), longest
 * first, on the kit's rungs (`leftOutRungs`): the caption and the list in words (`leftOutText`), where it has no
 * Devanagari (measured in no face of the kit's); the caption and the count (`12 not drawn for want of room`, `12 not
 * drawn`); the caption's first three terms (width, height, area) and `12 not drawn`; last, those three terms and the
 * compact `+12`, which stands where nothing fits, so what was left out is never invisible. `figs` writes the figures in
 * the Numerals setting's digits. None for nothing left out.
 */
export function leftNoteRungs(caption: string, left: readonly string[], figs: (s: string) => string): LeftRung[] {
  const kit = leftOutRungs(left, figs)
  if (!kit.length) return []
  const [words, count, notDrawn, compact] = [kit[0]!, kit[1]!, kit[2]!, kit[3]!]
  const short = caption.split(' · ').slice(0, 3).join(' · ')
  return [
    ...(/[ऀ-ॿ]/.test(words) ? [] : [{ caption, left: words }]),
    { caption, left: count },
    { caption, left: notDrawn },
    ...(short === caption ? [] : [{ caption: short, left: notDrawn }]),
    { caption: short, left: compact, said: count },
  ]
}

/**
 * The spoken list, one line per item (= Copy as text): the drawing and set, each row, each unscored graha, the signs that
 * change within ±U, what the drawing on screen left out for want of room (`left`, `leftWords`; SCOPE C21), the checks;
 * the figures in the Numerals setting's digits.
 */
export function spokenLines(d: StrataData, left: readonly string[] = []): string[] {
  const head = `${drawingName(d)}: ${d.count} vargas, ${d.weightsWords}, of 20. Columns: ${d.columns.map((c) => `${c.varga} weight ${weightText(c.weight)}`).join(', ')}`
  // the settings in force that the rule line tags as disputed, unverified or the app's own
  const noted = d.tags.filter((t) => t.note)
  const rules = noted.length ? [`Rules in force: ${noted.map((t) => `${t.text.replace(/\u00A0/g, ' ')} (${t.note})`).join('; ')}`] : []
  // the signs that change within ±U (VA1, IN-strata §4a), the scored rows' then the unscored grahas', in column order
  const movedIn = (word: string, cells: readonly (SignFacts & { varga: VargaKey })[]): string[] => cells.flatMap((c) => (c.changes ? [`${word} ${c.varga} ${c.changes.words}`] : []))
  const moved = [...d.rows.flatMap((r) => movedIn(r.word, r.cells)), ...d.glyphs.flatMap((g) => movedIn(g.word, g.cells))]
  const sens = d.within === null ? [] : [`Sign changes within ${d.within}: ${moved.length ? moved.join('; ') : 'none'}`]
  const lost = leftOutText(left)
  const shortOf = lost === null ? [] : [lost]
  return [head, ...rules, ...d.rows.map((r) => rowName(d, r)), ...d.glyphs.map((g) => glyphLine(d, g)), ...sens, ...shortOf, `Checks: ${d.checks.map((c) => c.text).join(' · ')}`].map(d.figs)
}

/**
 * The grading tag of the rule line (IN-strata §5) and its title, which says what is the app's under that grading: under
 * BPHS 7.26–27 the bands are the text's and only the band a score of exactly 5, 10 or 15 takes is the app's; under
 * Santhanam's the bands are his own assignment and their boundary handling the app's.
 */
export function gradingTag(grading: Grading): { text: string; title: string } {
  return grading === 'bphs4'
    ? { text: 'grading BPHS 7.26–27', title: 'Bands of BPHS 7.26–27; which band a score of exactly 5, 10 or 15 takes is an app convention' }
    : { text: 'grading Santhanam', title: 'Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention' }
}

// ---------------------------------------------------------------------------------------------- the layout

export interface ColumnGeo {
  varga: VargaKey
  x: number
  w: number
  cx: number
}

export interface RowGeo {
  graha: PlanetId
  /** The label band's top, the stratum's top and base. */
  yLab: number
  yTop: number
  yBase: number
}

export interface StrataGeo {
  W: number
  H: number
  S: number
  x0: number
  x1: number
  /** The score column's left. */
  xs: number
  h: number
  gap: number
  pitch: number
  cols: ColumnGeo[]
  rows: RowGeo[]
  /** Each unscored graha's glyph row top, and their height (`glyphRowH`). */
  glyphs: { graha: PlanetId; y: number }[]
  glyphH: number
}

/** Column x positions from the weights (exact: the weights are multiples of ½). */
export function columnGeo(columns: readonly StrataColumn[], x0: number, S: number): ColumnGeo[] {
  let acc = 0
  return columns.map((c) => {
    const x = x0 + (S * acc) / 20
    acc += c.weight
    const w = x0 + (S * acc) / 20 - x
    return { varga: c.varga, x, w, cx: x + w / 2 }
  })
}

/** The strip's left edge and width S in a body `W` px wide (IN-strata §1, §2): the row keys and the axis before it, the score after it. */
function stripAt(W: number): { x0: number; S: number } {
  const x0 = G.keyW + G.axW
  return { x0, S: Math.max(0, W - x0 - G.gapS - G.scoreW) }
}

/** The geometry at a box (IN-strata §2). */
export function strataGeo(d: Pick<StrataData, 'columns' | 'rows' | 'glyphs' | 'abLang'>, box: { w: number; h: number }): StrataGeo {
  const W = box.w
  const H = box.h
  const { x0, S } = stripAt(W)
  const x1 = x0 + S
  const xs = x1 + G.gapS
  const nR = d.rows.length
  const nG = d.glyphs.length
  let h: number = G.h
  const gap: number = G.gap
  const glyphH = glyphRowH(d.abLang)
  // under the strata: the glyph rows, else only the last row's pitch foot (the gap's middle) and the focus ring's ink on
  // it, so the rest of that gap is not counted (IN-strata §2: nine strata at h = 40.5, not 40)
  const tail = nG ? nG * glyphH : G.focusW / 2 - gap / 2
  const need = (hh: number): number => G.top0 + nR * (G.labH + hh + gap) + tail
  if (need(h) > H) h = Math.floor(((H - G.top0 - tail) / nR - G.labH - gap) * 2) / 2
  const pitch = G.labH + h + gap
  const rows = d.rows.map((r, i) => {
    const yLab = G.top0 + pitch * i
    return { graha: r.graha, yLab, yTop: yLab + G.labH, yBase: yLab + G.labH + h }
  })
  const g0 = G.top0 + pitch * nR
  const glyphs = d.glyphs.map((g, k) => ({ graha: g.graha, y: g0 + glyphH * k }))
  return { W, H, S, x0, x1, xs, h, gap, pitch, cols: columnGeo(d.columns, x0, S), rows, glyphs, glyphH }
}

/** A step's height above its band base. */
export const stepH = (h: number, vishwa: number): number => (h * vishwa) / 20

/** The level line's height above the base. */
export const levelH = (h: number, score: number): number => (h * score) / 20

/**
 * A stratum's skyline as one closed polygon (the fill): base left, up each step, base right. A column of no width (a
 * MORPH's leaving or entering column at its end) is no column.
 */
export function skyline(cols: readonly { x: number; w: number }[], heights: readonly number[], yBase: number): Pt[][] {
  const run: Pt[] = []
  cols.forEach((c, j) => {
    const s = heights[j]
    if (c.w <= 0 || s === undefined) return
    if (!run.length) run.push([c.x, yBase])
    run.push([c.x, yBase - s], [c.x + c.w, yBase - s])
  })
  if (!run.length) return []
  run.push([run[run.length - 1]![0], yBase])
  return [run]
}

/** The polygon's area (the shoelace sum), for the area = score test. */
export function polygonArea(pts: readonly Pt[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]!
    const [x1, y1] = pts[(i + 1) % pts.length]!
    a += x0 * y1 - x1 * y0
  }
  return Math.abs(a) / 2
}

/** The step edge: the skyline's top as one stroked piece, from the base up each step and down to the base. */
export function edgePieces(cols: readonly { x: number; w: number }[], heights: readonly number[], yBase: number): Pt[][] {
  const pts = skyline(cols, heights, yBase)[0]
  return pts ? [pts] : []
}

/**
 * The level line's breaks over the columns whose step top it would double (IN-strata §2): a step top whose clear gap
 * to the line (`yLvl`) is under 3 px is the line over its column, so the line stops at the column's sides and the
 * step's edge is drawn there; the fill meets its edge, never a white sliver under the line. A dignity mark never breaks
 * it: the marks keep clear of the line (`markPlace`).
 */
export function levelBreaks(cols: readonly { x: number; w: number }[], heights: readonly number[], yBase: number, yLvl: number): Box[] {
  const out: Box[] = []
  cols.forEach((c, j) => {
    const s = heights[j]
    if (c.w <= 0 || s === undefined) return
    const y = yBase - s
    if (doubles(y, G.edgeW, yLvl)) out.push({ x0: c.x, y0: Math.min(y, yLvl) - 1, x1: c.x + c.w, y1: Math.max(y, yLvl) + 1 })
  })
  return out
}

/**
 * Whether a horizontal stroke `w` px wide at `y` and the level line at `yLvl` would read as one doubled rule: their clear
 * gap is under 3 px (IN-strata §2, §4).
 */
export const doubles = (y: number, w: number, yLvl: number): boolean => Math.abs(y - yLvl) - w / 2 - G.lvlW / 2 < G.lvlNear - 1e-9

/** An open column's caution band in a row (IN-strata §4). */
export interface Band {
  /** The column's sides. */
  x0: number
  x1: number
  /** The step top, at the day's lowest viśva. */
  yLo: number
  /**
   * Where the wash and the sides end: the band's highest viśva, or the near edge of a line just over it that stands for
   * its top (`bandEnd`).
   */
  yEnd: number
  /** Its dotted top is drawn; false where a line drawn over the column stands for it. */
  top: boolean
}

/**
 * Where an open column's band ends (IN-strata §4): at its highest viśva `yHi`, its dotted top drawn, unless that top's
 * ink would touch the ink of a line drawn over the column (a clear gap under 1 px: a level line `levels` drawn there,
 * `levelsOver`, or the stratum's dashed top at `yTop`). There the line stands for the top, which is left out: a dotted
 * rule on a solid or dashed one reads as one thick rule. The wash and the sides never pass `yHi` but to close on such a
 * line just over it, at its near edge, never its centre (at most 1.5 px over `yHi`); under such a line they keep `yHi`,
 * so the band never ends under the day's highest viśva (R-K).
 */
export function bandEnd(yHi: number, levels: readonly number[], yTop: number): { yEnd: number; top: boolean } {
  const lines = [...levels, yTop].filter((ly) => Math.abs(yHi - ly) - G.cauW / 2 - G.lvlW / 2 < G.touch - 1e-9)
  return lines.length ? { yEnd: Math.min(yHi, ...lines.map((ly) => ly + G.lvlW / 2)), top: false } : { yEnd: yHi, top: true }
}

/**
 * The level lines (at `ys`, drawn as `pieces`, `levelPieces`) that run over the column from x0 to x1: not one broken over
 * it (it would double the step top) nor one left out there (a box's lid).
 */
export const levelsOver = (ys: readonly number[], pieces: readonly (readonly (readonly [Pt, Pt])[])[], x0: number, x1: number): number[] =>
  ys.filter((_, k) => pieces[k]!.some(([a, b]) => Math.min(Math.max(a[0], b[0]), x1) - Math.max(Math.min(a[0], b[0]), x0) > 1e-9))

/**
 * A row's dotted caution outlines (IN-strata §4), one per entry of `bands` (null for a column with no band), in column
 * order: a band's two sides from its step top up to its end, and its top where drawn, broken by `breaks(j)` (the marks
 * standing across it). Two bands side by side (the one's right side on the other's left: no column between, or only
 * a MORPH's column narrowed to nothing) share one side: the left one draws it over both bands' spans (their union, one
 * piece where they meet or overlap) and the right one draws no left side, so no x carries two dash phases. The pieces
 * that meet at a corner are joined.
 */
export function bandOutlines(bands: readonly (Band | null)[], breaks: (j: number) => readonly Box[] = () => []): (Pt[][] | null)[] {
  const meet = (a: Band | undefined, b: Band | undefined): boolean => !!a && !!b && Math.abs(a.x1 - b.x0) < 1e-9
  // the nearest band before or after column j
  const band = (j: number, step: 1 | -1): Band | undefined => {
    for (let k = j + step; k >= 0 && k < bands.length; k += step) if (bands[k]) return bands[k]!
    return undefined
  }
  return bands.map((b, j) => {
    if (!b) return null
    const next = band(j, 1)
    const pieces: Pt[][] = [
      ...(meet(band(j, -1), b) ? [] : [[[b.x0, b.yLo], [b.x0, b.yEnd]] as Pt[]]),
      ...(b.top ? strokePieces([b.x0, b.yEnd], [b.x1, b.yEnd], breaks(j)) : []).map(([p, q]): Pt[] => [p, q]),
      ...(next && meet(b, next) ? sideSpans(b.x1, [b, next]) : [[[b.x1, b.yEnd], [b.x1, b.yLo]] as Pt[]]),
    ]
    const out: Pt[][] = []
    for (const p of pieces) {
      const last = out[out.length - 1]
      const e = last?.[last.length - 1]
      if (last && e && Math.abs(e[0] - p[0]![0]) < 1e-9 && Math.abs(e[1] - p[0]![1]) < 1e-9) last.push(...p.slice(1))
      else out.push([...p])
    }
    return out
  })
}

/** A shared side at `x` over the bands' spans: their union, each piece from its top down to its foot. */
function sideSpans(x: number, bands: readonly Band[]): Pt[][] {
  const spans = bands.map((b): [number, number] => [b.yEnd, b.yLo]).sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  for (const [t, f] of spans) {
    const last = out[out.length - 1]
    if (last && t <= last[1] + 1e-9) last[1] = Math.max(last[1], f)
    else out.push([t, f])
  }
  return out.map(([t, f]): Pt[] => [
    [x, t],
    [x, f],
  ])
}

/**
 * The level lines' join (IN-strata §4): where the day's two level lines (`pieces`, at `ys`) stand under 3 px apart, centre
 * to centre, a vertical 1 px stroke spanning both and at least 5 px, flush with the last x at which both still run (their
 * ends by the score column, or where each is broken over the last column, the end they share; else where the shorter
 * ends), so the pair reads as a range closed by a bracket; null where they stand 3 px or more apart, or share no run.
 */
export function levelJoin(ys: readonly number[], pieces: readonly (readonly (readonly [Pt, Pt])[])[]): [Pt, Pt] | null {
  if (ys.length !== 2 || pieces.length !== 2 || Math.abs(ys[0]! - ys[1]!) >= G.lvlJoin - 1e-9) return null
  // the right end of each run the two lines share
  const span = (p: readonly [Pt, Pt]): [number, number] => [Math.min(p[0][0], p[1][0]), Math.max(p[0][0], p[1][0])]
  const both = pieces[0]!.flatMap((a) => pieces[1]!.map((b) => [Math.max(span(a)[0], span(b)[0]), Math.min(span(a)[1], span(b)[1])] as const)).filter(([lo, hi]) => hi - lo > 1e-9)
  if (!both.length) return null
  const end = Math.max(...both.map(([, hi]) => hi))
  const mid = (ys[0]! + ys[1]!) / 2
  const half = Math.max(G.joinH / 2, Math.abs(ys[0]! - ys[1]!) / 2 + G.lvlW / 2)
  const x = end - G.lvlW / 2
  return [
    [x, mid - half],
    [x, mid + half],
  ]
}

/**
 * The level line's pieces (IN-strata §2): from the strip's start to 3 px short of the score column at `yLvl`, broken
 * over each column whose step top it would double (`levelBreaks`). Where the last column breaks, the 9 px left in the
 * gap before the score is not drawn: alone at the numeral's middle it read as a minus sign (`−11.35`), and the last
 * column's step edge, which stands for the line there, leads to the numeral instead. A piece between two breaks whose
 * step edges touch it (their ink under 1 px from its ink), over columns that all rise over it, is not drawn either:
 * inside their fill and in line with the edges either side, it closed the tall columns' feet, so they read as a box
 * standing on the skyline (`lid`); the edges either side stand for the line there. Nor is one shorter than `notchW` over
 * columns that all fall under it: in line with the step tops either side, it closed the notch into a box with a lid.
 */
export function levelPieces(cols: readonly { x: number; w: number }[], heights: readonly number[], yBase: number, yLvl: number, geo: Pick<StrataGeo, 'x0' | 'x1' | 'xs'>): [Pt, Pt][] {
  const touches = (j: number): boolean => j >= 0 && Math.abs(yBase - heights[j]! - yLvl) - G.edgeW / 2 - G.lvlW / 2 < G.touch - 1e-9
  // the column of some width whose right side (`right`) or left side stands at x
  const sideAt = (x: number, right: boolean): number => cols.findIndex((c) => c.w > 0 && Math.abs((right ? c.x + c.w : c.x) - x) < 1e-9)
  // every column of some width under the piece from a to b rises over the line (`up`) or falls under it
  const all = (a: number, b: number, up: boolean): boolean => cols.every((c, j) => c.w <= 0 || c.x + c.w <= a + 1e-9 || c.x >= b - 1e-9 || (yBase - heights[j]! < yLvl) === up)
  const lid = ([a, b]: [Pt, Pt]): boolean => touches(sideAt(a[0], true)) && touches(sideAt(b[0], false)) && (all(a[0], b[0], true) || (b[0] - a[0] < G.notchW - 1e-9 && all(a[0], b[0], false)))
  return strokePieces([geo.x0, yLvl], [geo.xs - G.lvlEnd, yLvl], levelBreaks(cols, heights, yBase, yLvl)).filter((p) => p[0][0] < geo.x1 - 1e-9 && !lid(p))
}

/** Whether a level line's pieces run over a column (some length of it), so a mark there keeps clear of the line. */
const runsOver = (pieces: readonly (readonly [Pt, Pt])[], c: { x: number; w: number }): boolean =>
  pieces.some(([a, b]) => Math.min(Math.max(a[0], b[0]), c.x + c.w) - Math.max(Math.min(a[0], b[0]), c.x) > 1e-9)

/**
 * The cells' pointer targets along a row (IN-strata §7): the row cut at the column boundaries, each boundary moved
 * as little as it can (least squares) so that every cell is at least 24 px wide (WCAG 2.5.8). Wide columns keep their
 * sides; a run of narrow columns spreads into its wide neighbours, so the targets partition the strip: no gap, no
 * overlap, and each column's centre (its label and marks) in its own target. Each spans `y0`–`y1`, the row's pitch.
 */
export function hitBoxes(cols: readonly ColumnGeo[], y0: number, y1: number): Box[] {
  const n = cols.length
  if (!n) return []
  // boundaries b_0 … b_n (b_0 and b_n fixed); with c_j = b_j − 24·j the targets are ≥ 24 px iff c is nondecreasing,
  // so the least-squares boundaries are the isotonic regression of the true ones (pool adjacent violators), clamped
  // to the fixed ends
  const b = [...cols.map((c) => c.x), cols[n - 1]!.x + cols[n - 1]!.w]
  const lo = b[0]!
  const hi = b[n]! - G.hit * n
  const blocks: { sum: number; count: number }[] = []
  for (let j = 1; j < n; j++) {
    blocks.push({ sum: b[j]! - G.hit * j, count: 1 })
    while (blocks.length > 1 && blocks[blocks.length - 2]!.sum / blocks[blocks.length - 2]!.count > blocks[blocks.length - 1]!.sum / blocks[blocks.length - 1]!.count) {
      const top = blocks.pop()!
      const under = blocks[blocks.length - 1]!
      under.sum += top.sum
      under.count += top.count
    }
  }
  const c: number[] = [lo]
  for (const k of blocks) for (let i = 0; i < k.count; i++) c.push(Math.min(Math.max(k.sum / k.count, lo), Math.max(lo, hi)))
  c.push(b[n]! - G.hit * n)
  const edge = c.map((v, j) => (j === 0 ? b[0]! : j === n ? b[n]! : v + G.hit * j))
  return cols.map((_, j) => ({ x0: edge[j]!, y0, x1: edge[j + 1]!, y1 }))
}

/**
 * The score block's lines about the score (IN-strata §3), each line's em centre: all under it where they fit the zone,
 * else all over it, else the fewest over it that let the rest fit under; where no split fits, the one that leaves the
 * zone least (`linesFit` says so; the audit names what is left out of the zone).
 */
export function scoreLineCentres(ly: number, n: number, zoneTop: number, zoneBottom: number): number[] {
  const split = (k: number): number[] => [
    ...Array.from({ length: k }, (_, i) => ly - G.scToLine - (k - 1 - i) * G.linePitch),
    ...Array.from({ length: n - k }, (_, i) => ly + G.scToLine + i * G.linePitch),
  ]
  const out = (ys: readonly number[]): number => linesOut(ys, zoneTop, zoneBottom)
  const order = [0, n, ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => i + 1)]
  let best = split(0)
  for (const k of order) {
    const ys = split(k)
    if (out(ys) <= 1e-9) return ys
    if (out(ys) < out(best)) best = ys
  }
  return best
}

/** How far a block's 10 px lines (em centres, top first) leave the zone, above and below together. */
function linesOut(ys: readonly number[], zoneTop: number, zoneBottom: number): number {
  const lnHalf = emHalf(10)
  return ys.length ? Math.max(0, zoneTop - (ys[0]! - lnHalf)) + Math.max(0, ys[ys.length - 1]! + lnHalf - zoneBottom) : 0
}

/** Whether a block's lines lie inside the zone. */
export const linesFit = (ys: readonly number[], zoneTop: number, zoneBottom: number): boolean => linesOut(ys, zoneTop, zoneBottom) <= 1e-9

/** A grade word in lines no wider than the score column, broken at its spaces (a word wider than the column stands alone). */
export function wrapWords(text: string, width: number, measure: MeasureFn): string[] {
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word
    if (!cur || measure(next, 10, 400) <= width + 1e-9) cur = next
    else {
      lines.push(cur)
      cur = word
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/**
 * The Matrix's up or down arrow (components/Icon `arrowu`, `arrowd` at 10 px) about an em centre: shaft and head, the
 * one glyph of the fact on both surfaces (W3: no text arrow).
 */
export function arrowPieces(cx: number, cy: number, dir: 'up' | 'down'): Pt[][] {
  const s = dir === 'up' ? -1 : 1
  const tip: Pt = [cx, cy + s * G.arrowShaft]
  const back = cy + s * (G.arrowShaft - G.arrowW)
  return [
    [[cx, cy - s * G.arrowShaft], tip],
    [[cx - G.arrowW, back], tip, [cx + G.arrowW, back]],
  ]
}

/** The arrow's half height to its ink (round caps reach half the stroke past each end). */
export const ARROW_HALF = G.arrowShaft + G.arrowStroke / 2

/** The arrow's ink box (its strokes' extent). */
export function arrowBox(cx: number, cy: number): Box {
  const hw = G.arrowW + G.arrowStroke / 2
  return { x0: cx - hw, y0: cy - ARROW_HALF, x1: cx + hw, y1: cy + ARROW_HALF }
}

/**
 * The varies rule under a 10 px text (W18, the shared `.vy` depth): its y (the 1 px rule's centre) from the text's
 * baseline, 3 px under Latin and 0.42 em under Devanagari.
 */
export const vyRule = (baseline: number, lang: string | undefined): number => baseline + (lang === 'sa-Deva' ? G.vyDeva : G.vyLatin) + G.ulRule / 2

/** The label rule (IN-strata §3): a sign `tw` px wide shows in its column iff its width and `labPad` each side fit. */
const labelFits = (tw: number, cg: Pick<ColumnGeo, 'w'>): boolean => tw + 2 * G.labPad <= cg.w + 1e-9

/**
 * Whether the strata of `d`, laid out `w` px wide, draw a dotted same-sign outline (IN-strata §4, The view's note): a
 * cell of a scored row or a glyph row whose sameness with D1 the birth day decides (`outlineOpen`) and whose sign the
 * label rule draws, its outline drawn with it (`signLabel`). A sign left out for want of room takes its outline with
 * it, and the list of what was left out says it in words. The columns are the layout's at that width (`stripAt`).
 */
export function dottedRingDrawn(d: StrataData, w: number, measure: MeasureFn): boolean {
  const { x0, S } = stripAt(w)
  const cols = columnGeo(d.columns, x0, S)
  return [...d.rows, ...d.glyphs].some((r) => r.cells.some((c, j) => c.outlineOpen && c.sign !== null && labelFits(measure(c.ab, 10, 500), cols[j]!)))
}

/**
 * A sign label in its column where it fits (the label rule, IN-strata §3), its em centre at cy: the abbreviation; the
 * Matrix's ring (`RING`: 6.5 px over the em centre to 7 under it, fitted to the ink under Devanagari; 2 px rounded),
 * solid for the D1 sign and dotted where that comparison changes within the birth day; an open sign grey over its
 * varies rule at the shared depth (W18), and a sign that changes within ±U (VA1, IN-strata §4a) over a dotted caution
 * rule at that depth. In a ring the rule is the ring's
 * foot: a dotted ring's foot is dotted already, and a solid ring around a ruled sign draws its foot as the rule. Given
 * `figs` (a glyph row, which no target covers), the open sign and the dotted ring carry the unknown-time title and a
 * ruled sign its changes (`figs` puts their figures in the Numerals setting's digits); with none (a scored row) the
 * cell's target says them (IN-strata §7). The text carries the sign and whether it is outlined (`data-same`, for T-EQ). A sign the
 * column cannot hold is counted (`labelsLeft`) and not drawn (false): the caller lists it in words (`leftWords`, SCOPE
 * C21), and the cell's name says it.
 */
function signLabel(sb: SceneBuilder, measure: MeasureFn, id: string, cg: ColumnGeo, cy: number, graha: PlanetId, sign: number, c: SignFacts, lang: string | undefined, figs: ((s: string) => string) | null): boolean {
  const tw = measure(c.ab, 10, 500)
  if (!labelFits(tw, cg)) {
    sb.count('labelsLeft')
    return false
  }
  const data = { graha, varga: cg.varga, sign, same: c.same ? 1 : 0 }
  const base = cy + emLift(10)
  const title = figs === null ? undefined : c.signOpen ? VARIES_TITLE : c.changes ? figs(changesTitle(cg.varga, c.changes)) : undefined
  sb.text({ id, x: cg.cx, y: base, text: c.ab, size: 10, weight: 500, cls: c.signOpen ? 'st-lab st-vary' : 'st-lab', anchor: 'middle', data, ...(title ? { title } : {}), ...(lang ? { lang } : {}) })
  // the rule under the sign: the varies rule (W18), or the caution rule of a sign that changes within ±U (a known time)
  const rule = c.signOpen ? 'st-ul' : c.changes ? 'st-sens' : null
  const ruleData = { graha, varga: cg.varga }
  const x0 = cg.cx - tw / 2 - G.labPad
  const x1 = cg.cx + tw / 2 + G.labPad
  const ring = ringOf(lang)
  const y0 = cy - ring.up
  const y1 = cy + ring.down
  const ringed = c.same || c.outlineOpen
  if (ringed && rule && !c.outlineOpen) {
    sb.path('static', [[[x0, y1], [x0, y0], [x1, y0], [x1, y1]]], 'st-ol', { data })
    sb.line('static', [x0, y1], [x1, y1], rule, { data: ruleData })
  } else if (ringed) sb.rect('static', x0, y0, x1 - x0, y1 - y0, c.outlineOpen ? 'st-ol st-olv' : 'st-ol', { stroked: true, data, ...(c.outlineOpen && figs !== null ? { title: VARIES_TITLE } : {}) })
  else if (rule) {
    const y = vyRule(base, lang)
    sb.line('static', [cg.cx - tw / 2, y], [cg.cx + tw / 2, y], rule, { data: ruleData })
  }
  return true
}

/**
 * An unscored row's arrow beside its drawn sign (IN-strata §3, An unscored row's arrows): the Matrix's arrow on the
 * sign's em centre, its ink 3.5 px after the sign's box (1 px clear of where a same-sign ring's ink ends), grey where the
 * birth day decides it, titled with its cell's words (a glyph row has no target). As in the Matrix's cell, an arrow
 * whose sign the day decides greys over the sign's own rule and takes none of its own; one the day decides while its
 * sign holds takes its own dotted rule 1 px under its ink. Where its ink would end within `labPad` of the column's right
 * side it is left out, counted (`marksLeft`) and listed in words (SCOPE C21).
 */
function glyphArrow(sb: SceneBuilder, measure: MeasureFn, cg: ColumnGeo, cy: number, g: GlyphRow, c: GlyphCell, figs: (s: string) => string, left: string[]): void {
  const dir = c.marks.arrow!
  const hw = G.arrowW + G.arrowStroke / 2
  const x0 = cg.cx + measure(c.ab, 10, 500) / 2 + G.labPad + G.ringW / 2 + G.ringClear
  if (x0 + 2 * hw > cg.x + cg.w - G.labPad + 1e-9) {
    sb.count('marksLeft')
    left.push(`${g.word} ${c.varga} ${dir === 'up' ? 'exalted' : 'debilitated'} arrow`)
    return
  }
  const cx = x0 + hw
  sb.path('static', arrowPieces(cx, cy, dir), c.marks.arrowOpen ? 'st-ar st-arv' : 'st-ar', { data: { graha: g.graha, varga: c.varga, dir }, title: figs(`${g.word} in ${c.varga}: ${c.name}${marksWords(c.marks)}`) })
  // the Matrix's open arrow on a held sign (`.avar`): grey over a dotted rule 1 px under its ink
  if (c.marks.arrowOpen && !c.signOpen) {
    const b = arrowBox(cx, cy)
    sb.line('static', [b.x0, b.y1 + G.ulRule + G.baseW / 2], [b.x1, b.y1 + G.ulRule + G.baseW / 2], 'st-ul', { data: { graha: g.graha, varga: c.varga } })
  }
  sb.count('arrows')
}

/** How far a mark reaches about its em centre (px): its ink up and down, and its box's half height (the audit's box). */
export interface MarkReach {
  up: number
  down: number
  half: number
}

/** The arrow (its ink is its box, round caps included). */
export const ARROW_REACH: MarkReach = { up: ARROW_HALF, down: ARROW_HALF, half: ARROW_HALF }

/**
 * An arrow the birth day decides (the Matrix's open arrow, or the arrow of a sign the day decides), its dotted rule 1 px
 * under its ink, reaching 2 px further down.
 */
export const ARROW_OPEN_REACH: MarkReach = { up: ARROW_HALF, down: ARROW_HALF + G.ulRule + G.baseW, half: ARROW_HALF }

/**
 * A lord's abbreviation, 600 10 px, by its ink as measured in the bundled faces (Chromium's actualBoundingBox at 1x;
 * IN-strata §3): Inter's Latin abbreviations reach 7.37 px over the baseline (the S of `Su` and `Sa`; 7.28 the rest) and
 * 0.11 under it; Noto Sans Devanagari's 8.41 over (the anusvāra of चं and मं) and 2.77 under (the ू of सू; ु 2.68). The
 * baseline is emLift(10) under the em centre; the box is the em box.
 */
export const LORD_REACH: Readonly<Record<'latin' | 'deva', MarkReach>> = {
  latin: { up: 7.38 - emLift(10), down: 0.12 + emLift(10), half: emHalf(10) },
  deva: { up: 8.41 - emLift(10), down: 2.77 + emLift(10), half: emHalf(10) },
}

/** The lord of a sign the birth day decides: grey over its varies rule (W18), which reaches under its ink. */
export const LORD_OPEN_REACH: Readonly<Record<'latin' | 'deva', MarkReach>> = {
  latin: { ...LORD_REACH.latin, down: emLift(10) + G.vyLatin + G.ulRule },
  deva: { ...LORD_REACH.deva, down: emLift(10) + G.vyDeva + G.ulRule },
}

/**
 * A mark's annotation line, its em centre's height over the band base: 6.5 px (R9), raised where its ink would come
 * nearer the base's ink than 1 px (a Devanagari lord's ू, an open arrow's rule).
 */
export function markLine(r: MarkReach): number {
  return Math.max(G.markC, G.baseW / 2 + G.baseClear + r.down)
}

/**
 * Where a column's dignity marks stand (IN-strata §3): `inside` its step on their line; `on` the step, standing 1.5 px
 * clear above the edge's ink; `over` a level line of the score (or an open column's band top, IN-strata §4), 1.5 px
 * clear above it, inside the band.
 */
export type MarkPlace = { at: 'inside' } | { at: 'on' } | { at: 'over'; ly: number }

/**
 * A mark's em centre at a place in a column whose step stands `s` over the base: inside on the row's line (`line`, its
 * height over the base, `placeRowMarks`); on the step or over the level line, the lower of its ink and its box 1.5 px
 * clear above the step edge's ink or the line's.
 */
export function markCentre(yBase: number, s: number, r: MarkReach, place: MarkPlace, line: number): number {
  const below = Math.max(r.down, r.half)
  if (place.at === 'inside') return yBase - line
  if (place.at === 'on') return yBase - s - G.edgeW / 2 - G.lvlClear - below
  return place.ly - G.lvlW / 2 - G.lvlClear - below
}

/** The joint reach of a column's marks, placed as one (IN-strata §3): the furthest ink up and down, the taller box. */
export function pairReach(rs: readonly MarkReach[]): MarkReach {
  return { up: Math.max(...rs.map((r) => r.up)), down: Math.max(...rs.map((r) => r.down)), half: Math.max(...rs.map((r) => r.half)) }
}

/**
 * Whether a mark at em centre `cy` stands clear in its column (IN-strata §3, §4): its ink 1 px or more over the base's
 * ink; its ink and box 1 px or more under the band top's ink; wholly above the step edge (the lower of its ink and box
 * 1.5 px clear of the edge's ink) or wholly under it (its ink 1.5 px clear, and the edge's line clear of its box); wholly
 * above each level line (`lines`), ink and box 1.5 px clear of the line's ink, or wholly under it, its ink 1.5 px clear
 * and its box clear of the line's ink (the em box reaches over a lord's ink: 1.28 px over a Devanagari one's); and
 * wholly above or under an open column's band top (`top`), its ink 1.5 px clear of the band top's ink and its box clear
 * of the outline.
 */
export function markClear(cy: number, r: MarkReach, band: { yTop: number; yBase: number }, s: number, lines: readonly number[], top: number | null): boolean {
  const up = Math.max(r.up, r.half)
  const down = Math.max(r.down, r.half)
  const step = band.yBase - s
  const e = 1e-9
  if (cy + r.down > band.yBase - G.baseW / 2 - G.baseClear + e) return false
  if (cy - up < band.yTop + G.baseW / 2 + G.baseClear - e) return false
  const overEdge = cy + down <= step - G.edgeW / 2 - G.lvlClear + e
  const underEdge = cy - r.up >= step + G.edgeW / 2 + G.lvlClear - e && cy - r.half > step - e
  if (!overEdge && !underEdge) return false
  // `boxOver`: the box's clearance from the line's ink where the mark stands over the line; under it, none beyond the ink
  const clearOf = (ly: number, boxOver: number): boolean =>
    (cy + r.down <= ly - G.lvlW / 2 - G.lvlClear + e && cy + r.half <= ly - G.lvlW / 2 - boxOver + e) ||
    (cy - r.up >= ly + G.lvlW / 2 + G.lvlClear - e && cy - r.half >= ly + G.lvlW / 2 - e)
  return lines.every((ly) => clearOf(ly, G.lvlClear)) && (top === null || clearOf(top, 0))
}

/**
 * Where a column's marks stand (IN-strata §3), both alike, on one em centre (`pairReach`): on the row's line (`line`)
 * inside the step (under its edge, the ink 1.5 px clear of the edge's) where they all stand clear there (`markClear`),
 * else on the step, else over each level line and an open column's band top (`top`) in turn, the lowest first; null
 * where no place is clear for them all (a level line is never broken for a mark). At h = 52 a viśva-5 step (13 px) holds an arrow (2.2 px clear of the
 * edge's ink, 2.5 px of the base's) and a Latin lord on the 6.5 px line; a viśva-0 column (no step) holds none inside,
 * so its marks stand on the base.
 */
export function markPlace(reaches: readonly MarkReach[], band: { yTop: number; yBase: number }, s: number, lines: readonly number[], top: number | null, line: number): MarkPlace | null {
  const over = [...lines, ...(top === null ? [] : [top])].sort((a, b) => b - a).map((ly): MarkPlace => ({ at: 'over', ly }))
  const places: MarkPlace[] = [{ at: 'inside' }, { at: 'on' }, ...over]
  const under = (r: MarkReach): boolean => band.yBase - line - r.up >= band.yBase - s + G.edgeW / 2 + G.lvlClear - 1e-9
  const joint = pairReach(reaches)
  return places.find((p) => (p.at !== 'inside' || reaches.every(under)) && reaches.every((r) => markClear(markCentre(band.yBase, s, joint, p, line), r, band, s, lines, top))) ?? null
}

/** A dignity mark as placed in its row (IN-strata §3, §4). */
export interface PlacedMark {
  kind: 'lord' | 'arrow'
  /** Its column. */
  j: number
  /** Its centre: the arrow's, the lord's em box's. */
  cx: number
  cy: number
  /** What it covers, ink and box (an open mark's rule too). */
  extent: Box
  at: MarkPlace['at']
  /** It stands across its open column's band top, whose outline breaks under it (IN-strata §4). */
  across: boolean
}

/**
 * A row's dignity marks (IN-strata §3, §4): in each column with marks, the lord and the arrow side by side (the lord
 * first, the arrow 2 px after it, the pair centred, on one em centre) where the column holds both within w − 4 px and a
 * place (`markPlace`) keeps them both clear, else the arrow alone, else the lord alone; a place clear of an open
 * column's band top first, else one across it; clear of each level line (at `levels`, its pieces `levelLines`) drawn over the
 * column (one broken over it, `levelPieces`, is not there: a step's edge stands for it). Every mark standing inside its step stands on the row's
 * one line: of the lines its marks need (`markLine`), the one at which the most arrows are drawn, then the most marks,
 * then the most stand inside, the lowest on a tie; a column its step cannot hold there, but can on its own line under
 * 1 px lower, stands inside on that. `left` lists the marks not drawn, by column (each still named in its cell, and
 * listed in words by the caller, SCOPE C21).
 */
export function placeRowMarks(cells: readonly StrataCell[], cols: readonly ColumnGeo[], band: { yTop: number; yBase: number }, lows: readonly number[], highs: readonly number[], levels: readonly number[], levelLines: readonly (readonly [Pt, Pt])[][], lang: string | undefined, measure: MeasureFn): { marks: PlacedMark[]; left: { j: number; lord: boolean; arrow: boolean }[]; line: number } {
  const aw = 2 * (G.arrowW + G.arrowStroke / 2)
  const script = lang ? 'deva' : 'latin'
  const want = cells.flatMap((c, j) => {
    const { lord, lordOpen, arrow, arrowOpen } = c.marks
    if (!lord && !arrow) return []
    const room = cols[j]!.w - 2 * G.labPad + 1e-9
    const lw = lord ? measure(lord.text, 10, 600) : 0
    const lordReach = (lordOpen ? LORD_OPEN_REACH : LORD_REACH)[script]
    const arrowReach = arrowOpen ? ARROW_OPEN_REACH : ARROW_REACH
    // the choices in order, each the column can hold: the pair, the arrow alone, the lord alone
    const choices = [
      ...(lord && arrow && lw + G.markGap + aw <= room ? [{ lord: true, arrow: true }] : []),
      ...(arrow && aw <= room ? [{ lord: false, arrow: true }] : []),
      ...(lord && lw <= room ? [{ lord: true, arrow: false }] : []),
    ]
    return [{ j, lw, lordReach, arrowReach, choices, lord: lord !== null, arrow: arrow !== null, top: c.open ? band.yBase - highs[j]! : null }]
  })
  type Want = (typeof want)[number]
  const reachesOf = (w: Want, ch: { lord: boolean; arrow: boolean }): MarkReach[] => [...(ch.lord ? [w.lordReach] : []), ...(ch.arrow ? [w.arrowReach] : [])]
  // a column's marks at the row's line: the first choice with a place, clear of the band top where one is, else across
  // it; inside on the column's own line where the step cannot hold them on the row's and that line is under 1 px lower
  const placeAt = (w: Want, line: number) => {
    const s = lows[w.j]!
    const drawn = levels.filter((_, k) => runsOver(levelLines[k]!, cols[w.j]!))
    for (const ch of w.choices) {
      const rs = reachesOf(w, ch)
      const at = (l: number) => {
        const clear = markPlace(rs, band, s, drawn, w.top, l)
        const place = clear ?? (w.top === null ? null : markPlace(rs, band, s, drawn, null, l))
        return place ? { ...ch, place, across: clear === null, line: l } : null
      }
      const onRow = at(line)
      const own = Math.max(...rs.map(markLine))
      const onOwn = onRow?.place.at !== 'inside' && own < line && line - own < G.lineSlack - 1e-9 ? at(own) : null
      if (onOwn?.place.at === 'inside') return onOwn
      if (onRow) return onRow
    }
    return null
  }
  const lines = [...new Set([G.markC, ...want.flatMap((w) => w.choices.flatMap((ch) => reachesOf(w, ch)).map(markLine))])].sort((a, b) => a - b)
  // the line that draws the most arrows, then the most marks, then stands the most inside; the lowest on a tie
  const count = (placed: readonly (ReturnType<typeof placeAt> | null)[], of: (p: NonNullable<ReturnType<typeof placeAt>>) => number): number => placed.reduce((n, p) => n + (p ? of(p) : 0), 0)
  const score = (placed: readonly (ReturnType<typeof placeAt> | null)[]): number[] => [
    count(placed, (p) => (p.arrow ? 1 : 0)),
    count(placed, (p) => (p.lord ? 1 : 0) + (p.arrow ? 1 : 0)),
    count(placed, (p) => (p.place.at === 'inside' ? (p.lord ? 1 : 0) + (p.arrow ? 1 : 0) : 0)),
  ]
  const better = (a: readonly number[], b: readonly number[]): boolean => {
    const k = a.findIndex((x, i) => x !== b[i])
    return k >= 0 && a[k]! > b[k]!
  }
  const best = lines
    .map((line) => {
      const placed = want.map((w) => placeAt(w, line))
      return { line, placed, score: score(placed) }
    })
    .reduce((a, b) => (better(b.score, a.score) ? b : a))
  const marks: PlacedMark[] = []
  const left: { j: number; lord: boolean; arrow: boolean }[] = []
  want.forEach((w, k) => {
    const p = best.placed[k]
    const out = { j: w.j, lord: w.lord && !p?.lord, arrow: w.arrow && !p?.arrow }
    if (out.lord || out.arrow) left.push(out)
    if (!p) return
    const cg = cols[w.j]!
    const s = lows[w.j]!
    const span = (p.lord ? w.lw : 0) + (p.lord && p.arrow ? G.markGap : 0) + (p.arrow ? aw : 0)
    const x0 = cg.cx - span / 2
    // the column's marks on one em centre, by their joint reach
    const cy = markCentre(band.yBase, s, pairReach(reachesOf(w, p)), p.place, p.line)
    const extent = (cx: number, half: number, r: MarkReach): Box => ({ x0: cx - half, y0: cy - Math.max(r.up, r.half), x1: cx + half, y1: cy + Math.max(r.down, r.half) })
    if (p.lord) marks.push({ kind: 'lord', j: w.j, cx: x0 + w.lw / 2, cy, extent: extent(x0 + w.lw / 2, w.lw / 2, w.lordReach), at: p.place.at, across: p.across })
    if (p.arrow) marks.push({ kind: 'arrow', j: w.j, cx: x0 + span - aw / 2, cy, extent: extent(x0 + span - aw / 2, aw / 2, w.arrowReach), at: p.place.at, across: p.across })
  })
  return { marks, left, line: best.line }
}

/**
 * A header key's leader (IN-strata §2), or null where it needs none. A key whose centre `at` still stands over its own
 * column, within half the column or 1.5 px of its true centre, reads as that column's: no leader (a tick under it would
 * read as a mark on the varga). A key packed off its column gets a slant from 2 px under its centre (`box`) to the
 * column's true centre at y 30 (`G.leaderEnd` over the first label band), so its two ends differ in x by the key's
 * displacement.
 */
export function keyLeader(c: ColumnGeo, at: number, box: Box): Pt[] | null {
  if (Math.abs(at - c.cx) < Math.max(G.leaderMin, c.w / 2)) return null
  return [
    [at, box.y1 + G.keyClear],
    [c.cx, G.top0 - G.leaderEnd],
  ]
}

/**
 * A scored row's pitch (IN-strata §3, §7): its label band, its stratum and the halves of the gaps about them, so the rows'
 * pitches tile the strata. The row's washes and its cells' targets cover it, and its cells' focus rings stand on its top
 * and foot, the gaps' middles: the 17 px label band's top 3 px hold that line's 2 px ink 1.5 px clear of the base ink of
 * the stratum above and 1.34 px or more of the row's same-sign rings (§2), and the line stands 3.61 px over the em box of
 * the next row's labels and 3.445 px under the row's own lowest marks' boxes, more than IK.md §4's 2 px (S9 wave 3 review
 * 2: under the 14 px band the pitch was raised over the rings and cut short over the next row's labels, and its focus
 * ring touched both base lines and the rings).
 */
export function rowPitch(geo: Pick<StrataGeo, 'rows' | 'gap'>, i: number): { y0: number; y1: number } {
  const r = geo.rows[i]!
  return { y0: r.yLab - geo.gap / 2, y1: r.yBase + geo.gap / 2 }
}

/** The pieces of [lo, hi] left once the open intervals `cuts` are taken off, in order. */
function keptRuns(lo: number, hi: number, cuts: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = []
  let at = lo
  for (const [a, b] of [...cuts].sort((p, q) => p[0] - q[0])) {
    if (b <= at) continue
    if (a > at) out.push([at, Math.min(a, hi)])
    at = b
    if (at >= hi) return out
  }
  out.push([at, hi])
  return out
}

/**
 * The focused cell's focus ring as drawn (IN-strata §7): `cellRing`'s rectangle, stroked `G.focusW`, less every stretch
 * whose ink would come within `G.focusClear` of a same-sign ring's ink (its own cell's, or a neighbour's reaching over the
 * column's edge): in a narrow column a ringed sign's ring stands on the column's edges, under the ring's sides, so the
 * sides stop 1 px short of it, over and under, and the sign keeps its whole ring while its cell has focus. One closed
 * outline where nothing is cut; else its pieces, each running through the corners it keeps. Null for a target of no
 * column.
 */
export function focusRing(scene: Scene, h: Pick<HitTarget, 'box' | 'data'>): { pieces: Pt[][]; closed: boolean } | null {
  const geo = geoOf(scene)
  const r = geo ? cellRing(geo, h) : null
  if (!r) return null
  const fw = G.focusW / 2
  const cl = G.focusClear
  const rw = G.ringW / 2
  // each same-sign ring's four strokes as ink boxes
  const inks: Box[] = []
  for (const m of scene.static) {
    if (!m.cls.split(' ').includes('st-ol')) continue
    const pts = m.t === 'rect' ? [[m.x, m.y], [m.x + m.w, m.y + m.h]] : m.t === 'path' ? m.pieces.flat() : []
    if (!pts.length) continue
    const xs = pts.map((p) => p[0]!)
    const ys = pts.map((p) => p[1]!)
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    inks.push({ x0: x0 - rw, y0: y0 - rw, x1: x0 + rw, y1: y1 + rw }, { x0: x1 - rw, y0: y0 - rw, x1: x1 + rw, y1: y1 + rw }, { x0: x0 - rw, y0: y0 - rw, x1: x1 + rw, y1: y0 + rw }, { x0: x0 - rw, y0: y1 - rw, x1: x1 + rw, y1: y1 + rw })
  }
  const W = r.x1 - r.x0
  const H = r.y1 - r.y0
  const apart = (a0: number, a1: number, b0: number, b1: number): number => Math.max(b0 - a1, a0 - b1)
  // the edges in drawing order round the ring (top, right, foot, left), each a run of t from 0 to its length, and the
  // stretches of t its ink cannot keep clear of an ink box
  const edges: { len: number; at: (t: number) => Pt; cut: (o: Box) => [number, number] | null }[] = [
    { len: W, at: (t) => [r.x0 + t, r.y0], cut: (o) => (apart(r.y0 - fw, r.y0 + fw, o.y0, o.y1) < cl ? [o.x0 - cl - r.x0, o.x1 + cl - r.x0] : null) },
    { len: H, at: (t) => [r.x1, r.y0 + t], cut: (o) => (apart(r.x1 - fw, r.x1 + fw, o.x0, o.x1) < cl ? [o.y0 - cl - r.y0, o.y1 + cl - r.y0] : null) },
    { len: W, at: (t) => [r.x1 - t, r.y1], cut: (o) => (apart(r.y1 - fw, r.y1 + fw, o.y0, o.y1) < cl ? [r.x1 - o.x1 - cl, r.x1 - o.x0 + cl] : null) },
    { len: H, at: (t) => [r.x0, r.y1 - t], cut: (o) => (apart(r.x0 - fw, r.x0 + fw, o.x0, o.x1) < cl ? [r.y1 - o.y1 - cl, r.y1 - o.y0 + cl] : null) },
  ]
  const pieces: Pt[][] = []
  // the run that reached the corner the next edge starts at, which a run of that edge from its start continues
  let open: Pt[] | null = null
  let fromCorner = false
  edges.forEach((e, k) => {
    const runs = keptRuns(0, e.len, inks.map(e.cut).filter((x): x is [number, number] => x !== null))
    if (k === 0) fromCorner = runs[0]?.[0] === 0
    if (open && runs[0]?.[0] !== 0) {
      pieces.push(open)
      open = null
    }
    for (const [a, b] of runs) {
      const line: Pt[] = open && a === 0 ? open : [e.at(a)]
      line.push(e.at(b))
      open = null
      if (b === e.len) open = line
      else pieces.push(line)
    }
  })
  // nothing cut: the whole rectangle
  if (open && !pieces.length) return { pieces: [[[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]], closed: true }
  // the run that ends at the first corner continues into the first piece where that starts there
  if (open) {
    const end: Pt[] = open
    if (fromCorner && pieces.length) pieces[0] = [...end, ...pieces[0]!.slice(1)]
    else pieces.push(end)
  }
  return { pieces, closed: false }
}

/** What `layoutStrata` lays out besides the scene: the geometry, for the state layer and the tests. */
const GEO = new WeakMap<Scene, StrataGeo>()

/** The geometry a scene was laid out at (a scene at rest, or one at a state over it). */
export function geoOf(scene: Scene): StrataGeo | undefined {
  return GEO.get(scene)
}

/** What each laid-out scene left out for want of room, in words (`leftWords`); a state over a base keeps the base's. */
const LEFT = new WeakMap<Scene, readonly string[]>()

/**
 * What a scene left out for want of room, in words, in drawing order (SCOPE C21: never dropped silently): a header key
 * (`the D24 key`), a sign (`Saturn D24 Vṛścika (same sign as D1)`), a dignity mark (`Venus D7 debilitated arrow`,
 * `Venus D2 lord Sun`) and a band on a line of its own (`Jupiter band 2 of 4`); none for a scene not laid out here. The
 * card lists them in its note, the drawing's name, the spoken list and Copy as text (the kit's `leftOutText`).
 */
export function leftWords(scene: Scene): readonly string[] {
  return LEFT.get(scene) ?? []
}

/** The texts a MORPH frame keeps on screen (the row keys, names and axis labels do not move). */
export const STILL_TEXT = /^(ax|rk|rn|gk|gn)-/

/**
 * The scene at rest (IN-strata §2–§4): header keys and their leaders, then per scored graha its label band (sign
 * labels, the same-sign outline, a varying sign's dotted underline), its stratum (band top and base, the skyline fill
 * and edge, open columns' caution bands, the dignity annotations, the level line) and its score block; the unscored
 * grahas' glyph rows; the axis labels; and every cell's pointer target. The row keys are the state's (`strataState`),
 * since the focus restyles them.
 */
export function layoutStrata(d: StrataData, box: { w: number; h: number }, measure: MeasureFn): Scene {
  const geo = strataGeo(d, box)
  const sb = new SceneBuilder(geo.W, geo.H, measure)
  const { x0, x1, xs, h } = geo
  const num = d.num
  const lang = d.abLang

  // header keys over the true column centres (pack1d, R9); a key packed off its column, a slant from under it to its
  // column's true centre (`keyLeader`)
  const packed = pack1d(
    geo.cols.map((c, j) => ({ item: j, anchor: c.cx, size: measure(c.varga, 10, 600) })),
    x0,
    x1,
    G.keyGap,
  )
  for (const k of packed.placed) {
    const c = geo.cols[k.item]!
    const t = sb.text({ id: `hk-${c.varga}`, x: k.at, y: G.headH / 2 + emLift(10), text: c.varga, size: 10, weight: 600, cls: 'st-hk', anchor: 'middle', title: d.figs(`${c.varga} ${VARGA_NAMES[c.varga]}, weight ${weightText(d.columns[k.item]!.weight)}`), data: { varga: c.varga } })
    const l = keyLeader(c, k.at, t.box)
    if (l) sb.leader('static', l)
  }
  if (packed.dropped.length) sb.count('keysDropped', packed.dropped.length)
  // what the drawing leaves out for want of room, in words (SCOPE C21)
  const left: string[] = packed.dropped.map((j) => `the ${geo.cols[j]!.varga} key`)

  // axis labels beside the first stratum only
  const first = geo.rows[0]
  if (first)
    for (const [id, v] of [
      ['20', 20],
      ['10', 10],
      ['0', 0],
    ] as const) {
      const y = first.yBase - stepH(h, v)
      sb.text({ id: `ax-${id}`, x: x0 - 4, y: y + emLift(10), text: num(id), size: 10, weight: 400, cls: 'st-ax', anchor: 'end' })
    }

  // the foot of the score block over the row (its em boxes), which the row's block keeps `blockGap` clear of
  let blockFoot = -Infinity
  d.rows.forEach((row, i) => {
    const rg = geo.rows[i]!
    const { yLab, yTop, yBase } = rg
    // the label band: each column's sign where it fits (the label rule), the same-sign outline, an open sign's rule; no
    // titles, the cells' targets over them saying their facts (IN-strata §7)
    row.cells.forEach((c, j) => {
      if (!signLabel(sb, measure, `lab-${row.graha}-${c.varga}`, geo.cols[j]!, yLab + G.labC, row.graha, c.sign, c, lang, null)) left.push(`${row.word} ${c.varga} ${signWords(c.varga, c)}`)
    })
    // the stratum: band top (viśva 20) and base (0)
    sb.line('static', [x0, yTop], [x1, yTop], 'st-top')
    sb.line('static', [x0, yBase], [x1, yBase], 'st-base')
    // each step at the day's lowest viśva (the viśva under a known time; IN-strata §4); a column with no day range
    // (withheld, §5) spans the whole scale, 0 to 20
    const lows = row.cells.map((c) => stepH(h, c.day ? c.day.lo : 0))
    const highs = row.cells.map((c) => stepH(h, c.day ? c.day.hi : 20))
    // the score's level lines: one at a score that holds, two at the day's lowest and highest (IN-strata §4), each broken
    // over each column whose step top it would double (that step's edge stands for it there)
    const sd = row.scoreDay
    const levels = sd === null ? [] : sd.lo === sd.hi ? [yBase - levelH(h, sd.lo)] : [yBase - levelH(h, sd.lo), yBase - levelH(h, sd.hi)]
    const levelLines = levels.map((y) => levelPieces(geo.cols, lows, yBase, y, geo))
    // the dignity annotations, placed before the bands are drawn: a mark standing across an open column's band top
    // breaks its outline (IN-strata §3, §4)
    const placed = placeRowMarks(row.cells, geo.cols, { yTop, yBase }, lows, highs, levels, levelLines, lang, measure)
    const marksLeft = placed.left.reduce((n, m) => n + (m.lord ? 1 : 0) + (m.arrow ? 1 : 0), 0)
    if (marksLeft) sb.count('marksLeft', marksLeft)
    for (const m of placed.left) {
      const c = row.cells[m.j]!
      if (m.lord && c.marks.lord) left.push(`${row.word} ${c.varga} lord ${c.marks.lord.word}`)
      if (m.arrow) left.push(`${row.word} ${c.varga} ${c.marks.arrow === 'up' ? 'exalted' : 'debilitated'} arrow`)
    }
    for (const piece of skyline(geo.cols, lows, yBase)) sb.path('static', [piece], 'st-f', { closed: true, stroked: false })
    // an open column's caution band, from its step top to its highest viśva of the day (or the line standing for its
    // top, `bandEnd`): the wash, and its dotted outline, its top left out where a line stands for it, broken under a mark
    // across it, and a side shared with the next band drawn once (`bandOutlines`)
    const bands = row.cells.map((c, j): Band | null => {
      if (!c.open) return null
      const cg = geo.cols[j]!
      const yLo = yBase - lows[j]!
      return { x0: cg.x, x1: cg.x + cg.w, yLo, ...bandEnd(yBase - highs[j]!, levelsOver(levels, levelLines, cg.x, cg.x + cg.w), yTop) }
    })
    const outlines = bandOutlines(bands, (j) =>
      placed.marks.filter((m) => m.j === j).map((m) => ({ x0: m.extent.x0 - G.lvlClear, y0: m.extent.y0 - G.lvlClear - G.cauW / 2, x1: m.extent.x1 + G.lvlClear, y1: m.extent.y1 + G.lvlClear + G.cauW / 2 })),
    )
    bands.forEach((b, j) => {
      if (!b) return
      const c = row.cells[j]!
      sb.rect('static', b.x0, b.yEnd, b.x1 - b.x0, b.yLo - b.yEnd, 'st-cau', { stroked: false, data: { graha: row.graha, varga: c.varga } })
      sb.path('static', outlines[j]!, 'st-cauo', { data: { graha: row.graha, varga: c.varga, ...(b.top ? {} : { top: 'none' }) } })
    })
    sb.path('static', edgePieces(geo.cols, lows, yBase), 'st-e')
    for (const m of placed.marks) {
      const c = row.cells[m.j]!
      const data = { graha: row.graha, varga: c.varga, at: m.at, ...(m.across ? { across: 1 } : {}) }
      if (m.kind === 'lord') {
        const { lord, lordOpen } = c.marks
        const base = m.cy + emLift(10)
        const t = sb.text({ id: `lord-${row.graha}-${c.varga}`, x: m.cx, y: base, text: lord!.text, size: 10, weight: 600, cls: lordOpen ? 'st-lord st-vary' : 'st-lord', anchor: 'middle', data, ...(lang ? { lang } : {}) })
        // the lord of a sign the day decides: grey over its varies rule (W18), as the sign's label
        if (lordOpen) {
          const y = vyRule(base, lang)
          sb.line('static', [t.box.x0, y], [t.box.x1, y], 'st-ul')
        }
        sb.count('lords')
      } else {
        const { arrow, arrowOpen } = c.marks
        sb.path('static', arrowPieces(m.cx, m.cy, arrow!), arrowOpen ? 'st-ar st-arv' : 'st-ar', { data: { ...data, dir: arrow! } })
        const b = arrowBox(m.cx, m.cy)
        // the Matrix's open arrow: grey over a dotted rule 1 px under its ink
        if (arrowOpen) sb.line('static', [b.x0, b.y1 + G.ulRule + G.baseW / 2], [b.x1, b.y1 + G.ulRule + G.baseW / 2], 'st-ul')
        sb.count('arrows')
      }
    }
    // the score block, inside the row's zone: the label band's top to the base, each widened into the gaps between rows
    // to 1 px short of their middles (so two rows' blocks stay 1 px apart), and starting `blockGap` under the block over
    // it where that reaches into the gap; the first row's top stays on the label band (the header keys' leaders end
    // there), and the last row's foot 4 px clear of the node rows
    const reach = Math.max(0, geo.gap / 2 - G.zoneGap / 2)
    const zoneTop = i === 0 ? yLab : Math.max(yLab - reach, blockFoot + G.blockGap)
    const zoneBottom = i === d.rows.length - 1 ? (geo.glyphs.length ? Math.min(yBase + reach, geo.glyphs[0]!.y - G.nodeClear) : Math.min(yBase + reach, geo.H)) : yBase + reach
    sb.region(`row-${row.graha}`, { x0: xs, y0: zoneTop, x1: geo.W, y1: zoneBottom })
    const region = `row-${row.graha}`
    const w = scoreWords(d, row)
    const title = d.figs(gradeBandsTitle(d.grading))
    // a row with no day range is withheld (IN-strata §5): no score block
    blockFoot = -Infinity
    if (levels.length) {
      // the level lines (the marks keep clear of them), joined by the numeral where they would read as one (IN-strata §4)
      levelLines.forEach((pieces, k) => sb.path('static', pieces, 'st-lvl', { data: { graha: row.graha, ...(levels.length > 1 ? { level: k ? 'hi' : 'lo' } : {}) } }))
      const join = levelJoin(levels, levelLines)
      if (join) sb.line('static', join[0], join[1], 'st-lvj', { data: { graha: row.graha } })
      // the score (or the day's range) midway between its lines, so they lead into it from above and below
      const ly = (levels[0]! + levels[levels.length - 1]!) / 2
      const sc = sb.text({ id: `sc-${row.graha}`, x: xs, y: ly + emLift(12), text: num(w.score), size: 12, weight: 600, cls: 'st-sc', title: d.figs(scoreTitle(d, sd)), region, data: { graha: row.graha, score: w.score } })
      const lines: { id: string; text: string }[] = w.word === null ? [] : wrapWords(w.word, G.scoreW, measure).map((text, k) => ({ id: k ? `gr-${row.graha}-${k}` : `gr-${row.graha}`, text }))
      // a band the day spans is titled with the grades it takes (no grade word is printed: none holds)
      const bandTitle = w.grades === null ? title : d.figs(gradesDayTitle(d.grading, w.grades))
      if (w.band) {
        const bw = measure(num(w.band), 10, 400)
        // on the score's baseline (one line of text beside the numeral)
        if (sc.w + G.bandGap + bw <= G.scoreW + 1e-9) sb.text({ id: `bd-${row.graha}`, x: xs + sc.w + G.bandGap, y: ly + emLift(12), text: num(w.band), size: 10, weight: 400, cls: 'st-bd', title: bandTitle, region, data: { graha: row.graha } })
        else lines.push({ id: `bd-${row.graha}`, text: num(w.band) })
      }
      let ys = scoreLineCentres(ly, lines.length, zoneTop, zoneBottom)
      // a band on a line of its own that leaves no room for the block in a short stratum (nine strata) is left to the
      // row's name, the score's title and the spoken list, as a sign that does not fit its column is (counted)
      if (!linesFit(ys, zoneTop, zoneBottom) && lines[lines.length - 1]?.id === `bd-${row.graha}`) {
        const fewer = scoreLineCentres(ly, lines.length - 1, zoneTop, zoneBottom)
        if (linesFit(fewer, zoneTop, zoneBottom)) {
          lines.pop()
          ys = fewer
          sb.count('bandsLeft')
          left.push(`${row.word} ${w.band}`)
        }
      }
      const block = lines.map((l, k) => sb.text({ id: l.id, x: xs, y: ys[k]! + emLift(10), text: l.text, size: 10, weight: 400, cls: l.id.startsWith('gr-') ? 'st-gr' : 'st-bd', title: l.id.startsWith('gr-') ? title : bandTitle, region, data: { graha: row.graha }, ...(l.id.startsWith('gr-') && w.lang === 'sa' ? { lang: 'sa-Latn' } : {}) }))
      // (a band beside the score, on its baseline in the smaller face, ends over the score's foot)
      blockFoot = Math.max(sc.box.y1, ...block.map((t) => t.box.y1))
    }
    // the cells' pointer targets, over the row's pitch (its label band, its stratum and the gaps' halves: `rowPitch`),
    // each titled with its name: the pointer's tooltip says every fact of the cell, since the marks under the target
    // carry no title of their own (IN-strata §4a, §7)
    const pitch = rowPitch(geo, i)
    hitBoxes(geo.cols, pitch.y0, pitch.y1).forEach((b, j) => {
      const c = row.cells[j]!
      const key = `${row.graha}:${c.varga}`
      const name = d.figs(cellName(row, c))
      sb.hit(key, b, name, { graha: row.graha, varga: c.varga, sign: c.sign })
      sb.titleHit(key, name)
    })
    sb.count('strata')
  })
  sb.count('columns', geo.cols.length)

  // the unscored grahas: sign labels on 16 px rows (the label rule, ring and marks) with the Matrix's arrows beside them,
  // "not scored" in the score column
  d.glyphs.forEach((g, k) => {
    const y = geo.glyphs[k]!.y
    const cy = y + geo.glyphH / 2
    g.cells.forEach((c, j) => {
      if (c.sign === null) return
      const cg = geo.cols[j]!
      // a sign left out for want of room takes its arrow with it, named in its item (IN-strata §3)
      if (!signLabel(sb, measure, `gl-${g.graha}-${c.varga}`, cg, cy, g.graha, c.sign, c, lang, d.figs)) left.push(`${g.word} ${c.varga} ${glyphWords(c)}`)
      else if (c.marks.arrow) glyphArrow(sb, measure, cg, cy, g, c, d.figs, left)
    })
    sb.text({ id: `ns-${g.graha}`, x: xs, y: cy + emLift(10), text: 'not scored', size: 10, weight: 400, cls: 'st-gr', title: `${g.word} is not scored in the ${d.schemeName}` })
  })
  const scene = sb.build()
  GEO.set(scene, geo)
  LEFT.set(scene, left)
  return scene
}

/** The interaction state the state layer draws (IN-strata §3, §7). */
export interface StrataState {
  /** The tab's focus graha (`ChartTab.selection`). */
  focus: PlanetId | null
  /** The hovered graha (the app's hover store: a cell here, or its row in the Viṃśopaka bala table). */
  linked: PlanetId | null
  /** The hovered column (washed across every stratum). */
  hoverCol: VargaKey | null
}

/** The washes of a row (the focus row's accent wash and edge, a hovered row's grey), kept through a MORPH. */
const ROW_WASH = new Set(['st-wash', 'st-sel', 'st-hov'])

/**
 * The scene at the state over its base: the focus graha's row in the accent wash with a 2 px accent edge at its left
 * (selection never rests on colour alone, as the tables' selected row), its key in the accent; a hovered graha's row
 * (not the focus) in the hover grey; the hovered column in the hover grey across every stratum and glyph row; and the
 * row keys.
 */
export function strataState(base: Scene, d: StrataData, st: StrataState, measure: MeasureFn): Scene {
  const geo = geoOf(base)
  const sb = SceneBuilder.over(base, measure)
  if (!geo) return sb.build()
  const bottom = geo.glyphs.length ? geo.glyphs[geo.glyphs.length - 1]!.y + geo.glyphH : (geo.rows[geo.rows.length - 1]?.yBase ?? G.top0)
  // a row's washes cover its pitch (`rowPitch`: its label band, its stratum and the gaps' halves), as its pointer targets
  // do, so the row's rings are inside its wash
  d.rows.forEach((row, i) => {
    const p = rowPitch(geo, i)
    const y = p.y0
    const hh = p.y1 - p.y0
    if (row.graha === st.focus) {
      sb.rect('dynamic', 0, y, geo.W, hh, 'st-wash')
      sb.rect('dynamic', 0, y, G.selW, hh, 'st-sel')
    } else if (row.graha === st.linked) sb.rect('dynamic', 0, y, geo.W, hh, 'st-hov')
  })
  const hc = geo.cols.find((c) => c.varga === st.hoverCol)
  const colTop = geo.rows.length ? rowPitch(geo, 0).y0 : G.top0 - geo.gap / 2
  if (hc) sb.rect('dynamic', hc.x, colTop, hc.w, bottom - colTop, 'st-colh')
  d.rows.forEach((row, i) => {
    const r = geo.rows[i]!
    const mid = r.yTop + geo.h / 2
    const on = row.graha === st.focus
    sb.text({ id: `rk-${row.graha}`, x: G.keyX, y: mid - G.keyC + emLift(12), text: row.key, size: 12, weight: 600, cls: on ? 'st-rk st-rk-on' : 'st-rk', data: { graha: row.graha }, ...(d.abLang ? { lang: d.abLang } : {}) })
    if (measure(row.name, 10, 400) <= G.keyW - G.keyX - G.labPad) sb.text({ id: `rn-${row.graha}`, x: G.keyX, y: mid + G.nameC + emLift(10), text: row.name, size: 10, weight: 400, cls: 'st-rn', ...(row.nameLang ? { lang: row.nameLang } : {}) })
  })
  d.glyphs.forEach((g, k) => {
    const cy = geo.glyphs[k]!.y + geo.glyphH / 2
    const kw = measure(g.key, 10, 600)
    sb.text({ id: `gk-${g.graha}`, x: G.keyX, y: cy + emLift(10), text: g.key, size: 10, weight: 600, cls: 'st-rk', data: { graha: g.graha }, ...(d.abLang ? { lang: d.abLang } : {}) })
    const nx = G.keyX + kw + G.keyGap
    if (nx + measure(g.name, 10, 400) <= G.keyW + G.axW - G.keyGap) sb.text({ id: `gn-${g.graha}`, x: nx, y: cy + emLift(10), text: g.name, size: 10, weight: 400, cls: 'st-rn', ...(g.nameLang ? { lang: g.nameLang } : {}) })
  })
  const scene = sb.build()
  GEO.set(scene, geo)
  LEFT.set(scene, leftWords(base))
  return scene
}

// ---------------------------------------------------------------------------------------------- MORPH (IN-strata §6)

export interface MorphColumn {
  varga: VargaKey
  /** Its weight in the scheme left (0 for an entering column) and in the scheme reached (0 for a leaving one). */
  wa: number
  wb: number
  kind: 'stay' | 'leave' | 'enter'
}

/**
 * The columns of a scheme change, matched by varga along the longest common subsequence of the two orders: a column in
 * both keeps its identity and changes width; one whose place differs leaves where it was and enters where it goes, so
 * the strip stays one partition.
 */
export function morphColumns(a: readonly StrataColumn[], b: readonly StrataColumn[]): MorphColumn[] {
  const n = a.length
  const m = b.length
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = a[i]!.varga === b[j]!.varga ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!)
  const out: MorphColumn[] = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i]!.varga === b[j]!.varga) {
      out.push({ varga: a[i]!.varga, wa: a[i]!.weight, wb: b[j]!.weight, kind: 'stay' })
      i++
      j++
    } else if (i < n && (j >= m || L[i + 1]![j]! >= L[i]![j + 1]!)) {
      out.push({ varga: a[i]!.varga, wa: a[i]!.weight, wb: 0, kind: 'leave' })
      i++
    } else {
      out.push({ varga: b[j]!.varga, wa: 0, wb: b[j]!.weight, kind: 'enter' })
      j++
    }
  }
  return out
}

/** The columns at eased progress p: each width lerped from its weight to its target's (a partition of S at every p). */
export function morphGeo(cols: readonly MorphColumn[], p: number, x0: number, S: number): ColumnGeo[] {
  return columnGeo(
    cols.map((c) => ({ varga: c.varga, weight: lerp(c.wa, c.wb, p) })),
    x0,
    S,
  )
}

/**
 * A MORPH frame's skyline heights (IN-strata §6): each column's own (`own`: a staying one lerped, an entering one at its
 * target, a leaving one at its own), but a leaving column's eases from its own to the drawn height of the column before
 * it (after it at the strip's start), so that as it narrows it joins its neighbours by one riser: never a spike or a
 * notch whose two edges close into a needle. At p = 0 every column is its own (the cold layout of the set left). The
 * column's own shape fades apart (`morphFrame`).
 */
export function morphHeights(cols: readonly MorphColumn[], mg: readonly { w: number }[], own: readonly number[], p: number): number[] {
  const drawn = (k: number): boolean => cols[k]!.kind !== 'leave' && mg[k]!.w > 0
  return own.map((h, j) => {
    if (cols[j]!.kind !== 'leave' || p === 0) return h
    let k = j - 1
    while (k >= 0 && !drawn(k)) k--
    if (k < 0) {
      k = j + 1
      while (k < cols.length && !drawn(k)) k++
    }
    return k < cols.length ? lerp(h, own[k]!, p) : h
  })
}

/**
 * A MORPH frame from scheme `a` to scheme `b` at eased progress p over the scene on screen for `a` (the same rows and
 * box; laid out at its state, so its row keys and washes are kept):
 * the band tops and bases, each stratum's skyline at the lerped widths and at `morphHeights` of the lerped lowest
 * viśva, open columns' caution bands up to the lerped highest, and the level line at the drawn skyline's mean height
 * where every column holds at both ends, else the lines at the lerped lowest and highest score (IN-strata §4); each
 * leaving column's own shape where the skyline no longer draws it (its fill over the skyline's top, its outline, an open
 * one's caution band) fading at opacity 1 − p as it shrinks to 0 (T1-04: "shrink to 0 and fade"). The labels,
 * annotations and score blocks are not drawn; they snap with the cold layout at the end. The row keys, names and axis
 * labels stay.
 */
export function morphFrame(base: Scene, a: StrataData, b: StrataData, cols: readonly MorphColumn[], p: number): MotionFrame {
  const geo = geoOf(base)
  if (!geo) return { marks: [], texts: [], replaces: ['static', 'dynamic', 'text'] }
  const mg = morphGeo(cols, p, geo.x0, geo.S)
  const marks: MotionMark[] = []
  const fade = 1 - p
  const line = (p0: Pt, p1: Pt, cls: string): Mark => ({ t: 'line', p0, p1, cls, stroked: true })
  a.rows.forEach((ra, i) => {
    const rb = b.rows.find((r) => r.graha === ra.graha)
    const rg = geo.rows[i]
    if (!rb || !rg) return
    const { yTop, yBase } = rg
    marks.push(line([geo.x0, yTop], [geo.x1, yTop], 'st-top'), line([geo.x0, yBase], [geo.x1, yBase], 'st-base'))
    const ca = new Map(ra.cells.map((c) => [c.varga, c]))
    const cb = new Map(rb.cells.map((c) => [c.varga, c]))
    // each column's lowest and highest viśva of the day (the viśva under a known time; 0 to 20 with no day range),
    // lerped where it stays, its own where it leaves, its target's where it enters
    const at = (c: MorphColumn, of: (x: StrataCell) => number): number => {
      const x = ca.get(c.varga)
      const y = cb.get(c.varga)
      const va = x ? of(x) : y ? of(y) : 0
      const vb = y ? of(y) : va
      return stepH(geo.h, c.kind === 'stay' ? lerp(va, vb, p) : c.kind === 'leave' ? va : vb)
    }
    const own = cols.map((c) => at(c, (x) => (x.day ? x.day.lo : 0)))
    const high = cols.map((c) => at(c, (x) => (x.day ? x.day.hi : 20)))
    const open = cols.map((c) => !!ca.get(c.varga)?.open || !!cb.get(c.varga)?.open)
    const heights = morphHeights(cols, mg, own, p)
    // the level lines: at the drawn skyline's mean height where every column and the score hold at both ends (the area
    // is the score), else at the lerped lowest and highest score; none where either end has no score
    const sa = ra.scoreDay
    const sb = rb.scoreDay
    const levels: number[] = []
    if (sa && sb) {
      const lo = lerp(sa.lo, sb.lo, p)
      const hi = lerp(sa.hi, sb.hi, p)
      if (!open.some(Boolean) && lo === hi) levels.push(yBase - mg.reduce((s, c, j) => s + c.w * heights[j]!, 0) / Math.max(1e-9, geo.S))
      else levels.push(...(lo === hi ? [lo] : [lo, hi]).map((v) => yBase - levelH(geo.h, v)))
    }
    for (const piece of skyline(mg, heights, yBase)) marks.push({ t: 'path', pieces: [piece], closed: true, cls: 'st-f', stroked: false })
    // the level lines, broken where a step top would double them (as at rest)
    const lvl = levels.map((ly) => levelPieces(mg, heights, yBase, ly, geo))
    // an open column's caution band from its step to its highest (or the line standing for its top), as at rest; the
    // staying and entering columns' bands share their sides, and a leaving one's band, drawn whole, fades with it
    const bands = mg.map((c, j): Band | null => {
      if (!open[j] || c.w <= 0 || high[j]! <= heights[j]!) return null
      const yLo = yBase - heights[j]!
      return { x0: c.x, x1: c.x + c.w, yLo, ...bandEnd(yBase - high[j]!, levelsOver(levels, lvl, c.x, c.x + c.w), yTop) }
    })
    const leaves = (j: number): boolean => cols[j]!.kind === 'leave'
    const outlines = bandOutlines(bands.map((b, j) => (leaves(j) ? null : b)))
    bands.forEach((b, j) => {
      if (!b) return
      const fades = leaves(j) ? { opacity: fade } : {}
      marks.push(
        { t: 'rect', x: b.x0, y: b.yEnd, w: b.x1 - b.x0, h: b.yLo - b.yEnd, cls: 'st-cau', stroked: false, ...fades },
        { t: 'path', pieces: (leaves(j) ? bandOutlines([b])[0] : outlines[j])!, closed: false, cls: 'st-cauo', stroked: true, ...fades },
      )
    })
    marks.push({ t: 'path', pieces: edgePieces(mg, heights, yBase), closed: false, cls: 'st-e', stroked: true })
    // each leaving column's own shape where the skyline's differs, fading: its fill above the skyline's top there, and
    // its outline from the skyline's top up or down to its own
    mg.forEach((c, j) => {
      const mine = own[j]!
      const drawn = heights[j]!
      if (cols[j]!.kind !== 'leave' || c.w <= 0 || fade <= 0 || Math.abs(mine - drawn) < 1e-9) return
      if (mine > drawn) marks.push({ t: 'rect', x: c.x, y: yBase - mine, w: c.w, h: mine - drawn, cls: 'st-f', stroked: false, opacity: fade })
      marks.push({ t: 'path', pieces: [[[c.x, yBase - drawn], [c.x, yBase - mine], [c.x + c.w, yBase - mine], [c.x + c.w, yBase - drawn]]], closed: false, cls: 'st-e', stroked: true, opacity: fade })
    })
    // the level lines over them all, one mark each, and joined by the numeral where they would read as one (as at rest)
    for (const pieces of lvl) if (pieces.length) marks.push({ t: 'path', pieces, closed: false, cls: 'st-lvl', stroked: true })
    const join = levelJoin(levels, lvl)
    if (join) marks.push({ t: 'line', p0: join[0], p1: join[1], cls: 'st-lvj', stroked: true })
  })
  const texts: MotionText[] = base.text.filter((t: SceneText) => STILL_TEXT.test(t.id))
  // the rows' washes stay (they do not depend on the columns); a hovered column's wash goes with the columns it stood on
  const washes = base.dynamic.filter((m) => ROW_WASH.has(m.cls))
  return { marks: [...washes, ...marks], texts, replaces: ['static', 'dynamic', 'text'] }
}

/**
 * The MORPH's frame at p = 1 (IN-strata §6, ruling C24): the reached set's cold scene itself, its static and dynamic
 * marks and its texts in their committed order, so the tween's last frame and the commit one frame later raster alike.
 */
export function restFrame(scene: Scene): MotionFrame {
  return { marks: [...scene.static, ...scene.dynamic], texts: scene.text, replaces: ['static', 'dynamic', 'text'] }
}
