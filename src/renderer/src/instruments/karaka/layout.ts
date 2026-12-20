/**
 * The Kāraka Ladder's layout (INSTRUMENTS T1-07; docs/spec/redesign/IN-karaka.md): pure functions from the engine's
 * `karakas` (and, for Show how, its longitudes and D1 signs) to a Scene. Formatting and lookups only (D24): every
 * advancement, sign and rank is the engine's, Rāhu's 30° − d included; the one arithmetic is the margin between two
 * engine advancements (T1-07: "the difference of two engine values").
 *
 * Body: header 28, a row of 28 per assignment (the rows' area at least 8 high), the kārakāṃśa row 28 under the last row,
 * and the axis 20 at the foot. The drawing bleeds KL_BLEED into the card's side padding: its texts stand on the card's
 * content edges (width W between them), its row rules and washes 8 px outside them, as the companion table's. Columns of
 * the content: Kāraka 64 · Graha 96 · Advanced 92 · 8 · plot P = W − 340 · 8 · Margin 72; under W = 700 the narrow form
 * drops the Advanced column and the graha's name (Kāraka 44 · Graha 40 · 12 · P = W − 176 · 8 · Margin 72). The plot is
 * the F6 ruler `kl`.
 */
import type { AdvancementRange, ChartResult, DisplaySettings, KarakaCode, KarakaDay, KarakaOrderStability, KarakaSwapEvent, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { spanText } from '@shared/astro/sensitivity'
import { angleFmt, angleSpoken, angleText, angleUnits, type AngleFmt } from '../../components/planetFacts'
import { UNDETERMINED_TITLE } from '../../model/vargaView'
import { uncertaintyText } from '../../model/intakeView'
import { hasIastMark } from '../../model/format'
import { pvrVa } from '../../model/sourceNames'
import { arcInSignAt, bphsVerse, karakaDayRange, karakaFmt, KARAKA_SCHEME_TEXT, karakaSchemeUnverified, KARAKA_VACANT_NO_PITRI, KARAKA_VACANT_NO_PITRI_SHORT, KARAKA_VACANT_TIE, KARAKA_VACANT_TIE_SHORT, rahuConvention, recordMarks } from '../../model/jaiminiView'
import { grahaName, namesOnly } from '../../model/nameForms'
import { langOf, pointAbbr, signAbbr, signName, type LabelMode } from '../../model/names'
import { fail, pass, type CheckResult } from '../kit/checks'
import { boxGap, clipToBox } from '../../model/wheel'
import { MIN_TARGET_PX, TEXT_GAP_PX } from '../kit/audit'
import { rulerX, timeX, type RulerFrame, type TimeFrame } from '../kit/frames'
import type { MotionFrame, MotionMark, MotionText } from '../kit/motion'
import { leftOutRungs, leftOutText } from '../kit/leftOut'
import { pendingText } from '../kit/pending'
import { rulerMark } from '../kit/ruler'
import { CHANGES_LABEL, DAY_LABEL, RANGES_LABEL } from './requests'
import { ASCENT, DESCENT, grow, piecesD, SceneBuilder, type Box, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'

// ---------------------------------------------------------------------------------------------- geometry constants

export const KL_HEAD = 28
export const KL_ROW = 28
export const KL_KK = 28
export const KL_AXIS = 20
/** Rows the body always has room for (a seven-kāraka scheme keeps the eight-row height). */
export const KL_MIN_ROWS = 8
/**
 * The drawing bleeds this far into the card's side padding (jaimini.css: the ladder's card keeps the view's 14 px
 * panel inset, so its texts stand on the Cara kāraka table's rail above; `.jm-kl > .inst-b`): its texts start and end
 * on the card's content edges, the rails of the card title, the rule line and the collapse chevron, and its row rules,
 * washes and hit rows reach RULE_OUT beyond them, as the companion table's do (`.ptable`'s −8 px margin and 8 px cell
 * inset).
 */
export const KL_BLEED = 14
const RULE_OUT = 8
/** The narrow form below this content width (P < 360). */
export const KL_WIDE_MIN = 700
/** The drawing's least content width (P = 192 in the narrow form). */
export const KL_MIN_W = 368
/** Row texts, as the companion table's cells (`.ptable` 12 px); column heads as its heads (11 px 500); the axis, Show
 * how's signs and Rāhu's construction. */
const ROW_PX = 12
const HEAD_PX = 11
const SMALL_PX = 10
/** A tick runs from 6 to 22 px down its row. */
const TICK_TOP = 6
const TICK_BOTTOM = 22
/** The axis: 5° ticks 5 px, 1° ticks 3 px (at 4 px a degree or more), labels 2 px under the 5° ticks. */
const AXIS_MAJOR = 5
const AXIS_MINOR = 3
const MINOR_MIN_PX = 4
/** The gap between two words drawn as separate texts (an 11 px space is 3.1 px; the graha's code and its name). */
const WORD_GAP = 4
/** The Varies mark's dotted rule under a Latin baseline (W18). */
const VARIES_RULE_DEPTH = 3
/** Rāhu's open circle; the construction line keeps this far from the circle, the tick and each label. */
const RAHU_R = 2.5
const CONS_GAP = 3
/** The least piece of construction line drawn between two labels. */
const CONS_MIN_LINE = 8
/** The class of Rāhu's construction labels (`d …`, `30° − d`), which fade with his circle and line, never move (§4). */
const CONS_TEXT = 'kl-cn'
/** Half the tick's drawn width (2 px in the card, jaimini.css). */
const TICK_HALF = 1

/** The body height for `rows` assignments. */
export function bodyHeight(rows: number): number {
  return KL_HEAD + KL_ROW * Math.max(KL_MIN_ROWS, rows) + KL_KK + KL_AXIS
}

export interface KlColumns {
  narrow: boolean
  /** The content's left edge: the Kāraka column's texts (the card title's rail). */
  kx: number
  /** The Graha column's left edge. */
  gx: number
  /** The Advanced column's text end (wide form only). */
  aEnd: number
  /** The plot's frame. */
  f: RulerFrame
  /** The Margin column's text end: the content's right edge, or the Changes column's lead where it stands. */
  dEnd: number
  /** The content's right edge (the collapse chevron's and the checks' rail). */
  cEnd: number
  /** The Changes column (JA1's time line, JA4's day line; IN-karaka §13.2), where it is laid out. */
  tl: { x0: number; x1: number } | null
  /** The Other schemes column's two sub-columns' left edges (JA3), where it is laid out. */
  alt: [number, number] | null
  /** Where a row's rules, washes and hit target start and end (RULE_OUT outside the content). */
  l: number
  r: number
}

/** The plot never narrower than this for a layer column (P < 360 is the narrow form's; IN-karaka §13.2). */
export const KL_PLOT_MIN = 360
/**
 * The Margin column, as wide in both forms (its widest words, `may change`, are about 69 px at 12 px), and the gutter
 * between it and the plot's end, which keeps its words off a tick at 30° (IN-karaka §1; review b2 of the S11 green-up:
 * with none, `may change` stood 2.5 px from a tick at 29°59′40″ and read `|may change`).
 */
export const KL_MARGIN_W = 72
export const MARGIN_GUTTER = 8
/** The Changes column, 72 wide, 12 after the Margin column. */
export const KL_TL_W = 72
const TL_COL = 12 + KL_TL_W
/** The Other schemes column: 12 after the Advanced column, two sub-columns of 48 with 8 between. */
export const KL_ALT_W = 48
const ALT_COL = 12 + KL_ALT_W + 8 + KL_ALT_W

/** The layer columns a chart asks for: the Changes column (a time line or a day line), the Other schemes column. */
export interface KlWant {
  tl?: boolean
  alt?: boolean
}

/**
 * The columns of a drawing `w` wide, the bleed on either side included (the content is w − 2·KL_BLEED). A layer column
 * asked for (`want`) is laid out where the plot keeps KL_PLOT_MIN with it, the Changes column first, then the Other
 * schemes column; the narrow form has neither (their facts stay in the rows' names and the spoken list).
 */
export function columns(w: number, want: KlWant = {}): KlColumns {
  const W = w - 2 * KL_BLEED
  const x = (c: number): number => KL_BLEED + c
  const base = { kx: x(0), cEnd: x(W), l: KL_BLEED - RULE_OUT, r: w - KL_BLEED + RULE_OUT }
  if (W < KL_WIDE_MIN) return { narrow: true, gx: x(44), aEnd: 0, f: { x0: x(96), P: W - 96 - MARGIN_GUTTER - KL_MARGIN_W }, dEnd: x(W), tl: null, alt: null, ...base }
  const tl = !!want.tl && W - 340 - TL_COL >= KL_PLOT_MIN
  const alt = !!want.alt && W - 340 - (tl ? TL_COL : 0) - ALT_COL >= KL_PLOT_MIN
  const a0 = 64 + 96 + 92 + 12
  return {
    narrow: false,
    gx: x(64),
    aEnd: x(64 + 96 + 92 - 6),
    f: { x0: x(64 + 96 + 92 + MARGIN_GUTTER + (alt ? ALT_COL : 0)), P: W - 340 - (tl ? TL_COL : 0) - (alt ? ALT_COL : 0) },
    dEnd: x(W - (tl ? TL_COL : 0)),
    tl: tl ? { x0: x(W - KL_TL_W), x1: x(W) } : null,
    alt: alt ? [x(a0), x(a0 + KL_ALT_W + 8)] : null,
    ...base,
  }
}

const rowTop = (i: number): number => KL_HEAD + KL_ROW * i
/** The baseline that centres a text of `size` px on `mid` (Inter's em box, scene.ts ASCENT and DESCENT). */
const baseAt = (mid: number, size: number): number => mid + ((ASCENT - DESCENT) / 2) * size

// ---------------------------------------------------------------------------------------------- the model

/** How the ladder writes a graha, a sign and a figure (the Jaimini view's own forms: model/nameForms). */
export interface KlLabels {
  /** Devanagari names without short forms (`namesOnly`): a graha and a sign by name alone. */
  solo: boolean
  ab: (p: PlanetId) => string
  name: (p: PlanetId) => string
  signAb: (s: number) => string
  signName: (s: number) => string
  /** The lang of an abbreviation in the label script; of a name or sign name in the label mode (`Nm`'s rule: an IAST
   * name in the English mode, Rāhu's, is tagged too). */
  abLang: string | undefined
  nameLang: (text: string) => string | undefined
  /**
   * A kāraka's advancement as the Cara kāraka table writes it: in the display's angle rule, a tied role's (`tied`) to the
   * whole second as the engine compares it (`karakaFmt`), so the holders of one role read one figure.
   */
  adv: (x: number, tied?: boolean) => string
  /** A margin, truncated to the minute (`1°16′`). */
  delta: (x: number) => string
  /** A margin under 1′, truncated to the second (`0°00′41″`). */
  deltaSec: (x: number) => string
  /** The spoken forms (never °′″, DESIGN §6), in the display's numerals. */
  advSpoken: (x: number, tied?: boolean) => string
  deltaSpoken: (x: number) => string
  /** A margin under 1′ in seconds (`41 seconds`). */
  deltaSecSpoken: (x: number) => string
  lonSpoken: (x: number) => string
  /** The display's numerals for a figure the layout writes itself. */
  num: (s: string) => string
  /** The angle rule of a kāraka's figures, a tied role's or not (`karakaFmt`). */
  fmt: (tied: boolean) => AngleFmt
}

/**
 * A margin spoken without a zero unit: `41 minutes`, `2 degrees`, `1 degree 16 minutes` (IN-karaka §5), its zero in
 * either numeral system (`angleSpoken` writes the display's: `४१ minutes`; SCOPE C173(a)).
 */
const dmSpoken = (said: string): string => said.replace(/^[0०] degrees /u, '').replace(/ [0०] minutes$/u, '')

export function klLabels(display: Pick<DisplaySettings, 'labels' | 'format'>, mode: LabelMode): KlLabels {
  const f: AngleFmt = angleFmt(display)
  const dm: AngleFmt = { rounding: 'truncate', decimals: 0, numerals: f.numerals }
  const num = (s: string): string => toNumerals(s, f.numerals)
  const secs = (x: number): number => angleUnits(x, dm)
  const fmt = (tied: boolean): AngleFmt => karakaFmt(display, tied)
  return {
    solo: namesOnly(mode, display),
    ab: (p) => pointAbbr(p, display),
    name: (p) => grahaName(p, mode),
    signAb: (s) => signAbbr(s, display.labels.script),
    signName: (s) => signName(s, mode),
    abLang: display.labels.script === 'hi' ? 'sa-Deva' : undefined,
    nameLang: (text) => langOf(mode) ?? (hasIastMark(text) ? 'sa-Latn' : undefined),
    adv: (x, tied = false) => arcInSignAt(x, fmt(tied)),
    delta: (x) => angleText(x, dm, { unit: 'dm' }),
    deltaSec: (x) => angleText(x, dm),
    // `angleSpoken` writes its rule's numerals, the display's (SCOPE C173(a)); a figure written here takes `num`
    advSpoken: (x, tied = false) => angleSpoken(x, fmt(tied), { kind: x < 30 ? 'inSign' : 'arc' }),
    deltaSpoken: (x) => dmSpoken(angleSpoken(x, dm, { unit: 'dm' })),
    deltaSecSpoken: (x) => num(`${secs(x)} second${secs(x) === 1 ? '' : 's'}`),
    lonSpoken: (x) => angleSpoken(x, dm, { unit: 'dm', kind: 'lon' }),
    num,
    fmt,
  }
}

export interface KlRow {
  i: number
  karaka: KarakaCode
  planet: PlanetId | null
  advancement: number | null
  /** The next row that has a graha (the margin's other end), or null. */
  next: number | null
  /** The graha shares its kāraka with another row (the engine's tie). */
  tie: boolean
  /** Under an unknown birth time, the engine lists the role's holder as undetermined. */
  holderUndetermined: boolean
  /** The role the scheme does not have (`sevenNoPitri`'s PiK), vacant where the eight-kāraka ladder has it. */
  schemeVacant: boolean
  /** Under an unknown birth time with JA4 landed: the rank over the birth day (IN-karaka §13.6). */
  day?: KlDayRank
}

export interface KlParticipant {
  p: PlanetId
  lon: number
  degInSign: number
  /** The D1 sign (`vargas.charts.D1.positions[p].sign`). */
  sign: number
}

export interface KlModel {
  scheme: ChartResult['karakas']['scheme']
  rows: KlRow[]
  /** Rāhu's degree in its sign, when Rāhu holds a kāraka. */
  rahuD: number | null
  /** The grahas named in the assignments, in the order Su Mo Ma Me Ju Ve Sa Ra (Show how's rows). */
  participants: KlParticipant[]
  karakamsha: { candidates: { planet: PlanetId; d9Sign: number }[] } | null
  karakamshaUndetermined: boolean
  /** The kārakāṃśa's rule id (`karakamsha.ruleId`, a provenance tag of the rule line), or null with no kārakāṃśa. */
  ruleId: string | null
  /** The Unverified title of the scheme, from the engine's `UNVERIFIED_RULE` on it (W6), or null. */
  schemeUnverified: string | null
  /** Per tied kāraka, the engine's `KARAKA_TIE` warning in the drawing's Latin letters (the `tie` text's title). */
  tieNotes: Readonly<Record<string, string>>
  /** The birth time is unknown (no tick, no margin; JA4 not yet shipped). */
  unknown: boolean
  /** Show how can run: a known birth time and every participant's D1 sign. */
  derivable: boolean
  /** The checks on the engine's advancements; none under an unknown time, where they would read the noon values. */
  checks: CheckResult[]
  labels: KlLabels
  /** The scheme's kāraka names in rank order: the engine's ranks (JA1's `fromRank`, `toRank`) index them. */
  names: KarakaCode[]
  /** JA3 (`karakas.alternates`): each alternate scheme and the kāraka each graha holds there; null under an unknown time. */
  alternates: KlAlternate[] | null
  /** JA1's time line (a known birth time). */
  changes: KlSeries<KlChanges>
  /** JA2's ±U ranges, with JA1's rows that may change within ±U (a known birth time, U > 0). */
  ranges: KlSeries<KlRanges>
  /** JA4's day ladder (an unknown birth time). */
  day: KlSeries<KlDay>
  /** U, the birth-time tolerance in seconds (0: none), and where it comes from (W9: recorded or assumed). */
  u: { sec: number; source: 'chart' | 'settings' | null }
  /** A UT instant on the chart's clock (`fmtTime`), in the display's numerals, to the second where asked: JA4's changes of holder. */
  clock: Clock
}

export type KlChart = Pick<ChartResult, 'karakas' | 'bodies' | 'vargas' | 'warnings' | 'indeterminate' | 'unknownTime' | 'time'>

// ---------------------------------------------------------------------------------------------- the JA layers (2A-4)

/**
 * A series of the JA layers (IN-karaka §13.1): not drawn on this chart (`off`), held empty at its final size while a
 * request it reads runs (`pending`), absent where one failed (`failed`), or drawn from what landed (`done`).
 */
export type KlSeries<T> = { s: 'off' } | { s: 'pending' } | { s: 'failed' } | { s: 'done'; v: T }
const OFF = { s: 'off' } as const

/**
 * The JA requests' states the host hands the model (`requests.ts`), whether it draws JA3's column (`ja3`: the chart's
 * `karakas.alternates`, no request), U and the chart's clock.
 */
export interface KlLayerInput {
  ja1: KlSeries<KarakaOrderStability>
  ja2: KlSeries<AdvancementRange>
  ja3: boolean
  ja4: KlSeries<KarakaDay>
  uSec: number
  uSource: 'chart' | 'settings' | null
  clock: Clock
}

/** A UT instant on the chart's clock, to the minute, or to the second (`seconds`). */
export type Clock = (jd: number, seconds?: boolean) => string

/** No layer: the base instrument (2A-2), as a chart with none of the JA requests asked. */
export const NO_LAYERS: KlLayerInput = { ja1: OFF, ja2: OFF, ja3: false, ja4: OFF, uSec: 0, uSource: null, clock: () => '' }

export interface KlAlternate {
  scheme: ChartResult['karakas']['scheme']
  byPlanet: Partial<Record<PlanetId, KarakaCode>>
}

/** A kāraka boundary (between names[b] and names[b + 1]): the row whose lower rule it is, and JA1's events on it. */
export interface KlBoundary {
  b: number
  row: number
  events: KarakaSwapEvent[]
}

/**
 * A Margin cell that may change within ±U (IN-karaka §13.3): what its words stand in for (`of`: the row's margin figure,
 * its `tie`, or its vacancy), the event nearest the birth, every event within ±U the words tell, in time order (a margin's:
 * each that crosses the row's step; a tie's or a vacancy's: each that starts or ends the tie), the words, and the boundaries of the row's
 * step that events within ±U cross (ascending: the dotted step ends at the last one's rule, §13.4; none for a tie or a
 * vacancy).
 */
export interface KlFlag {
  of: 'margin' | 'tie' | 'vacant'
  event: KarakaSwapEvent
  events: KarakaSwapEvent[]
  words: 'may swap' | 'may tie' | 'may change'
  bounds: number[]
}

export interface KlChanges {
  /** The record's window W in ms (the time line spans the birth ± W). */
  windowMs: number
  /** The chart's instant (JD UT): the time line's birth rule. */
  jd0: number
  bounds: KlBoundary[]
  /** Per row index, its Margin cell's flag (U > 0 only). */
  flags: ReadonlyMap<number, KlFlag>
  /** The roles whose holders an event within ±U moves (each move's from and to rank), in rank order (§13.3's note). */
  moved: KarakaCode[]
  /** The event nearest the birth, or null with none in the window. */
  nearest: KarakaSwapEvent | null
  /**
   * On each side of the birth, the event nearest it that moves a graha into or out of the first rank, unless that is the
   * nearest event, which then names it itself (§13.3: the note and the time line name them).
   */
  ak: KarakaSwapEvent[]
}

export interface KlRanges {
  byPlanet: AdvancementRange['byPlanet']
  /** The rows whose margin figure is flagged (JA1 within ±U): their margin steps are drawn dotted (`--caution`). */
  vary: ReadonlySet<number>
}

/** One run of a rank's holders over the birth day: [start, end) in JD UT, its holders (none: vacant) and their ranges. */
export interface KlDayRun {
  start: number
  end: number
  planets: PlanetId[]
  ranges: { planet: PlanetId; lo: number; hi: number }[]
}

export interface KlDayRank {
  karaka: KarakaCode
  runs: KlDayRun[]
  /** The rank's advancement over the day, its holders' least and greatest (null: vacant all day). */
  lo: number | null
  hi: number | null
}

export interface KlDay {
  window: { start: number; end: number }
  ranks: ReadonlyMap<string, KlDayRank>
  /** The kārakāṃśa's runs over the day (JA4 `karakamsha`, grouped by instant): its AK(s) and D9 sign (null on a tie). */
  karakamsha: { start: number; end: number; entries: { planet: PlanetId; d9Sign: number | null }[] }[]
}

/** The kārakas the engine's `KARAKA_TIE` warnings name. */
export function tieKarakas(chart: Pick<ChartResult, 'warnings'>): Set<string> {
  return new Set(chart.warnings.filter((w) => w.code === 'KARAKA_TIE').map((w) => String(w.data?.karaka ?? '')))
}

/** "A", "A and B", "A, B and C". */
const joinAnd = (xs: readonly string[]): string => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`)

/**
 * Each `KARAKA_TIE` warning in the drawing's Latin letters, by its kāraka (IN-karaka §2): the grahas by their codes
 * (`data.planets`), the holders' one advancement as the Advanced column writes it (to the whole second, as the engine
 * compares it and its message writes it), the kāraka and the roles left vacant
 * (`data.karaka`, `data.vacant`). The message itself names the grahas in English and IAST, which an SVG title under the
 * English word `tie` could not tag (DESIGN I8); the table's `tie` tag carries it.
 */
export function tieNotes(chart: Pick<ChartResult, 'warnings' | 'karakas'>, l: Pick<KlLabels, 'adv'>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const w of chart.warnings) {
    if (w.code !== 'KARAKA_TIE') continue
    const karaka = String(w.data?.karaka ?? '')
    const planets = String(w.data?.planets ?? '').split(',').filter(Boolean)
    const vacant = String(w.data?.vacant ?? '').split(',').filter(Boolean)
    const adv = chart.karakas.assignments.find((a) => a.karaka === karaka && a.advancement !== null)?.advancement
    const figure = adv === undefined || adv === null ? '' : `, ${l.adv(adv, true)}`
    const holders = `${planets.length === 2 ? 'both' : 'all'} are ${karaka}`
    const left = vacant.length ? `; ${joinAnd(vacant)} ${vacant.length === 1 ? 'has' : 'have'} no graha` : ''
    out[karaka] = `${joinAnd(planets)} have the same advancement${figure}: ${holders}${left} (${bphsVerse('32.13–17')}).`
  }
  return out
}

/**
 * The ladder's model of a chart (engine fields only; `labels` from the display and label mode; `layers` the JA requests'
 * states, IN-karaka §13). Under an unknown time the rows are the scheme's names (one per kāraka, as JA4's ranks) while
 * JA4 runs and once it has landed; with no JA4 (absent or failed) they are the base's, the assignments at the working
 * instant (the state before JA4, §7).
 */
export function karakaModel(chart: KlChart, labels: KlLabels, layers: KlLayerInput = NO_LAYERS): KlModel {
  const k = chart.karakas
  const unknown = chart.unknownTime !== undefined
  const vm = recordMarks(chart, 'karakas')
  const names = [...new Set(k.assignments.map((a) => a.karaka))]
  const day: KlSeries<KlDay> = !unknown || layers.ja4.s === 'off' ? OFF : layers.ja4.s === 'done' ? { s: 'done', v: dayOf(layers.ja4.v) } : layers.ja4
  const byName = day.s === 'pending' || day.s === 'done'
  const held = new Map<string, number>()
  for (const a of k.assignments) if (a.planet) held.set(a.karaka, (held.get(a.karaka) ?? 0) + 1)
  // the table's rows in its order (jaiminiView `karakaRows`): the assignments (or, with JA4, the scheme's names), and
  // under the seven-kāraka scheme with no Pitṛkāraka its vacant row after MK
  const entries: { karaka: KarakaCode; planet: PlanetId | null; advancement: number | null; schemeVacant: boolean; day?: KlDayRank }[] = []
  const source = byName ? names.map((karaka) => ({ karaka, planet: null, advancement: null })) : k.assignments
  for (const [n, a] of source.entries()) {
    const rank = day.s === 'done' ? day.v.ranks.get(a.karaka) : undefined
    const one = rank ? holderAllDay(rank) : null
    entries.push({ karaka: a.karaka, planet: rank ? one : a.planet, advancement: a.advancement, schemeVacant: false, ...(rank ? { day: rank } : {}) })
    if (k.scheme === 'sevenNoPitri' && a.karaka === 'MK' && source[n + 1]?.karaka !== 'MK') entries.push({ karaka: 'PiK', planet: null, advancement: null, schemeVacant: true })
  }
  const rows: KlRow[] = entries.map((a, i) => {
    const j = a.planet ? entries.findIndex((b, n) => n > i && b.planet !== null) : -1
    return {
      i,
      karaka: a.karaka,
      planet: a.planet,
      advancement: a.advancement,
      next: j >= 0 && !byName ? j : null,
      tie: !byName && a.planet !== null && (held.get(a.karaka) ?? 0) > 1,
      // JA4 names each rank's holders in turn; while it runs, no holder is named (the row's series is pending)
      holderUndetermined: unknown && !byName && (vm.whole || vm.item(a.karaka)),
      schemeVacant: a.schemeVacant,
      ...(a.day ? { day: a.day } : {}),
    }
  })
  const named = new Set(k.assignments.flatMap((a) => (a.planet ? [a.planet] : [])))
  const d1 = chart.vargas.charts.D1?.positions
  const participants: KlParticipant[] = []
  let signs = true
  for (const p of PLANET_IDS) {
    if (!named.has(p)) continue
    const sign = d1?.[p]?.sign
    if (sign === undefined) signs = false
    participants.push({ p, lon: chart.bodies[p].lon, degInSign: chart.bodies[p].degInSign, sign: sign ?? 0 })
  }
  // JA1 and JA2 on a known birth time: the time line's boundaries, the Margin cells that may change within ±U, the
  // ranges drawn dotted where their graha takes part in such a change (IN-karaka §13.3, §13.4)
  const uSec = unknown ? 0 : layers.uSec
  const changes: KlSeries<KlChanges> = unknown || layers.ja1.s === 'off' ? OFF : layers.ja1.s === 'done' ? { s: 'done', v: changesOf(layers.ja1.v, rows, names, chart.time.jdUt, uSec) } : layers.ja1
  const ranges: KlSeries<KlRanges> =
    unknown || uSec <= 0 || layers.ja2.s === 'off'
      ? OFF
      : layers.ja2.s === 'failed' || changes.s === 'failed'
        ? { s: 'failed' }
        : layers.ja2.s === 'done' && changes.s === 'done'
          ? { s: 'done', v: { byPlanet: layers.ja2.v.byPlanet, vary: new Set([...changes.v.flags].flatMap(([i, f]) => (f.of === 'margin' ? [i] : []))) } }
          : { s: 'pending' }
  const alternates = unknown || !layers.ja3 || !k.alternates ? null : k.alternates.map((a) => ({ scheme: a.scheme, byPlanet: Object.fromEntries(a.assignments.flatMap((x) => (x.planet ? [[x.planet, x.karaka]] : []))) as Partial<Record<PlanetId, KarakaCode>> }))
  return {
    scheme: k.scheme,
    rows,
    rahuD: named.has('Ra') ? chart.bodies.Ra.degInSign : null,
    participants,
    karakamsha: k.karakamsha ? { candidates: k.karakamsha.candidates } : null,
    karakamshaUndetermined: unknown && !byName && (vm.whole || vm.item('karakamsha') || vm.item(k.assignments[0]?.karaka ?? 'AK')),
    ruleId: k.karakamsha?.ruleId ?? null,
    schemeUnverified: karakaSchemeUnverified(chart.warnings, k.scheme),
    tieNotes: tieNotes(chart, labels),
    unknown,
    derivable: !unknown && signs,
    // R-K: the checks read the advancements, the noon working instant's under an unknown time: not run there (IN §3);
    // with JA4 landed, its one check (§13.6)
    checks: unknown ? (day.s === 'done' ? [dayCheck(day.v, rows, names)] : []) : karakaChecks(rows, tieKarakas(chart), labels),
    labels,
    names,
    alternates,
    changes,
    ranges,
    day,
    u: { sec: uSec, source: uSec > 0 ? layers.uSource : null },
    clock: layers.clock,
  }
}

/** JA4's record as the ladder reads it: each rank's runs (stretches grouped by their interval), the kārakāṃśa's runs. */
export function dayOf(r: KarakaDay): KlDay {
  const ranks = new Map<string, KlDayRank>()
  for (const rk of r.ranks) {
    const runs: KlDayRun[] = []
    for (const st of rk.stretches) {
      const last = runs[runs.length - 1]
      const run = last && last.start === st.start && last.end === st.end ? last : null
      const target = run ?? { start: st.start, end: st.end, planets: [], ranges: [] }
      if (!run) runs.push(target)
      if (st.planet) {
        target.planets.push(st.planet)
        if (st.advancement) target.ranges.push({ planet: st.planet, lo: st.advancement.lo, hi: st.advancement.hi })
      }
    }
    const all = runs.flatMap((x) => x.ranges)
    ranks.set(rk.karaka, { karaka: rk.karaka, runs, lo: all.length ? Math.min(...all.map((x) => x.lo)) : null, hi: all.length ? Math.max(...all.map((x) => x.hi)) : null })
  }
  const karakamsha: KlDay['karakamsha'] = []
  for (const e of r.karakamsha) {
    const last = karakamsha[karakamsha.length - 1]
    if (last && last.start === e.start && last.end === e.end) last.entries.push({ planet: e.atmakaraka, d9Sign: e.d9Sign })
    else karakamsha.push({ start: e.start, end: e.end, entries: [{ planet: e.atmakaraka, d9Sign: e.d9Sign }] })
  }
  return { window: { start: r.window.start, end: r.window.end }, ranks, karakamsha }
}

export const CHECK_DAY = 'holders tile the day'

/**
 * JA4's check (fail closed, INSTRUMENTS §1.9): the ranks are the scheme's names in order, and each rank's runs tile the
 * birth day, the first from its start and each from the last one's end to the day's end.
 */
export function dayCheck(d: KlDay, rows: readonly KlRow[], names: readonly KarakaCode[]): CheckResult {
  const why: string[] = []
  const got = [...d.ranks.keys()]
  if (got.join(' ') !== names.join(' ')) why.push(`the day's ranks ${got.join(' ')} are not the scheme's ${names.join(' ')}`)
  for (const rk of d.ranks.values()) {
    const tiles = rk.runs.length > 0 && rk.runs[0]!.start === d.window.start && rk.runs[rk.runs.length - 1]!.end === d.window.end && rk.runs.every((x, i) => x.start < x.end && (i === 0 || x.start === rk.runs[i - 1]!.end))
    if (!tiles) why.push(`${rk.karaka}'s holders do not tile the day`)
  }
  for (const r of rows) if (!r.schemeVacant && !d.ranks.has(r.karaka)) why.push(`${r.karaka} has no rank over the day`)
  return why.length ? fail('Day', CHECK_DAY, why.join('; ')) : pass('Day', CHECK_DAY)
}

/**
 * The boundaries an event crosses (IN-karaka §13.3): each move from rank f to rank t crosses the boundaries min(f, t)
 * to max(f, t) − 1 (the engine's ranks, its slots in the scheme's names; a lookup, no ranking).
 */
export function eventBounds(e: Pick<KarakaSwapEvent, 'moves'>): number[] {
  const out = new Set<number>()
  for (const mv of e.moves) for (let b = Math.min(mv.fromRank, mv.toRank); b < Math.max(mv.fromRank, mv.toRank); b++) out.add(b)
  return [...out].sort((a, b) => a - b)
}

/**
 * An event's words for a Margin cell (IN-karaka §13.3), read from the birth: an event after it forward, one at or before
 * it backward (the birth already has its `after`), where the ties it starts end and those it ends start. A plain
 * crossing swaps; a tie that starts so read ties (the pair is untied at the birth); one that ends, or a sign change,
 * changes.
 */
export function flagWords(e: Pick<KarakaSwapEvent, 'atMs' | 'kind' | 'tiesStarted' | 'tiesEnded'>): KlFlag['words'] {
  const back = e.atMs <= 0
  const starts = back ? e.tiesEnded : e.tiesStarted
  const ends = back ? e.tiesStarted : e.tiesEnded
  if (e.kind === 'cross' && starts.length === 0 && ends.length === 0) return 'may swap'
  if (e.kind === 'cross' && starts.length > 0) return 'may tie'
  return 'may change'
}

/** Whether an event moves a graha into or out of the first rank (a change of the AK). */
const movesAk = (e: Pick<KarakaSwapEvent, 'moves'>): boolean => e.moves.some((mv) => mv.fromRank === 0 || mv.toRank === 0)

/** JA1's record on the ladder's rows: the boundaries and their events, each row's flag within (−U, U], the nearest. */
export function changesOf(r: KarakaOrderStability, rows: readonly KlRow[], names: readonly KarakaCode[], jd0: number, uSec: number): KlChanges {
  const bounds: KlBoundary[] = []
  for (let b = 0; b < names.length - 1; b++) {
    let row = -1
    rows.forEach((x, i) => {
      if (x.karaka === names[b]) row = i
    })
    bounds.push({ b, row, events: r.events.filter((e) => eventBounds(e).includes(b)) })
  }
  const uMs = 1000 * uSec
  const inU = (e: KarakaSwapEvent): boolean => uMs > 0 && e.atMs > -uMs && e.atMs <= uMs
  const near = (es: readonly KarakaSwapEvent[]): KarakaSwapEvent | null => [...es].sort((a, b) => Math.abs(a.atMs) - Math.abs(b.atMs) || a.atMs - b.atMs)[0] ?? null
  const flags = new Map<number, KlFlag>()
  for (const x of rows) {
    if (!x.planet || x.next === null) continue
    const lo = names.indexOf(x.karaka)
    const hi = names.indexOf(rows[x.next]!.karaka)
    const crossed = bounds.filter((bd) => bd.b >= lo && bd.b < hi && bd.events.some(inU))
    const es = [...new Set(crossed.flatMap((bd) => bd.events.filter(inU)))].sort((a, b) => a.atMs - b.atMs)
    const e = near(es)
    if (e) flags.set(x.i, { of: 'margin', event: e, events: es, words: flagWords(e), bounds: crossed.map((bd) => bd.b) })
  }
  // a tie's first holders (`tie`) and the role it leaves vacant (BPHS 32.13–17) stand only while the tie does: each is
  // flagged where an event within ±U starts or ends that tie (a tie of any of its grahas), `may change` (§13.3)
  for (const x of rows) {
    if (flags.has(x.i) || x.schemeVacant) continue
    const tieRow = x.planet !== null && x.next !== null && rows[x.next]!.karaka === x.karaka
    let j = x.i
    while (x.planet === null && j > 0 && rows[j]!.planet === null) j--
    const karaka = tieRow ? x.karaka : x.planet === null ? rows[j]!.karaka : null
    const tied = karaka === null ? [] : rows.flatMap((y) => (y.karaka === karaka && y.planet ? [y.planet] : []))
    if (tied.length < 2) continue
    const es = r.events.filter((e) => inU(e) && [...e.tiesStarted, ...e.tiesEnded].some((t) => t.some((p) => tied.includes(p))))
    const e = near(es)
    if (e) flags.set(x.i, { of: tieRow ? 'tie' : 'vacant', event: e, events: es, words: 'may change', bounds: [] })
  }
  // the roles an event within ±U moves: each move's ranks, looked up in the scheme's names
  const ranks = new Set(r.events.filter(inU).flatMap((e) => e.moves.flatMap((mv) => [mv.fromRank, mv.toRank])))
  const moved = [...ranks].sort((a, b) => a - b).flatMap((k) => (names[k] ? [names[k]] : []))
  const nearest = near(r.events)
  // on each side of the birth its nearest change of the AK, unless that is the nearest change, which names it (review 3
  // of the JA layers: the golden chart's note named Ra's return at +1 h 25 min and left Mo's taking the AK at +1 min 55 s
  // a bare `nearest change`)
  const akMoves = r.events.filter((e) => movesAk(e))
  const ak = [near(akMoves.filter((e) => e.atMs <= 0)), near(akMoves.filter((e) => e.atMs > 0))].flatMap((e) => (e && e !== nearest ? [e] : []))
  return { windowMs: 1000 * r.windowSec, jd0, bounds, flags, moved, nearest, ak }
}

// ---------------------------------------------------------------------------------------------- checks (INSTRUMENTS §1.9)

export const CHECK_RANKS = 'ranks follow advancement'
export const CHECK_TIES = 'ties flagged'

/**
 * The ladder's two checks on the engine's output: no graha holding a kāraka is advanced more than a graha holding a
 * kāraka above it (the holders of one kāraka, a tie, are equal only to the engine's tie precision, so they are not
 * ordered among themselves), and the kārakas held by two or more grahas are exactly the ones the engine's `KARAKA_TIE`
 * warnings name.
 */
export function karakaChecks(rows: readonly KlRow[], ties: ReadonlySet<string>, l: Pick<KlLabels, 'adv'>): CheckResult[] {
  const held = rows.filter((r) => r.planet !== null && r.advancement !== null)
  const out = held.flatMap((b, j) => held.slice(0, j).flatMap((a) => (a.karaka !== b.karaka && b.advancement! > a.advancement! ? [{ a, b }] : [])))[0]
  const ranks = out
    ? fail('Ranks', CHECK_RANKS, `${out.b.karaka} ${out.b.planet} is advanced ${l.adv(out.b.advancement!)}, more than ${out.a.karaka} ${out.a.planet} above it at ${l.adv(out.a.advancement!)}`)
    : pass('Ranks', CHECK_RANKS)
  const shared = [...new Set(rows.filter((r) => r.tie).map((r) => r.karaka as string))]
  const why = [
    ...shared.filter((k) => !ties.has(k)).map((k) => `${k} is held by ${rows.filter((r) => r.karaka === k && r.planet).length} grahas with no tie warning`),
    ...[...ties].filter((k) => !shared.includes(k)).map((k) => `a tie warning names ${k || 'no kāraka'}, which fewer than two grahas hold`),
  ]
  return [ranks, why.length ? fail('Ties', CHECK_TIES, why.join('; ')) : pass('Ties', CHECK_TIES)]
}

// ---------------------------------------------------------------------------------------------- margins

/** One minute and one second of arc, in degrees. */
const ARC_MIN = 1 / 60
const ARC_SEC = 1 / 3600

/**
 * The margin between two ranked advancements (IN-karaka §2): truncated to the minute from 1′, to the second under 1′,
 * `under 1″` under one second, never `0°00′`. Under 1″ its title says whether the two are the same to the whole second
 * (equal `floor(adv × 3600)`, the comparison of the classical rule and of the engine's `arcsecond` tie precision): the
 * engine has ranked them at full precision where the classical rule calls them tied. Latin letters only (an SVG title).
 */
export function marginOf(l: Pick<KlLabels, 'delta' | 'deltaSec' | 'deltaSpoken' | 'deltaSecSpoken' | 'num'>, hi: number, lo: number): { text: string; spoken: string; title?: string } {
  const d = hi - lo
  if (d >= ARC_MIN) return { text: l.delta(d), spoken: l.deltaSpoken(d) }
  if (d >= ARC_SEC) return { text: l.deltaSec(d), spoken: l.deltaSecSpoken(d) }
  const one = l.num('1″')
  const under = `under ${l.num('1')} second`
  if (Math.floor(hi * 3600) !== Math.floor(lo * 3600)) return { text: l.num('under 1″'), spoken: under, title: `The two advancements differ by less than ${one}.` }
  return {
    text: l.num('under 1″'),
    spoken: `${under}, the same to the whole second`,
    title: `The two advancements are the same to the whole second and differ by less than ${one}: the engine ranks them at full precision. Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole seconds of arc” ranks them so (${bphsVerse('32.3–8')}).`,
  }
}

// ---------------------------------------------------------------------------------------------- Show how

export const DERIVE_STEPS = 5

/** Show how's caption per step (1–5): the card's note (`figures`) or its spoken line (in words, never °). */
export function deriveCaption(step: number, m: Pick<KlModel, 'rahuD' | 'scheme' | 'labels'>, figures: boolean): string {
  const n = m.labels.num
  switch (step) {
    case 1: {
      // the drawing's rows are the participants: never Ke, and Ra only under the eight-kāraka scheme
      const out = m.scheme === 'eight' ? 'Ke excluded' : 'Ra and Ke excluded'
      return n(figures ? `each graha that takes part, at its longitude, 0–360° (${out})` : `each graha that takes part, at its longitude, 0 to 360 degrees (${out})`)
    }
    case 2:
      return n(figures ? 'folded into the twelve signs, 0–30° each' : 'folded into the twelve signs, 0 to 30 degrees each')
    case 3:
      return 'one ruler for all: the degree each stands at in its sign'
    case 4:
      if (m.rahuD === null) return 'Ra is not ranked under this scheme: nothing reflects'
      return n(figures ? 'Ra moves backwards: its advancement is counted from the end of its sign, 30° − d' : 'Ra moves backwards: its advancement is counted from the end of its sign, 30 degrees less d')
    default:
      // the spoken list renders each line through Txt, which tags the IAST word (IN-karaka §5)
      return 'sorted by degrees advanced: the kāraka ranks'
  }
}

/** The per-tab mode a step is kept as (`derive-<n>`; rest has none). */
export function stepOfMode(mode: string | undefined): number {
  const m = /^derive-([1-5])$/.exec(mode ?? '')
  return m ? Number(m[1]) : 0
}

/**
 * What a change of the drawn pose from `prev` to (`m`, `step`) starts (IN-karaka §4): a DERIVE (`explain`) for a step of
 * one model (back to rest from the last step is instant: none); a SHIFT for a new scheme at rest; while a tween runs
 * (`running`), `retarget` at the same step for a new model of the same scheme (a layer that landed) or for the same
 * model (the selection or the shared hover changed): the tween goes on to the scene and washes now committed; else none.
 */
export function poseChange(prev: { m: Pick<KlModel, 'scheme'>; step: number }, m: Pick<KlModel, 'scheme'>, step: number, running: boolean): 'explain' | 'shift' | 'retarget' | null {
  if (prev.m === m) return prev.step === step ? (running ? 'retarget' : null) : prev.step === DERIVE_STEPS && step === 0 ? null : 'explain'
  if (prev.m.scheme !== m.scheme) return prev.step === 0 && step === 0 ? 'shift' : null
  return running && prev.step === step ? 'retarget' : null
}

// ---------------------------------------------------------------------------------------------- words

/**
 * The scheme in the spoken list (IN-karaka §5): the card's wording (`KARAKA_SCHEME_TEXT`), the slash of `MK/PK` in
 * words.
 */
const SCHEME_SPOKEN: Readonly<Record<KlModel['scheme'], string>> = {
  eight: KARAKA_SCHEME_TEXT.eight.short,
  sevenNoPitri: KARAKA_SCHEME_TEXT.sevenNoPitri.short,
  sevenMatruPutraSame: '7 kārakas, MK and PK one kāraka',
}

interface KarakamshaRule {
  /** The tag's text (the IAST kārakāṃśa; Txt tags its run). */
  tag: string
  /** The tag's kind (IN-karaka §3.1): a modern author's reading is `modern`, a rule the app cannot name `variant`. */
  kind: 'modern' | 'variant'
  /** The spoken list's words (Latin letters). */
  spoken: string
  title: string
}

/**
 * The kārakāṃśa rules the app knows (`karakamsha.ruleId`, jaimini-misc §6.2), in words: an engine id is never shown
 * (plan-redesign §3.1), and a source is named in full (model/sourceNames).
 */
const KARAKAMSHA_RULES: Readonly<Record<string, KarakamshaRule>> = {
  'jaimini.karakamsha.rath-pvr': {
    tag: 'kārakāṃśa: Narasimha Rao',
    kind: 'modern',
    spoken: 'as Narasimha Rao defines it, following Sanjay Rath',
    title: `The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual longitude, Rāhu’s included (${pvrVa('7.3.6')}; ${bphsVerse('33.1')}).`,
  },
}

/** A kārakāṃśa rule the app has no words for: said so, never named by its id. */
const KARAKAMSHA_RULE_UNNAMED: KarakamshaRule = {
  tag: 'kārakāṃśa: another rule',
  kind: 'variant',
  spoken: 'by a rule the app does not name',
  title: 'The engine reports a kārakāṃśa rule the app has no words for.',
}

const karakamshaRule = (id: string): KarakamshaRule => KARAKAMSHA_RULES[id] ?? KARAKAMSHA_RULE_UNNAMED

/**
 * A rule line tag as the ladder sets it: RuleLine's `RuleTag` (ui/RuleLine.tsx) in the three kinds the ladder uses, always
 * titled. Declared here, not imported, so this DOM-free layout (and its unit test, typechecked without JSX) never
 * loads a .tsx module; KarakaLadder hands it to RuleLine, which takes it as a RuleTag.
 */
export interface KlRuleTag {
  text: string
  kind: 'modern' | 'variant' | 'unverified'
  title: string
}

/**
 * The rule line's tags (IN-karaka §3.1): the scheme in the companion head's wording (W17), `Unverified` where the
 * engine flags the scheme (W6), directly after the scheme tag it qualifies (the kit moves it with that tag: SCOPE C144),
 * and the kārakāṃśa rule from `karakamsha.ruleId` (`modern` where a modern author's).
 */
export function ruleTags(m: Pick<KlModel, 'scheme' | 'schemeUnverified' | 'ruleId' | 'labels'>): KlRuleTag[] {
  const scheme = KARAKA_SCHEME_TEXT[m.scheme]
  const tags: KlRuleTag[] = [{ text: m.labels.num(scheme.short), kind: 'variant', title: `${scheme.long(m.labels.name('Ra'))}.` }]
  if (m.schemeUnverified) tags.push({ text: 'Unverified', kind: 'unverified', title: m.schemeUnverified })
  if (m.ruleId) {
    const rule = karakamshaRule(m.ruleId)
    tags.push({ text: rule.tag, kind: rule.kind, title: rule.title })
  }
  return tags
}

/**
 * The rule's published source (IN-karaka §3.1) in the view's citation form: BPHS 32.3–8 ranks by the degrees, then
 * minutes, then seconds traversed in the sign, and deducts Rāhu's longitude in the sign from 30 (jaimini-misc §6.1
 * quotes it). Short enough that the rule line keeps it at 1280 (I1: the tradition before the elaboration).
 */
export const RULE_SOURCE = bphsVerse('32.3–8')

/**
 * The rule line's `what` (in the display's numerals), its short form and its spoken form, Rāhu and Ketu named in the
 * label mode (`राहु` under Devanagari labels, which the rule line's ScriptTxt tags `sa-Deva`; IN-karaka §3.1). The
 * spoken form says the drawn `30° − d` as the rows and the spoken list do, `30° less d` (the kit's `ruleSaid` then says
 * the angle in words; review 2 of the S11 wave 4: heard `30 degrees − d`, W17).
 */
export function ruleWhat(m: Pick<KlModel, 'scheme' | 'labels'>): { what: string; whatShort: string; whatSaid: string } {
  const [ra, ke] = [m.labels.name('Ra'), m.labels.name('Ke')]
  const nodes = (less: string): string => (m.scheme === 'eight' ? `${ra} counted 30° ${less} d · ${ke} excluded` : `${ra} and ${ke} excluded`)
  return { what: m.labels.num(`Rank by degrees advanced in sign · ${nodes('−')}`), whatShort: 'Rank by degrees advanced in sign', whatSaid: m.labels.num(`Rank by degrees advanced in sign · ${nodes('less')}`) }
}

/**
 * Rāhu's convention in words under the rule his figures are written in (IN-karaka §2; `rahuConvention`; never ° or ″),
 * a tied Rāhu's to the whole second.
 */
const rahuSpoken = (l: Pick<KlLabels, 'fmt'>, tied: boolean): string => {
  const c = rahuConvention(l.fmt(tied))
  return `each figure ${c.ruleSpoken} as computed, so the two ${c.sumSpoken}`
}

/**
 * A rank row in words, in the drawing's own forms: the kāraka and graha codes, the advancement and the margin to the
 * next row spoken. `name`, its hit target's `aria-label`, is in Latin letters only (it cannot tag an IAST run,
 * A11Y-008), so a vacant role is said in English words; `line`, the spoken list's, is rendered through Txt, which tags
 * an IAST run, so a vacant role is said in the companion's words (W17).
 */
export function rowSpoken(m: KlModel, r: KlRow, form: 'name' | 'line' = 'name'): string {
  const l = m.labels
  // the day ladder (IN-karaka §13.6): while JA4 runs, the series' words; once landed, the rank's holders and range
  if (m.day.s === 'pending' && !r.schemeVacant) return `${r.karaka}, ${pendingText(DAY_LABEL)}`
  if (r.day) {
    const range = dayRangeSpoken(m, r.day)
    const adv = range === null ? 'no advancement' : `advanced ${range} over the birth day`
    return r.planet ? `${r.karaka}, ${r.planet} all day, ${adv}` : `${r.karaka}, ${holdersWords(m.clock, r.day)}, ${adv}`
  }
  // JA1 within ±U (§13.3): a flagged row says what may change and when
  const flag = m.changes.s === 'done' ? m.changes.v.flags.get(r.i) : undefined
  const flagged = flag ? `, ${flag.words} within ${uSpoken(m)}: ${flagEvents(m, flag, true)}` : ''
  if (!r.planet && form === 'line') return `${r.karaka}, ${r.schemeVacant ? KARAKA_VACANT_NO_PITRI : KARAKA_VACANT_TIE}${flagged}`
  if (!r.planet) return r.schemeVacant ? `${r.karaka}, vacant: the seven-role scheme has no ${r.karaka}` : `${r.karaka}, vacant after a tie: use the fixed (sthira) significator${flagged}`
  if (m.unknown) return r.holderUndetermined ? `${r.karaka}, holder undetermined, the birth time is unknown` : `${r.karaka}, ${r.planet}, advancement undetermined, the birth time is unknown`
  const parts: string[] = [r.karaka, r.planet]
  if (r.advancement !== null) parts.push(`advanced ${l.advSpoken(r.advancement, r.tie)}`)
  if (r.planet === 'Ra' && m.rahuD !== null) parts.push(`${l.num('30')} degrees less its ${l.advSpoken(m.rahuD, r.tie)} in the sign, ${rahuSpoken(l, r.tie)}`)
  const next = r.next === null ? null : m.rows[r.next]!
  if (r.tie)
    parts.push(
      `tie with ${m.rows
        .filter((o) => o !== r && o.karaka === r.karaka && o.planet)
        .map((o) => o.planet)
        .join(' and ')}`,
    )
  // the margin the Margin column draws: to the next assigned row of another kāraka (a tie's last holder has one too)
  if (next && next.karaka !== r.karaka && r.advancement !== null && next.advancement !== null) parts.push(`margin to the next ${marginOf(l, r.advancement, next.advancement).spoken}`)
  else if (!next) parts.push('the least advanced, no margin')
  // JA1 within ±U (§13.3) and JA3's other schemes (§13.5): the narrow form's columns are said here too
  if (flag) parts.push(`${flag.words} within ${uSpoken(m)}: ${flagEvents(m, flag, true)}`)
  for (const a of m.alternates ?? []) parts.push(form === 'line' ? `${a.byPlanet[r.planet] ?? 'no kāraka'} in ${ALT_LINE[a.scheme]}` : `${a.byPlanet[r.planet] ?? 'no role'} in ${ALT_SPOKEN[a.scheme]}`)
  return parts.join(', ')
}

/** The kārakāṃśa in words: `D9 sign of the AK, Sa: Cp, as Narasimha Rao defines it, …` (each candidate on a tie). */
export function karakamshaSpoken(m: KlModel): string {
  if (m.day.s === 'done') return karakamshaDayWords(m.clock, m.day.v)
  if (m.day.s === 'pending') return `D9 sign of the AK, ${pendingText(DAY_LABEL)}`
  if (m.karakamshaUndetermined) return 'D9 sign of the AK: undetermined, the birth time is unknown'
  if (!m.karakamsha) return 'D9 sign of the AK: not given'
  return `D9 sign of the AK, ${m.karakamsha.candidates.map((c) => `${c.planet}: ${signAbbr(c.d9Sign, 'en')}`).join('; ')}${m.ruleId ? `, ${karakamshaRule(m.ruleId).spoken}` : ''}`
}

/**
 * The spoken list (and Copy as text; InstrumentCard renders each line through Txt): the rule with its tags, a line per
 * rank row, the kārakāṃśa, the layers' words, the checks (not run under an unknown time), Show how's step, and what the
 * drawing left out for want of room, spoken (`left`, `leftOutSpoken`; SCOPE C21). At steps 1 to 4, where the card hides the
 * kārakāṃśa row and the checks, one line says when they come (IN-karaka §5; review S11-lane r1: the list said the
 * conclusion before the drawing derived it).
 */
export function spokenLines(m: KlModel, step: number, left: readonly string[] = []): string[] {
  const lines = [m.labels.num(`Ranks by degrees advanced in the sign, ${SCHEME_SPOKEN[m.scheme]}${m.schemeUnverified ? ', unverified' : ''}`)]
  for (const r of m.rows) lines.push(rowSpoken(m, r, 'line'))
  const hidden = step > 0 && step < DERIVE_STEPS
  lines.push(hidden ? `the kārakāṃśa and the checks come at step ${m.labels.num(String(DERIVE_STEPS))}` : karakamshaSpoken(m))
  const layers = layerWords(m, true)
  if (layers) lines.push(layers)
  if (!hidden) lines.push(m.unknown && !m.checks.length ? 'checks not run: the birth time is unknown' : m.checks.map((c) => c.text).join(', '))
  if (step > 0) lines.push(howSpoken(m, step))
  const words = leftOutText(left)
  if (words) lines.push(words)
  return lines
}

/** Show how's step and its caption spoken: the spoken list's line for the step, and the note's spoken form (§4). */
const howSpoken = (m: KlModel, step: number): string => `Show how, step ${m.labels.num(String(step))} of ${m.labels.num(String(DERIVE_STEPS))}: ${deriveCaption(step, m, false)}`

/**
 * The card's note spoken (IN-karaka §4, §5): what its polite live region says, the note's words as the spoken list says
 * them (no ° ′ ″, × or −; review 1 of the S11 wave 4: the region announced the written note, `0–30° each`, `30° − d`):
 * at a Show how step the list's line for the step, at rest the layers' line, then what the drawing left out (`left`,
 * spoken, `leftOutSpoken`). Empty where the note says nothing.
 */
export function noteSpoken(m: KlModel, step: number, left: readonly string[]): string {
  return [step > 0 ? howSpoken(m, step) : layerWords(m, true), leftOutText(left)].filter(Boolean).join('. ')
}

/** How the words name a graha: its code (titles, names and the spoken list), or a mark the note's parts replace. */
type Namer = (p: PlanetId) => string
const CODE: Namer = (p) => p

/**
 * One item of the layers' words (§13.3): what it says (`state`: a series computing or failed; `u`: the ranks within ±U;
 * `ak`: a change of the AK; `near`: the nearest change; `day`: JA4's roles), in full and in its short form (an AK
 * change without `(a sign change)`, the not-examined clause of U > W as `not examined beyond it`).
 */
interface LayerItem {
  kind: 'state' | 'u' | 'ak' | 'near' | 'day'
  full: string
  short: string
}

function layerItems(m: KlModel, spoken: boolean, g: Namer): LayerItem[] {
  const items: LayerItem[] = []
  const say = (kind: LayerItem['kind'], full: string, short = full): void => {
    items.push({ kind, full, short })
  }
  const state = (s: KlSeries<unknown>, label: string): boolean => {
    if (s.s === 'pending') say('state', pendingText(label))
    else if (s.s === 'failed') say('state', `${label} could not be computed`)
    return s.s === 'done'
  }
  const n = m.labels.num
  const when = (ms: number): string => (spoken ? n(offsetSpoken(ms)) : n(offsetNote(ms)))
  const at = (ms: number): string => (spoken ? n(offsetSpoken(ms)) : atOffset(m, ms))
  const u = spoken ? uSpoken(m) : uText(m)
  if (state(m.changes, CHANGES_LABEL) && m.changes.s === 'done') {
    const c = m.changes.v
    const window = n(spoken ? `plus or minus ${spanSpoken(c.windowMs)}` : `±${WINDOW_WORDS(c.windowMs)}`)
    if (1000 * m.u.sec > c.windowMs) {
      // JA1 looked over ±W alone: a wider U says what it did not examine, and every event lies within it (§13.1); W is
      // then written as U is, so the sentence names one unit (`±120 min … ±180 min`; review 2)
      const seen = spoken ? n(uncertaintySpoken(c.windowMs / 1000)) : n(uncertaintyText(c.windowMs / 1000))
      const head = c.moved.length ? `${joinAnd(c.moved)} may change within ${seen}` : `no change within ${seen}`
      say('u', `${head}; not examined from ${seen} to the ${uSource(m)} ${u}`, `${head}; not examined beyond it`)
    } else if (m.u.sec > 0) say('u', c.moved.length ? `${joinAnd(c.moved)} may change within the ${uSource(m)} ${u}` : `ranks hold within the ${uSource(m)} ${u}`)
    // the changes of the AK that the nearest change is not, each named (review 2: a sign change that gave Sa the AK
    // 1 h 37 min before the birth was left to a diamond while the note named a later, smaller crossing)
    for (const e of c.ak) say('ak', `${akWords(e, m.names, g, true)} ${at(e.atMs)}`, `${akWords(e, m.names, g, false)} ${at(e.atMs)}`)
    // the nearest change, in words where it changes the AK (review 3: `nearest change +1 min 55 s` left Mo's taking
    // the AK unsaid while the note named Ra's return to it)
    const e = c.nearest
    if (e && movesAk(e)) say('near', `nearest change: ${akWords(e, m.names, g, true)} ${at(e.atMs)}`, `nearest change: ${akWords(e, m.names, g, false)} ${at(e.atMs)}`)
    else if (e) say('near', `nearest change ${when(e.atMs)}`)
    else if (1000 * m.u.sec <= c.windowMs) say('u', `no change within ${window}`)
  }
  if (m.ranges.s !== 'off') state(m.ranges, RANGES_LABEL)
  if (state(m.day, DAY_LABEL) && m.day.s === 'done') {
    // the roles JA4 ranks (the scheme's vacant PiK has none, so it neither holds nor changes hands; review 2)
    const ranked = m.rows.filter((r) => r.day)
    const all = ranked.filter((r) => r.planet).map((r) => r.karaka)
    const others = ranked.filter((r) => !r.planet).map((r) => r.karaka)
    say('day', others.length === 0 ? 'every kāraka holds all day' : all.length === 0 ? 'every kāraka changes hands over the birth day' : `${joinAnd(all)} ${all.length === 1 ? 'holds' : 'hold'} all day; ${joinAnd(others)} ${others.length === 1 ? 'changes' : 'change'} hands`)
  }
  return items
}

const NOTE_SEP = ' · '

/**
 * The layers' words at rest (IN-karaka §13.1, §13.3, §13.6), the grahas by their codes: the card's note in full (its
 * title where a shorter rung stands; `spoken` false: figures) and a line of the spoken list (`spoken`: durations in
 * words). Each series pending says `<series>: computing`, a failed one `<series> could not be computed`; JA1 the ranks
 * that may change within ±U (or that they hold), the changes of the AK and the nearest change; JA4 the ranks that hold
 * all day. Empty with no layer.
 */
export function layerWords(m: KlModel, spoken = false): string {
  return layerItems(m, spoken, CODE)
    .map((it) => it.full)
    .join(NOTE_SEP)
}

/** A run of the card's note: its text, and its lang where it names a graha in a tagged form (`sa-Deva`). */
export interface NotePart {
  text: string
  lang?: string
}

/** Marks a graha in the words the note's parts are cut from (a character no word holds). */
const GRAHA_MARK = '\u0001'

/**
 * The card's note at rest as a fit ladder (§13.3, review 3 of the JA layers: at 1280 the 1980 chart's note was cut): its
 * rungs from the full words to the shortest, each a run of parts, the grahas in the Graha column's form and lang (its
 * code, or its name alone in the Devanagari mode; review 3: `Sa takes AK from Ra` beside rows of शनि and राहु). A rung
 * drops, in turn, `(a sign change)`, the not-examined clause's span, the nearest change and the changes of the AK; the
 * card shows the first that fits, titled with the full words (`layerWords`).
 */
export function layerNoteRungs(m: KlModel): NotePart[][] {
  const items = layerItems(m, false, MARKED)
  const rung = (k: number): string =>
    items
      .flatMap((it) => {
        if ((k >= 3 && it.kind === 'near') || (k >= 4 && it.kind === 'ak')) return []
        const short = it.kind === 'ak' || it.kind === 'near' ? k >= 1 : it.kind === 'u' ? k >= 2 : false
        return [short ? it.short : it.full]
      })
      .join(NOTE_SEP)
  return [...new Set([0, 1, 2, 3, 4].map(rung))].filter(Boolean).map((w) => noteParts(m.labels, w))
}

/** A graha marked in the words the note's parts are cut from (`noteParts` names it in the Graha column's form). */
export const MARKED: Namer = (p) => `${GRAHA_MARK}${p}${GRAHA_MARK}`

/** Words with their grahas `MARKED` as the note's runs: each graha in the Graha column's form and lang, the rest plain. */
function noteParts(l: KlLabels, w: string): NotePart[] {
  return w.split(GRAHA_MARK).flatMap((text, i): NotePart[] => {
    if (i % 2 === 0) return text ? [{ text }] : []
    const p = text as PlanetId
    const name = l.solo ? l.name(p) : l.ab(p)
    const lang = l.solo ? l.nameLang(name) : l.abLang
    return [{ text: name, ...(lang ? { lang } : {}) }]
  })
}

/** A text's last character a figure, Latin or Devanagari (the kit's `+N` guard, SCOPE C86). */
const ENDS_IN_FIGURE = /[0-9०-९]$/u

/**
 * The card's note with what the drawing left out (SCOPE C21, C64; IN-karaka §2, §13.4): the kit's left-out ladder
 * (`leftOutRungs`: the words, `N not drawn for want of room`, `N not drawn`, `+N`) joined to the note's own rungs
 * (`own`: the layers' words, or Show how's caption), as every instrument joins them (IN-sandhi §5): the first own rung
 * with the words, then each own rung with each count, then each with `+N`, and last `+N` alone, which stands whatever
 * else gives way. `left` names its grahas `MARKED`. The own rungs as they are where nothing is left out.
 */
function leftNoteRungs(own: readonly (readonly NotePart[])[], left: readonly string[], l: KlLabels): NotePart[][] {
  const kit = leftOutRungs(left, l.num)
  if (kit.length === 0) return own.map((r) => [...r])
  const [words, ...counts] = kit
  const plus = counts.pop()!
  const join = (r: readonly NotePart[], tail: string): NotePart[] => [...r, ...noteParts(l, `${NOTE_SEP}${tail}`)]
  if (own.length === 0) return kit.map((w) => noteParts(l, w))
  // `+N` never follows a figure (SCOPE C86: `Show how · 4 of 5 · +1` reads as 5 + 1): such a rung ends with `N not drawn`
  const addend = (r: readonly NotePart[]): boolean => ENDS_IN_FIGURE.test(r.map((x) => x.text).join('').replace(/[\s·]+$/u, ''))
  return [join(own[0]!, words!), ...own.flatMap((r) => counts.map((c) => join(r, c))), ...own.filter((r) => !addend(r)).map((r) => join(r, plus)), noteParts(l, plus)]
}

/**
 * The card's note (IN-karaka §2, §4, §13.3): its fit ladder's rungs and its full words, the note's title, each joined
 * with what the drawing left out (`leftNoteRungs`; `left` written, its grahas by their codes and `MARKED`). At a Show
 * how step, the step's caption (or the step alone where the caption does not fit, the caption in the title), its
 * grahas and the left-out ones by their codes, as the title names them, so the note names each graha one way (review 2
 * of the S11 wave 3: under Devanagari labels step 4 read `Ra moves backwards` and `d 16°12′37″ of राहु` in one rung);
 * at rest the layers' words, their grahas and the left-out ones in the Graha column's form (§13.3).
 */
export function cardNote(m: KlModel, step: number, left: { codes: readonly string[]; marked: readonly string[] }): { rungs: NotePart[][]; full: string } {
  const lost = leftOutText(left.codes) ?? ''
  if (step > 0) {
    const at = `Show how · ${m.labels.num(`${step} of ${DERIVE_STEPS}`)}`
    const text = `${at}${NOTE_SEP}${deriveCaption(step, m, true)}`
    return { rungs: leftNoteRungs([[{ text }], [{ text: at }]], left.codes, m.labels), full: [text, lost].filter(Boolean).join(NOTE_SEP) }
  }
  return { rungs: leftNoteRungs(layerNoteRungs(m), left.marked, m.labels), full: [layerWords(m), lost].filter(Boolean).join(NOTE_SEP) }
}

/**
 * A change of the AK in words, told forward in time, the grahas as `g` names them: `Sa takes AK from Ra` (a sign change
 * says so where `wrap`), else the event's own words (a tie at the AK that starts or ends).
 */
function akWords(e: KarakaSwapEvent, names: readonly KarakaCode[], g: Namer = CODE, wrap = true): string {
  const gain = e.moves.filter((mv) => mv.toRank === 0).map((mv) => g(mv.graha))
  const lose = e.moves.filter((mv) => mv.fromRank === 0).map((mv) => g(mv.graha))
  if (!gain.length || !lose.length) return eventWords(e, names, g)
  return `${joinAnd(gain)} ${gain.length === 1 ? 'takes' : 'take'} ${names[0] ?? 'AK'} from ${joinAnd(lose)}${wrap && e.kind === 'wrap' ? ' (a sign change)' : ''}`
}

/** A Show how row in words (its hit target's name): the graha and what the step places it by. */
function poseSpoken(m: KlModel, step: number, x: KlParticipant): string {
  const l = m.labels
  if (step === 1) return `${x.p}, longitude ${l.lonSpoken(x.lon)}`
  const adv = m.rows.find((r) => r.planet === x.p)?.advancement ?? null
  const tied = m.rows.find((r) => r.planet === x.p)?.tie ?? false
  if (step === 4 && x.p === 'Ra' && adv !== null) return `${x.p}, ${l.advSpoken(x.degInSign, tied)} in its sign, counted ${l.num('30')} degrees less: ${l.advSpoken(adv, tied)}, ${rahuSpoken(l, tied)}`
  return `${x.p}, ${l.advSpoken(x.degInSign)} in its sign`
}

// ---------------------------------------------------------------------------------------------- the scene

/** Text ids that change with Show how's step (motion frames move or cross-fade them; the rest stay put). */
const POSE = 'p:'
export const isPoseText = (t: SceneText): boolean => t.id.startsWith(POSE)
/** A graha's tick (`rulerMark`'s, keyed by `data-id`): the key a motion frame moves it by. */
const tickOf = (mk: Mark): string | null => (mk.t === 'line' && mk.cls === 'inst-tk' && typeof mk.data?.id === 'string' ? mk.data.id : null)

/** Where the pieces of the ladder go at a size. */
export interface KlGeom {
  w: number
  h: number
  cols: KlColumns
  /** The rows' area height (28 × max(8, rows)). */
  rowsH: number
  /** The kārakāṃśa row's top and the axis line. */
  kkTop: number
  axisY: number
}

export function geometry(m: Pick<KlModel, 'rows' | 'changes' | 'day' | 'alternates'>, box: { w: number; h: number }): KlGeom {
  const rowsH = KL_ROW * Math.max(KL_MIN_ROWS, m.rows.length)
  // the layer columns from the first paint, whether their series has landed or not (IN-karaka §13.1)
  const cols = columns(box.w, { tl: m.changes.s !== 'off' || m.day.s !== 'off', alt: (m.alternates?.length ?? 0) > 0 })
  // the kārakāṃśa row directly under the last rank row; a seven-row scheme's spare 28 px lie between it and the axis
  return { w: box.w, h: box.h, cols, rowsH, kkTop: KL_HEAD + KL_ROW * m.rows.length, axisY: KL_HEAD + rowsH + KL_KK }
}

/**
 * The held areas of the series still pending (R-R; IN-karaka §13.1), each at its final size: the Changes column (JA1),
 * the plot (JA2's bands), and under an unknown time the body right of the Kāraka column (JA4). The host draws each as a
 * `PendingSeries`.
 */
export function pendingAreas(m: Pick<KlModel, 'rows' | 'changes' | 'ranges' | 'day' | 'alternates'>, g: KlGeom): { label: string; box: Box }[] {
  const out: { label: string; box: Box }[] = []
  const foot = g.axisY + KL_AXIS
  if (m.changes.s === 'pending' && g.cols.tl) out.push({ label: CHANGES_LABEL, box: { x0: g.cols.tl.x0, y0: KL_HEAD, x1: g.cols.tl.x1, y1: foot } })
  if (m.ranges.s === 'pending') out.push({ label: RANGES_LABEL, box: { x0: g.cols.f.x0, y0: KL_HEAD, x1: g.cols.f.x0 + g.cols.f.P, y1: g.kkTop } })
  if (m.day.s === 'pending') out.push({ label: DAY_LABEL, box: { x0: g.cols.gx, y0: KL_HEAD, x1: g.cols.cEnd, y1: foot } })
  return out
}

/** Show how 2's sign rows: the top of sign row s (0–12), on whole pixels, so every rule between two signs is crisp. */
export const foldTop = (g: Pick<KlGeom, 'rowsH'>, s: number): number => KL_HEAD + Math.round((g.rowsH / 12) * s)

/**
 * Show how 2's targets: the sign rows that hold a graha, a run of adjacent ones taken as one target. A sign row is
 * 28 × max(8, rows) / 12 px (18.7 with eight rows), under the 24 px a target needs: grown to 24, one row's target would
 * reach into the next, so two adjacent occupied rows are one target (37.3 px), and a row alone grows into empty ones.
 */
export function foldRuns(m: Pick<KlModel, 'participants'>): number[][] {
  const runs: number[][] = []
  for (const s of [...new Set(m.participants.map((x) => x.sign))].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1] === s - 1) last.push(s)
    else runs.push([s])
  }
  return runs
}

/**
 * The hit targets' keys at a step, in focus order (`layoutKaraka` makes the same targets): the rank rows at rest, each
 * participant's row in Show how's steps 1, 3 and 4, and each run of occupied sign rows in step 2 (by its first sign).
 */
export function hitKeys(m: Pick<KlModel, 'rows' | 'participants'>, step: number): string[] {
  if (step === 0 || step === 5) return m.rows.map((r) => `r${r.i}`)
  if (step === 2) return foldRuns(m).map((run) => `s:${run[0]}`)
  return m.participants.map((x) => `g:${x.p}`)
}

/** The graha a step's hit target names (`r<i>`, `g:<p>`, or a run's first graha in its row's order), or null. */
function grahaOfKey(m: Pick<KlModel, 'rows' | 'participants'>, key: string): PlanetId | null {
  if (key.startsWith('g:')) return (m.participants.find((x) => `g:${x.p}` === key)?.p ?? null)
  if (key.startsWith('s:')) {
    const sign = Number(key.slice(2))
    return m.participants.filter((x) => x.sign === sign).sort((a, b) => a.degInSign - b.degInSign)[0]?.p ?? null
  }
  const r = m.rows[Number(key.slice(1))]
  return r && r.planet && !r.holderUndetermined ? r.planet : null
}

/**
 * The target of the same graha at step `to` (IN-karaka §4: the roving cursor follows its graha across Show how): its
 * participant row `g:<p>`, the run `s:<first sign>` that holds its sign, or the first rank row `r<i>` that names it.
 * Null where `key` names no graha (a vacant row, an undetermined holder) or the step has no target for it.
 */
export function followKey(m: Pick<KlModel, 'rows' | 'participants'>, key: string, to: number): string | null {
  const p = grahaOfKey(m, key)
  if (p === null) return null
  if (to === 0 || to === 5) {
    const r = m.rows.find((x) => x.planet === p && !x.holderUndetermined)
    return r ? `r${r.i}` : null
  }
  const x = m.participants.find((y) => y.p === p)
  if (!x) return null
  if (to === 2) {
    const run = foldRuns(m).find((rn) => rn.includes(x.sign))
    return run ? `s:${run[0]}` : null
  }
  return `g:${p}`
}

/** A row's box, as wide as its rules. */
const rowBox = (g: KlGeom, top: number, h: number): Box => ({ x0: g.cols.l, y0: top, x1: g.cols.r, y1: top + h })
/** A row's hit target: its box less 1 px above and below, so two rows' targets never touch. */
const hitBox = (g: KlGeom, top: number, h: number): Box => ({ x0: g.cols.l, y0: top + 1, x1: g.cols.r, y1: top + h - 1 })

/**
 * The boxes of the rows a graha stands in at a step: its rank rows at rest (never a row whose holder is undetermined,
 * which names no graha); its own row, or its sign's, in Show how.
 */
export function grahaRows(m: KlModel, g: KlGeom, step: number, p: PlanetId): Box[] {
  if (step === 0 || step === 5) return m.rows.filter((r) => r.planet === p && !r.holderUndetermined).map((r) => rowBox(g, rowTop(r.i), KL_ROW))
  const i = m.participants.findIndex((x) => x.p === p)
  if (i < 0) return []
  if (step === 2) {
    const s = m.participants[i]!.sign
    return [rowBox(g, foldTop(g, s), foldTop(g, s + 1) - foldTop(g, s))]
  }
  return [rowBox(g, rowTop(i), KL_ROW)]
}

/** The scene at rest (step 0 or 5) or at Show how's step 1–4. */
export function layoutKaraka(m: KlModel, box: { w: number; h: number }, step: number, measure: MeasureFn): Scene {
  const g = geometry(m, box)
  const sb = new SceneBuilder(box.w, box.h, measure)
  sb.frame('kl', { kind: 'ruler', f: g.cols.f })
  sb.region('plot', { x0: g.cols.f.x0 - 12, y0: 0, x1: g.cols.f.x0 + g.cols.f.P + 12, y1: box.h })
  // under an unknown time no advancement is drawn before JA4 lands, so the plot has no axis then (R-K; IN-karaka §2,
  // §13.6)
  if (step !== 1 && (!m.unknown || m.day.s === 'done')) axis(sb, m, g)
  // the conclusion comes at step 5: hidden while Show how derives it (IN-karaka §4)
  if (step === 0 || step === 5) {
    if (m.day.s === 'done') dayKarakamsha(sb, m, g, m.day.v)
    else karakamshaRow(sb, m, g)
  }
  if (step === 1) stepStrip(sb, m, g)
  else if (step === 2) stepFold(sb, m, g)
  else if (step === 3 || step === 4) stepRuler(sb, m, g, step === 4)
  else if (m.day.s === 'done' || m.day.s === 'pending') dayRest(sb, m, g)
  else rest(sb, m, g)
  return sb.build()
}

/** An axis label under its tick at x (the ends anchored inward): a pose text, so a Show how step cross-fades it. */
function axisLabel(sb: SceneBuilder, m: KlModel, g: KlGeom, id: string, x: number, deg: number, end: number): void {
  sb.text({ id, x, y: g.axisY + AXIS_MAJOR + 2 + ASCENT * SMALL_PX, text: m.labels.num(`${deg}°`), size: SMALL_PX, weight: 400, cls: 'inst-tick-t', anchor: deg === 0 ? 'start' : deg === end ? 'end' : 'middle' })
}

/** The axis under the kārakāṃśa row: 0–30° on the `kl` frame, labels every 5° in the display's numerals. */
function axis(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const f = g.cols.f
  const y = g.axisY
  const minor = f.P / 30 >= MINOR_MIN_PX
  sb.line('static', [rulerX(f, 0), y], [rulerX(f, 30), y], 'inst-fr')
  for (let d = 0; d <= 30; d++) {
    const major = d % 5 === 0
    if (!major && !minor) continue
    const x = rulerX(f, d)
    sb.line('static', [x, y], [x, y + (major ? AXIS_MAJOR : AXIS_MINOR)], major ? 'inst-fr' : 'inst-fu', { frame: { name: 'kl', v: d } })
    if (major) axisLabel(sb, m, g, `p:ax${d}`, x, d, 30)
  }
  sb.count('axisTicks', minor ? 31 : 7)
}

/** The label steps of the strip's axis (Show how 1), the first whose labels all fit between their ticks. */
const STRIP_LABEL_STEPS = [30, 60, 90] as const

/**
 * Show how 1's axis: the strip's 0–360° on `kl-strip`, a tick at each sign boundary, labelled every 30° (or 60° or 90°
 * where those would not fit), so the axis never reads 0–30° under longitudes.
 */
function stripAxis(sb: SceneBuilder, m: KlModel, g: KlGeom, fs: RulerFrame): void {
  const y = g.axisY
  sb.line('static', [rulerX(fs, 0), y], [rulerX(fs, 360), y], 'inst-fr')
  // a step fits when each label, the ends anchored inward and the rest centred on their ticks, keeps 4 px from the next
  const span = (deg: number): [number, number] => {
    const x = rulerX(fs, deg)
    const w = sb.measure(m.labels.num(`${deg}°`), SMALL_PX, 400)
    return deg === 0 ? [x, x + w] : deg === 360 ? [x - w, x] : [x - w / 2, x + w / 2]
  }
  const fits = (st: number): boolean => Array.from({ length: 360 / st }, (_, i) => span(i * st)[1] + 4 <= span((i + 1) * st)[0]).every(Boolean)
  const step = STRIP_LABEL_STEPS.find(fits) ?? 90
  for (let deg = 0; deg <= 360; deg += 30) {
    const x = rulerX(fs, deg)
    sb.line('static', [x, y], [x, y + AXIS_MAJOR], 'inst-fr', { frame: { name: 'kl-strip', v: deg } })
    if (deg % step === 0) axisLabel(sb, m, g, `p:axs${deg}`, x, deg, 360)
  }
  sb.count('axisTicks', 13)
}

/** `undetermined` in the Varies mark: the text, its dotted rule 3 px under the baseline, the shared title. */
function undetermined(sb: SceneBuilder, id: string, x: number, mid: number, anchor: SceneText['anchor'], data: Record<string, string | number>): void {
  const t = sb.text({ id, x, y: baseAt(mid, ROW_PX), text: 'undetermined', size: ROW_PX, weight: 400, cls: 'kl-vy', anchor, title: UNDETERMINED_TITLE, data })
  sb.line('static', [t.box.x0, t.y + VARIES_RULE_DEPTH], [t.box.x1, t.y + VARIES_RULE_DEPTH], 'kl-vyr')
  sb.count('undetermined')
}

/** The shared arrow (the `arrowr` icon's path, SCOPE W3) at 10 px: its 16-unit box, its stroke from 3 to 13. */
const ARROW_S = 10 / 16
const ARROW_W = 10 * ARROW_S
function arrow(sb: SceneBuilder, x: number, mid: number): void {
  const at = (u: number, v: number): Pt => [x + (u - 3) * ARROW_S, mid + (v - 8) * ARROW_S]
  sb.path(
    'static',
    [
      [at(3, 8), at(13, 8)],
      [at(9.25, 4.25), at(13, 8), at(9.25, 11.75)],
    ],
    'kl-arw',
  )
}

/**
 * The Varies mark's dotted rule (`kl-vyr`, W8) under a row of texts and arrows, as the companion's underline draws it:
 * under the texts that vary, broken at each arrow, which a text decoration skips (an icon is an atomic inline), and at
 * each text that does not vary (the kārakāṃśa's `D9` and ` · `, atomic boxes on the card, and a fact that holds all
 * day, outside the card's marks), one piece per run of varying texts between two breaks (IN-karaka §13.6; review b2 of
 * the S11 green-up: the ladder's rule ran on under its arrows while the Kārakāṃśa card's broke at each; review b2r2: it
 * ran on under `D9` and ` · `).
 */
class VariesRule {
  private pieces: [number, number][] = []
  private open = false
  /** A text the mark is under: it extends the open piece, or opens one. */
  text(b: Box): void {
    const last = this.pieces[this.pieces.length - 1]
    if (this.open && last) last[1] = b.x1
    else this.pieces.push([b.x0, b.x1])
    this.open = true
  }
  /** An arrow, or a text the mark is not under: the open piece ends before it. */
  gap(): void {
    this.open = false
  }
  draw(sb: SceneBuilder, baseline: number): void {
    for (const [x0, x1] of this.pieces) sb.line('static', [x0, baseline + VARIES_RULE_DEPTH], [x1, baseline + VARIES_RULE_DEPTH], 'kl-vyr')
  }
}

/**
 * The kārakāṃśa row under the last rank row: `Kārakāṃśa  AK Sa → D9 Cp Makara`, each candidate on a tie; the arrow is
 * the shared one. One baseline, the row texts' (the label in the heads' face, the AK in the codes'); pose texts, so
 * the row fades out into Show how and back in at step 5.
 */
function karakamshaRow(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const mid = g.kkTop + KL_KK / 2
  const y = baseAt(mid, ROW_PX)
  const label = sb.text({ id: 'p:kk', x: g.cols.kx, y, text: 'Kārakāṃśa', size: HEAD_PX, weight: 500, cls: 'kl-h', lang: 'sa-Latn' })
  // on the Graha column's rail where the label leaves a word's gap before it (the wide form), else after the label
  let x = label.box.x1 + WORD_GAP <= g.cols.gx ? g.cols.gx : label.box.x1 + 8
  // while JA4 runs the row is the day ladder's held area (IN-karaka §13.6): no working-instant value
  if (m.day.s === 'pending') return
  if (m.karakamshaUndetermined) {
    undetermined(sb, 'p:kk-u', x, mid, 'start', { col: 'kk' })
    return
  }
  if (!m.karakamsha) return
  // a word space as a fixed gap: the kit measures in an SVG text, where a space alone measures 0
  const space = WORD_GAP
  const put = (id: string, text: string, weight: 400 | 500 | 600, cls: string, lang: string | undefined, data?: Record<string, string | number>): void => {
    x = sb.text({ id, x, y, text, size: ROW_PX, weight, cls, ...(lang ? { lang } : {}), ...(data ? { data } : {}) }).box.x1
  }
  const one = m.karakamsha.candidates.length === 1
  m.karakamsha.candidates.forEach((c, i) => {
    if (i > 0) {
      x += space
      put(`p:kk-sep${i}`, '·', 400, 'kl-h', undefined)
      x += space
    }
    put(`p:kk-k${i}`, m.rows[0]?.karaka ?? 'AK', 600, 'kl-k', undefined)
    x += space
    put(`p:kk-g${i}`, l.solo ? l.name(c.planet) : l.ab(c.planet), 600, 'kl-g', l.solo ? l.nameLang(l.name(c.planet)) : l.abLang)
    x += space
    arrow(sb, x, mid)
    x += ARROW_W + space
    put(`p:kk-v${i}`, 'D9', 400, 'kl-h', undefined)
    x += space
    // the sign is the kārakāṃśa's value (`data-col="kk"`, as its `undetermined` is): T-EQ reads it against the card's
    put(`p:kk-s${i}`, l.solo ? l.signName(c.d9Sign) : l.signAb(c.d9Sign), 600, 'kl-g', l.solo ? l.nameLang(l.signName(c.d9Sign)) : l.abLang, { col: 'kk' })
    if (one && !l.solo && l.signName(c.d9Sign) !== l.signAb(c.d9Sign)) {
      x += space
      put(`p:kk-n${i}`, l.signName(c.d9Sign), 400, 'kl-gn', l.nameLang(l.signName(c.d9Sign)))
    }
  })
}

/**
 * The header row's texts in the companion table's head face (11 px 500; pose texts: Show how changes them). The sign
 * column of Show how 2 is `Rāśi`, the view's word for a sign column (never `Sign`); the plot's `0–30° in sign` is a
 * ruler's caption, not a column of signs, and keeps the word (IN-karaka §2).
 */
function header(sb: SceneBuilder, m: KlModel, g: KlGeom, cols: { k?: 'Kāraka' | 'Rāśi'; g?: boolean; a?: boolean; plot?: boolean; d?: 'Margin' | 'Held'; tl?: string; alt?: boolean }): void {
  const y = baseAt(KL_HEAD / 2, HEAD_PX)
  const head = { size: HEAD_PX, weight: 500 as const, cls: 'kl-h' }
  if (cols.k) sb.text({ id: 'p:hk', x: g.cols.kx, y, text: cols.k, ...head, lang: 'sa-Latn' })
  if (cols.g) sb.text({ id: 'p:hg', x: g.cols.gx, y, text: 'Graha', ...head })
  if (cols.a && !g.cols.narrow) sb.text({ id: 'p:ha', x: g.cols.aEnd, y, text: 'Advanced', ...head, anchor: 'end' })
  if (cols.plot) sb.text({ id: 'p:hp', x: g.cols.f.x0, y, text: m.labels.num('0–30° in sign'), ...head })
  if (cols.d) sb.text({ id: 'p:hd', x: g.cols.dEnd, y, text: cols.d, ...head, anchor: 'end' })
  // the layer columns' heads, set from the first paint with their columns (IN-karaka §13.2); the Other schemes heads
  // only over their cells, at rest (§13.5)
  if (cols.tl && g.cols.tl) sb.text({ id: 'p:ht', x: g.cols.tl.x0, y, text: 'Changes', ...head, title: cols.tl })
  if (cols.alt && g.cols.alt && m.alternates)
    m.alternates.forEach((a, i) => {
      const at = g.cols.alt?.[i]
      if (at !== undefined) sb.text({ id: `p:hx${i}`, x: at, y, text: m.labels.num(ALT_HEAD[a.scheme]), ...head, ...langOfText(hasIastMark(ALT_HEAD[a.scheme]) ? 'sa-Latn' : undefined), title: `The role each graha holds under ${ALT_SPOKEN[a.scheme]}.` })
    })
}

/** The head rule (`--line`, the companion's) and a faint rule under each of `n` rows, row `i`'s top at `top(i)`. */
function rules(sb: SceneBuilder, g: KlGeom, top: (i: number) => number, n: number): void {
  sb.line('static', [g.cols.l, KL_HEAD], [g.cols.r, KL_HEAD], 'kl-hr')
  for (let i = 1; i <= n; i++) sb.line('static', [g.cols.l, top(i)], [g.cols.r, top(i)], 'kl-rr')
}

/**
 * Where the graha names start: the Graha column's edge, the widest abbreviation of the label script and a word's gap,
 * so every name stands on one rail as in the companion table (IN-karaka §1).
 */
function nameRail(sb: SceneBuilder, l: KlLabels, g: KlGeom): number {
  return g.cols.gx + Math.max(...PLANET_IDS.map((p) => sb.measure(l.ab(p), ROW_PX, 600))) + WORD_GAP
}

/** A graha in the Graha column: its abbreviation and name (wide), its abbreviation (narrow), its name alone (Devanagari). */
function grahaLabel(sb: SceneBuilder, m: KlModel, g: KlGeom, p: PlanetId, mid: number, data: Record<string, string | number>): void {
  const l = m.labels
  const y = baseAt(mid, ROW_PX)
  if (l.solo) {
    sb.text({ id: `p:g:${p}`, x: g.cols.gx, y, text: l.name(p), size: ROW_PX, weight: 600, cls: 'kl-g', ...langOfText(l.nameLang(l.name(p))), data: { col: 'g', ...data } })
    return
  }
  const ab = sb.text({ id: `p:g:${p}`, x: g.cols.gx, y, text: l.ab(p), size: ROW_PX, weight: 600, cls: 'kl-g', ...langOfText(l.abLang), data: { col: 'g', ...data } })
  if (!g.cols.narrow && l.name(p) !== l.ab(p)) sb.text({ id: `p:gn:${p}`, x: Math.max(nameRail(sb, l, g), ab.box.x1 + WORD_GAP), y, text: l.name(p), size: ROW_PX, weight: 400, cls: 'kl-gn', ...langOfText(l.nameLang(l.name(p))) })
}

/**
 * The drawing at rest: the rank rows, ticks, margin staircase, Margin column and Rāhu's construction, and on a known
 * birth time the layers that have landed (IN-karaka §13): JA3's Other schemes column, JA2's ±U bands, the dotted margin
 * steps and the magnifier, JA1's Margin words and Changes column.
 */
function rest(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const f = g.cols.f
  const changes = m.changes.s === 'done' ? m.changes.v : null
  const ranges = m.ranges.s === 'done' ? m.ranges.v : null
  // under an unknown time the plot and the Margin column hold nothing: no heads, one note (IN-karaka §2)
  header(sb, m, g, { k: 'Kāraka', g: true, a: true, plot: !m.unknown, alt: true, ...(m.unknown ? {} : { d: 'Margin' as const }), ...(m.changes.s !== 'off' ? { tl: changesHeadTitle(m) } : {}) })
  rules(sb, g, rowTop, m.rows.length)
  if (m.unknown) unknownNote(sb, g)
  // the insets first: Rāhu's labels make room for one over his row, and his line breaks around it (§13.4)
  const mags = magnifiers(m, g).drawn
  const ra = rahuAt(m, g, 0)
  for (const r of m.rows) {
    const top = rowTop(r.i)
    const mid = top + KL_ROW / 2
    // a holder the engine leaves undetermined is named nowhere in the row, its data included (IN-karaka §5)
    const data = { k: r.karaka, p: r.holderUndetermined ? '' : (r.planet ?? ''), row: r.i }
    sb.text({ id: `p:k:${r.i}`, x: g.cols.kx, y: baseAt(mid, ROW_PX), text: r.karaka, size: ROW_PX, weight: 600, cls: 'kl-k', data: { col: 'k', ...data } })
    altCells(sb, m, g, r, mid, data)
    if (!r.planet) {
      vacant(sb, g, r, mid, data)
      // a vacancy that lasts only as long as a tie within ±U says so (§13.3)
      const vf = changes?.flags.get(r.i)
      if (vf) flagCell(sb, m, g, r, vf, null, mid, data)
      else if (!m.unknown) noMargin(sb, g, r, mid, NO_MARGIN_VACANT, data)
      continue
    }
    if (r.holderUndetermined) undetermined(sb, `p:gu:${r.i}`, g.cols.gx, mid, 'start', { col: 'g', ...data })
    else grahaLabel(sb, m, g, r.planet, mid, data)
    if (m.unknown) {
      // R-K before JA4: no tick, no margin; each advancement undetermined in the Varies mark (the narrow form has no
      // Advanced column: there the plot's start holds it, beside a holder that is named)
      if (!g.cols.narrow) undetermined(sb, `p:a:${r.i}`, g.cols.aEnd, mid, 'end', { col: 'adv', ...data })
      else if (!r.holderUndetermined) undetermined(sb, `p:a:${r.i}`, f.x0, mid, 'start', { col: 'adv', ...data })
      continue
    }
    if (r.advancement === null) continue
    if (!g.cols.narrow) sb.text({ id: `p:a:${r.planet}`, x: g.cols.aEnd, y: baseAt(mid, ROW_PX), text: l.adv(r.advancement, r.tie), size: ROW_PX, weight: 400, cls: 'kl-av', anchor: 'end', data: { col: 'adv', ...data } })
    // JA2's ±U band under the tick (§13.4); Rāhu's construction keeps its labels clear of his
    if (ranges) bands(sb, f, 'kl', r.planet, ranges.byPlanet[r.planet] ?? NO_RANGE, top, r.advancement)
    if (r.planet === 'Ra' && ra) rahu(sb, m, f, ra, top, insetsOver(mags, r.i))
    rulerMark(sb, 'kl', f, r.advancement, null, top + TICK_TOP, top + TICK_BOTTOM, r.planet)
    const n = r.next === null ? null : m.rows[r.next]!
    if (!n) noMargin(sb, g, r, mid, NO_MARGIN_LAST, data)
    if (!n || n.advancement === null) continue
    const x0 = rulerX(f, r.advancement)
    const x1 = rulerX(f, n.advancement)
    const yb = top + KL_ROW
    const yn = rowTop(n.i) + TICK_TOP
    const flag = changes?.flags.get(r.i)
    // a rank boundary that may move within ±U is dotted in --caution once JA2 has landed, from the tick to the rule of
    // the lowest boundary an event crosses, the rest of the step solid (§13.4: a vacant role's boundary below it holds)
    const last = flag && ranges?.vary.has(r.i) ? flag.bounds[flag.bounds.length - 1] : undefined
    const lastRow = last === undefined ? undefined : changes?.bounds[last]?.row
    const split = last === undefined || lastRow === undefined || last === m.names.indexOf(n.karaka) - 1 ? null : rowTop(lastRow) + KL_ROW
    const step: Pt[] = [
      [x0, top + TICK_BOTTOM],
      [x0, yb],
      [x1, yb],
      ...(split !== null && split > yb ? ([[x1, split]] as Pt[]) : []),
    ]
    if (last === undefined) sb.path('static', [[...step, [x1, yn]]], 'kl-mg')
    else if (split === null) sb.path('static', [[...step, [x1, yn]]], 'kl-mg kl-vary')
    else {
      sb.path('static', [step], 'kl-mg kl-vary')
      sb.path(
        'static',
        [
          [
            [x1, Math.max(yb, split)],
            [x1, yn],
          ],
        ],
        'kl-mg',
      )
    }
    sb.count('margins')
    const tie = n.karaka === r.karaka
    const margin = marginOf(l, r.advancement, n.advancement)
    // JA1: a margin that may change within ±U says so in words, in --caution, its figure in the title (§13.3)
    if (flag) flagCell(sb, m, g, r, flag, margin, mid, data)
    else {
      const title = tie ? m.tieNotes[r.karaka] : margin.title
      sb.text({ id: `p:d:${r.i}`, x: g.cols.dEnd, y: baseAt(mid, ROW_PX), text: tie ? 'tie' : margin.text, size: ROW_PX, weight: 400, cls: tie ? 'kl-dl kl-tie' : 'kl-dl', anchor: 'end', ...(title ? { title } : {}), data: { col: 'd', ...data } })
    }
  }
  const evHits = changes ? timeLine(sb, m, g, changes) : []
  for (const o of mags) magnifier(sb, m, o.mg, o.flag, o.frame)
  // a row's target names its graha only where the row does: none for a vacant role or an undetermined holder
  for (const r of m.rows) sb.hit(`r${r.i}`, hitBox(g, rowTop(r.i), KL_ROW), rowSpoken(m, r), { k: r.karaka, p: r.holderUndetermined ? '' : (r.planet ?? '') })
  // the change marks' targets over the rows' (§13.3: each mark names its events on hover, its words the target's title)
  for (const h of evHits) evHit(sb, h)
}

/**
 * A flagged Margin cell (§13.3): its words in --caution, titled with the events and what they stand in for. A tie's
 * keeps its `tie` (review 3 of the JA layers: `may change` in its place left the drawing with no tie mark while the
 * table tagged the role `tie`), inked --caution, the events in its title.
 */
function flagCell(sb: SceneBuilder, m: KlModel, g: KlGeom, r: KlRow, flag: KlFlag, margin: { text: string; title?: string } | null, mid: number, data: Record<string, string | number>): void {
  const tie = flag.of === 'tie'
  sb.text({ id: `p:d:${r.i}`, x: g.cols.dEnd, y: baseAt(mid, ROW_PX), text: tie ? 'tie' : flag.words, size: ROW_PX, weight: 400, cls: tie ? 'kl-dl kl-tie kl-cau' : 'kl-dl kl-cau', anchor: 'end', title: flagTitle(m, flag, r, margin), data: { col: 'd', ...data } })
  sb.count('flags')
}

/** Why a Margin cell is empty (W15: `—` with its reason; Latin letters only, an SVG title). */
const NO_MARGIN_LAST = 'The least advanced: no rank below it to measure a margin to.'
const NO_MARGIN_VACANT = 'A vacant role has no advancement, so no margin.'

/** `—` in a row's Margin cell, titled with why it is empty. */
function noMargin(sb: SceneBuilder, g: KlGeom, r: KlRow, mid: number, title: string, data: Record<string, string | number>): void {
  sb.text({ id: `p:d:${r.i}`, x: g.cols.dEnd, y: baseAt(mid, ROW_PX), text: '—', size: ROW_PX, weight: 400, cls: 'kl-dl kl-none', anchor: 'end', title, data: { col: 'd', ...data } })
}

/**
 * The note under an unknown time, where the axis would stand: centred on the plot, and kept inside the content where
 * the narrow form's plot is narrower than it (the Graha and Margin columns are empty in that band).
 */
export const UNKNOWN_NOTE = 'Birth time unknown: no advancement is drawn'
function unknownNote(sb: SceneBuilder, g: KlGeom): void {
  const f = g.cols.f
  const w = sb.measure(UNKNOWN_NOTE, ROW_PX, 400)
  const x = Math.min(Math.max(f.x0 + f.P / 2, g.cols.kx + w / 2), g.cols.dEnd - w / 2)
  sb.text({ id: 'p:un', x, y: baseAt(g.axisY + KL_AXIS / 2, ROW_PX), text: UNKNOWN_NOTE, size: ROW_PX, weight: 400, cls: 'kl-note', anchor: 'middle' })
}

/**
 * A vacant role's row (IN-karaka §2): the companion's wording in its short form (W17: `vacant: use sthira kāraka`,
 * `vacant: not in this scheme`; jaiminiView), a text per word (an IAST word tagged), from the Graha column over the
 * Advanced column (a vacant row has no figure there), where the words end 4 px or more before the plot; else `vacant`
 * alone (the narrow form), the row's name saying the rest.
 */
function vacant(sb: SceneBuilder, g: KlGeom, r: KlRow, mid: number, data: Record<string, string | number>): void {
  const y = baseAt(mid, ROW_PX)
  const words = (r.schemeVacant ? KARAKA_VACANT_NO_PITRI_SHORT : KARAKA_VACANT_TIE_SHORT).split(' ')
  const end = words.reduce((x, w, n) => x + (n ? WORD_GAP : 0) + sb.measure(w, ROW_PX, 400), g.cols.gx)
  if (end > g.cols.f.x0 - 4) {
    sb.text({ id: `p:v:${r.i}`, x: g.cols.gx, y, text: 'vacant', size: ROW_PX, weight: 400, cls: 'kl-vac', data: { col: 'g', ...data } })
    return
  }
  let x = g.cols.gx - WORD_GAP
  words.forEach((w, n) => {
    const id = n ? `p:v${n + 1}:${r.i}` : `p:v:${r.i}`
    x = sb.text({ id, x: x + WORD_GAP, y, text: w, size: ROW_PX, weight: 400, cls: 'kl-vac', ...langOfText(hasIastMark(w) ? 'sa-Latn' : undefined), data: n ? data : { col: 'g', ...data } }).box.x1
  })
}

/**
 * Rāhu's construction in its row: an open circle at its degree in the sign d (frame-tagged), a dashed line at the
 * row's middle to its tick at the engine's advancement, with `d <deg>` beside the circle and `30° − d` beside the tick.
 * Each label stands inside the span between them where the span holds it at its own mark's end (the line broken 3 px
 * about it), else outside it, `d` beyond the circle and `30° − d` beyond the tick, else inside the span past an inset
 * at its own end; then `d` is written to the minute, then `d` is not drawn, then neither (`30° − d` is the one kept longer). A label not drawn is
 * listed in the card's note (SCOPE C21, `leftOut`). Every label keeps CONS_GAP clear of the circle and the tick,
 * MAG_CLEAR of a magnifier inset over the row, and inside the plot. d is written in the rule of Rāhu's advancement (`tied`: a tied role's). Where his ±U band is drawn
 * (`band`, IN-karaka §13.4), the span ends CONS_GAP clear of the band rather than the tick.
 */
interface RahuCons {
  /** The circle's centre at d. */
  xc: number
  /** The free span between the circle and the tick (or his band), CONS_GAP clear of each. */
  lo: number
  hi: number
  /** The labels drawn, each inside the span (`inside`, which breaks the line) or beyond its own end of it. */
  placed: { id: 'p:rd' | 'p:rr'; text: string; x0: number; x1: number; inside: boolean }[]
  /** d to the second where the label writes it to the minute (it did not fit), else null. */
  dFull: string | null
}

/** Rāhu's construction as a step draws it (IN-karaka §2): d, his advancement, whether his role is tied, his drawn ±U band. */
interface RahuAt {
  d: number
  adv: number
  tied: boolean
  band: { xa: number; xb: number } | null
}

/**
 * Rāhu's construction at a step, or null where the step draws none: at rest (and step 5) in his rank row under a known
 * birth time, his band the drawn extent of his ±U intervals; at step 4 in his participant's row, at its degree in the
 * sign, with no band.
 */
function rahuAt(m: KlModel, g: KlGeom, step: number): RahuAt | null {
  const ra = m.rows.find((r) => r.planet === 'Ra')
  if (!ra || ra.advancement === null) return null
  if (step === 4) {
    const x = m.participants.find((q) => q.p === 'Ra')
    return x ? { d: x.degInSign, adv: ra.advancement, tied: ra.tie, band: null } : null
  }
  if ((step !== 0 && step !== 5) || m.unknown || m.rahuD === null || m.day.s === 'done' || m.day.s === 'pending') return null
  const ranges = m.ranges.s === 'done' ? m.ranges.v : null
  return { d: m.rahuD, adv: ra.advancement, tied: ra.tie, band: ranges ? bandExtent(g.cols.f, ranges.byPlanet.Ra?.intervals ?? []) : null }
}

/** Where a label of Rāhu's construction goes: inside the span (at its own end) or beyond its own mark. */
type ConsSlot = 'in' | 'out'
const CONS_SLOTS: readonly ConsSlot[] = ['in', 'out']
/** The passes over the slots: a label inside at its own end first, then moved past a magnifier inset there. */
const CONS_PAST: readonly boolean[] = [false, true]
/** The slots tried for (`d`, `30° − d`) with both drawn, in order: inside first, `d` (the longer) the first moved out. */
const CONS_BOTH: readonly (readonly [ConsSlot, ConsSlot])[] = [
  ['in', 'in'],
  ['out', 'in'],
  ['in', 'out'],
  ['out', 'out'],
]

/**
 * Rāhu's construction in his row (IN-karaka §2), laid out about the magnifier insets drawn over the row (`insets`, their
 * x-extents; §13.4: an inset keeps clear of his circle alone, and his labels make room for it).
 */
function rahuCons(m: KlModel, f: RulerFrame, at: RahuAt, measure: MeasureFn, insets: readonly (readonly [number, number])[] = []): RahuCons {
  const { d, adv, tied, band } = at
  const xc = rulerX(f, d)
  const xt = rulerX(f, adv)
  const circleLeft = xc <= xt
  const tickLo = Math.min(xt - TICK_HALF, band ? band.xa : Infinity)
  const tickHi = Math.max(xt + TICK_HALF, band ? band.xb : -Infinity)
  const lo = circleLeft ? xc + RAHU_R + CONS_GAP : tickHi + CONS_GAP
  const hi = circleLeft ? tickLo - CONS_GAP : xc - RAHU_R - CONS_GAP
  const room = hi - lo
  // the construction's outer ends: a circle within a tick's width of the tick stands out past it
  const outLo = Math.min(xc - RAHU_R, tickLo)
  const outHi = Math.max(xc + RAHU_R, tickHi)
  const full = m.labels.adv(d, tied)
  const dForms = [`d ${full}`, `d ${m.labels.delta(d)}`]
  const rText = m.labels.num('30° − d')
  const rw = measure(rText, SMALL_PX, 400)
  // what a label keeps clear of: the circle and the tick (with his band) by CONS_GAP, each inset by MAG_CLEAR, and the
  // plot's ends
  const keep: [number, number, number][] = [[xc - RAHU_R, xc + RAHU_R, CONS_GAP], [tickLo, tickHi, CONS_GAP], ...insets.map(([a, b]): [number, number, number] => [a, b, MAG_CLEAR])]
  const free = ([x0, x1]: [number, number]): boolean => x0 >= f.x0 - 1e-9 && x1 <= f.x0 + f.P + 1e-9 && !keep.some(([a, b, gap]) => a < x1 + gap - 1e-9 && b > x0 - gap + 1e-9)
  // a box inside the span from its own end (`up`: the span's low end, moving up), moved past each inset it meets where
  // `past` (tried only after every slot at its own end and beyond its own mark: review 2's fix run found `30° − d` set
  // past the inset 128 px from his tick and 6 px from the circle, with room beyond the tick)
  const slid = (box: [number, number], up: boolean, past: boolean): [number, number] => {
    if (!past) return box
    let [x0, x1] = box
    for (const [a, b] of [...insets].sort((u, v) => (up ? u[0] - v[0] : v[1] - u[1])))
      if (a < x1 + MAG_CLEAR && b > x0 - MAG_CLEAR) [x0, x1] = up ? [b + MAG_CLEAR, b + MAG_CLEAR + x1 - x0] : [a - MAG_CLEAR - (x1 - x0), a - MAG_CLEAR]
    return [x0, x1]
  }
  // each label's box in a slot: inside, at its own end of the span (`past`: past an inset there); outside, CONS_GAP
  // beyond the construction's end on its own mark's side (d beyond the circle, `30° − d` beyond the tick)
  const dBox = (w: number, s: ConsSlot, past: boolean): [number, number] => {
    if (s === 'in') return circleLeft ? slid([lo, lo + w], true, past) : slid([hi - w, hi], false, past)
    return circleLeft ? [outLo - CONS_GAP - w, outLo - CONS_GAP] : [outHi + CONS_GAP, outHi + CONS_GAP + w]
  }
  const rBox = (s: ConsSlot, past: boolean): [number, number] => {
    if (s === 'in') return circleLeft ? slid([hi - rw, hi], false, past) : slid([lo, lo + rw], true, past)
    return circleLeft ? [outHi + CONS_GAP, outHi + CONS_GAP + rw] : [outLo - CONS_GAP - rw, outLo - CONS_GAP]
  }
  // the span holds the labels set inside it, within it, with CONS_MIN_LINE of line between them (or between one and the
  // far end), the line CONS_GAP clear of each
  const within = ([x0, x1]: [number, number]): boolean => x0 >= lo - 1e-9 && x1 <= hi + 1e-9
  const inside = (boxes: readonly [number, number][]): boolean => {
    const [a, b] = [...boxes].sort((u, v) => u[0] - v[0])
    if (!a) return true
    return boxes.every(within) && room >= boxes.reduce((t, [x0, x1]) => t + x1 - x0 + CONS_GAP, 0) + CONS_MIN_LINE && (!b || b[0] - a[1] >= 2 * CONS_GAP + CONS_MIN_LINE - 1e-9)
  }
  const label = (id: 'p:rd' | 'p:rr', text: string, box: [number, number], s: ConsSlot): RahuCons['placed'][number] => ({ id, text, x0: box[0], x1: box[1], inside: s === 'in' })
  const laid = (placed: RahuCons['placed'], dText: string | null = null): RahuCons => ({ xc, lo, hi, placed, dFull: dText !== null && dText !== dForms[0] ? full : null })
  // d to the second, else to the minute (its full figure in the titles), with `30° − d`, each inside the span at its
  // own end before beyond its own mark, and past an inset only after both; then `30° − d` alone (the one kept longer);
  // then d alone; then neither (IN-karaka §2)
  for (const dText of dForms) {
    const dw = measure(dText, SMALL_PX, 400)
    for (const past of CONS_PAST)
      for (const [ds, rs] of CONS_BOTH) {
        const [db, rb] = [dBox(dw, ds, past), rBox(rs, past)]
        if (inside([...(ds === 'in' ? [db] : []), ...(rs === 'in' ? [rb] : [])]) && free(db) && free(rb)) return laid([label('p:rr', rText, rb, rs), label('p:rd', dText, db, ds)], dText)
      }
  }
  for (const past of CONS_PAST)
    for (const rs of CONS_SLOTS) {
      const rb = rBox(rs, past)
      if (inside(rs === 'in' ? [rb] : []) && free(rb)) return laid([label('p:rr', rText, rb, rs)])
    }
  for (const dText of dForms) {
    const dw = measure(dText, SMALL_PX, 400)
    for (const past of CONS_PAST)
      for (const ds of CONS_SLOTS) {
        const db = dBox(dw, ds, past)
        if (inside(ds === 'in' ? [db] : []) && free(db)) return laid([label('p:rd', dText, db, ds)], dText)
      }
  }
  return laid([])
}

/**
 * Rāhu's construction labels left out of a layout (SCOPE C21), Rāhu as `g` names him: written (`d 10°25′16″ of Ra`,
 * `30° − d of Ra`) and spoken (`d 10 degrees 25 minutes 16 seconds of Ra`, `30 degrees less d of Ra`; IN-karaka §5).
 */
function rahuLeft(m: KlModel, at: RahuAt, c: RahuCons, g: Namer): LeftItem[] {
  const has = (id: string): boolean => c.placed.some((p) => p.id === id)
  const l = m.labels
  return [
    ...(has('p:rd') ? [] : [{ text: `d ${l.adv(at.d, at.tied)} of ${g('Ra')}`, spoken: `d ${l.advSpoken(at.d, at.tied)} of ${g('Ra')}` }]),
    ...(has('p:rr') ? [] : [{ text: `${l.num('30° − d')} of ${g('Ra')}`, spoken: `${l.num('30')} degrees less d of ${g('Ra')}` }]),
  ]
}

function rahu(sb: SceneBuilder, m: KlModel, f: RulerFrame, at: RahuAt, top: number, insets: readonly (readonly [number, number])[] = []): void {
  const mid = top + KL_ROW / 2
  const c = rahuCons(m, f, at, sb.measure, insets)
  const { xc, lo, hi, placed, dFull } = c
  // the line: the span less each label inside it, and an inset over the row where it stands in the span, CONS_GAP on its
  // line side (one beyond the tick or the circle breaks nothing: review 3 of the JA layers, rerun, found the line drawn
  // on through the tick to an inset 12 px past it); a label beyond the span breaks nothing either
  const pieces: Pt[][] = []
  let a = lo
  for (const [x0, x1] of [...placed.filter((p) => p.inside).map((p): [number, number] => [p.x0, p.x1]), ...insets.filter(([x0, x1]) => x0 < hi && x1 > lo)].sort((u, v) => u[0] - v[0])) {
    if (x0 - CONS_GAP - a > 0.5)
      pieces.push([
        [a, mid],
        [x0 - CONS_GAP, mid],
      ])
    a = Math.max(a, x1 + CONS_GAP)
  }
  if (hi - a > 0.5)
    pieces.push([
      [a, mid],
      [hi, mid],
    ])
  // both figures carry the convention by which they need not sum to 30°, in the rule they are written in (IN-karaka §2);
  // the circle and the line carry d to the second, and the line what was left out (SCOPE C21); `30° − d` drawn without
  // d says d to the second first, as d is written nowhere in the drawing
  const conv = rahuConvention(m.labels.fmt(at.tied))
  const convention = `Each figure is ${conv.rule} as computed: Ra’s advancement is ${m.labels.num('30° − d')} at full precision, then ${conv.verb}, so it and d as written ${conv.sum}.`
  const dIs = `d is ${m.labels.adv(at.d, at.tied)}, Ra’s degree in its sign. ${convention}`
  const left = leftOutText(rahuLeft(m, at, c, CODE).map((x) => x.text))
  sb.path('static', pieces, 'kl-cons', { title: left ? `${dIs} ${left}.` : dIs })
  const dDrawn = placed.some((p) => p.id === 'p:rd')
  const title = `${dFull !== null ? `d is ${dFull}, written beside the circle to the minute. ` : dDrawn ? '' : `d is ${m.labels.adv(at.d, at.tied)}, not drawn for want of room. `}${convention}`
  for (const p of placed) sb.text({ id: p.id, x: p.x0, y: baseAt(mid, SMALL_PX), text: p.text, size: SMALL_PX, weight: 400, cls: CONS_TEXT, region: 'plot', title })
  sb.circle('static', xc, mid, RAHU_R, 'kl-ra', { stroked: true, frame: { name: 'kl', v: at.d }, title: dIs })
  sb.count('rahu')
}

/** A text's `lang` field, where it has one. */
function langOfText(lang: string | undefined): { lang?: string } {
  return lang ? { lang } : {}
}

/** The lang of a sign or graha list in the step's own form (abbreviations, or names alone in Devanagari). */
function formLang(l: KlLabels, text: string): { lang?: string } {
  return langOfText(l.solo ? l.nameLang(text) : l.abLang)
}

/** The kāraka a graha holds ('' for none). */
const karakaOf = (m: KlModel, p: PlanetId): string => m.rows.find((r) => r.planet === p)?.karaka ?? ''

/**
 * A graha label's data at a Show how step: the keys it carries at rest, in their order (its role, as its target's; the
 * graha; the row it stands in), so React keeps the node's attributes as a cold mount lists them (IN-karaka §4).
 */
const stepData = (m: KlModel, p: PlanetId, row: number): Record<string, string | number> => ({ k: karakaOf(m, p), p, row })

/** Show how 1: each graha in its row at its longitude on a 0–360° strip (frame `kl-strip`), the signs in the header. */
function stepStrip(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const fs: RulerFrame = { x0: g.cols.f.x0, P: g.cols.f.P / 12 }
  sb.frame('kl-strip', { kind: 'ruler', f: fs })
  stripAxis(sb, m, g, fs)
  header(sb, m, g, { g: true })
  rules(sb, g, rowTop, m.participants.length)
  const seg = g.cols.f.P / 12
  const signText = (s: number): string => (l.solo ? l.signName(s) : l.signAb(s))
  const fits = Array.from({ length: 12 }, (_, s) => sb.measure(signText(s), SMALL_PX, 400) <= seg - 4).every(Boolean)
  const bottom = rowTop(m.participants.length)
  for (let s = 0; s <= 12; s++) {
    const x = rulerX(fs, 30 * s)
    sb.line('static', [x, KL_HEAD - 6], [x, bottom], 'kl-gd', { frame: { name: 'kl-strip', v: 30 * s } })
    // on the heads' baseline (one header row)
    if (s < 12 && fits) sb.text({ id: `p:ss:${s}`, x: x + seg / 2, y: baseAt(KL_HEAD / 2, HEAD_PX), text: signText(s), size: SMALL_PX, weight: 400, cls: 'kl-h', anchor: 'middle', ...formLang(l, signText(s)) })
  }
  m.participants.forEach((x, i) => {
    const top = rowTop(i)
    grahaLabel(sb, m, g, x.p, top + KL_ROW / 2, stepData(m, x.p, i))
    rulerMark(sb, 'kl-strip', fs, x.lon, null, top + TICK_TOP, top + TICK_BOTTOM, x.p)
    sb.hit(`g:${x.p}`, hitBox(g, top, KL_ROW), poseSpoken(m, 1, x), { p: x.p, k: karakaOf(m, x.p) })
  })
}

/** Show how 2: ticks of one sign row closer than this (px) take lanes, so each graha keeps a tick of its own. */
const FOLD_MIN_SEP = 3
/**
 * A fold row's ticks stand this far inside the row, and lanes this far apart: 3 px, so two lanes read as two marks,
 * not one broken stroke; a run too many for that in the row's height keeps 2 px lanes and narrows its gaps.
 */
const FOLD_INSET = 3
const FOLD_LANE_GAP = 3
const FOLD_LANE_MIN = 2

/** The lanes of a run of `of` ticks in a fold row `h` high: each lane's height and the gap between two. */
export function foldLaneSize(h: number, of: number): { laneH: number; gap: number } {
  const room = h - 2 * FOLD_INSET
  const gap = of > 1 ? Math.max(0, Math.min(FOLD_LANE_GAP, (room - of * FOLD_LANE_MIN) / (of - 1))) : 0
  return { laneH: (room - (of - 1) * gap) / of, gap }
}

/**
 * The lanes of a fold row's ticks (in degree order, their x given): each run of ticks less than FOLD_MIN_SEP apart
 * shares the row's height in equal lanes, from the top in degree order; a tick alone has the whole height. Returns each
 * tick's lane and its run's lane count.
 */
export function foldLanes(xs: readonly number[]): { lane: number; of: number }[] {
  const out: { lane: number; of: number }[] = []
  let start = 0
  for (let i = 1; i <= xs.length; i++) {
    if (i < xs.length && xs[i]! - xs[i - 1]! < FOLD_MIN_SEP) continue
    for (let j = start; j < i; j++) out.push({ lane: j - start, of: i - start })
    start = i
  }
  return out
}

/**
 * A fold row's graha list (IN-karaka §4): every code (or name) where they fit `room`, else the first ones that fit and
 * `+n` for the rest, at least `+<all>`; the list is never dropped. `title` is the whole list where it is shortened.
 */
export function foldList(names: readonly string[], room: number, width: (t: string) => number, num: (s: string) => string): { text: string; title?: string } {
  const all = names.join(' ')
  if (width(all) <= room) return { text: all }
  for (let k = names.length - 1; k >= 1; k--) {
    const text = `${names.slice(0, k).join(' ')} ${num(`+${names.length - k}`)}`
    if (width(text) <= room) return { text, title: all }
  }
  return { text: num(`+${names.length}`), title: all }
}

/** Show how 2: twelve sign rows, each graha at its degree in the sign in the row of its D1 sign. */
function stepFold(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  header(sb, m, g, { k: 'Rāśi', g: true, plot: true })
  rules(sb, g, (s) => foldTop(g, s), 12)
  const listRoom = (g.cols.narrow ? g.cols.f.x0 - 8 : g.cols.aEnd) - g.cols.gx
  for (let s = 0; s < 12; s++) {
    const top = foldTop(g, s)
    const h = foldTop(g, s + 1) - top
    const mid = top + h / 2
    const signText = l.solo ? l.signName(s) : l.signAb(s)
    if (sb.measure(signText, SMALL_PX, 400) <= g.cols.gx - g.cols.kx - 4) sb.text({ id: `p:fs:${s}`, x: g.cols.kx, y: baseAt(mid, SMALL_PX), text: signText, size: SMALL_PX, weight: 400, cls: 'kl-h', ...formLang(l, signText) })
    const here = m.participants.filter((x) => x.sign === s).sort((a, b) => a.degInSign - b.degInSign)
    if (!here.length) continue
    const names = here.map((x) => (l.solo ? l.name(x.p) : l.ab(x.p)))
    const list = foldList(names, listRoom, (t) => sb.measure(t, SMALL_PX, 600), l.num)
    sb.text({ id: `p:fg:${s}`, x: g.cols.gx, y: baseAt(mid, SMALL_PX), text: list.text, size: SMALL_PX, weight: 600, cls: 'kl-g', ...formLang(l, names.join(' ')), ...(list.title ? { title: list.title } : {}) })
    const xs = here.map((x) => rulerX(g.cols.f, x.degInSign))
    const lanes = foldLanes(xs)
    here.forEach((x, i) => {
      const { lane, of } = lanes[i]!
      const { laneH, gap } = foldLaneSize(h, of)
      const y0 = top + FOLD_INSET + lane * (laneH + gap)
      rulerMark(sb, 'kl', g.cols.f, x.degInSign, null, y0, y0 + laneH, x.p)
    })
  }
  for (const run of foldRuns(m)) {
    const first = run[0]!
    const said = run.map((s) => `${signAbbr(s, 'en')}: ${m.participants.filter((x) => x.sign === s).sort((a, b) => a.degInSign - b.degInSign).map((x) => poseSpoken(m, 2, x)).join('; ')}`)
    // grown to the least target inside the twelve sign rows: about its run, but at Ar down and at Pi up, so it never
    // reaches over the head rule or past the last row (IN-karaka §4; review S11-lane r1). The grown box is the pointer's
    // alone: the focus ring is the run's own box, so it never crosses a neighbouring sign's label (review b2 of the S11
    // green-up: Pi's ring ran through `Aq`, Ar's through `Ta`)
    const b = hitBox(g, foldTop(g, first), foldTop(g, first + run.length) - foldTop(g, first))
    const h = Math.max(MIN_TARGET_PX, b.y1 - b.y0)
    const y0 = Math.min(Math.max(b.y0 - (h - (b.y1 - b.y0)) / 2, foldTop(g, 0) + 1), foldTop(g, 12) - 1 - h)
    const ring = piecesD(
      [
        [
          [b.x0, b.y0],
          [b.x1, b.y0],
          [b.x1, b.y1],
          [b.x0, b.y1],
        ],
      ],
      true,
    )
    sb.hitOutlined(`s:${first}`, { ...b, y0, y1: y0 + h }, ring, said.join('. '), { s: first })
  }
}

/** Show how 3 and 4: each graha in its own row on one 0–30° ruler; at 4 Rāhu stands at the engine's advancement. */
function stepRuler(sb: SceneBuilder, m: KlModel, g: KlGeom, reflected: boolean): void {
  header(sb, m, g, { g: true, plot: true })
  rules(sb, g, rowTop, m.participants.length)
  const ra = reflected ? rahuAt(m, g, 4) : null
  m.participants.forEach((x, i) => {
    const top = rowTop(i)
    grahaLabel(sb, m, g, x.p, top + KL_ROW / 2, stepData(m, x.p, i))
    const turned = x.p === 'Ra' ? ra : null
    if (turned) rahu(sb, m, g.cols.f, turned, top)
    rulerMark(sb, 'kl', g.cols.f, turned ? turned.adv : x.degInSign, null, top + TICK_TOP, top + TICK_BOTTOM, x.p)
    sb.hit(`g:${x.p}`, hitBox(g, top, KL_ROW), poseSpoken(m, reflected ? 4 : 3, x), { p: x.p, k: karakaOf(m, x.p) })
  })
}

// ---------------------------------------------------------------------------------------------- the JA layers' drawing

/**
 * The Other schemes column's heads: what sets each scheme apart, short enough for a 48 px sub-column (the eight-kāraka
 * scheme ranks Rāhu; the seven-kāraka ones drop PiK, or join MK and PK), each titled with the scheme in full.
 */
const ALT_HEAD: Readonly<Record<KlModel['scheme'], string>> = { eight: 'with Ra', sevenNoPitri: 'no PiK', sevenMatruPutraSame: 'MK/PK' }
/** A scheme in a hit target's name and an SVG title (Latin letters only, A11Y-008). */
const ALT_SPOKEN: Readonly<Record<KlModel['scheme'], string>> = {
  eight: 'the eight-role scheme',
  sevenNoPitri: 'the seven-role scheme with no PiK',
  sevenMatruPutraSame: 'the seven-role scheme with MK and PK one role',
}
/**
 * A scheme in the spoken list, which Txt renders with its IAST runs tagged: the companion's words (`KARAKA_SCHEME_TEXT`,
 * `KARAKA_VACANT_NO_PITRI`), so one scheme has one name in the list (IN-karaka §5; review 3 of the JA layers).
 */
const ALT_LINE: Readonly<Record<KlModel['scheme'], string>> = {
  eight: 'the eight-kāraka scheme',
  sevenNoPitri: 'the seven-kāraka scheme with no Pitṛkāraka',
  sevenMatruPutraSame: 'the seven-kāraka scheme with Mātṛ and Putra one kāraka',
}

/** A row's JA3 cells: the role its graha holds under each other scheme, `—` where it holds none (IN-karaka §13.5). */
function altCells(sb: SceneBuilder, m: KlModel, g: KlGeom, r: KlRow, mid: number, data: Record<string, string | number>): void {
  const at = g.cols.alt
  if (!at || !m.alternates) return
  m.alternates.forEach((a, i) => {
    const x = at[i]
    if (x === undefined) return
    const code = r.planet ? a.byPlanet[r.planet] : undefined
    const title = code ? `Under ${ALT_SPOKEN[a.scheme]}, ${r.planet} is ${code}.` : r.planet ? `${r.planet} holds no role under ${ALT_SPOKEN[a.scheme]}.` : 'A vacant role has no graha to look up.'
    sb.text({ id: `p:x${i}:${r.i}`, x, y: baseAt(mid, ROW_PX), text: code ?? '—', size: ROW_PX, weight: 400, cls: code ? 'kl-alt' : 'kl-alt kl-none', title, data: { col: `alt${i}`, ...data } })
  })
}

/**
 * A ±U interval narrower than BAND_MIN px is not drawn (it lies under the tick, or at the sign's edge where the range
 * wraps; counted `bandsUnderTick`); a range under CAP_MIN is a bracket (§13.4).
 */
export const BAND_MIN = 2.5
export const CAP_MIN = 6
/** How far a full-height cap's line stands from the tick's stroke at least; nearer, the interval is a bracket (§13.4). */
export const CAP_CLEAR = 4

/** A graha's ±U range as JA2 gives it: its intervals in the sign, two where it wraps the sign (`wraps`). */
type URange = { readonly intervals: readonly (readonly [number, number])[]; readonly wraps: boolean }
/** No range: a graha JA2 gives none. */
const NO_RANGE: URange = { intervals: [], wraps: false }

/**
 * How a graha's ±U range is drawn about its tick at xt on a ruler `f` (§13.4): a wash with full-height caps where its
 * pieces drawn (each BAND_MIN wide or more) are CAP_MIN wide or more together and each of its own ends among them
 * stands CAP_CLEAR or more from the tick's stroke (review 1 of the S11 wave 4: caps 2.2 px from the tick, the wash
 * between them hardly showing, read as three ticks); else, from BAND_MIN, a bracket. `own(i)` says whether interval
 * i's low and high ends are the range's own: where the range wraps the sign, its first interval starts at 0° and its
 * last ends at 30°, where the range runs on across the wrap, so neither is an end of its own; neither is capped or
 * held to CAP_CLEAR (review 2 of the S11 wave 4: both were, and a 13 px piece whose tick stood 3 px from 30° was drawn
 * as a bracket beside the same range's wash at 0°, a full-height cap at each sign edge). The decision is the range's,
 * so both of its pieces are drawn one way.
 */
function uForm(f: RulerFrame, range: URange, xt: number): { wash: boolean; own: (i: number) => readonly [boolean, boolean] } {
  const n = range.intervals.length
  const own = (i: number): readonly [boolean, boolean] => [!(range.wraps && i === 0), !(range.wraps && i === n - 1)]
  let width = 0
  const ends: number[] = []
  range.intervals.forEach(([lo, hi], i) => {
    const [xa, xb] = [rulerX(f, lo), rulerX(f, hi)]
    if (xb - xa < BAND_MIN) return
    width += xb - xa
    const [a, b] = own(i)
    if (a) ends.push(xa)
    if (b) ends.push(xb)
  })
  return { wash: width >= CAP_MIN && ends.every((x) => Math.abs(x - xt) - TICK_HALF >= CAP_CLEAR), own }
}

/**
 * A graha's ±U range on a ruler (`frame`, `f`) in its row at `top`, about its tick at `adv` (`uForm`): each interval
 * BAND_MIN wide or more as a `--caution-wash` at the tick's height with full-height caps at the range's own ends, or as
 * a bracket (a line at the row's middle, 4 px caps at the range's own ends); nothing narrower.
 */
function bands(sb: SceneBuilder, f: RulerFrame, frame: string, p: PlanetId, range: URange, top: number, adv: number): void {
  const y0 = top + TICK_TOP
  const y1 = top + TICK_BOTTOM
  const mid = top + KL_ROW / 2
  const { wash, own } = uForm(f, range, rulerX(f, adv))
  range.intervals.forEach(([lo, hi], i) => {
    const xa = rulerX(f, lo)
    const xb = rulerX(f, hi)
    if (xb - xa < BAND_MIN) {
      sb.count('bandsUnderTick')
      return
    }
    // the caps keyed `<graha>:lo<i>` and `<graha>:hi<i>` for the e2e's T-ANG against the engine's interval i
    const lc = { name: frame, v: lo }
    const hc = { name: frame, v: hi }
    const [ownA, ownB] = own(i)
    const [c0, c1] = wash ? [y0, y1] : [mid - 2, mid + 2]
    if (wash) sb.rect('static', xa, y0, xb - xa, y1 - y0, 'kl-band', { frame: lc, data: { p } })
    else sb.line('static', [xa, mid], [xb, mid], 'kl-band-e', { frame: lc })
    if (ownA) sb.line('static', [xa, c0], [xa, c1], 'kl-band-e', { frame: lc, data: { id: `${p}:lo${i}` } })
    if (ownB) sb.line('static', [xb, c0], [xb, c1], 'kl-band-e', { frame: hc, data: { id: `${p}:hi${i}` } })
    sb.count(wash ? 'bands' : 'brackets')
  })
}

/** The extent of a graha's drawn ±U intervals on a ruler (those BAND_MIN wide or more), or null. */
function bandExtent(f: RulerFrame, ivs: readonly (readonly [number, number])[]): { xa: number; xb: number } | null {
  const xs = ivs.filter(([lo, hi]) => rulerX(f, hi) - rulerX(f, lo) >= BAND_MIN).flatMap(([lo, hi]) => [rulerX(f, lo), rulerX(f, hi)])
  return xs.length ? { xa: Math.min(...xs), xb: Math.max(...xs) } : null
}

/** The grahas an event raises (their slot falls) and lowers: the engine's moves, looked up. */
const risers = (e: Pick<KarakaSwapEvent, 'moves'>): PlanetId[] => e.moves.filter((x) => x.toRank < x.fromRank).map((x) => x.graha)
const fallers = (e: Pick<KarakaSwapEvent, 'moves'>): PlanetId[] => e.moves.filter((x) => x.toRank > x.fromRank).map((x) => x.graha)

/**
 * An event in words (IN-karaka §13.3), the grahas by their codes (Latin letters only, for a title or a name) or as `g`
 * names them: `Mo passes Ra`, `Mo and Ra tie`, `the tie of Mo and Ra ends`, and a sign change by its moves (`a sign
 * change moves Ma from PiK to DK`).
 */
export function eventWords(e: Pick<KarakaSwapEvent, 'kind' | 'moves' | 'tiesStarted' | 'tiesEnded' | 'grahas'>, names: readonly KarakaCode[], g: Namer = CODE): string {
  if (e.kind === 'wrap') return `a sign change moves ${e.moves.map((x) => `${g(x.graha)} from ${names[x.fromRank] ?? ''} to ${names[x.toRank] ?? ''}`).join(', ')}`
  const parts: string[] = []
  for (const t of e.tiesStarted) parts.push(`${joinAnd(t.map(g))} tie`)
  for (const t of e.tiesEnded) parts.push(`the tie of ${joinAnd(t.map(g))} ends`)
  const up = risers(e).map(g)
  const down = fallers(e).map(g)
  if (!parts.length && up.length && down.length) parts.push(`${joinAnd(up)} ${up.length === 1 ? 'passes' : 'pass'} ${joinAnd(down)}`)
  return parts.join('; ') || `${joinAnd(e.grahas.map(g))} change order`
}

/** A signed offset from the birth, truncated to the second (`+1 h 24 min 50 s`, `−50 s`; `under 1 s`). */
export const offsetText = (ms: number): string => (Math.abs(ms) < 1000 ? spanText(ms) : `${ms < 0 ? '−' : '+'}${spanText(ms)}`)
/**
 * The same truncated to the minute from one minute (the Changes column's labels), an offset under 1 s signed as the
 * others are (`−under 1 s`: its side kept, as the titles' `under 1 s before the birth` keep it; review 2).
 */
export const offsetShort = (ms: number): string =>
  Math.abs(ms) < 1000 ? `${ms < 0 ? '−' : ms > 0 ? '+' : ''}${spanText(ms)}` : Math.abs(ms) < 60_000 ? offsetText(ms) : offsetText(Math.sign(ms) * Math.floor(Math.abs(ms) / 60_000) * 60_000)

/** A span in words, truncated to the second: `1 hour 24 minutes 50 seconds`, `under 1 second`. */
export function spanSpoken(ms: number): string {
  const s = Math.floor(Math.abs(ms) / 1000)
  if (s === 0) return 'under 1 second'
  const unit = (n: number, w: string): string => (n > 0 ? `${n} ${w}${n === 1 ? '' : 's'}` : '')
  return [unit(Math.floor(s / 3600), 'hour'), unit(Math.floor(s / 60) % 60, 'minute'), unit(s % 60, 'second')].filter(Boolean).join(' ')
}
/** The side of the birth an offset under 1 s falls on: `before`, `after`, or none at the birth itself. */
const side = (ms: number): string => (ms < 0 ? ' before the birth' : ms > 0 ? ' after the birth' : '')
/**
 * When an event falls, after its words in a title: `at +1 min 55 s`, or under 1 s with its side, `under 1 s before the
 * birth` (never `at under`, never without the side; `at the birth` at 0).
 */
const atOffset = (m: KlModel, ms: number): string => m.labels.num(ms === 0 ? 'at the birth' : Math.abs(ms) < 1000 ? `${offsetText(ms)}${side(ms)}` : `at ${offsetText(ms)}`)
const offsetSpoken = (ms: number): string => (ms === 0 ? 'at the birth' : `${spanSpoken(ms)}${side(ms)}`)
/** An offset in the card's note: signed to the second, one under 1 s with its side (`under 1 s before the birth`). */
const offsetNote = (ms: number): string => (Math.abs(ms) < 1000 ? (ms === 0 ? 'at the birth' : `${offsetText(ms)}${side(ms)}`) : offsetText(ms))

/**
 * A span of whole seconds as the intake writes U (`uncertaintyText`: whole minutes in minutes, `±180 min`, never
 * `±3 h`), said in the same unit (`plus or minus 180 minutes`), so the note and the spoken list name one figure (W11,
 * W17; review 2).
 */
const uncertaintySpoken = (sec: number): string => `plus or minus ${sec > 0 && sec % 60 === 0 ? `${sec / 60} minute${sec === 60 ? '' : 's'}` : spanSpoken(1000 * sec)}`
/** U as the ladder writes it (`±5 min`), says it, and where it comes from (W9: recorded or assumed). */
const uText = (m: KlModel): string => m.labels.num(uncertaintyText(m.u.sec))
const uSpoken = (m: KlModel): string => m.labels.num(uncertaintySpoken(m.u.sec))
const uSource = (m: KlModel): string => (m.u.source === 'chart' ? 'recorded' : 'assumed')

/** The events a flag tells, each with when it falls (Latin letters only): `Mo and Ra tie under 1 s before the birth`. */
const flagEvents = (m: KlModel, flag: KlFlag, spoken: boolean): string =>
  flag.events.map((e) => `${eventWords(e, m.names)} ${spoken ? m.labels.num(offsetSpoken(e.atMs)) : atOffset(m, e.atMs)}`).join('; ')

/**
 * A flagged Margin cell's title (Latin letters only): the events, when, and what the words stand in for at the birth:
 * the margin figure, with its own title where it has one (`under 1″`, §2), the tie's note, or the vacancy.
 */
function flagTitle(m: KlModel, flag: KlFlag, r: KlRow, margin: { text: string; title?: string } | null): string {
  const head = `Within ${uText(m)} of the birth (${uSource(m)}): ${flagEvents(m, flag, false)}.`
  if (flag.of === 'tie') return `${head} At the birth ${m.tieNotes[r.karaka] ?? ''}`
  if (flag.of === 'vacant' || margin === null) return `${head} At the birth ${r.karaka} has no graha, so no advancement and no margin.`
  return `${head} The margin at the birth is ${margin.text}.${margin.title ? ` ${margin.title}` : ''}`
}

/** The Changes head's titles (Latin letters only). */
const changesHeadTitle = (m: KlModel): string =>
  `Changes: a line per role boundary, the birth at its centre${m.u.sec > 0 ? ` and the birth-time tolerance ${uText(m)} washed about it` : ''}, the hours before and after it on the axis below; a diamond at each instant the order changes on that boundary.`
const DAY_HEAD_TITLE = 'Changes: a line per role over the birth day, local midnight to midnight; a diamond at each change of holder.'

/** The ±U zone stands this far clear of each label and count inside it (IN-karaka §13.3). */
export const ZONE_KNOCK_PX = 1.5

/**
 * A rect less each box grown by `pad` on every side (IN-karaka §13.3): the rects that tile what is left, for each box
 * it meets the columns to its left and right, full height, and the slabs above and below it. Each cut is widened to
 * 1 px and taken to the piece's edge where it would leave under 1 px there (`cutSpan`), so no piece is under 1 px across
 * and a cut takes in under 2 px past its grown box. Drawn with crisp edges, so the pieces meet with no seam.
 */
function knockOut(r: Box, boxes: readonly Box[], pad: number): Box[] {
  let out: Box[] = [r]
  for (const b of boxes) {
    const k = grow(b, pad)
    out = out.flatMap((q): Box[] => {
      if (k.x1 <= q.x0 || k.x0 >= q.x1 || k.y1 <= q.y0 || k.y0 >= q.y1) return [q]
      const [x0, x1] = cutSpan(q.x0, q.x1, k.x0, k.x1)
      const [y0, y1] = cutSpan(q.y0, q.y1, k.y0, k.y1)
      return [
        { x0: q.x0, y0: q.y0, x1: x0, y1: q.y1 },
        { x0: x1, y0: q.y0, x1: q.x1, y1: q.y1 },
        { x0, y0: q.y0, x1, y1: y0 },
        { x0, y0: y1, x1, y1: q.y1 },
      ].filter((p) => p.x1 > p.x0 && p.y1 > p.y0)
    })
  }
  return out
}

/**
 * The cut a knock [k0, k1] makes in a piece's span [p0, p1] (1 px or more long; they meet): the knock clamped to the
 * span, widened about its middle to 1 px where shorter (kept inside the span), then taken to an end of the span it
 * comes within 1 px of; so what it leaves on either side is nothing or 1 px or more.
 */
function cutSpan(p0: number, p1: number, k0: number, k1: number): [number, number] {
  let a = Math.max(p0, k0)
  let b = Math.min(p1, k1)
  if (b - a < 1) {
    const c = Math.min(Math.max((a + b) / 2, p0 + 0.5), p1 - 0.5)
    a = c - 0.5
    b = c + 0.5
  }
  return [a - p0 < 1 ? p0 : a, p1 - b < 1 ? p1 : b]
}

/** A vertical stroke at x from y0 to y1, broken `gap` clear of each box it meets (a label it would cross). */
function vPieces(x: number, y0: number, y1: number, boxes: readonly Box[], gap = 1.5): Pt[][] {
  let segs: [number, number][] = [[y0, y1]]
  for (const b of boxes) {
    if (x < b.x0 - gap || x > b.x1 + gap) continue
    const a = b.y0 - gap
    const c = b.y1 + gap
    segs = segs.flatMap(([u, v]): [number, number][] => (c <= u || a >= v ? [[u, v]] : ([[u, Math.min(v, a)], [Math.max(u, c), v]] as [number, number][]).filter(([p, q]) => q - p > 0.5)))
  }
  return segs.map(([u, v]) => [
    [x, u],
    [x, v],
  ])
}

/** The diamonds' half-size (px). */
const EV_R = 3
/** Two diamonds closer than this (px) would meet: they are drawn as one mark (review 2: the tie chart’s two events, 0.01 px apart, read as one). */
const EV_MERGE = 2 * EV_R + 1
/** A mark's count stands this far (px) from its mark and above its line. */
const EV_COUNT_GAP = 1.5

/** A change mark (IN-karaka §13.3, §13.6): the events of one line whose diamonds would meet, in time order, and its count's box. */
interface EvMark<T> {
  items: T[]
  jds: number[]
  xs: number[]
  count: Box | null
}

/** The count a mark of n events writes beside it (`×3`), in the display's numerals. */
const countText = (m: KlModel, n: number): string => m.labels.num(`×${n}`)

/**
 * The change marks of one line at y over [x0, x1] (IN-karaka §13.3, §13.6): its events in time order, those whose
 * diamonds would meet (closer than EV_MERGE) one mark; a mark of two or more writes its count above the line, right of
 * the mark (left where the column ends first). A mark whose count would come within 1 px of the next mark, or of its
 * count, takes it in too, so no count stands on another mark and every event is counted once.
 */
function evMarks<T>(sb: SceneBuilder, m: KlModel, f: TimeFrame, x1: number, y: number, items: readonly T[], jdOf: (t: T) => number): EvMark<T>[] {
  const out: EvMark<T>[] = []
  for (const it of [...items].sort((a, b) => jdOf(a) - jdOf(b))) {
    const jd = jdOf(it)
    const x = timeX(f, jd)
    const last = out[out.length - 1]
    if (last && x - last.xs[last.xs.length - 1]! < EV_MERGE) {
      last.items.push(it)
      last.jds.push(jd)
      last.xs.push(x)
    } else out.push({ items: [it], jds: [jd], xs: [x], count: null })
  }
  const by = y - EV_COUNT_GAP - DESCENT * SMALL_PX
  const place = (mk: EvMark<T>): Box | null => {
    if (mk.items.length < 2) return null
    const text = countText(m, mk.items.length)
    const right = mk.xs[mk.xs.length - 1]! + EV_R + EV_COUNT_GAP
    return right + sb.measure(text, SMALL_PX, 500) <= x1 ? sb.textBoxAt(text, SMALL_PX, 500, right, by) : sb.textBoxAt(text, SMALL_PX, 500, mk.xs[0]! - EV_R - EV_COUNT_GAP, by, 'end')
  }
  const meets = (box: Box | null, o: EvMark<T>): boolean => box !== null && ((box.x1 > o.xs[0]! - EV_R - 1 && box.x0 < o.xs[o.xs.length - 1]! + EV_R + 1) || (o.count !== null && boxGap(box, o.count) < TEXT_GAP_PX))
  for (let merged = true; merged; ) {
    merged = false
    for (const mk of out) mk.count = place(mk)
    for (let i = 1; i < out.length && !merged; i++) {
      const a = out[i - 1]!
      const b = out[i]!
      if (!meets(a.count, b) && !meets(b.count, a)) continue
      a.items.push(...b.items)
      a.jds.push(...b.jds)
      a.xs.push(...b.xs)
      out.splice(i, 1)
      merged = true
    }
  }
  return out
}

/**
 * A change target (§13.3: the pointer names the events of the marks under it), added over the rows' targets: its key,
 * every event's key (`data-ev`), its box before the kit grows it, its title (written) and its name (spoken).
 */
interface EvHit {
  key: string
  ids: string
  box: Box
  title: string
  spoken: string
}

/** A mark's or a shared target's events in words: their keys, its title (written) and its name (spoken, §5). */
interface EvSaid {
  ids: string[]
  title: string
  spoken: string
}

/**
 * The change marks' targets on one line at y (IN-karaka §13.3, §13.6), the marks in time order. The kit grows a target
 * to MIN_TARGET_PX about its mark, so the marks whose grown targets would overlap share one target, keyed by its first
 * event and titled as a mark of all their events (`say`: the events' keys and that title); no two targets overlap
 * (review 3 of the JA layers: diamonds 16 px apart had overlapping targets, and the later, drawn over the earlier, named
 * its own change under the pointer on the other's diamond). A group only grows rightward as marks join it, and its
 * grown left edge only moves right, so one pass in time order leaves no two groups overlapping.
 */
function evTargets<T>(marks: readonly EvMark<T>[], y: number, say: (items: T[]) => EvSaid): EvHit[] {
  const reach = (x0: number, x1: number): [number, number] => {
    const grow = Math.max(0, (MIN_TARGET_PX - (x1 - x0)) / 2)
    return [x0 - grow, x1 + grow]
  }
  const groups: { x0: number; x1: number; items: T[] }[] = []
  for (const mk of marks) {
    const x0 = mk.xs[0]! - EV_R
    const x1 = mk.xs[mk.xs.length - 1]! + EV_R
    const last = groups[groups.length - 1]
    if (last && reach(last.x0, last.x1)[1] > reach(x0, x1)[0]) {
      last.x1 = x1
      last.items.push(...mk.items)
    } else groups.push({ x0, x1, items: [...mk.items] })
  }
  return groups.map((gr) => {
    const { ids, title, spoken } = say(gr.items)
    return { key: `ev:${ids[0]!}`, ids: ids.join(' '), box: { x0: gr.x0, y0: y - EV_R, x1: gr.x1, y1: y + EV_R }, title, spoken }
  })
}

/**
 * A change mark's target (§13.3): its events' words spoken as its name (no ° ′ ″, × or −, §5; review 1 of the S11 wave
 * 4: the name was the written title, `at +1 h 24 min 50 s`), and written as its title, the `<title>` child a pointer
 * shows (the kit's `titleHit`; review of the S11 wave 4: the title the ladder passed as the rect's own children was
 * replaced by the kit's, so the pointer on a mark showed nothing).
 */
function evHit(sb: SceneBuilder, h: EvHit): void {
  sb.hit(h.key, h.box, h.spoken, { ev: h.ids })
  sb.titleHit(h.key, h.title)
}

/**
 * An event in words on boundary `b` (a change target's name, §13.3): a sign change by the moves that cross b alone
 * (review 1 of the S11 wave 4: one sign change on the 1980 chart named all seven boundaries' targets with all its
 * moves, 180 characters each), any other event as `eventWords` says it.
 */
const eventAt = (e: KarakaSwapEvent, names: readonly KarakaCode[], b: number): string =>
  eventWords(e.kind === 'wrap' ? { ...e, moves: e.moves.filter((x) => Math.min(x.fromRank, x.toRank) <= b && b < Math.max(x.fromRank, x.toRank)) } : e, names)

/**
 * A change mark at y on a time frame, filled, tagged per vertex: one event a diamond (its top and bottom at the
 * instant); several a diamond drawn out along the line, a top vertex at each event's instant (in time order), its left
 * and right points EV_R before the first and after the last. Its count (`×3`) where it has one; its title the events.
 */
function evMark<T>(sb: SceneBuilder, m: KlModel, frame: string, f: TimeFrame, mk: EvMark<T>, y: number, cls: string, data: Record<string, string | number>, countId: string, title: string): void {
  const dt = (EV_R * (f.t1 - f.t0)) / f.W
  const a = mk.xs[0]!
  const b = mk.xs[mk.xs.length - 1]!
  const [j0, j1] = [mk.jds[0]!, mk.jds[mk.jds.length - 1]!]
  const one = mk.xs.length === 1
  const pts: Pt[] = one ? [[a, y - EV_R], [a + EV_R, y], [a, y + EV_R], [a - EV_R, y]] : [...mk.xs.map((x): Pt => [x, y - EV_R]), [b + EV_R, y], [b, y + EV_R], [a, y + EV_R], [a - EV_R, y]]
  const vs = one ? [j0, j0 + dt, j0, j0 - dt] : [...mk.jds, j1 + dt, j1, j0, j0 - dt]
  sb.path('static', [pts], cls, { closed: true, stroked: false, frame: { name: frame, path: [vs.map((v) => ({ v }))] }, data, title })
  if (mk.count) {
    const text = countText(m, mk.items.length)
    const box = mk.count
    sb.text({ id: countId, x: box.x0, y: y - EV_COUNT_GAP - DESCENT * SMALL_PX, text, size: SMALL_PX, weight: 500, cls: cls.includes('kl-cau') ? 'kl-evt kl-cau' : 'kl-evt', title })
  }
  sb.count('changeMarks')
  sb.count('changes', mk.items.length)
}

/**
 * Where a label of width w centred near cx goes on [x0, x1] clear of the boxes placed (TEXT_GAP_PX): at cx (kept inside),
 * else just past the nearest box it meets on either side; null where nothing clears.
 */
function clearX(w: number, cx: number, y0: number, y1: number, x0: number, x1: number, placed: readonly Box[]): number | null {
  const fit = (x: number): number => Math.min(x1 - w / 2, Math.max(x0 + w / 2, x))
  const clear = (x: number): boolean => x - w / 2 >= x0 - 1e-9 && x + w / 2 <= x1 + 1e-9 && placed.every((b) => boxGap({ x0: x - w / 2, y0, x1: x + w / 2, y1 }, b) >= TEXT_GAP_PX)
  const tries = [fit(cx), ...placed.flatMap((b) => [b.x1 + TEXT_GAP_PX + w / 2, b.x0 - TEXT_GAP_PX - w / 2])].sort((p, q) => Math.abs(p - cx) - Math.abs(q - cx))
  return tries.find(clear) ?? null
}

/** The ±U zone is drawn where it is this wide or more (px). */
const TL_U_MIN = 3
/** Half the birth rule's 1 px stroke (`kl-t0`, jaimini.css), from which the zone's caps keep CAP_CLEAR (§13.3). */
const T0_HALF = 0.5

/**
 * JA1's Changes column (IN-karaka §13.3): under everything the ±U zone (cut about the labels), a hairline per kāraka
 * boundary on its rule, the birth rule labelled at its head, a mark at each event (or each group of events that would
 * meet) on each boundary it crosses (joined across adjacent boundaries), the nearest event and the changes of the AK
 * labelled, and the column's axis. Returns the marks' targets.
 */
function timeLine(sb: SceneBuilder, m: KlModel, g: KlGeom, c: KlChanges): EvHit[] {
  const tl = g.cols.tl
  if (!tl) return []
  const half = c.windowMs / 86_400_000
  const f: TimeFrame = { x0: tl.x0, W: KL_TL_W, t0: c.jd0 - half, t1: c.jd0 + half }
  sb.frame('kl-t', { kind: 'time', f })
  const bs = c.bounds.filter((bd) => bd.row >= 0)
  const yOf = (bd: KlBoundary): number => rowTop(bd.row) + KL_ROW
  const uMs = 1000 * m.u.sec
  const inU = (e: KarakaSwapEvent): boolean => uMs > 0 && e.atMs > -uMs && e.atMs <= uMs
  const h = WINDOW_WORDS(c.windowMs)
  tlAxis(sb, m, g, 'kl-t', f, [`−${h}`, `+${h}`])
  if (!bs.length) return []
  const ys = bs.map(yOf)
  const yA = Math.min(...ys) - 7
  const yB = Math.max(...ys) + 7
  const l = m.labels
  // each boundary's marks, and their counts first: every event is counted where it is drawn
  const lines = bs.map((bd) => ({ bd, y: yOf(bd), marks: evMarks(sb, m, f, tl.x1, yOf(bd), bd.events, (e) => e.jdUt) }))
  const knock: Box[] = lines.flatMap((ln) => ln.marks.flatMap((mk) => (mk.count ? [mk.count] : [])))
  // the nearest event, and each change of the AK that is not it, labelled under its top mark inside the column: its
  // offset and the grahas that rise (or take the AK), in the Graha column's form and lang (§13.3)
  const labelled = [...(c.nearest ? [{ e: c.nearest, id: 'p:tlx', what: 'The nearest change of the order' }] : []), ...c.ak.map((e, i) => ({ e, id: `p:tlk${i}`, what: 'A change of the AK' }))]
  for (const { e, id, what } of labelled) {
    const top = bs.filter((bd) => bd.events.includes(e)).sort((a, b) => yOf(a) - yOf(b))[0]
    if (!top) continue
    const off = l.num(offsetShort(e.atMs))
    const gain = e.moves.filter((mv) => mv.toRank === 0).map((mv) => mv.graha)
    const who = (id === 'p:tlx' ? risers(e) : gain.length ? gain : risers(e)).map((p) => (l.solo ? l.name(p) : l.ab(p))).join(' ')
    const withWho = `${off} ${who}`
    const text = who && sb.measure(withWho, SMALL_PX, 500) <= KL_TL_W ? withWho : off
    const w = sb.measure(text, SMALL_PX, 500)
    const y = baseAt(yOf(top) + 11, SMALL_PX)
    const bx = sb.textBoxAt(text, SMALL_PX, 500, 0, y, 'middle')
    const x = clearX(w, timeX(f, e.jdUt), bx.y0, bx.y1, tl.x0, tl.x1, knock)
    if (x === null) continue
    const lang = text === off ? {} : langOfText(l.solo ? l.nameLang(who) : l.abLang)
    const t = sb.text({ id, x, y, text, size: SMALL_PX, weight: 500, cls: inU(e) ? 'kl-evt kl-cau' : 'kl-evt', anchor: 'middle', ...lang, title: `${what}: ${eventWords(e, m.names)} ${atOffset(m, e.atMs)}.` })
    knock.push(t.box)
  }
  // the birth rule's head (review 2: `birth` on the axis between `−2 h` and `+2 h` read as one phrase): `birth ±5 min`
  // above the first boundary, else `birth`, clear of the counts; none where neither clears
  const x0 = timeX(f, c.jd0)
  const hy = yA - 2 - DESCENT * SMALL_PX
  for (const text of m.u.sec > 0 ? [`birth ${uText(m)}`, 'birth'] : ['birth']) {
    const w = sb.measure(text, SMALL_PX, 400)
    const bx = sb.textBoxAt(text, SMALL_PX, 400, 0, hy, 'middle')
    const x = clearX(w, x0, bx.y0, bx.y1, tl.x0, tl.x1, knock)
    if (x === null) continue
    sb.text({ id: 'p:tlb', x, y: hy, text, size: SMALL_PX, weight: 400, cls: 'inst-tick-t', anchor: 'middle', title: birthHeadTitle(m) })
    break
  }
  // the ±U zone under the rules (review 2: drawn after them it cut each hairline on either side of the birth rule),
  // cut 1.5 px about the labels inside it, across and along (review b2r2 of the S11 green-up: cut along y alone, a 12 px
  // `×2` cut a stripe through the whole 72 px zone at U = 3 h)
  const zone = (KL_TL_W * uMs) / c.windowMs
  const u = m.u.sec / 86400
  const ua = timeX(f, c.jd0 - u)
  const ub = timeX(f, c.jd0 + u)
  const drawZone = uMs > 0 && zone >= TL_U_MIN - 1e-6
  if (drawZone) {
    // the zone's width as the engine's U gives it (2U of the window's 2W), then clipped to the column (§13.3)
    const xa = Math.max(tl.x0, ua)
    const xb = Math.min(tl.x1, ub)
    // a piece that starts at the zone's start is tagged with that instant; one that starts beside a label, at a cut,
    // stands for no instant
    for (const r of knockOut({ x0: xa, y0: yA, x1: xb, y1: yB }, knock, ZONE_KNOCK_PX)) sb.rect('static', r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, 'kl-uz', r.x0 === xa ? { frame: { name: 'kl-t', v: Math.max(f.t0, c.jd0 - u) } } : {})
    sb.count('uZone')
  }
  for (const ln of lines) sb.line('static', [tl.x0, ln.y], [tl.x1, ln.y], 'kl-tl', { frame: { name: 'kl-t', v: f.t0 }, data: { b: ln.bd.b } })
  // a cap at ±U inside the column, full height, where it stands CAP_CLEAR or more from the birth rule's stroke (as a
  // plot cap from its tick's; 1e-6 px, the zone's tolerance, so ±15 min at W = 2 h is capped); nearer, the wash alone
  // (review 2 of the S11 wave 4: at the default U the 4 px caps stood 0.5 px off the rule, a `|||` knot at its ends)
  if (drawZone)
    for (const [x, t] of [
      [ua, c.jd0 - u],
      [ub, c.jd0 + u],
    ] as const) {
      if (x < tl.x0 || x > tl.x1 || Math.abs(x - x0) - T0_HALF < CAP_CLEAR - 1e-6) continue
      const pieces = vPieces(x, yA, yB, knock)
      sb.path('static', pieces, 'kl-band-e', { frame: { name: 'kl-t', path: pieces.map((pc) => pc.map(() => ({ v: t }))) } })
    }
  const birth = vPieces(x0, yA, yB, knock)
  sb.path('static', birth, 'kl-t0', { frame: { name: 'kl-t', path: birth.map((pc) => pc.map(() => ({ v: c.jd0 }))) } })
  // one event on adjacent boundaries is joined by a short vertical
  for (const e of new Set(bs.flatMap((bd) => bd.events))) {
    const on = bs.filter((bd) => bd.events.includes(e))
    for (const bd of on) {
      const below = on.find((q) => q.b === bd.b + 1)
      if (!below) continue
      const pieces = vPieces(timeX(f, e.jdUt), yOf(bd) + EV_R + 0.5, yOf(below) - EV_R - 0.5, knock)
      sb.path('static', pieces, 'kl-tlc', { frame: { name: 'kl-t', path: pieces.map((pc) => pc.map(() => ({ v: e.jdUt }))) } })
    }
  }
  const hits: EvHit[] = []
  for (const ln of lines) {
    // a mark's events, or a shared target's, in words: the boundary's pair and each event with its offset
    const pair = `${m.names[ln.bd.b] ?? ''} and ${m.names[ln.bd.b + 1] ?? ''}`
    const say = (items: KarakaSwapEvent[]): EvSaid => {
      const said = items.map((e) => `${eventWords(e, m.names)} ${atOffset(m, e.atMs)}`).join('; ')
      const spoken = items.map((e) => `${eventAt(e, m.names, ln.bd.b)} ${l.num(offsetSpoken(e.atMs))}`).join('; ')
      const head = items.length === 1 ? pair : `${pair}, ${l.num(String(items.length))} changes`
      return { ids: items.map((e) => `${ln.bd.b}@${e.atMs}`), title: `${head}: ${said}.`, spoken: `${head}: ${spoken}` }
    }
    ln.marks.forEach((mk, k) => {
      const { ids, title } = say(mk.items)
      const data = { b: ln.bd.b, ms: mk.items[0]!.atMs, id: ids[0]!, ...(ids.length > 1 ? { ids: ids.join(' '), n: ids.length } : {}) }
      evMark(sb, m, 'kl-t', f, mk, ln.y, mk.items.some(inU) ? 'kl-ev kl-cau' : 'kl-ev', data, `p:tln:${ln.bd.b}:${k}`, title)
    })
    hits.push(...evTargets(ln.marks, ln.y, say))
  }
  return hits
}

/** The birth rule's head title (Latin letters only). */
const birthHeadTitle = (m: KlModel): string =>
  m.u.sec > 0 ? `The vertical rule is the birth; the wash about it is the birth-time tolerance, ${uText(m)} (${uSource(m)}). A mark inside it is a change within the tolerance.` : 'The vertical rule is the birth.'

/** W, half the time line's window, in words for its axis (`2 h`, `90 min`). */
const WINDOW_WORDS = (windowMs: number): string => (windowMs % 3_600_000 === 0 ? `${windowMs / 3_600_000}${NBSP}h` : spanText(windowMs))
const NBSP = '\u00a0'

/** The Changes column's axis under the plot's: its baseline, ticks at its ends and centre, its ends labelled. */
function tlAxis(sb: SceneBuilder, m: KlModel, g: KlGeom, frame: string, f: TimeFrame, ends: [string, string]): void {
  const tl = g.cols.tl
  if (!tl) return
  const y = g.axisY
  const ty = y + AXIS_MAJOR + 2 + ASCENT * SMALL_PX
  const tc = (f.t0 + f.t1) / 2
  sb.line('static', [tl.x0, y], [tl.x1, y], 'inst-fr')
  for (const [t, len] of [
    [f.t0, AXIS_MAJOR],
    [tc, AXIS_MINOR],
    [f.t1, AXIS_MAJOR],
  ] as const)
    sb.line('static', [timeX(f, t), y], [timeX(f, t), y + len], 'inst-fr', { frame: { name: frame, v: t } })
  sb.text({ id: 'p:tla0', x: tl.x0, y: ty, text: m.labels.num(ends[0]), size: SMALL_PX, weight: 400, cls: 'inst-tick-t' })
  sb.text({ id: 'p:tla1', x: tl.x1, y: ty, text: m.labels.num(ends[1]), size: SMALL_PX, weight: 400, cls: 'inst-tick-t', anchor: 'end' })
}

/** The magnifier (IN-karaka §13.4): 112 px wide, the pair's margin 88 px or less at ×Z, 12 px from the pair. */
export const MAG_W = 112
const MAG_SPAN = 88
const MAG_GAP = 12
/** What the inset keeps clear of Rāhu's circle, and his labels of the inset. */
const MAG_CLEAR = 4
/**
 * How far the inset's frame stands inside its two rows' outer rules (§13.4): its 1 px stroke 3 px clear of the rule's
 * and of a margin step along it, stroke edge to stroke edge (review 2 of the S11 wave 4: at 2 px, 1 px apart, the two
 * hairlines read as a doubled rule).
 */
export const MAG_INSET_Y = 4
/** The magnifier's first zooms; from 10 on, 1, 2 and 5 times each power of ten, as far as the pair needs (review 2). */
export const MAG_ZOOMS = [2, 3, 4, 5, 8] as const
/**
 * The zoom for a margin of `gapPx` on the plot (§13.4): the largest of MAG_ZOOMS and 10, 20, 50, 100, 200, 500, 1000,
 * 2000, … at which the margin is MAG_SPAN px or less; from 10 on each step is at most 2.5 times the last, so the margin
 * stands at least MAG_SPAN / 2.5 px apart there (at ×1000 a sub-second crossing stood 2.75 px apart). Null for a margin
 * wider than MAG_SPAN / 2 or of none.
 */
export function magZoom(gapPx: number): number | null {
  if (!(gapPx > 0) || 2 * gapPx > MAG_SPAN) return null
  let z: number = MAG_ZOOMS[0]
  for (const c of MAG_ZOOMS) if (gapPx * c <= MAG_SPAN) z = c
  for (let p = 10; gapPx * p <= MAG_SPAN; p *= 10) for (const c of [p, 2 * p, 5 * p]) if (gapPx * c <= MAG_SPAN) z = c
  return z
}

export interface KlMagnifier {
  /** The upper row (the flagged one) and its next held row. */
  r: KlRow
  n: KlRow
  Z: number
  /** The inset's box and its own ruler (×Z about the pair's middle). */
  box: Box
  f: RulerFrame
}

/**
 * The pair a flagged row's magnifier shows and its zoom, where the row wants one (§13.4): the ±U ranges landed, the row
 * and its next held row both held, their margin 44 px or less on the plot (`magZoom`); else null.
 */
function magPair(m: KlModel, g: KlGeom, r: KlRow): { n: KlRow; Z: number } | null {
  const n = r.next === null ? null : m.rows[r.next]
  if (m.ranges.s !== 'done' || !n || !r.planet || !n.planet || r.advancement === null || n.advancement === null) return null
  const Z = magZoom(((r.advancement - n.advancement) * g.cols.f.P) / 30)
  return Z === null ? null : { n, Z }
}

/** Where the magnifier of a flagged row goes, or null where none is drawn (§13.4). */
export function magnifierOf(m: KlModel, g: KlGeom, r: KlRow): KlMagnifier | null {
  const ranges = m.ranges.s === 'done' ? m.ranges.v : null
  const pair = magPair(m, g, r)
  if (!ranges || !pair) return null
  const { n, Z } = pair
  if (!r.planet || !n.planet || r.advancement === null || n.advancement === null) return null
  const f = g.cols.f
  // the pair's span on the plot: its ticks and drawn bands
  const xs = [rulerX(f, r.advancement), rulerX(f, n.advancement)]
  for (const p of [r.planet, n.planet]) {
    const b = bandExtent(f, ranges.byPlanet[p]?.intervals ?? [])
    if (b) xs.push(b.xa, b.xb)
  }
  const lo = Math.min(...xs) - TICK_HALF
  const hi = Math.max(...xs) + TICK_HALF
  const right = f.x0 + f.P
  // Rāhu's circle in the rows it spans, which the inset keeps MAG_CLEAR from; his tick is the pair's, MAG_GAP from it.
  // His labels are text with a fallback of their own: they make room for the inset (rahuCons), and his line breaks
  // around it (review 2 of the S11 wave 3: kept clear of his `d` label, the golden chart's inset was left out)
  const keep: [number, number][] = []
  const ra = rahuAt(m, g, 0)
  if (ra && m.rows.slice(r.i, n.i + 1).some((q) => q.planet === 'Ra')) keep.push([rulerX(f, ra.d) - RAHU_R, rulerX(f, ra.d) + RAHU_R])
  // a side: exactly MAG_GAP from the pair, taken only where the plot holds the inset and his circle stays MAG_CLEAR clear
  // of it; the side with more of the plot first, else the other, else no inset (review 3 of the JA layers: the inset
  // slid along the plot past Rāhu's construction, 165 px from its pair on the tie chart)
  const fits = (x0: number): boolean => x0 >= f.x0 && x0 + MAG_W <= right && !keep.some(([a, b]) => a < x0 + MAG_W + MAG_CLEAR && b > x0 - MAG_CLEAR)
  const leftX = lo - MAG_GAP - MAG_W
  const rightX = hi + MAG_GAP
  const x0 = (lo - f.x0 > right - hi ? [leftX, rightX] : [rightX, leftX]).find(fits)
  if (x0 === undefined) return null
  const P = f.P * Z
  const dc = (r.advancement + n.advancement) / 2
  return { r, n, Z, box: { x0, y0: rowTop(r.i) + MAG_INSET_Y, x1: x0 + MAG_W, y1: rowTop(n.i) + KL_ROW - MAG_INSET_Y }, f: { x0: x0 + MAG_W / 2 - (P * dc) / 30, P } }
}

/** An open band end in the magnifier: a chevron this deep and half as tall, its tip on the window's edge (§13.4). */
const OPEN_D = 3
const OPEN_H = 3

/**
 * A row's ±U intervals inside the magnifier, at ×Z on its ruler `f`, as the plot draws them about the row's tick at `xt`
 * (`bands`: under BAND_MIN not drawn, a wash with caps where `uForm` says so, else a bracket about the tick), clipped to
 * its window [w0, w1]; a part under BAND_MIN left inside the window is not drawn. An end that is not the range's own
 * where it is drawn, outside the window or at the sign's edge of a range that wraps (`uForm`), has no cap: it is open, a
 * --caution chevron there pointing on (`kl-band-o`), so the range is seen to run on (§13.4; review b2 of the S11
 * green-up: a clipped band simply stopped, and read as ending there). Returns the x-extents of what it strokes (its
 * caps, chevrons and brackets), which the gap figure keeps clear of.
 */
function magBand(sb: SceneBuilder, f: RulerFrame, frame: string, p: PlanetId, range: URange, top: number, w0: number, w1: number, xt: number): [number, number][] {
  const y0 = top + TICK_TOP
  const y1 = top + TICK_BOTTOM
  const mid = top + KL_ROW / 2
  const out: [number, number][] = []
  const { wash, own } = uForm(f, range, xt)
  for (const [i, [lo, hi]] of range.intervals.entries()) {
    const ua = rulerX(f, lo)
    const ub = rulerX(f, hi)
    const xa = Math.max(ua, w0)
    const xb = Math.min(ub, w1)
    if (ub - ua < BAND_MIN || xb - xa < BAND_MIN) continue
    if (wash) sb.rect('static', xa, y0, xb - xa, y1 - y0, 'kl-band', { data: { p } })
    else {
      sb.line('static', [xa, mid], [xb, mid], 'kl-band-e')
      out.push([xa, xb])
    }
    const end = (x: number, v: number, inside: boolean, side: -1 | 1): void => {
      if (inside) {
        // the range's own end: a full-height cap on a wash, a 4 px one on a bracket
        sb.line('static', [x, wash ? y0 : mid - 2], [x, wash ? y1 : mid + 2], 'kl-band-e', { frame: { name: frame, v } })
        out.push([x, x])
        return
      }
      sb.path(
        'static',
        [
          [
            [x - side * OPEN_D, mid - OPEN_H],
            [x, mid],
            [x - side * OPEN_D, mid + OPEN_H],
          ],
        ],
        'kl-band-e kl-band-o',
      )
      sb.count('magOpenEnds')
      out.push(side < 0 ? [x, x + OPEN_D] : [x - OPEN_D, x])
    }
    const [ownA, ownB] = own(i)
    end(xa, lo, ownA && ua >= w0, -1)
    end(xb, hi, ownB && ub <= w1, 1)
  }
  return out
}

/**
 * The insets of the rows flagged `may swap` (§13.4), in row order, each one left out where it would meet an earlier one
 * (two flagged boundaries in a row share their middle row) or where neither side of its pair holds it (`magnifierOf`).
 * Each inset's ruler is the frame `kl-mag`, `kl-mag2`, …. `left` names each inset a row wants and the plot has no room
 * for (SCOPE C21), its grahas as `name` names them: written (`the ×20 magnifier of Ra and Mo, 0°01′06″ apart`) and spoken
 * (`the 20 times magnifier of Ra and Mo, 1 minute 6 seconds apart`; IN-karaka §5).
 */
function magnifiers(m: KlModel, g: KlGeom, name: Namer = CODE): { drawn: { mg: KlMagnifier; flag: KlFlag; frame: string }[]; left: LeftItem[] } {
  const changes = m.changes.s === 'done' ? m.changes.v : null
  const drawn: { mg: KlMagnifier; flag: KlFlag; frame: string }[] = []
  const left: LeftItem[] = []
  if (!changes || m.ranges.s !== 'done') return { drawn, left }
  for (const [i, flag] of [...changes.flags].sort(([a], [b]) => a - b)) {
    const r = m.rows[i]
    const pair = r && flag.words === 'may swap' ? magPair(m, g, r) : null
    if (!r || !pair) continue
    const mg = magnifierOf(m, g, r)
    if (!mg || drawn.some((o) => o.mg.box.x0 < mg.box.x1 && mg.box.x0 < o.mg.box.x1 && o.mg.box.y0 < mg.box.y1 && mg.box.y0 < o.mg.box.y1)) {
      const gap = marginOf(m.labels, r.advancement!, pair.n.advancement!)
      // spoken, `apart` follows the figure, before a clause the margin adds (`under 1 second apart, the same to …`)
      const [said, ...more] = gap.spoken.split(', ')
      const pairOf = `${name(r.planet!)} and ${name(pair.n.planet!)}`
      left.push({ text: `the ${m.labels.num(`×${pair.Z}`)} magnifier of ${pairOf}, ${gap.text} apart`, spoken: [`the ${m.labels.num(String(pair.Z))} times magnifier of ${pairOf}, ${said} apart`, ...more].join(', ') })
      continue
    }
    drawn.push({ mg, flag, frame: drawn.length ? `kl-mag${drawn.length + 1}` : 'kl-mag' })
  }
  return { drawn, left }
}

/** The x-extents of the insets drawn over row `i` (§13.4), which Rāhu's labels make room for. */
const insetsOver = (drawn: readonly { mg: KlMagnifier }[], i: number): [number, number][] => drawn.filter((o) => i >= o.mg.r.i && i <= o.mg.n.i).map((o) => [o.mg.box.x0, o.mg.box.x1])

/** A thing the drawing left out for want of room (SCOPE C21): its words in the note and its title, and spoken (§5). */
interface LeftItem {
  text: string
  spoken: string
}

/**
 * What the drawing at a step leaves out for want of room (SCOPE C21, C64; IN-karaka §2, §13.4), the grahas as `name`
 * names them: Rāhu's construction labels that neither his span nor the room beyond it holds (`d 15°34′45″ of Ra`,
 * `30° − d of Ra`), and each magnifier inset the plot has no room for. Laid out by the functions the drawing is laid out
 * by (`rahuAt`, `rahuCons`, `magnifiers`, his labels about the insets drawn over his row). None under an unknown time.
 */
function leftItems(m: KlModel, g: KlGeom, step: number, measure: MeasureFn, name: Namer = CODE): LeftItem[] {
  const ra = rahuAt(m, g, step)
  const mags = (step === 0 || step === 5) && !m.unknown && m.day.s !== 'done' && m.day.s !== 'pending' ? magnifiers(m, g, name) : null
  const row = m.rows.find((r) => r.planet === 'Ra')?.i ?? -1
  return [...(ra ? rahuLeft(m, ra, rahuCons(m, g.cols.f, ra, measure, mags ? insetsOver(mags.drawn, row) : []), name) : []), ...(mags?.left ?? [])]
}

/**
 * What the drawing leaves out (`leftItems`), written: the card's note (the kit's left-out ladder, down to `+N`) and its
 * title. The grahas as `name` names them (MARKED for the note's runs at rest, IN-karaka §2).
 */
export function leftOut(m: KlModel, g: KlGeom, step: number, measure: MeasureFn, name: Namer = CODE): string[] {
  return leftItems(m, g, step, measure, name).map((x) => x.text)
}

/**
 * What the drawing leaves out (`leftItems`), spoken: the spoken list's last line and Copy as text, never ° ′ ″, × or −
 * (IN-karaka §5; review 2 of the S11 wave 3: the note's written words stood in the list), the grahas by their codes.
 */
export function leftOutSpoken(m: KlModel, g: KlGeom, step: number, measure: MeasureFn): string[] {
  return leftItems(m, g, step, measure).map((x) => x.spoken)
}

/**
 * Where the inset's gap figure, `fw` px wide, stands beside a tick at `tick` in its row (§13.4): its left edge at the
 * first place past the tick on side `side` (1 after it, −1 before it) where the figure stands MAG_CLEAR from every one of
 * the row's strokes (`marks`, x-extents: the tick's, its caps, chevrons and bracket, and `×Z`), inside the window
 * [w0, w1]; null where the row has no such place on that side (review 1 of the S11 wave 4: only the place MAG_CLEAR past
 * the tick's stroke was tried, so a bracket or caps beside the tick left the figure out of an otherwise empty row).
 */
function figureAt(marks: readonly [number, number][], tick: number, side: 1 | -1, fw: number, w0: number, w1: number): number | null {
  let x = side > 0 ? Math.max(w0, tick + TICK_HALF + MAG_CLEAR) : Math.min(w1 - fw, tick - TICK_HALF - MAG_CLEAR - fw)
  for (;;) {
    if (x < w0 || x + fw > w1) return null
    const met = marks.filter(([u, v]) => v > x - MAG_CLEAR && u < x + fw + MAG_CLEAR)
    if (!met.length) return x
    // past the strokes it meets, going on away from the tick (each step moves x on, so the search ends)
    x = side > 0 ? Math.max(...met.map(([, v]) => v)) + MAG_CLEAR : Math.min(...met.map(([u]) => u)) - MAG_CLEAR - fw
  }
}

/**
 * The magnifier of a flagged pair (§13.4): its frame, the two rows' bands, ticks and margin step at ×Z, `×Z`, and the
 * pair's gap figure.
 */
function magnifier(sb: SceneBuilder, m: KlModel, mg: KlMagnifier, flag: KlFlag, frame: string): void {
  const ranges = m.ranges.s === 'done' ? m.ranges.v : null
  const r = mg.r
  if (!ranges || !mg.r.planet || !mg.n.planet || mg.r.advancement === null || mg.n.advancement === null) return
  const { box, n } = mg
  sb.frame(frame, { kind: 'ruler', f: mg.f })
  sb.rect('static', box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 'kl-mag', { stroked: true })
  const rTop = rowTop(r.i)
  const nTop = rowTop(n.i)
  const margin = marginOf(m.labels, mg.r.advancement, mg.n.advancement)
  const z = sb.text({
    id: `p:mag:${r.i}`,
    x: box.x0 + 4,
    y: baseAt(rTop + KL_ROW / 2, SMALL_PX),
    text: m.labels.num(`×${mg.Z}`),
    size: SMALL_PX,
    weight: 400,
    cls: 'kl-mag-t',
    title: `Magnifier, ${mg.Z} times: ${mg.r.planet} and ${mg.n.planet}, ${margin.text} apart at the birth; ${eventWords(flag.event, m.names)} ${atOffset(m, flag.event.atMs)}, within ${uText(m)}.`,
  })
  // each row's window: the inset less MAG_CLEAR at each side of its frame, the upper row's from MAG_CLEAR after `×Z`
  const w1 = box.x1 - MAG_CLEAR
  const xa = rulerX(mg.f, mg.r.advancement)
  const xb = rulerX(mg.f, mg.n.advancement)
  const rMarks = magBand(sb, mg.f, frame, mg.r.planet, ranges.byPlanet[mg.r.planet] ?? NO_RANGE, rTop, z.box.x1 + MAG_CLEAR, w1, xa)
  const nMarks = magBand(sb, mg.f, frame, mg.n.planet, ranges.byPlanet[mg.n.planet] ?? NO_RANGE, nTop, box.x0 + MAG_CLEAR, w1, xb)
  sb.line('static', [xa, rTop + TICK_TOP], [xa, rTop + TICK_BOTTOM], 'kl-mag-tk', { frame: { name: frame, v: mg.r.advancement } })
  sb.line('static', [xb, nTop + TICK_TOP], [xb, nTop + TICK_BOTTOM], 'kl-mag-tk', { frame: { name: frame, v: mg.n.advancement } })
  sb.path(
    'static',
    [
      [
        [xa, rTop + TICK_BOTTOM],
        [xa, rTop + KL_ROW],
        [xb, rTop + KL_ROW],
        [xb, nTop + TICK_TOP],
      ],
    ],
    'kl-mg kl-vary',
  )
  // the gap figure (review b2 of the S11 green-up: the inset gave none, the Margin cell reads `may swap`): the margin as
  // the Margin column writes it, beside the upper row's tick (after it, else before it), else beside the lower row's,
  // inside the window and MAG_CLEAR from that row's strokes and `×Z`; none where neither row has room
  const fw = sb.measure(margin.text, SMALL_PX, 400)
  const rows: { top: number; tick: number; marks: [number, number][] }[] = [
    { top: rTop, tick: xa, marks: [[xa - TICK_HALF, xa + TICK_HALF], ...rMarks, [z.box.x0, z.box.x1]] },
    { top: nTop, tick: xb, marks: [[xb - TICK_HALF, xb + TICK_HALF], ...nMarks] },
  ]
  const spot = rows
    .flatMap((row) => [figureAt(row.marks, row.tick, 1, fw, box.x0 + MAG_CLEAR, w1), figureAt(row.marks, row.tick, -1, fw, box.x0 + MAG_CLEAR, w1)].map((x) => ({ x, row })))
    .find((c): c is { x: number; row: (typeof rows)[number] } => c.x !== null)
  if (spot) {
    sb.text({
      id: `p:magd:${r.i}`,
      x: spot.x,
      y: baseAt(spot.row.top + KL_ROW / 2, SMALL_PX),
      text: margin.text,
      size: SMALL_PX,
      weight: 400,
      cls: 'kl-dl kl-mag-d',
      title: `${mg.r.planet} and ${mg.n.planet} are ${margin.text} apart at the birth.${margin.title ? ` ${margin.title}` : ''}`,
    })
    sb.count('magFigures')
  }
  sb.count('magnifiers')
}

/** A rank's run of holders as one item: its grahas (`Sa`, `Mo/Sa`, a tie, before its `tie`) or `—` vacant. */
const runItem = (l: KlLabels, run: KlDayRun): string => (run.planets.length ? run.planets.map((p) => (l.solo ? l.name(p) : l.ab(p))).join('/') : '—')
/**
 * A run's grahas in words (Latin letters only): `Sa`, a tie `Mo and Sa tied` (the kārakāṃśa's `tied as AK`; review 3 of
 * the JA layers: the holders said `then Mo and Sa until …` where the kārakāṃśa said the same run `tied`), `no graha`.
 */
const runWho = (run: KlDayRun): string => (run.planets.length > 1 ? `${joinAnd(run.planets)} tied` : run.planets.length ? run.planets[0]! : 'no graha')

/**
 * Runs in turn in words: each but the last `until` its end on the turn clock, a run under a second `for under 1 s`
 * (review 3 of the JA layers: `then Su and Ve until 11:56:03, then Ve until 11:56:03` gave two holders one end).
 */
function inTurn<T extends { start: number; end: number }>(clock: Clock, runs: readonly T[], who: (run: T) => string): string {
  const at = turnClock(clock, runs)
  return runs.map((run, i) => `${who(run)}${i === runs.length - 1 ? '' : (run.end - run.start) * 86_400 < 1 ? ' for under 1 s' : ` until ${at(run.end)}`}`).join(', then ')
}

/**
 * A rank's holders over the day in words (Latin letters only; the Cara kāraka table's title too): `held by Sa all day`,
 * `held by Sa until 08:51, then Mo`, on the app's clock (`clock`).
 */
export function holdersWords(clock: Clock, rk: KlDayRank): string {
  if (rk.runs.length === 1) return `held by ${runWho(rk.runs[0]!)} all day`
  return `held by ${inTurn(clock, rk.runs, runWho)}`
}

/**
 * The clock for runs in turn: to the minute, or to the second where a run between two named ends lasts under a minute
 * (review 2: `held by Sa until 14:34, then Mo and Sa until 14:34, then Mo` said a run of 2 s in two equal times, and
 * `until 11:59, then no graha until 12:00` a vacancy of 2 s as a minute's).
 */
function turnClock(clock: Clock, runs: readonly { end: number }[]): (jd: number) => string {
  const ends = runs.slice(0, -1).map((run) => run.end)
  const seconds = ends.some((t, i) => i > 0 && (t - ends[i - 1]!) * 86_400 < 60)
  return (jd) => clock(jd, seconds)
}

/** The one graha a rank has all day, or null where it changes hands (or is vacant). */
export const holderAllDay = (rk: KlDayRank): PlanetId | null => (rk.runs.length === 1 && rk.runs[0]!.planets.length === 1 ? rk.runs[0]!.planets[0]! : null)

/** A rank's advancement over the day (truncated to the minute; one figure where the two are equal). */
const dayRange = (m: KlModel, rk: KlDayRank): string | null => (rk.lo === null || rk.hi === null ? null : m.labels.num(karakaDayRange(rk.lo, rk.hi)))
const dayRangeSpoken = (m: KlModel, rk: KlDayRank): string | null => {
  if (rk.lo === null || rk.hi === null) return null
  const a = m.labels.deltaSpoken(rk.lo)
  const b = m.labels.deltaSpoken(rk.hi)
  return a === b ? a : `${a} to ${b}`
}

/**
 * A row's holders in turn in the Graha column, the shared arrow between them, `+n` for those that do not fit, a tied run
 * followed by `tie` (as the kārakāṃśa row's). Holders that vary over the day are the Varies mark's grey over its dotted
 * rule, the table's ink (W16, W17; review 3 of the JA layers: the ladder drew them in the text ink beside the table's
 * grey); a run held all day (a tie all day) keeps the codes' ink.
 */
function holdersInTurn(sb: SceneBuilder, m: KlModel, g: KlGeom, r: KlRow, rk: KlDayRank, mid: number, data: Record<string, string | number>, advW: number): void {
  const l = m.labels
  const items = rk.runs.map((run) => ({ who: runItem(l, run), tie: run.planets.length > 1 }))
  const lang = langOfText(l.solo ? l.nameLang(items.map((it) => it.who).join(' ')) : l.abLang)
  const varies = rk.runs.length > 1
  const room = (g.cols.narrow ? g.cols.f.x0 - 8 : g.cols.aEnd - advW - 8) - g.cols.gx
  const gap = ARROW_W + 2 * WORD_GAP
  const itemW = (it: (typeof items)[number]): number => sb.measure(it.who, ROW_PX, 600) + (it.tie ? WORD_GAP + sb.measure('tie', ROW_PX, 600) : 0)
  const width = (k: number): number => items.slice(0, k).reduce((s, it) => s + itemW(it), 0) + (k - 1) * gap + (k < items.length ? WORD_GAP + sb.measure(l.num(`+${items.length - k}`), ROW_PX, 400) : 0)
  let k = items.length
  while (k > 1 && width(k) > room) k--
  const title = `${r.karaka}: ${holdersWords(m.clock, rk)}.`
  const y = baseAt(mid, ROW_PX)
  const holders = rk.runs.map((run) => run.planets.join('/') || '-').join(' ')
  // holders in turn vary over the day: the shared Varies mark under them, as the table's (W8, W16; review 2)
  const rule = new VariesRule()
  const put = (t: SceneText): number => {
    rule.text(t.box)
    return t.box.x1
  }
  let x = g.cols.gx
  for (let i = 0; i < k; i++) {
    if (i > 0) {
      arrow(sb, x + WORD_GAP, mid)
      rule.gap()
      x += gap
    }
    const it = items[i]!
    x = put(sb.text({ id: `p:gh${i}:${r.i}`, x, y, text: it.who, size: ROW_PX, weight: 600, cls: varies ? 'kl-vy' : 'kl-g', ...lang, title, data: i === 0 ? { col: 'g', holders, ...data } : data }))
    if (it.tie) x = put(sb.text({ id: `p:ght${i}:${r.i}`, x: x + WORD_GAP, y, text: 'tie', size: ROW_PX, weight: 600, cls: varies ? 'kl-vy kl-tie' : 'kl-h kl-tie', title, data }))
  }
  if (k < items.length) put(sb.text({ id: `p:gh+:${r.i}`, x: x + WORD_GAP, y, text: l.num(`+${items.length - k}`), size: ROW_PX, weight: 400, cls: 'kl-h', title, data }))
  if (varies) rule.draw(sb, y)
  sb.count('holdersInTurn')
}

/** Two of a rank's day washes stand at least this far apart on the plot, else they are one (IN-karaka §13.6). */
export const DAY_WASH_GAP_MIN_PX = 1

/**
 * A rank's day range on the plot (IN-karaka §13.6): a wash per connected stretch of the union of its holders' ranges,
 * from the engine's ends, keyed by the rank (the range is the rank's), so no two washes abut (review 3 of the JA
 * layers: a wash per holder's stretch, abutting at fractional x, left a lighter seam where two met, and slivers under
 * 1e-6 px); the range's ends as full-height caps. Ranges under DAY_WASH_GAP_MIN_PX apart on the plot are connected: the
 * holders' ends meet where they cross, which the engine gives to its float error or its search's step (review b2r2 of
 * the S11 green-up: ends 1.9e-7 px apart stayed two rects, and their anti-aliased edges drew a seam). A range under
 * CAP_MIN wide is the ±U bracket's form (§13.4): a 1 px line at the row's middle per stretch and 4 px caps at its
 * ends; under BAND_MIN one full-height cap at its low end (review 2 of the S11 wave 4: two full-height caps 3.5 to 5 px
 * apart over a wash too narrow to see read as two ticks). Every mark is keyed by the rank.
 */
function dayBands(sb: SceneBuilder, g: KlGeom, rk: KlDayRank, top: number): void {
  const f = g.cols.f
  const y0 = top + TICK_TOP
  const y1 = top + TICK_BOTTOM
  const mid = top + KL_ROW / 2
  const union: [number, number][] = []
  for (const [lo, hi] of rk.runs.flatMap((run) => run.ranges.map((q): [number, number] => [q.lo, q.hi])).sort((a, b) => a[0] - b[0])) {
    const last = union[union.length - 1]
    if (last && rulerX(f, lo) - rulerX(f, last[1]) < DAY_WASH_GAP_MIN_PX) last[1] = Math.max(last[1], hi)
    else union.push([lo, hi])
  }
  const width = rk.lo === null || rk.hi === null ? null : rulerX(f, rk.hi) - rulerX(f, rk.lo)
  const wash = width === null || width >= CAP_MIN
  for (const [u, v] of width === null || width >= BAND_MIN ? union : []) {
    if (wash) sb.rect('static', rulerX(f, u), y0, rulerX(f, v) - rulerX(f, u), y1 - y0, 'kl-band', { frame: { name: 'kl', v: u }, data: { k: rk.karaka } })
    else sb.line('static', [rulerX(f, u), mid], [rulerX(f, v), mid], 'kl-band-e', { frame: { name: 'kl', v: u }, data: { k: rk.karaka } })
    sb.count(wash ? 'dayBands' : 'dayBrackets')
  }
  if (rk.lo === null || rk.hi === null || width === null) return
  const [c0, c1] = wash || width < BAND_MIN ? [y0, y1] : [mid - 2, mid + 2]
  sb.line('static', [rulerX(f, rk.lo), c0], [rulerX(f, rk.lo), c1], 'kl-band-e', { frame: { name: 'kl', v: rk.lo }, data: { k: rk.karaka } })
  if (width >= BAND_MIN) sb.line('static', [rulerX(f, rk.hi), c0], [rulerX(f, rk.hi), c1], 'kl-band-e', { frame: { name: 'kl', v: rk.hi }, data: { k: rk.karaka } })
}

/**
 * The day ladder under an unknown birth time (IN-karaka §13.6): one row per kāraka, each rank's holders in turn, its
 * day range, how often it changes hands, and its day line. While JA4 runs, the rows' codes alone (the host holds the
 * rest of the body as the series' area).
 */
function dayRest(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const d = m.day.s === 'done' ? m.day.v : null
  header(sb, m, g, { k: 'Kāraka', g: true, a: true, plot: true, d: 'Held', tl: DAY_HEAD_TITLE })
  rules(sb, g, rowTop, m.rows.length)
  const tl = g.cols.tl
  const fd: TimeFrame | null = d && tl ? { x0: tl.x0, W: KL_TL_W, t0: d.window.start, t1: d.window.end } : null
  if (fd) sb.frame('kl-day', { kind: 'time', f: fd })
  const hits: EvHit[] = []
  for (const r of m.rows) {
    const top = rowTop(r.i)
    const mid = top + KL_ROW / 2
    const y = baseAt(mid, ROW_PX)
    const data = { k: r.karaka, p: r.planet ?? '', row: r.i }
    sb.text({ id: `p:k:${r.i}`, x: g.cols.kx, y, text: r.karaka, size: ROW_PX, weight: 600, cls: 'kl-k', data: { col: 'k', ...data } })
    if (!d) continue
    if (r.schemeVacant || !r.day) {
      vacant(sb, g, r, mid, data)
      noMargin(sb, g, r, mid, NO_HOLDER_VACANT, data)
      continue
    }
    const rk = r.day
    const range = dayRange(m, rk)
    const advW = g.cols.narrow || range === null ? 0 : sb.measure(range, ROW_PX, 400)
    if (r.planet) grahaLabel(sb, m, g, r.planet, mid, data)
    else holdersInTurn(sb, m, g, r, rk, mid, data, advW)
    if (!g.cols.narrow && range !== null) {
      // the table's rule (Jaimini.tsx DayRange): the Varies mark where the range's two ends differ to the minute
      const varies = rk.lo !== null && rk.hi !== null && karakaDayRange(rk.lo, rk.lo) !== karakaDayRange(rk.lo, rk.hi)
      // a range whose ends differ is the Varies mark's grey, the table's ink (review 3 of the JA layers)
      const t = sb.text({ id: `p:a:${r.i}`, x: g.cols.aEnd, y, text: range, size: ROW_PX, weight: 400, cls: varies ? 'kl-vy' : 'kl-av', anchor: 'end', title: `${r.karaka} over the birth day: advanced ${range}.`, data: { col: 'adv', ...data } })
      if (varies) sb.line('static', [t.box.x0, t.y + VARIES_RULE_DEPTH], [t.box.x1, t.y + VARIES_RULE_DEPTH], 'kl-vyr')
    }
    dayBands(sb, g, rk, top)
    const changes = rk.runs.length - 1
    sb.text({ id: `p:d:${r.i}`, x: g.cols.dEnd, y, text: changes === 0 ? 'all day' : l.num(`${changes} change${changes === 1 ? '' : 's'}`), size: ROW_PX, weight: 400, cls: changes === 0 ? 'kl-dl' : 'kl-dl kl-cau', anchor: 'end', title: `${r.karaka}: ${holdersWords(m.clock, rk)}.`, data: { col: 'd', ...data } })
    if (fd) {
      sb.line('static', [fd.x0, mid], [fd.x0 + fd.W, mid], 'kl-tl', { frame: { name: 'kl-day', v: fd.t0 }, data: { k: r.karaka } })
      // a mark at each change of holder (changes that would meet, one mark with its count), keyed `<kāraka>:<run>` for
      // the e2e's T-TIME (the n-th change is the start of run n), titled with each change to the second (review 2)
      const marks = evMarks(sb, m, fd, fd.x0 + fd.W, mid, rk.runs.slice(1).map((run, j) => ({ run, j: j + 1 })), (x) => x.run.start)
      const say = (items: { run: KlDayRun; j: number }[]): EvSaid => {
        const said = items.map(({ run, j }) => `${runWho(rk.runs[j - 1]!)} to ${runWho(run)} at ${m.clock(run.start, true)}`).join('; ')
        // spoken as the holders in turn are (`then`, §13.6): `Sa until 08:51:33, then Mo`
        const spoken = items.map(({ run, j }) => `${runWho(rk.runs[j - 1]!)} until ${m.clock(run.start, true)}, then ${runWho(run)}`).join('; ')
        const head = items.length === 1 ? r.karaka : `${r.karaka}, ${l.num(String(items.length))} changes`
        return { ids: items.map(({ j }) => `${r.karaka}:${j}`), title: `${head}: ${said}.`, spoken: `${head}: ${spoken}` }
      }
      marks.forEach((mk, k) => {
        const { ids, title } = say(mk.items)
        const data = { k: r.karaka, id: ids[0]!, ...(ids.length > 1 ? { ids: ids.join(' '), n: ids.length } : {}) }
        evMark(sb, m, 'kl-day', fd, mk, mid, 'kl-ev kl-cau', data, `p:tln:${r.karaka}:${k}`, title)
      })
      hits.push(...evTargets(marks, mid, say))
    }
  }
  if (d && fd) tlAxis(sb, m, g, 'kl-day', fd, [`0${NBSP}h`, `${Math.round((d.window.end - d.window.start) * 24)}${NBSP}h`])
  for (const r of m.rows) sb.hit(`r${r.i}`, hitBox(g, rowTop(r.i), KL_ROW), rowSpoken(m, r), { k: r.karaka, p: r.planet ?? '' })
  for (const h of hits) evHit(sb, h)
}

const NO_HOLDER_VACANT = 'A vacant role has no holder.'

/**
 * One piece of a row of texts and arrows laid out left to right; `marked` a text the Varies mark is under (a fact that
 * varies over the day, W8, W14), which the rule runs under; the rule breaks at every other text (the role, the `D9`
 * label, a separator, a fact that holds all day) and at each arrow.
 */
type Piece = { arrow: true } | { arrow?: false; id: string; text: string; weight: 400 | 500 | 600; cls: string; marked?: boolean; lang?: string | undefined; data?: Record<string, string | number> }

/**
 * Which facts of the kārakāṃśa vary over the birth day (W8, W14; IN-karaka §13.6), each decided on its own: its grahas
 * (and a tie's `tie` with them) where the day has more than one AK item (a graha, or grahas tied, `karakamshaGroups`),
 * its sign where the day's D9 signs (JA4's `d9Sign`, none on a tie) are more than one. The AK can change hands while its
 * navāṃśa holds (1986-01-14, Chennai: the Sun hands AK to Venus, both in D9 Sg), and hold while its navāṃśa changes
 * (1986-03-01: Ve, D9 Ta then Ge).
 */
export function karakamshaVaries(d: KlDay): { grahas: boolean; signs: boolean } {
  const signs = new Set(d.karakamsha.flatMap((run) => run.entries.flatMap((e) => (e.d9Sign === null ? [] : [e.d9Sign]))))
  return { grahas: karakamshaGroups(d).length > 1, signs: signs.size > 1 }
}

/**
 * The kārakāṃśa row over the birth day (IN-karaka §13.6): `AK Sa → D9 Cp · Mo/Sa tie · Mo → D9 Cp Aq`, each AK of the day
 * with the D9 signs of its stretches, a tie for the AK its own item (JA4 gives no sign there; review 2: `Mo → D9 tie Cp`
 * mixed the tie into the sign list), each fact in the Varies mark where it varies (`karakamshaVaries`), the times in the
 * titles. Where that does not fit the content, `AK → D9` and the day's signs (and `tie` where the AK ties).
 */
function dayKarakamsha(sb: SceneBuilder, m: KlModel, g: KlGeom, d: KlDay): void {
  const l = m.labels
  const mid = g.kkTop + KL_KK / 2
  const y = baseAt(mid, ROW_PX)
  const label = sb.text({ id: 'p:kk', x: g.cols.kx, y, text: 'Kārakāṃśa', size: HEAD_PX, weight: 500, cls: 'kl-h', lang: 'sa-Latn' })
  const x0 = label.box.x1 + WORD_GAP <= g.cols.gx ? g.cols.gx : label.box.x1 + 8
  const groups = karakamshaGroups(d)
  const vary = karakamshaVaries(d)
  // a fact that varies over the day is the Varies mark's grey, the card's ink (W16, W17; review 3 of the JA layers: the
  // ladder drew it in the text ink beside the card's grey); one that holds all day is the text ink, and `tie` the heads'
  // grey (review 1 of the S11 wave 3: the whole row was marked wherever the kārakāṃśa's runs were more than one)
  const value = (on: boolean): string => (on ? 'kl-vy' : 'kl-g')
  const sign = (s: number, id: string): Piece => ({ id, text: l.solo ? l.signName(s) : l.signAb(s), weight: 600, cls: value(vary.signs), marked: vary.signs, lang: l.solo ? l.nameLang(l.signName(s)) : l.abLang, data: { col: 'kk' } })
  const tie = (id: string): Piece => ({ id, text: 'tie', weight: 600, cls: vary.grahas ? 'kl-vy kl-tie' : 'kl-h kl-tie', marked: vary.grahas, data: { col: 'kk' } })
  const ak: Piece = { id: 'p:kk-k0', text: m.names[0] ?? 'AK', weight: 600, cls: 'kl-k' }
  const full: Piece[] = [ak]
  groups.forEach((gp, i) => {
    if (i > 0) full.push({ id: `p:kk-sep${i}`, text: '·', weight: 400, cls: 'kl-h' })
    const who = gp.planets.map((p) => (l.solo ? l.name(p) : l.ab(p))).join('/')
    full.push({ id: `p:kk-g${i}`, text: who, weight: 600, cls: value(vary.grahas), marked: vary.grahas, lang: l.solo ? l.nameLang(who) : l.abLang })
    if (gp.signs.length) full.push({ arrow: true }, { id: `p:kk-v${i}`, text: 'D9', weight: 400, cls: 'kl-h' })
    gp.signs.forEach((s, j) => full.push(sign(s, `p:kk-s${i}-${j}`)))
    if (gp.planets.length > 1) full.push(tie(`p:kk-t${i}`))
  })
  const all = [...new Set(groups.flatMap((gp) => gp.signs))]
  const short: Piece[] = [ak, { arrow: true }, { id: 'p:kk-v0', text: 'D9', weight: 400, cls: 'kl-h' }, ...all.map((s, j) => sign(s, `p:kk-s0-${j}`)), ...(groups.some((gp) => gp.planets.length > 1) ? [tie('p:kk-t0')] : [])]
  const widthOf = (ps: readonly Piece[]): number => ps.reduce((s, p, i) => s + (i ? WORD_GAP : 0) + (p.arrow ? ARROW_W : sb.measure(p.text, ROW_PX, p.weight)), 0)
  const pieces = x0 + widthOf(full) <= g.cols.cEnd ? full : short
  const title = `${karakamshaDayWords(m.clock, d)}.`
  const rule = new VariesRule()
  let x = x0
  pieces.forEach((p, i) => {
    if (i) x += WORD_GAP
    if (p.arrow) {
      arrow(sb, x, mid)
      rule.gap()
      x += ARROW_W
      return
    }
    const t = sb.text({ id: p.id, x, y, text: p.text, size: ROW_PX, weight: p.weight, cls: p.cls, ...langOfText(p.lang), title, ...(p.data ? { data: p.data } : {}) })
    // the Varies mark under the facts that vary alone: the row's `AK` names the role, and `D9` and ` · ` label and part
    // the items, none of which can vary (W8; review b2 of the S11 green-up: the rule began under `AK`; review b2r2: it ran
    // on under `D9` and ` · `), and a fact that holds all day is not marked (W14; review 1 of the S11 wave 3)
    if (p.marked) rule.text(t.box)
    else rule.gap()
    x = t.box.x1
  })
  rule.draw(sb, y)
  sb.count('karakamshaDay')
}

/**
 * The AKs of the day in the order they first hold, each with the D9 signs of its stretches in turn; a tie for the AK
 * (several AKs over one stretch) is its own item, its grahas together, with the signs the engine gives them (JA4 gives
 * none on a tie: `d9Sign` null): the ladder's kārakāṃśa row and the Kārakāṃśa card read the day alike (IN-karaka §13.6).
 */
export function karakamshaGroups(d: KlDay): { planets: PlanetId[]; signs: number[] }[] {
  const groups: { planets: PlanetId[]; signs: number[] }[] = []
  for (const run of d.karakamsha) {
    const planets = run.entries.map((e) => e.planet)
    const key = planets.join('/')
    const gp = groups.find((q) => q.planets.join('/') === key) ?? groups[groups.push({ planets, signs: [] }) - 1]!
    for (const e of run.entries) if (e.d9Sign !== null && !gp.signs.includes(e.d9Sign)) gp.signs.push(e.d9Sign)
  }
  return groups
}

/**
 * The kārakāṃśa over the day in words (Latin letters only): `Sa Cp until 08:51, then Mo and Sa tied as AK until
 * 08:51:19, then Mo Cp`, on the clock of `holdersWords`.
 */
export function karakamshaDayWords(clock: Clock, d: KlDay): string {
  const one = (run: KlDay['karakamsha'][number]): string => {
    const each = run.entries.map((e) => (e.d9Sign === null ? e.planet : `${e.planet} ${signAbbr(e.d9Sign, 'en')}`))
    return run.entries.length > 1 ? `${joinAnd(each)} tied as AK` : each.join('')
  }
  if (d.karakamsha.length === 1) return `D9 sign of the AK over the birth day: ${one(d.karakamsha[0]!)} all day`
  return `D9 sign of the AK over the birth day: ${inTurn(clock, d.karakamsha, one)}`
}

// ---------------------------------------------------------------------------------------------- the state layer

/**
 * The washes over the base: the rows of a kāraka linked by a hover (`--bg-hover`), and the selected graha's rows
 * (`--accent-wash` and a 2 px `--accent` edge), in the step's own rows.
 */
export function stateKaraka(base: Scene, m: KlModel, step: number, selected: PlanetId | null, linked: string | null, measure: MeasureFn): Scene {
  const g = geometry(m, base)
  const sb = SceneBuilder.over(base, measure)
  if (linked)
    for (const r of m.rows)
      if (r.karaka === linked && r.planet) for (const b of grahaRows(m, g, step, r.planet)) sb.rect('dynamic', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'kl-hov')
  if (selected)
    for (const b of grahaRows(m, g, step, selected)) {
      sb.rect('dynamic', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'kl-sel')
      sb.rect('dynamic', b.x0, b.y0, 2, b.y1 - b.y0, 'kl-edge')
    }
  return sb.build()
}

// ---------------------------------------------------------------------------------------------- motion frames

type LineMark = Extract<Mark, { t: 'line' }>

/**
 * When a changed label is gone and when its successor comes, as the tween's eased progress: an old label fades out
 * over the tween's first `--dur-fast` and a new one in over its last (INSTRUMENTS §1.6), so the two never stand
 * together (IN-karaka §4).
 */
export interface MotionWindow {
  out: number
  in: number
}

/** The window of a tween of `durMs` whose changed labels cross-fade in `fastMs`, under the tween's easing. */
export function motionWindow(durMs: number, fastMs: number, ease: (t: number) => number): MotionWindow {
  const f = durMs > 0 ? Math.min(0.5, fastMs / durMs) : 0.5
  return { out: ease(f), in: ease(1 - f) }
}

/** The samples of eased progress a plan checks a moving label's path at. */
const PATH_SAMPLES = 100

/** A text's box between its two poses. */
const boxAt = (u: Box, v: Box, p: number): Box => ({ x0: u.x0 + (v.x0 - u.x0) * p, y0: u.y0 + (v.y0 - u.y0) * p, x1: u.x1 + (v.x1 - u.x1) * p, y1: u.y1 + (v.y1 - u.y1) * p })

/** A text and a tick: the tick (2 px) crosses the text's box. */
function strikes(t: LineMark, b: Box): boolean {
  const c = clipToBox(t.p0, t.p1, grow(b, TICK_HALF))
  return !!c && c[1] - c[0] > 1e-9
}

/**
 * The in-between frames from scene `a` to scene `b` (Show how's DERIVE, a scheme change's SHIFT; IN-karaka §4), planned
 * once: the returned function gives the frame at eased progress p. Each graha's tick moves from its line in `a` to its
 * line in `b`. A pose text that keeps its words, anchor and place stays; one that keeps its words and anchor moves (not
 * Rāhu's construction labels, which fade with his circle and line), unless at some point of its path it comes within TEXT_GAP_PX of another text then drawn, or a moving tick crosses
 * it; every other pose text is a changed label, the old one fading out by `w.out` and the new one in from `w.in`, and a
 * changed label that a moving tick crosses while it fades goes at the start or comes at the end. Of the static marks,
 * what both scenes draw stays: a mark both draw whole, and the stretches of the strokes and rects both draw at one
 * place (a rule broken about different labels in each keeps what both draw), broken about the moving labels; the rest
 * of each scene, its ticks of that scene only included, fades with its changed labels (`a`'s out by `w.out`, `b`'s in
 * from `w.in`): the frame at p ≤ 0 is `a`'s cold scene and at p ≥ 1 `b`'s, every static mark and pose text of it. The frame stands in for the static and state layers and hides the committed scene's pose texts; the state layer's
 * washes of each scene (`wash`: the selected and the linked rows, `stateKaraka`) move with their rows (`washesAt`), so
 * a selection never blinks off while the rows move.
 */
export function motionPlan(a: Scene, b: Scene, w: MotionWindow, wash: { a: readonly Mark[]; b: readonly Mark[] } = { a: [], b: [] }): (p: number) => MotionFrame {
  const ticks = (s: Scene): Map<string, LineMark> => {
    const out = new Map<string, LineMark>()
    for (const mk of s.static) {
      const id = tickOf(mk)
      if (id !== null && mk.t === 'line') out.set(id, mk)
    }
    return out
  }
  const ta = ticks(a)
  const tb = ticks(b)
  const lerp = (u: number, v: number, p: number): number => u + (v - u) * p
  const moving = [...ta.keys()].filter((id) => tb.has(id)).map((id) => ({ u: ta.get(id)!, v: tb.get(id)! }))
  const tickAt = (t: { u: LineMark; v: LineMark }, p: number): LineMark => ({ ...t.v, p0: [lerp(t.u.p0[0], t.v.p0[0], p), lerp(t.u.p0[1], t.v.p0[1], p)], p1: [lerp(t.u.p1[0], t.v.p1[0], p), lerp(t.u.p1[1], t.v.p1[1], p)] })
  const struck = (box: Box, p0: number, p1: number): boolean => {
    for (let k = 0; k <= PATH_SAMPLES; k++) {
      const p = lerp(p0, p1, k / PATH_SAMPLES)
      if (moving.some((t) => strikes(tickAt(t, p), box))) return true
    }
    return false
  }
  // the static marks both scenes share, in a's order: a mark both draw whole, else the stretches of its strokes and
  // rects that both draw (review 3 of the JA layers: a rule broken about different labels in each pose, the birth rule,
  // matched as a whole and so left every in-between frame), each stretch once
  const keyOf = (mk: Mark): string => JSON.stringify(unframed(mk))
  const plain = (s: Scene): Mark[] => s.static.filter((mk) => tickOf(mk) === null).map(unframed)
  const pa0 = plain(a)
  const pb0 = plain(b)
  const inA = new Set(pa0.map(keyOf))
  const inB = new Set(pb0.map(keyOf))
  const cover = (ms: readonly Mark[], other: ReadonlySet<string>): Map<string, Iv[]> => {
    const by = new Map<string, Iv[]>()
    for (const mk of ms) if (!other.has(keyOf(mk))) for (const st of stretchesOf(mk) ?? []) by.set(st.key, [...(by.get(st.key) ?? []), [st.lo, st.hi]])
    return by
  }
  const covB = cover(pb0, inA)
  const left = new Map([...cover(pa0, inB)].map(([k, v]) => [k, meet(unite(v), unite(covB.get(k) ?? []))]))
  // a stroke or rect both poses draw, broken about different labels (the birth rule about the nearest change's label,
  // which the other scheme does not draw): inside the extent both draw (`inner`), what either pose draws and the other
  // does not is the line's own, drawn at full ink through the tween and broken about each text the frame draws where it
  // stands (`gaps`); only past that extent does a pose's own part fade (review 2 of the S11 wave 3: the eight-kāraka
  // pose's part faded out with its label, the seven-kāraka pose's came in late, and at 50 % the birth rule stood broken
  // about a label already gone)
  const spans = (ms: readonly Mark[]): Map<string, { st: Stretch; ivs: Iv[] }> => {
    const by = new Map<string, { st: Stretch; ivs: Iv[] }>()
    for (const mk of ms)
      for (const st of stretchesOf(mk) ?? []) {
        const got = by.get(st.key)
        if (got) got.ivs.push([st.lo, st.hi])
        else by.set(st.key, { st, ivs: [[st.lo, st.hi]] })
      }
    return by
  }
  const sa = spans(pa0)
  const sbs = spans(pb0)
  const hull = (ivs: readonly Iv[]): Iv => [Math.min(...ivs.map((x) => x[0])), Math.max(...ivs.map((x) => x[1]))]
  const inner = new Map<string, Iv>()
  for (const [k, u] of sa) {
    const v = sbs.get(k)
    if (!v) continue
    const [ha, hb] = [hull(u.ivs), hull(v.ivs)]
    const iv: Iv = [Math.max(ha[0], hb[0]), Math.min(ha[1], hb[1])]
    if (iv[1] - iv[0] > 1e-9) inner.set(k, iv)
  }
  const gaps: FramePart[] = [...inner].flatMap(([k, iv]): FramePart[] => {
    const [u, v] = [unite(sa.get(k)!.ivs), unite(sbs.get(k)!.ivs)]
    const ivs = meet(u, v).reduce((acc, [p, q]) => cut(acc, p, q), meet(unite([...u, ...v]), [iv]))
    return ivs.length ? [{ st: sa.get(k)!.st, ivs }] : []
  })
  const chrome: FramePart[] = []
  for (const mk of pa0) {
    if (inB.has(keyOf(mk))) {
      chrome.push({ mark: mk })
      continue
    }
    for (const st of stretchesOf(mk) ?? []) {
      const rest = left.get(st.key) ?? []
      const mine = meet(rest, [[st.lo, st.hi]])
      if (!mine.length) continue
      left.set(
        st.key,
        mine.reduce((acc, [u, v]) => cut(acc, u, v), rest),
      )
      chrome.push({ st, ivs: mine })
    }
  }
  // each pose's own marks and its ticks of that pose only: the rest of each stroke and rect past what the other pose
  // draws, any other mark whole; the old pose's fade out with its changed labels by w.out and the new pose's in with
  // theirs from w.in (review 3 of the JA layers, rerun: the new pose's staircase and Rāhu's tick, circle and line came
  // only at the commit, after their labels had faded in)
  const ownOf = (s: Scene, other: readonly Mark[], inOther: ReadonlySet<string>, otherTicks: ReadonlyMap<string, LineMark>): FramePart[] => {
    const cov = new Map<string, Iv[]>()
    for (const mk of other) for (const st of stretchesOf(mk) ?? []) cov.set(st.key, [...(cov.get(st.key) ?? []), [st.lo, st.hi]])
    return s.static.flatMap((raw): FramePart[] => {
      const id = tickOf(raw)
      const mk = unframed(raw)
      if (id !== null) return otherTicks.has(id) ? [] : [{ mark: mk }]
      if (inOther.has(keyOf(mk))) return []
      const sts = stretchesOf(mk)
      if (!sts) return [{ mark: mk }]
      return sts.flatMap((st): FramePart[] => {
        const ivs = [...(cov.get(st.key) ?? []), ...(inner.has(st.key) ? [inner.get(st.key)!] : [])].reduce((acc, [u, v]) => cut(acc, u, v), [[st.lo, st.hi]] as Iv[])
        return ivs.length ? [{ st, ivs }] : []
      })
    })
  }
  const aOwn = ownOf(a, pb0, inB, tb)
  const bOwn = ownOf(b, pa0, inA, ta)
  // the pose texts: still, moving, or changed (old and new)
  const pa = new Map(a.text.filter(isPoseText).map((t) => [t.id, t]))
  const pb = new Map(b.text.filter(isPoseText).map((t) => [t.id, t]))
  const same = (u: SceneText, v: SceneText): boolean => u.text === v.text && u.anchor === v.anchor && u.size === v.size && u.weight === v.weight && u.cls === v.cls && u.lang === v.lang
  const still: SceneText[] = b.text.filter((t) => !isPoseText(t))
  let movers: { u: SceneText; v: SceneText }[] = []
  const olds: SceneText[] = []
  const news: SceneText[] = []
  for (const id of new Set([...pa.keys(), ...pb.keys()])) {
    const u = pa.get(id)
    const v = pb.get(id)
    if (u && v && same(u, v) && u.x === v.x && u.y === v.y) still.push(v)
    // Rāhu's construction labels never move: his circle and line are a pose's marks and fade, so a label of theirs
    // fades with them (review 1 of the S11 wave 3: `d …` travelled to his new row without the circle)
    else if (u && v && same(u, v) && u.cls !== CONS_TEXT) movers.push({ u, v })
    else {
      if (u) olds.push(u)
      if (v) news.push(v)
    }
  }
  // a mover whose path meets another text then drawn, or a moving tick, is a changed label (repeated until none is)
  for (;;) {
    const oldsAt = (p: number): Box[] => (p < w.out ? olds.map((t) => t.box) : [])
    const newsAt = (p: number): Box[] => (p > w.in ? news.map((t) => t.box) : [])
    const bad = movers.filter((m) => {
      for (let k = 0; k <= PATH_SAMPLES; k++) {
        const p = k / PATH_SAMPLES
        const box = boxAt(m.u.box, m.v.box, p)
        const others = [...still.map((t) => t.box), ...oldsAt(p), ...newsAt(p), ...movers.filter((o) => o !== m).map((o) => boxAt(o.u.box, o.v.box, p))]
        if (others.some((o) => boxGap(box, o) < TEXT_GAP_PX - 1e-9)) return true
        if (moving.some((t) => strikes(tickAt(t, p), box))) return true
      }
      return false
    })
    if (!bad.length) break
    movers = movers.filter((m) => !bad.includes(m))
    for (const m of bad) {
      olds.push(m.u)
      news.push(m.v)
    }
  }
  // a changed label a moving tick crosses while it fades: gone at the start, or come at the end
  const departs = new Set(olds.filter((t) => struck(t.box, 0, w.out)))
  const arrives = new Set(news.filter((t) => struck(t.box, w.in, 1)))
  const stills: MotionText[] = still.filter(isPoseText).map((t) => ({ ...t, id: `${t.id}-m` }))
  return (p) => {
    // the first frame is a's cold scene and the last b's (review 3 of the JA layers: the last frame lacked b's own marks,
    // the margin staircase, Rāhu's circle, the axis's minor ticks); between them the shared chrome, each pose's own
    // marks as they fade, each stretch broken about the moving labels where they stand, and the moving ticks
    const cuts = movers.map((m) => grow(boxAt(m.u.box, m.v.box, p), 1.5))
    const drawn = (ps: readonly FramePart[], at: readonly Box[] = cuts): Mark[] => ps.flatMap((c) => ('mark' in c ? [c.mark] : stretchMarks(c.st, c.ivs, at)))
    const faded = (ps: readonly FramePart[], o: number): MotionMark[] => (o > 0 ? drawn(ps).map((mk) => ({ ...mk, opacity: o })) : [])
    // the changed labels the frame draws, which a gap's line keeps clear of as the scenes' lines do
    const shown = [...olds.filter((t) => !departs.has(t) && p < w.out), ...news.filter((t) => !arrives.has(t) && p > w.in)].map((t) => grow(t.box, 1.5))
    const marks: MotionMark[] =
      p <= 0
        ? a.static.map(unframed)
        : p >= 1
          ? b.static.map(unframed)
          : [...drawn(chrome), ...drawn(gaps, [...cuts, ...shown]), ...faded(aOwn, p >= w.out ? 0 : 1 - p / w.out), ...faded(bOwn, p <= w.in ? 0 : (p - w.in) / (1 - w.in)), ...moving.map((t) => unframed(tickAt(t, p)))]
    // over the static marks, as the state layer is over the static layer
    marks.push(...washesAt(wash.a, wash.b, p))
    const texts: MotionText[] = [...stills]
    for (const m of movers) texts.push({ ...m.v, id: `${m.v.id}-m`, x: lerp(m.u.x, m.v.x, p), y: lerp(m.u.y, m.v.y, p), box: boxAt(m.u.box, m.v.box, p) })
    for (const t of olds) {
      const o = p <= 0 ? 1 : departs.has(t) || p >= w.out ? 0 : 1 - p / w.out
      if (o > 0) texts.push({ ...t, id: `${t.id}-out`, opacity: o })
    }
    // at p ≥ 1 every new label is drawn whole, one that comes at the end too: the last frame is b's cold scene
    for (const t of news) {
      const o = p >= 1 ? 1 : arrives.has(t) || p <= w.in ? 0 : (p - w.in) / (1 - w.in)
      if (o > 0) texts.push({ ...t, id: `${t.id}-in`, opacity: o })
    }
    return { marks, texts, replaces: ['static', 'dynamic'], hideTexts: [...pb.keys()] }
  }
}

/**
 * A stretch of a static mark along one axis (the motion plan's shared chrome): a vertical (`v`) or horizontal (`h`)
 * stroke at `c`, or a rect's column (`r`) at x = `c`, `w` wide, from `lo` to `hi`; `key` its class, kind and place.
 */
interface Stretch {
  key: string
  kind: 'v' | 'h' | 'r'
  c: number
  w: number
  cls: string
  stroked: boolean
  lo: number
  hi: number
}
type Iv = readonly [number, number]
/** A static mark of a motion frame: a mark drawn whole, or a stretch's intervals, broken about the moving labels. */
type FramePart = { mark: Mark } | { st: Stretch; ivs: Iv[] }

/** A mark's stretches: a line's or an open path's axis-aligned strokes, a rect's column; null for any other mark. */
function stretchesOf(mk: Mark): Stretch[] | null {
  const base = { cls: mk.cls, stroked: mk.stroked }
  const of = (u: Pt, v: Pt): Stretch | null => {
    if (u[0] === v[0]) return { ...base, key: `${mk.cls}|${mk.stroked}|v|${u[0]}`, kind: 'v', c: u[0], w: 0, lo: Math.min(u[1], v[1]), hi: Math.max(u[1], v[1]) }
    if (u[1] === v[1]) return { ...base, key: `${mk.cls}|${mk.stroked}|h|${u[1]}`, kind: 'h', c: u[1], w: 0, lo: Math.min(u[0], v[0]), hi: Math.max(u[0], v[0]) }
    return null
  }
  const segs: [Pt, Pt][] = mk.t === 'line' ? [[mk.p0, mk.p1]] : mk.t === 'path' && !mk.closed ? mk.pieces.flatMap((pc) => pc.slice(1).map((v, i): [Pt, Pt] => [pc[i]!, v])) : []
  if (mk.t === 'rect') return [{ ...base, key: `${mk.cls}|${mk.stroked}|r|${mk.x}|${mk.w}`, kind: 'r', c: mk.x, w: mk.w, lo: mk.y, hi: mk.y + mk.h }]
  if (!segs.length) return null
  const out: Stretch[] = []
  for (const [u, v] of segs) {
    const st = of(u, v)
    if (!st) return null
    if (st.hi > st.lo) out.push(st)
  }
  return out
}

/** Intervals merged where they meet or overlap, in order. */
function unite(xs: readonly Iv[]): Iv[] {
  const out: [number, number][] = []
  for (const [u, v] of [...xs].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1]
    if (last && u <= last[1] + 1e-9) last[1] = Math.max(last[1], v)
    else out.push([u, v])
  }
  return out
}
/** Where two sets of intervals overlap. */
const meet = (a: readonly Iv[], b: readonly Iv[]): Iv[] =>
  a.flatMap(([u, v]) =>
    b.flatMap(([p, q]): Iv[] => {
      const lo = Math.max(u, p)
      const hi = Math.min(v, q)
      return hi - lo > 1e-9 ? [[lo, hi]] : []
    }),
  )
/** Intervals less [lo, hi]. */
const cut = (xs: readonly Iv[], lo: number, hi: number): Iv[] => xs.flatMap(([u, v]): Iv[] => (hi <= u || lo >= v ? [[u, v]] : ([[u, Math.min(v, lo)], [Math.max(u, hi), v]] as Iv[]).filter(([p, q]) => q - p > 1e-9)))

/** A stretch's shared intervals as marks, broken about each box of `cuts` it meets. */
function stretchMarks(st: Stretch, ivs: readonly Iv[], cuts: readonly Box[]): Mark[] {
  let xs: Iv[] = [...ivs]
  for (const b of cuts) {
    if (st.kind === 'h' ? b.y0 < st.c && b.y1 > st.c : b.x0 < st.c + st.w && b.x1 > st.c) xs = st.kind === 'h' ? cut(xs, b.x0, b.x1) : cut(xs, b.y0, b.y1)
  }
  const o = { cls: st.cls, stroked: st.stroked }
  return xs.map(([lo, hi]): Mark => (st.kind === 'v' ? { t: 'line', p0: [st.c, lo], p1: [st.c, hi], ...o } : st.kind === 'h' ? { t: 'line', p0: [lo, st.c], p1: [hi, st.c], ...o } : { t: 'rect', x: st.c, y: lo, w: st.w, h: hi - lo, ...o }))
}

/**
 * The state layer's washes at progress p of a tween from `a`'s to `b`'s: each class's rects (`kl-hov`, `kl-sel`,
 * `kl-edge`) paired in order and moved from one box to the other; a rect with no partner stands in its own half of the
 * tween. At p = 1 they are `b`'s, the committed scene's.
 */
export function washesAt(a: readonly Mark[], b: readonly Mark[], p: number): Mark[] {
  // exact at either end: a's boxes at p = 0, b's at p = 1
  const lerp = (u: number, v: number): number => u * (1 - p) + v * p
  const out: Mark[] = []
  for (const cls of new Set([...a, ...b].map((mk) => mk.cls))) {
    const ua = a.filter((mk) => mk.cls === cls)
    const ub = b.filter((mk) => mk.cls === cls)
    for (let i = 0; i < Math.max(ua.length, ub.length); i++) {
      const u = ua[i]
      const v = ub[i]
      if (u?.t === 'rect' && v?.t === 'rect') out.push({ ...v, x: lerp(u.x, v.x), y: lerp(u.y, v.y), w: lerp(u.w, v.w), h: lerp(u.h, v.h) })
      else if (u && !v && p < 0.5) out.push(u)
      else if (v && !u && p >= 0.5) out.push(v)
    }
  }
  return out
}

/** A mark of a motion frame names no frame (the motion layer is never read back). */
function unframed(mk: Mark): Mark {
  if (!mk.frame) return mk
  const copy: Mark = { ...mk }
  delete copy.frame
  return copy
}
