/**
 * The Varga Strata (T1-04; docs/spec/redesign/IN-strata.md; INSTRUMENTS-PORT §6.1 S9 unit tests). Every chart is the
 * engine's own (computeChart on test/fixtures/instrument-states.json's reference, second-chart, polar and unknown-time
 * inputs, the unknown-time input on other dates, and the reference under other Viṃśopaka settings); every expected
 * value is the engine's, formatted.
 *
 * - Geometry, at the nominal 1440 and 1280 bodies (S = 874, 714) and the measured ones (S = 865, 705) under every
 *   scheme and under `exaltMtOwnFull` (viśva 0): Σ widths = S, w_j = S·weight_j/20, each step = h·viśva_j/20 ± 0.25 px,
 *   the fill's area / (S·h) = score/20 ± 1e-4, the level line at h·score/20 ± 0.25 px, columns = the engine's
 *   contributions; the checks pass; the scene and its state pass the kit's audit; the level line breaks only over a
 *   column whose step top it would double or a box it would close (nine strata: Rāhu's D10 and D20), never for a mark,
 *   and leaves no stub before the score.
 * - T-EQ with the Matrix's model (`matrixRows`): every exaltation and debilitation arrow it draws for a scored graha whose
 *   sign holds is drawn (the lord columns' too, beside the engine's lord), in its direction, on the row's line inside
 *   its step, standing on a lower one or over the level line (nine strata: Venus's D2 lord), clear of the line, and
 *   named in its cell; an open column's inside its band; the arrow the birth
 *   day decides (13 September 1954, Mercury) grey over its dotted rule; the node rows' same-sign rings; under node
 *   dignity markers the node rows' arrows, each beside its sign or listed as left out, grey where the day decides them
 *   (23 January 2001).
 * - The marks' line: at h = 52 every mark of a viśva ≥ 5 column stands 6.5 px over the base (Latin); a Devanagari lord's
 *   ink keeps 1 px or more clear of the base's ink and of the step edge's.
 * - The label rule (a sign shows iff its measured width + 4 ≤ w_j; at 1280 every Latin Ṣoḍaśavarga sign shows; a
 *   Devanagari one too wide for its column is left to the cell's name and counted, `labelsLeft`); header keys ≥ 1 px
 *   apart, a leader only for a key packed off its column, from under the key to its column's true centre ± 0.25 px;
 *   every cell's pointer target 24 × 24 px or more, none overlapping, and its focus ring its column 1 px in, more than
 *   2 px clear of every text it does not hold whole, its own row's too, with every sign as wide as the label rule allows; the same-sign ring about the em box under Latin
 *   and fitted to the measured ink under Devanagari, 1 px clear of it, the node rows' rings 1 px or more apart.
 * - The Numerals setting: the spoken list, the cells' names, the titles and the rule line in its digits, the varga keys
 *   (`D9`) as written.
 * - S09-A1: the score column and the row name are T1-04's as amended (`band k of 4`, the grade words, the band range).
 * - Unknown birth time, the VA2 layer (R-K, R19; IN-strata §4), at the four bodies over eleven unknown-time charts and
 *   every set: each step at h·`vishwa.lo`/20 and each open column's caution band's top at h·`vishwa.hi`/20 ± 0.25 px;
 *   the fill the day's lowest points; the two level lines at `score.lo` and `score.hi` ± 0.25 px, the printed `lo–hi`
 *   midway between them; `bands a–b of 4` (titled with the grades) where the grade changes, the word and band where it
 *   holds; the row and cell names; VA2-D-02's vector (IR-BT §10.4). Checked against an oracle of its own, the known-time
 *   charts of each birth day every 3 hours (`daySamples`): no score, grade or viśva the day changes is printed, drawn,
 *   named or spoken as one value, each step stands at or under every sampled viśva and each band's top at or over them;
 *   S9 lane review 1's dates named (4 May 1987, 7 and 1 January 1987, and `relationshipMode = naisargika`). The MORPH's
 *   bands and level lines under an unknown time.
 * - The signs' birth-time sensitivity, the VA1 layer (IN-strata §4a): VA1-D-01 and D-02's cells (IR-BT §10.2) ruled in
 *   caution at the varies rule's depth, each change named in the cell's target (its title) and spoken; none without VA1.
 * - T-FAIL: weights summing to 19.5, points ≠ score, an open score with no open column, and an unknown time with no day
 *   range (or one not of the record: its columns, its viśva, its score or its grades) each withhold the card; the
 *   unknown-time oracle (`dayShown`) names each of seven wrong renderings (SCOPE C85).
 * - MORPH: at p ∈ {0, .25, .5, .75, 1} the strip stays a partition, leaving columns shrink monotonically to 0 and fade
 *   at 1 − p while the skyline closes over them by one riser, entering ones grow from 0, and p = 0 and p = 1 are the
 *   cold layouts of the two schemes.
 * - Keys; the drawing mounted in MeasuredMount; the card (title row, rule line, spoken list, Withheld); the inspector.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { citedNumerals } from '@shared/format'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult, DisplaySettings, PlanetId, PointId, VimshopakaDayRange, VimshopakaScheme } from '@shared/types'
import type { JyotishApi } from '@shared/api'
import { VARIES_TITLE } from '../../../src/renderer/src/components/planetFacts'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { firstFailure } from '../../../src/renderer/src/instruments/kit/checks'
import { LEFT_LEAD } from '../../../src/renderer/src/instruments/kit/leftOut'
import { ASCENT, DESCENT, grow, KIT_CLASS, type Box, type HitTarget, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../../../src/renderer/src/instruments/kit/scene'
import { GRAHA_ORDER_SPOKEN, GRAHA_ORDER_TITLE, NO_OPTIONAL_GROUPS, type ChartToken, type ChartTokenSet, type OptionalGroups } from '../../../src/renderer/src/model/labels'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { labelModeOf, pointAbbr, signName } from '../../../src/renderer/src/model/names'
import { amsaVaries, EXALT_OPEN_WORDS, gradeBand, gradeBandsTitle, gradeText, horaHalves, matrixRows, pointWord, sameWords, signLordVaries, signVaries, truncFixed, UNDETERMINED, UNDETERMINED_TITLE, variesOf, VIMSHOPAKA_SCHEMES, vimshopakaRows, type HoraHalf } from '../../../src/renderer/src/model/vargaView'
import { moveCell, strataKeys } from '../../../src/renderer/src/instruments/strata/keys'
import {
  ARROW_HALF,
  ARROW_OPEN_REACH,
  ARROW_REACH,
  checkPoints,
  checkWeights,
  bandEnd,
  bandOutlines,
  type Band,
  cellName,
  cellRing,
  drawingName,
  focusRing,
  frameWords,
  G,
  geoOf,
  glyphLine,
  gradingTag,
  hitBoxes,
  keyLeader,
  layoutStrata,
  levelPieces,
  levelsOver,
  leftNoteRungs,
  leftWords,
  listSep,
  LORD_OPEN_REACH,
  LORD_REACH,
  markLine,
  marksWords,
  morphColumns,
  morphFrame,
  morphGeo,
  polygonArea,
  restFrame,
  RING,
  rowPitch,
  RULE_SOURCE,
  rowName,
  sameNote,
  scoreTitle,
  scoreWords,
  settingTags,
  spokenLines,
  STRATA_ID,
  strataData,
  strataState,
  type MarkReach,
  type StrataCell,
  type StrataData,
  type StrataGeo,
  type StrataRow,
  type UnverifiedRule,
  unverifiedRules,
  vyRule,
  weightText,
} from '../../../src/renderer/src/instruments/strata/layout'

type El = ReactElement
const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>

const SCHEMES = VIMSHOPAKA_SCHEMES.map((s) => s.id)
/**
 * The card bodies at 1440 × 900 and 1280 × 800 (IN-strata §1): T1-04's, of a canvas with no scroll bar (S = 874 and
 * 714), and the app's, the canvas's 9 px scroll bar taken (S = 865 and 705; the e2e measures 1057 at 1440).
 */
const BODY = { '1440': { w: 1066, h: 607 }, '1280': { w: 906, h: 607 }, '1440 measured': { w: 1057, h: 607 }, '1280 measured': { w: 897, h: 607 } } as const
const WIDTHS = Object.entries(BODY)

type Name =
  | 'ref'
  | 'second'
  | 'polar'
  | 'unknown'
  | 'nodes'
  | 'nodesExalt'
  | 'santhanam'
  | 'horaSpecial'
  | 'exalt'
  | 'march1980'
  | 'march1980Hora'
  | 'march1980HoraKashinatha'
  | 'march1980HoraSuprajarama'
  | 'mercury1954'
  | 'may1987'
  | 'jan1987'
  | 'newYear1987'
  | 'newYear1987Naisargika'
  | 'march1980Next'
  | 'jan2001'
  | 'march1987'
  | 'sept1987'
  | 'sept1987Later'
  | 'sept8'
  | 'nodesD9'
const charts = {} as Record<Name, ChartResult>
/** Each chart's input and settings, for the known-time charts of its birth day (`daySamples`). */
const made = {} as Record<Name, { input: ChartInput; settings: CalcSettings }>
const make = (name: Name, input: ChartInput, overrides: Parameters<typeof mergeCalcSettings>[0] = {}): void => {
  const settings = mergeCalcSettings(overrides)
  made[name] = { input, settings }
  charts[name] = computeChart(input, settings)
}
/** The unknown-time charts: the fixture's Chennai input, time unknown, on its own date and on the dates below. */
const UNKNOWN: readonly Name[] = ['unknown', 'horaSpecial', 'march1980', 'march1980Hora', 'march1980HoraKashinatha', 'march1980HoraSuprajarama', 'mercury1954', 'may1987', 'jan1987', 'newYear1987', 'newYear1987Naisargika']

/**
 * The Viṃśopaka settings that change the strata's lines (IN-strata §4, Marks): the default ones, the nodes scored (nine
 * strata, h = 40.5) and exaltation, mūlatrikoṇa and own sign scored full (viśva 0 in debilitation).
 */
const VARIANTS = ['default', 'includeNodes', 'exaltMtOwnFull'] as const
type Variant = (typeof VARIANTS)[number]
const variants = new Map<string, ChartResult>()
/** A chart of the unit tests under a variant of its Viṃśopaka settings. */
function variantChart(name: Name, v: Variant): ChartResult {
  if (v === 'default') return charts[name]
  const k = `${name} ${v}`
  let c = variants.get(k)
  if (!c) {
    const m = made[name]
    const vim = { ...m.settings.vargas.vimshopaka, ...(v === 'includeNodes' ? { includeNodes: true } : { dignityMode: 'exaltMtOwnFull' as const }) }
    c = computeChart(m.input, { ...m.settings, vargas: { ...m.settings.vargas, vimshopaka: vim } })
    variants.set(k, c)
  }
  return c
}
/**
 * The lords no height on their row's line keeps clear of the day's lines (IN-strata §3, §4, Marks), over UNKNOWN, every
 * set and both scripts, at every body, each also found to have no room by `roomFor` (worked from the drawn lines
 * alone): their count under each variant, none under the default viśva settings (S9 green-up review 2: 85 and 12 while
 * a mark under a level line kept its em box 1.5 px clear of it as well as its ink). Under nine strata, of them, the
 * lords that hold all day (`HELD_LEFT`): none at h = 43; at h = 40.5 under the 17 px label band (S9 wave 3 review 2,
 * IN-strata §2, §4 Marks) a Devanagari D30 lord on a viśva-7 step stands 0.755 px too tall for it, between level lines
 * too close to hold it (15 March 1980, Venus's `गु` in the Daśavarga), so the 73 became 129.
 */
const MARKS_LEFT = { default: 0, includeNodes: 129, exaltMtOwnFull: 6 } as const
const HELD_LEFT = { default: 0, includeNodes: 43, exaltMtOwnFull: 0 } as const

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  make('ref', states.reference!.input)
  make('second', states.secondChart!.input)
  make('polar', states.polar!.input)
  make('unknown', states.unknownTime!.input)
  make('nodes', states.reference!.input, { vargas: { vimshopaka: { includeNodes: true } } })
  // the nodes scored under the other dignity mode: a node's debilitation sign scores 0 (vargas §7.2)
  make('nodesExalt', states.reference!.input, { vargas: { vimshopaka: { includeNodes: true, dignityMode: 'exaltMtOwnFull' } } })
  make('santhanam', states.reference!.input, { vargas: { vimshopaka: { grading: 'santhanam8' } } })
  make('horaSpecial', states.unknownTime!.input, { vargas: { vimshopaka: { horaSpecial: true } } })
  // vargas §7.2's other dignity mode: debilitation scores viśva 0, so a debilitated column has no step to hold its arrow
  make('exalt', states.reference!.input, { vargas: { vimshopaka: { dignityMode: 'exaltMtOwnFull' } } })
  const u = states.unknownTime!.input
  const on = (year: number, month: number, day: number): ChartInput => ({ ...u, dateTime: { ...u.dateTime, year, month, day } })
  // the e2e's unknown-time day: Saturn moves from Virgo into Leo and into a part of the same varga sign in D2, D10 and
  // D24 (a part-only key)
  make('march1980', on(1980, 3, 15))
  // the horā rule on that day: Parāśara's D2 (the default) and two methods whose D2 sign is not the horā's
  make('march1980Hora', on(1980, 3, 15), { vargas: { vimshopaka: { horaSpecial: true } } })
  make('march1980HoraKashinatha', on(1980, 3, 15), { vargas: { d2: { method: 'kashinatha' }, vimshopaka: { horaSpecial: true } } })
  make('march1980HoraSuprajarama', on(1980, 3, 15), { vargas: { d2: { method: 'suprajarama' }, vimshopaka: { horaSpecial: true } } })
  // 13 September 1954 at Chennai, time unknown: Mercury in Virgo all day, exalted at noon, crossing into its
  // mūlatrikoṇa degrees within the day (the D1 dignity key listed, not its sign): the Matrix's dotted arrow
  make('mercury1954', on(1954, 9, 13))
  // S9 lane review 1 (IN-strata §4): 4 May 1987, Jupiter's D45 Cancer and exalted all day, its viśva 18 while the Moon
  // is in Gemini and 10 once it is in Cancer; 7 January 1987, Mars's Ṣaḍvarga score and its D2 viśva change with no
  // sign or dignity key of the D2 listed; 1 January 1987, the Moon's D1 moves from Sagittarius (Jupiter's) into
  // Capricorn (Saturn's) over a viśva that holds, and under `naisargika` the Sun's D2 viśva changes under a label that
  // does not
  make('may1987', on(1987, 5, 4))
  make('jan1987', on(1987, 1, 7))
  make('newYear1987', on(1987, 1, 1))
  make('newYear1987Naisargika', on(1987, 1, 1), { jaimini: { dignity: { relationshipMode: 'naisargika' } } })
  // IN-strata §4 Names' vectors (IR-BT VA2-D-03): the day after the e2e's, Moon and Mars in the Ṣoḍaśavarga
  make('march1980Next', on(1980, 3, 16))
  // S9 wave 3 review 1: 23 January 2001 at Chennai, time unknown: Rāhu's and Ketu's D16 signs change within the day, so
  // under node dignity markers their D16 arrows are grey, as the Matrix's
  make('jan2001', on(2001, 1, 23))
  // S9 wave 3 review 2 (IN-strata §3, `exaltOpen`): no arrow at the working moment while the day decides one. 6 March
  // 1987, the Moon in Taurus, exalted at midnight and in its mūlatrikoṇa degrees after; 13 September 1987, the Moon so
  // and Mercury in Virgo, exalted until the morning; 16 September 1987, Mercury in Virgo never exalted, its D1 dignity
  // key listed for its mūlatrikoṇa and own sign: the known limit the Matrix shares (§10)
  make('march1987', on(1987, 3, 6))
  make('sept1987', on(1987, 9, 13))
  make('sept1987Later', on(1987, 9, 16))
  // S9 wave 4 review 2 (IN-strata §4, The view's note): 8 September 1987, the Sun's D40, the Moon's D45 and Mercury's D4
  // the D1 sign at noon under a dotted outline, each in a column too narrow for its Devanagari sign at the 897 and 1057
  // px bodies, so under Devanagari labels no set draws a dotted outline there
  make('sept8', on(1987, 9, 8))
  // the reference input on 15 March 1991: Rāhu and Ketu vargottama (Capricorn and Cancer in D1 and D9), the node rows'
  // D9 rings
  const ref = states.reference!.input
  make('nodesD9', { ...ref, dateTime: { ...ref.dateTime, year: 1991, month: 3, day: 15 } })
}, 120_000)

/** The birth day's clock times (local) the known-time charts of `daySamples` stand at: every 3 hours and its last minute. */
const DAY_TIMES = [
  [0, 0],
  [3, 0],
  [6, 0],
  [9, 0],
  [12, 0],
  [15, 0],
  [18, 0],
  [21, 0],
  [23, 59],
] as const
const sampled = new Map<Name, ChartResult[]>()
/**
 * The oracle of the unknown-time tests, independent of the strata's rule and of the engine's day range: known-time
 * charts of the unknown-time chart's birth day (its input with the time known at DAY_TIMES, its settings).
 */
function daySamples(name: Name): ChartResult[] {
  let out = sampled.get(name)
  if (!out) {
    const m = made[name]
    out = DAY_TIMES.map(([hour, minute]) => computeChart({ ...m.input, timeKnown: true, dateTime: { ...m.input.dateTime, hour, minute, second: 0 } }, m.settings))
    sampled.set(name, out)
  }
  return out
}
/** The values a fact takes over the birth day's samples. */
const overDay = <T>(name: Name, fact: (c: ChartResult) => T): Set<T> => new Set(daySamples(name).map(fact))

const display = (script: 'en' | 'hi' = 'en', numerals: 'latin' | 'devanagari' = 'latin'): DisplaySettings => ({
  ...DEFAULT_DISPLAY_SETTINGS,
  labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script },
  format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals },
})
const data = (c: ChartResult, scheme: VimshopakaScheme, script: 'en' | 'hi' = 'en', numerals: 'latin' | 'devanagari' = 'latin'): StrataData =>
  strataData(c, scheme, display(script, numerals), labelModeOf(display(script)))
const geo = (s: Scene): StrataGeo => {
  const g = geoOf(s)
  expect(g, 'the scene carries its geometry').toBeDefined()
  return g!
}

type PathMark = Extract<Mark, { t: 'path' }>
type RectMark = Extract<Mark, { t: 'rect' }>
const paths = (s: Scene, cls: string): PathMark[] => s.static.filter((m): m is PathMark => m.t === 'path' && m.cls === cls)
/** A path piece's two ends (a level line's pieces are straight). */
const ends = (pts: readonly Pt[]): readonly [Pt, Pt] => [pts[0]!, pts[pts.length - 1]!]
const rects = (s: Scene, cls: string, layer: 'static' | 'dynamic' = 'static'): RectMark[] => s[layer].filter((m): m is RectMark => m.t === 'rect' && m.cls === cls)
const textOf = (s: Scene, id: string): string | undefined => s.text.find((t) => t.id === id)?.text
/** A grade word as drawn: its first line (`gr-Ju`) and any it wraps onto (`gr-Ju-1`), joined. */
const gradeOf = (s: Scene, p: string): string =>
  s.text
    .filter((t) => new RegExp(`^gr-${p}(-\\d+)?$`).test(t.id))
    .map((t) => t.text)
    .join(' ')
/** A row's fill pieces: the skyline polygons between its band top and base. */
const fillOf = (s: Scene, r: { yTop: number; yBase: number }): (readonly Pt[])[] =>
  paths(s, 'st-f')
    .flatMap((m) => m.pieces)
    .filter((pts) => pts.every(([, y]) => y >= r.yTop - 1e-9 && y <= r.yBase + 1e-9))
/** The y of the horizontal top a skyline draws over [x0, x1], or null where none does. */
function stepTop(pieces: readonly (readonly Pt[])[], x0: number, x1: number): number | null {
  for (const pts of pieces)
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i]!, pts[i + 1]!]
      if (Math.abs(a[0] - x0) < 1e-6 && Math.abs(b[0] - x1) < 1e-6 && a[1] === b[1]) return a[1]
    }
  return null
}
/**
 * Where a level line at `y` runs (IN-strata §2), column by column, from the step tops (`lows`, viśva): not over a column
 * whose step top it would double (their clear gap under 3 px), nor over a run of columns that all rise over it between
 * two such columns whose edges touch it (their ink under 1 px from its ink: there it would close the run's feet into a
 * box). True where it runs over the column.
 */
function levelRuns(g: StrataGeo, yBase: number, lows: readonly number[], y: number): boolean[] {
  const gap = (j: number): number => Math.abs(yBase - (g.h * lows[j]!) / 20 - y) - G.edgeW / 2 - G.lvlW / 2
  const live = g.cols.flatMap((c, j) => (c.w > 0 ? [j] : []))
  const runs = g.cols.map((c, j) => c.w > 0 && gap(j) >= G.lvlNear - 1e-9)
  for (let a = 0; a < live.length; a++) {
    if (!runs[live[a]!]) continue
    let b = a
    while (b + 1 < live.length && runs[live[b + 1]!]) b++
    const run = live.slice(a, b + 1)
    // a box it would close: over tall columns, or a notch under two pointer targets long (`G.notchW`)
    const top = (j: number): number => yBase - (g.h * lows[j]!) / 20
    const notch = (): boolean => g.cols[live[b + 1]!]!.x - (g.cols[live[a - 1]!]!.x + g.cols[live[a - 1]!]!.w) < G.notchW - 1e-9 && run.every((j) => top(j) > y)
    if (a > 0 && b + 1 < live.length && gap(live[a - 1]!) < G.touch - 1e-9 && gap(live[b + 1]!) < G.touch - 1e-9 && (run.every((j) => top(j) < y) || notch())) for (const j of run) runs[j] = false
    a = b
  }
  return runs
}
/** A row draws no level line at `y`: it runs over no column (`levelRuns`). */
const noLevelLine = (g: StrataGeo, yBase: number, lows: readonly number[], y: number): boolean => !levelRuns(g, yBase, lows, y).some(Boolean)
const scoreWordsOf = (d: StrataData, row: StrataData['rows'][number]): { word: string } => {
  const b = gradeBand(d.grading, row.grade)
  const words: Readonly<Record<string, string>> = { notAuspicious: 'Not auspicious', someGood: 'Some good effects', mediocre: 'Middling', whollyFavourable: 'Wholly favourable' }
  expect(b, `${row.graha}: a band of the grading`).not.toBeNull()
  return { word: words[row.grade] ?? row.grade }
}
const overlapArea = (a: Box, b: Box): number => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
const audited = (s: Scene): void => {
  const a = auditScene(s)
  expect(auditPasses(a), a.problems.join('; ')).toBe(true)
}

// ---------------------------------------------------------------------------------------------- geometry

describe('Varga Strata: geometry (T-ANG of a partition)', () => {
  it.each(WIDTHS)('%s: Σ widths = S, w_j = S·weight/20, steps, area = score and the level line, under every scheme', (_, box) => {
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const)
      for (const scheme of SCHEMES) {
        const c = charts[name]
        const d = data(c, scheme)
        expect(firstFailure(d.checks), `${name} ${scheme}: the checks pass`).toBeNull()
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        expect(g.S).toBe(box.w - 192)
        expect(g.cols.reduce((a, x) => a + x.w, 0)).toBeCloseTo(g.S, 9)
        const table = c.vargas.vimshopaka[scheme]
        for (const row of d.rows) {
          const e = table[row.graha]!
          expect(g.cols).toHaveLength(e.contributions.length)
          const r = g.rows.find((x) => x.graha === row.graha)!
          const fill = fillOf(s, r)
          e.contributions.forEach((con, j) => {
            const col = g.cols[j]!
            expect(col.varga).toBe(con.varga)
            expect(Math.abs(col.w - (g.S * con.weight) / 20)).toBeLessThanOrEqual(1e-9)
            const top = stepTop(fill, col.x, col.x + col.w)
            expect(top, `${row.graha} ${con.varga}: a step`).not.toBeNull()
            expect(Math.abs(r.yBase - top! - (g.h * con.vishwa) / 20)).toBeLessThanOrEqual(0.25)
          })
          const area = fill.reduce((a, p) => a + polygonArea(p), 0)
          expect(Math.abs(area / (g.S * g.h) - e.score / 20), `${name} ${scheme} ${row.graha}: area = score`).toBeLessThanOrEqual(1e-4)
          // one level line, but none where it runs over no column (every step top stands within 3 px clear of it, or
          // the rest would close boxes: the steps' edges stand for it)
          const lvl = paths(s, 'st-lvl').filter((m) => m.data?.graha === row.graha)
          const none = noLevelLine(g, r.yBase, e.contributions.map((con) => con.vishwa), r.yBase - (g.h * e.score) / 20)
          expect(lvl, `${name} ${scheme} ${row.graha}: ${none ? 'no level line' : 'one level line'}`).toHaveLength(none ? 0 : 1)
          for (const p of lvl[0]?.pieces ?? []) for (const [, y] of p) expect(Math.abs(r.yBase - y - (g.h * e.score) / 20)).toBeLessThanOrEqual(0.25)
          expect(textOf(s, `sc-${row.graha}`)).toBe(truncFixed(e.score, 2))
        }
      }
  })

  it.each(WIDTHS)('%s: every step top is edged, and the level line breaks over a column whose top it would double (no edgeless fill, no second rule within 3 px)', (_, box) => {
    let broken = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        for (const row of d.rows) {
          const r = g.rows.find((x) => x.graha === row.graha)!
          const inRow = (pts: readonly Pt[]): boolean => pts.every(([, y]) => y >= r.yTop - 1e-9 && y <= r.yBase + 1e-9)
          const edge = paths(s, 'st-e').flatMap((m) => m.pieces).filter(inRow)
          const fill = fillOf(s, r)
          const lvl = paths(s, 'st-lvl').filter((m) => m.data?.graha === row.graha)
          const yLvl = lvl[0]?.pieces[0]?.[0]?.[1] ?? null
          row.cells.forEach((c, j) => {
            if (c.open) return
            const col = g.cols[j]!
            const top = stepTop(fill, col.x, col.x + col.w)
            expect(stepTop(edge, col.x, col.x + col.w), `${name} ${scheme} ${row.graha} ${c.varga}: the step top is edged`).toBe(top)
            if (yLvl === null || top === null || Math.abs(top - yLvl) - G.edgeW / 2 - G.lvlW / 2 >= G.lvlNear) return
            broken += 1
            const over = lvl[0]!.pieces.some((pts) => pts.some((a, i) => i + 1 < pts.length && Math.min(Math.max(a[0], pts[i + 1]![0]), col.x + col.w) - Math.max(Math.min(a[0], pts[i + 1]![0]), col.x) > 1e-6))
            expect(over, `${name} ${scheme} ${row.graha} ${c.varga}: the level line ${(top - yLvl).toFixed(2)} px from the step top is broken over the column`).toBe(false)
          })
        }
      }
    expect(broken, 'step tops near a level line occur in the fixtures').toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: the level line breaks only over a column whose step top it would double or a box it would close, never for a mark, and leaves no stub before the score', (_, box) => {
    let lastBroken = 0
    let flat = 0
    let lids = 0
    let rows = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'nodesExalt', 'exalt', 'santhanam'] as const)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        for (const row of d.rows) {
          rows++
          const r = g.rows.find((x) => x.graha === row.graha)!
          const ly = r.yBase - (g.h * row.score) / 20
          const pieces = paths(s, 'st-lvl').find((m) => m.data?.graha === row.graha)?.pieces ?? []
          const segs = pieces.map(ends)
          const what = `${name} ${scheme} ${row.graha}`
          for (const pts of pieces) for (const [, y] of pts) expect(Math.abs(y - ly), what).toBeLessThanOrEqual(1e-9)
          // a column the line runs over whole; one whose step top stands within 3 px clear of it, or one of a box the
          // line would close (`levelRuns`), broken over
          const near = row.cells.map((c) => Math.abs(r.yBase - (g.h * c.vishwa) / 20 - ly) - G.edgeW / 2 - G.lvlW / 2 < G.lvlNear - 1e-9)
          const runs = levelRuns(g, r.yBase, row.cells.map((c) => c.vishwa), ly)
          g.cols.forEach((col, j) => {
            const whole = segs.some(([a, b]) => Math.min(a[0], b[0]) <= col.x + 1e-6 && Math.max(a[0], b[0]) >= col.x + col.w - 1e-6)
            const any = segs.some(([a, b]) => Math.min(Math.max(a[0], b[0]), col.x + col.w) - Math.max(Math.min(a[0], b[0]), col.x) > 1e-6)
            expect(runs[j] ? whole : !any, `${what} ${col.varga}: ${near[j] ? 'broken over its step top' : runs[j] ? 'unbroken over the column' : 'left out, the box it would close'}`).toBe(true)
            if (!near[j] && !runs[j]) lids++
          })
          // the line's end: no piece in the 12 px gap alone, none under 12 px ending 3 px short of the score column
          for (const [a, b] of segs) {
            expect(Math.min(a[0], b[0]), `${what}: no stub in the gap before the score`).toBeLessThan(g.x1 - 1e-9)
            if (Math.abs(Math.max(a[0], b[0]) - (g.xs - G.lvlEnd)) <= 1e-9) expect(Math.abs(b[0] - a[0]), `${what}: the piece into the numeral`).toBeGreaterThanOrEqual(12)
          }
          if (near[near.length - 1]) lastBroken++
          // a row whose every step top stands at its score: the line broken over every column, nothing drawn
          if (near.every(Boolean)) {
            expect(pieces, `${what}: flat, no level line`).toEqual([])
            flat++
          }
        }
      }
    expect(rows).toBeGreaterThan(0)
    expect(lastBroken, 'some last column’s step top stands at the level line (the stub’s case)').toBeGreaterThan(0)
    expect(flat, 'some row’s every step top stands at its score (no line left to draw)').toBeGreaterThan(0)
    expect(lids, 'some piece would close a box (nine strata: Rāhu’s D10 and D20)').toBeGreaterThan(0)
  })

  it('leaves out a piece that would close a box: nine strata, Rāhu’s D10 and D20 between edges 1.0125 px under its line', () => {
    // the reference chart's Ṣoḍaśavarga with the nodes scored (h = 40.5): Rāhu's 10.50 over viśva 10 in every varga but
    // D10 and D20 (20), Ketu's 10.25 over viśva 10 in every varga but D40 (20); the line would run inside the tall
    // columns' fill, in line with the edges either side, whose ink it overlaps
    const d = data(charts.nodes, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    const g = geo(s)
    expect(g.h).toBe(40.5)
    for (const [p, score, tall] of [
      ['Ra', 10.5, ['D10', 'D20']],
      ['Ke', 10.25, ['D40']],
    ] as const) {
      const row = d.rows.find((x) => x.graha === p)!
      expect(row.score, p).toBe(score)
      expect(row.cells.filter((c) => c.vishwa === 20).map((c) => c.varga), p).toEqual(tall)
      expect(row.cells.every((c) => c.vishwa === 20 || c.vishwa === 10), p).toBe(true)
      const r = g.rows.find((x) => x.graha === p)!
      const ly = r.yBase - (g.h * score) / 20
      // the tall columns stand far over the line, so it is not broken over them; the viśva-10 edges stand within
      // 1.0125 px (0.50625 for Ketu) under it, their 1.5 px ink over its 1 px ink
      for (const c of row.cells) {
        const off = r.yBase - (g.h * c.vishwa) / 20 - ly
        if (c.vishwa === 20) expect(-off, `${p} ${c.varga}`).toBeCloseTo((g.h * (20 - score)) / 20, 9)
        if (c.vishwa === 20) expect(-off - G.edgeW / 2 - G.lvlW / 2, `${p} ${c.varga}: not near the line (not broken over it)`).toBeGreaterThan(G.lvlNear)
        else expect(off - G.edgeW / 2 - G.lvlW / 2, `${p} ${c.varga}: the edge touches the line`).toBeLessThan(0)
      }
      expect(levelRuns(g, r.yBase, row.cells.map((c) => c.vishwa), ly).some(Boolean), p).toBe(false)
      expect(levelsOf(s, p), `${p}: no piece left, its edges stand for its line`).toEqual([])
      expect(textOf(s, `sc-${p}`), p).toBe(truncFixed(score, 2))
    }
  })

  it('leaves out a piece that would lid a narrow notch (the reference chart’s Ṣoḍaśavarga: Mars’s D45, the Moon’s D4); a notch two targets wide or more keeps its piece', () => {
    // S9 green-up review 2: the piece over a 21.63 px notch between step edges touching the line closed it into a box
    // with a lid; the edges either side stand for the line there (IN-strata §2)
    const pieceOver = (s: Scene, p: string, x0: number, x1: number): boolean =>
      levelsOf(s, p).some((m) => m.pieces.some((pts) => Math.min(Math.max(...pts.map(([x]) => x)), x1) - Math.max(Math.min(...pts.map(([x]) => x)), x0) > 1e-6))
    const notchOf = (s: Scene, d: StrataData, p: PlanetId, varga: string): { x0: number; x1: number } => {
      const g = geo(s)
      const row = d.rows.find((x) => x.graha === p)!
      const r = g.rows.find((x) => x.graha === p)!
      const ly = r.yBase - (g.h * row.score) / 20
      const top = (k: number): number => r.yBase - (g.h * row.cells[k]!.vishwa) / 20
      const j = g.cols.findIndex((c) => c.varga === varga)
      expect(top(j) - ly - G.edgeW / 2 - G.lvlW / 2, `${p} ${varga}: falls under the line, clear of it`).toBeGreaterThanOrEqual(G.lvlNear)
      for (const k of [j - 1, j + 1]) expect(Math.abs(top(k) - ly) - G.edgeW / 2 - G.lvlW / 2, `${p} ${g.cols[k]!.varga}: its edge touches the line`).toBeLessThan(G.touch)
      return { x0: g.cols[j]!.x, x1: g.cols[j]!.x + g.cols[j]!.w }
    }
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    for (const [p, varga] of [
      ['Ma', 'D45'],
      ['Mo', 'D4'],
    ] as const) {
      const n = notchOf(s, d, p, varga)
      expect(n.x1 - n.x0, `${p} ${varga}: narrower than two targets`).toBeLessThan(G.notchW)
      expect(pieceOver(s, p, n.x0, n.x1), `${p} ${varga}: no lid`).toBe(false)
      expect(levelsOf(s, p)[0]!.pieces.length, `${p}: its line drawn elsewhere`).toBeGreaterThan(0)
    }
    // the Saptavarga's Moon: a 194.63 px notch over D12 between edges touching the line keeps its piece (it reads as the line)
    const d7 = data(charts.ref, 'saptavarga')
    const s7 = layoutStrata(d7, BODY['1440 measured'], measure)
    const n = notchOf(s7, d7, 'Mo', 'D12')
    expect(n.x1 - n.x0).toBeGreaterThanOrEqual(G.notchW)
    expect(pieceOver(s7, 'Mo', n.x0, n.x1), 'Mo D12: the line over the long notch').toBe(true)
  })

  it('fits seven strata at h = 52 under 17 px label bands with the node rows at 561 and 577 (578 under Devanagari), and nine (includeNodes) at the largest ½ px that fits', () => {
    const seven = geo(layoutStrata(data(charts.ref, 'shodasavarga'), BODY['1440'], measure))
    expect([G.labH, seven.h, seven.gap, seven.pitch]).toEqual([17, 52, 6, 75])
    expect(seven.rows.map((r) => [r.yLab, r.yTop])).toEqual(seven.rows.map((_, i) => [36 + 75 * i, 53 + 75 * i]))
    expect(seven.glyphs.map((x) => x.y)).toEqual([561, 577])
    expect(seven.glyphs[1]!.y + seven.glyphH, 'the content’s end').toBe(593)
    const sevenDeva = geo(layoutStrata(data(charts.ref, 'shodasavarga', 'hi'), BODY['1440'], measure))
    expect([sevenDeva.h, sevenDeva.gap, sevenDeva.pitch]).toEqual([52, 6, 75])
    expect(sevenDeva.glyphs.map((x) => x.y)).toEqual([561, 578])
    expect(sevenDeva.glyphs[1]!.y + sevenDeva.glyphH, 'the content’s end').toBe(595)
    const nine = geo(layoutStrata(data(charts.nodes, 'shodasavarga'), BODY['1440'], measure))
    expect(nine.rows).toHaveLength(9)
    expect(nine.glyphs).toHaveLength(0)
    expect([nine.h, nine.gap], 'the band and the gap stay (they hold the labels, their rings and the focus ring’s line); h gives way').toEqual([40.5, G.gap])
    expect(nine.h * 2).toBe(Math.floor(nine.h * 2))
    // no glyph rows: the content ends at the last pitch's foot and the focus ring's ink under it, 2 px into the last gap
    const bottom = (h: number): number => G.top0 + 9 * (G.labH + h + G.gap) - G.gap / 2 + G.focusW / 2
    expect(bottom(nine.h)).toBe(605.5)
    expect(rowPitch(nine, 8).y1 + G.focusW / 2).toBe(bottom(nine.h))
    expect(bottom(nine.h)).toBeLessThanOrEqual(BODY['1440'].h)
    expect(bottom(nine.h + 0.5)).toBeGreaterThan(BODY['1440'].h)
  })

  it('fits the same-sign ring to the Devanagari ink, 1 px clear of every sign’s and centred on the script’s; the Latin ring about the em box', () => {
    // the ink of the twelve Devanagari sign abbreviations in the bundled Noto Sans Devanagari 500 at 10 px, as measured
    // in Chromium (actualBoundingBox at 1x; IN-strata §3): 8.96 px over the baseline (the ि of मि, सिं and वृश्चि, the
    // े of मे, the ी of मी, the reph of कर्क) and 2.68 under it (the ृ of वृष and वृश्चि, the ु of तु and कुं)
    const INK = { up: 8.96, down: 2.68 }
    const ringOfMark = (m: Mark): { y0: number; y1: number } | null =>
      m.cls !== 'st-ol' ? null : m.t === 'rect' ? { y0: m.y, y1: m.y + m.h } : m.t === 'path' ? { y0: Math.min(...m.pieces.flat().map(([, y]) => y)), y1: Math.max(...m.pieces.flat().map(([, y]) => y)) } : null
    for (const script of ['en', 'hi'] as const) {
      // the reference chart's same-sign rings, scored rows and node rows (Rāhu's D24 and D45, Ketu's D30), and the
      // unknown-time chart's dotted ones
      for (const name of ['ref', 'unknown'] as const) {
        const d = data(charts[name], 'shodasavarga', script)
        const s = layoutStrata(d, BODY['1440 measured'], measure)
        const g = geo(s)
        const rings = s.static.flatMap((m) => {
          const r = ringOfMark(m)
          const t = r && s.text.find((x) => x.data?.graha === m.data?.graha && x.data?.varga === m.data?.varga && /^(lab|gl)-/.test(x.id))
          return r && t ? [{ ...r, t }] : []
        })
        expect(rings.length, `${name} ${script}: rings drawn`).toBeGreaterThan(0)
        const washed = new Map<PlanetId, Scene>()
        for (const { y0, y1, t } of rings) {
          const what = `${name} ${script} ${t.id} ${t.text}`
          const cy = (t.box.y0 + t.box.y1) / 2
          // a scored row's ring is inside its row's pitch, so in its cell's target and its row's washes, its ink 2.665 px
          // (Latin) or 2.34 px (Devanagari) under the pitch's top, the focus ring's line there: that line's 2 px ink
          // 1.665 or 1.34 px clear of it (S9 green-up review 2: 0.335 px of the Latin ring and 0.66 of the Devanagari
          // stood over the pitch, in the targets of the row over; S9 wave 3 review 2: under the 14 px band the pitch was
          // raised over the rings and its focus ring's line ran over their tops)
          const i = g.rows.findIndex((r) => r.graha === t.data?.graha)
          if (i >= 0) {
            const p = rowPitch(g, i)
            expect(y0 - G.ringW / 2 - p.y0, `${what}: under its pitch's top`).toBeCloseTo(script === 'en' ? 2.665 : 2.34, 9)
            expect(y0 - G.ringW / 2 - (p.y0 + G.focusW / 2), `${what}: clear of the focus ring's ink`).toBeGreaterThanOrEqual(1.34 - 1e-9)
            expect(p.y1 - (y1 + G.ringW / 2), `${what}: over its pitch's foot`).toBeGreaterThan(0)
            const hit = s.hit.find((h) => h.key === `${t.data?.graha}:${t.data?.varga}`)!.box
            expect([hit.y0, hit.y1], `${what}: its cell's target`).toEqual([p.y0, p.y1])
            const graha = g.rows[i]!.graha
            if (!washed.has(graha)) washed.set(graha, strataState(s, d, { focus: graha, linked: null, hoverCol: null }, measure))
            const wash = rects(washed.get(graha)!, 'st-wash', 'dynamic')[0]!
            expect([wash.y, wash.y + wash.h], `${what}: its row's wash`).toEqual([p.y0, p.y1].map((x) => expect.closeTo(x, 9)))
          }
          if (script === 'en') {
            expect([cy - y0, y1 - cy], what).toEqual([RING.latin.up, RING.latin.down].map((x) => expect.closeTo(x, 9)))
            continue
          }
          // each stroke's ink 1 px clear of the script's ink, the same either side: the ring centred on the ink box
          const over = t.y - INK.up - (y0 + G.ringW / 2)
          const under = y1 - G.ringW / 2 - (t.y + INK.down)
          expect(over, `${what}: clear over the ink`).toBeCloseTo(1, 9)
          expect(under, `${what}: clear under the ink`).toBeCloseTo(1, 9)
          // inside the row's pitch: 1 px or more clear of the band top's ink under it and of the stratum's base above
          const row = g.rows.find((r) => r.graha === t.data?.graha)
          if (row) {
            expect(row.yTop - G.baseW / 2 - (y1 + G.ringW / 2), `${what}: over the band top`).toBeGreaterThanOrEqual(1)
            expect(y0 - G.ringW / 2 - (row.yLab - g.gap + G.baseW / 2), `${what}: under the stratum above`).toBeGreaterThanOrEqual(1)
          }
        }
        // two rings in one column of the node rows (Rāhu and Ketu, always opposite, often stand in their D1 signs in the
        // same vargas, most vargas keeping the 7th sign) stand 1 px or more apart:
        // a ring's foot in the first row and a ring's top in the second, at their rows' heights in any column
        const inRow = (k: number) => rings.filter(({ t }) => t.id.startsWith('gl-') && t.y > g.glyphs[k]!.y && t.y < g.glyphs[k]!.y + g.glyphH)
        const [a, b] = [inRow(0)[0], inRow(1)[0]]
        if (name === 'ref') expect(a && b, `${script}: a ring in each node row`).toBeTruthy()
        if (a && b) expect(b.y0 - G.ringW / 2 - (a.y1 + G.ringW / 2), `${name} ${script}: the node rows' rings apart`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it.each(WIDTHS)('%s: the scene and its states pass the audit (no overlap, clip, crossing or small text), Latin and Devanagari', (_, box) => {
    for (const name of ['ref', 'second', 'polar', 'unknown', 'nodes', 'santhanam', 'exalt', 'march1980', 'mercury1954'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          const s = layoutStrata(d, box, measure)
          audited(s)
          const p = d.rows[0]!.graha
          const q = d.rows[d.rows.length - 1]!.graha
          audited(strataState(s, d, { focus: p, linked: q, hoverCol: d.columns[0]!.varga }, measure))
          audited(strataState(s, d, { focus: null, linked: null, hoverCol: null }, measure))
        }
  })

  it('marks the focus row with the accent wash and a 2 px edge, a hovered row and column with the hover grey, each over its pitch', () => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const st = strataState(s, d, { focus: 'Ju', linked: 'Sa', hoverCol: 'D9' }, measure)
    const g = geo(st)
    const ju = g.rows.find((r) => r.graha === 'Ju')!
    const sa = g.rows.find((r) => r.graha === 'Sa')!
    // the row's pitch: its label band, its stratum and the halves of the gaps over and under it (`rowPitch`), so the
    // pitches tile the strata: the wash is the pitch, and the next row's starts where it ends (S9 wave 3 review 2: under
    // the 14 px band a 1.055 px strip between the pitches was in no target)
    const pj = rowPitch(g, g.rows.indexOf(ju))
    expect([pj.y0, pj.y1]).toEqual([ju.yLab - g.gap / 2, ju.yBase + g.gap / 2])
    expect(rects(st, 'st-wash', 'dynamic').map((m) => [m.y, m.h])).toEqual([[pj.y0, g.pitch]])
    const pv = rowPitch(g, g.rows.indexOf(ju) + 1)
    expect(pv.y0, 'no strip in no target').toBe(pj.y1)
    // the pitch's foot, the line of the row's focus rings, 3.61 px over the em box of the next row's labels (IK.md §4:
    // more than 2 px)
    expect(g.gap / 2 + G.labC - ((ASCENT + DESCENT) / 2) * 10).toBeCloseTo(3.61, 9)
    expect(rects(st, 'st-sel', 'dynamic').map((m) => [m.x, m.w, m.y])).toEqual([[0, G.selW, pj.y0]])
    expect(rects(st, 'st-hov', 'dynamic').map((m) => m.y)).toEqual([rowPitch(g, g.rows.indexOf(sa)).y0])
    const d9 = g.cols.find((c) => c.varga === 'D9')!
    expect(rects(st, 'st-colh', 'dynamic').map((m) => [m.x, m.w, m.y])).toEqual([[d9.x, d9.w, rowPitch(g, 0).y0]])
    expect(st.text.find((t) => t.id === 'rk-Ju')!.cls).toBe('st-rk st-rk-on')
    expect(st.text.find((t) => t.id === 'rk-Sa')!.cls).toBe('st-rk')
  })
})

// ---------------------------------------------------------------------------------------------- labels, keys, hits

/** What keeps its Latin digits under the Devanagari numerals: a varga's key, and a citation (ruling C23). */
const LATIN_KEPT = /\bD\d+\b|\b(?:BPHS(?:-S)?|Bṛhat Parāśara Horā Śāstra)[ \u00A0](?:p\.[ \u00A0])?[\d.–]+|\bchapter \d+/g

describe('Varga Strata: labels, header keys and pointer targets', () => {
  it.each(WIDTHS)('%s: a sign label shows iff its measured width + 4 ≤ w_j (the label rule), Latin and Devanagari', (_, box) => {
    for (const scheme of SCHEMES)
      for (const script of ['en', 'hi'] as const) {
        const d = data(charts.ref, scheme, script)
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        for (const row of d.rows)
          row.cells.forEach((c, j) => {
            const fits = measure(c.ab, 10, 500) + 4 <= g.cols[j]!.w + 1e-9
            expect(textOf(s, `lab-${row.graha}-${c.varga}`) !== undefined, `${scheme} ${script} ${row.graha} ${c.varga}`).toBe(fits)
          })
      }
  })

  it.each([
    ['1280', 17.85],
    ['1280 measured', 17.625],
  ] as const)('at the %s body every Latin Ṣoḍaśavarga sign shows in the %s px column', (body, least) => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY[body], measure)
    expect(Math.min(...geo(s).cols.map((c) => c.w))).toBeCloseTo(least, 9)
    expect(s.text.filter((t) => t.id.startsWith('lab-'))).toHaveLength(d.rows.length * 16)
    expect(s.text.filter((t) => t.id.startsWith('gl-'))).toHaveLength(d.glyphs.length * 16)
  })

  it.each(WIDTHS)('%s: an unscored graha’s sign wears the Matrix’s same-sign ring (Rāhu’s D24 and D45 in Pisces, Ketu’s D30 in Virgo)', (_, box) => {
    const c = charts.ref
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, box, measure)
    const ringed = rects(s, 'st-ol').map((m) => `${m.data?.graha} ${m.data?.varga}`)
    const want: string[] = []
    for (const g of d.glyphs) {
      const d1 = c.vargas.charts.D1!.positions[g.graha]!.sign
      for (const col of d.columns) {
        const sign = c.vargas.charts[col.varga]!.positions[g.graha]!.sign
        const t = s.text.find((x) => x.id === `gl-${g.graha}-${col.varga}`)
        if (col.varga !== 'D1' && sign === d1 && t) want.push(`${g.graha} ${col.varga}`)
        if (t) expect(t.data?.same, `${g.graha} ${col.varga}`).toBe(col.varga !== 'D1' && sign === d1 ? 1 : 0)
      }
    }
    expect(ringed.filter((x) => /^(Ra|Ke) /.test(x)).sort()).toEqual(want.sort())
    expect(want).toEqual(expect.arrayContaining(['Ra D24', 'Ra D45', 'Ke D30']))
  })

  it.each(WIDTHS)('%s: T-EQ, an unscored graha’s arrows are the Matrix’s (`matrixRows`): under node dignity markers each is drawn beside its sign, titled and spoken, or listed as left out; none with them off (S9 wave 3 review 1)', (w, box) => {
    // the Matrix draws Rāhu's and Ketu's arrows under `markers.nodesDignity`; the strata's node rows drew, titled and
    // spoke none (the reference chart: Rāhu's D7 ↓, D16 ↑, D40 ↓ and D60 ↓)
    const hw = G.arrowW + G.arrowStroke / 2
    let drawn = 0
    let listed = 0
    let grey = 0
    let onOpenSign = 0
    for (const name of ['ref', 'second', 'unknown', 'march1980', 'jan2001'] as const)
      for (const on of [false, true])
        for (const script of ['en', 'hi'] as const) {
          const c = charts[name]
          const dsp: DisplaySettings = { ...display(script), markers: { ...DEFAULT_DISPLAY_SETTINGS.markers, nodesDignity: on } }
          const d = strataData(c, 'shodasavarga', dsp, labelModeOf(dsp))
          const s = layoutStrata(d, box, measure)
          audited(s)
          const g = geo(s)
          const left = leftWords(s)
          const m = new Map(matrixRows(c, dsp).flatMap((r) => r.cells.map((x) => [`${r.point}:${x.varga}`, x] as const)))
          const unscored = new Set(d.glyphs.map((x) => x.graha as string))
          const glyphArrows = arrowsOf(s).filter((a) => unscored.has(String(a.data?.graha)))
          if (!on) expect(glyphArrows, `${name} ${script}: none with node dignity markers off`).toHaveLength(0)
          for (const row of d.glyphs) {
            const line = glyphLine(d, row)
            row.cells.forEach((x, j) => {
              const mc = m.get(`${row.graha}:${x.varga}`)!
              const what = `${w} ${name} ${on ? 'on' : 'off'} ${script} ${row.graha} ${x.varga}`
              expect(x.marks.arrow, what).toBe(mc.arrow)
              // grey where the Matrix greys it: on a sign the day decides, or the arrow the day decides
              expect(x.marks.arrowOpen, what).toBe(mc.arrow !== null && (mc.signVaries || mc.arrowVaries))
              const a = glyphArrows.filter((p) => p.data?.graha === row.graha && p.data?.varga === x.varga)
              if (mc.arrow === null) {
                expect(a, what).toHaveLength(0)
                return
              }
              const word = mc.arrow === 'up' ? 'exalted' : 'debilitated'
              expect(line, `${what}: spoken`).toContain(`${x.varga} ${x.name} (`)
              expect(line.slice(line.indexOf(`${x.varga} ${x.name} (`)).split(')')[0], `${what}: spoken`).toMatch(new RegExp(`(\\(|; )${word}${x.marks.arrowOpen ? ', varies with birth time' : ''}$`))
              const sign = s.text.find((t) => t.id === `gl-${row.graha}-${x.varga}`)
              const col = g.cols[j]!
              if (a.length) {
                drawn++
                expect(a, what).toHaveLength(1)
                const p = a[0]!
                expect([p.data?.dir, p.cls], what).toEqual([mc.arrow, x.marks.arrowOpen ? 'st-ar st-arv' : 'st-ar'])
                if (x.marks.arrowOpen) grey++
                expect(p.title, what).toBe(d.figs(`${row.word} in ${x.varga}: ${x.name}${marksWords(x.marks)}`))
                // beside its drawn sign, on its em centre: the ink 3.5 px after the sign's box, `labPad` inside the column
                const xs = p.pieces.flat().map((q) => q[0])
                const ys = p.pieces.flat().map((q) => q[1])
                const cx = (Math.min(...xs) + Math.max(...xs)) / 2
                expect(sign, `${what}: beside its sign`).toBeDefined()
                expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - (sign!.box.y0 + sign!.box.y1) / 2), what).toBeLessThan(1e-9)
                expect(cx - hw - sign!.box.x1, what).toBeCloseTo(G.labPad + G.ringW / 2 + G.ringClear, 9)
                expect(cx + hw, what).toBeLessThanOrEqual(col.x + col.w - G.labPad + 1e-9)
                // one dotted rule at most, at one depth: an arrow on a sign the day decides greys over the sign's rule (or
                // its ring's dotted foot) and takes none of its own; an arrow the day decides on a held sign takes its own
                // (S9 wave 3 review 2: an open sign's arrow drew its own rule 2.1 px (Latin) or 3.3 px (Devanagari) off
                // the sign's, one underline with a jog: 23 January 2001, the nodes' D16)
                const rules = s.static.flatMap((l) => (l.t === 'line' && l.cls === 'st-ul' && l.data?.graha === row.graha && l.data?.varga === x.varga ? [l] : []))
                expect(new Set(rules.map((l) => l.p0[1])).size, `${what}: its dotted rules at one depth`).toBeLessThanOrEqual(1)
                const own = rules.filter((l) => l.p1[0] > cx - hw + 1e-9)
                expect(own, `${what}: a rule of the arrow's own only for an open arrow on a held sign`).toHaveLength(x.marks.arrowOpen && !x.signOpen ? 1 : 0)
                if (x.marks.arrowOpen && x.signOpen) onOpenSign++
              } else {
                listed++
                // left out alone where its sign is drawn and its column cannot hold it, with its sign where the label rule
                // left that out
                if (sign) {
                  expect(left, what).toContain(`${row.word} ${x.varga} ${word} arrow`)
                  expect(col.cx + measure(x.ab, 10, 500) / 2 + G.labPad + G.ringW / 2 + G.ringClear + 2 * hw, `${what}: no room`).toBeGreaterThan(col.x + col.w - G.labPad)
                } else expect(left.some((l) => l.startsWith(`${row.word} ${x.varga} ${x.name} (`) && l.endsWith(`${word}${x.marks.arrowOpen ? ', varies with birth time' : ''})`)), what).toBe(true)
              }
            })
          }
          if (on && name === 'ref' && script === 'en')
            expect(
              glyphArrows.map((p) => `${p.data?.graha} ${p.data?.varga} ${p.data?.dir}`).sort(),
              'the reference chart: the D16 and the D60 drawn, the ½-weight D7 and D40 listed',
            ).toEqual(['Ke D16 down', 'Ke D60 down', 'Ra D16 up', 'Ra D60 down'])
        }
    expect(drawn, 'arrows drawn').toBeGreaterThan(0)
    expect(listed, 'arrows listed').toBeGreaterThan(0)
    expect(grey, 'an arrow the birth day decides, grey').toBeGreaterThan(0)
    expect(onOpenSign, 'an arrow drawn on a sign the day decides').toBeGreaterThan(0)
  })

  /**
   * The header keys and their leaders (IN-strata §2): keys ≥ 1 px apart; a leader iff a key stands off its column (its
   * centre `Δ` from the column's true centre with |Δ| ≥ max(1.5, w/2)), a slant from 2 px under the key to the true
   * centre ± 0.25 px at y 30, its two ends `Δ` apart in x, ending 1 px or more clear of the ink of a same-sign ring on
   * the first label band (the taller Devanagari ring), and its 1 px stroke's butt corners (0.5 px over its end at most)
   * 1.5 px over the ink of the first row's focus ring (S9 wave 3 review 2: at y 31 they touched it). Returns how many
   * keys had leaders.
   */
  const keysAndLeaders = (s: Scene, what: string): number => {
    const g = geo(s)
    const keys = s.text.filter((t) => t.id.startsWith('hk-')).sort((a, b) => a.box.x0 - b.box.x0)
    expect(keys, what).toHaveLength(g.cols.length)
    for (let i = 1; i < keys.length; i++) expect(keys[i]!.box.x0 - keys[i - 1]!.box.x1, what).toBeGreaterThanOrEqual(1)
    const leaders = paths(s, KIT_CLASS.leader)
    const ringInk = g.rows[0]!.yLab + G.labC - Math.max(RING.latin.up, RING.deva.up) - G.ringW / 2
    let moved = 0
    for (const k of keys) {
      const c = g.cols.find((x) => x.varga === k.data?.varga)!
      const at = (k.box.x0 + k.box.x1) / 2
      const off = Math.abs(at - c.cx) >= Math.max(1.5, c.w / 2)
      const l = leaders.filter((m) => Math.abs(m.pieces[0]![0]![0] - at) <= 1e-9 && Math.abs(m.pieces[0]![0]![1] - (k.box.y1 + 2)) <= 1e-9)
      expect(l, `${what} ${c.varga}: a leader iff off its column (Δ ${(at - c.cx).toFixed(2)}, w ${c.w.toFixed(2)})`).toHaveLength(off ? 1 : 0)
      if (!off) continue
      moved++
      const [[x0], [x1, y1]] = l[0]!.pieces[0]! as [Pt, Pt]
      expect(Math.abs(x1 - c.cx), `${c.varga}: to its column's true centre`).toBeLessThanOrEqual(0.25)
      expect(y1).toBe(30)
      expect(x0 - x1).toBeCloseTo(at - c.cx, 9)
      expect(ringInk - y1, 'clear of a ring on the first label band').toBeGreaterThanOrEqual(1)
      expect(rowPitch(g, 0).y0 - G.focusW / 2 - (y1 + 0.5), 'clear of the first row’s focus ring').toBeGreaterThanOrEqual(1.5 - 1e-9)
    }
    expect(leaders, what).toHaveLength(moved)
    return moved
  }

  it.each(WIDTHS)('%s: header keys stand ≥ 1 px apart, a leader only for a key packed off its column, to its true centre', (_, box) => {
    for (const scheme of SCHEMES) keysAndLeaders(layoutStrata(data(charts.ref, scheme), box, measure), `${scheme}`)
  })

  it('a key packed off its column (a 600 px body) gets its slant, from under the key to its column’s true centre', () => {
    let moved = 0
    for (const scheme of SCHEMES) moved += keysAndLeaders(layoutStrata(data(charts.ref, scheme), { w: 600, h: 607 }, measure), `600 ${scheme}`)
    expect(moved, 'some key is packed off its column at 600').toBeGreaterThan(0)
    // the rule itself: within half the column (or 1.5 px) no leader; past it, one
    const col = { varga: 'D9' as const, x: 100, w: 20, cx: 110 }
    const box = { x0: 0, y0: 6, x1: 10, y1: 18 }
    expect(keyLeader(col, 119.9, box)).toBeNull()
    expect(keyLeader(col, 120, box)).toEqual([
      [120, 20],
      [110, 30],
    ])
    expect(keyLeader({ ...col, w: 2, cx: 101 }, 102.4, box)).toBeNull()
    expect(keyLeader({ ...col, w: 2, cx: 101 }, 102.5, box)).not.toBeNull()
  })

  /**
   * The cells' pointer targets (IN-strata §7): each 24 × 24 px or more, none overlapping; along a row they partition the
   * strip (no dead gap: each target starts where the last ends, the first at the strip's left and the last at its
   * right) and span the row's pitch; every sign label's centre and every dignity mark's centre lies in its own cell's
   * target (the narrow columns' labels and arrows are live; the focus ring is the column 1 px in, `cellRing`). Returns how many
   * targets were wider than their column.
   */
  const hitsOf = (d: StrataData, s: Scene, what: string): number => {
    const g = geo(s)
    expect(s.hit, what).toHaveLength(d.rows.length * d.columns.length)
    for (const h of s.hit) {
      expect(h.box.x1 - h.box.x0, h.key).toBeGreaterThanOrEqual(24 - 1e-9)
      expect(h.box.y1 - h.box.y0, h.key).toBeGreaterThanOrEqual(24 - 1e-9)
    }
    for (let i = 0; i < s.hit.length; i++) for (let j = i + 1; j < s.hit.length; j++) expect(overlapArea(s.hit[i]!.box, s.hit[j]!.box), `${s.hit[i]!.key} / ${s.hit[j]!.key}`).toBeLessThanOrEqual(1e-9)
    const inBox = (b: Box, x: number, y: number): boolean => x >= b.x0 - 1e-9 && x <= b.x1 + 1e-9 && y >= b.y0 - 1e-9 && y <= b.y1 + 1e-9
    let wider = 0
    d.rows.forEach((row, i) => {
      const r = g.rows[i]!
      const hs = g.cols.map((c) => s.hit.find((h) => h.key === `${row.graha}:${c.varga}`)!.box)
      expect(hs[0]!.x0, `${what} ${row.graha}: from the strip's left`).toBeCloseTo(g.cols[0]!.x, 9)
      expect(hs[hs.length - 1]!.x1, `${what} ${row.graha}: to its right`).toBeCloseTo(g.cols[g.cols.length - 1]!.x + g.cols[g.cols.length - 1]!.w, 9)
      for (let j = 1; j < hs.length; j++) expect(hs[j]!.x0, `${what} ${row.graha} ${g.cols[j]!.varga}: no gap`).toBeCloseTo(hs[j - 1]!.x1, 9)
      // the row's pitch (`rowPitch`): from the gap's middle over its band to the gap's middle under its base, so the
      // pitches tile (no strip in no target); its top and foot, the focus rings' line, keep their 2 px ink 1.5 px clear
      // of the base ink of the stratum above and of the row's own, and the foot stands more than 2 px over the em box of
      // the next row's labels (IK.md §4; S9 wave 3 review 2: the foot's ink overlapped its own base by 0.39 px, and the
      // top's stood 0.665 px under the base above)
      const p = rowPitch(g, i)
      expect([p.y0, p.y1], `${what} ${row.graha}: the gaps' middles`).toEqual([r.yLab - g.gap / 2, r.yBase + g.gap / 2])
      if (i > 0) expect(p.y0 - G.focusW / 2 - (g.rows[i - 1]!.yBase + G.baseW / 2), `${what} ${row.graha}: clear of the stratum above's base`).toBeCloseTo(1.5, 9)
      expect(p.y1 - G.focusW / 2 - (r.yBase + G.baseW / 2), `${what} ${row.graha}: clear of its base`).toBeCloseTo(1.5, 9)
      const next = g.rows[i + 1]
      if (next) expect(rowPitch(g, i + 1).y0, `${what} ${row.graha}: no strip in no target`).toBe(p.y1)
      for (const t of s.text.filter((x) => next && x.id.startsWith(`lab-${next.graha}-`))) expect(t.box.y0 - p.y1, `${what} ${t.id}: under the line`).toBeGreaterThan(2)
      for (const b of hs) expect([b.y0, b.y1], `${what} ${row.graha}: the row's pitch`).toEqual([p.y0, p.y1])
      g.cols.forEach((c, j) => {
        if (hs[j]!.x1 - hs[j]!.x0 > c.w + 1e-9) wider++
        const lab = s.text.find((t) => t.id === `lab-${row.graha}-${c.varga}`)
        if (lab) expect(inBox(hs[j]!, (lab.box.x0 + lab.box.x1) / 2, (lab.box.y0 + lab.box.y1) / 2), `${what} ${row.graha} ${c.varga}: its label in its target`).toBe(true)
        const lord = s.text.find((t) => t.id === `lord-${row.graha}-${c.varga}`)
        if (lord) expect(inBox(hs[j]!, (lord.box.x0 + lord.box.x1) / 2, (lord.box.y0 + lord.box.y1) / 2), `${what} ${row.graha} ${c.varga}: its lord in its target`).toBe(true)
        for (const a of arrowsOf(s).filter((m) => m.data?.graha === row.graha && m.data?.varga === c.varga)) {
          const xs = a.pieces.flat().map((p) => p[0])
          const ys = a.pieces.flat().map((p) => p[1])
          expect(inBox(hs[j]!, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2), `${what} ${row.graha} ${c.varga}: its arrow in its target`).toBe(true)
        }
      })
    })
    return wider
  }

  it.each(WIDTHS)('%s: the cells’ pointer targets partition each row’s strip over its pitch, each 24 × 24 px or more, each holding its column’s label and marks', (_, box) => {
    let wider = 0
    for (const name of ['ref', 'nodes', 'unknown'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          wider += hitsOf(d, layoutStrata(d, box, measure), `${name} ${scheme} ${script}`)
        }
    expect(wider, 'the narrow columns’ targets spread into their neighbours').toBeGreaterThan(0)
  })

  /** The kit's focus sweep's bodies, the e2e's 1366 × 768 too (its body 983 px: 1366 less the 383 px the 1440 and 1280 bodies leave). */
  const RING_BODIES = [...WIDTHS, ['1366 measured', { w: 983, h: 607 }]] as const
  // the kit's focus sweep (T-A11Y `focusSweep`, IN-karaka §12) on the scene's boxes, which are getBBox's (Inter's em
  // box): a ring's line, 2 px wider each way (closed), meets no text's box but the ones the ring holds whole
  const holds = (r: Box, t: Box): boolean => t.x0 >= r.x0 && t.x1 <= r.x1 && t.y0 >= r.y0 && t.y1 <= r.y1
  const meets = (r: Box, t: Box): boolean => t.x0 <= r.x1 && t.x1 >= r.x0 && t.y0 <= r.y1 && t.y1 >= r.y0 && !(t.x0 > r.x0 && t.x1 < r.x1 && t.y0 > r.y0 && t.y1 < r.y1)
  const through = (s: Scene, r: Box): Scene['text'] => s.text.filter((t) => !holds(r, t.box) && meets(r, grow(t.box, 2)))
  /** A column's two sides over a target's height: the ring before S9 wave 3 review 1's fix (the control). */
  const columnSides = (g: StrataGeo, h: HitTarget): Box => {
    const c = g.cols.find((x) => x.varga === h.data?.varga)!
    return { x0: c.x, y0: h.box.y0, x1: c.x + c.w, y1: h.box.y1 }
  }

  it.each(RING_BODIES)('%s: each cell’s focus ring, its column 1 px in over its target’s height, passes more than 2 px clear of every text it does not hold whole, its own row’s too (IK.md §4; S9 wave 3 review 1)', (w, box) => {
    // S9 wave 3: the target's foot, the next row's pitch top, ran 1.45 px over that row's labels (“Vi” at 1280 × 720).
    // S9 wave 3 review 1: the ring was the target's box, and a narrow column's 24 px target reaches into its
    // neighbours, so in its own row, which this sweep left out, the D20's and the D24's rings ran through the D20's sign
    // at the 897 px body. The control: the targets' boxes as rings fail at the 1280 bodies
    const bad: string[] = []
    let near = 0
    let beside = Infinity
    let targets = 0
    let swept = 0
    for (const name of ['ref', 'nodes', 'unknown', 'second', 'polar'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          expect(firstFailure(d.checks), `${name} ${scheme}: drawn`).toBeNull()
          const s = layoutStrata(d, box, measure)
          const g = geo(s)
          for (const h of s.hit) {
            const r = cellRing(g, h)
            expect(r, h.key).not.toBeNull()
            swept++
            for (const t of s.text) {
              if (holds(r!, t.box)) continue
              if (meets(r!, grow(t.box, 4))) near++
              // a text of the ring's own row: how far its box stands off the ring's sides
              const cy = (t.box.y0 + t.box.y1) / 2
              if (cy >= r!.y0 && cy <= r!.y1) beside = Math.min(beside, Math.max(t.box.x0 - r!.x1, r!.x0 - t.box.x1))
            }
            for (const t of through(s, r!)) bad.push(`${name} ${scheme} ${script} ${h.key}: through “${t.text}” x ${t.box.x0.toFixed(2)}–${t.box.x1.toFixed(2)}, y ${t.box.y0.toFixed(2)}–${t.box.y1.toFixed(2)} (ring x ${r!.x0.toFixed(2)}–${r!.x1.toFixed(2)}, y ${r!.y0.toFixed(2)}–${r!.y1.toFixed(2)})`)
            if (through(s, h.box).length) targets++
          }
        }
    expect(swept, 'every cell of five charts, the four sets and both scripts').toBeGreaterThan(1000)
    expect(near, 'texts within 4 px of a ring').toBeGreaterThan(0)
    expect(beside, 'the nearest text of a ring’s own row: `labPad` + `ringIn` or more off its sides').toBeGreaterThanOrEqual(G.labPad + G.ringIn - 1e-9)
    expect(beside, 'the nearest text of a ring’s own row: swept').toBeLessThan(Infinity)
    expect(bad.slice(0, 8), `${bad.length} rings`).toEqual([])
    if (w.startsWith('1280')) expect(targets, 'the targets’ boxes as rings run through texts of their rows').toBeGreaterThan(0)
  })

  it.each(RING_BODIES)('%s: every sign as wide as the label rule lets it be in the set’s narrowest column (a ½-weight one where the set has one): each ring stands `labPad` + `ringIn` from its neighbours’ signs and holds its own; rings on the columns’ sides stood exactly `labPad` off (S9 wave 3 review 1 fix: 1366 × 768)', (_, box) => {
    // run S9-w3r1fix-r1 at 1366 × 768: the browser's Devanagari signs filled a ½-weight column to its `labPad`, “कर्क”
    // 508–523 beside the D16's ring at 525, a width this file's measure (12 px an akṣara) never drew
    const bad: string[] = []
    let tight = 0
    let sides = 0
    for (const name of ['ref', 'nodes', 'unknown', 'second', 'polar'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          const g0 = geo(layoutStrata(d, box, measure))
          const half = Math.min(...g0.cols.map((c) => c.w))
          const fill: MeasureFn = (t, size, weight) => (size === 10 && weight === 500 ? half - 2 * G.labPad : measure(t, size, weight))
          const s = layoutStrata(d, box, fill)
          const g = geo(s)
          expect(g.cols, `${name} ${scheme}: the columns are the label widths' own`).toEqual(g0.cols)
          for (const t of s.text.filter((x) => x.id.startsWith('lab-'))) {
            const c = g.cols.find((x) => x.varga === t.data?.varga)!
            if (Math.min(t.box.x0 - c.x, c.x + c.w - t.box.x1) < G.labPad + 1e-9) tight++
          }
          for (const h of s.hit) {
            const r = cellRing(g, h)!
            for (const t of through(s, r)) bad.push(`${name} ${scheme} ${script} ${h.key}: through “${t.text}” x ${t.box.x0.toFixed(2)}–${t.box.x1.toFixed(2)} (ring x ${r.x0.toFixed(2)}–${r.x1.toFixed(2)})`)
            const own = s.text.find((t) => t.id === `lab-${h.key.replace(':', '-')}`)
            if (own) expect(holds(r, own.box), `${name} ${scheme} ${script} ${h.key}: its own sign held whole`).toBe(true)
            if (through(s, columnSides(g, h)).length) sides++
          }
        }
    expect(tight, 'signs exactly `labPad` inside their columns').toBeGreaterThan(0)
    expect(bad.slice(0, 8), `${bad.length} rings`).toEqual([])
    expect(sides, 'the control: rings on the columns’ sides within 2 px of a neighbour’s sign').toBeGreaterThan(0)
  })

  it.each(RING_BODIES)('%s: each cell’s ring stands on its target as the kit’s focus sweep reads it: the ring’s centre in the target, the target’s centre in the ring, a side on that centre where it lies under `ringIn` inside the column', (w, box) => {
    const inBox = (b: Box, x: number, y: number): boolean => x >= b.x0 - 1e-9 && x <= b.x1 + 1e-9 && y >= b.y0 - 1e-9 && y <= b.y1 + 1e-9
    let onCentre = 0
    for (const scheme of SCHEMES) {
      const d = data(charts.ref, scheme)
      const s = layoutStrata(d, box, measure)
      const g = geo(s)
      for (const h of s.hit) {
        const r = cellRing(g, h)!
        const c = columnSides(g, h)
        const tc = (h.box.x0 + h.box.x1) / 2
        expect([r.y0, r.y1], h.key).toEqual([h.box.y0, h.box.y1])
        expect([r.x0, r.x1], `${scheme} ${h.key}: the column's sides ${G.ringIn} px in, or the target's centre`).toEqual([Math.min(c.x0 + G.ringIn, tc), Math.max(c.x1 - G.ringIn, tc)])
        expect(inBox(h.box, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), `${scheme} ${h.key}: the ring's centre in the target`).toBe(true)
        expect(inBox(r, tc, (h.box.y0 + h.box.y1) / 2), `${scheme} ${h.key}: the target's centre in the ring`).toBe(true)
        if (r.x0 === tc || r.x1 === tc) onCentre++
      }
    }
    // the 897 px body's D20: its target's centre 0.43 px inside the column
    if (w === '1280 measured') expect(onCentre, 'a side on the target’s centre').toBeGreaterThan(0)
    else expect(onCentre).toBe(0)
  })

  it.each(RING_BODIES)('%s: the focus ring as drawn (`focusRing`) hides no same-sign ring: its ink 1 px or more clear of every ring’s ink, the whole rectangle wherever none is near; its top and foot 1.5 px clear of the bases’ ink (S9 wave 3 review 2)', (w, box) => {
    // S9 wave 3 review 2: the ring was the cell's rectangle, whose 2 px sides covered the same-sign ring of a focused
    // ringed cell in a narrow column, and whose top ran 0.5 px into the rings' tops and its foot 0.39 px into its base.
    // The control: the rectangle itself comes within 1 px of a ring's ink at the 1280 bodies
    const fw = G.focusW / 2
    const apart = (a: Box, b: Box): number => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1)
    // a ring's ink: its four 1 px strokes (a ring over a rule draws its foot as that rule, at the same height)
    const ringInk = (m: Mark): Box[] => {
      const pts: Pt[] = m.t === 'rect' ? [[m.x, m.y], [m.x + m.w, m.y + m.h]] : m.t === 'path' ? m.pieces.flat() : []
      const [x0, x1, y0, y1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
      const r = G.ringW / 2
      return [{ x0: x0 - r, y0: y0 - r, x1: x0 + r, y1: y1 + r }, { x0: x1 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r }, { x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y0 + r }, { x0: x0 - r, y0: y1 - r, x1: x1 + r, y1: y1 + r }]
    }
    // a piece's ink: each segment ± half the stroke across it, and past a joined end along it (a miter corner); a
    // piece's own ends are butt (no further)
    const pieceInk = (pc: readonly Pt[], closed: boolean): Box[] =>
      pc.flatMap((a, k) => {
        const b = pc[k + 1] ?? (closed ? pc[0] : undefined)
        if (!b) return []
        const horiz = a[1] === b[1]
        const joinedA = closed || k > 0
        const joinedB = closed || k + 2 < pc.length
        const [lo, hi] = horiz ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])]
        const loJoined = (horiz ? a[0] <= b[0] : a[1] <= b[1]) ? joinedA : joinedB
        const hiJoined = (horiz ? a[0] <= b[0] : a[1] <= b[1]) ? joinedB : joinedA
        const l0 = lo - (loJoined ? fw : 0)
        const l1 = hi + (hiJoined ? fw : 0)
        return [horiz ? { x0: l0, y0: a[1] - fw, x1: l1, y1: a[1] + fw } : { x0: a[0] - fw, y0: l0, x1: a[0] + fw, y1: l1 }]
      })
    let swept = 0
    let cut = 0
    let control = 0
    let nearest = Infinity
    const bad: string[] = []
    for (const name of ['ref', 'nodes', 'unknown', 'second', 'polar'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          const s = layoutStrata(d, box, measure)
          const g = geo(s)
          const rings = s.static.filter((m) => m.cls.split(' ').includes('st-ol')).flatMap(ringInk)
          for (const h of s.hit) {
            const f = focusRing(s, h)!
            const r = cellRing(g, h)!
            swept++
            const what = `${name} ${scheme} ${script} ${h.key}`
            // the rectangle's own ink, the control
            const rectInk = pieceInk([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]], true)
            const near = rings.some((o) => rectInk.some((i) => apart(i, o) < G.focusClear - 1e-9))
            if (near) control++
            expect(f.closed, `${what}: the whole rectangle iff no ring is near`).toBe(!near)
            if (!f.closed) cut++
            // every piece on the rectangle's edges
            for (const [x, y] of f.pieces.flat()) expect((x === r.x0 || x === r.x1) && y >= r.y0 - 1e-9 && y <= r.y1 + 1e-9 || ((y === r.y0 || y === r.y1) && x >= r.x0 - 1e-9 && x <= r.x1 + 1e-9), `${what}: on the rectangle`).toBe(true)
            for (const pc of f.pieces)
              for (const i of pieceInk(pc, f.closed))
                for (const o of rings) {
                  const gap = apart(i, o)
                  nearest = Math.min(nearest, gap)
                  if (gap < G.focusClear - 1e-9) bad.push(`${what}: ${gap.toFixed(3)} px from a ring (ink x ${i.x0.toFixed(2)}–${i.x1.toFixed(2)}, y ${i.y0.toFixed(2)}–${i.y1.toFixed(2)})`)
                }
            // its top and foot: 1.5 px clear of the base ink of the stratum above and of its own
            const i = g.rows.findIndex((x) => x.graha === h.data?.graha)
            for (const yb of [g.rows[i - 1]?.yBase, g.rows[i]!.yBase].filter((y): y is number => y !== undefined))
              for (const y of [r.y0, r.y1]) expect(Math.abs(y - yb) - fw - G.baseW / 2, `${what}: clear of the base at ${yb}`).toBeGreaterThanOrEqual(1.5 - 1e-9)
          }
        }
    expect(swept).toBeGreaterThan(1000)
    expect(bad.slice(0, 8), `${bad.length} pieces`).toEqual([])
    expect(nearest, 'some ring stands within 4 px of a focus ring').toBeLessThan(4)
    if (w.startsWith('1280')) expect([control > 0, cut], 'the control: rectangles near a ring, each cut').toEqual([true, control])
  })

  it('hitBoxes: wide columns keep their sides, a run of narrow ones spreads least-squares into its neighbours', () => {
    const col = (x: number, w: number): { varga: 'D1'; x: number; w: number; cx: number } => ({ varga: 'D1', x, w, cx: x + w / 2 })
    // all wide: the columns themselves
    expect(hitBoxes([col(0, 30), col(30, 40)], 0, 72).map((b) => [b.x0, b.x1])).toEqual([
      [0, 30],
      [30, 70],
    ])
    // a 10 px column between two 45 px ones: 7 px taken from each side, so its centre (50) stays its target's centre
    expect(hitBoxes([col(0, 45), col(45, 10), col(55, 45)], 0, 72).map((b) => [b.x0, b.x1])).toEqual([
      [0, 38],
      [38, 62],
      [62, 100],
    ])
  })

  it('names each cell and the drawing as T1-04 words them', () => {
    const d = data(charts.ref, 'shodasavarga')
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    const d9 = ju.cells.find((c) => c.varga === 'D9')!
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!.contributions.find((c) => c.varga === 'D9')!
    expect(cellName(ju, d9)).toMatch(new RegExp(`^Jupiter in D9: ${d9.name}(, same sign as D1)?(, (exalted|debilitated))?, viśva ${e.vishwa} of 20, weight ${e.weight}, ${truncFixed(e.points, 3).replace('.', '\\.')} points$`))
    expect(drawingName(d)).toBe('Varga Strata, Ṣoḍaśavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    expect(s.hit.find((h) => h.key === 'Ju:D9')!.label).toBe(cellName(ju, d9))
  })

  it.each(WIDTHS)('%s: a sign its column cannot hold is counted (`labelsLeft`) and named in its cell; none in Latin, some in Devanagari', (w, box) => {
    let hi = 0
    for (const scheme of SCHEMES)
      for (const script of ['en', 'hi'] as const) {
        const d = data(charts.ref, scheme, script)
        const s = layoutStrata(d, box, measure)
        let left = 0
        for (const row of d.rows)
          for (const c of row.cells) {
            if (textOf(s, `lab-${row.graha}-${c.varga}`) !== undefined) continue
            left++
            expect(s.hit.find((h) => h.key === `${row.graha}:${c.varga}`)!.label, `${row.graha} ${c.varga}`).toContain(`${row.word} in ${c.varga}: ${c.name}`)
          }
        for (const g of d.glyphs)
          for (const c of g.cells) {
            if (c.sign === null || textOf(s, `gl-${g.graha}-${c.varga}`) !== undefined) continue
            left++
            expect(glyphLine(d, g)).toContain(`${c.varga} ${c.name}`)
          }
        expect(s.counts.labelsLeft ?? 0, `${scheme} ${script}`).toBe(left)
        if (script === 'en' && scheme === 'shodasavarga') expect(left, `${w}: every Latin sign shows`).toBe(0)
        if (script === 'hi') hi += left
      }
    if (w.startsWith('1280')) expect(hi, 'some Devanagari sign too wide for its column at 1280').toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: every sign, key, mark and band left out for want of room is listed in words, once, in drawing order, and spoken (SCOPE C21)', (w, box) => {
    let listed = 0
    for (const name of ['ref', 'unknown', 'polar'] as const)
      for (const v of ['default', 'includeNodes'] as const)
        for (const scheme of SCHEMES)
          for (const script of ['en', 'hi'] as const) {
            const c = variantChart(name, v)
            const d = data(c, scheme, script)
            const s = layoutStrata(d, box, measure)
            const left = leftWords(s)
            const tag = `${w} ${name} ${v} ${scheme} ${script}`
            // one word group per item counted: no item is left out of the list, none listed twice
            const counted = (s.counts.labelsLeft ?? 0) + (s.counts.marksLeft ?? 0) + (s.counts.keysDropped ?? 0) + (s.counts.bandsLeft ?? 0)
            expect(left.length, tag).toBe(counted)
            expect(new Set(left).size, tag).toBe(left.length)
            // each sign not drawn, by its graha, varga and sign (the same notes as the spoken list's unscored lines)
            const signs: string[] = []
            for (const row of d.rows) for (const x of row.cells) if (textOf(s, `lab-${row.graha}-${x.varga}`) === undefined) signs.push(`${row.word} ${x.varga} ${x.name}`)
            for (const g of d.glyphs) for (const x of g.cells) if (x.sign !== null && textOf(s, `gl-${g.graha}-${x.varga}`) === undefined) signs.push(`${g.word} ${x.varga} ${x.name}`)
            const signLeft = left.filter((l) => !/ (lord \S+|exalted arrow|debilitated arrow)$|^the D\d+ key$| bands? /.test(l))
            expect(signLeft.length, tag).toBe(signs.length)
            signs.forEach((sg, k) => expect(signLeft[k]!.startsWith(sg), `${tag}: ${signLeft[k]} for ${sg}`).toBe(true))
            // every header key not drawn
            for (const col of d.columns) if (textOf(s, `hk-${col.varga}`) === undefined) expect(left, `${tag} ${col.varga}`).toContain(`the ${col.varga} key`)
            // the list is one line of the spoken list (= Copy as text), before the checks; none where nothing is left out
            const lines = spokenLines(d, left)
            if (left.length) {
              // the kit's one lead for every instrument (C64)
              expect(lines[lines.length - 2], tag).toBe(d.figs(`${LEFT_LEAD}: ${left.join('; ')}`))
            } else expect(lines, tag).toEqual(spokenLines(d))
            // a state over the scene keeps the list
            expect(leftWords(strataState(s, d, { focus: 'Ju', linked: null, hoverCol: null }, measure)), tag).toEqual(left)
            listed += left.length
          }
    if (w.startsWith('1280')) expect(listed, 'something is left out at 1280 under the Devanagari labels').toBeGreaterThan(0)
  })

  it('the card note’s ladder ends in the compact `+N`, so what was left out is never invisible; its words said and titled (SCOPE C21, C64)', () => {
    const d = data(charts.ref, 'shodasavarga', 'en')
    const caption = d.figs(frameWords(d).caption)
    const left = ['Saturn D7 Kanyā', 'Venus D10 Kanyā', 'the D24 key']
    const rungs = leftNoteRungs(caption, left, d.figs)
    const short = caption.split(' · ').slice(0, 3).join(' · ')
    expect(short).not.toBe(caption)
    expect(rungs).toEqual([
      { caption, left: 'Not drawn for want of room: Saturn D7 Kanyā; Venus D10 Kanyā; the D24 key' },
      { caption, left: '3 not drawn for want of room' },
      { caption, left: '3 not drawn' },
      { caption: short, left: '3 not drawn' },
      { caption: short, left: '+3', said: '3 not drawn for want of room' },
    ])
    // each rung shorter than the one before, by the kit's measure at the note's 12 px
    const width = (r: (typeof rungs)[number]): number => measure(r.caption, 12, 400) + measure(r.left, 12, 400)
    for (let k = 1; k < rungs.length; k++) expect(width(rungs[k]!), `rung ${k}`).toBeLessThan(width(rungs[k - 1]!))
    // a list with Devanagari words is never a rung (no face of the kit's measures it), in the setting's digits; the
    // compact rung still last
    const hi = data(charts.ref, 'shodasavarga', 'hi', 'devanagari')
    const hiCaption = hi.figs(frameWords(hi).caption)
    const hiRungs = leftNoteRungs(hiCaption, ['शनि D7 कन्या', 'the D24 key'], hi.figs)
    expect(hiRungs.map((r) => r.left)).toEqual(['२ not drawn for want of room', '२ not drawn', '२ not drawn', '+२'])
    expect(hiRungs.at(-1)!.said).toBe('२ not drawn for want of room')
    // nothing left out: no rung, and the card's note is the caption alone
    expect(leftNoteRungs(caption, [], d.figs)).toEqual([])
  })

  it('the Numerals setting: the spoken list, the cells’ names and the titles in its digits, the varga keys and the citations as written (C23)', () => {
    const d = data(charts.ref, 'shodasavarga', 'en', 'devanagari')
    const s = layoutStrata(d, BODY['1440'], measure)
    const latin = (x: string): string[] => x.replace(LATIN_KEPT, '').match(/[0-9]/g) ?? []
    const lines = spokenLines(d)
    for (const l of lines) expect(latin(l), l).toEqual([])
    expect(lines[0]).toContain('१६ vargas')
    expect(lines[0]).toContain('D1 weight ३.५')
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    expect(lines).toContain(d.figs(rowName(d, ju)))
    expect(d.figs(rowName(d, ju))).toBe('Jupiter: ९.८२, Some good effects, band २ of ४ (५ to under १०)')
    for (const h of s.hit) {
      expect(latin(h.label), h.label).toEqual([])
      expect(h.label).toMatch(/ in D\d+: /)
    }
    for (const t of s.text.filter((x) => x.title)) expect(latin(t.title!), t.id).toEqual([])
    expect(s.text.find((t) => t.id === 'hk-D9')!.title).toBe('D9 Navāṃśa, weight ३')
    expect(s.text.find((t) => t.id === 'hk-D9')!.text).toBe('D9')
    expect(textOf(s, 'sc-Ju')).toBe('९.८२')
    expect(textOf(s, 'ax-20')).toBe('२०')
    // the score's title: the grade bands in its digits, their source's verses as printed (ruling C23)
    expect(s.text.find((t) => t.id === 'sc-Ju')!.title).toContain('Grades of BPHS 7.26–27, lowest first: Not auspicious under ५ · Some good effects ५ to under १० ·')
    // the checks' words
    for (const c of d.checks) expect(latin(d.figs(c.text)), c.text).toEqual([])
  })

  it('C23: a citation keeps its Latin digits under the Devanagari numerals, every other figure in the setting’s digits', () => {
    // the one shared helper (`@shared/format` `citedNumerals`), which the strata's `figs` and the Vargas view write through
    const deva = (x: string): string => citedNumerals(x, 'devanagari')
    expect(deva('BPHS 7.17–27')).toBe('BPHS 7.17–27')
    expect(deva('grading\u00A0BPHS\u00A07.26–27')).toBe('grading\u00A0BPHS\u00A07.26–27')
    expect(deva('Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention')).toBe(
      'Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention',
    )
    expect(deva('the weights of BPHS 7.18–19 read in the chapter 6 order of the vargas')).toBe('the weights of BPHS 7.18–19 read in the chapter 6 order of the vargas')
    expect(deva('Rāhu and Ketu scored (BPHS 47): 20 in own sign, 10 elsewhere')).toBe('Rāhu and Ketu scored (BPHS 47): २० in own sign, १० elsewhere')
    expect(deva('D9 Navāṃśa, weight 3; D60 weight 4; band 2 of 4 (5 to under 10)')).toBe('D9 Navāṃśa, weight ३; D60 weight ४; band २ of ४ (५ to under १०)')
    expect(citedNumerals('BPHS 7.26–27, 5 to under 10', 'latin')).toBe('BPHS 7.26–27, 5 to under 10')
    expect(data(charts.ref, 'saptavarga', 'en', 'devanagari').figs('BPHS 7.18–19 · weight 2.5 · D60')).toBe('BPHS 7.18–19 · weight २.५ · D60')
    // every title, tag and name the card writes keeps its citations so (IN-strata §5)
    const d = data(charts.ref, 'saptavarga', 'en', 'devanagari')
    const titles = [...d.tags.flatMap((t) => [t.text, t.title ?? '']), ...layoutStrata(d, BODY['1440'], measure).text.flatMap((t) => (t.title ? [t.title] : []))].map(d.figs)
    const cites = titles.flatMap((t) => t.match(/\bBPHS(?:-S)?[ \u00A0][^ ;,)]+/g) ?? [])
    expect(cites.length).toBeGreaterThan(0)
    for (const c of cites) expect(c, c).toMatch(/^[^०-९]*$/)
    // a title cites the book, never a section of the app's spec (SCOPE C31, C46; IN-strata §5)
    for (const t of titles) expect(t, t).not.toMatch(/vargas section|§/)
  })

  it('tags the row and glyph keys with their language under the Devanagari script', () => {
    const d = data(charts.ref, 'shodasavarga', 'hi')
    const st = strataState(layoutStrata(d, BODY['1440'], measure), d, { focus: null, linked: null, hoverCol: null }, measure)
    const keys = st.text.filter((t) => /^(rk|gk)-/.test(t.id))
    expect(keys).toHaveLength(d.rows.length + d.glyphs.length)
    for (const t of keys) expect(t.lang, t.id).toBe('sa-Deva')
    for (const t of st.text.filter((x) => /^(lab|gl|lord)-/.test(x.id))) expect(t.lang, t.id).toBe('sa-Deva')
    const en = data(charts.ref, 'shodasavarga')
    const se = strataState(layoutStrata(en, BODY['1440'], measure), en, { focus: null, linked: null, hoverCol: null }, measure)
    for (const t of se.text.filter((x) => /^(rk|gk)-/.test(x.id))) expect(t.lang, t.id).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------------------------- T-EQ with the Matrix

/** A scene's dignity arrows, the open ones (`st-ar st-arv`) too. */
const arrowsOf = (s: Scene): PathMark[] => s.static.filter((m): m is PathMark => m.t === 'path' && /^st-ar( |$)/.test(m.cls))
/** The columns that show the lord (IN-strata §3): the D2 under Parāśara's method, the D30. */
const lordColumn = (c: ChartResult, v: string): boolean => v === 'D30' || (v === 'D2' && c.vargas.charts.D2?.method === 'parashara')

interface MarkAt {
  graha: string
  varga: string
  /** The mark's em centre and its reach (ink up and down, box half height). */
  cy: number
  reach: MarkReach
  /** Where the strata say it stands, and whether across its open column's band top (its outline broken under it). */
  at: string
  across: boolean
  /** Its x extent (a lord's text box, an arrow's ink). */
  x0: number
  x1: number
}
interface Teq {
  arrows: number
  lords: number
  left: number
  /** The lords left by no place keeping them clear (each counted, named in its cell), `graha varga`. */
  unplaced: string[]
  standing: number
  /** Marks standing over the level line (it would cross them on their step or on their line). */
  over: number
  /** Marks standing across an open column's band top. */
  across: number
  marks: MarkAt[]
  s: Scene
  d: StrataData
}

/**
 * T-EQ of one chart and set at one body (IN-strata §3, §4), in Latin or Devanagari: for each scored graha, the
 * Matrix's arrow (matrixRows) and, in a lord column, the engine's lord; where the day decides the sign, both grey over
 * a varies rule (the Matrix greys an open sign's arrow); each named in its cell. Every arrow is drawn. A column's lord
 * and arrow stand side by side where some height keeps them both clear (`roomFor`, worked from the drawn lines alone),
 * else the arrow alone; a lord alone is drawn where some height keeps it clear. Each drawn mark stands on the row's one
 * line inside its step (the step at the day's lowest viśva under an unknown time, VA2), on the step, or over a level
 * line (or an open column's band top), both marks of a column alike, clear of the base, the band top and every level
 * line (ink and box, 1.5 px; a line is never broken for a mark), and of an open column's band top unless it stands
 * across it, where the band's dotted top outline is broken under it.
 */
function teq(c: ChartResult, box: { w: number; h: number }, script: 'en' | 'hi' = 'en', scheme: VimshopakaScheme = 'shodasavarga'): Teq {
  const d = data(c, scheme, script)
  const s = layoutStrata(d, box, measure)
  const g = geo(s)
  const lordReach = script === 'hi' ? LORD_REACH.deva : LORD_REACH.latin
  const aw = 2 * (G.arrowW + G.arrowStroke / 2)
  const matrix = new Map(matrixRows(c, display(script)).map((r) => [r.point, r]))
  const drawn = arrowsOf(s)
  const lordTexts = s.text.filter((t) => t.id.startsWith('lord-'))
  const hasArrow = (p: string, v: string): boolean => drawn.some((m) => m.data?.graha === p && m.data?.varga === v)
  const hasLord = (p: string, v: string): boolean => lordTexts.some((t) => t.data?.graha === p && t.data?.varga === v)
  const unplaced: string[] = []
  let arrows = 0
  let lords = 0
  let left = 0
  // each row's line, where a mark stands inside its step: its height over the base, the highest at which a mark of the
  // row stands inside (IN-strata §3, one line per stratum; a column under 1 px lower stands on its own line)
  const rowLines = new Map<string, number>()
  for (const row of d.rows) {
    const yBase = g.rows[d.rows.indexOf(row)]!.yBase
    const cys = [
      ...lordTexts.filter((t) => t.data?.graha === row.graha && t.data?.at === 'inside').map((t) => (t.box.y0 + t.box.y1) / 2),
      ...drawn.filter((m) => m.data?.graha === row.graha && m.data?.at === 'inside').map((m) => {
        const ys = m.pieces.flat().map(([, y]) => y)
        return (Math.min(...ys) + Math.max(...ys)) / 2
      }),
    ]
    if (cys.length) rowLines.set(row.graha, yBase - Math.min(...cys))
  }
  const vr = variesOf(c)
  for (const row of d.rows) {
    const mr = matrix.get(row.graha)!
    row.cells.forEach((cell, j) => {
      const mc = mr.cells.find((x) => x.varga === cell.varga)!
      const what = `${scheme} ${row.graha} ${cell.varga}`
      // the facts: the Matrix's arrow and the engine's lord, the working moment's where the day decides the sign, and
      // then open (grey over a varies rule), as the Matrix greys the arrow of an open sign
      const arrow = mc.arrow
      const lord = lordColumn(c, cell.varga) ? c.vargas.charts[cell.varga]!.positions[row.graha]!.lord! : null
      expect(cell.marks.arrow, what).toBe(arrow)
      expect(cell.marks.arrowOpen, what).toBe(arrow !== null && (cell.signOpen || mc.arrowVaries))
      expect(cell.marks.lord, what).toEqual(lord ? { text: pointAbbr(lord, display(script)), word: pointWord(lord) } : null)
      // the lord varies where the engine's part key says so (in the D2 and the D30 the lord's own walk), which a sign the
      // day decides need not raise: two of its signs can share the lord (IN-strata §3)
      expect(cell.marks.lordOpen, what).toBe(lord !== null && amsaVaries(vr, cell.varga, row.graha))
      if (lord) expect(marksWords(cell.marks).includes(`lord ${pointWord(lord)} (varies with birth time)`), what).toBe(cell.marks.lordOpen)
      const hit = s.hit.find((h) => h.key === `${row.graha}:${cell.varga}`)!
      expect(hit.label, `${what}: its marks named`).toContain(marksWords(cell.marks))
      if (lord) expect(hit.label).toContain(`, lord ${pointWord(lord)}`)
      if (arrow) expect(hit.label).toContain(arrow === 'up' ? ', exalted' : ', debilitated')
      // the room: the column less its 2 px pads; every arrow fits it at the app's bodies
      const room = g.cols[j]!.w - 2 * G.labPad + 1e-9
      const lw = lord ? measure(pointAbbr(lord, display(script)), 10, 600) : 0
      const rLord = cell.marks.lordOpen ? (script === 'hi' ? LORD_OPEN_REACH.deva : LORD_OPEN_REACH.latin) : lordReach
      const rArrow = cell.marks.arrowOpen ? ARROW_OPEN_REACH : ARROW_REACH
      const rg = g.rows[d.rows.indexOf(row)]!
      const room4 = (rs: readonly MarkReach[]): boolean => roomFor(s, rg, g.cols[j]!, g.h, row, cell, rs, rowLines.get(row.graha) ?? null)
      if (arrow) {
        expect(aw, `${what}: the arrow fits its column`).toBeLessThanOrEqual(room)
        expect(hasArrow(row.graha, cell.varga), `${what}: every arrow the Matrix draws is drawn`).toBe(true)
        arrows++
      }
      if (lord) {
        // beside its arrow where some height holds the pair; alone where there is no arrow and some height holds it (inside
        // its step, on the row's line)
        const want = lw <= room && (arrow ? lw + G.markGap + aw <= room && room4([rLord, rArrow]) : room4([rLord]))
        expect(hasLord(row.graha, cell.varga), `${what}: the lord ${want ? 'drawn' : 'left, no height keeps it clear'}`).toBe(want)
        if (want) lords++
        else {
          left++
          unplaced.push(`${row.graha} ${cell.varga}`)
        }
      }
    })
  }
  expect(drawn.length).toBe(arrows)
  expect(lordTexts.length).toBe(lords)
  expect(s.counts.arrows ?? 0).toBe(arrows)
  expect(s.counts.lords ?? 0).toBe(lords)
  expect(s.counts.marksLeft ?? 0).toBe(left)
  // where each stands
  const marks: MarkAt[] = [
    ...drawn.map((m) => {
      const ys = m.pieces.flat().map(([, y]) => y)
      const xs = m.pieces.flat().map(([x]) => x)
      // the ink: the round caps reach half the stroke past the path's ends
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      const open = m.cls.includes('st-arv')
      // untitled: its cell's target, over it, says it (IN-strata §7, No title under a target)
      if (open) expect(m.title, 'an open arrow is untitled').toBeUndefined()
      if (open) expect(s.hit.find((h) => h.key === `${String(m.data?.graha)}:${String(m.data?.varga)}`)!.label).toMatch(/, (exalted|debilitated) \(varies with birth time\)|, whether it is exalted varies with birth time/)
      if (open) {
        // its dotted rule 1 px under its ink
        const y = cy + ARROW_HALF + G.ulRule + G.baseW / 2
        expect(s.static.some((l) => l.t === 'line' && l.cls === 'st-ul' && Math.abs(l.p0[1] - y) <= 1e-9 && l.p0[0] < m.pieces[1]![1]![0] && l.p1[0] > m.pieces[1]![1]![0])).toBe(true)
      }
      return { graha: String(m.data?.graha), varga: String(m.data?.varga), cy, reach: open ? ARROW_OPEN_REACH : ARROW_REACH, at: String(m.data?.at), across: m.data?.across === 1, x0: Math.min(...xs) - G.arrowStroke / 2, x1: Math.max(...xs) + G.arrowStroke / 2 }
    }),
    ...lordTexts.map((t) => {
      expect(t.lang).toBe(script === 'hi' ? 'sa-Deva' : undefined)
      const open = d.rows.find((r) => r.graha === t.data?.graha)!.cells.find((x) => x.varga === t.data?.varga)!.marks.lordOpen
      expect(t.cls, `${t.id}: grey where the day decides its sign`).toBe(open ? 'st-lord st-vary' : 'st-lord')
      if (open) {
        // untitled (its cell's target says it, IN-strata §7), over its varies rule at the W18 depth under its baseline
        // (Devanagari 0.42 em, Latin 3 px)
        expect(t.title).toBeUndefined()
        expect(s.hit.find((h) => h.key === `${String(t.data?.graha)}:${String(t.data?.varga)}`)!.label).toMatch(/, lord \S+ \(varies with birth time\)/)
        const y = vyRule(t.y, t.lang)
        expect(y - t.y - G.ulRule / 2).toBeCloseTo(script === 'hi' ? 4.2 : 3, 9)
        expect(s.static.some((l) => l.t === 'line' && l.cls === 'st-ul' && Math.abs(l.p0[1] - y) <= 1e-9 && Math.abs(l.p0[0] - t.box.x0) <= 1e-9 && Math.abs(l.p1[0] - t.box.x1) <= 1e-9), `${t.id}: its varies rule`).toBe(true)
      }
      const reach = open ? (script === 'hi' ? LORD_OPEN_REACH.deva : LORD_OPEN_REACH.latin) : lordReach
      return { graha: String(t.data?.graha), varga: String(t.data?.varga), cy: (t.box.y0 + t.box.y1) / 2, reach, at: String(t.data?.at), across: t.data?.across === 1, x0: t.box.x0, x1: t.box.x1 }
    }),
  ]
  let standing = 0
  let over = 0
  let across = 0
  const places = new Map<string, { at: string; cy: number }>()
  // a column's marks stand on one em centre, set on the step or over a line by their joint reach (IN-strata §3)
  const colMarks = (m: MarkAt): MarkAt[] => marks.filter((x) => x.graha === m.graha && x.varga === m.varga)
  for (const m of marks) {
    const row = d.rows.find((r) => r.graha === m.graha)!
    const cell = row.cells.find((x) => x.varga === m.varga)!
    const r = g.rows.find((x) => x.graha === m.graha)!
    // the step at the day's lowest viśva (the viśva under a known time; VA2)
    const top = r.yBase - (g.h * cell.day!.lo) / 20
    // the score's level lines drawn over the mark (one where it holds, the day's lowest and highest where it does not;
    // each broken over a column whose step top it would double, the step's edge standing for it there) and an open
    // column's band top
    const lines = paths(s, 'st-lvl')
      .filter((l) => l.data?.graha === m.graha)
      .flatMap((l) => l.pieces)
      .filter((pts) => Math.min(...pts.map(([x]) => x)) < m.x1 && Math.max(...pts.map(([x]) => x)) > m.x0)
      .map((pts) => pts[0]![1])
    const bandTop = cell.open ? r.yBase - (g.h * cell.day!.hi) / 20 : null
    const inkTop = m.cy - m.reach.up
    const above = m.cy - Math.max(m.reach.up, m.reach.half)
    const below = m.cy + Math.max(m.reach.down, m.reach.half)
    const jointBelow = m.cy + Math.max(...colMarks(m).map((x) => Math.max(x.reach.down, x.reach.half)))
    const what = `${scheme} ${m.graha} ${m.varga}`
    const within = inkTop >= top + G.edgeW / 2 + G.lvlClear - 1e-9 && m.cy - m.reach.half >= top - 1e-9
    const on = Math.abs(top - G.edgeW / 2 - G.lvlClear - jointBelow) <= 1e-9
    const overLine = [...lines, ...(bandTop === null || m.across ? [] : [bandTop])].some((ly) => Math.abs(ly - G.lvlW / 2 - G.lvlClear - jointBelow) <= 1e-9)
    const at = m.at === 'inside' && within ? 'inside' : m.at === 'on' && on ? 'on' : m.at === 'over' && overLine ? 'over' : null
    expect(at, `${what}: on the row's line inside its step, standing on it, or standing over a level line (${m.at})`).not.toBeNull()
    // the marks inside a stratum's steps stand on its one line, or a column on its own line under 1 px lower (IN-strata §3)
    if (at === 'inside') {
      const line = r.yBase - m.cy
      const own = Math.max(...colMarks(m).map((x) => markLine(x.reach)))
      const k = rowLines.get(m.graha)!
      expect(Math.abs(line - k) <= 1e-9 || (Math.abs(line - own) <= 1e-9 && k - own > 0 && k - own < G.lineSlack), `${what}: on the row's line ${k}, or its own ${own} under 1 px lower (at ${line})`).toBe(true)
    }
    // the ink keeps 1 px or more clear of the base's ink, and ink and box 1 px of the band top's
    expect(r.yBase - G.baseW / 2 - (m.cy + m.reach.down), `${what}: clear of the base`).toBeGreaterThanOrEqual(G.baseClear - 1e-9)
    expect(above - (r.yTop + G.baseW / 2), `${what}: under the band top`).toBeGreaterThanOrEqual(G.baseClear - 1e-9)
    // a level line is never broken for a mark: over it the mark's ink and box keep 1.5 px clear of the line's ink, under it
    // the ink 1.5 px and the box clear of it (S9 green-up review 2: the box's 1.5 px sent a Devanagari lord whose ink
    // stood 2.58 px under the line over it, 21 px over its step)
    for (const ly of lines) expect(below <= ly - G.lvlW / 2 - G.lvlClear + 1e-9 || (inkTop >= ly + G.lvlW / 2 + G.lvlClear - 1e-9 && m.cy - m.reach.half >= ly + G.lvlW / 2 - 1e-9), `${what}: clear of the line at ${ly}`).toBe(true)
    // an open column's band top (its dotted outline): the ink 1.5 px clear of its ink, the box clear of the outline
    // (IN-strata §4); a mark across it breaks the outline, no piece of which comes within 1.5 px of the mark
    if (bandTop !== null && !m.across) {
      const half = m.reach.half
      const overTop = m.cy + m.reach.down <= bandTop - G.lvlW / 2 - G.lvlClear + 1e-9 && m.cy + half <= bandTop - G.lvlW / 2 + 1e-9
      const underTop = inkTop >= bandTop + G.lvlW / 2 + G.lvlClear - 1e-9 && m.cy - half >= bandTop + G.lvlW / 2 - 1e-9
      expect(overTop || underTop, `${what}: clear of its band top at ${bandTop}`).toBe(true)
    }
    if (m.across) {
      expect(bandTop, `${what}: across the band top of an open column`).not.toBeNull()
      across++
      const outline = paths(s, 'st-cauo').find((o) => o.data?.graha === m.graha && o.data?.varga === m.varga)!
      for (const pts of outline.pieces)
        for (let k = 0; k + 1 < pts.length; k++) {
          const [a, b] = [pts[k]!, pts[k + 1]!]
          if (a[1] !== b[1] || Math.abs(a[1] - bandTop!) > 1e-9) continue
          const clearX = Math.max(a[0], b[0]) <= m.x0 - G.lvlClear + 1e-9 || Math.min(a[0], b[0]) >= m.x1 + G.lvlClear - 1e-9
          expect(clearX, `${what}: the band's top outline broken under the mark`).toBe(true)
        }
    }
    const k = `${m.graha} ${m.varga}`
    const first = places.get(k)
    if (first) {
      expect(first.at, `${what}: both marks of a column alike`).toBe(at)
      expect(m.cy, `${what}: both marks of a column on one em centre`).toBeCloseTo(first.cy, 9)
    }
    places.set(k, { at: at!, cy: m.cy })
    if (at === 'on') standing++
    if (at === 'over') over++
  }
  return { arrows, lords, left, unplaced, standing, over, across, marks, s, d }
}

/**
 * Whether some height in a column keeps all its marks clear (IN-strata §3, §4), worked from the stratum's lines alone:
 * over each of its lines (the band top, the step's edge, the score's level lines where drawn over the column, an
 * open column's band top), each mark as low as that line lets it stand, and then wholly over or wholly under every line;
 * under the lowest, on the row's line over the base (`rowLine`, where a mark of the row stands inside its step; else each on its
 * own line, `markLine`: a row none of whose marks stands inside could take any line, IN-strata §3). Clearances: the band top's ink 1 px (ink and box); a level line's 1.5 px
 * (ink and box); the step edge's 1.5 px (ink; over it the box too, under it the box clear of its line); an open
 * column's band top 1.5 px (ink; the box clear of its outline), or none where the marks stand across it (its outline
 * then breaks under them); the base's ink 1 px.
 */
function roomFor(s: Scene, r: { yTop: number; yBase: number }, col: { x: number; w: number }, h: number, row: StrataRow, cell: StrataCell, reaches: readonly MarkReach[], rowLine: number | null): boolean {
  interface Line {
    y: number
    /** Half the line's ink. */
    w: number
    /** A mark over it, under it: its ink's and its box's clearance from the line's ink (null: none stands over it). */
    over: { ink: number; box: number } | null
    under: { ink: number; box: number }
  }
  const step = r.yBase - (h * cell.day!.lo) / 20
  const cx = col.x + col.w / 2
  // the row's level lines as drawn over the column (one is broken where it would double the step's edge)
  const levels = paths(s, 'st-lvl')
    .filter((m) => m.data?.graha === row.graha)
    .flatMap((m) => m.pieces)
    .filter((pts) => Math.min(...pts.map(([x]) => x)) <= cx && Math.max(...pts.map(([x]) => x)) >= cx)
    .map((pts) => pts[0]![1])
  const roomAmong = (bandTop: boolean): boolean => {
    const lines: Line[] = [
      { y: r.yTop, w: G.baseW / 2, over: null, under: { ink: G.baseClear, box: G.baseClear } },
      // a mark under a level line: its ink 1.5 px clear, its box clear of the line's ink (S9 green-up review 2)
      ...levels.map((y): Line => ({ y, w: G.lvlW / 2, over: { ink: G.lvlClear, box: G.lvlClear }, under: { ink: G.lvlClear, box: 0 } })),
      ...(cell.open && bandTop ? [{ y: r.yBase - (h * cell.day!.hi) / 20, w: G.lvlW / 2, over: { ink: G.lvlClear, box: 0 }, under: { ink: G.lvlClear, box: 0 } }] : []),
      { y: step, w: G.edgeW / 2, over: { ink: G.lvlClear, box: G.lvlClear }, under: { ink: G.lvlClear, box: -G.edgeW / 2 } },
    ].sort((a, b) => a.y - b.y)
    // the column's marks on one em centre: on the row's line (or their own, under 1 px lower) under the lowest line, else
    // the lowest centre at which every mark clears the line under it
    const own = Math.max(...reaches.map(markLine))
    const centres = (lower: Line | null): number[] =>
      lower === null
        ? [rowLine ?? own, ...(rowLine !== null && own < rowLine && rowLine - own < G.lineSlack ? [own] : [])].map((l) => r.yBase - l)
        : [Math.min(...reaches.map((m) => lower.y - lower.w - Math.max(m.down + lower.over!.ink, m.half + lower.over!.box)))]
    // every line, not only the nearest over the marks (S9 wave 3 review 2: at viśva 20, where the step's edge is the band
    // top, the edge alone was checked, and a Devanagari lord's box 0.52 px into the band top's 1 px clearance passed)
    const clearOf = (l: Line, cy: number, m: MarkReach): boolean =>
      (l.over !== null && cy + m.down <= l.y - l.w - l.over.ink + 1e-9 && cy + m.half <= l.y - l.w - l.over.box + 1e-9) ||
      (cy - m.up >= l.y + l.w + l.under.ink - 1e-9 && cy - m.half >= l.y + l.w + l.under.box - 1e-9)
    const fits = (cy: number, m: MarkReach): boolean => cy + m.down <= r.yBase - G.baseW / 2 - G.baseClear + 1e-9 && lines.every((l) => clearOf(l, cy, m))
    return [...lines.filter((l) => l.over !== null), null].some((lower) => centres(lower).some((cy) => reaches.every((m) => fits(cy, m))))
  }
  return roomAmong(true) || roomAmong(false)
}

describe('Varga Strata: the Matrix’s arrows and the lords (T-EQ)', () => {
  it.each(WIDTHS)('%s: every arrow the Matrix draws and every lord, for a scored graha, drawn beside each other on the row’s line or standing on the step, in every set and script', (_, box) => {
    let standing = 0
    let arrows = 0
    let lords = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'nodesExalt', 'exalt'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const t = teq(charts[name], box, script, scheme)
          expect(t.left, `${name} ${scheme} ${script}: every mark drawn`).toBe(0)
          standing += t.standing
          arrows += t.arrows
          lords += t.lords
        }
    expect(arrows, 'some arrow').toBeGreaterThan(0)
    expect(lords, 'some lord').toBeGreaterThan(0)
    expect(standing, 'some mark stands on a step too low to hold it (exaltMtOwnFull’s viśva 0)').toBeGreaterThan(0)
  })

  it('a lord column’s arrow stands beside its lord, 2 px after it (the D2 and the D30 too)', () => {
    let pairs = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const) {
      const { s } = teq(charts[name], BODY['1440'])
      for (const a of arrowsOf(s)) {
        const l = s.text.find((t) => t.id === `lord-${a.data?.graha}-${a.data?.varga}`)
        if (!l) continue
        pairs++
        const ax0 = Math.min(...a.pieces.flat().map(([x]) => x)) - G.arrowStroke / 2
        expect(ax0 - l.box.x1, `${a.data?.graha} ${a.data?.varga}`).toBeCloseTo(G.markGap, 9)
      }
    }
    expect(pairs, 'some lord column holds an arrow').toBeGreaterThan(0)
  })

  it.each(VARIANTS.flatMap((v) => WIDTHS.map(([k, box]) => [v, k, box] as const)))(
    'under an unknown time, %s, %s: in every set and script every arrow the Matrix draws is drawn, an open column’s on its step at the day’s lowest viśva or across its band top, a mark of an open sign or an open arrow grey over its rule; a lord left only where no height keeps it clear',
    (variant, _, box) => {
      let openMarks = 0
      let openArrows = 0
      let openSignMarks = 0
      let across = 0
      const unplaced: string[] = []
      const held: string[] = []
      for (const name of UNKNOWN)
        for (const scheme of SCHEMES)
          for (const script of ['en', 'hi'] as const) {
            const t = teq(variantChart(name, variant), box, script, scheme)
            unplaced.push(...t.unplaced.map((k) => `${name} ${scheme} ${script} ${k}`))
            // each lord left at h = 52 is one the birth day decides (grey): one that holds finds a place under the day's
            // lines; under nine strata, as many as HELD_LEFT counts
            for (const k of t.unplaced) {
              const [g, v] = k.split(' ')
              if (!t.d.rows.find((r) => r.graha === g)!.cells.find((x) => x.varga === v)!.marks.lordOpen) held.push(`${name} ${scheme} ${script} ${k}`)
            }
            across += t.across
            for (const m of t.marks) {
              const cell = t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!
              if (cell.open) openMarks++
              if (cell.signOpen) openSignMarks++
            }
            openArrows += arrowsOf(t.s).filter((m) => m.cls === 'st-ar st-arv').length
          }
      expect(openMarks, 'an open column keeps its marks').toBeGreaterThan(0)
      expect(openSignMarks, 'a column whose sign the day decides keeps its marks, grey (the Matrix’s grey arrow)').toBeGreaterThan(0)
      expect(openArrows, 'some arrow the birth day decides').toBeGreaterThan(0)
      // the lords no height on the row's line keeps clear of the day's lines (IN-strata §3, §4), each named in its
      // cell: none under the default viśva settings; under nine strata (h = 40.5) and under exaltMtOwnFull, as many as
      // MARKS_LEFT counts
      expect(unplaced.length, `${variant}: ${unplaced.join('; ')}`).toBe(MARKS_LEFT[variant])
      expect(held.length, `${variant}: the lords that hold all day left: ${held.join('; ')}`).toBe(HELD_LEFT[variant])
      if (variant === 'includeNodes') expect(held, 'one is 15 March 1980’s Venus D30 in the Daśavarga').toContain('march1980 dasavarga hi Ve D30')
      if (variant === 'includeNodes') expect(across, 'some mark across its band top').toBeGreaterThan(0)
    },
  )

  it('one line per stratum: 23 August 1987, the Moon’s D2 lord `Su` stands on the line of its D30 lord `Sa`, whose varies rule raises it (Ṣoḍaśavarga, the 1440 body)', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    const d2 = s.text.find((t) => t.id === 'lord-Mo-D2')!
    const d30 = s.text.find((t) => t.id === 'lord-Mo-D30')!
    expect([d2.text, d30.text, d30.cls]).toEqual(['Su', 'Sa', 'st-lord st-vary'])
    expect([d2.data?.at, d30.data?.at]).toEqual(['inside', 'inside'])
    expect(d2.y).toBeCloseTo(d30.y, 9)
    // the row's line is the open lord's: its varies rule 1 px clear of the base's ink
    const r = geo(s).rows.find((x) => x.graha === 'Mo')!
    expect(r.yBase - (d30.box.y0 + d30.box.y1) / 2).toBeCloseTo(markLine(LORD_OPEN_REACH.latin), 9)
  })

  it('S9 wave 3 review 2, SCOPE C98: no arrow at the working moment while the day decides one (`exaltOpen`): 6 March 1987, the Moon; 13 September 1987, the Moon and Mercury; by the engine’s `dignity.<P>.exalted`, named in the Matrix’s words and drawn open as the Matrix draws it; 16 September 1987, Mercury never exalted, neither', () => {
    // the strata said nothing of it while the Matrix's cell said `, whether it is exalted varies with birth time`; then
    // both said it in words and drew nothing, by a rule that also marked 16 September 1987's Mercury (SCOPE C98)
    expect(EXALT_OPEN_WORDS).toBe('whether it is exalted varies with birth time')
    const exaltKeys = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => /^dignity\.\w+\.exalted$/.test(k)).sort()
    for (const [name, grahas] of [
      ['march1987', ['Mo']],
      ['sept1987', ['Mo', 'Me']],
    ] as const) {
      const c = charts[name]
      // the oracle: the day's known-time charts, exalted at some hours and not at others; none at the working moment
      for (const p of grahas) {
        expect([...overDay(name, (k) => k.dignity.dignity[p] === 'exalted')].sort(), `${name} ${p}: exalted for part of the day`).toEqual([false, true])
        expect(c.dignity.dignity[p], `${name} ${p}: not at the working moment`).not.toBe('exalted')
      }
      // the engine's key for the exaltation alone (IR-BT §6.3), exactly those grahas
      expect(exaltKeys(c), name).toEqual(grahas.map((p) => `dignity.${p}.exalted`).sort())
      const mx = new Map(matrixRows(c, display()).map((r) => [r.point, r.cells.find((x) => x.varga === 'D1')!]))
      for (const scheme of SCHEMES) {
        const d = data(c, scheme)
        const s = layoutStrata(d, BODY['1440 measured'], measure)
        for (const row of d.rows) {
          const cell = row.cells.find((x) => x.varga === 'D1')
          if (!cell) continue
          const mc = mx.get(row.graha)!
          const what = `${name} ${scheme} ${row.graha}`
          // T-EQ with the Matrix's third case
          expect(cell.marks.exaltOpen, what).toBe(mc.arrow === null && mc.arrowVaries)
          expect(cell.marks.exaltOpen, what).toBe((grahas as readonly string[]).includes(row.graha))
          if (!cell.marks.exaltOpen) continue
          // drawn: the exaltation's arrow, open (the Matrix's `drawnArrow`)
          expect([cell.marks.arrow, cell.marks.arrowOpen], what).toEqual(['up', true])
          expect(marksWords(cell.marks), what).toBe(`, ${EXALT_OPEN_WORDS}`)
          const label = s.hit.find((h) => h.key === `${row.graha}:D1`)!.label
          expect(label, what).toContain(`: ${cell.name}, whether it is exalted varies with birth time, viśva`)
          expect(label, `${what}: never said exalted`).not.toMatch(/, exalted\b/)
          const drawn = arrowsOf(s).filter((m) => m.data?.graha === row.graha && m.data?.varga === 'D1')
          expect(drawn.map((m) => [m.cls, m.data?.dir]), `${what}: the open arrow drawn`).toEqual([['st-ar st-arv', 'up']])
          // its dotted rule 1 px under its ink
          const ys = drawn[0]!.pieces.flat().map(([, y]) => y)
          const y = (Math.min(...ys) + Math.max(...ys)) / 2 + ARROW_HALF + G.ulRule + G.baseW / 2
          const x = drawn[0]!.pieces[1]![1]![0]
          expect(s.static.some((l) => l.t === 'line' && l.cls === 'st-ul' && Math.abs(l.p0[1] - y) <= 1e-9 && l.p0[0] < x && l.p1[0] > x), `${what}: its dotted rule`).toBe(true)
        }
      }
    }
    // the negative case (IR-BT §10.5 EX-D-02): 16 September 1987, Mercury in Virgo past its exaltation degrees all day,
    // mūlatrikoṇa and then own, never exalted; its D1 dignity key is listed, the exaltation's is not, and neither
    // surface marks, draws or says its exaltation
    const late = charts.sept1987Later
    expect([...overDay('sept1987Later', (k) => k.dignity.dignity.Me === 'exalted')]).toEqual([false])
    expect(late.indeterminate, 'the D1 dignity moves').toContain('vargas.D1.Me.dignity')
    expect(exaltKeys(late)).toEqual([])
    const mLate = matrixRows(late, display()).find((r) => r.point === 'Me')!.cells[0]!
    expect([mLate.arrow, mLate.arrowVaries], 'the Matrix').toEqual([null, false])
    const d = data(late, 'shodasavarga')
    const me = d.rows.find((r) => r.graha === 'Me')!.cells.find((x) => x.varga === 'D1')!
    expect(me.marks, 'the strata').toMatchObject({ arrow: null, arrowOpen: false, exaltOpen: false })
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    expect(s.hit.find((h) => h.key === 'Me:D1')!.label).not.toMatch(/exalted/)
    expect(arrowsOf(s).filter((m) => m.data?.graha === 'Me' && m.data?.varga === 'D1')).toHaveLength(0)
  })

  it('S9 wave 3 review 2: a D9 same-sign ring is said `vargottama`, as the tradition names it and the Matrix says it; any other varga’s `same sign as D1`', () => {
    expect([sameWords('D9'), sameWords('D2'), sameWords('D60')]).toEqual(['vargottama', 'same sign as D1', 'same sign as D1'])
    let d9 = 0
    let others = 0
    let glyphD9 = 0
    for (const name of ['ref', 'second', 'polar', 'nodes'] as const) {
      const c = charts[name]
      for (const scheme of SCHEMES) {
        const d = data(c, scheme)
        const s = layoutStrata(d, BODY['1440 measured'], measure)
        for (const row of d.rows)
          for (const cell of row.cells) {
            // the oracle: the engine's signs
            const same = cell.varga !== 'D1' && c.vargas.charts[cell.varga]!.positions[row.graha]!.sign === c.vargas.charts.D1!.positions[row.graha]!.sign
            expect(cell.same, `${name} ${row.graha} ${cell.varga}`).toBe(same)
            const label = s.hit.find((h) => h.key === `${row.graha}:${cell.varga}`)!.label
            if (!same) {
              expect(label).not.toMatch(/vargottama|same sign as D1/)
              continue
            }
            if (cell.varga === 'D9') {
              d9++
              // after the column's lord and arrow, as the Matrix orders a cell's words (W17, IN-strata §8)
              expect(label, `${name} ${row.graha}`).toContain(`: ${cell.name}${marksWords(cell.marks)}, vargottama, `)
              expect(label).not.toContain('same sign as D1')
            } else {
              others++
              expect(label, `${name} ${row.graha} ${cell.varga}`).toContain(`: ${cell.name}${marksWords(cell.marks)}, same sign as D1, `)
            }
          }
      }
    }
    // the node rows' D9 (their spoken line), over the unknown-time charts too: a dotted ring's words as well
    for (const name of ['ref', 'second', 'polar', 'nodesD9', 'jan2001', 'march1987', 'sept1987', ...UNKNOWN] as const) {
      const d = data(charts[name], 'shodasavarga')
      for (const g of d.glyphs) {
        const cell = g.cells.find((x) => x.varga === 'D9')!
        const line = glyphLine(d, g)
        // the ring's words last in the sign's notes, the Matrix's order (W17, IN-strata §8), one form of one fact: a
        // working-moment vargottama the day decides is `vargottama, varies with birth time` (S9 wave 4 review 2)
        if (cell.outlineOpen && !cell.same) expect(line, `${name} ${g.graha}`).toMatch(new RegExp(`D9 ${cell.name} \\((?:[^()]*; )?whether it is vargottama varies with birth time\\)`))
        else if (cell.same) expect(line, `${name} ${g.graha}`).toMatch(new RegExp(`D9 ${cell.name} \\((?:[^()]*; )?vargottama${cell.outlineOpen ? ', varies with birth time' : ''}\\)`))
        else continue
        expect(line.slice(line.indexOf('D9 ')).split(')')[0]).not.toMatch(/D1 sign/)
        glyphD9++
      }
    }
    expect([d9 > 0, others > 0, glyphD9 > 0], 'a scored D9 ring, another varga’s, a node row’s D9').toEqual([true, true, true])
  })

  it('S9-VA review 3: 15 March 1980, Saturn’s D30 is Libra or Taurus, Venus’s all day: its sign and its arrow grey, its lord plain and named `lord Venus`', () => {
    // the oracle: the day's known-time charts, Saturn crossing from Virgo 0°01′ into Leo (Taurus, then Libra, in D30)
    expect([...overDay('march1980', (k) => k.vargas.charts.D30!.positions.Sa!.sign)].sort()).toEqual([1, 6])
    expect([...overDay('march1980', (k) => k.vargas.charts.D30!.positions.Sa!.lord)]).toEqual(['Ve'])
    for (const scheme of SCHEMES) {
      const d = data(charts.march1980, scheme)
      const sa = d.rows.find((r) => r.graha === 'Sa')!
      const cell = sa.cells.find((x) => x.varga === 'D30')!
      expect([cell.signOpen, cell.marks.lord?.word, cell.marks.lordOpen, cell.marks.arrow, cell.marks.arrowOpen], scheme).toEqual([true, 'Venus', false, 'up', true])
      const name = cellName(sa, cell)
      expect(name, scheme).toContain(', sign varies with birth time, lord Venus, exalted (varies with birth time)')
      const s = layoutStrata(d, BODY['1440 measured'], measure)
      const lord = s.text.find((t) => t.id === 'lord-Sa-D30')!
      expect([lord.text, lord.cls, lord.title], scheme).toEqual(['Ve', 'st-lord', undefined])
      expect(s.static.some((m) => m.t === 'line' && m.cls === 'st-ul' && m.p0[0] >= lord.box.x0 - 1e-9 && m.p1[0] <= lord.box.x1 + 1e-9 && m.p0[1] > lord.y), `${scheme}: no varies rule under the lord`).toBe(false)
      expect(arrowsOf(s).find((m) => m.data?.graha === 'Sa' && m.data?.varga === 'D30')?.cls, scheme).toBe('st-ar st-arv')
    }
  })

  it('a lord the day’s samples see change is marked as varying, in every unknown-time chart, set and lord column; some sign the day decides keeps its lord plain', () => {
    let open = 0
    let kept = 0
    for (const name of UNKNOWN)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        for (const row of d.rows)
          row.cells.forEach((cell, j) => {
            if (!cell.marks.lord) return
            const lords = overDay(name, (k) => k.vargas.charts[cell.varga]!.positions[row.graha]!.lord)
            if (lords.size > 1) expect(cell.marks.lordOpen, `${name} ${scheme} ${row.graha} ${cell.varga} (${[...lords].join(', ')}, column ${j})`).toBe(true)
            if (cell.marks.lordOpen) open++
            else if (cell.signOpen) kept++
          })
      }
    expect(open, 'some lord varies').toBeGreaterThan(0)
    expect(kept, 'some sign the day decides keeps its lord').toBeGreaterThan(0)
  })

  it.each([['1440 measured'], ['1280 measured']] as const)('S9-VA review 3, %s: 23 August 1987, Venus’s D2 `Su` stands inside its step on its own line, 0.53 px under the row’s (raised for an open arrow’s rule), not over the day’s level lines', (w) => {
    const d = data(charts.unknown, 'shodasavarga')
    const s = layoutStrata(d, BODY[w], measure)
    const r = geo(s).rows.find((x) => x.graha === 'Ve')!
    const su = s.text.find((t) => t.id === 'lord-Ve-D2')!
    expect([su.text, su.data?.at]).toEqual(['Su', 'inside'])
    expect(r.yBase - (su.box.y0 + su.box.y1) / 2).toBeCloseTo(G.markC, 9)
    // the row's line, where its open arrows stand: their rule 1 px clear of the base's ink
    const inside = arrowsOf(s).filter((m) => m.data?.graha === 'Ve' && m.data?.at === 'inside' && m.cls === 'st-ar st-arv')
    expect(inside.length).toBeGreaterThan(0)
    for (const m of inside) {
      const ys = m.pieces.flat().map(([, y]) => y)
      expect(r.yBase - (Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(markLine(ARROW_OPEN_REACH), 9)
    }
    expect(markLine(ARROW_OPEN_REACH) - G.markC).toBeLessThan(G.lineSlack)
  })

  it('at h = 52 every Latin mark of a viśva ≥ 5 column stands on the row’s line, 6.5 px over the base', () => {
    let n = 0
    for (const name of ['ref', 'second', 'polar', 'exalt'] as const) {
      const t = teq(charts[name], BODY['1440'])
      const g = geo(t.s)
      expect(g.h).toBe(52)
      for (const m of t.marks) {
        const cell = t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!
        if (cell.vishwa < 5) continue
        n++
        expect(g.rows.find((r) => r.graha === m.graha)!.yBase - m.cy, `${name} ${m.graha} ${m.varga}`).toBeCloseTo(G.markC, 9)
      }
    }
    expect(n).toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: a Devanagari lord’s ink keeps 1 px or more clear of the base’s ink and of its step edge’s', (_, box) => {
    let lords = 0
    for (const name of ['ref', 'second', 'polar', 'exalt'] as const) {
      const t = teq(charts[name], box, 'hi')
      const g = geo(t.s)
      for (const m of t.marks) {
        if (m.reach !== LORD_REACH.deva) continue
        lords++
        const cell = t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!
        const r = g.rows.find((x) => x.graha === m.graha)!
        const top = r.yBase - (g.h * cell.vishwa) / 20
        const what = `${name} ${m.graha} ${m.varga}`
        expect(r.yBase - G.baseW / 2 - (m.cy + m.reach.down), what).toBeGreaterThanOrEqual(1 - 1e-9)
        // under the edge's ink (inside) or over it (standing), 1 px or more either way
        const under = m.cy - m.reach.up - (top + G.edgeW / 2)
        const over = top - G.edgeW / 2 - (m.cy + m.reach.down)
        expect(Math.max(under, over), what).toBeGreaterThanOrEqual(1 - 1e-9)
      }
    }
    expect(lords).toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: a Devanagari lord on a viśva-5 step stands on it under the level line, its ink 1.5 px clear of the line and its box clear of it (the reference chart, Venus’s D2 सू)', (w, box) => {
    // S9 green-up review 2: its em box missed the line's 1.5 px by 0.20 px, so it stood over the line, 21 px over its
    // step, where it read as the line's label; its ink stood 2.58 px under the line's
    const d = data(charts.ref, 'shodasavarga', 'hi')
    const s = layoutStrata(d, box, measure)
    const g = geo(s)
    const r = g.rows.find((x) => x.graha === 'Ve')!
    const su = s.text.find((t) => t.id === 'lord-Ve-D2')!
    const cell = d.rows.find((x) => x.graha === 'Ve')!.cells.find((x) => x.varga === 'D2')!
    expect([su.text, su.data?.at, cell.vishwa], w).toEqual(['सू', 'on', 5])
    const step = r.yBase - (g.h * cell.vishwa) / 20
    const cy = (su.box.y0 + su.box.y1) / 2
    // standing on the step: the lower of its ink and box 1.5 px over the edge's ink
    expect(step - G.edgeW / 2 - (cy + Math.max(LORD_REACH.deva.down, LORD_REACH.deva.half)), w).toBeCloseTo(G.lvlClear, 9)
    // the level line over it, drawn over the column: its ink 1.5 px or more clear, its box clear
    const ly = paths(s, 'st-lvl')
      .filter((m) => m.data?.graha === 'Ve')
      .flatMap((m) => m.pieces)
      .filter((pts) => Math.min(...pts.map(([x]) => x)) <= su.x && Math.max(...pts.map(([x]) => x)) >= su.x)
      .map((pts) => pts[0]![1])
    expect(ly.length, w).toBe(1)
    expect(cy - LORD_REACH.deva.up - (ly[0]! + G.lvlW / 2), w).toBeGreaterThanOrEqual(G.lvlClear - 1e-9)
    expect(su.box.y0 - (ly[0]! + G.lvlW / 2), w).toBeGreaterThanOrEqual(-1e-9)
  })

  it.each(WIDTHS)('%s: nine strata (h = 40.5): a lord the level line would cross on its low step stands over the line (the reference chart, Venus’s D2), the line whole', (_, box) => {
    const t = teq(charts.nodes, box)
    const g = geo(t.s)
    expect(g.h).toBe(40.5)
    expect(t.left, 'every mark drawn').toBe(0)
    expect(t.over, 'some mark stands over the level line').toBeGreaterThan(0)
    const su = t.s.text.find((x) => x.id === 'lord-Ve-D2')!
    expect(su.text).toBe('Su')
    expect(su.data?.at).toBe('over')
    // over the line: the lower of its ink and box 1.5 px clear of the line's ink, inside the band
    const ve = t.d.rows.find((r) => r.graha === 'Ve')!
    const r = g.rows.find((x) => x.graha === 'Ve')!
    const ly = r.yBase - (g.h * ve.score) / 20
    const cy = (su.box.y0 + su.box.y1) / 2
    expect(ly - G.lvlW / 2 - (cy + Math.max(LORD_REACH.latin.down, LORD_REACH.latin.half))).toBeCloseTo(G.lvlClear, 9)
    const d2 = g.cols.find((c) => c.varga === 'D2')!
    const lvl = paths(t.s, 'st-lvl').find((m) => m.data?.graha === 'Ve')!.pieces.map(ends)
    expect(lvl.some(([a, b]) => Math.min(a[0], b[0]) <= d2.x + 1e-6 && Math.max(a[0], b[0]) >= d2.x + d2.w - 1e-6), 'the line runs whole over the D2').toBe(true)
  })

  it('under exaltMtOwnFull every debilitated column scores 0 and keeps its down arrow', () => {
    const c = charts.exalt
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const zero = d.rows.flatMap((r) => r.cells.filter((x) => x.vishwa === 0 && x.marks.arrow !== null).map((x) => ({ r, x })))
    expect(zero.length).toBeGreaterThan(0)
    for (const { r, x } of zero) {
      expect(x.marks.arrow).toBe('down')
      expect(arrowsOf(s).some((m) => m.data?.graha === r.graha && m.data?.varga === x.varga && m.data?.dir === 'down'), `${r.graha} ${x.varga}`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------------------------- S09-A1

describe('Varga Strata: the score column and row name (S09-A1)', () => {
  it('S09-A1: every row reads score, grade word and `band k of 4` with the band range of gradeBandsTitle(bphs4)', () => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const words = ['Not auspicious', 'Some good effects', 'Middling', 'Wholly favourable']
    const title = gradeBandsTitle('bphs4')
    for (const row of d.rows) {
      const e = charts.ref.vargas.vimshopaka.shodasavarga[row.graha]!
      const b = gradeBand('bphs4', e.grade)!
      expect(b.n).toBe(4)
      expect(title).toContain(b.range)
      expect(textOf(s, `sc-${row.graha}`)).toBe(truncFixed(e.score, 2))
      expect(textOf(s, `bd-${row.graha}`)).toBe(`band ${b.k} of 4`)
      expect(gradeOf(s, row.graha)).toBe(words[b.k - 1])
      expect(rowName(d, row)).toBe(`${row.word}: ${truncFixed(e.score, 2)}, ${words[b.k - 1]}, band ${b.k} of 4 (${b.range})`)
      for (const id of ['sc', 'bd', 'gr']) expect(s.text.find((t) => t.id === `${id}-${row.graha}`)!.title).toBe(title)
    }
  })

  it('S09-A1: Jupiter on the reference chart reads the engine’s 9.825 as “Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)”', () => {
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!
    expect(e.score).toBeCloseTo(9.825, 12)
    const d = data(charts.ref, 'shodasavarga')
    expect(rowName(d, d.rows.find((r) => r.graha === 'Ju')!)).toBe('Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)')
  })

  it.each(WIDTHS)('%s: two rows’ score blocks stand `blockGap` or more apart, about three times the leading inside one block, so they never read as one (S9 green-up review 2)', (_, box) => {
    let pairs = 0
    let intra = 0
    let near = Infinity
    for (const name of ['ref', 'second', 'polar', 'unknown', 'march1980', 'newYear1987'] as const)
      for (const v of VARIANTS)
        for (const scheme of SCHEMES)
          for (const script of ['en', 'hi'] as const) {
            const d = data(variantChart(name, v), scheme, script)
            if (firstFailure(d.checks)) continue
            const s = layoutStrata(d, box, measure)
            audited(s)
            const g = geo(s)
            const blocks = d.rows.map((row) => s.text.filter((t) => /^(sc|bd|gr)-/.test(t.id) && t.data?.graha === row.graha && t.x >= g.xs - 1e-9).sort((a, b) => a.box.y0 - b.box.y0))
            for (const b of blocks) for (let k = 1; k < b.length; k++) if (b[k]!.box.y0 > b[k - 1]!.box.y0 + 1e-9) intra = Math.max(intra, b[k]!.box.y0 - b[k - 1]!.box.y1)
            for (let i = 0; i + 1 < blocks.length; i++) {
              const a = blocks[i]!
              const b = blocks[i + 1]!
              if (!a.length || !b.length) continue
              pairs++
              const gap = b[0]!.box.y0 - Math.max(...a.map((t) => t.box.y1))
              near = Math.min(near, gap)
              expect(gap, `${name} ${v} ${scheme} ${script} ${d.rows[i]!.graha}|${d.rows[i + 1]!.graha}: “${a[a.length - 1]!.text}” over “${b[0]!.text}”`).toBeGreaterThanOrEqual(G.blockGap - 1e-9)
            }
          }
    expect(pairs).toBeGreaterThan(0)
    // the lines of one block 1.39 px apart: two blocks stand about three times as far
    expect(intra).toBeCloseTo(1.39, 2)
    expect(G.blockGap).toBeGreaterThanOrEqual(2 * intra)
    expect(near, 'some pair stands at the least gap (nine strata)').toBeLessThan(G.blockGap + 1)
    // the review's pair: under nine strata, the reference chart's Daśavarga, Jupiter's `band 2 of 4` stood 3.07 px over
    // Venus's `Middling`
    const d = data(charts.nodes, 'dasavarga')
    const s = layoutStrata(d, box, measure)
    const foot = Math.max(...s.text.filter((t) => /^(sc|bd|gr)-Ju/.test(t.id)).map((t) => t.box.y1))
    const head = Math.min(...s.text.filter((t) => /^(sc|bd|gr)-Ve/.test(t.id)).map((t) => t.box.y0))
    expect(head - foot, 'Jupiter’s block over Venus’s').toBeGreaterThanOrEqual(G.blockGap - 1e-9)
  })

  it('reads the Santhanam grading’s eight bands under santhanam8', () => {
    const d = data(charts.santhanam, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    for (const row of d.rows) {
      const b = gradeBand('santhanam8', row.grade)!
      expect(b.n).toBe(8)
      expect(textOf(s, `bd-${row.graha}`)).toBe(`band ${b.k} of 8`)
    }
  })

  it('speaks the drawing and set, one row name per scored graha, every sign of the unscored grahas, and the checks', () => {
    const c = charts.ref
    const d = data(c, 'shodasavarga')
    const lines = spokenLines(d)
    expect(lines[0]).toMatch(/^Varga Strata, Ṣoḍaśavarga: 16 vargas, .+, of 20\. Columns: D1 weight /)
    expect(lines.slice(1, 1 + d.rows.length)).toEqual(d.rows.map((r) => rowName(d, r)))
    // the engine's signs, each varga of the set, in the label mode; the D1 sign's notes as the ring says them
    const lm = labelModeOf(display())
    const nodeLine = (g: PlanetId, word: string): string => {
      const d1 = c.vargas.charts.D1!.positions[g]!.sign
      const signs = d.columns.map(({ varga }) => {
        const sign = c.vargas.charts[varga]!.positions[g]!.sign
        return `${varga} ${signName(sign, lm)}${varga !== 'D1' && sign === d1 ? ' (same sign as D1)' : ''}`
      })
      return `${word}, not scored in the Ṣoḍaśavarga: ${signs.join(', ')}`
    }
    // the signs' birth-time sensitivity (VA1, IN-strata §4a), then the checks
    expect(lines.slice(1 + d.rows.length, -2)).toEqual(d.glyphs.map((g) => nodeLine(g.graha, g.word)))
    expect(lines[lines.length - 2]).toBe(`Sign changes within the assumed ±5\u00a0min: Moon D27 ${signName(1, lm)} to ${signName(2, lm)} (Bhaga to Pitṛ) 57\u00a0s after the recorded time`)
    expect(lines[1 + d.rows.length]).toContain(`: D1 ${signName(11, lm)}, D2 `)
    expect(lines[1 + d.rows.length]).toContain(`D24 ${signName(11, lm)} (same sign as D1)`)
    expect(lines[2 + d.rows.length]).toContain(`D30 ${signName(5, lm)} (same sign as D1)`)
    expect(lines[lines.length - 1]).toMatch(/^Checks: /)
  })

  it('speaks a node sign the birth time decides with its varies note', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const open = d.glyphs.flatMap((g) => g.cells.filter((x) => x.signOpen || x.outlineOpen).map((x) => ({ g, x })))
    for (const { g, x } of open) {
      const line = glyphLine(d, g)
      // the Matrix's order (W17, IN-strata §8): the sign's varies note first, the ring's last
      if (x.signOpen) expect(line).toMatch(new RegExp(`${x.varga} ${x.name} \\(sign varies with birth time[;)]`))
      if (x.outlineOpen && !x.same) expect(line).toMatch(new RegExp(`${x.varga} ${x.name} \\((?:[^()]*; )?whether it is ${x.varga === 'D9' ? 'vargottama' : 'the D1 sign'} varies with birth time\\)`))
      if (x.outlineOpen && x.same) expect(line).toMatch(new RegExp(`${x.varga} ${x.name} \\((?:[^()]*; )?${x.varga === 'D9' ? 'vargottama' : 'same sign as D1'}, varies with birth time\\)`))
    }
  })

  it('titles the grading tag by the grading shown: the BPHS band edges, or only the boundary handling of Santhanam’s bands', () => {
    // vargas §7.3: the thresholds are BPHS 7.26–27's (VERIFIED); only a score exactly at 5, 10 or 15 is the app's
    expect(gradingTag('bphs4')).toEqual({ text: 'grading BPHS 7.26–27', title: 'Bands of BPHS 7.26–27; which band a score of exactly 5, 10 or 15 takes is an app convention' })
    expect(gradingTag('santhanam8')).toEqual({
      text: 'grading Santhanam',
      title: 'Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention',
    })
  })
})

// ---------------------------------------------------------------------------------------------- unknown birth time

/** The engine's day range (VA2) of a graha under a set. */
const dayRangeOf = (c: ChartResult, scheme: VimshopakaScheme, p: PlanetId): VimshopakaDayRange => {
  const r = c.unknownTime?.vimshopakaDayRange?.[scheme]?.[p]
  expect(r, `${scheme} ${p}: the engine's day range`).toBeDefined()
  return r!
}
/** Its contributions, in the record's order. */
const dayRange = (c: ChartResult, scheme: VimshopakaScheme, p: PlanetId): VimshopakaDayRange['contributions'] => dayRangeOf(c, scheme, p).contributions

/** A row's level-line pieces at rest, by graha (`level`: `lo` or `hi` of a day's range; none for a score that holds). */
const levelsOf = (s: Scene, p: string): PathMark[] => paths(s, 'st-lvl').filter((m) => m.data?.graha === p)
/** An open column's caution band in a row (its x and width the column's), or undefined. */
const bandOf = (s: Scene, r: { yTop: number; yBase: number }, col: { x: number; w: number }): RectMark | undefined =>
  rects(s, 'st-cau').find((m) => Math.abs(m.x - col.x) < 1e-9 && Math.abs(m.w - col.w) < 1e-9 && m.y >= r.yTop - 1e-9 && m.y + m.h <= r.yBase + 1e-9)
/** The heights of a row's level lines drawn over a column (a piece of each spanning part of it). */
const linesOver = (lv: readonly PathMark[], col: { x: number; w: number }): number[] =>
  lv.flatMap((m) => m.pieces.map(ends).filter(([a, b]) => Math.min(a[0], b[0]) < col.x + col.w - 1e-9 && Math.max(a[0], b[0]) > col.x + 1e-9).map(([a]) => a[1]))
/** A row's open column's dotted outline (`st-cauo`), by graha and varga. */
const outlineOf = (s: Scene, p: string, v: string): PathMark | undefined => paths(s, 'st-cauo').find((m) => m.data?.graha === p && m.data?.varga === v)
/**
 * Where an open column's band ends (IN-strata §4; SCOPE C67, the contract amended to this rule), against `yHi` =
 * h·`vishwa.hi`/20, worked from the drawn lines: its
 * dotted top is left out only where a line drawn over the column (a level line, `lines`, or the stratum's top) would
 * touch its ink (a clear gap under 1 px), and drawn wherever none would. The wash never ends under the day's highest
 * viśva, and never passes it but to close on such a line just over it, at the line's near edge (at most 1.5 px over).
 * An empty list where it holds.
 */
function bandEndOff(band: RectMark, topDrawn: boolean, yHi: number, lines: readonly number[], yTop: number): string[] {
  const touching = [...lines, yTop].filter((ly) => Math.abs(ly - yHi) - G.cauW / 2 - G.lvlW / 2 < 1 - 1e-9)
  if (topDrawn !== !touching.length) return [`its top ${topDrawn ? 'drawn' : 'left out'} with ${touching.length ? `a line touching it at ${touching.join(', ')}` : 'no line touching it'}`]
  if (band.y > yHi + 1e-9) return [`its top at ${band.y}, under its highest viśva ${yHi}`]
  const want = Math.min(yHi, ...touching.map((ly) => ly + G.lvlW / 2))
  if (yHi - band.y > 1.5 + 1e-9) return [`its top at ${band.y}, ${yHi - band.y} px over its highest viśva ${yHi}`]
  return Math.abs(band.y - want) < 1e-9 ? [] : [`its top at ${band.y}, not at ${want} (its highest viśva, or the near edge of a line just over it)`]
}

/**
 * What the scene, its cells' names and the spoken list show of the birth day, against an oracle of its own: the
 * known-time charts of the day every 3 hours (`daySamples`), not the strata's rule nor the engine's day range (R-K). No
 * score the samples see change is printed or drawn as one value (a single numeral, one level line), and a printed range
 * holds every sampled score; no grade they see change is printed as a word or spoken as one band; each step stands at
 * or under every sampled viśva of its column and each caution band's top at or over them, a column whose viśva the
 * samples see change has a band, and its viśva is never named as one value. SCOPE C85's negative control shows it naming
 * each of seven wrong renderings.
 */
function dayShown(d: StrataData, name: Name, s: Scene): string[] {
  const out: string[] = []
  const g = geo(s)
  const names = s.hit.map((h) => h.label)
  const spoken = spokenLines(d).join('\n')
  for (const row of d.rows) {
    const rec = (k: ChartResult): NonNullable<ChartResult['vargas']['vimshopaka'][VimshopakaScheme][PlanetId]> => k.vargas.vimshopaka[d.scheme][row.graha]!
    const scores = [...overDay(name, (k) => rec(k).score)]
    const sc = textOf(s, `sc-${row.graha}`) ?? ''
    if (scores.length > 1) {
      if (!sc.includes('–')) out.push(`${row.graha}: one score ${sc} printed, the day's ${scores.join(', ')}`)
      if (levelsOf(s, row.graha).some((m) => m.data?.level === undefined)) out.push(`${row.graha}: one level line`)
      if (spoken.includes(`${row.word}: ${truncFixed(row.score, 2)},`)) out.push(`${row.graha}: one score spoken`)
    }
    const sd = row.scoreDay!
    if (scores.some((x) => x < sd.lo - 1e-9 || x > sd.hi + 1e-9)) out.push(`${row.graha}: the day's scores ${scores.join(', ')} outside the range drawn, ${sd.lo}–${sd.hi}`)
    if (overDay(name, (k) => rec(k).grade).size > 1) {
      if (s.text.some((t) => new RegExp(`^gr-${row.graha}(-\\d+)?$`).test(t.id))) out.push(`${row.graha}: one grade word`)
      if (spoken.split('\n').some((l) => l.startsWith(`${row.word}:`) && /\bband \d+ of/.test(l))) out.push(`${row.graha}: one band spoken`)
    }
    const r = g.rows.find((x) => x.graha === row.graha)!
    const fill = fillOf(s, r)
    row.cells.forEach((c, j) => {
      const day = [...overDay(name, (k) => rec(k).contributions[j]!.vishwa)]
      const col = g.cols[j]!
      const top = stepTop(fill, col.x, col.x + col.w)
      const band = bandOf(s, r, col)
      const what = `${row.graha} ${c.varga}`
      if (top === null || day.some((v) => r.yBase - top > (g.h * v) / 20 + 0.25)) out.push(`${what}: a step over the day's viśva ${day.join(', ')}`)
      if (day.length > 1 && !band) out.push(`${what}: no band, the day's viśva ${day.join(', ')}`)
      if (band && day.some((v) => r.yBase - band.y < (g.h * v) / 20 - 0.25)) out.push(`${what}: a band under the day's viśva ${day.join(', ')}`)
      if (day.length > 1 && names.some((n) => n.startsWith(`${row.word} in ${c.varga}:`) && /viśva \d+ of 20/.test(n))) out.push(`${what}: one viśva named`)
    })
  }
  return out
}

describe('Varga Strata: the unknown-time oracle shown failing (SCOPE C85)', () => {
  it('SCOPE C85: `dayShown` names each noon value a wrong rendering of the unknown chart’s Ṣoḍaśavarga shows: a score, a level line, a missing band, a step, a viśva, a grade, and a row spoken as known', () => {
    // C85: a check that claims a T-FAIL case shows it failing. PORT §6.1's T-FAIL "a noon score, viśva or grade printed or
    // drawn under an unknown time" rests on `dayShown`, which every other test calls on a right rendering
    const name = 'unknown'
    const d = data(charts[name], 'shodasavarga')
    const fresh = (dd: StrataData = d): Scene => layoutStrata(dd, BODY['1440 measured'], measure)
    expect(dayShown(d, name, fresh())).toEqual([])
    const rec = (k: ChartResult, p: PlanetId): NonNullable<ChartResult['vargas']['vimshopaka']['shodasavarga'][PlanetId]> => k.vargas.vimshopaka.shodasavarga[p]!
    // a row whose score and grade the day's samples change, and an open column of it whose viśva they change, the
    // record's viśva over the day's lowest
    const row = d.rows.find((r) => overDay(name, (k) => rec(k, r.graha).score).size > 1 && overDay(name, (k) => rec(k, r.graha).grade).size > 1)!
    expect(row, 'a row whose score and grade the day changes').toBeDefined()
    const j = row.cells.findIndex((c, k) => c.day !== null && c.vishwa > c.day.lo && overDay(name, (x) => rec(x, row.graha).contributions[k]!.vishwa).size > 1)
    expect(j, 'an open column of it').toBeGreaterThanOrEqual(0)
    const cell = row.cells[j]!
    const p = row.graha
    const at = `${p} ${cell.varga}`
    const withRow = (r: StrataRow): StrataData => ({ ...d, rows: d.rows.map((x) => (x === row ? r : x)) })
    const cases: [string, () => string[], string[]][] = [
      [
        'the record’s score printed',
        () => {
          const s = fresh()
          Object.assign(s.text.find((t) => t.id === `sc-${p}`)!, { text: truncFixed(row.score, 2) })
          return dayShown(d, name, s)
        },
        [`${p}: one score ${truncFixed(row.score, 2)} printed`],
      ],
      [
        'one of the two level lines unmarked',
        () => {
          const s = fresh()
          const lv = levelsOf(s, p)
          expect(lv.map((m) => m.data?.level)).toEqual(['lo', 'hi'])
          Object.assign(lv[0]!, { data: { graha: p } })
          return dayShown(d, name, s)
        },
        [`${p}: one level line`],
      ],
      [
        'the open column’s band taken out',
        () => {
          const s = fresh()
          const g = geo(s)
          const band = bandOf(s, g.rows.find((x) => x.graha === p)!, g.cols[j]!)
          expect(band).toBeDefined()
          ;(s.static as Mark[]).splice(s.static.indexOf(band!), 1)
          return dayShown(d, name, s)
        },
        [`${at}: no band`],
      ],
      [
        'the step at the record’s viśva',
        () => dayShown(d, name, fresh(withRow({ ...row, cells: row.cells.map((c, k) => (k === j ? { ...c, day: { lo: c.vishwa, hi: c.day!.hi } } : c)) }))),
        [`${at}: a step over the day's viśva`],
      ],
      [
        'the open cell named with one viśva',
        () => {
          const s = fresh()
          const h = s.hit.find((x) => x.key === `${p}:${cell.varga}`)!
          Object.assign(h, { label: h.label.replace(/viśva [^,]+ over the birth day/, `viśva ${cell.vishwa} of 20`) })
          expect(h.label).toContain(`viśva ${cell.vishwa} of 20`)
          return dayShown(d, name, s)
        },
        [`${at}: one viśva named`],
      ],
      [
        'a grade word drawn',
        () => {
          const s = fresh()
          ;(s.text as SceneText[]).push({ ...s.text.find((t) => t.id === `sc-${p}`)!, id: `gr-${p}`, text: scoreWordsOf(d, row).word })
          return dayShown(d, name, s)
        },
        [`${p}: one grade word`],
      ],
      [
        'the row drawn and spoken as held at the record’s score and grade',
        () => {
          const held = withRow({ ...row, scoreDay: { lo: row.score, hi: row.score }, grades: [row.grade], open: false, gradeOpen: false })
          return dayShown(held, name, fresh(held))
        },
        [`${p}: one score ${truncFixed(row.score, 2)} printed`, `${p}: one level line`, `${p}: one score spoken`, `${p}: the day's scores`, `${p}: one grade word`, `${p}: one band spoken`],
      ],
    ]
    for (const [what, shown, want] of cases) {
      const out = shown()
      for (const w of want) expect(out.some((m) => m.startsWith(w)), `${what}: “${w}” in ${JSON.stringify(out)}`).toBe(true)
    }
  })
})

describe('Varga Strata: an open column’s band ends and shared sides (IN-strata §4; S9-VA review 2)', () => {
  const yTop = 100
  it('SCOPE C67: a band ends at its highest viśva, its dotted top left out only where a line’s ink would touch it, the wash closing on a line just over it at its near edge, at most 1.5 px (S9-VA review 3)', () => {
    // clear of every line: its own top
    expect(bandEnd(120, [140], yTop)).toEqual({ yEnd: 120, top: true })
    // a level line 2 px (1 px clear) or 4 px over it: its dotted top drawn, the wash at its highest viśva, never up to
    // the line (S9-VA review 3: it rose to the line's centre, up to 4 px, 1.53 viśva, over the datum)
    expect(bandEnd(120, [118], yTop)).toEqual({ yEnd: 120, top: true })
    expect(bandEnd(120, [116], yTop)).toEqual({ yEnd: 120, top: true })
    // a level line 2 px under it: its dotted top drawn over the line, 1 px clear (S9-VA review 3: left out, so up to
    // 3.8 px of wash stood over the line with no edge)
    expect(bandEnd(120, [122], yTop)).toEqual({ yEnd: 120, top: true })
    // a level line 1.5 px over it, 0.5 px clear: the line is its top, the wash closing on its near edge, 1 px over yHi
    expect(bandEnd(120, [118.5], yTop)).toEqual({ yEnd: 119, top: false })
    // a level line 0.25 px over it (overlapping its top's ink): the line is its top, the wash at its highest viśva
    expect(bandEnd(120, [119.75], yTop)).toEqual({ yEnd: 120, top: false })
    // a level line 1.5 px under it, 0.5 px clear: its top left out, the wash kept at its highest viśva (never under it)
    expect(bandEnd(120, [121.5], yTop)).toEqual({ yEnd: 120, top: false })
    // a level line not drawn over the column (broken over it, where it would double the step top, or a lid left out:
    // `levelsOver`) stands for nothing there
    const cols = [
      { x: 0, w: 30 },
      { x: 30, w: 20 },
      { x: 50, w: 30 },
    ]
    const geoX = { x0: 0, x1: 92, xs: 95 }
    // the middle column's step 10 px under a line its neighbours' step tops touch: a 20 px notch, its lid left out
    const notch = levelPieces(cols, [40, 30, 40], 160, 120.5, geoX)
    expect(levelsOver([120.5], [notch], 30, 50)).toEqual([])
    expect(bandEnd(120, levelsOver([120.5], [notch], 30, 50), yTop)).toEqual({ yEnd: 120, top: true })
    // the same notch 50 px wide keeps its piece, the line standing for the band's top
    const wide = levelPieces([cols[0]!, { x: 30, w: 50 }, { x: 80, w: 30 }], [40, 30, 40], 160, 120.5, { x0: 0, x1: 122, xs: 125 })
    expect(levelsOver([120.5], [wide], 30, 80)).toEqual([120.5])
    expect(bandEnd(120, levelsOver([120.5], [wide], 30, 80), yTop)).toEqual({ yEnd: 120, top: false })
    // open to viśva 20: the stratum's dashed top stands for it (no dotted top over the dashed one)
    expect(bandEnd(yTop, [], yTop)).toEqual({ yEnd: yTop, top: false })
  })

  it.each([
    ['may1987', 'saptavarga', 'Ve'],
    ['unknown', 'saptavarga', 'Me'],
  ] as const)('S9-VA review 3: %s, the %s, %s: two level lines under 3 px apart, one broken over the last column, joined where both still run', (name, scheme, p) => {
    const d = data(charts[name], scheme)
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    const g = geo(s)
    const r = g.rows.find((x) => x.graha === p)!
    const sd = d.rows.find((x) => x.graha === p)!.scoreDay!
    const ys = [sd.lo, sd.hi].map((v) => r.yBase - (g.h * v) / 20)
    expect(Math.abs(ys[0]! - ys[1]!)).toBeLessThan(G.lvlJoin)
    const lv = levelsOf(s, p)
    expect(lv).toHaveLength(2)
    const ends = lv.map((m) => Math.max(...m.pieces.flat().map(([x]) => x)))
    expect(Math.min(...ends), 'a line broken over the last column').toBeLessThan(g.xs - G.lvlEnd - 1e-9)
    const join = s.static.filter((m) => m.cls === 'st-lvj' && m.data?.graha === p)
    expect(join).toHaveLength(1)
    const j = join[0]!
    if (j.t !== 'line') throw new Error('the join is a line')
    expect(j.p0[0]).toBeCloseTo(Math.min(...ends) - G.lvlW / 2, 9)
    expect(Math.abs(j.p1[1] - j.p0[1])).toBeGreaterThanOrEqual(G.joinH - 1e-9)
  })

  it('two bands side by side share one side, drawn by the left one over both spans; a band alone draws both', () => {
    const a: Band = { x0: 0, x1: 10, yLo: 150, yEnd: 120, top: true }
    const b: Band = { x0: 10, x1: 30, yLo: 140, yEnd: 110, top: true }
    const c: Band = { x0: 40, x1: 50, yLo: 150, yEnd: 145, top: false }
    const [oa, ob, gap, oc] = bandOutlines([a, b, null, c])
    expect(gap).toBeNull()
    // a: left side up, top across, then the shared side over a's and b's spans (110 to 150), from its top down
    expect(oa).toEqual([
      [
        [0, 150],
        [0, 120],
        [10, 120],
      ],
      [
        [10, 110],
        [10, 150],
      ],
    ])
    // b: no left side; its top and its right side, joined at the corner
    expect(ob).toEqual([
      [
        [10, 110],
        [30, 110],
        [30, 140],
      ],
    ])
    // c, alone and with no top: its two sides
    expect(oc).toEqual([
      [
        [40, 150],
        [40, 145],
      ],
      [
        [50, 145],
        [50, 150],
      ],
    ])
    // disjoint spans at a shared x: two pieces, each drawn once
    const lo: Band = { x0: 0, x1: 10, yLo: 150, yEnd: 140, top: true }
    const hi: Band = { x0: 10, x1: 20, yLo: 120, yEnd: 105, top: true }
    expect(bandOutlines([lo, hi])[0]!.slice(1)).toEqual([
      [
        [10, 105],
        [10, 120],
      ],
      [
        [10, 140],
        [10, 150],
      ],
    ])
  })
})

describe('Varga Strata: unknown birth time, the day’s range (VA2; R-K, R19)', () => {
  it.each(WIDTHS)('%s: steps at the lowest viśva, caution bands to the highest, two level lines and `lo–hi` where the score varies, `bands a–b of 4` where the grade does', (_, box) => {
    let openRows = 0
    let openCells = 0
    let spans = 0
    let fixedGrades = 0
    let signOverHeld = 0
    for (const name of UNKNOWN) {
      const c = charts[name]
      const vr = new Set(c.indeterminate ?? [])
      expect(vr.size, `${name}: the chart lists indeterminate facts`).toBeGreaterThan(0)
      for (const scheme of SCHEMES) {
        const d = data(c, scheme)
        expect(d.unknown).toBe(true)
        expect(d.within, 'no sensitivity line under an unknown time').toBeNull()
        expect(firstFailure(d.checks), `${name} ${scheme}: the checks pass`).toBeNull()
        const s = layoutStrata(d, box, measure)
        audited(s)
        const g = geo(s)
        for (const row of d.rows) {
          const what = `${name} ${scheme} ${row.graha}`
          const r = g.rows.find((x) => x.graha === row.graha)!
          const va2 = dayRangeOf(c, scheme, row.graha)
          const listed = vr.has(`vargas.vimshopaka.${scheme}.${row.graha}`)
          const gradeListed = vr.has(`vargas.vimshopaka.${scheme}.${row.graha}.grade`)
          expect(row.dayRange, what).toBe(true)
          expect(row.scoreDay, what).toEqual(va2.score)
          expect(row.grades, what).toEqual(va2.grades)
          expect(row.open, what).toBe(listed)
          expect(row.gradeOpen, what).toBe(gradeListed)
          // the score: two level lines at the day's lowest and highest (each broken only where a step top would double
          // it), the range printed midway between them; one line and the score where it holds
          const lv = levelsOf(s, row.graha)
          const yLo = r.yBase - (g.h * va2.score.lo) / 20
          const yHi = r.yBase - (g.h * va2.score.hi) / 20
          const sc = s.text.find((t) => t.id === `sc-${row.graha}`)!
          if (row.open) {
            openRows++
            expect(sc.text, what).toBe(`${truncFixed(va2.score.lo, 2)}–${truncFixed(va2.score.hi, 2)}`)
            expect(Math.abs((sc.box.y0 + sc.box.y1) / 2 - (yLo + yHi) / 2), `${what}: the range midway between its lines`).toBeLessThanOrEqual(0.5)
            // one line at the lowest score and one at the highest, each drawn unless it runs over no column (`levelRuns`)
            const lows = va2.contributions.map((x) => x.vishwa.lo)
            const want = (['hi', 'lo'] as const).filter((k) => !noLevelLine(g, r.yBase, lows, k === 'lo' ? yLo : yHi))
            expect(lv.map((m) => m.data?.level).sort(), `${what}: one line at the lowest score, one at the highest`).toEqual(want)
            for (const m of lv) for (const [, y] of m.pieces.flat()) expect(Math.abs(y - (m.data?.level === 'lo' ? yLo : yHi)), `${what} ${String(m.data?.level)}`).toBeLessThanOrEqual(0.25)
            expect(lv.every((m) => m.data?.level === 'lo' || m.data?.level === 'hi')).toBe(true)
            expect(rowName(d, row).startsWith(`${row.word}: ${truncFixed(va2.score.lo, 2)} to ${truncFixed(va2.score.hi, 2)} over the birth day (the birth time is unknown), `), what).toBe(true)
          } else {
            expect(sc.text, what).toBe(truncFixed(row.score, 2))
            expect(lv.length, `${what}: one level line`).toBe(noLevelLine(g, r.yBase, va2.contributions.map((x) => x.vishwa.lo), yLo) ? 0 : 1)
            expect(lv[0]?.data?.level, what).toBeUndefined()
            for (const [, y] of lv[0]?.pieces.flat() ?? []) expect(Math.abs(y - yLo)).toBeLessThanOrEqual(0.25)
          }
          // the grade: its word and band where the day takes one; `bands a–b of N`, titled with the grades, where it
          // takes several
          const b0 = gradeBand(d.grading, va2.grades[0]!)!
          const b1 = gradeBand(d.grading, va2.grades[va2.grades.length - 1]!)!
          const band = s.text.find((t) => t.id === `bd-${row.graha}`)
          if (va2.grades.length > 1) {
            spans++
            expect(gradeOf(s, row.graha), what).toBe('')
            expect(band?.text, what).toBe(`bands ${b0.k}–${b1.k} of ${b0.n}`)
            expect(band?.title, what).toMatch(new RegExp(`^Over the birth day: ${va2.grades.map((x) => scoreWordsOf(d, { ...row, grade: x }).word).join('( and |, )')}\\. Grades of BPHS`))
            expect(rowName(d, row).endsWith(`, bands ${b0.k} to ${b1.k} of ${b0.n}`), what).toBe(true)
          } else {
            if (row.open) fixedGrades++
            expect(gradeOf(s, row.graha), what).toBe(scoreWordsOf(d, row).word)
            expect(rowName(d, row).endsWith(`, ${scoreWordsOf(d, row).word}, band ${b0.k} of ${b0.n} (${b0.range})`), what).toBe(true)
          }
          // the columns: each step at the day's lowest viśva, an open column's caution band up to its highest; the fill
          // is the day's lowest points, at or under the lowest score
          const fill = fillOf(s, r)
          row.cells.forEach((cell, j) => {
            const col = g.cols[j]!
            const v = va2.contributions[j]!
            const at = `${what} ${cell.varga}`
            expect(v.varga).toBe(cell.varga)
            expect(cell.day, at).toEqual(v.vishwa)
            expect(cell.open, at).toBe(v.vishwa.lo < v.vishwa.hi)
            const top = stepTop(fill, col.x, col.x + col.w)
            expect(top, `${at}: a step`).not.toBeNull()
            expect(Math.abs(r.yBase - top! - (g.h * v.vishwa.lo) / 20), `${at}: the step at the lowest viśva`).toBeLessThanOrEqual(0.25)
            const cau = bandOf(s, r, col)
            if (cell.open) {
              openCells++
              expect(cau, `${at}: its caution band`).toBeDefined()
              expect(bandEndOff(cau!, outlineOf(s, row.graha, cell.varga)?.data?.top !== 'none', r.yBase - (g.h * v.vishwa.hi) / 20, linesOver(lv, col), r.yTop), `${at}: the band's top at the highest viśva, or the line standing for it (SCOPE C67)`).toEqual([])
              expect(Math.abs(cau!.y + cau!.h - top!)).toBeLessThanOrEqual(1e-9)
              // untitled: the cell's target over it says the day's viśva (IN-strata §7, No title under a target)
              expect([cau!.title, cau!.data], at).toEqual([undefined, { graha: row.graha, varga: cell.varga }])
              expect(s.hit.find((h) => h.key === `${row.graha}:${cell.varga}`)!.label, at).toBe(d.figs(cellName(row, cell)))
              expect(cellName(row, cell), at).toMatch(new RegExp(`, viśva ${v.vishwa.lo} to ${v.vishwa.hi} over the birth day, weight ${weightText(cell.weight).replace('.', '\\.')}$`))
            } else {
              expect(cau, `${at}: no band`).toBeUndefined()
              expect(cellName(row, cell)).toContain(`viśva ${cell.vishwa} of 20, weight ${weightText(cell.weight)}, ${truncFixed(cell.points, 3)} points`)
              if (cell.signOpen) signOverHeld++
            }
          })
          const area = fill.reduce((a, p) => a + polygonArea(p), 0) / (g.S * g.h)
          const lows = va2.contributions.reduce((a, x) => a + (x.weight * x.vishwa.lo) / 20, 0)
          expect(Math.abs(area - lows / 20), `${what}: the fill is the day's lowest points`).toBeLessThanOrEqual(1e-4)
          expect(lows, `${what}: at or under the lowest score`).toBeLessThanOrEqual(va2.score.lo + 1e-9)
        }
        expect(dayShown(d, name, s), `${name} ${scheme}`).toEqual([])
      }
    }
    expect(openRows, 'the fixtures leave some score open').toBeGreaterThan(0)
    expect(openCells, 'and some column').toBeGreaterThan(0)
    expect(spans, 'some grade spanning bands').toBeGreaterThan(0)
    expect(fixedGrades, 'and some grade fixed under an open score').toBeGreaterThan(0)
    expect(signOverHeld, 'some sign the day changes over a viśva that holds, drawn as a grey sign over its known step').toBeGreaterThan(0)
  })

  it.each(VARIANTS)('%s: no band top whose ink touches a level line drawn over its column, every other top drawn, no wash over the highest viśva but to a touching line’s near edge, the two lines joined where they stand under 3 px apart, every row’s steps and bands at the day’s viśva (the nodes’ rows too)', (v) => {
    const box = BODY['1440 measured']
    /** The horizontal runs of an outline (its top's pieces), each as [x0, x1, y]. */
    const flats = (m: PathMark): [number, number, number][] =>
      m.pieces.flatMap((pts) => pts.slice(1).flatMap((q, k): [number, number, number][] => (Math.abs(q[1] - pts[k]![1]) < 1e-9 && Math.abs(q[0] - pts[k]![0]) > 1e-9 ? [[Math.min(q[0], pts[k]![0]), Math.max(q[0], pts[k]![0]), q[1]]] : [])))
    let tops = 0
    let topsOff = 0
    let topsAt20 = 0
    let shared = 0
    let joins = 0
    let joinsShort = 0
    let nodeCells = 0
    for (const name of UNKNOWN)
      for (const scheme of SCHEMES) {
        const c = variantChart(name, v)
        const d = data(c, scheme)
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        const joinMarks = s.static.filter((m) => m.cls === 'st-lvj')
        for (const row of d.rows) {
          const what = `${v} ${name} ${scheme} ${row.graha}`
          const r = g.rows.find((x) => x.graha === row.graha)!
          const va2 = dayRangeOf(c, scheme, row.graha)
          const lv = levelsOf(s, row.graha)
          const ys = (row.open ? [va2.score.lo, va2.score.hi] : [va2.score.lo]).map((x) => r.yBase - (g.h * x) / 20)
          const lows = va2.contributions.map((x) => x.vishwa.lo)
          const drawnAt = ys.filter((y) => !noLevelLine(g, r.yBase, lows, y))
          expect(lv.map((m) => m.data?.level ?? 'one').sort(), what).toEqual((row.open ? (['hi', 'lo'] as const).filter((k) => drawnAt.includes(ys[k === 'lo' ? 0 : 1]!)) : drawnAt.map(() => 'one')))
          // the join: where the two lines' centres stand under 3 px apart, a 1 px stroke spanning both, 5 px or more, flush
          // with the last x at which both lines still run (by the score, or where each or the shorter is broken over the
          // last column, S9-VA review 3); none elsewhere
          const xSpans = (m: PathMark): [number, number][] => m.pieces.map((pts) => [Math.min(...pts.map(([x]) => x)), Math.max(...pts.map(([x]) => x))])
          const sharedEnd = lv.length === 2 ? Math.max(-Infinity, ...xSpans(lv[0]!).flatMap(([a0, a1]) => xSpans(lv[1]!).flatMap(([b0, b1]) => (Math.min(a1, b1) - Math.max(a0, b0) > 1e-9 ? [Math.min(a1, b1)] : [])))) : -Infinity
          const jm = joinMarks.filter((m) => m.data?.graha === row.graha)
          if (row.open && Math.abs(ys[0]! - ys[1]!) < 3 && Number.isFinite(sharedEnd)) {
            joins++
            if (sharedEnd < g.xs - G.lvlEnd - 1e-9) joinsShort++
            expect(jm, `${what}: joined`).toHaveLength(1)
            const j = jm[0]!
            expect(j.t).toBe('line')
            if (j.t !== 'line') continue
            const [y0, y1] = [Math.min(j.p0[1], j.p1[1]), Math.max(j.p0[1], j.p1[1])]
            expect(j.p0[0]).toBe(j.p1[0])
            expect(Math.abs(j.p0[0] - (sharedEnd - G.lvlW / 2)), `${what}: flush with the last x both lines run to`).toBeLessThanOrEqual(1e-9)
            expect(y1 - y0, `${what}: 5 px or more`).toBeGreaterThanOrEqual(5 - 1e-9)
            expect(y0, `${what}: over the upper line's ink`).toBeLessThanOrEqual(Math.min(...ys) - G.lvlW / 2 + 1e-9)
            expect(y1, `${what}: under the lower line's ink`).toBeGreaterThanOrEqual(Math.max(...ys) + G.lvlW / 2 - 1e-9)
          } else expect(jm, `${what}: no join`).toHaveLength(0)
          const pieces = lv.flatMap((m) => m.pieces.map(ends))
          const fill = fillOf(s, r)
          row.cells.forEach((cell, j) => {
            const col = g.cols[j]!
            const at = `${what} ${cell.varga}`
            const day = va2.contributions[j]!.vishwa
            if (row.graha === 'Ra' || row.graha === 'Ke') nodeCells++
            expect(cell.day, at).toEqual(day)
            const top = stepTop(fill, col.x, col.x + col.w)
            expect(Math.abs(r.yBase - top! - (g.h * day.lo) / 20), `${at}: the step at the lowest viśva`).toBeLessThanOrEqual(0.25)
            const band = bandOf(s, r, col)
            const outline = paths(s, 'st-cauo').filter((m) => m.data?.graha === row.graha && m.data?.varga === cell.varga)
            if (!cell.open) {
              expect(band, at).toBeUndefined()
              expect(outline, at).toHaveLength(0)
              return
            }
            const yHi = r.yBase - (g.h * day.hi) / 20
            expect(outline, at).toHaveLength(1)
            const o = outline[0]!
            expect(bandEndOff(band!, o.data?.top !== 'none', yHi, linesOver(lv, col), r.yTop), `${at}: the band's top at the highest viśva, or the line standing for it (SCOPE C67)`).toEqual([])
            expect(band!.stroked, `${at}: the wash unstroked`).toBe(false)
            // the sides, from the step top up to the band's top: its left one unless the band before it meets it (that
            // band draws the shared side), its right one always, over both bands' spans where the next band meets it
            const vertical = (x: number): [number, number][] =>
              o.pieces.flatMap((pts) => pts.slice(1).flatMap((q, k): [number, number][] => (Math.abs(q[0] - x) < 1e-9 && Math.abs(pts[k]![0] - x) < 1e-9 && Math.abs(q[1] - pts[k]![1]) > 1e-9 ? [[Math.min(q[1], pts[k]![1]), Math.max(q[1], pts[k]![1])]] : [])))
            const prevOpen = j > 0 && row.cells[j - 1]!.open
            const next = j + 1 < row.cells.length && row.cells[j + 1]!.open ? bandOf(s, r, g.cols[j + 1]!) : undefined
            const covers = (spans: [number, number][], y0: number, y1: number): boolean => spans.some(([a, b]) => a <= y0 + 1e-9 && b >= y1 - 1e-9)
            if (prevOpen) {
              shared++
              expect(vertical(col.x), `${at}: no left side (the band before draws the shared one)`).toEqual([])
            } else expect(covers(vertical(col.x), band!.y, band!.y + band!.h), `${at}: its left side`).toBe(true)
            const right = vertical(col.x + col.w)
            expect(covers(right, band!.y, band!.y + band!.h), `${at}: its right side`).toBe(true)
            if (next) expect(covers(right, next.y, next.y + next.h), `${at}: the shared side over the next band's span`).toBe(true)
            const runs = flats(o)
            for (const [, , y] of runs) expect(Math.abs(y - band!.y), at).toBeLessThanOrEqual(1e-9)
            // the top, left out only where a line drawn over the column (a level line, or the stratum's top at 20) would
            // touch its ink (a clear gap under 1 px), drawn wherever none would (S9-VA review 3)
            const over = pieces.filter(([a, b]) => Math.min(a[0], b[0]) < col.x + col.w - 1e-9 && Math.max(a[0], b[0]) > col.x + 1e-9)
            const touches = (y: number): boolean => Math.abs(y - yHi) - G.cauW / 2 - G.lvlW / 2 < 1 - 1e-9
            if (o.data?.top === 'none') {
              topsOff++
              if (touches(r.yTop)) topsAt20++
              expect(runs, `${at}: no top`).toEqual([])
              expect(over.some(([a]) => touches(a[1])) || touches(r.yTop), `${at}: its top left out only where a line would touch it`).toBe(true)
            } else {
              tops++
              expect(touches(r.yTop), `${at}: no dotted top on the stratum's top`).toBe(false)
              expect(runs.length, `${at}: a top`).toBeGreaterThan(0)
              for (const [x0, x1, y] of runs)
                for (const [a, b] of over) {
                  if (Math.min(a[0], b[0]) >= x1 - 1e-9 || Math.max(a[0], b[0]) <= x0 + 1e-9) continue
                  expect(Math.abs(a[1] - y) - G.cauW / 2 - G.lvlW / 2, `${at}: the top's ink 1 px clear of the level line's`).toBeGreaterThanOrEqual(1 - 1e-9)
                }
            }
          })
          // no x carries two outlines' sides (two dash phases on one stroke)
          const sideXs = paths(s, 'st-cauo')
            .filter((m) => m.data?.graha === row.graha)
            .flatMap((m) => [...new Set(m.pieces.flatMap((pts) => pts.slice(1).flatMap((q, k) => (Math.abs(q[0] - pts[k]![0]) < 1e-9 && Math.abs(q[1] - pts[k]![1]) > 1e-9 ? [q[0].toFixed(6)] : []))))])
          expect(sideXs.length, `${what}: each side drawn once`).toBe(new Set(sideXs).size)
        }
      }
    expect(tops, 'some band keeps its top').toBeGreaterThan(0)
    expect(topsOff, 'some band leaves its top out under a level line').toBeGreaterThan(0)
    expect(shared, 'some pair of open columns side by side shares a side').toBeGreaterThan(0)
    if (v === 'default') expect(topsAt20, 'some band open to viśva 20 leaves its top to the stratum’s').toBeGreaterThan(0)
    expect(joins, 'some pair of lines is joined').toBeGreaterThan(0)
    if (v === 'default') expect(joinsShort, 'some pair is joined where a line is broken over the last column').toBeGreaterThan(0)
    if (v === 'includeNodes') expect(nodeCells, 'the nodes’ rows are drawn').toBeGreaterThan(0)
  })

  it('VA2-D-02 (IR-BT §10.4, derived): 15 March 1980 at Chennai, Saturn’s Ṣaḍvarga reads 5.75–12.00, bands 2–3 of 4, its viśva D1 5–10, D2 5, D3 5–10, D9 7–20, D12 5–10, D30 10', () => {
    const d = data(charts.march1980, 'shadvarga')
    const sa = d.rows.find((r) => r.graha === 'Sa')!
    expect(sa.scoreDay).toEqual({ lo: 5.75, hi: 12 })
    expect(sa.grades).toEqual(['someGood', 'mediocre'])
    expect(sa.cells.map((c) => [c.varga, c.day])).toEqual([
      ['D1', { lo: 5, hi: 10 }],
      ['D2', { lo: 5, hi: 5 }],
      ['D3', { lo: 5, hi: 10 }],
      ['D9', { lo: 7, hi: 20 }],
      ['D12', { lo: 5, hi: 10 }],
      ['D30', { lo: 10, hi: 10 }],
    ])
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    expect(textOf(s, 'sc-Sa')).toBe('5.75–12.00')
    expect(textOf(s, 'bd-Sa')).toBe('bands 2–3 of 4')
    expect(rowName(d, sa)).toBe('Saturn: 5.75 to 12.00 over the birth day (the birth time is unknown), Some good effects and Middling, bands 2 to 3 of 4')
    // its D9 sign varies over the day too (the Matrix's open sign); no points (IN-strata §4)
    const d9 = sa.cells[3]!
    expect(d9.signOpen).toBe(true)
    expect(cellName(sa, d9)).toBe(`Saturn in D9: ${d9.name}, sign varies with birth time${marksWords(d9.marks)}, viśva 7 to 20 over the birth day, weight 5`)
    expect(levelsOf(s, 'Sa').map((m) => m.data?.level).sort()).toEqual(['hi', 'lo'])
  })

  it('the host surfaces read the strata’s day (IN-strata §4, The host surfaces): the Viṃśopaka bala table’s and the Matrix’s rows carry each graha’s score and grades over the day, no noon value', () => {
    let ranged = 0
    for (const name of [...UNKNOWN, 'ref', 'march1980Next'] as const)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        const rows = vimshopakaRows(charts[name], scheme)
        expect(rows.map((r) => r.planet), `${name} ${scheme}`).toEqual(d.rows.map((r) => r.graha))
        rows.forEach((r, i) => {
          expect(r.day, `${name} ${scheme} ${r.planet}`).toEqual(d.rows[i]!.scoreDay)
          expect(r.grades, `${name} ${scheme} ${r.planet}`).toEqual(d.rows[i]!.grades)
          if (r.day && r.day.lo < r.day.hi) ranged++
        })
        if (scheme !== 'shodasavarga') continue
        for (const m of matrixRows(charts[name], DEFAULT_DISPLAY_SETTINGS)) {
          const row = d.rows.find((x) => x.graha === m.point)
          expect(m.vimshopakaDay, `${name} Matrix ${m.point}`).toEqual(row ? row.scoreDay : null)
        }
      }
    expect(ranged, 'some score the day changes').toBeGreaterThan(0)
  })

  it('IN-strata §4 Names (IR-BT VA2-D-03): 16 March 1980 at Chennai, the Ṣoḍaśavarga: the Moon’s row name and score words where the grade changes, Mars’s where it holds; the range’s title says it is the day’s', () => {
    const d = data(charts.march1980Next, 'shodasavarga')
    const mo = d.rows.find((r) => r.graha === 'Mo')!
    const ma = d.rows.find((r) => r.graha === 'Ma')!
    expect(rowName(d, mo)).toBe('Moon: 9.15 to 14.00 over the birth day (the birth time is unknown), Some good effects and Middling, bands 2 to 3 of 4')
    expect(rowName(d, ma)).toBe('Mars: 7.70 to 8.95 over the birth day (the birth time is unknown), Some good effects, band 2 of 4 (5 to under 10)')
    expect(scoreWords(d, mo)).toMatchObject({ score: '9.15–14.00', band: 'bands 2–3 of 4', word: null, grades: 'Some good effects and Middling' })
    expect(scoreWords(d, ma)).toMatchObject({ score: '7.70–8.95', band: 'band 2 of 4', word: 'Some good effects', range: '5 to under 10', grades: null })
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    expect(textOf(s, 'sc-Mo')).toBe('9.15–14.00')
    expect(textOf(s, 'bd-Mo')).toBe('bands 2–3 of 4')
    // S9-VA review 2: hovering the range says it is the day's, before the grades' bands; a score that holds keeps the bands alone
    expect(s.text.find((t) => t.id === 'sc-Mo')?.title).toBe(`Over the birth day: 9.15 to 14.00 (the birth time is unknown). ${gradeBandsTitle('bphs4')}`)
    expect(scoreTitle(d, ma.scoreDay)).toBe(`Over the birth day: 7.70 to 8.95 (the birth time is unknown). ${gradeBandsTitle('bphs4')}`)
    const known = data(charts.ref, 'shodasavarga')
    for (const r of known.rows) expect(layoutStrata(known, BODY['1440 measured'], measure).text.find((t) => t.id === `sc-${r.graha}`)?.title, r.graha).toBe(gradeBandsTitle('bphs4'))
  })

  it('S9 lane review 1: 4 May 1987, Jupiter’s D45 stays Cancer and exalted all day, and its viśva changes with the Moon: a step at 10 and a band to 18', () => {
    const c = charts.may1987
    const vr = new Set(c.indeterminate ?? [])
    const d = data(c, 'shodasavarga')
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    const j = ju.cells.findIndex((x) => x.varga === 'D45')
    const cell = ju.cells[j]!
    // the label holds (no sign or dignity key), the viśva does not (the samples and the engine's range agree)
    expect(vr.has('vargas.D45.Ju.sign') || vr.has('vargas.D45.Ju.dignity')).toBe(false)
    expect(cell.signOpen).toBe(false)
    expect(cell.marks.arrow).toBe('up')
    expect([...overDay('may1987', (k) => k.vargas.vimshopaka.shodasavarga.Ju!.contributions[j]!.vishwa)].sort((x, y) => x - y)).toEqual([10, 18])
    expect(dayRange(c, 'shodasavarga', 'Ju')[j]!.vishwa).toEqual({ lo: 10, hi: 18 })
    expect(cell.open).toBe(true)
    expect(cellName(ju, cell)).toBe('Jupiter in D45: Karka, exalted, viśva 10 to 18 over the birth day, weight 0.5')
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    expect(dayShown(d, 'may1987', s)).toEqual([])
    // its arrow stays, clear of the band's top and of the level lines (the teq oracle, IN-strata §4)
    expect(arrowsOf(s).some((m) => m.data?.graha === 'Ju' && m.data?.varga === 'D45' && m.data?.dir === 'up')).toBe(true)
  })

  it('S9 lane review 1: 7 January 1987, Mars’s Ṣaḍvarga score and its D2 viśva change with no D2 key listed: a range, not withheld', () => {
    const c = charts.jan1987
    const vr = new Set(c.indeterminate ?? [])
    const d = data(c, 'shadvarga')
    expect(firstFailure(d.checks), 'the card is drawn').toBeNull()
    const ma = d.rows.find((r) => r.graha === 'Ma')!
    expect(ma.open).toBe(true)
    const j = ma.cells.findIndex((x) => x.varga === 'D2')
    expect([...vr].filter((k) => k.startsWith('vargas.D2.Ma'))).toEqual([])
    expect(overDay('jan1987', (k) => k.vargas.vimshopaka.shadvarga.Ma!.contributions[j]!.vishwa).size).toBeGreaterThan(1)
    expect(ma.cells[j]!.open).toBe(true)
    expect(dayShown(d, 'jan1987', layoutStrata(d, BODY['1440 measured'], measure))).toEqual([])
  })

  it('S9 lane review 1: 1 January 1987, the Moon’s D1 sign changes from Jupiter’s Dhanus to Saturn’s Makara and its viśva holds: a grey sign over a known step', () => {
    const c = charts.newYear1987
    const d = data(c, 'shadvarga')
    const mo = d.rows.find((r) => r.graha === 'Mo')!
    const j = mo.cells.findIndex((x) => x.varga === 'D1')
    const cell = mo.cells[j]!
    expect([...overDay('newYear1987', (k) => k.vargas.charts.D1!.positions.Mo!.sign)].sort((x, y) => x - y)).toEqual([8, 9])
    expect([...overDay('newYear1987', (k) => k.vargas.vimshopaka.shadvarga.Mo!.contributions[j]!.vishwa)]).toEqual([cell.vishwa])
    expect(cell.signOpen).toBe(true)
    expect(cell.open).toBe(false)
    expect(cellName(mo, cell)).toMatch(new RegExp(`^Moon in D1: ${cell.name}, sign varies with birth time, viśva ${cell.vishwa} of 20, weight 6, `))
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    const g = geo(s)
    const r = g.rows.find((x) => x.graha === 'Mo')!
    const col = g.cols[j]!
    expect(stepTop(fillOf(s, r), col.x, col.x + col.w), 'its known step').toBeCloseTo(r.yBase - (g.h * cell.vishwa) / 20, 9)
    expect(bandOf(s, r, col), 'no band').toBeUndefined()
    expect(s.text.find((t) => t.id === 'lab-Mo-D1')?.cls).toBe('st-lab st-vary')
    expect(dayShown(d, 'newYear1987', s)).toEqual([])
  })

  it('S9 lane review 1: under relationshipMode = naisargika (a label that never shows the compound relation), 1 January 1987, the Sun’s D2 is open', () => {
    const c = charts.newYear1987Naisargika
    expect(c.settings.jaimini.dignity.relationshipMode).toBe('naisargika')
    for (const scheme of SCHEMES) {
      const d = data(c, scheme)
      expect(firstFailure(d.checks), scheme).toBeNull()
      expect(dayShown(d, 'newYear1987Naisargika', layoutStrata(d, BODY['1440 measured'], measure)), scheme).toEqual([])
    }
    const d = data(c, 'shadvarga')
    const su = d.rows.find((r) => r.graha === 'Su')!
    const j = su.cells.findIndex((x) => x.varga === 'D2')
    expect(overDay('newYear1987Naisargika', (k) => k.vargas.vimshopaka.shadvarga.Su!.contributions[j]!.vishwa).size).toBeGreaterThan(1)
    expect(su.cells[j]!.open).toBe(true)
  })

  it('under the horā rule, under every D2 method, the D2 follows the engine’s day range, and a part key alone opens nothing', () => {
    let partOnly = 0
    for (const name of ['march1980', 'march1980Hora', 'march1980HoraKashinatha', 'march1980HoraSuprajarama', 'horaSpecial'] as const) {
      const c = charts[name]
      const vr = new Set(c.indeterminate ?? [])
      const d = data(c, 'shodasavarga')
      for (const row of d.rows) {
        const range = dayRange(c, 'shodasavarga', row.graha)
        row.cells.forEach((cell, j) => {
          expect(cell.open, `${name} ${row.graha} ${cell.varga}`).toBe(range[j]!.vishwa.lo < range[j]!.vishwa.hi)
          // the sign-and-part key alone (Saturn's D2, D10 and D24 on 15 March 1980): the column follows its range
          if (vr.has(`vargas.${cell.varga}.${row.graha}`) && !cell.signOpen && !cell.open) partOnly++
        })
      }
      expect(dayShown(d, name, layoutStrata(d, BODY['1440'], measure)), name).toEqual([])
    }
    expect(partOnly, 'some column whose part key alone is listed draws its known step').toBeGreaterThan(0)
  })

  it('an open column whose sign holds keeps its sign’s marks: the lords', () => {
    let kept = 0
    for (const name of UNKNOWN) {
      const c = charts[name]
      const d = data(c, 'shodasavarga')
      const s = layoutStrata(d, BODY['1440'], measure)
      for (const row of d.rows)
        for (const cell of row.cells) {
          if (!(cell.open && !cell.signOpen && cell.marks.lord)) continue
          const lord = c.vargas.charts[cell.varga]!.positions[row.graha]!.lord!
          expect(cell.marks.lord.word, `${name} ${row.graha} ${cell.varga}`).toBe(pointWord(lord))
          expect(textOf(s, `lord-${row.graha}-${cell.varga}`), `${name} ${row.graha} ${cell.varga}`).toBe(pointAbbr(lord, display()))
          // the lord and the arrow, then the ring's words, as the Matrix orders a cell's (W17, IN-strata §8)
          expect(s.hit.find((h) => h.key === `${row.graha}:${cell.varga}`)!.label).toContain(`, lord ${pointWord(lord)}${marksWords({ ...cell.marks, lord: null })}${sameNote(cell.varga, cell)}, viśva ${cell.day!.lo} to ${cell.day!.hi} over the birth day`)
          kept++
        }
    }
    expect(kept, 'some open column of a sign that holds has a lord').toBeGreaterThan(0)
  })

  it('the contributions’ Lord column: a sign lord the day keeps stays plain beside its varying sign, read against the day’s known-time charts (W8; the hub’s request, unknown-time UT-7.2 `signLord`)', () => {
    // the oracle is the known-time charts of the birth day (`daySamples`), independent of the engine's key: where the
    // lord is plain, every sample gives one lord; where the samples see two, it is marked
    let shared = 0
    let moved = 0
    for (const name of UNKNOWN) {
      const c = charts[name]
      const vr = variesOf(c)
      for (const scheme of SCHEMES)
        for (const [p, v] of Object.entries(c.vargas.vimshopaka[scheme]) as [PlanetId, NonNullable<ChartResult['vargas']['vimshopaka'][VimshopakaScheme][PlanetId]>][])
          v.contributions.forEach((ct, j) => {
            const what = `${name} ${scheme} ${p} ${ct.varga}`
            const lords = overDay(name, (k) => k.vargas.vimshopaka[scheme][p]!.contributions[j]!.signLord)
            const signs = overDay(name, (k) => k.vargas.vimshopaka[scheme][p]!.contributions[j]!.sign)
            if (!signLordVaries(vr, ct.varga, p)) expect(lords.size, `${what}: the lord is plain, the day's samples give ${[...lords].join(', ')}`).toBe(1)
            if (lords.size > 1) {
              expect(signLordVaries(vr, ct.varga, p), `${what}: the samples see ${[...lords].join(', ')}`).toBe(true)
              moved++
            }
            if (signs.size > 1 && lords.size === 1 && signVaries(vr, ct.varga, p) && !signLordVaries(vr, ct.varga, p)) shared++
          })
    }
    // 7 January 1987: the Sun's D4 and D24 change sign over the day between two signs of one lord
    expect(shared, 'some varying sign keeps its lord over the day').toBeGreaterThan(0)
    expect(moved, 'some sign lord changes over the day').toBeGreaterThan(0)
    const jan = variesOf(charts.jan1987)
    for (const k of ['D4', 'D24'] as const) expect([signVaries(jan, k, 'Su'), signLordVaries(jan, k, 'Su')], `jan1987 Su ${k}`).toEqual([true, false])
  })

  it('draws a varying sign grey over a dotted rule, a varying D1 comparison as a dotted outline; a scored row’s said by its cell’s target, a glyph row’s titled (IN-strata §7)', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const hitOf = (p: string, v: string): string => s.hit.find((h) => h.key === `${p}:${v}`)!.label
    const varying = d.rows.flatMap((r) => r.cells.filter((c) => c.signOpen).map((c) => ({ r, c })))
    expect(varying.length).toBeGreaterThan(0)
    let drawn = 0
    for (const { r, c } of varying) {
      const t = s.text.find((x) => x.id === `lab-${r.graha}-${c.varga}`)
      if (!t) continue
      drawn++
      expect([t.cls, t.title]).toEqual(['st-lab st-vary', undefined])
      expect(hitOf(r.graha, c.varga)).toContain(`: ${c.name}, sign varies with birth time`)
    }
    expect(drawn).toBeGreaterThan(0)
    const lines = s.static.filter((m) => m.t === 'line' && m.cls === 'st-ul')
    expect(lines.length).toBeGreaterThan(0)
    // the D1 comparisons the day decides, over the unknown-time charts and sets
    let rows = 0
    let d9 = 0
    let glyphs = 0
    let glyphSigns = 0
    for (const name of UNKNOWN)
      for (const scheme of SCHEMES) {
        const dn = data(charts[name], scheme)
        const sn = layoutStrata(dn, BODY['1440'], measure)
        const scored = new Set<string>(dn.rows.map((r) => r.graha))
        for (const m of rects(sn, 'st-ol st-olv')) {
          const p = String(m.data?.graha)
          const v = String(m.data?.varga)
          if (scored.has(p)) {
            rows++
            expect(m.title, `${name} ${scheme} ${p} ${v}`).toBeUndefined()
            // the D9's ring said as the tradition names it, `vargottama` (IN-strata §3, W17: the Matrix alike)
            const label = sn.hit.find((h) => h.key === `${p}:${v}`)!.label
            if (v === 'D9') d9++
            expect(label, `${name} ${scheme} ${p} ${v}`).toMatch(v === 'D9' ? /, (whether it is vargottama varies with birth time|vargottama \(varies with birth time\))/ : /, (whether it is the D1 sign varies with birth time|same sign as D1 \(varies with birth time\))/)
            if (v === 'D9') expect(label).not.toMatch(/D1 sign|same sign as D1/)
          } else {
            glyphs++
            expect(m.title, `${name} ${scheme} ${p} ${v}`).toBe(VARIES_TITLE)
          }
        }
        // a glyph row's sign: no target covers it, so it keeps the title
        for (const t of sn.text.filter((x) => x.id.startsWith('gl-') && x.cls === 'st-lab st-vary')) {
          glyphSigns++
          expect(t.title, `${name} ${scheme} ${t.id}`).toBe(VARIES_TITLE)
        }
      }
    expect([rows > 0, d9 > 0, glyphs > 0, glyphSigns > 0], 'some scored row’s comparison varies, a D9 one too, some glyph row’s, some glyph row’s sign').toEqual([true, true, true, true])
  })

  it('MORPH under an unknown time: each open column’s band from its lerped lowest viśva to its lerped highest, the lines at the lerped lowest and highest score', () => {
    let bands = 0
    let ranges = 0
    for (const a of SCHEMES)
      for (const b of SCHEMES) {
        if (a === b) continue
        const da = data(charts.unknown, a)
        const db = data(charts.unknown, b)
        const base = layoutStrata(da, BODY['1440'], measure)
        const g = geo(base)
        const cols = morphColumns(da.columns, db.columns)
        const p = 0.5
        const f = morphFrame(base, da, db, cols, p)
        const mg = morphGeo(cols, p, g.x0, g.S)
        const marks = f.marks ?? []
        for (const ra of da.rows) {
          const rb = db.rows.find((r) => r.graha === ra.graha)!
          const r = g.rows.find((x) => x.graha === ra.graha)!
          cols.forEach((c, j) => {
            const x = ra.cells.find((q) => q.varga === c.varga)
            const y = rb.cells.find((q) => q.varga === c.varga)
            if (c.kind !== 'stay' || !(x!.open || y!.open) || mg[j]!.w <= 0) return
            const yHi = r.yBase - (g.h * (x!.day!.hi + (y!.day!.hi - x!.day!.hi) * p)) / 20
            // its top at the lerped highest, or at the near edge of a line just over it whose ink would touch its top's (as
            // at rest, `bandEnd`)
            const lv = marks.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-lvl' && m.pieces.flat().every(([, yy]) => yy >= r.yTop - 1e-9 && yy <= r.yBase + 1e-9))
            const touching = [...linesOver(lv, mg[j]!), r.yTop].filter((ly) => Math.abs(ly - yHi) - G.cauW / 2 - G.lvlW / 2 < 1 - 1e-9)
            const want = Math.min(yHi, ...touching.map((ly) => ly + G.lvlW / 2))
            expect(marks.some((m) => m.t === 'rect' && m.cls === 'st-cau' && Math.abs(m.x - mg[j]!.x) < 1e-9 && Math.abs(m.y - want) < 1e-9), `${a} → ${b}: ${ra.graha} ${c.varga}`).toBe(true)
            bands++
          })
          const sa = ra.scoreDay!
          const sb = rb.scoreDay!
          if (sa.lo === sa.hi && sb.lo === sb.hi) continue
          ranges++
          const ys = marks.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-lvl' && m.pieces.flat().every(([, yy]) => yy >= r.yTop - 1e-9 && yy <= r.yBase + 1e-9)).map((m) => m.pieces[0]![0]![1])
          const want = [sa.lo + (sb.lo - sa.lo) * p, sa.hi + (sb.hi - sa.hi) * p].map((v) => r.yBase - (g.h * v) / 20)
          // both lines, each at its lerped score
          expect(ys.length, `${a} → ${b}: ${ra.graha} two lines`).toBe(2)
          for (const w of want) expect(ys.some((yy) => Math.abs(w - yy) < 1e-9), `${a} → ${b}: ${ra.graha} a line at ${w}`).toBe(true)
        }
      }
    expect(bands, 'some open column stays through a set change').toBeGreaterThan(0)
    expect(ranges, 'some score ranges at an end').toBeGreaterThan(0)
  })

  it('MORPH under an unknown time: p = 1 is the cold layout of the set reached in its bands, their outlines’ sides and tops, its lines and their joins', () => {
    const key = (m: Mark): string =>
      m.t === 'rect'
        ? `rect ${m.x.toFixed(6)} ${m.y.toFixed(6)} ${m.w.toFixed(6)} ${m.h.toFixed(6)}`
        : m.t === 'line'
          ? `line ${m.p0.map((x) => x.toFixed(6)).join(',')} ${m.p1.map((x) => x.toFixed(6)).join(',')}`
          : m.t === 'path'
            ? `path ${m.pieces.map((pts) => pts.map((q) => q.map((x) => x.toFixed(6)).join(',')).join(' ')).join(' | ')}`
            : m.t
    const of = (marks: readonly Mark[], cls: string): string[] => marks.filter((m) => m.cls === cls).map(key).sort()
    let compared = 0
    for (const name of ['unknown', 'march1980', 'may1987'] as const)
      for (const a of SCHEMES)
        for (const b of SCHEMES) {
          if (a === b) continue
          const da = data(charts[name], a)
          const db = data(charts[name], b)
          const sa = layoutStrata(da, BODY['1440'], measure)
          const sb = layoutStrata(db, BODY['1440'], measure)
          const f1 = morphFrame(sa, da, db, morphColumns(da.columns, db.columns), 1)
          const m1 = (f1.marks ?? []).filter((m) => m.opacity === undefined || m.opacity > 0)
          expect(of(m1, 'st-cau'), `${name} ${a} → ${b}: the bands`).toEqual(of(sb.static, 'st-cau'))
          expect(of(m1, 'st-lvj'), `${name} ${a} → ${b}: the joins`).toEqual(of(sb.static, 'st-lvj'))
          // the outlines as at rest, but for the breaks under the marks across a band's top (the frames draw no marks)
          const rest = paths(sb, 'st-cauo')
          const moved = m1.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-cauo')
          expect(moved.length, `${name} ${a} → ${b}: the outlines`).toBe(rest.length)
          const g = geo(sb)
          for (const o of rest) {
            const r = g.rows.find((x) => x.graha === o.data?.graha)!
            // the row's bands at rest, their sides shared as at rest (`bandOutlines`), with no breaks
            const bands = g.cols.map((col): Band | null => {
              const band = bandOf(sb, r, col)
              const out = band ? outlineOf(sb, r.graha, db.columns[g.cols.indexOf(col)]!.varga) : undefined
              return band && out ? { x0: col.x, x1: col.x + col.w, yLo: band.y + band.h, yEnd: band.y, top: out.data?.top !== 'none' } : null
            })
            const want = bandOutlines(bands)[db.columns.findIndex((c) => c.varga === o.data?.varga)]!
            expect(moved.some((m) => key(m) === key({ ...o, pieces: want })), `${name} ${a} → ${b}: ${String(o.data?.graha)} ${String(o.data?.varga)}`).toBe(true)
            compared++
          }
        }
    expect(compared, 'some outline compared').toBeGreaterThan(0)
  })
})

// ---------------------------------------------------------------------------------------------- birth-time sensitivity (VA1)

describe('Varga Strata: the signs’ birth-time sensitivity (VA1, IN-strata §4a)', () => {
  it('VA1-D-01 (IR-BT §10.2, derived): on the reference chart (U = 300 s) the Moon’s D27 alone changes in the Ṣoḍaśavarga, underlined in caution, named in its cell’s target', () => {
    const c = charts.ref
    expect(c.sensitivity?.uncertaintySec).toBe(300)
    // the Settings default, which the chart does not record: `the assumed ±5 min` (W9)
    expect(c.sensitivity?.uncertaintySource).toBe('settings')
    const d = data(c, 'shodasavarga')
    expect(d.within).toBe('the assumed ±5 min')
    const moved = d.rows.flatMap((r) => r.cells.filter((x) => x.changes).map((x) => `${r.graha}:${x.varga}`))
    expect(moved).toEqual(['Mo:D27'])
    expect(d.glyphs.flatMap((r) => r.cells.filter((x) => x.changes))).toEqual([])
    const mo = d.rows.find((r) => r.graha === 'Mo')!
    const cell = mo.cells.find((x) => x.varga === 'D27')!
    // the D27 parts in IAST, as the Vargas view's deity column writes them (ruling 14; the engine's `Pitara`)
    const words = `${signName(1, labelModeOf(display()))} to ${signName(2, labelModeOf(display()))} (Bhaga to Pitṛ) 57\u00a0s after the recorded time`
    expect(cell.changes).toEqual({ within: 'the assumed ±5 min', words })
    // after its dignity marks (IN-strata §4a)
    expect(cellName(mo, cell)).toBe(`Moon in D27: ${cell.name}${marksWords(cell.marks)}, sign changes within the assumed ±5\u00a0min: ${words}, viśva ${cell.vishwa} of 20, weight 0.5, ${truncFixed(cell.points, 3)} points`)
    for (const [k, box] of WIDTHS) {
      const s = layoutStrata(d, box, measure)
      audited(s)
      const lab = s.text.find((t) => t.id === 'lab-Mo-D27')
      if (!lab) {
        expect(s.counts.labelsLeft, k).toBeGreaterThan(0)
        continue
      }
      // untitled: the cell's target over it is titled and named with the change (IN-strata §4a, §7)
      expect(lab.title, k).toBeUndefined()
      const hit = s.hit.find((h) => h.key === 'Mo:D27')!
      expect([hit.label, hit.title], k).toEqual([d.figs(cellName(mo, cell)), d.figs(cellName(mo, cell))])
      const rule = s.static.filter((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && m.cls === 'st-sens')
      expect(rule.map((m) => `${m.data?.graha}:${m.data?.varga}`), k).toEqual(['Mo:D27'])
      // at the varies rule's depth under the label's baseline (W18), as wide as its ink
      expect(rule[0]!.p0[1], k).toBeCloseTo(vyRule(lab.y, lab.lang), 9)
      expect(rule[0]!.p0[0], k).toBeCloseTo(lab.box.x0, 9)
      expect(rule[0]!.p1[0], k).toBeCloseTo(lab.box.x1, 9)
    }
    expect(spokenLines(d)).toContain(`Sign changes within the assumed ±5\u00a0min: Moon D27 ${words}`)
  })

  it('VA1-D-02 (IR-BT §10.2, derived): at U = 3600 s every changing Ṣoḍaśavarga cell is ruled, with every change of the cell in its target’s name (the Moon’s D45 and D60 twice)', () => {
    const c = computeChart(states.reference!.input, mergeCalcSettings({ core: { birthTimeUncertaintySec: 3600 } }))
    const d = data(c, 'shodasavarga')
    expect(d.within).toBe('the assumed ±60 min')
    const moved = d.rows.flatMap((r) => r.cells.filter((x) => x.changes).map((x) => `${r.graha}:${x.varga}`)).sort()
    expect(moved).toEqual(['Me:D60', 'Mo:D16', 'Mo:D24', 'Mo:D27', 'Mo:D40', 'Mo:D45', 'Mo:D60', 'Su:D16', 'Ve:D27'].sort())
    const mo = d.rows.find((r) => r.graha === 'Mo')!
    const d60 = mo.cells.find((x) => x.varga === 'D60')!
    const mode = labelModeOf(display())
    // −2 766 772 ms and +864 960 ms: Cancer to Leo, then Leo to Virgo (the engine's Maheswara to Vishnu, Vishnu to
    // Brahma, in IAST)
    expect(d60.changes!.words).toBe(`${signName(3, mode)} to ${signName(4, mode)} (Maheśvara to Viṣṇu) 46\u00a0min 6\u00a0s before the recorded time; ${signName(4, mode)} to ${signName(5, mode)} (Viṣṇu to Brahmā) 14\u00a0min 24\u00a0s after the recorded time`)
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    audited(s)
    const ruled = s.static.filter((m) => m.t === 'line' && m.cls === 'st-sens').map((m) => `${m.data?.graha}:${m.data?.varga}`).sort()
    // a label the label rule leaves out keeps its changes in the cell's name only
    const shown = moved.filter((k) => s.text.some((t) => t.id === `lab-${k.replace(':', '-')}`))
    expect(ruled).toEqual(shown)
    for (const k of moved) expect(s.hit.find((h) => h.key === k)!.label, k).toContain(', sign changes within the assumed ±60 min: ')
    // no part name is the engine's ASCII spelling (ruling 14)
    expect(moved.map((k) => s.hit.find((h) => h.key === k)!.label).join(' ')).not.toMatch(/\b(Pitara|Vishnu|Maheswara|Brahma|Siva|Chandra|Surya|Amrita)\b/)
    // under the Devanagari labels every part is in Devanagari, as the deity column and the D60 table write it (SCOPE
    // C37, model/vargaNames partName; D60's are SHASHTIAMSA_SPELLED's: महेश्वर, विष्णु, ब्रह्मा), so no phrase mixes
    // scripts (S9-VA review 3 for the D60; S9 green-up review 2 for the others: `(Bhaga to Pitṛ)` stood between two
    // Devanagari signs)
    const hi = data(c, 'shodasavarga', 'hi')
    const hiMode = labelModeOf(display('hi'))
    const hiMo = hi.rows.find((r) => r.graha === 'Mo')!
    expect(hiMo.cells.find((x) => x.varga === 'D60')!.changes!.words).toBe(`${signName(3, hiMode)} to ${signName(4, hiMode)} (महेश्वर to विष्णु) 46\u00a0min 6\u00a0s before the recorded time; ${signName(4, hiMode)} to ${signName(5, hiMode)} (विष्णु to ब्रह्मा) 14\u00a0min 24\u00a0s after the recorded time`)
    expect(hiMo.cells.find((x) => x.varga === 'D27')!.changes!.words).toBe(`${signName(1, hiMode)} to ${signName(2, hiMode)} (भग to पितृ) 57\u00a0s after the recorded time`)
    for (const r of hi.rows) for (const x of r.cells) if (x.changes) expect(x.changes.words, `${r.graha} ${x.varga}`).not.toMatch(/[\u0100-\u024F\u1E00-\u1EFF]/)
  })

  it('a known time with VA1 and no change says so; an unknown time and a chart without VA1 rule nothing and speak no line', () => {
    const none = structuredClone(charts.ref)
    none.sensitivity!.vargaCells = []
    expect(spokenLines(data(none, 'shodasavarga'))).toContain('Sign changes within the assumed ±5 min: none')
    const old = structuredClone(charts.ref)
    delete old.sensitivity!.vargaCells
    const d = data(old, 'shodasavarga')
    expect(d.within).toBeNull()
    expect(spokenLines(d).some((l) => l.startsWith('Sign changes'))).toBe(false)
    expect(layoutStrata(d, BODY['1440'], measure).static.some((m) => m.cls === 'st-sens')).toBe(false)
    expect(data(charts.unknown, 'shodasavarga').within).toBeNull()
  })

  it('W9: a span the chart records is written plainly (`±15 min`), the Settings default as `the assumed ±5 min`', () => {
    const c = computeChart({ ...states.reference!.input, timeAccuracyMin: 15 }, mergeCalcSettings({}))
    expect(c.sensitivity?.uncertaintySource).toBe('chart')
    const d = data(c, 'shodasavarga')
    expect(d.within).toBe('±15\u00a0min')
    const lines = spokenLines(d)
    expect(lines.some((l) => l.startsWith('Sign changes within ±15\u00a0min: '))).toBe(true)
    expect(lines.join('\n')).not.toContain('assumed')
    for (const h of layoutStrata(d, BODY['1440 measured'], measure).hit.filter((x) => x.label.includes('sign changes'))) expect(h.label).toContain(', sign changes within ±15\u00a0min: ')
    expect(data(charts.ref, 'shodasavarga').within).toBe('the assumed ±5\u00a0min')
  })

  it('a ruled sign in a same-sign ring: the ring’s three sides solid, its foot the caution rule', () => {
    // a known chart whose D1 sign repeats in a varga that changes within ±U: the reference at ±6 h
    const c = computeChart(states.reference!.input, mergeCalcSettings({ core: { birthTimeUncertaintySec: 21600 } }))
    let ringed = 0
    for (const scheme of SCHEMES) {
      const d = data(c, scheme)
      const s = layoutStrata(d, BODY['1440 measured'], measure)
      audited(s)
      for (const row of d.rows)
        row.cells.forEach((cell) => {
          if (!(cell.changes && cell.same) || !s.text.some((t) => t.id === `lab-${row.graha}-${cell.varga}`)) return
          ringed++
          const sides = paths(s, 'st-ol').find((m) => m.data?.graha === row.graha && m.data?.varga === cell.varga)
          expect(sides?.pieces[0], `${scheme} ${row.graha} ${cell.varga}`).toHaveLength(4)
          const foot = s.static.find((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && m.cls === 'st-sens' && m.data?.graha === row.graha && m.data?.varga === cell.varga)
          expect(foot?.p0[1]).toBeCloseTo(sides!.pieces[0]![0]![1], 9)
        })
    }
    expect(ringed, 'some ruled sign in a ring').toBeGreaterThan(0)
  })
})

// ---------------------------------------------------------------------------------------------- checks (T-FAIL)

describe('Varga Strata: the checks fail closed (T-FAIL)', () => {
  it('weights summing to 19.5 fail the Viṃśopaka check; columns that differ between grahas fail it too', () => {
    const cols = [
      { varga: 'D1' as const, weight: 6 },
      { varga: 'D2' as const, weight: 2 },
      { varga: 'D3' as const, weight: 4 },
      { varga: 'D9' as const, weight: 5 },
      { varga: 'D12' as const, weight: 2 },
      { varga: 'D30' as const, weight: 0.5 },
    ]
    const bad = checkWeights([{ word: 'Jupiter', columns: cols }], 'Ṣaḍvarga')
    expect(bad.ok).toBe(false)
    const good = cols.map((x) => (x.varga === 'D30' ? { ...x, weight: 1 } : x))
    expect(checkWeights([{ word: 'Jupiter', columns: good }], 'Ṣaḍvarga').ok).toBe(true)
    const other = checkWeights(
      [
        { word: 'Jupiter', columns: good },
        { word: 'Saturn', columns: [...good].reverse() },
      ],
      'Ṣaḍvarga',
    )
    expect(other.ok).toBe(false)
    expect(other.withheldText).toMatch(/^Saturn's columns \(.+\) differ from Jupiter's$/)
    expect(bad.withheldText).toMatch(/19\.5/)
  })

  it('points that do not sum to the score fail the Points check, with both numbers', () => {
    const c = checkPoints([{ word: 'Jupiter', score: 9.825, points: [9.875] }])
    expect(c.ok).toBe(false)
    expect(c.withheldText).toBe("Jupiter's points sum to 9.875000, its score is 9.825000")
    expect(checkPoints([{ word: 'Jupiter', score: 9.825, points: [5, 4.825] }]).ok).toBe(true)
  })

  it('a corrupted engine result withholds the drawing: a weight off by ½, a point off the score', () => {
    const weight = structuredClone(charts.ref)
    weight.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.weight -= 0.5
    expect(firstFailure(data(weight, 'shodasavarga').checks)?.name).toBe('Viṃśopaka')
    const points = structuredClone(charts.ref)
    points.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    expect(firstFailure(data(points, 'shodasavarga').checks)?.name).toBe('Points')
  })
})

// ---------------------------------------------------------------------------------------------- MORPH

describe('Varga Strata: the scheme MORPH', () => {
  it('C24: the frame at p = 1 is the reached set’s cold scene itself, its marks and texts in their committed order, labels and score block back', () => {
    for (const [c, from, to] of [
      [charts.ref, 'shadvarga', 'shodasavarga'],
      [charts.unknown, 'shodasavarga', 'saptavarga'],
    ] as const) {
      const b = data(c, to)
      const st = { focus: 'Ju' as PlanetId, linked: 'Mo' as PlanetId, hoverCol: null }
      const cold = strataState(layoutStrata(b, BODY['1440 measured'], measure), b, st, measure)
      const f = restFrame(cold)
      expect(f.marks).toEqual([...cold.static, ...cold.dynamic])
      expect(f.texts).toEqual(cold.text)
      expect(f.replaces).toEqual(['static', 'dynamic', 'text'])
      expect(f.texts!.some((t) => t.id.startsWith('lab-')) && f.texts!.some((t) => t.id.startsWith('sc-')), `${from} to ${to}`).toBe(true)
      // the frames before it leave the labels and the score block out (they come back at p = 1)
      const a = data(c, from)
      const mid = morphFrame(strataState(layoutStrata(a, BODY['1440 measured'], measure), a, st, measure), a, b, morphColumns(a.columns, b.columns), 0.75)
      expect(mid.texts!.some((t) => t.id.startsWith('lab-') || t.id.startsWith('sc-')), `${from} to ${to}`).toBe(false)
    }
  })

  const P = [0, 0.25, 0.5, 0.75, 1]
  it.each(WIDTHS)('%s: the strip stays a partition; leaving columns shrink to 0, entering ones grow from 0', (_, box) => {
    for (const a of SCHEMES)
      for (const b of SCHEMES) {
        if (a === b) continue
        const da = data(charts.ref, a)
        const db = data(charts.ref, b)
        const g = geo(layoutStrata(da, box, measure))
        const cols = morphColumns(da.columns, db.columns)
        expect(cols.filter((c) => c.kind !== 'enter').map((c) => c.varga)).toEqual(da.columns.map((c) => c.varga))
        expect(cols.filter((c) => c.kind !== 'leave').map((c) => c.varga)).toEqual(db.columns.map((c) => c.varga))
        const frames = P.map((p) => morphGeo(cols, p, g.x0, g.S))
        for (const f of frames) expect(Math.abs(f.reduce((s, c) => s + c.w, 0) - g.S)).toBeLessThanOrEqual(0.5)
        cols.forEach((c, j) => {
          const ws = frames.map((f) => f[j]!.w)
          if (c.kind === 'leave') {
            for (let i = 1; i < ws.length; i++) expect(ws[i]!).toBeLessThanOrEqual(ws[i - 1]! + 1e-9)
            expect(ws[ws.length - 1]).toBe(0)
          }
          if (c.kind === 'enter') {
            expect(ws[0]).toBe(0)
            for (let i = 1; i < ws.length; i++) expect(ws[i]!).toBeGreaterThanOrEqual(ws[i - 1]! - 1e-9)
          }
        })
      }
  })

  it.each(WIDTHS)('%s: p = 0 is the cold layout of the scheme left and p = 1 of the scheme reached (fills and level lines)', (_, box) => {
    const fills = (marks: readonly Mark[]): (readonly Pt[])[] => marks.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-f').flatMap((m) => m.pieces)
    const levels = (marks: readonly Mark[]): number[] =>
      marks
        .filter((m) => m.cls === 'st-lvl')
        .map((m) => (m.t === 'line' ? m.p0[1] : m.t === 'path' ? m.pieces[0]![0]![1] : NaN))
        .sort((x, y) => x - y)
    const same = (x: readonly (readonly Pt[])[], y: readonly (readonly Pt[])[]): void => {
      expect(x.length).toBe(y.length)
      x.forEach((pts, i) => {
        expect(pts.length).toBe(y[i]!.length)
        pts.forEach(([px, py], k) => {
          expect(px).toBeCloseTo(y[i]![k]![0], 6)
          expect(py).toBeCloseTo(y[i]![k]![1], 6)
        })
      })
    }
    for (const name of ['ref', 'unknown'] as const)
      for (const a of SCHEMES)
        for (const b of SCHEMES) {
          if (a === b) continue
          const da = data(charts[name], a)
          const db = data(charts[name], b)
          const sa = layoutStrata(da, box, measure)
          const sb = layoutStrata(db, box, measure)
          const base = strataState(sa, da, { focus: 'Ju', linked: null, hoverCol: null }, measure)
          const cols = morphColumns(da.columns, db.columns)
          const f0 = morphFrame(base, da, db, cols, 0)
          const f1 = morphFrame(base, da, db, cols, 1)
          same(fills(f0.marks ?? []), fills(sa.static))
          same(fills(f1.marks ?? []), fills(sb.static))
          const l1 = levels(f1.marks ?? [])
          const lb = levels(sb.static)
          expect(l1).toHaveLength(lb.length)
          l1.forEach((y, i) => expect(Math.abs(y - lb[i]!)).toBeLessThanOrEqual(0.25))
          expect(f1.replaces).toEqual(['static', 'dynamic', 'text'])
          // the focus row's wash and edge stay through the frames; the row keys, names and axis labels do not move
          expect((f1.marks ?? []).filter((m) => m.cls === 'st-wash' || m.cls === 'st-sel')).toHaveLength(2)
          expect((f1.texts ?? []).every((t) => /^(ax|rk|rn|gk|gn)-/.test(t.id))).toBe(true)
          // nothing fades at the ends: p = 0 is the set left, p = 1 the set reached
          expect([...(f0.marks ?? []), ...(f1.marks ?? [])].filter((m) => m.opacity !== undefined && m.opacity !== 1 && m.opacity !== 0)).toEqual([])
        }
  })

  it.each(WIDTHS)('%s: a leaving column fades at 1 − p, and the skyline closes over it by one riser (no needle)', (_, box) => {
    let faded = 0
    let eased = 0
    for (const a of SCHEMES)
      for (const b of SCHEMES) {
        if (a === b) continue
        const da = data(charts.ref, a)
        const db = data(charts.ref, b)
        const base = layoutStrata(da, box, measure)
        const g = geo(base)
        const cols = morphColumns(da.columns, db.columns)
        for (const p of [0.25, 0.5, 0.75, 0.95]) {
          const f = morphFrame(base, da, db, cols, p)
          const mg = morphGeo(cols, p, g.x0, g.S)
          const marks = f.marks ?? []
          // every faded mark is a leaving column's, at 1 − p
          for (const m of marks.filter((x) => x.opacity !== undefined)) expect(m.opacity, `${a} → ${b} at ${p}: ${m.cls}`).toBeCloseTo(1 - p, 12)
          const main = marks.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-f' && m.opacity === undefined).flatMap((m) => m.pieces)
          for (const ra of da.rows) {
            const rb = db.rows.find((r) => r.graha === ra.graha)!
            const r = g.rows.find((x) => x.graha === ra.graha)!
            const fill = main.filter((pts) => pts.every(([, y]) => y >= r.yTop - 1e-9 && y <= r.yBase + 1e-9))
            // each column's own height in the frame: a staying one lerped, an entering one at its target, a leaving one at its own
            const own = cols.map((c) => {
              const va = ra.cells.find((x) => x.varga === c.varga)?.vishwa
              const vb = rb.cells.find((x) => x.varga === c.varga)?.vishwa
              return (g.h * (c.kind === 'stay' ? va! + (vb! - va!) * p : c.kind === 'leave' ? va! : vb!)) / 20
            })
            cols.forEach((c, j) => {
              if (c.kind !== 'leave' || mg[j]!.w <= 0) return
              // the column it joins: the nearest drawn column before it (after it at the strip's start)
              const before = [...cols.keys()].filter((k) => k < j && cols[k]!.kind !== 'leave' && mg[k]!.w > 0)
              const after = [...cols.keys()].filter((k) => k > j && cols[k]!.kind !== 'leave' && mg[k]!.w > 0)
              const k = before.length ? before[before.length - 1]! : after[0]!
              const drawn = own[j]! + (own[k]! - own[j]!) * p
              const what = `${a} → ${b} at ${p}: ${ra.graha} ${c.varga}`
              expect(stepTop(fill, mg[j]!.x, mg[j]!.x + mg[j]!.w), what).toBeCloseTo(r.yBase - drawn, 9)
              eased++
              if (Math.abs(own[j]! - drawn) < 1e-9) return
              // its own shape where the skyline's differs, faded: the outline from the skyline's top to its own, and
              // the fill above the skyline's top
              const x0 = mg[j]!.x
              const x1 = x0 + mg[j]!.w
              const outline = marks.find((m): m is PathMark => m.t === 'path' && m.cls === 'st-e' && m.opacity !== undefined && Math.abs(m.pieces[0]![0]![0] - x0) < 1e-9 && Math.abs(m.pieces[0]![0]![1] - (r.yBase - drawn)) < 1e-9)
              expect(outline?.pieces[0], what).toEqual([
                [x0, r.yBase - drawn],
                [x0, r.yBase - own[j]!],
                [x1, r.yBase - own[j]!],
                [x1, r.yBase - drawn],
              ])
              if (own[j]! > drawn) expect(marks.some((m) => m.t === 'rect' && m.cls === 'st-f' && m.opacity !== undefined && Math.abs(m.x - x0) < 1e-9 && Math.abs(m.y - (r.yBase - own[j]!)) < 1e-9 && Math.abs(m.h - (own[j]! - drawn)) < 1e-9), what).toBe(true)
              faded++
            })
          }
        }
      }
    expect(eased, 'leaving columns in the frames').toBeGreaterThan(0)
    expect(faded, 'some leaving column whose own shape fades apart').toBeGreaterThan(0)
  })
})

// ---------------------------------------------------------------------------------------------- keys

describe('Varga Strata: element keys', () => {
  it('moves the cell cursor by the arrows, Home and End, clamped at the edges', () => {
    const at = { r: 2, c: 5 }
    expect(moveCell('ArrowLeft', at, 7, 16)).toEqual({ r: 2, c: 4 })
    expect(moveCell('ArrowRight', at, 7, 16)).toEqual({ r: 2, c: 6 })
    expect(moveCell('ArrowUp', at, 7, 16)).toEqual({ r: 1, c: 5 })
    expect(moveCell('ArrowDown', at, 7, 16)).toEqual({ r: 3, c: 5 })
    expect(moveCell('Home', at, 7, 16)).toEqual({ r: 2, c: 0 })
    expect(moveCell('End', at, 7, 16)).toEqual({ r: 2, c: 15 })
    expect(moveCell('ArrowLeft', { r: 0, c: 0 }, 7, 16)).toEqual({ r: 0, c: 0 })
    expect(moveCell('ArrowDown', { r: 6, c: 15 }, 7, 16)).toEqual({ r: 6, c: 15 })
    expect(moveCell('ArrowRight', { r: 6, c: 15 }, 7, 16)).toEqual({ r: 6, c: 15 })
    expect(moveCell('a', at, 7, 16)).toBeNull()
  })

  it('binds Enter to open and Space (ungated) to select', () => {
    const ran: string[] = []
    const keys = strataKeys({ at: { r: 0, c: 0 }, rows: 7, cols: 16, move: (to) => ran.push(`move ${to.r},${to.c}`), open: () => ran.push('open'), select: () => ran.push('select') })
    const run = (k: string): void => keys.find((x) => x.keys.includes(k))!.run()
    run('ArrowRight')
    run('Enter')
    run(' ')
    expect(ran).toEqual(['move 0,1', 'open', 'select'])
    expect(keys.find((x) => x.keys.includes(' '))!.gated).toBe(false)
    expect(keys.find((x) => x.keys.includes('Enter'))!.gated).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------------------------- rendered

interface Tag {
  tag: string
  attrs: Record<string, string>
}
function tags(markup: string, names: string): Tag[] {
  const out: Tag[] = []
  for (const m of markup.matchAll(new RegExp(`<(${names})\\b([^>]*?)/?>`, 'g'))) {
    const attrs: Record<string, string> = {}
    for (const a of m[2]!.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
    out.push({ tag: m[1]!, attrs })
  }
  return out
}

/**
 * The drawing's pointer targets as rendered: each `rect.inst-hit`'s accessible name and what the rect holds (its
 * `<title>` child: IN-strata §7, the cell's name as the pointer's tooltip). Both are the markup's escaped text.
 */
function hitTargets(markup: string): { label: string; inner: string }[] {
  return [...markup.matchAll(/<rect class="inst-hit"[^>]*?aria-label="([^"]*)"[^>]*>(.*?)<\/rect>/g)].map((m) => ({ label: m[1]!, inner: m[2]! }))
}

describe('Varga Strata: rendered', () => {
  let VargaMatrix: (p: Record<string, unknown>) => El
  let MeasuredMount: (p: Record<string, unknown>) => El
  let Strata: (p: Record<string, unknown>) => El
  let LeftNote: (p: Record<string, unknown>) => El
  let StrataSection: (p: Record<string, unknown>) => El
  let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
  beforeAll(async () => {
    // the .tsx components load at run time (the kit tests' pattern: this test project has no JSX library)
    ;({ MeasuredMount } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { MeasuredMount: typeof MeasuredMount })
    ;({ Strata, LeftNote } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/strata/Strata' + '.tsx')) as { Strata: typeof Strata; LeftNote: typeof LeftNote })
    ;({ StrataSection } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/strata/inspector' + '.tsx')) as { StrataSection: typeof StrataSection })
    ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
    ;({ VargaMatrix } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/VargaMatrix' + '.tsx')) as { VargaMatrix: typeof VargaMatrix })
  }, 60_000)

  it('the Matrix’s score cell under an unknown time is the strata’s score text: the day’s range, titled, said over the birth day; no noon score (IN-strata §4, The host surfaces)', () => {
    const c = charts.march1980
    const d = data(c, 'shodasavarga')
    const markup = html(createElement(VargaMatrix, { chart: c, onOpen: () => undefined }))
    const cells = [...markup.matchAll(/<td class="num vm-vim">(.*?)<\/td>/g)].map((m) => m[1]!)
    const points = matrixRows(c, DEFAULT_DISPLAY_SETTINGS).map((r) => r.point)
    expect(cells).toHaveLength(points.length)
    let ranged = 0
    points.forEach((p, i) => {
      const row = d.rows.find((x) => x.graha === p)
      const cell = cells[i]!
      if (!row) return
      const sd = row.scoreDay!
      if (sd.lo < sd.hi) {
        ranged++
        expect(cell, p).toContain(`<span class="vg-rng" title="Over the birth day: ${truncFixed(sd.lo, 2)} to ${truncFixed(sd.hi, 2)} (the birth time is unknown).">`)
        expect(cell.replace(/<[^>]+>/g, ''), p).toBe(`${truncFixed(sd.lo, 2)}–${truncFixed(sd.hi, 2)} over the birth day`)
        expect(cell, `${p}: no varies mark over a noon score`).not.toContain('vg-varies')
        if (truncFixed(row.score, 2) !== truncFixed(sd.lo, 2) && truncFixed(row.score, 2) !== truncFixed(sd.hi, 2)) expect(cell, `${p}: no noon score`).not.toContain(truncFixed(row.score, 2))
      } else expect(cell, p).toBe(truncFixed(row.score, 2))
    })
    expect(ranged, 'some score the day changes').toBeGreaterThan(0)
  })
  it('SCOPE C98: the Matrix draws the third case’s open exaltation arrow, grey over its dotted rule and titled, where the engine lists `dignity.<P>.exalted` (6 March 1987’s Moon, 13 September 1987’s Moon and Mercury), and none for 16 September 1987’s Mercury', () => {
    const cellOf = (c: ChartResult, p: PointId): { cls: string; label: string; inner: string } => {
      const r = matrixRows(c, DEFAULT_DISPLAY_SETTINGS).findIndex((x) => x.point === p)
      const m = new RegExp(`<td data-rc="${r}-0" data-varga="D1" class="([^"]*)"[^>]*aria-label="([^"]*)"[^>]*>(.*?)</td>`).exec(html(createElement(VargaMatrix, { chart: c, onOpen: () => undefined })))
      expect(m, `${p} D1`).not.toBeNull()
      return { cls: m![1]!, label: m![2]!, inner: m![3]! }
    }
    for (const [name, p] of [
      ['march1987', 'Mo'],
      ['sept1987', 'Mo'],
      ['sept1987', 'Me'],
    ] as const) {
      const cell = cellOf(charts[name], p)
      const what = `${name} ${p}`
      expect(cell.cls.split(' '), what).toContain('avar')
      expect(cell.inner, `${what}: the open arrow in its titled holder`).toMatch(new RegExp(`<span class="vm-at" title="${VARIES_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"><svg[^>]*class="[^"]*vm-arrow up`))
      expect(cell.label, what).toContain(`, ${EXALT_OPEN_WORDS}`)
      expect(cell.label, `${what}: never said exalted`).not.toMatch(/, exalted\b/)
    }
    const me = cellOf(charts.sept1987Later, 'Me')
    expect(me.cls.split(' '), 'sept1987Later Me').not.toContain('avar')
    expect(me.inner, 'sept1987Later Me').not.toContain('vm-arrow')
    expect(me.label, 'sept1987Later Me').not.toMatch(/exalted|varies/)
  })
  const SETTINGS = { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }
  const html = (el: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: SETTINGS, children: el }))

  it('C100: under an unknown birth time the horā figure lists each half’s natal grahas in graha order whatever labels.order says, each titled with that basis and the figure’s name ending with it once; a known time keeps the setting’s order, untitled (SCOPE C80, C100)', async () => {
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Vargas' + '.tsx')) as {
      HoraFigure: (p: Record<string, unknown>) => El
      horaFigureOf: (c: ChartResult, d: DisplaySettings, g: OptionalGroups) => { set: ChartTokenSet; halves: HoraHalf[] } | null
    }
    // the nine grahas in the tradition's order (Su Mo Ma Me Ju Ve Sa Ra Ke)
    const GRAHA_ORDER: readonly PointId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const natal = (t: ChartToken): boolean => t.kind === 'natal' && !t.as && t.point !== null
    /** The figure as the view lays it out under `order`: each half's natal grahas, the drawn tokens' titles, its name. */
    const figure = (c: ChartResult, order: 'longitude' | 'canonical') => {
      const dsp: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, order } }
      const hora = view.horaFigureOf(c, dsp, NO_OPTIONAL_GROUPS)
      expect(hora, 'the D2 drawn as its horās').not.toBeNull()
      // the figure reads the device pixel ratio (as ChartView does)
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      let markup: string
      try {
        markup = renderToStaticMarkup(
          createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { ...SETTINGS, display: dsp }, children: createElement(view.HoraFigure, { chart: c, halves: hora!.halves, set: hora!.set, chartId: 'vg-D2', title: 'D2 Horā', edge: 202 }) }),
        )
      } finally {
        vi.unstubAllGlobals()
      }
      const toks = [...markup.matchAll(/<span class="tk[^"]*" data-id="([^"]*)"(?: data-point="([^"]*)")?(?: title="([^"]*)")?/g)].map((m) => ({ id: m[1]!, point: m[2] ?? null, title: m[3] ?? null }))
      return {
        halves: hora!.halves.map((h) => ({ sign: h.sign, grahas: h.tokens.filter(natal).map((t) => t.point!) })),
        drawn: toks,
        byId: new Map(hora!.set.tokens.map((t) => [t.id, t])),
        name: /<figure class="vg-hora"[^>]*aria-label="([^"]*)"/.exec(markup)?.[1]?.replace(/&#x27;/g, "'") ?? '',
        // the order the view drew before C100: the setting's, by degree under `longitude`
        setting: (h: number) => horaHalves(hora!.set, c.vargas.charts.D2!.method, order)![h]!.tokens.filter(natal).map((t) => t.point!),
      }
    }
    for (const order of ['longitude', 'canonical'] as const) {
      const f = figure(charts.unknown, order)
      for (const h of f.halves) expect(h.grahas, `${order} ${h.sign}`).toEqual(GRAHA_ORDER.filter((p) => h.grahas.includes(p)))
      // 23 August 1987 at Chennai, time unknown (the shell's review 2 case): the Sun's horā holds the seven grahas
      expect(f.halves.find((h) => h.sign === 5)!.grahas.join(' '), order).toBe('Su Mo Ma Me Ju Ve Sa')
      // each drawn natal graha titled with the basis; the Lagna and any other token untitled
      const grahas = f.drawn.filter((t) => natal(f.byId.get(t.id)!))
      expect(grahas.length, order).toBeGreaterThanOrEqual(9)
      for (const t of f.drawn) expect(t.title, `${order} ${t.id}`).toBe(natal(f.byId.get(t.id)!) ? GRAHA_ORDER_TITLE : null)
      expect(f.name.endsWith(`. ${GRAHA_ORDER_SPOKEN}`), f.name).toBe(true)
      expect(f.name.split(GRAHA_ORDER_SPOKEN)).toHaveLength(2)
    }
    // the defect: by degree, the order the figure drew before, the Sun's horā read Sa Su Ve Ju Ma Mo Me (S9's view
    // passed `display.labels.order` where the charts pass `cellOrder`)
    expect(figure(charts.unknown, 'longitude').setting(0).join(' ')).not.toBe('Su Mo Ma Me Ju Ve Sa')
    // a known time: the setting's order, and no basis in a title or the name
    for (const order of ['longitude', 'canonical'] as const) {
      const f = figure(charts.ref, order)
      f.halves.forEach((h, i) => expect(h.grahas, `${order} ${h.sign}`).toEqual(f.setting(i)))
      for (const t of f.drawn) expect(t.title, `${order} ${t.id}`).toBeNull()
      expect(f.name, order).not.toContain(GRAHA_ORDER_SPOKEN)
    }
    expect(
      figure(charts.ref, 'longitude').halves.some((h) => h.grahas.join(' ') !== GRAHA_ORDER.filter((p) => h.grahas.includes(p)).join(' ')),
      'the known chart’s degree order is not graha order in some half',
    ).toBe(true)
  })

  it('§6.1’s 900 nodes: a year of unknown-time charts with the nodes scored (nine strata), in the four sets, each cell’s title on its target alone (IN-strata §7)', () => {
    // every tenth day of 1987 at the fixture's Chennai, time unknown: the open columns' bands, outlines and two level
    // lines a row; with a title on each mark under a target as well, 17 December drew 979 nodes (S9 green-up)
    const u = states.unknownTime!.input
    const settings = mergeCalcSettings({ vargas: { vimshopaka: { includeNodes: true } } })
    const box = BODY['1440']
    const counts: string[] = []
    let most = 0
    let open = 0
    for (let k = 0; k < 36; k++) {
      const t = new Date(Date.UTC(1987, 0, 1 + k * 10))
      const c = computeChart({ ...u, dateTime: { ...u.dateTime, year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() } }, settings)
      for (const scheme of SCHEMES) {
        const d = data(c, scheme)
        expect(firstFailure(d.checks), `${t.toISOString().slice(0, 10)} ${scheme}`).toBeNull()
        open += d.rows.filter((r) => r.open).length
        const svg = /<svg[\s\S]*<\/svg>/.exec(
          html(
            createElement(MeasuredMount, {
              id: 'strata',
              label: drawingName(d),
              width: box.w,
              height: box.h,
              layout: (b: { w: number; h: number }) => layoutStrata(d, b, measure),
              state: (base: Scene) => strataState(base, d, { focus: null, linked: null, hoverCol: null }, measure),
              // the card's own props of a target (Strata.tsx) give it no children: its title is the scene's
              hitProps: () => ({ tabIndex: -1 }),
            }),
          ),
        )![0]
        // every cell's target titled with its name, the one title a pointer reaches in a scored row (S9 wave 4 review
        // 1: the kit's mount dropped the title the card passed as the target's children, and this count read a
        // drawing 144 titles short)
        const targets = hitTargets(svg)
        expect(targets, `${scheme}: a target per cell`).toHaveLength(d.rows.length * d.columns.length)
        for (const h of targets) expect(h.inner, `${scheme}: ${h.label}`).toBe(`<title>${h.label}</title>`)
        // the elements under the svg, as the e2e counts them (`querySelectorAll('*')`), the targets' titles among them
        const n = (svg.match(/<[a-zA-Z]/g) ?? []).length - 1
        // no title under a target: the titled marks are the header keys and the score column's (no glyph row here, the
        // nodes scored)
        const shift = svg.slice(0, svg.indexOf('<g data-layer="hit"'))
        const titled = new Set([...shift.matchAll(/<(?:text|path|rect|line)\b[^>]*class="([^"]*)"[^>]*>[^<]*<title>/g)].map((m) => m[1]!))
        for (const cls of titled) expect(['st-hk', 'st-sc', 'st-bd', 'st-gr'], `${scheme}: a titled ${cls}`).toContain(cls)
        if (n > most) most = n
        if (n > 900) counts.push(`${t.toISOString().slice(0, 10)} ${scheme} ${n}`)
      }
    }
    expect(counts).toEqual([])
    expect(open, 'the year leaves scores open').toBeGreaterThan(0)
    expect(most, 'the heaviest drawing within the budget').toBeLessThanOrEqual(900)
  }, 120_000)

  it.each(WIDTHS)('%s: the drawing is the scene at its size, its texts in font longhands, a hit per cell with its name', (_, box) => {
    const d = data(charts.ref, 'shodasavarga')
    const scene = strataState(layoutStrata(d, box, measure), d, { focus: null, linked: null, hoverCol: null }, measure)
    const markup = html(
      createElement(MeasuredMount, {
        id: 'strata',
        label: drawingName(d),
        width: box.w,
        height: box.h,
        layout: (b: { w: number; h: number }) => layoutStrata(d, b, measure),
        state: (base: Scene) => strataState(base, d, { focus: null, linked: null, hoverCol: null }, measure),
      }),
    )
    expect(markup).toContain(`role="group" aria-label="Varga Strata, Ṣoḍaśavarga"`)
    const texts = tags(markup, 'text')
    expect(texts).toHaveLength(scene.text.length)
    texts.forEach((t, i) => {
      expect(t.attrs.style).toBe(`font-size:${scene.text[i]!.size}px;font-weight:${scene.text[i]!.weight}`)
      expect(scene.text[i]!.size).toBeGreaterThanOrEqual(10)
    })
    expect(markup).not.toMatch(/font\s*:/)
    expect(markup).not.toContain('…')
    const hits = tags(markup, 'rect').filter((t) => t.attrs['data-hit'] !== undefined)
    expect(hits.map((h) => h.attrs['data-hit'])).toEqual(scene.hit.map((h) => h.key))
    expect(hits.map((h) => h.attrs['aria-label'])).toEqual(scene.hit.map((h) => h.label))
    // each target titled with its cell's name, from the scene alone (no host props): the pointer's tooltip (IN-strata §7)
    expect(scene.hit.map((h) => h.title)).toEqual(scene.hit.map((h) => h.label))
    const titled = hitTargets(markup)
    expect(titled).toHaveLength(scene.hit.length)
    for (const h of titled) expect(h.inner, h.label).toBe(`<title>${h.label}</title>`)
  })

  it('S9 wave 4 review 1: the note of what was left out reads as two sentences, its caption never run into the count (`area = points32 not drawn`)', () => {
    const d = data(charts.ref, 'shodasavarga')
    const left = ['Saturn D7 Kanyā', 'Moon D3 Vṛścika']
    const caption = frameWords(d).caption
    // before its room is read the note stands on its last rung: the caption's first three terms and `+2`, said in words
    const markup = html(createElement(LeftNote, { caption, left, full: `${LEFT_LEAD}: ${left.join('; ')}`, figs: d.figs }))
    const read = markup.replace(/<span aria-hidden="true">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')
    expect(read).toBe(`${caption.split(' · ').slice(0, 3).join(' · ')}. 2 not drawn for want of room`)
    // the separator is not drawn: the 12 px gap (vargas.css `.st-leftout`) stays the only visible one
    expect(markup).toContain('<span class="visually-hidden">. </span><span class="st-leftout">')
  })

  it('S9 wave 4 review 1: a cell’s name says the phrases the Matrix’s cell says, in the Matrix’s order, the sign’s language aside (W17, C107, IN-strata §8)', () => {
    // the phrases the two surfaces share after the sign (the strata's lord, VA1 change, viśva, weight and points are
    // their own)
    const SHARED = /^(?:sign varies with birth time|(?:exalted|debilitated|same sign as D1|vargottama)(?: \(varies with birth time\))?|whether it is (?:exalted|the D1 sign|vargottama) varies with birth time)$/
    const shared = (label: string): string[] =>
      label
        .slice(label.indexOf(': ') + 2)
        .split(', ')
        .slice(1)
        .filter((x) => SHARED.test(x))
    const ARROW = /^(?:exalted|debilitated|whether it is exalted)/
    let compared = 0
    let both = 0
    let openArrows = 0
    for (const name of Object.keys(charts) as Name[]) {
      const c = charts[name]
      const markup = html(createElement(VargaMatrix, { chart: c, onOpen: () => undefined }))
      const mx = new Map(
        [...markup.matchAll(/<td [^>]*class="vm-c[^"]*"[^>]*aria-label="([^"]*)"/g)].map((m) => {
          const l = m[1]!.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
          return [l.slice(0, l.indexOf(': ')), l] as const
        }),
      )
      const d = data(c, 'shodasavarga')
      for (const row of d.rows)
        for (const cell of row.cells) {
          const said = cellName(row, cell)
          const key = said.slice(0, said.indexOf(': '))
          const m = mx.get(key)
          expect(m, `${name} ${key}: a Matrix cell`).toBeDefined()
          const ours = shared(said)
          // compared as said, no case read as another: an arrow on a sign the day decides is grey on both surfaces and
          // said `(varies with birth time)` on both (SCOPE C107, IN-strata §8)
          if (ours.includes('sign varies with birth time') && ours.some((x) => /^(?:exalted|debilitated) \(varies with birth time\)$/.test(x))) openArrows++
          expect(ours, `${name} ${key}`).toEqual(shared(m!))
          compared++
          // an arrow's words and a ring's in one cell: the order is shown, not only the phrases
          if (ours.some((x) => ARROW.test(x)) && ours.some((x) => !ARROW.test(x) && x !== 'sign varies with birth time')) both++
        }
    }
    expect(compared).toBeGreaterThan(0)
    expect(both, 'some cell says both an arrow and a same-sign ring').toBeGreaterThan(0)
    expect(openArrows, 'an arrow on a sign the day decides, said to vary on both surfaces (unknown time, the Sun’s D45)').toBeGreaterThan(0)
  })

  it('S9 wave 4 review 2: the strata’s unknown-time note keys the dotted same-sign outline in the Matrix’s sentence, exactly where some set draws one at the body’s width and the label script (IN-strata §4)', async () => {
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Vargas' + '.tsx')) as {
      unknownTimeNote: (layout: 'grid' | 'matrix' | 'strata', dotted: boolean) => string
      strataRingDrawn: (sets: readonly StrataData[], w: number | null, measure: MeasureFn) => boolean
    }
    // one mark, one name, one sentence on both layouts (W17): the strata's note is the Matrix's, with one sentence of the
    // strata's own after it; no `dotted ring`, and no D9 clause the Matrix's does not say
    const OUTLINE = 'So does a dotted outline: whether the sign is the D1 sign.'
    const own = view.unknownTimeNote('strata', false).slice(view.unknownTimeNote('matrix', false).length + 1)
    expect(view.unknownTimeNote('strata', false)).toBe(`${view.unknownTimeNote('matrix', false)} ${own}`)
    expect(own).toBe('In the strata, a score’s range stands between two level lines, and a varga whose viśva the birth time decides rises from its lowest viśva to its highest in a dotted band.')
    expect(view.unknownTimeNote('matrix', true)).toBe(`${view.unknownTimeNote('matrix', false)} ${OUTLINE}`)
    expect(view.unknownTimeNote('strata', true)).toBe(`${view.unknownTimeNote('matrix', true)} ${own}`)
    for (const layout of ['grid', 'matrix', 'strata'] as const)
      for (const dotted of [false, true]) {
        const note = view.unknownTimeNote(layout, dotted)
        expect(note, `${layout} ${dotted}`).not.toMatch(/dotted ring|vargottama on the D9/)
        expect(note.includes(OUTLINE), `${layout} ${dotted}`).toBe(dotted && layout !== 'grid')
      }
    // against the drawings: the sentence stands exactly where a dotted outline (`st-olv`) is drawn in some set, at each
    // of the four bodies and in both label scripts, over the unknown-time charts, 8 September 1987 and the known-time
    // reference (none: a known time draws no dotted outline)
    const keyed = new Set<string>()
    const dataOnly: string[] = []
    for (const name of [...UNKNOWN, 'sept8', 'ref'] as const)
      for (const script of ['en', 'hi'] as const) {
        const c = charts[name]
        const sets = SCHEMES.map((scheme) => data(c, scheme, script))
        const inData = view.strataRingDrawn(sets, null, measure)
        expect(inData, `${name} ${script}: before the body is measured, the data's outlines`).toBe(sets.some((d) => [...d.rows, ...d.glyphs].some((r) => r.cells.some((x) => x.outlineOpen && x.sign !== null))))
        for (const [w, box] of WIDTHS) {
          const drawn = sets.filter((d) => layoutStrata(d, box, measure).static.some((m) => m.cls === 'st-ol st-olv')).map((d) => d.schemeName)
          const ringed = view.strataRingDrawn(sets, box.w, measure)
          expect(ringed, `${name} ${script} ${w}: dotted outlines drawn in ${drawn.join(', ') || 'no set'}`).toBe(drawn.length > 0)
          if (ringed) keyed.add(`${name} ${script}`)
          else if (inData) dataOnly.push(`${name} ${script} ${w}`)
        }
      }
    // 15 March 1980: the Moon's D3 and D30 outlines dotted in every set that has them
    expect(keyed).toContain('march1980 en')
    expect([...keyed].some((k) => k.startsWith('ref '))).toBe(false)
    // 8 September 1987 (the review's case): in Latin the Sun's D40, the Moon's D45 and Mercury's D4 outlines are drawn;
    // under Devanagari at the 897 and 1057 px bodies each sign is left out for want of room, its outline with it, so the
    // data has outlines and the note keys none (its sentence would explain a mark not on screen, W9)
    expect(keyed).toContain('sept8 en')
    expect(dataOnly).toEqual(expect.arrayContaining(['sept8 hi 1440 measured', 'sept8 hi 1280 measured']))
    const sept = SCHEMES.map((scheme) => data(charts.sept8, scheme, 'hi'))
    for (const box of [BODY['1280 measured'], BODY['1440 measured']]) {
      expect(view.strataRingDrawn(sept, box.w, measure)).toBe(false)
      const left = leftWords(layoutStrata(sept[3]!, box, measure))
      expect(left.filter((x) => /same sign as D1, varies with birth time\)$/.test(x)).map((x) => x.split(' ').slice(0, 2).join(' '))).toEqual(['Sun D40', 'Moon D45', 'Mercury D4'])
    }
  })

  it('S9 wave 4 review 2: every unscored line and every item of what was left out says each sign’s notes as the Matrix’s cell, phrase by phrase in order (W17, C107, IN-strata §3, §8)', () => {
    // the phrases a sign's notes share with the Matrix's cell (the arrow's, the sign's varies words, the ring's); inside a
    // sign's parenthesis `, varies with birth time` is the cell's ` (varies with birth time)`
    const SHARED = /^(?:sign varies with birth time|(?:exalted|debilitated|same sign as D1|vargottama)(?: \(varies with birth time\))?|whether it is (?:exalted|the D1 sign|vargottama) varies with birth time)$/
    const ARROW = /^(?:exalted|debilitated|whether it is exalted)/
    const OPEN_ARROW = /^(?:exalted|debilitated) \(varies with birth time\)$/
    const cellPhrases = (label: string): string[] =>
      label
        .slice(label.indexOf(': ') + 2)
        .split(', ')
        .slice(1)
        .filter((x) => SHARED.test(x))
    const notePhrases = (inner: string | undefined): string[] => (inner ? inner.split('; ').map((n) => n.replace(/, varies with birth time$/, ' (varies with birth time)')) : [])
    /** `s` split at `sep` outside parentheses. */
    const splitTop = (str: string, sep: string): string[] => {
      const out: string[] = []
      let depth = 0
      let from = 0
      for (let i = 0; i < str.length; i++) {
        if (str[i] === '(') depth++
        else if (str[i] === ')') depth--
        else if (depth === 0 && str.startsWith(sep, i)) {
          out.push(str.slice(from, i))
          from = i + sep.length
        }
      }
      return [...out, str.slice(from)]
    }
    let signs = 0
    let lefts = 0
    let sameOpen = 0
    let openArrows = 0
    for (const name of Object.keys(charts) as Name[])
      for (const on of [false, true]) {
        const c = charts[name]
        const dsp: DisplaySettings = { ...display(), markers: { ...DEFAULT_DISPLAY_SETTINGS.markers, nodesDignity: on } }
        const markup = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { ...SETTINGS, display: dsp }, children: createElement(VargaMatrix, { chart: c, onOpen: () => undefined }) }))
        const mx = new Map(
          [...markup.matchAll(/<td [^>]*class="vm-c[^"]*"[^>]*aria-label="([^"]*)"/g)].map((m) => {
            const l = m[1]!.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
            return [l.slice(0, l.indexOf(': ')), l] as const
          }),
        )
        const compare = (what: string, word: string, varga: string, inner: string | undefined, scored: boolean): void => {
          const m = mx.get(`${word} in ${varga}`)
          expect(m, `${what}: a Matrix cell`).toBeDefined()
          const ours = notePhrases(inner)
          const theirs = cellPhrases(m!)
          // a scored row's arrow is its column's mark, not its sign's note (§3): compared in the cell's name
          const want = scored ? theirs.filter((x) => !ARROW.test(x)) : theirs
          // compared as said: an arrow on a sign the day decides is said to vary on both surfaces (SCOPE C107)
          if (ours.includes('sign varies with birth time') && ours.some((x) => OPEN_ARROW.test(x))) openArrows++
          expect(ours, `${what}: “${inner}” against “${m}”`).toEqual(want)
          if (ours.some((x) => /^(?:same sign as D1|vargottama) \(varies with birth time\)$/.test(x))) sameOpen++
        }
        for (const scheme of SCHEMES)
          for (const script of ['en', 'hi'] as const) {
            const dd = { ...dsp, labels: { ...dsp.labels, script } }
            const d = strataData(c, scheme, dd, labelModeOf(dd))
            for (const g of d.glyphs) {
              const line = glyphLine(d, g)
              for (const item of splitTop(line.slice(line.indexOf(': ') + 2), ', ')) {
                const m = /^(D\d+) (\S+)(?: \((.*)\))?$/.exec(item)
                expect(m, `${name} ${scheme} ${script}: “${item}”`).not.toBeNull()
                compare(`${name} ${on} ${scheme} ${script} ${g.graha} line`, g.word, m![1]!, m![3], false)
                signs++
              }
            }
            const scored = new Set(d.rows.map((r) => r.word))
            for (const box of [BODY['1280 measured'], BODY['1440 measured']])
              for (const item of leftWords(layoutStrata(d, box, measure))) {
                const m = /^(\S+) (D\d+) (\S+)(?: \((.*)\))?$/.exec(item)
                if (!m) continue
                compare(`${name} ${on} ${scheme} ${script} ${box.w} left`, m[1]!, m[2]!, m[4], scored.has(m[1]!))
                lefts++
              }
          }
      }
    expect(signs).toBeGreaterThan(0)
    expect(lefts, 'items of what was left out, compared').toBeGreaterThan(0)
    // the review's cases: 7 January 1987's Rāhu D40 and 8 September 1987's Sun D40 (left out under Devanagari), each
    // the D1 sign at noon under a dotted outline
    expect(sameOpen, 'a working-moment D1 sign the day decides, said `same sign as D1, varies with birth time`').toBeGreaterThan(0)
    expect(openArrows, 'an unscored graha’s arrow on a sign the day decides, said to vary on both surfaces (C107)').toBeGreaterThan(0)
    const jan = data(charts.jan1987, 'shodasavarga')
    expect(glyphLine(jan, jan.glyphs.find((g) => g.graha === 'Ra')!)).toContain('D40 Mīna (sign varies with birth time; same sign as D1, varies with birth time)')
    const sept = data(charts.sept8, 'shodasavarga', 'hi')
    expect(leftWords(layoutStrata(sept, BODY['1280 measured'], measure))).toContain('Sun D40 सिंह (sign varies with birth time; same sign as D1, varies with birth time)')
  })

  /** The spoken list's lines as read (each `<li>`'s text, its language spans dropped). */
  const spokenOf = (markup: string): string[] =>
    [...(/<ul [^>]*class="visually-hidden inst-spoken"[^>]*>(.*?)<\/ul>/.exec(markup)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) =>
      m[1]!.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'),
    )

  it('the card: title, Devanagari gloss, the caption naming the frame, the set control, the rule line and its tags’ titles, the spoken list', () => {
    const d = data(charts.ref, 'shodasavarga')
    const markup = html(createElement(Strata, { chart: charts.ref, tabId: null, onOpen: () => undefined }))
    const text = markup.replace(/<[^>]+>/g, '')
    expect(markup).toContain('data-inst="strata"')
    expect(markup).toContain('data-min-w="929"')
    expect(text).toContain('Varga Strata')
    expect(text).not.toMatch(/Viṃśopaka strata|scheme/)
    expect(markup).toContain('वर्ग')
    // INSTRUMENTS §1.2: the caption names the frame
    expect(frameWords(d).caption).toBe('width = weight · height = viśva · area = points · level = score')
    expect(markup).toContain(`<span class="inst-note">${frameWords(d).caption}</span>`)
    // the set control: the table's control's words (each set's full name), its count spoken after it and in its title
    expect(markup).toContain('aria-label="Varga set"')
    for (const sch of VIMSHOPAKA_SCHEMES) {
      expect(markup).toContain(`<label${sch.id === 'shodasavarga' ? ' class="on"' : ''} title="${sch.count} vargas"><input type="radio"`)
      // the drawn name hidden, one hidden run saying the name and the count (`Ṣoḍaśavarga, 16 vargas`, no space before
      // its comma: S9 green-up)
      expect(markup).toContain(`<span lang="sa-Latn" aria-hidden="true">${sch.name}</span><span class="visually-hidden"><span lang="sa-Latn">${sch.name}</span>, ${sch.count} vargas</span>`)
    }
    // the rule and its source, the text's ślokas, named as the grading tag beside it names the work (S9 green-up review 2)
    expect(RULE_SOURCE).toBe('BPHS 7.17–27')
    expect(text).toContain(`Viṃśopaka = sum of weight × viśva / 20 · area = score · ${RULE_SOURCE}`)
    expect(text).not.toContain('vargas sections')
    // the tags, boxed without brackets; a tag's name held to its word by a no-break space
    expect(markup).toContain('<span class="inst-tag inst-tag-variant"><span>set <span lang="sa-Latn">Ṣoḍaśavarga</span></span></span>')
    expect(markup).toContain(`<span class="inst-tag inst-tag-variant" title="${gradingTag('bphs4').title}"><span>grading\u00A0BPHS\u00A07.26–27</span></span>`)
    expect(text).not.toMatch(/\[(set|grading)/)
    expect(spokenOf(markup)).toEqual(spokenLines(d))
    const san = html(createElement(Strata, { chart: charts.santhanam, tabId: null, onOpen: () => undefined }))
    expect(san.replace(/<[^>]+>/g, '')).toContain('grading\u00A0Santhanam')
    expect(san).toContain(`title="${gradingTag('santhanam8').title}"`)
    expect(san).not.toContain(gradingTag('bphs4').title)
  })

  it('under an unknown time the frame says the area is the day’s lowest points: the caption and the rule line, the area drawn the lowest points', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const f = frameWords(d)
    expect(f.caption).toBe('width = weight · height = lowest viśva · area = lowest points')
    expect(f.what).toBe('Viṃśopaka = sum of weight × viśva / 20 · area = the day’s lowest points')
    expect(f.whatShort).toBe('Viṃśopaka = sum of weight × viśva / 20')
    const markup = html(createElement(Strata, { chart: charts.unknown, tabId: null, onOpen: () => undefined }))
    const text = markup.replace(/<[^>]+>/g, '')
    expect(markup).toContain(`<span class="inst-note">${f.caption}</span>`)
    expect(text).toContain(`${f.what} · ${RULE_SOURCE}`)
    expect(markup).not.toContain('area = score')
    expect(markup).not.toContain('area = points')
    // the area drawn is the lowest points: Σ weight × lowest viśva / 20, at or under the lowest score
    const s = layoutStrata(d, BODY['1440 measured'], measure)
    const g = geo(s)
    for (const row of d.rows) {
      const area = fillOf(s, g.rows.find((r) => r.graha === row.graha)!).reduce((a, p) => a + polygonArea(p), 0) / (g.S * g.h)
      expect(area * 20, row.graha).toBeCloseTo(row.cells.reduce((a, c) => a + (c.weight * c.day!.lo) / 20, 0), 6)
    }
    const known = frameWords(data(charts.ref, 'shodasavarga'))
    expect(known.what).toBe('Viṃśopaka = sum of weight × viśva / 20 · area = score')
  })

  it('the rule line tags each Viṃśopaka setting in force that vargas section 7 marks disputed, unverified or the app’s own, with no Badge (SCOPE C118), and the spoken list names them', () => {
    const v = mergeCalcSettings({}).vargas.vimshopaka
    // the defaults under the Ṣoḍaśavarga: none
    expect(settingTags('shodasavarga', v, 'bphs47')).toEqual([])
    // the Saptavarga's weights, by their order: Santhanam's table (disputed) or the chapter 6 order (UNVERIFIED)
    expect(settingTags('saptavarga', v, 'bphs47').map((t) => [t.text, t.kind, t.note])).toEqual([['weights Santhanam’s table', 'convention', 'disputed']])
    // an UNVERIFIED setting is a setting tag (a variant in force), its title saying it is unverified: the line carries no
    // Badge, which stood after the grading tag and read as the grading unverified (SCOPE C118)
    expect(settingTags('saptavarga', { ...v, saptavargaWeights: 'chapter6Order' }, 'bphs47').map((t) => [t.text, t.kind, t.note])).toEqual([['weights BPHS ch. 6 order', 'variant', 'unverified']])
    expect(settingTags('shodasavarga', { ...v, saptavargaWeights: 'chapter6Order' }, 'bphs47')).toEqual([])
    expect(settingTags('shodasavarga', { ...v, dignityMode: 'exaltMtOwnFull' }, 'bphs47').map((t) => [t.text, t.kind, t.note])).toEqual([['exalted, mūlatrikoṇa or own: full', 'variant', 'unverified']])
    expect(settingTags('shodasavarga', { ...v, horaSpecial: true }, 'bphs47').map((t) => [t.text, t.kind, t.note])).toEqual([['special horā', 'variant', 'unverified']])
    expect(settingTags('shodasavarga', { ...v, includeNodes: true }, 'bphs47').map((t) => [t.text, t.kind, t.note])).toEqual([['Rāhu and Ketu scored', 'convention', 'app convention']])
    for (const t of [
      ...settingTags('saptavarga', v, 'bphs47'),
      ...settingTags('saptavarga', { ...v, saptavargaWeights: 'chapter6Order', dignityMode: 'exaltMtOwnFull', horaSpecial: true, includeNodes: true }, 'bphs47'),
    ])
    {
      // the kind, then the book's verses; never a section of the app's spec (SCOPE C31, C46; IN-strata §5)
      expect(t.title, t.text).toMatch(/^(Disputed|Unverified|Unverified as part of Viṃśopaka|The app’s rule): .*\bBPHS\b/)
      expect(t.title, t.text).not.toMatch(/vargas section|§/)
    }
    // the nodes' rule worded by the settings in force (vargas §7.2): the dignity mode and the node dignity scheme
    const nodeTitle = (o: Partial<typeof v>, scheme: 'bphs47' | 'none'): string => settingTags('shodasavarga', { ...v, includeNodes: true, ...o }, scheme).find((t) => t.text.startsWith('Rāhu'))?.title ?? ''
    const app = 'The app’s rule: BPHS gives no Viṃśopaka rule for the nodes.'
    expect(nodeTitle({}, 'bphs47')).toBe(`${app} A node scores 20 in its own signs and 10 in any other, its own signs those of the node dignity scheme. Setting in force. Node dignity scheme: BPHS 47.`)
    expect(nodeTitle({ dignityMode: 'exaltMtOwnFull' }, 'bphs47')).toBe(
      `${app} A node scores 20 in its exaltation, mūlatrikoṇa or own signs, 0 in its debilitation sign and 10 in any other, its signs those of the node dignity scheme. Setting in force. Node dignity scheme: BPHS 47.`,
    )
    expect(nodeTitle({}, 'none')).toBe(`${app} This node dignity scheme gives a node no signs of its own, so a node scores 10 in every sign. Setting in force. Node dignity scheme: None.`)
    // the words are the engine's scores: under exaltMtOwnFull a node's viśva is 20 in its exaltation, mūlatrikoṇa or own
    // sign, 0 in its debilitation sign and 10 in any other; under the default mode 20 in its own sign and 10 elsewhere
    let zero = 0
    for (const [name, full] of [
      ['nodes', false],
      ['nodesExalt', true],
    ] as const) {
      const c = charts[name]
      for (const p of ['Ra', 'Ke'] as const)
        for (const con of c.vargas.vimshopaka.shodasavarga[p]!.contributions) {
          const dg = c.vargas.charts[con.varga]!.positions[p]!.dignity!
          const want = full ? (dg.inExaltSign || dg.inMtSign || dg.inOwnSign ? 20 : dg.inDebilSign ? 0 : 10) : dg.inOwnSign ? 20 : 10
          expect(con.vishwa, `${name} ${p} ${con.varga}`).toBe(want)
          if (con.vishwa === 0) zero++
        }
      expect(data(c, 'shodasavarga').tags.find((t) => t.text.startsWith('Rāhu'))?.title).toBe(nodeTitle(full ? { dignityMode: 'exaltMtOwnFull' } : {}, 'bphs47'))
    }
    expect(zero, 'a node scores 0 in its debilitation sign under exaltMtOwnFull').toBeGreaterThan(0)
    // the data and the card: each chart's tags, in the rule line with their kind and title, and in the spoken list
    const cases = [
      [charts.exalt, 'exalted, mūlatrikoṇa or own: full', 'variant'],
      [charts.horaSpecial, 'special horā', 'variant'],
      [charts.nodes, 'Rāhu and Ketu scored', 'convention'],
    ] as const
    for (const [chart, words, kind] of cases) {
      const d = data(chart, 'shodasavarga')
      const tag = d.tags.find((t) => t.text === words.replace(/ /g, ' '))!
      expect(tag.kind, words).toBe(kind)
      expect(spokenLines(d)[1], words).toBe(`Rules in force: ${words} (${tag.note})`)
      const markup = html(createElement(Strata, { chart, tabId: null, onOpen: () => undefined }))
      // the setting's words drawn in its chip, a variant's or a convention's, titled with why; no Badge on the rule line
      // (SCOPE C118: it stands in the view's rules note beside the words it qualifies)
      expect(markup).toContain(`<span class="inst-tag inst-tag-${kind}" title="${tag.title!}"><span>`)
      expect(markup, words).not.toContain('inst-rl-badge')
      expect(markup, words).not.toContain('badge-unverified')
      expect(markup.replace(/<[^>]+>/g, '')).toContain(tag.text)
      expect(spokenOf(markup)).toContain(`Rules in force: ${words} (${tag.note})`)
    }
    expect(data(charts.ref, 'saptavarga').tags.map((t) => t.text)).toEqual(['set Saptavarga', 'grading BPHS 7.26–27', 'weights Santhanam’s table'])
    expect(spokenLines(data(charts.ref, 'saptavarga'))[1]).toBe('Rules in force: weights Santhanam’s table (disputed)')
    expect(spokenLines(data(charts.ref, 'shodasavarga')).some((l) => l.startsWith('Rules in force'))).toBe(false)
  })

  it('SCOPE C118: the view’s rules note draws each UNVERIFIED Viṃśopaka setting in force, its words then its Unverified Badge, titled with why; one text for the chart, whichever set is shown; none under the defaults', async () => {
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Vargas' + '.tsx')) as { RulesNote: (p: { rules: readonly UnverifiedRule[] }) => El }
    const v = mergeCalcSettings({}).vargas.vimshopaka
    expect(unverifiedRules(v)).toEqual([])
    // the app's convention and the disputed weights are chips on the rule line, with no Badge: no note
    expect(unverifiedRules({ ...v, includeNodes: true, saptavargaWeights: 'santhanamTable' })).toEqual([])
    const on = { ...v, saptavargaWeights: 'chapter6Order', dignityMode: 'exaltMtOwnFull', horaSpecial: true, includeNodes: true } as const
    const rules = unverifiedRules(on)
    expect(rules.map((r) => r.text)).toEqual(['Saptavarga weights BPHS ch. 6 order', 'exalted, mūlatrikoṇa or own: full', 'special horā'])
    // each the setting the rule line tags (under the Saptavarga, the set its weights belong to), with the tag's title, in
    // the line's order; the note names the weights' set, since it stands under every set
    const tags = settingTags('saptavarga', on, 'bphs47').filter((t) => t.note === 'unverified')
    expect(tags.map((t) => [t.kind, t.text.replace(/\u00A0/g, ' '), t.title])).toEqual(rules.map((r) => ['variant', r.text.replace(/^Saptavarga /, ''), r.title]))
    // one text for the chart: the same items whichever set the card shows (the rules take no set)
    const d = SCHEMES.map((scheme) => data(charts.exalt, scheme).tags.filter((t) => t.note === 'unverified').map((t) => t.text.replace(/\u00A0/g, ' ')))
    expect(d.every((x) => x.join() === 'exalted, mūlatrikoṇa or own: full'), JSON.stringify(d)).toBe(true)
    expect(unverifiedRules(charts.exalt.settings.vargas.vimshopaka).map((r) => r.text)).toEqual(['exalted, mūlatrikoṇa or own: full'])
    // the note: its lead, then each setting's words, a space and the shared Badge, the two titled together; the items
    // separated by ' · ' (S9 freeze pass: with no space the Badge touched the words, and a copy read `fullUnverified`)
    const markup = html(createElement(view.RulesNote, { rules }))
    const items = [...markup.matchAll(/<span class="vg-rule" title="([^"]*)">(.*?)<span class="badge badge-unverified">Unverified<\/span><\/span>/g)].map((m) => ({ title: m[1]!, words: m[2]!.replace(/<[^>]+>/g, '') }))
    expect(items).toEqual(rules.map((r) => ({ title: r.title, words: `${r.text} ` })))
    expect(markup.replace(/<[^>]+>/g, '')).toBe(`Viṃśopaka rules in force: ${rules.map((r) => `${r.text} Unverified`).join(' · ')}`)
    expect(markup, 'IAST words tagged').toContain('<span lang="sa-Latn">mūlatrikoṇa</span>')
    // under Devanagari numerals the figures take its digits and the citations keep their Latin ones (C23)
    const deva = renderToStaticMarkup(
      createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { ...SETTINGS, display: display('en', 'devanagari') }, children: createElement(view.RulesNote, { rules }) }),
    )
    expect(deva).toContain('title="Unverified: exaltation, mūlatrikoṇa and own sign score viśva २० and debilitation ०; BPHS 7.21–25 name the own sign only."')
    expect(deva.replace(/<[^>]+>/g, '')).toContain('Saptavarga weights BPHS ch. 6 order')
  })

  it('SCOPE C142, C152: every layout draws the rules note above it, the Viṃśopaka bala table names the same rules with their Badges in its note and each setting once, and the Grid card keeps its foot and names them in its title; none under the defaults', async () => {
    // detail-QA round 1: under `dignityMode = exaltMtOwnFull` alone the Grid's card, the Matrix's column and the table
    // printed the Moon's Ṣoḍaśavarga score 6.12 (7.75 under the defaults) with no Badge and no word; only the strata
    // drew the note
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Vargas' + '.tsx')) as { Vargas: (p: { chart: ChartResult; idPrefix?: string }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: ReactNode }) => El }
    const bus = await import('../../../src/renderer/src/instruments/kit/bus')
    const TAB = 'tab-9142'
    const flat = (x: string): string => x.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    const render = (c: ChartResult, layout: 'grid' | 'matrix' | 'strata', scheme: VimshopakaScheme) => {
      bus.setView(TAB, STRATA_ID, { segment: layout === 'grid' ? undefined : layout, mode: scheme })
      // the view reads the device pixel ratio on its first render (its listener is an effect, which a static render skips)
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      let h: string
      try {
        h = renderToStaticMarkup(
          createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: c.settings, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(WorkspaceProvider, { children: createElement(view.Vargas, { chart: c, idPrefix: `vg-${TAB}` }) }) }),
        )
      } finally {
        vi.unstubAllGlobals()
      }
      const note = /<p class="vg-rules">(.*?)<\/p>/.exec(h)
      const at = (re: RegExp): number => h.search(re)
      // the layout's own part: the Grid's tiles, the Matrix's table, the strata's section
      const part = at(/<section class="vg-sec[^"]*"[^>]*data-layout-part="(grid|matrix|strata)"/)
      const table = /<p class="vg-note">(.*?)<\/p>/.exec(h.slice(h.indexOf('<section class="vg-sec vg-vim"')))
      return {
        note: note ? flat(note[1]!) : null,
        above: note !== null && part >= 0 && (note.index ?? -1) < part,
        items: note ? [...note[1]!.matchAll(/<span class="vg-rule" title="([^"]*)">(.*?)<\/span><\/span>/g)].map((m) => flat(m[2]!)) : [],
        table: table ? flat(table[1]!) : '',
        tableBadges: table ? (table[1]!.match(/<span class="vg-rule" title="Unverified[^"]*">[^]*?<span class="badge badge-unverified">Unverified<\/span><\/span>/g) ?? []).length : 0,
        foot: flat(/<div class="foot" title="([^"]*)">(.*?)<\/div>/.exec(h)?.[1] ?? ''),
        footText: flat(/<div class="foot" title="[^"]*">(.*?)<\/div>/.exec(h)?.[1] ?? ''),
        grid: h.includes('data-layout-part="grid"'),
      }
    }
    const base = mergeCalcSettings({})
    const under = (vim: Partial<CalcSettings['vargas']['vimshopaka']>): ChartResult => computeChart(made.ref.input, { ...base, vargas: { ...base.vargas, vimshopaka: { ...base.vargas.vimshopaka, ...vim } } })
    const cases = [
      { name: 'dignityMode alone', c: under({ dignityMode: 'exaltMtOwnFull' }) },
      { name: 'all three', c: under({ dignityMode: 'exaltMtOwnFull', saptavargaWeights: 'chapter6Order', horaSpecial: true }) },
    ]
    try {
      for (const { name, c } of cases) {
        const rules = unverifiedRules(c.settings.vargas.vimshopaka)
        expect(rules.length, name).toBe(name === 'all three' ? 3 : 1)
        const words = rules.map((r) => `${r.text} Unverified`).join(' · ')
        for (const layout of ['grid', 'matrix', 'strata'] as const)
          for (const scheme of SCHEMES) {
            const r = render(c, layout, scheme)
            const at = `${name}, ${layout}, ${scheme}`
            expect([r.note, r.above, r.items], at).toEqual([`Viṃśopaka rules in force: ${words}`, true, rules.map((x) => `${x.text} Unverified`)])
            expect([r.table.includes(`Rules in force: ${words}.`), r.tableBadges], at).toEqual([true, rules.length])
            // SCOPE C152: a setting is named once in the note. Under the Saptavarga with all three, an item names its
            // weights, so the count phrase drops its weights clause (the fix pass's note read `7 vargas, BPHS ch. 6
            // order weights. Rules in force: Saptavarga weights BPHS ch. 6 order …`); elsewhere it names the set's
            // weights, which no item names
            const count = { shadvarga: 6, saptavarga: 7, dasavarga: 10, shodasavarga: 16 }[scheme]
            const lead = name === 'all three' && scheme === 'saptavarga' ? `${count} vargas.` : `${count} vargas, ${scheme === 'saptavarga' ? 'Santhanam’s table' : 'Parāśara'} weights.`
            expect(r.table.startsWith(`${lead} Rules in force: `), `${at}: “${r.table}”`).toBe(true)
            expect(r.table, at).not.toContain('order weights')
            expect(r.grid, at).toBe(layout === 'grid')
            if (layout === 'grid') expect([r.footText, r.foot], at).toEqual(['Parāśara · ticks at 5, 10 and 15', `Parāśara weights · ticks at 5, 10 and 15. Unverified rules in force: ${rules.map((x) => x.text).join('; ')}.`])
          }
      }
      // the defaults: no note; in every set the table's note is its count phrase alone, naming no rule and drawing no
      // Badge (detail-QA round 2, r2-25: the Saptavarga alone was read, and its phrase never); the foot's title as before
      for (const layout of ['grid', 'matrix', 'strata'] as const)
        for (const scheme of SCHEMES) {
          const r = render(charts.ref, layout, scheme)
          const count = { shadvarga: 6, saptavarga: 7, dasavarga: 10, shodasavarga: 16 }[scheme]
          expect([r.note, r.table, r.tableBadges], `${layout}, ${scheme}`).toEqual([null, `${count} vargas, ${scheme === 'saptavarga' ? 'Santhanam’s table' : 'Parāśara'} weights.`, 0])
          if (layout === 'grid') expect(r.foot, scheme).toBe('Parāśara weights · ticks at 5, 10 and 15')
        }
    } finally {
      bus.setView(TAB, STRATA_ID, { segment: undefined, mode: undefined })
    }
  })

  it('SCOPE C120: the row name, the spoken list and so Copy as text give each row’s score before the block’s other lines, also where the block draws them over the score', () => {
    let over = 0
    let openOver = 0
    for (const name of [...UNKNOWN, 'ref', 'second', 'polar', 'exalt', 'nodes', 'nodesExalt'] as const)
      for (const scheme of SCHEMES)
        for (const box of [BODY['1440 measured'], BODY['1280 measured']]) {
          const d = data(charts[name], scheme)
          const s = layoutStrata(d, box, measure)
          const lines = spokenLines(d)
          for (const row of d.rows) {
            const what = `${name} ${scheme} ${box.w} ${row.graha}`
            const sc = s.text.find((t) => t.id === `sc-${row.graha}`)!
            // the block's other lines: the grade word's and a band on a line of its own (a band beside the score shares
            // its line); one standing over the score is read before it on screen
            const others = s.text.filter((t) => (t.id === `bd-${row.graha}` || new RegExp(`^gr-${row.graha}(-\\d+)?$`).test(t.id)) && Math.abs(t.y - sc.y) > 1)
            if (others.some((t) => t.box.y1 <= sc.box.y0 + 0.5)) {
              over++
              if (row.open) openOver++
            }
            const said = rowName(d, row)
            expect(lines.filter((l) => l.startsWith(`${row.word}: `)), what).toEqual([said])
            const sd = row.scoreDay
            const score = row.open ? `${sd ? `${truncFixed(sd.lo, 2)} to ${truncFixed(sd.hi, 2)}` : UNDETERMINED} over the birth day` : truncFixed(row.score, 2)
            expect(said.startsWith(`${row.word}: ${score}`), `${what}: ${said}`).toBe(true)
            const w = scoreWords(d, row)
            const b = w.bands
            const band = b === null ? null : b.a === b.b ? `band ${b.a} of ${b.n}` : `bands ${b.a} to ${b.b} of ${b.n}`
            for (const words of [w.word ?? w.grades, band]) if (words !== null) expect(said.indexOf(words, `${row.word}: ${score}`.length), `${what}: ${words}`).toBeGreaterThan(0)
          }
        }
    expect(over, 'some block draws its lines over the score').toBeGreaterThan(0)
    expect(openOver, 'some of them under an unknown time, the score a range').toBeGreaterThan(0)
    // the card's spoken list is these lines (Copy as text copies it, the e2e step holds them equal line for line)
    const d = data(charts.unknown, 'shodasavarga')
    expect(spokenOf(html(createElement(Strata, { chart: charts.unknown, tabId: null, onOpen: () => undefined })))).toEqual(spokenLines(d))
  })

  it('the card under the Numerals setting: the rule line, its tags, the set titles and the checks in its digits', () => {
    const deva = (el: El): string =>
      renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { ...SETTINGS, display: display('en', 'devanagari') }, children: el }))
    const markup = deva(createElement(Strata, { chart: charts.ref, tabId: null, onOpen: () => undefined }))
    const text = markup.replace(/<[^>]+>/g, '')
    // a citation keeps its Latin digits (ruling C23)
    expect(text).toContain('Viṃśopaka = sum of weight × viśva / २० · area = score · BPHS 7.17–27')
    expect(text).toContain('grading\u00A0BPHS\u00A07.26–27')
    expect(markup).toContain('title="Bands of BPHS 7.26–27; which band a score of exactly ५, १० or १५ takes is an app convention"')
    expect(markup).toContain('title="१६ vargas"')
    expect(markup).toContain('<span class="visually-hidden"><span lang="sa-Latn">Ṣaḍvarga</span>, ६ vargas</span>')
    const d = data(charts.ref, 'shodasavarga', 'en', 'devanagari')
    expect(spokenOf(markup)).toEqual(spokenLines(d))
    // a withheld card's numbers too
    const bad = structuredClone(charts.ref)
    bad.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    const w = deva(createElement(Strata, { chart: bad, tabId: null, onOpen: () => undefined }))
    expect(w).toContain('Jupiter&#x27;s points sum to ९.८७५०००, its score is ९.८२५०००')
  })

  it('T-FAIL: a score the birth day decides with no varga whose viśva it decides is withheld, not drawn as a noon area', () => {
    // the engine's own results pass both unknown-time checks, under every set
    for (const name of UNKNOWN)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        expect(
          d.checks.filter((c) => c.name === 'Day range' || c.name === 'Open score').map((c) => [c.name, c.label, c.ok]),
          `${name} ${scheme}`,
        ).toEqual([
          ['Day range', 'viśva day range', true],
          ['Open score', 'no noon area', true],
        ])
        // each check its own name: the rule line keys its checks by it (IK-green's request)
        expect(new Set(d.checks.map((c) => c.name)).size, `${name} ${scheme}`).toBe(d.checks.length)
      }
    expect(data(charts.ref, 'shodasavarga').checks.some((c) => c.name === 'Day range' || c.name === 'Open score'), 'a known time has no such check').toBe(false)
    // a result whose day range holds every viśva while it lists a score: every step would be drawn as known, so the
    // filled area would be the working moment's score shown as known (R-K)
    const bad = structuredClone(charts.unknown)
    for (const [p, r] of Object.entries(bad.unknownTime!.vimshopakaDayRange!.shodasavarga))
      r!.contributions.forEach((x, j) => {
        const v = bad.vargas.vimshopaka.shodasavarga[p as PlanetId]!.contributions[j]!.vishwa
        x.vishwa = { lo: v, hi: v }
      })
    const d = data(bad, 'shodasavarga')
    expect(d.rows.some((r) => r.open)).toBe(true)
    expect(d.rows.every((r) => r.cells.every((c) => !c.open))).toBe(true)
    const f = firstFailure(d.checks)
    expect([f?.name, f?.label]).toEqual(['Open score', 'no noon area'])
    expect(f?.withheldText).toMatch(/^\w+'s score varies with the birth time, but no varga's viśva does/)
    const markup = html(createElement(Strata, { chart: bad, tabId: null, onOpen: () => undefined }))
    expect(markup).toContain('Instrument withheld')
    expect(markup).toContain('score varies with the birth time, but no varga&#x27;s viśva does')
    expect(markup).not.toContain('class="inst-mount"')
  })

  it('T-FAIL: an unknown time with no day range of the viśva (or one not of the record) leaves every column open and withholds the card', async () => {
    // none: the renderer's mock engine fills no VA2
    const none = structuredClone(charts.unknown)
    delete none.unknownTime!.vimshopakaDayRange
    const d = data(none, 'shodasavarga')
    expect(d.rows.every((r) => !r.dayRange && r.cells.every((c) => c.open)), 'every column open (fail closed)').toBe(true)
    const f = firstFailure(d.checks)
    expect([f?.name, f?.label]).toEqual(['Day range', 'viśva day range'])
    expect(f?.withheldText).toBe("the engine gave no day range of Sun's viśva, so no varga's viśva can be shown as fixed over the birth day")
    const markup = html(createElement(Strata, { chart: none, tabId: null, onOpen: () => undefined }))
    expect(markup).toContain('Instrument withheld')
    expect(markup).not.toContain('class="inst-mount"')
    // the spoken list (= Copy as text) and the Viṃśopaka bala table read `undetermined` where the day changes the score,
    // never the working moment's score, and print a held score plain (INSTRUMENTS-PORT §6.1, Unit tests: VA2 absent;
    // S9 green-up review 2: only the withhold and the inspector were asserted)
    const lines = spokenLines(d)
    const lineOf = (r: StrataRow): string => lines.find((l) => l.startsWith(`${r.word}: `))!
    const varying = d.rows.filter((r) => r.open)
    const held = d.rows.filter((r) => !r.open)
    expect(varying.length > 0 && held.length > 0).toBe(true)
    for (const r of varying) expect(lineOf(r), r.graha).toMatch(new RegExp(`^${r.word}: undetermined over the birth day \\(the birth time is unknown\\)(, |$)`))
    for (const r of held) expect(lineOf(r), r.graha).toMatch(new RegExp(`^${r.word}: ${truncFixed(r.score, 2).replace('.', '\\.')}, `))
    const tableRows = vimshopakaRows(none, 'shodasavarga')
    // the view's cells load at run time (this test project has no JSX library; the rendered tests' pattern)
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Vargas' + '.tsx')) as Record<'ScoreDay' | 'GradeDay', (p: Record<string, unknown>) => El>
    const cellOf = (el: El): string => renderToStaticMarkup(el)
    for (const r of tableRows) {
      const row = d.rows.find((x) => x.graha === r.planet)!
      const score = cellOf(createElement(view.ScoreDay, { day: r.day, num: String }))
      if (row.open) {
        expect(score, r.planet).toBe(`<span class="vg-varies vy" title="${UNDETERMINED_TITLE}">undetermined</span>`)
        expect(score, r.planet).not.toMatch(/\d/)
      } else expect(score, r.planet).toBe(truncFixed(row.score, 2))
      // the grade: `undetermined` where the day decides it and VA2 gave none, else the record's word
      const grade = cellOf(createElement(view.GradeDay, { r, grading: none.settings.vargas.vimshopaka.grading, num: String }))
      if (r.grades === null) expect(grade, r.planet).toBe(`<span class="vg-varies vy" title="${UNDETERMINED_TITLE}">undetermined</span>`)
      else expect(grade, r.planet).not.toContain('undetermined')
    }
    // one whose range does not hold the record's viśva, or whose columns are out of the record's order
    const off = structuredClone(charts.unknown)
    const ju = off.unknownTime!.vimshopakaDayRange!.shodasavarga.Ju!.contributions
    const v = off.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.vishwa
    ju[0]!.vishwa = { lo: v + 1, hi: v + 1 }
    expect(data(off, 'shodasavarga').rows.find((r) => r.graha === 'Ju')!.dayRange).toBe(false)
    expect(firstFailure(data(off, 'shodasavarga').checks)?.label).toBe('viśva day range')
    const order = structuredClone(charts.unknown)
    order.unknownTime!.vimshopakaDayRange!.shodasavarga.Ju!.contributions.reverse()
    expect(firstFailure(data(order, 'shodasavarga').checks)?.label).toBe('viśva day range')
    // a score range that disagrees with the engine's keys (a range where the score's key is not listed, or none where
    // it is), or grades that miss the record's grade or disagree with the grade's key
    const vr = new Set(charts.unknown.indeterminate ?? [])
    const listedP = d.rows.find((r) => vr.has(`vargas.vimshopaka.shodasavarga.${r.graha}`))!.graha
    const heldP = d.rows.find((r) => !vr.has(`vargas.vimshopaka.shodasavarga.${r.graha}`))!.graha
    const flat = structuredClone(charts.unknown)
    const fs = flat.unknownTime!.vimshopakaDayRange!.shodasavarga[listedP]!
    fs.score = { lo: fs.score.hi, hi: fs.score.hi }
    const wide = structuredClone(charts.unknown)
    const ws = wide.unknownTime!.vimshopakaDayRange!.shodasavarga[heldP]!
    ws.score = { lo: ws.score.lo - 1, hi: ws.score.hi }
    const graded = structuredClone(charts.unknown)
    graded.unknownTime!.vimshopakaDayRange!.shodasavarga[heldP]!.grades = ['notAuspicious']
    for (const [what, bad] of [
      ['flat', flat],
      ['wide', wide],
      ['graded', graded],
    ] as const) {
      const dd = data(bad, 'shodasavarga')
      expect(dd.rows.some((r) => !r.dayRange), what).toBe(true)
      expect(firstFailure(dd.checks)?.label, what).toBe('viśva day range')
    }
  })

  it('T-FAIL: a corrupted result renders the card withheld, naming the check and its numbers', () => {
    const bad = structuredClone(charts.ref)
    bad.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    const markup = html(createElement(Strata, { chart: bad, tabId: null, onOpen: () => undefined }))
    expect(markup).toContain('Instrument withheld')
    expect(markup).toContain('Jupiter&#x27;s points sum to')
    expect(markup).not.toContain('class="inst-mount"')
  })

  it('the inspector section: each score, grade and band, then the focus graha’s contributions and points; names and signs tagged', () => {
    const section = (chart: ChartResult, code: string, script: 'en' | 'hi' = 'en'): string =>
      renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { ...SETTINGS, display: display(script) },
          children: createElement(StrataSection, { chart, tabId: 'tab-1', section: 'vargas', selection: { kind: 'graha', code: code as PlanetId }, period: null }),
        }),
      )
    /** A row's value cell (its `<dd>`), by the row's name. */
    const dd = (markup: string, name: string): string => new RegExp(`<dt[^>]*>${name}</dt><dd>(.*?)</dd>`).exec(markup)?.[1] ?? ''
    const markup = section(charts.ref, 'Ju')
    const d = data(charts.ref, 'shodasavarga')
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    expect(markup).toContain(ju.nameLang ? `<dt lang="${ju.nameLang}">${ju.name}</dt>` : `<dt>${ju.name}</dt>`)
    expect(dd(markup, ju.name)).toBe(`<span class="num">${truncFixed(e.score, 2)}</span> Some good effects<span class="num">, band 2 of 4</span>`)
    expect(markup).toContain('aria-label="Jupiter: contributions in the Ṣoḍaśavarga"')
    for (const c of e.contributions) expect(markup).toContain(`viśva ${c.vishwa} × weight ${c.weight} / 20 = ${truncFixed(c.points, 3)}`)
    // the signs in the label mode's language
    const hi = section(charts.ref, 'Ju', 'hi')
    const dh = data(charts.ref, 'shodasavarga', 'hi')
    for (const c of dh.rows.find((r) => r.graha === 'Ju')!.cells) expect(hi).toContain(`<span lang="sa-Deva">${c.name}</span>`)
    // unknown time: the day's range where the score varies (VA2), its grades' words and bands where the grade does
    const open = section(charts.unknown, 'Mo')
    const du = data(charts.unknown, 'shodasavarga')
    for (const r of du.rows) {
      const cell = dd(open, r.name)
      if (!r.open) continue
      // titled as the strata's range (S9-VA review 2: the inspector's range had no title saying it is the day's), and
      // spoken over the birth day (S9 green-up: a screen reader, which reads no title, heard a bare range)
      const title = `Over the birth day: ${truncFixed(r.scoreDay!.lo, 2)} to ${truncFixed(r.scoreDay!.hi, 2)} (the birth time is unknown). ${gradeBandsTitle('bphs4')}`
      expect(cell.startsWith(`<span class="num" title="${title}">${truncFixed(r.scoreDay!.lo, 2)}–${truncFixed(r.scoreDay!.hi, 2)}<span class="visually-hidden"> over the birth day</span></span> `), cell.slice(0, 260)).toBe(true)
      const b = r.grades!.map((g) => gradeBand(du.grading, g)!.k)
      if (r.gradeOpen) expect(cell).toContain(`<span class="num">, bands ${b[0]}–${b[b.length - 1]} of 4</span>`)
      else expect(cell).toContain(`${scoreWordsOf(du, r).word}<span class="num">, band ${b[0]} of 4</span>`)
    }
    expect(du.rows.some((r) => r.open && !r.gradeOpen) && du.rows.some((r) => r.open && r.gradeOpen)).toBe(true)
    const mo = du.rows.find((r) => r.graha === 'Mo')!
    for (const c of mo.cells.filter((x) => x.open)) expect(open).toContain(`viśva ${c.day!.lo}–${c.day!.hi} over the birth day`)
    // under santhanam8 the day's grades are IAST names: each tagged on its own, the words joining them not
    const u = made.unknown
    const s8 = computeChart(u.input, { ...u.settings, vargas: { ...u.settings.vargas, vimshopaka: { ...u.settings.vargas.vimshopaka, grading: 'santhanam8' } } })
    const d8 = data(s8, 'shodasavarga')
    const spans8 = d8.rows.filter((r) => (r.grades?.length ?? 0) > 1)
    expect(spans8.length, 'some grade spans names under santhanam8').toBeGreaterThan(0)
    const m8 = section(s8, 'Mo')
    for (const r of spans8) {
      const names = r.grades!.map(gradeText)
      expect(names.every((x) => x.lang === 'sa'), r.graha).toBe(true)
      expect(dd(m8, r.name), r.graha).toContain(names.map((x, i) => `${listSep(i, names.length)}<span lang="sa-Latn">${x.text}</span>`).join(''))
    }
    // with no day range (an engine without VA2): undetermined where the score is listed, the grade plain where its own
    // key is not
    const none = structuredClone(charts.unknown)
    delete none.unknownTime!.vimshopakaDayRange
    const blank = section(none, 'Mo')
    const dn = data(none, 'shodasavarga')
    for (const r of dn.rows) {
      if (!r.open) continue
      const cell = dd(blank, r.name)
      expect(cell).toMatch(/^<span class="vy" title="The birth time is unknown[^"]*">undetermined<\/span>/)
      if (r.gradeOpen) expect(cell).not.toMatch(/band \d/)
      else expect(cell).toContain(`${scoreWordsOf(dn, r).word}<span class="num">, band ${gradeBand(dn.grading, r.grade)!.k} of 4</span>`)
    }
    expect(blank).toContain('viśva undetermined')
  })
})
