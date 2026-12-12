/**
 * The Varga Strata's pure layout (INSTRUMENTS T1-04; docs/spec/redesign/IN-strata.md §2–§6): the engine's Viṃśopaka
 * contributions as one stratum per scored graha, a skyline whose column widths are the scheme's weights
 * (w_j = S·weight_j/20) and whose step heights are the graha's viśva (h·viśva_j/20), so the filled area is the score
 * (Σ weight × viśva / 20) and the level line marks it as a height.
 *
 * D24: every value is the engine's (`vargas.vimshopaka`, `vargas.charts`, `dignity`, `indeterminate`); this module
 * looks words up, truncates numbers for display and turns engine numbers into lengths. The two checks compare engine
 * numbers with each other (weights with 20, points with the score). `strataData` reads the chart; `layoutStrata` lays
 * the scene at rest out at a box; `strataState` lays the focus, hover and row keys over it; `morphFrame` draws an
 * in-between frame of a scheme change.
 */
import { toNumerals } from '@shared/format'
import type { CalcSettings, ChartResult, DisplaySettings, PlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { grahaCellName, VARIES_TITLE } from '../../components/planetFacts'
import { pointAbbr, signAbbr, signName, type LabelMode } from '../../model/names'
import { VARGA_NAMES, methodInfo } from '../../model/vargaNames'
import {
  arrowVaries,
  gradeBand,
  gradeBandsTitle,
  gradeText,
  outlineVaries,
  partVaries,
  pointWord,
  signVaries,
  truncFixed,
  UNDETERMINED,
  UNDETERMINED_TITLE,
  vargaArrow,
  vargaSign,
  variesOf,
  VIMSHOPAKA_SCHEMES,
  vimshopakaVaries,
  weightsLabel,
} from '../../model/vargaView'
import { strokePieces } from '../../model/wheel'
import { checkVimshopaka, fail, pass, type CheckResult } from '../kit/checks'
import { lerp, type MotionFrame, type MotionText } from '../kit/motion'
import { pack1d } from '../kit/pack1d'
import { ASCENT, DESCENT, grow, SceneBuilder, type Box, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'

export type Grading = CalcSettings['vargas']['vimshopaka']['grading']

/** The instrument's registry id, collapse key and bus id. */
export const STRATA_ID = 'strata'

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
   * Header keys 0–24, fan leaders 24–36. A leader stops 3.5 px over the first label band (y 32.5), 2.25 px clear of the
   * ink of a same-sign ring there (its 1 px stroke's top at y 34.75).
   */
  headH: 24,
  top0: 36,
  leaderEnd: 3.5,
  /** A key needs a leader only once it stands this far or more off its column's centre (and off its column). */
  leaderMin: 1.5,
  /** A leader starts this far under its key's box. */
  keyClear: 2,
  /** The label band, the stratum at full height (2.6 px a viśva point), the gap under it. */
  labH: 14,
  h: 52,
  gap: 6,
  /** Nine strata do not fit 607 px at h = 52: the gap goes to 4, then h to the largest ½ px that fits. */
  gapMin: 4,
  /** An unscored graha's glyph row. */
  glyphH: 16,
  /** A label's em centre under its band's top; the annotation's em centre over the band base (R9). */
  labC: 6.25,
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
  /** A step top whose clear gap to the level line is under this is not stroked (the two never double). */
  lvlClear: 1.5,
  edgeW: 1.5,
  lvlW: 1,
  /** The last stratum's block keeps this clear of the first node row. */
  nodeClear: 4,
  /** A dotted underline's gap under its text's box; an open arrow's rule's gap under its ink. */
  ulGap: 0.6,
  ulRule: 1,
  /** The arrow annotation (10 px tall): half its height, half its head's width, its stroke (round caps and joins). */
  arrowHalf: 5,
  arrowW: 3,
  arrowStroke: 1,
  /** A lord's abbreviation and the arrow beside it in one column stand this far apart. */
  markGap: 2,
  /** A mark's ink keeps this clear of the band base's ink (the base is a 1 px stroke). */
  baseClear: 1,
  baseW: 1,
  /** The least pointer target (WCAG 2.5.8). */
  hit: 24,
  /** The least gap between two rows' score blocks. */
  zoneGap: 1,
  /** The focus row's accent edge (the tables' selected-row edge, tables.css). */
  selW: 2,
} as const

/** The em-box centre's offset above the baseline for a text of `size` px: (ascent − descent) / 2 · size. */
const emLift = (size: number): number => ((ASCENT - DESCENT) / 2) * size

/** The half height of a text's box about its em centre. */
const emHalf = (size: number): number => ((ASCENT + DESCENT) / 2) * size

// ---------------------------------------------------------------------------------------------- data (engine lookups)

/**
 * A column's dignity marks (IN-strata §3): the lord's abbreviation (D2 under Parāśara's method, D30) and the exaltation or
 * debilitation arrow the Matrix draws for the cell, both facts of the varga sign; `arrowOpen` where the birth day decides
 * the arrow while the sign holds (the Matrix's dotted arrow, vargaView `arrowVaries`). None where the sign is open.
 */
export interface StrataMarks {
  lord: { text: string; word: string } | null
  arrow: 'up' | 'down' | null
  arrowOpen: boolean
}

export interface StrataCell {
  varga: VargaKey
  weight: number
  /** The engine's sign (contribution.sign), 0..11. */
  sign: number
  vishwa: number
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
  /**
   * The viśva is undetermined (R19, IN-strata §4): the engine lists the sign (`signVaries`), the varga dignity
   * (`vargas.<K>.<P>.dignity`, the compound relation to the sign's lord), or, under `horaSpecial` with a D2 method
   * other than Parāśara's, the D2 part (`vargas.D2.<P>`).
   */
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
  /** The score is undetermined: `vargas.vimshopaka.<scheme>.<P>` is listed. */
  open: boolean
  /** The grade is undetermined: `vargas.vimshopaka.<scheme>.<P>.grade` is listed (an open score may keep its grade). */
  gradeOpen: boolean
  cells: StrataCell[]
}

/** What a sign label states (IN-strata §3): the sign, the Matrix's same-sign ring, and their varies marks. */
export type SignFacts = Pick<StrataCell, 'ab' | 'name' | 'same' | 'outlineOpen' | 'signOpen'>

export interface GlyphCell extends SignFacts {
  varga: VargaKey
  sign: number | null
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
  checks: CheckResult[]
  /** The scheme's vargas charted by a method other than Parāśara's, for the rule line's tags. */
  methods: { varga: VargaKey; name: string }[]
  /** Numbers in the Numerals setting's digits. */
  num: (s: string) => string
  /**
   * The figures of a sentence in the Numerals setting's digits, a varga's key (`D9`, `D60`) kept as every surface writes
   * it: the spoken list, the cells' names, the titles and the rule line.
   */
  figs: (s: string) => string
  /** The language of the sign and graha abbreviations (Devanagari under the `hi` script). */
  abLang: string | undefined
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
    if (!same) return fail('Viṃśopaka', 'weights 20', `${r.word}'s columns (${r.columns.map((x) => `${x.varga} ${x.weight}`).join(', ')}) differ from ${rows[0]!.word}'s`)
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
  // Under the UNVERIFIED horā rule the D2 viśva is the horā's (vargas §7.2). Under Parāśara's D2 the horā is the D2 sign
  // (the Sun's horā drawn in Leo, the Moon's in Cancer), so a D2 sign that holds holds its horā. Under another D2 method
  // a part that changes can change the horā where the D2 sign holds; the part key lists a change at a sign's boundary
  // too, where the horā holds, and the keys do not tell the two apart, so the part key leaves the column open there.
  const d2Method = chart.vargas.charts.D2?.method
  const partOpens = settings.vimshopaka.horaSpecial && d2Method !== 'parashara'
  const lordCol = (v: VargaKey): boolean => (v === 'D2' && d2Method === 'parashara') || v === 'D30'
  const rows: StrataRow[] = scored.map((graha) => {
    const v = table[graha]!
    const d1 = vargaSign(chart, 'D1', graha)
    const cells = v.contributions.map((c): StrataCell => {
      const signOpen = signVaries(vr, c.varga, graha)
      const open = signOpen || vr.has(`vargas.${c.varga}.${graha}.dignity`) || (partOpens && c.varga === 'D2' && partVaries(vr, 'D2', graha))
      // the lord and the arrow are facts of the varga sign: held wherever the sign holds, an open viśva or not (W8)
      const lord = signOpen || !lordCol(c.varga) ? undefined : chart.vargas.charts[c.varga]?.positions[graha]?.lord
      const arrow = signOpen ? null : vargaArrow(chart, c.varga, graha, display)
      const marks: StrataMarks = {
        lord: lord ? { text: pointAbbr(lord, display), word: pointWord(lord) } : null,
        arrow,
        arrowOpen: arrow !== null && arrowVaries(chart, vr, c.varga, graha, display),
      }
      return {
        varga: c.varga,
        weight: c.weight,
        sign: c.sign,
        vishwa: c.vishwa,
        points: c.points,
        ab: signAbbr(c.sign, script),
        name: signName(c.sign, mode),
        same: c.varga !== 'D1' && c.sign === d1,
        outlineOpen: outlineVaries(vr, c.varga, graha, c.sign, d1),
        signOpen,
        open,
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
      open: vimshopakaVaries('score', scheme, graha, vr),
      gradeOpen: vimshopakaVaries('grade', scheme, graha, vr),
      cells,
    }
  })
  // the unscored grahas' signs, with the Matrix's same-sign ring and varies marks (its node rows draw them too)
  const glyphs: GlyphRow[] = PLANET_IDS.filter((p) => !table[p]).map((graha) => {
    const d1 = vargaSign(chart, 'D1', graha)
    return {
      graha,
      key: pointAbbr(graha, display),
      ...nameOf(graha, mode),
      word: pointWord(graha),
      cells: columns.map(({ varga }): GlyphCell => {
        const sign = vargaSign(chart, varga, graha)
        return {
          varga,
          sign,
          ab: sign === null ? '' : signAbbr(sign, script),
          name: sign === null ? '' : signName(sign, mode),
          same: varga !== 'D1' && sign !== null && sign === d1,
          outlineOpen: outlineVaries(vr, varga, graha, sign, d1),
          signOpen: signVaries(vr, varga, graha),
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
  ]
  const methods = columns
    .map(({ varga }) => ({ varga, method: chart.vargas.charts[varga]?.method }))
    .filter((m): m is { varga: VargaKey; method: string } => !!m.method && m.method !== 'parashara')
    .map((m) => ({ varga: m.varga, name: methodInfo(m.varga, m.method).name }))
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
    checks,
    methods,
    num: (s) => toNumerals(s, numerals),
    figs: (s) => s.replace(/\bD\d+\b|\d/g, (m) => (m.startsWith('D') ? m : toNumerals(m, numerals))),
    abLang: script === 'hi' ? 'sa-Deva' : undefined,
  }
}

// ---------------------------------------------------------------------------------------------- words

/** The score block's lines and the row's name: the score, `band k of N`, the grade word (R9, as amended R-P). */
export function scoreWords(d: Pick<StrataData, 'grading'>, row: Pick<StrataRow, 'score' | 'grade'>): { score: string; band: string | null; word: string; lang: 'en' | 'sa'; range: string | null } {
  const b = gradeBand(d.grading, row.grade)
  const g = gradeText(row.grade)
  return { score: truncFixed(row.score, 2), band: b ? `band ${b.k} of ${b.n}` : null, word: g.text, lang: g.lang, range: b ? b.range : null }
}

/**
 * The row's accessible name (T1-04): `Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)`; under an unknown
 * time `Sun: undetermined over the birth day (the birth time is unknown)`, going on with the grade where it holds
 * (IN-strata §4).
 */
export function rowName(d: Pick<StrataData, 'grading'>, row: StrataRow): string {
  const w = scoreWords(d, row)
  const grade = `${w.word}${w.band ? `, ${w.band} (${w.range})` : ''}`
  if (row.open) return `${row.word}: ${UNDETERMINED} over the birth day (the birth time is unknown)${row.gradeOpen ? '' : `, ${grade}`}`
  return `${row.word}: ${w.score}, ${grade}`
}

/** A weight in figures (`3`, `0.5`, `3.5`): the engine's number as written. */
const weightText = (w: number): string => String(w)

/** A column's marks in words (`, lord Moon, exalted`), as its cell's name says them; none where it has none. */
export function marksWords(m: StrataMarks): string {
  const arrow = m.arrow ? `${m.arrow === 'up' ? 'exalted' : 'debilitated'}${m.arrowOpen ? ' (varies with birth time)' : ''}` : null
  return [m.lord ? `lord ${m.lord.word}` : null, arrow]
    .filter((x) => x !== null)
    .map((x) => `, ${x}`)
    .join('')
}

/**
 * The cell's accessible name (T1-04): `Jupiter in D9: Vṛṣabha, viśva 5 of 20, weight 3, 0.750 points`, with the
 * column's marks after the sign (`Jupiter in D2: Karka, lord Moon, exalted, …`), an open column's too (they are the
 * sign's, IN-strata §4). Latin figures: the callers put them in the Numerals setting's digits (`StrataData.figs`).
 */
export function cellName(row: StrataRow, c: StrataCell): string {
  const same = c.same ? `, same sign as D1${c.outlineOpen ? ' (varies with birth time)' : ''}` : c.outlineOpen ? ', whether it is the D1 sign varies with birth time' : ''
  const sign = `${c.name}${c.signOpen ? ', sign varies with birth time' : ''}${same}${marksWords(c.marks)}`
  if (c.open) return `${row.word} in ${c.varga}: ${sign}, viśva ${UNDETERMINED} over the birth day, weight ${weightText(c.weight)}`
  return `${row.word} in ${c.varga}: ${sign}, viśva ${c.vishwa} of 20, weight ${weightText(c.weight)}, ${truncFixed(c.points, 3)} points`
}

/** The drawing's accessible name (the card's title and the set). */
export function drawingName(d: Pick<StrataData, 'schemeName'>): string {
  return `Varga Strata, ${d.schemeName}`
}

/**
 * An unscored graha's spoken line (IN-strata §8): every sign it holds in the set, with what its label's marks say:
 * `Rāhu, not scored in the Ṣoḍaśavarga: D1 Mīna, D2 Karka (same sign as D1), …`.
 */
export function glyphLine(d: Pick<StrataData, 'schemeName'>, g: GlyphRow): string {
  const signs = g.cells
    .filter((c) => c.sign !== null)
    .map((c) => {
      const notes = [c.outlineOpen ? 'whether it is the D1 sign varies with birth time' : c.same ? 'same sign as D1' : null, c.signOpen ? 'sign varies with birth time' : null].filter((n) => n !== null)
      return `${c.varga} ${c.name}${notes.length ? ` (${notes.join('; ')})` : ''}`
    })
  return `${g.word}, not scored in the ${d.schemeName}: ${signs.join(', ')}`
}

/**
 * The spoken list, one line per item (= Copy as text): the drawing and set, each row, each unscored graha, the checks;
 * the figures in the Numerals setting's digits.
 */
export function spokenLines(d: StrataData): string[] {
  const head = `${drawingName(d)}: ${d.count} vargas, ${d.weightsWords}, of 20. Columns: ${d.columns.map((c) => `${c.varga} weight ${weightText(c.weight)}`).join(', ')}`
  return [head, ...d.rows.map((r) => rowName(d, r)), ...d.glyphs.map((g) => glyphLine(d, g)), `Checks: ${d.checks.map((c) => c.text).join(' · ')}`].map(d.figs)
}

/**
 * The grading tag of the rule line (IN-strata §5) and its title, which says what is the app's under that grading: the
 * BPHS bands' edges, or under Santhanam's bands only their boundary handling.
 */
export function gradingTag(grading: Grading): { text: string; title: string } {
  return grading === 'bphs4'
    ? { text: 'grading BPHS 7.26–27', title: 'Band edges 5, 10 and 15 are an app convention (vargas section 7.3)' }
    : { text: 'grading Santhanam', title: 'Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention (vargas section 7.3)' }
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
  /** Each unscored graha's glyph row top. */
  glyphs: { graha: PlanetId; y: number }[]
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

/** The geometry at a box (IN-strata §2). */
export function strataGeo(d: Pick<StrataData, 'columns' | 'rows' | 'glyphs'>, box: { w: number; h: number }): StrataGeo {
  const W = box.w
  const H = box.h
  const x0 = G.keyW + G.axW
  const S = Math.max(0, W - x0 - G.gapS - G.scoreW)
  const x1 = x0 + S
  const xs = x1 + G.gapS
  const nR = d.rows.length
  const nG = d.glyphs.length
  let h: number = G.h
  let gap: number = G.gap
  const need = (hh: number, gg: number): number => G.top0 + nR * (G.labH + hh + gg) + nG * G.glyphH
  if (need(h, gap) > H) {
    gap = G.gapMin
    if (need(h, gap) > H) h = Math.floor(((H - G.top0 - nG * G.glyphH) / nR - G.labH - gap) * 2) / 2
  }
  const pitch = G.labH + h + gap
  const rows = d.rows.map((r, i) => {
    const yLab = G.top0 + pitch * i
    return { graha: r.graha, yLab, yTop: yLab + G.labH, yBase: yLab + G.labH + h }
  })
  const g0 = G.top0 + pitch * nR
  const glyphs = d.glyphs.map((g, k) => ({ graha: g.graha, y: g0 + G.glyphH * k }))
  return { W, H, S, x0, x1, xs, h, gap, pitch, cols: columnGeo(d.columns, x0, S), rows, glyphs }
}

/** A step's height above its band base. */
export const stepH = (h: number, vishwa: number): number => (h * vishwa) / 20

/** The level line's height above the base. */
export const levelH = (h: number, score: number): number => (h * score) / 20

/**
 * A stratum's skyline as one closed polygon (the fill): base left, up each step, base right. Open columns are cut out;
 * a column of no width (a MORPH's leaving or entering column at its end) is no column, open or not.
 */
export function skyline(cols: readonly { x: number; w: number }[], heights: readonly (number | null)[], yBase: number): Pt[][] {
  const pieces: Pt[][] = []
  let run: Pt[] = []
  const close = (): void => {
    if (run.length) {
      const last = run[run.length - 1]!
      run.push([last[0], yBase])
      pieces.push(run)
      run = []
    }
  }
  cols.forEach((c, j) => {
    const s = heights[j]
    if (c.w <= 0 || s === undefined) return
    if (s === null) {
      close()
      return
    }
    if (!run.length) run.push([c.x, yBase])
    run.push([c.x, yBase - s], [c.x + c.w, yBase - s])
  })
  close()
  return pieces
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

/**
 * The step edge: the skyline's top as stroked pieces (each run of columns with a step), with a horizontal piece left out
 * where its clear gap to the level line (`yLvl`, null for none) is under 1.5 px.
 */
export function edgePieces(cols: readonly { x: number; w: number }[], heights: readonly (number | null)[], yBase: number, yLvl: number | null): Pt[][] {
  const near = (y: number): boolean => yLvl !== null && Math.abs(y - yLvl) - G.edgeW / 2 - G.lvlW / 2 < G.lvlClear - 1e-9
  const pieces: Pt[][] = []
  let cur: Pt[] = []
  const flush = (): void => {
    if (cur.length >= 2) pieces.push(cur)
    cur = []
  }
  let prevTop: number | null = null
  cols.forEach((c, j) => {
    const s = heights[j]
    if (c.w <= 0 || s === undefined) return
    if (s === null) {
      if (prevTop !== null) cur.push([c.x, yBase])
      flush()
      prevTop = null
      return
    }
    const y = yBase - s
    if (prevTop === null) cur = [[c.x, yBase]]
    cur.push([c.x, y])
    if (near(y)) {
      flush()
      cur = [[c.x + c.w, y]]
    } else cur.push([c.x + c.w, y])
    prevTop = y
  })
  if (prevTop !== null) {
    const last = cols[cols.length - 1]!
    cur.push([last.x + last.w, yBase])
  }
  flush()
  return pieces.filter((p) => p.length >= 2 && !(p.length === 2 && p[0]![0] === p[1]![0] && p[0]![1] === p[1]![1]))
}

/**
 * The cells' pointer targets (IN-strata §7): a column 24 px or wider owns its column over the label band and the
 * stratum, less what a narrow neighbour's tab takes (while it keeps 24 px); a narrower one owns a 24 px-wide tab over
 * half the row, the halves alternating along a run of narrow columns.
 */
export function hitBoxes(cols: readonly ColumnGeo[], yLab: number, yBase: number): Box[] {
  const narrow = cols.map((c) => c.w < G.hit - 1e-9)
  const half = (yBase - yLab) / 2
  let parity = 0
  return cols.map((c, j) => {
    if (narrow[j]) {
      parity = j > 0 && narrow[j - 1] ? 1 - parity : 0
      const y0 = parity === 0 ? yLab : yLab + half
      return { x0: c.cx - G.hit / 2, y0, x1: c.cx + G.hit / 2, y1: y0 + half }
    }
    const inL = j > 0 && narrow[j - 1] ? (G.hit - cols[j - 1]!.w) / 2 : 0
    const inR = j < cols.length - 1 && narrow[j + 1] ? (G.hit - cols[j + 1]!.w) / 2 : 0
    const shrunk = c.w - inL - inR >= G.hit - 1e-9
    return { x0: c.x + (shrunk ? inL : 0), y0: yLab, x1: c.x + c.w - (shrunk ? inR : 0), y1: yBase }
  })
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

/** An up or down arrow 10 px tall about an em centre (the bundled faces have no arrow glyph): shaft and head. */
export function arrowPieces(cx: number, cy: number, dir: 'up' | 'down'): Pt[][] {
  const s = dir === 'up' ? -1 : 1
  // the round caps reach half the stroke past each end
  const r = G.arrowHalf - G.arrowStroke / 2
  const tip: Pt = [cx, cy + s * r]
  const back = cy + s * (r - G.arrowW)
  return [
    [[cx, cy - s * r], tip],
    [[cx - G.arrowW, back], tip, [cx + G.arrowW, back]],
  ]
}

/** The arrow's ink box (its strokes' extent). */
export function arrowBox(cx: number, cy: number): Box {
  const hw = G.arrowW + G.arrowStroke / 2
  return { x0: cx - hw, y0: cy - G.arrowHalf, x1: cx + hw, y1: cy + G.arrowHalf }
}

/**
 * A sign label in its column where it fits (the label rule, IN-strata §3), its em centre at cy: the abbreviation; the
 * Matrix's ring, solid for the D1 sign and dotted where that comparison changes within the birth day; an open sign
 * grey over a dotted rule. The text carries the sign and whether it is outlined (`data-same`, for T-EQ). A sign the
 * column cannot hold is left to the cell's name and the spoken list, and counted (`labelsLeft`).
 */
function signLabel(sb: SceneBuilder, measure: MeasureFn, id: string, cg: ColumnGeo, cy: number, graha: PlanetId, sign: number, c: SignFacts, lang: string | undefined): void {
  const tw = measure(c.ab, 10, 500)
  if (tw + 2 * G.labPad > cg.w + 1e-9) {
    sb.count('labelsLeft')
    return
  }
  const data = { graha, varga: cg.varga, sign, same: c.same ? 1 : 0 }
  sb.text({ id, x: cg.cx, y: cy + emLift(10), text: c.ab, size: 10, weight: 500, cls: c.signOpen ? 'st-lab st-vary' : 'st-lab', anchor: 'middle', data, ...(c.signOpen ? { title: VARIES_TITLE } : {}), ...(lang ? { lang } : {}) })
  if (c.same || c.outlineOpen) sb.rect('static', cg.cx - tw / 2 - G.labPad, cy - G.labH / 2, tw + 2 * G.labPad, G.labH, c.outlineOpen ? 'st-ol st-olv' : 'st-ol', { stroked: true, data, ...(c.outlineOpen ? { title: VARIES_TITLE } : {}) })
  if (c.signOpen) sb.line('static', [cg.cx - tw / 2, cy + emHalf(10) + G.ulGap], [cg.cx + tw / 2, cy + emHalf(10) + G.ulGap], 'st-ul')
}

/** How far a mark reaches about its em centre (px): its ink up and down, and its box's half height (the audit's box). */
export interface MarkReach {
  up: number
  down: number
  half: number
}

/** The arrow (its ink is its box, round caps included). */
export const ARROW_REACH: MarkReach = { up: G.arrowHalf, down: G.arrowHalf, half: G.arrowHalf }

/** An arrow the birth day decides, its dotted rule 1 px under its ink (the Matrix's open arrow) reaching 2 px further down. */
export const ARROW_OPEN_REACH: MarkReach = { up: G.arrowHalf, down: G.arrowHalf + G.ulRule + G.baseW, half: G.arrowHalf }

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

/**
 * A mark's annotation line, its em centre's height over the band base: 6.5 px (R9), raised where its ink would come
 * nearer the base's ink than 1 px (a Devanagari lord's ू, an open arrow's rule).
 */
export function markLine(r: MarkReach): number {
  return Math.max(G.markC, G.baseW / 2 + G.baseClear + r.down)
}

/**
 * Whether a mark stands on its line inside a step `s` high: its ink under the step edge's ink, and the edge's own line
 * clear of its box (the audit's crossing). At h = 52 a viśva-5 step (13 px) holds an arrow and a Latin lord.
 */
export function markFits(s: number, r: MarkReach): boolean {
  const line = markLine(r)
  return s >= line + r.up + G.edgeW / 2 - 1e-9 && s > line + r.half
}

/**
 * A dignity mark's em centre in its column (IN-strata §3): on its line inside the step where the column's marks fit
 * there (`inside`), else standing on the step, the lower of its ink and its box 1.5 px clear above the edge's ink (viśva
 * 0 under `exaltMtOwnFull`; a viśva-5 step of a 45 px stratum; a Devanagari lord on a viśva-5 step).
 */
export function markCentre(yBase: number, s: number, r: MarkReach, inside: boolean): number {
  return inside ? yBase - markLine(r) : yBase - s - G.edgeW / 2 - G.lvlClear - Math.max(r.down, r.half)
}

/**
 * A header key's leader (IN-strata §2), or null where it needs none. A key whose centre `at` still stands over its own
 * column, within half the column or 1.5 px of its true centre, reads as that column's: no leader (a tick under it would
 * read as a mark on the varga). A key packed off its column gets a slant from 2 px under its centre (`box`) to the
 * column's true centre at y 32.5, so its two ends differ in x by the key's displacement.
 */
export function keyLeader(c: ColumnGeo, at: number, box: Box): Pt[] | null {
  if (Math.abs(at - c.cx) < Math.max(G.leaderMin, c.w / 2)) return null
  return [
    [at, box.y1 + G.keyClear],
    [c.cx, G.top0 - G.leaderEnd],
  ]
}

/** What `layoutStrata` lays out besides the scene: the geometry, for the state layer and the tests. */
const GEO = new WeakMap<Scene, StrataGeo>()

/** The geometry a scene was laid out at (a scene at rest, or one at a state over it). */
export function geoOf(scene: Scene): StrataGeo | undefined {
  return GEO.get(scene)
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

  d.rows.forEach((row, i) => {
    const rg = geo.rows[i]!
    const { yLab, yTop, yBase } = rg
    // the label band: each column's sign where it fits (the label rule), the same-sign outline, an open sign's rule
    row.cells.forEach((c, j) => signLabel(sb, measure, `lab-${row.graha}-${c.varga}`, geo.cols[j]!, yLab + G.labC, row.graha, c.sign, c, lang))
    // the stratum: band top (viśva 20) and base (0)
    sb.line('static', [x0, yTop], [x1, yTop], 'st-top')
    sb.line('static', [x0, yBase], [x1, yBase], 'st-base')
    const heights = row.cells.map((c) => (c.open ? null : stepH(h, c.vishwa)))
    for (const piece of skyline(geo.cols, heights, yBase)) sb.path('static', [piece], 'st-f', { closed: true, stroked: false })
    row.cells.forEach((c, j) => {
      if (!c.open) return
      const cg = geo.cols[j]!
      sb.rect('static', cg.x, yTop, cg.w, h, 'st-cau', { stroked: true, title: `${c.varga}: viśva ${UNDETERMINED} over the birth day` })
    })
    const ly = row.open ? null : yBase - levelH(h, row.score)
    const edge = edgePieces(geo.cols, heights, yBase, ly)
    if (edge.length) sb.path('static', edge, 'st-e')
    // the dignity annotations: one line, 6.5 px over the base, each column's lord and arrow side by side inside its own
    // step or standing on a lower one; an open column's (its sign holds) inside its band (the level line breaks round them)
    const marks: Box[] = []
    const lordReach = lang ? LORD_REACH.deva : LORD_REACH.latin
    const aw = 2 * (G.arrowW + G.arrowStroke / 2)
    row.cells.forEach((c, j) => {
      const { lord, arrow, arrowOpen } = c.marks
      if (!lord && !arrow) return
      const cg = geo.cols[j]!
      const s = heights[j] ?? h
      // the lord first, then the arrow beside it where both fit; a mark the column cannot hold is left to the cell's
      // name (counted)
      const room = cg.w - 2 * G.labPad + 1e-9
      const lw = lord ? measure(lord.text, 10, 600) : 0
      const showLord = lord !== null && lw <= room
      const showArrow = arrow !== null && (showLord ? lw + G.markGap : 0) + aw <= room
      const left = (lord && !showLord ? 1 : 0) + (arrow && !showArrow ? 1 : 0)
      if (left) sb.count('marksLeft', left)
      const arrowReach = arrowOpen ? ARROW_OPEN_REACH : ARROW_REACH
      const inside = (!showLord || markFits(s, lordReach)) && (!showArrow || markFits(s, arrowReach))
      const span = (showLord ? lw : 0) + (showLord && showArrow ? G.markGap : 0) + (showArrow ? aw : 0)
      const x0 = cg.cx - span / 2
      if (lord && showLord) {
        const cy = markCentre(yBase, s, lordReach, inside)
        const t = sb.text({ id: `lord-${row.graha}-${c.varga}`, x: x0 + lw / 2, y: cy + emLift(10), text: lord.text, size: 10, weight: 600, cls: 'st-lord', anchor: 'middle', data: { graha: row.graha, varga: c.varga }, ...(lang ? { lang } : {}) })
        marks.push(t.box)
        sb.count('lords')
      }
      if (arrow && showArrow) {
        const ax = x0 + span - aw / 2
        const cy = markCentre(yBase, s, arrowReach, inside)
        const data = { graha: row.graha, varga: c.varga, dir: arrow }
        sb.path('static', arrowPieces(ax, cy, arrow), arrowOpen ? 'st-ar st-arv' : 'st-ar', { data, ...(arrowOpen ? { title: VARIES_TITLE } : {}) })
        const b = arrowBox(ax, cy)
        marks.push(arrowOpen ? { ...b, y1: b.y1 + G.ulRule + G.baseW } : b)
        // the Matrix's open arrow: grey over a dotted rule 1 px under its ink
        if (arrowOpen) sb.line('static', [b.x0, b.y1 + G.ulRule + G.baseW / 2], [b.x1, b.y1 + G.ulRule + G.baseW / 2], 'st-ul')
        sb.count('arrows')
      }
    })
    // the score block, inside the row's zone: the label band's top to the base, each widened into the gaps between rows
    // to 1 px short of their middles (so two rows' blocks stay 1 px apart); the first row's top stays on the label
    // band (the header keys' leaders end there), and the last row's foot 4 px clear of the node rows
    const reach = Math.max(0, geo.gap / 2 - G.zoneGap / 2)
    const zoneTop = i === 0 ? yLab : yLab - reach
    const zoneBottom = i === d.rows.length - 1 ? (geo.glyphs.length ? Math.min(yBase + reach, geo.glyphs[0]!.y - G.nodeClear) : Math.min(yBase + reach, geo.H)) : yBase + reach
    sb.region(`row-${row.graha}`, { x0: xs, y0: zoneTop, x1: geo.W, y1: zoneBottom })
    const region = `row-${row.graha}`
    const title = num(gradeBandsTitle(d.grading))
    const w = scoreWords(d, row)
    if (ly === null) {
      // `undetermined`, then the grade word and band where the engine does not list the grade (they hold over the day),
      // as one block centred on the stratum's middle, kept inside the row's zone
      const lines = row.gradeOpen ? [] : [...wrapWords(w.word, G.scoreW, measure).map((text, k) => ({ id: k ? `gr-${row.graha}-${k}` : `gr-${row.graha}`, text })), ...(w.band ? [{ id: `bd-${row.graha}`, text: num(w.band) }] : [])]
      const half = (lines.length * G.linePitch) / 2
      const mid = Math.min(Math.max(yTop + h / 2, zoneTop + emHalf(10) + half), zoneBottom - emHalf(10) - half)
      const y0 = mid - half
      const t = sb.text({ id: `und-${row.graha}`, x: xs, y: y0 + emLift(10), text: UNDETERMINED, size: 10, weight: 400, cls: 'st-und', title: UNDETERMINED_TITLE, region, data: { graha: row.graha } })
      sb.line('static', [t.box.x0, t.box.y1 + G.ulGap], [t.box.x1, t.box.y1 + G.ulGap], 'st-ul')
      lines.forEach((l, k) => sb.text({ id: l.id, x: xs, y: y0 + (k + 1) * G.linePitch + emLift(10), text: l.text, size: 10, weight: 400, cls: l.id.startsWith('gr-') ? 'st-gr' : 'st-bd', title, region, data: { graha: row.graha }, ...(l.id.startsWith('gr-') && w.lang === 'sa' ? { lang: 'sa-Latn' } : {}) }))
    } else {
      sb.path(
        'static',
        strokePieces(
          [x0, ly],
          [xs - G.lvlEnd, ly],
          marks.map((b) => grow(b, G.lvlClear)),
        ),
        'st-lvl',
        { data: { graha: row.graha } },
      )
      const sc = sb.text({ id: `sc-${row.graha}`, x: xs, y: ly + emLift(12), text: num(w.score), size: 12, weight: 600, cls: 'st-sc', title, region, data: { graha: row.graha, score: w.score } })
      const lines: { id: string; text: string }[] = wrapWords(w.word, G.scoreW, measure).map((text, k) => ({ id: k ? `gr-${row.graha}-${k}` : `gr-${row.graha}`, text }))
      if (w.band) {
        const bw = measure(num(w.band), 10, 400)
        if (sc.w + G.bandGap + bw <= G.scoreW + 1e-9) sb.text({ id: `bd-${row.graha}`, x: xs + sc.w + G.bandGap, y: ly + emLift(10), text: num(w.band), size: 10, weight: 400, cls: 'st-bd', title, region, data: { graha: row.graha } })
        else lines.push({ id: `bd-${row.graha}`, text: num(w.band) })
      }
      let ys = scoreLineCentres(ly, lines.length, zoneTop, zoneBottom)
      // a band on a line of its own that leaves no room for the block in a short stratum (nine strata) is left to the
      // row's name, the score's title and the spoken list, as a sign that does not fit its column is (counted)
      if (!linesFit(ys, zoneTop, zoneBottom) && lines[lines.length - 1]!.id === `bd-${row.graha}`) {
        const fewer = scoreLineCentres(ly, lines.length - 1, zoneTop, zoneBottom)
        if (linesFit(fewer, zoneTop, zoneBottom)) {
          lines.pop()
          ys = fewer
          sb.count('bandsLeft')
        }
      }
      lines.forEach((l, k) => sb.text({ id: l.id, x: xs, y: ys[k]! + emLift(10), text: l.text, size: 10, weight: 400, cls: l.id.startsWith('gr-') ? 'st-gr' : 'st-bd', title, region, data: { graha: row.graha }, ...(l.id.startsWith('gr-') && w.lang === 'sa' ? { lang: 'sa-Latn' } : {}) }))
    }
    // the cells' pointer targets
    hitBoxes(geo.cols, yLab, yBase).forEach((b, j) => {
      const c = row.cells[j]!
      sb.hit(`${row.graha}:${c.varga}`, b, d.figs(cellName(row, c)), { graha: row.graha, varga: c.varga, sign: c.sign })
    })
    sb.count('strata')
  })
  sb.count('columns', geo.cols.length)

  // the unscored grahas: sign labels on 16 px rows (the label rule, ring and marks), "not scored" in the score column
  d.glyphs.forEach((g, k) => {
    const y = geo.glyphs[k]!.y
    const cy = y + G.glyphH / 2
    g.cells.forEach((c, j) => {
      if (c.sign !== null) signLabel(sb, measure, `gl-${g.graha}-${c.varga}`, geo.cols[j]!, cy, g.graha, c.sign, c, lang)
    })
    sb.text({ id: `ns-${g.graha}`, x: xs, y: cy + emLift(10), text: 'not scored', size: 10, weight: 400, cls: 'st-gr', title: `${g.word} is not scored in the ${d.schemeName}` })
  })
  const scene = sb.build()
  GEO.set(scene, geo)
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
  const bottom = geo.glyphs.length ? geo.glyphs[geo.glyphs.length - 1]!.y + G.glyphH : (geo.rows[geo.rows.length - 1]?.yBase ?? G.top0)
  d.rows.forEach((row, i) => {
    const r = geo.rows[i]!
    if (row.graha === st.focus) {
      sb.rect('dynamic', 0, r.yLab, geo.W, r.yBase - r.yLab, 'st-wash')
      sb.rect('dynamic', 0, r.yLab, G.selW, r.yBase - r.yLab, 'st-sel')
    } else if (row.graha === st.linked) sb.rect('dynamic', 0, r.yLab, geo.W, r.yBase - r.yLab, 'st-hov')
  })
  const hc = geo.cols.find((c) => c.varga === st.hoverCol)
  if (hc) sb.rect('dynamic', hc.x, G.top0, hc.w, bottom - G.top0, 'st-colh')
  d.rows.forEach((row, i) => {
    const r = geo.rows[i]!
    const mid = r.yTop + geo.h / 2
    const on = row.graha === st.focus
    sb.text({ id: `rk-${row.graha}`, x: G.keyX, y: mid - G.keyC + emLift(12), text: row.key, size: 12, weight: 600, cls: on ? 'st-rk st-rk-on' : 'st-rk', data: { graha: row.graha }, ...(d.abLang ? { lang: d.abLang } : {}) })
    if (measure(row.name, 10, 400) <= G.keyW - G.keyX - G.labPad) sb.text({ id: `rn-${row.graha}`, x: G.keyX, y: mid + G.nameC + emLift(10), text: row.name, size: 10, weight: 400, cls: 'st-rn', ...(row.nameLang ? { lang: row.nameLang } : {}) })
  })
  d.glyphs.forEach((g, k) => {
    const cy = geo.glyphs[k]!.y + G.glyphH / 2
    const kw = measure(g.key, 10, 600)
    sb.text({ id: `gk-${g.graha}`, x: G.keyX, y: cy + emLift(10), text: g.key, size: 10, weight: 600, cls: 'st-rk', data: { graha: g.graha }, ...(d.abLang ? { lang: d.abLang } : {}) })
    const nx = G.keyX + kw + G.keyGap
    if (nx + measure(g.name, 10, 400) <= G.keyW + G.axW - G.keyGap) sb.text({ id: `gn-${g.graha}`, x: nx, y: cy + emLift(10), text: g.name, size: 10, weight: 400, cls: 'st-rn', ...(g.nameLang ? { lang: g.nameLang } : {}) })
  })
  const scene = sb.build()
  GEO.set(scene, geo)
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
 * A MORPH frame from scheme `a` to scheme `b` at eased progress p over the scene on screen for `a` (the same rows and
 * box; laid out at its state, so its row keys and washes are kept):
 * the band tops and bases, each stratum's skyline at the lerped widths and heights (an entering column at its target
 * height, a leaving one at its own), open columns' caution bands, and the level line at the drawn skyline's mean height
 * (the lerped score where a column is open). The labels, annotations and score blocks are not drawn; they snap with the
 * cold layout at the end. The row keys, names and axis labels stay.
 */
export function morphFrame(base: Scene, a: StrataData, b: StrataData, cols: readonly MorphColumn[], p: number): MotionFrame {
  const geo = geoOf(base)
  if (!geo) return { marks: [], texts: [], replaces: ['static', 'dynamic', 'text'] }
  const mg = morphGeo(cols, p, geo.x0, geo.S)
  const marks: Mark[] = []
  const line = (p0: Pt, p1: Pt, cls: string): Mark => ({ t: 'line', p0, p1, cls, stroked: true })
  a.rows.forEach((ra, i) => {
    const rb = b.rows.find((r) => r.graha === ra.graha)
    const rg = geo.rows[i]
    if (!rb || !rg) return
    const { yTop, yBase } = rg
    marks.push(line([geo.x0, yTop], [geo.x1, yTop], 'st-top'), line([geo.x0, yBase], [geo.x1, yBase], 'st-base'))
    const ca = new Map(ra.cells.map((c) => [c.varga, c]))
    const cb = new Map(rb.cells.map((c) => [c.varga, c]))
    let open = false
    const heights = cols.map((c) => {
      const x = ca.get(c.varga)
      const y = cb.get(c.varga)
      if (x?.open || y?.open) {
        open = true
        return null
      }
      const va = x?.vishwa ?? y?.vishwa ?? 0
      const vb = y?.vishwa ?? va
      return stepH(geo.h, c.kind === 'stay' ? lerp(va, vb, p) : c.kind === 'leave' ? va : vb)
    })
    for (const piece of skyline(mg, heights, yBase)) marks.push({ t: 'path', pieces: [piece], closed: true, cls: 'st-f', stroked: false })
    mg.forEach((c, j) => {
      if (heights[j] === null && c.w > 0) marks.push({ t: 'rect', x: c.x, y: yTop, w: c.w, h: geo.h, cls: 'st-cau', stroked: true })
    })
    // a score open at one end has no line between the ends: none is drawn from or toward a value never shown
    let ly: number | null = null
    if (!ra.open && !rb.open) ly = yBase - (open ? levelH(geo.h, lerp(ra.score, rb.score, p)) : mg.reduce((s, c, j) => s + c.w * (heights[j] ?? 0), 0) / Math.max(1e-9, geo.S))
    else if (!ra.open && p === 0) ly = yBase - levelH(geo.h, ra.score)
    else if (!rb.open && p === 1) ly = yBase - levelH(geo.h, rb.score)
    if (ly !== null) marks.push(line([geo.x0, ly], [geo.xs - G.lvlEnd, ly], 'st-lvl'))
    const edge = edgePieces(mg, heights, yBase, ly)
    if (edge.length) marks.push({ t: 'path', pieces: edge, closed: false, cls: 'st-e', stroked: true })
  })
  const texts: MotionText[] = base.text.filter((t: SceneText) => STILL_TEXT.test(t.id))
  // the rows' washes stay (they do not depend on the columns); a hovered column's wash goes with the columns it stood on
  const washes = base.dynamic.filter((m) => ROW_WASH.has(m.cls))
  return { marks: [...washes, ...marks], texts, replaces: ['static', 'dynamic', 'text'] }
}
