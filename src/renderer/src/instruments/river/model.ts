/**
 * The Bhāva River's model (T1-02; INSTRUMENTS-PORT §6.10; docs/spec/redesign/IN-river.md): pure functions from the
 * engine's daśā tree, its bhāva link table (DA1), the lord relation (DA4) and the gocara spans (GO1–GO3) to what the
 * river states, in the page's one vocabulary (R-P). Nothing here decides a link: a lord's tier and reason are the
 * engine's flags read in a fixed order, the relation strip's glyph is DA4's count grouped as BPHS ch. 52–60 group it, and
 * every date is the engine's instant formatted (D24).
 */
import { lordRelation } from '@shared/astro/houseFrom'
import { formatTruncated } from '@shared/format'
import type { BhavaLinkLord, BhavaLinks, BhavaLinkX, ChartResult, DashaBoundaryEnvelope, DashaPeriod, DashaSystem, DashaTree, DoubleTransitSpans, GocaraAspectSpans, PlanetId, SignSpan, TransitSignSpans, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { COUNT_NAMES } from '../../model/dasha'
import { settingPointer } from '../../model/gochara'
import { candidateInput, seedSpan, treeSeed, type DashaCandidateRow } from '../../model/dashaCandidates'
import type { Selection } from '../../model/interaction'
import { pointName, type LabelMode } from '../../model/names'
import { GRAHA_ORDER_TITLE, grahaOrder } from '../bhavesha/model'
import { checkVimshottari, fail, pass, type CheckResult } from '../kit/checks'
import { MIDLINE_ENTER_PX, MIDLINE_EXIT_PX } from '../kit/lanes'
import { leftOutRungs } from '../kit/leftOut'
import { pendingText } from '../kit/pending'
import type { TimeWindow } from '../kit/bus'
import type { RuleTag } from '../kit/rule'
import { instantRangeSaid, type NoonInstant } from '../kit/format'
import { jdToMs, msToJd } from '../../model/time'

export const RIVER_ID = 'river'
export type Segment = 'periods' | 'bhava'

/**
 * What the River asks the engine with (C165; IN-river §4): the chart's input and its own settings, except under an
 * unknown time, which DA1, DA2 and DA3 refuse, and GO3 where the Moon's sign changes on the birth date: there the picked
 * seed's birth with its time known (`candidateInput(natal, row.at)`), as every other seed's chart is computed. The
 * working moment's seed is the one whose chart (the tab's own) has the unknown time; its PD row reads the tree's own
 * loader, not DA3 at this input (C172(a); IN-river §11.1).
 */
export type RiverAsk = Pick<ChartResult, 'input' | 'settings'>
export function riverAsk(chart: ChartResult, natal: ChartResult, row: DashaCandidateRow | null): RiverAsk {
  return chart.input.timeKnown === false && row ? { input: candidateInput(natal, row.at), settings: chart.settings } : chart
}

/**
 * The series' names, as the pending state and the spoken list say them (`<label>: computing`); a gocara lane's is its
 * graha's name in the label mode (`laneLabel`), as the rest of the river names it.
 */
export const LABEL = {
  links: 'Link bodies',
  pd: 'Pratyantardaśā row',
  stack: 'All three levels',
  bands: 'Caution bands',
  both: 'Double transit',
  card: 'Promise card',
  appl: 'Aṣṭottarī applicability',
} as const
/** A gocara lane's series name: `Guru in gocara`, `Jupiter in gocara` (`graha`, the graha named in the label mode). */
export const laneLabel = (graha: string): string => `${graha} in gocara`
export type RiverRef = 'lagna' | 'moon'
export const DEFAULT_X = 10
export const LEVELS = ['MD', 'AD', 'PD'] as const
export const LEVEL_IAST = ['Mahādaśā', 'Antardaśā', 'Pratyantardaśā'] as const
/** The narrowest window: one month (INSTRUMENTS T1-02 Zoom). */
export const MIN_SPAN_DAYS = 30.436875
/** `+` / `−` zoom by this factor about the window's middle. */
export const ZOOM_FACTOR = 2
/** What a key of the card does (IN-river §6): the boundary before or after the instant, zoom in or out, the next or last all-three span. */
export type RiverKeyAct = 'boundaryPrev' | 'boundaryNext' | 'zoomIn' | 'zoomOut' | 'stackNext' | 'stackLast'
/**
 * The card's own keys (`KeyboardEvent.key` values; IN-river §6), each with the keymap row that lists it (shell/keymap.ts,
 * the Bhāva River group): one table, which the card's key handler binds and the unit test reads against the keymap, so
 * no key the card handles goes unlisted. `=` is `+` without Shift.
 */
export const RIVER_KEYS: readonly { keys: readonly string[]; act: RiverKeyAct; id: 'river.boundary' | 'river.zoom' | 'river.allThree' }[] = [
  { keys: ['['], act: 'boundaryPrev', id: 'river.boundary' },
  { keys: [']'], act: 'boundaryNext', id: 'river.boundary' },
  { keys: ['+', '='], act: 'zoomIn', id: 'river.zoom' },
  { keys: ['-'], act: 'zoomOut', id: 'river.zoom' },
  { keys: ['a'], act: 'stackNext', id: 'river.allThree' },
  { keys: ['A'], act: 'stackLast', id: 'river.allThree' },
]
/** The default window's margin on each side of the running MD (2 % of its length). */
export const FIT_MARGIN = 0.02
/** A row draws its labels from this median segment width, and keeps them down to the second figure (A1 hysteresis). */
export const LABEL_ROW_PX = 24
export const LABEL_ROW_KEEP_PX = 22

/** The bhāva names (BPHS 11) and their glosses, R. Santhanam's translation of BPHS 11 (the X picker's titles). */
export const BHAVA_NAME = ['Tanu', 'Dhana', 'Sahaja', 'Sukha', 'Putra', 'Ari', 'Kalatra', 'Āyu', 'Dharma', 'Karma', 'Lābha', 'Vyaya'] as const
export const BHAVA_GLOSS = [
  'physique, appearance, nature',
  'wealth, grains, family',
  'valour, servants, brothers',
  'conveyances, mother, lands, house',
  'learning, knowledge, progeny',
  'maternal uncle, enemies, ulcers',
  'wife, travel, trade',
  'longevity, battle, forts',
  'fortune, religion, pilgrimage',
  'royalty, profession, honour, father',
  'income, gains',
  'expenditure',
] as const
export const BHAVA_GLOSS_SOURCE = 'BPHS 11, R. Santhanam tr.'

export function isRef(v: unknown): v is RiverRef {
  return v === 'lagna' || v === 'moon'
}
export function isSegment(v: unknown): v is Segment {
  return v === 'periods' || v === 'bhava'
}
export const refName = (r: RiverRef): string => (r === 'lagna' ? 'Lagna' : 'Candra')
/** The reference after `from` in a title: `the Lagna`, `Candra` (a proper name takes no article). */
export const refFrom = (r: RiverRef): string => (r === 'lagna' ? 'the Lagna' : 'Candra')
/** The tab's X (1 … 12; the default 10 for a missing or malformed one). */
export function riverX(v: { x?: number }): number {
  return v.x !== undefined && Number.isFinite(v.x) && v.x >= 1 && v.x < 13 ? Math.trunc(v.x) : DEFAULT_X
}
/** The tab's reference: Candra wherever the Lagna is not computed (a polar birth), else the tab's (Lagna by default). */
export function riverRef(lagnaComputed: boolean, v: { reference?: string }): RiverRef {
  return !lagnaComputed ? 'moon' : isRef(v.reference) ? v.reference : 'lagna'
}

/**
 * Why X cannot be counted from the Lagna, or null: `unknown`, the tab's birth time is unknown (INSTRUMENTS T-STATE: no
 * Lagna, no bhāva; R-K: a time-dependent fact is never guessed, and a picked seed's birth is one moment of a span the
 * Lagna sweeps through), else `polar`, the Lagna is not computed this close to the pole. `chart` is the tree's (a picked
 * seed's birth under an unknown time), `natal` the tab's.
 */
export function lagnaOff(chart: { sensitivity?: { lagnaComputed?: boolean } | null }, natal: { input: { timeKnown?: boolean } }): 'unknown' | 'polar' | null {
  if (natal.input.timeKnown === false) return 'unknown'
  return chart.sensitivity?.lagnaComputed === false ? 'polar' : null
}

/**
 * The card's note and its title where Ref is forced to Candra (`lagnaOff`), as the Ref control and the spoken list say
 * it. An unknown time: a picked seed holds the Moon to its nakṣatra (which can cross a sign), never the Lagna. A polar
 * birth: the engine computes the Lagna but not its stability windows, so the title is the engine's own
 * `SENSITIVITY_LAGNA_POLAR` message (W4; `polar`, null without one: the same words).
 */
export const FORCED_UNKNOWN = {
  note: 'Candra: the birth time is unknown, so there is no Lagna',
  title: 'X is counted from Candra: the birth time is unknown, so there is no Lagna (a picked seed holds the Moon to its nakṣatra, never the Lagna)',
} as const
export const POLAR_NOTE = 'Candra: the Lagna can move backwards or jump this close to the pole'
/** The engine's polar words (`SENSITIVITY_LAGNA_POLAR`, `polar`), or the same words where the chart carries none. */
export const polarWords = (polar: string | null): string => polar ?? 'The Lagna can move backwards or jump this close to the pole'
export function forcedRef(off: 'unknown' | 'polar', polar: string | null): { note: string; title: string } {
  if (off === 'unknown') return FORCED_UNKNOWN
  return { note: POLAR_NOTE, title: `X is counted from Candra. ${polarWords(polar)}` }
}

/**
 * The grahas whose sign a picked seed's span leaves open (unknown-time UT-6.4: its `bodies.<P>.sign` keys; the birth
 * day's keys where the seed carries none, which hold them): a link of any of them, and X itself when the Moon is one,
 * can change with the birth time inside the span, so the river draws its links dotted (R-K).
 */
export function openSigns(keys: readonly string[]): PlanetId[] {
  return PLANET_IDS.filter((g) => keys.includes(`bodies.${g}.sign`))
}

/**
 * What the birth time leaves open (W8: a fact is marked where it varies, never where it cannot): `ref`, the sign X is
 * counted from (then X itself, and every link, can change); `signs`, the grahas whose own sign can change (an unknown
 * time: `openSigns` over the picked seed's span; a known time: the Moon when its sign is not stable within ±U, the one
 * graha sign the engine's sensitivity facts test).
 */
export interface OpenFacts {
  ref: boolean
  signs: readonly PlanetId[]
}
export const NOTHING_OPEN: OpenFacts = Object.freeze({ ref: false, signs: [] })

/**
 * Whether a lord's link to X can change over what `o` leaves open, read from DA1's flags and the signs each one reads:
 * `rules` and the rail read X's sign only; `occupies` and `aspects` the lord's own sign; `conjunctLx`, `aspectsLx` and
 * `nodeWithLord` the lord's sign and L_X's. So a link is open when the lord's sign is, or when L_X's sign is and the
 * link shown can turn on a flag that reads it: every link but `rules`, `occupies` (not by `nodeWithLord`) and a graha's
 * `aspects` (they come first in the reasons' order, `linkOf`, and only a node can turn solid by L_X). When X itself is
 * open, the link is read at each of the span's other instants (`riverOpen` reads, given as `at`): open where one of
 * them gives another link (tier, reason, rail or its qualifier; IN-river §8), and open while they are not to be had.
 */
export function linkOpen(house: BhavaLinkX, g: PlanetId, o: OpenFacts, at: readonly BhavaLinkX[] | null = null): boolean {
  if (o.ref) return at === null || at.some((e) => !sameLink(linkFor(e, g), linkFor(house, g)))
  if (o.signs.includes(g)) return true
  if (!o.signs.includes(house.lord)) return false
  const l = linkFor(house, g)
  const node = g === 'Ra' || g === 'Ke'
  return !(l.why === 'rules' || (l.why === 'occupies' && !l.nodeWithLord) || (l.why === 'aspects' && !node))
}

/** Two links drawn and said alike: tier, reason, rail and its qualifier, and the facts its words read. */
function sameLink(a: Link, b: Link): boolean {
  return a.tier === b.tier && a.why === b.why && a.nodeWithLord === b.nodeWithLord && a.rail === b.rail && a.qual === b.qual && a.occupies === b.occupies && a.rules === b.rules
}

/** Whether the AD lord's place from the MD lord's (the relation strip, DA4) can change: either lord's sign is open. */
export function relationOpen(mdKey: PlanetId, adKey: PlanetId, o: OpenFacts): boolean {
  return o.signs.includes(mdKey) || o.signs.includes(adKey)
}

/**
 * What the birth time leaves open for the river, from the engine's facts (W8): `open` (`OpenFacts`); `occ`, the D1 signs
 * whose occupants can change; `varga(K, P)`, whether P's sign in varga K can (`As`: the varga's Lagna); `span`, the span
 * the birth can fall in (JD UT; null for an exact time). An unknown time (R-K): the picked seed's span (`row`), its
 * UT-6.4 keys (`keys`; the day's where the seed carries none, which hold them): the grahas whose sign they leave open
 * (`openSigns`), X itself when the Moon is one (Ref is Candra), `vargas.D1.occupants.<s>` and `vargas.<K>.<P>.sign`. A
 * known time: the engine's sensitivity within ±U: X when the reference's sign is not stable; a graha's sign where its
 * D1 `vargaCells` entry has a change (the Moon's also its `moonSign` fact), the signs those changes pass through; a
 * varga's Lagna by its `lagna` fact, a graha's varga sign by its cell.
 */
export interface RiverOpen {
  /** The birth time is unknown: what is open is the seed's UT-6.4 keys (`keys`), else the engine's sensitivity within ±U. */
  unknown: boolean
  row: DashaCandidateRow | null
  keys: readonly string[]
  open: OpenFacts
  occ: readonly number[]
  varga: (k: VargaKey, p: PlanetId | 'As') => boolean
  span: { start: number; end: number } | null
  /**
   * The instants (JD UT) besides the birth at which the card reads DA1 (IN-river §4, §8), for the rows that read the D1
   * signs (dṛṣṭi, SAV) and, while X itself is open, for each link and the lord and holds rows too. An unknown time: 2 s
   * inside each end of the seed's span where a graha's sign is open in it, and where X is open only while the Moon's is
   * the one sign open (each end then holds one of X's two signs; with another graha's open too the ends do not hold
   * every combination, and everything is open). A known time: one instant (the middle) of each stretch of ±U between
   * the changes of the D1 Lagna's, the Moon's or a graha's D1 sign other than the birth's own, so every combination of
   * the D1 signs the window holds is read.
   */
  reads: readonly number[]
}
export function riverOpen(chart: ChartResult, natal: ChartResult, ref: RiverRef): RiverOpen {
  if (lagnaOff(chart, natal) === 'unknown') {
    const row = treeSeed(natal, 'vimshottari', chart.dashas.vimshottari)?.row ?? null
    const keys = (row ? seedSpan(natal, row)?.facts.indeterminate : null) ?? natal.indeterminate ?? []
    const signs = openSigns(keys)
    const occ = Array.from({ length: 12 }, (_, s) => s).filter((s) => keys.includes(`vargas.D1.occupants.${s}`))
    const open = { ref: signs.includes('Mo'), signs }
    const span = row ? { ...row.c.utWindow } : null
    // every graha's sign changes at most once within a seed's span (under a day), so its two ends hold every combination
    // the drawn facts compare; with X open (the Moon's sign), only while the Moon's is the one sign open
    const e = 2 / 86400
    const reads = signs.length && span && (!open.ref || signs.every((g) => g === 'Mo')) ? [span.start + e, span.end - e] : []
    return { unknown: true, row, keys, open, occ, varga: (k, p) => keys.includes(`vargas.${k}.${p}.sign`), span, reads }
  }
  const sens = chart.sensitivity
  const lagnaOpen = (k: VargaKey): boolean => !!sens?.facts.some((q) => q.fact === 'lagna' && q.varga === k && q.status !== 'stable')
  const cells = sens?.vargaCells ?? []
  const cell = (k: VargaKey, p: PlanetId): boolean => cells.some((c) => c.varga === k && c.body === p && c.changes.length > 0)
  const moon = !!sens?.facts.some((q) => q.fact === 'moonSign' && q.status !== 'stable') || cell('D1', 'Mo')
  const signs = PLANET_IDS.filter((g) => (g === 'Mo' ? moon : cell('D1', g)))
  const occ = [...new Set(cells.filter((c) => c.varga === 'D1').flatMap((c) => c.changes.flatMap((q) => [q.from, q.to]).filter((v): v is number => v !== null)))].sort((a, b) => a - b)
  const u = sens?.uncertaintySec ?? 0
  const jd = chart.time.jdUt
  const open = { ref: ref === 'lagna' ? lagnaOpen('D1') : moon, signs }
  const span = u > 0 ? { start: jd - u / 86400, end: jd + u / 86400 } : null
  return { unknown: false, row: null, keys: [], open, occ, varga: (k, p) => (p === 'As' ? lagnaOpen(k) : cell(k, p)), span, reads: span ? stretchReads(sens, span, jd) : [] }
}

/**
 * The middle of each stretch of a known time's ±U between the changes of the D1 signs (the Lagna's `lagna` fact, the
 * Moon's `moonSign`, each graha's D1 `vargaCells` entry), except the stretch that holds the birth: none when nothing
 * changes. A D1 sign changes at most twelve times a day and U is at most 6 h, so the engine lists every change (it
 * leaves a list out only past sixteen).
 */
export function stretchReads(sens: ChartResult['sensitivity'], span: { start: number; end: number }, jd: number): number[] {
  if (!sens) return []
  const d1 = sens.facts.filter((q) => (q.fact === 'lagna' && q.varga === 'D1') || q.fact === 'moonSign').flatMap((q) => q.changes ?? [])
  const cells = (sens.vargaCells ?? []).filter((c) => c.varga === 'D1').flatMap((c) => c.changes)
  const cuts = [...new Set([...d1, ...cells].map((q) => jd + q.atMs / 86400000))].sort((a, b) => a - b)
  const edges = [span.start, ...cuts.filter((t) => t > span.start && t < span.end), span.end]
  const out: number[] = []
  for (let i = 1; i < edges.length; i++) {
    const [a, b] = [edges[i - 1]!, edges[i]!]
    // the birth's own stretch is the chart's (a change at the birth's own millisecond starts the stretch after it)
    if (!(a <= jd && jd < b)) out.push((a + b) / 2)
  }
  return out
}

/**
 * Which of the card's rows the birth time can change (W8: from the engine's facts, never from the grahas a row lists,
 * since an open graha that enters or leaves X's sign, or its dṛṣṭi on X, changes a listed value): `lord` when L_X's
 * sign is open, `holds` when X's occupants are (`occ`), `dṛṣṭi` when DA1 at one of the span's other instants (`reads`,
 * given as `at`) gives another full dṛṣṭi set (while a graha's sign is open and those are not to be had, open). When X
 * itself is open, each row by DA1 at those instants (IN-river §8): `lord` where the lord or its house differs, `holds`
 * where the occupants do, `dṛṣṭi` where the full dṛṣṭi set does; every row while they are not to be had.
 */
export interface CardOpen {
  lord: boolean
  holds: boolean
  drishti: boolean
}
export function cardOpen(house: BhavaLinkX, r: Pick<RiverOpen, 'open' | 'occ'>, at: readonly BhavaLinkX[] | null): CardOpen {
  const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((g, i) => g === b[i])
  if (r.open.ref) {
    if (at === null) return { lord: true, holds: true, drishti: true }
    const occ = [...house.occupants].sort()
    return {
      lord: at.some((e) => e.lord !== house.lord || e.lordHouse !== house.lordHouse),
      holds: at.some((e) => !same([...e.occupants].sort(), occ)),
      drishti: at.some((e) => !same(e.fullDrishti, house.fullDrishti)),
    }
  }
  return {
    lord: r.open.signs.includes(house.lord),
    holds: r.occ.includes(house.sign),
    drishti: r.open.signs.length > 0 && (at === null || at.some((e) => !same(e.fullDrishti, house.fullDrishti))),
  }
}

/**
 * Whether the card's SAV of X can change with the birth time (R-K, W16): under an unknown time the seed's key
 * `ashtakavarga.sav.<X's sign>`; under a known time DA1's SAV at another instant of ±U (`reads`, given as `at`; the
 * Lagna is one of the SAV's contributors, so a Lagna that changes sign moves it under Ref Candra too). While those are
 * not to be had and some D1 sign changes within ±U, open. X itself open (IN-river §8): by the reads likewise, each read
 * giving the SAV of X as X stands there (under an unknown time also each read's sign by its key), open while they are
 * not to be had or where there are none; X's sign changing leaves the SAV of X as it was where the two signs' SAVs are
 * equal. Beyond the polar rule (`polar`), open on the ground Cara's rows and a Lagna-seeded Viṃśottarī are (IN-river
 * §8): the engine does not compute the Lagna's stability there.
 */
export function savOpen(house: BhavaLinkX, r: Pick<RiverOpen, 'unknown' | 'open' | 'keys' | 'reads'>, at: readonly BhavaLinkX[] | null, polar = false): boolean {
  if (polar) return true
  const keyOpen = (sign: number): boolean => r.unknown && r.keys.includes(`ashtakavarga.sav.${sign}`)
  if (r.open.ref) return !r.reads.length || at === null || keyOpen(house.sign) || at.some((e) => e.sav !== house.sav || keyOpen(e.sign))
  if (r.unknown) return keyOpen(house.sign)
  if (!r.reads.length) return false
  return at === null || at.some((e) => e.sav !== house.sav)
}

/**
 * Whether the matter-varga row can change (`varies`): the reference's sign in the varga (its Lagna, or the Moon's) or
 * its lord's. The D1 X does not enter it (the engine counts X in the varga from the varga's own sign of the reference,
 * engine/bhavaLinks.ts `matterVarga`), so X itself open leaves it as the varga's signs leave it (IN-river §8).
 */
export function matterVargaOpen(mv: NonNullable<BhavaLinkX['matterVarga']>, ref: RiverRef, r: Pick<RiverOpen, 'varga'>): boolean {
  return r.varga(mv.varga, ref === 'moon' ? 'Mo' : 'As') || r.varga(mv.varga, mv.lord)
}

/**
 * Why the river draws links dotted, in words (`within`: where the birth can fall, `the picked seed's span` or
 * `the birth-time window`, or with its clock): X itself when the reference's sign is open, else the grahas whose sign
 * is open and the links that read it. Null: nothing is open.
 */
export function openWhy(o: OpenFacts, ref: RiverRef, within: string, mode: LabelMode): string | null {
  // the reference named as the sentence counts from it (`refFrom`), one name in every label mode
  if (o.ref) return `${refFrom(ref)} changes sign within ${within}, so X from ${refFrom(ref)} changes with the birth time`
  if (!o.signs.length) return null
  const many = o.signs.length > 1
  return `${o.signs.map((g) => pointName(g, mode)).join(', ')} ${many ? 'change' : 'changes'} sign within ${within}, so the links that read ${many ? 'their signs' : 'its sign'} change with the birth time`
}

/**
 * What an opt-in row's arrow says where it selects nothing (IN-river §6), never silence: ← → past the row's first or
 * last period in the words the Viṃśottarī rows' step says (views/Dashas.tsx `step`), ↑ ↓ past the first or last row;
 * `row`, the row the key reached where it holds no period at the instant the key reads (`Aṣṭottarī AD`).
 */
export function rowArrowMiss(key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight', row: string | null = null): string {
  if (row !== null) return rowNoPeriod(row)
  if (key === 'ArrowLeft') return 'No earlier period at this level'
  if (key === 'ArrowRight') return 'No later period at this level'
  return key === 'ArrowUp' ? 'No row above' : 'No row below'
}

/**
 * What a row says where it holds no period at the instant a key reads (`row`, its name: `Aṣṭottarī AD`): an arrow that
 * reached it (`rowArrowMiss`), and Enter or Space on it (IN-river §6: said, never silence; before the birth's first
 * period, after a shorter system's tree ends).
 */
export function rowNoPeriod(row: string): string {
  return `The ${row} row has no period at this instant`
}

/**
 * Where the river's roving focus goes after a commit (IN-river §6), read from the page and never from focus events,
 * which a window without the system focus does not fire (the e2e harness's quiet window): `onKey` the row field that
 * holds the focus (null: none does), `cur` the roving row's key, `moved` the roving row or the rows drawn changed since
 * the last commit, `held` a row field held the focus at the last commit or when a key last reached the river,
 * `heldGone` that field has left the page, `onPage` the focus is on the page itself (`<body>`). The roving row when a
 * focused row field is not the roving row after a change (↑ ↓ move the focus object's level), or when the drawing took
 * away the field that held the focus (its row gone to its midline) and the focus fell to the page; else null, so the
 * focus stays where it is, on another control included.
 */
export function rowFocusTo(s: { onKey: string | null; cur: string; moved: boolean; held: boolean; heldGone: boolean; onPage: boolean }): string | null {
  if (s.cur === '') return null
  if (s.onKey !== null) return s.moved && s.onKey !== s.cur ? s.cur : null
  return s.held && s.heldGone && s.onPage ? s.cur : null
}

/**
 * The Viṃśottarī row that stands for a selected period (its roving row): its own level's (MD, AD, PD), and the PD row for
 * a period deeper than the rows draw (↓ from the PD row selects a sūkṣmadaśā, a level the river does not draw); null for any
 * other system's period.
 */
export function vimRowOf(sel: { system: string; level: number } | null): 0 | 1 | 2 | null {
  return sel && sel.system === 'vimshottari' && sel.level >= 1 ? ((Math.min(sel.level, 3) - 1) as 0 | 1 | 2) : null
}

/**
 * The bhāva focus of X (the card's title, the X picker; INSTRUMENTS T1-02 Companion): house X counted from the
 * reference, in the chart that counts from it, its lagna sign 1-based as the selection model reads it (model/interaction
 * `Selection`, `signOfHouse`; `lagna` and `moon` are the chart's 0-based signs). From the Lagna the D1 bhāva (`ov-D1`);
 * from Candra the Candra lagna chart's house (`ov-moon`), counted from the Moon's sign, never the Lagna's: under an
 * unknown time a picked seed's Lagna is a guess (R-K), so Ref is Candra and the focus is X's sign from the Moon.
 */
export function xFocus(ref: RiverRef, x: number, signs: { lagna: number; moon: number }): Extract<Selection, { kind: 'house' }> {
  return ref === 'lagna' ? { kind: 'house', h: x, chartId: 'ov-D1', lagnaSign: signs.lagna + 1 } : { kind: 'house', h: x, chartId: 'ov-moon', lagnaSign: signs.moon + 1 }
}

/** `1st`, `2nd`, `3rd`, `4th` … `11th`, `12th`. */
export function ord(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/**
 * The promise card's holds row's grahas (IN-river §3, §8): DA1's, by longitude; under an unknown time in graha order,
 * with the basis its title states (SCOPE C80: a degree order the day can reverse is not a birth fact).
 */
export function holdsOrder(occupants: readonly PlanetId[], timeUnknown: boolean): { gs: readonly PlanetId[]; basis: string | null } {
  return timeUnknown ? { gs: grahaOrder(occupants), basis: occupants.length > 1 ? GRAHA_ORDER_TITLE : null } : { gs: occupants, basis: null }
}

/** The promise card's holds row after its list (IN-river §3): its number agrees with the occupants' (`n`, one or more). */
export function holdsWords(n: number, x: number): string {
  return n === 1 ? `its periods are drawn solid (it occupies ${x})` : `their periods are drawn solid (they occupy ${x})`
}

/**
 * The promise card's matter-varga row title (IN-river §3): X counted in the varga from the reference there, and its
 * lord's house counted from the same (the engine's `house`, from `refSign`), so no ordinal stands without its anchor.
 * The varga is named in the words, not as a `D10:` head: the spoken line puts the row's key before its title.
 */
export function matterVargaTitle(mv: Pick<NonNullable<BhavaLinkX['matterVarga']>, 'varga' | 'house' | 'source'>, x: number, ref: RiverRef, lord: string): string {
  return `The ${ord(x)} from ${refFrom(ref)} in ${mv.varga}; its lord ${lord} stands there in the ${ord(mv.house)} from ${refFrom(ref)} (${mv.source})`
}
/** The same row while the birth-time span leaves the varga's signs open (`matterVargaOpen`): what changes, its anchor named. */
export function matterVargaOpenWhat(varga: string, x: number, ref: RiverRef): string {
  return `The ${ord(x)} from ${refFrom(ref)} in ${varga}, or where its lord stands there,`
}

// ---------------------------------------------------------------------------------------------- the link (DA1)

export type Tier = 'solid' | 'tint' | null
export type Why = 'rules' | 'occupies' | 'aspects' | 'conjunctLx' | 'aspectsLx'

/** The rail's qualifier (ruling C5; IR-DA §5): an 8th lord BPHS 34.2–7 excepts, or a lordship alone that is disputed. */
export type Qual = 'excepted' | 'disputed'

/** A lord's link to X as the river draws it: the tier of its body, the first reason in force, the rail and its qualifier. */
export interface Link {
  tier: Tier
  why: Why | null
  /** A node with the lord of X, counted as occupying (BPHS 34.16). */
  nodeWithLord: boolean
  rail: 6 | 8 | 12 | null
  /** The `dusthana` reason's `qualifier` (null: none, or no rail): the rail drawn qualified and said so (C5). */
  qual: Qual | null
  /**
   * The entry's `occupies` (the lord in X's sign itself, never a node with its lord): a `disputed` rail is step 3's,
   * the lord in X, with it, and lordship alone without it (rulings C31, C54; IR-DA §5).
   */
  occupies: boolean
  /** The entry's `rules`: a `disputed` rail in X is the bhāva's own lord's with it, the lord of its 5th or 9th without (C54). */
  rules: boolean
}

export const NO_LINK: Link = Object.freeze({ tier: null, why: null, nodeWithLord: false, rail: null, qual: null, occupies: false, rules: false })

/** The entry's facts a rail's qualifier words read (C54): the qualifier, `occupies`, `rules` and the rail's k. */
export type QualFacts = Pick<Link, 'qual' | 'occupies' | 'rules' | 'rail'>

/**
 * The qualifier in words (rulings C31 and C54, IR-DA §5): after the rail's sentence in every title, the spoken list and
 * Copy as text; the book that names the graha, never a developer id. `excepted (BPHS 34.2–7)`; a `disputed` rail by the
 * entry's `occupies` and `rules`: `disputed (PD 15.1 against PD 15.5)` with both (the bhāva's own lord in it), `disputed
 * (BPHS 34.2–7 against PD 15.5)` with `occupies` alone (the lord of its 5th or 9th in it), `disputed (lordship alone)`
 * without `occupies`.
 */
export function qualWords(qual: Qual, occupies: boolean, rules: boolean): string {
  if (qual === 'excepted') return 'excepted (BPHS 34.2–7)'
  if (!occupies) return 'disputed (lordship alone)'
  return rules ? 'disputed (PD 15.1 against PD 15.5)' : 'disputed (BPHS 34.2–7 against PD 15.5)'
}

/**
 * The reading behind a `disputed` rail in words (rulings C31 and C54, IR-DA §5's four sentences), by the entry's
 * `occupies` and `rules` and the rail's k alone, each sentence reporting what a book says under its citation: the titles
 * of the rail, its ring, the segment, the tree's Link cell and the inspector's Link row carry it after the rail's words.
 * Null for any other rail (`disputed` never has k = 8).
 */
export function qualReading(l: QualFacts): string | null {
  if (l.qual !== 'disputed') return null
  if (l.occupies && l.rules) return 'PD 15.1 names a bhāva’s own lord in that bhāva for its good results if the bhāva is free from malefics’ association and aspect, says the same of a malefic that owns the bhāva, and asks that the planet be neither in depression, eclipsed nor in an inimical sign; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is the bhāva’s own lord, in it, and rules the 6th or 12th counted from it.'
  if (l.occupies) return 'BPHS 34.2–7 says the lord of a koṇa (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and makes the 12th lord’s effects depend on its association; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is in the bhāva and, counted from it, rules both its 5th or 9th and its 6th or 12th.'
  if (l.rail === 6) return 'BPHS 34.2–7 says the lord of a koṇa (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and this graha is both, counted from the bhāva; BPHS 34’s lines for each Lagna differ, so the rail shows the lordship alone.'
  if (l.rail === 12) return 'BPHS 34.2–7 makes the 12th lord’s effects depend on its association; the rail shows the lordship alone.'
  return null
}

/** A title that adds the disputed rail's reading after its words (C31, C54), or the words alone. */
export function withReading(words: string, l: QualFacts): string {
  const r = qualReading(l)
  return r ? `${words}. ${r}` : words
}

/** The legend's key for a qualifier, which stands for every such rail at X: the `disputed` key names its three words (C54). */
export function qualKeyTitle(qual: Qual): string {
  if (qual === 'excepted') return `A ring at the rail’s start: ${qualWords('excepted', false, false)}`
  return `A ring at the rail’s start: ${qualWords('disputed', true, true)} where the lord of X is in it, ${qualWords('disputed', true, false)} where the lord of its 5th or 9th is, ${qualWords('disputed', false, false)} where the lord is not in X`
}

/**
 * The engine's flags read in the order the river states them: solid when the lord rules X, occupies it or is a node
 * with its lord; tint when it aspects X, is with its lord or aspects its lord; the reason is the first flag in force in
 * that order (`rules` › `occupies` › `aspects` › `conjunctLx` › `aspectsLx`); the rail is `rulesDusthanaFromX`, its
 * qualifier the `dusthana` reason's `qualifier` and its reading the entry's `occupies` (the engine's fields; its `source`
 * is never parsed, C5, C31).
 */
export function linkOf(lk: BhavaLinkLord | undefined): Link {
  if (!lk) return NO_LINK
  const occ = lk.occupies || lk.nodeWithLord
  const tier: Tier = lk.rules || occ ? 'solid' : lk.aspects || lk.conjunctLx || lk.aspectsLx ? 'tint' : null
  const why: Why | null = lk.rules ? 'rules' : occ ? 'occupies' : lk.aspects ? 'aspects' : lk.conjunctLx ? 'conjunctLx' : lk.aspectsLx ? 'aspectsLx' : null
  const d = lk.reasons.find((r) => r.kind === 'dusthana')
  const qual = lk.rulesDusthanaFromX !== null && d?.kind === 'dusthana' ? d.qualifier : null
  return { tier, why, nodeWithLord: lk.nodeWithLord && !lk.rules && !lk.occupies, rail: lk.rulesDusthanaFromX, qual, occupies: lk.occupies, rules: lk.rules }
}

export function linkFor(house: BhavaLinkX, g: PlanetId): Link {
  return linkOf(house.lords[g])
}

/** The legend's word for a reason (the tree's Link column and the inspector): `rules`, `with L10`, … or `—`. */
export function linkWord(l: Link, x: number): string {
  if (!l.why) return '—'
  if (l.nodeWithLord) return `node with L${x}`
  if (l.why === 'conjunctLx') return `with L${x}`
  if (l.why === 'aspectsLx') return `aspects L${x}`
  return l.why
}

/** The rail written short (R-P): `L8 from 10`, the lord of the 8th from X; never a bare ordinal after a graha or a verb. */
export function railNote(rail: number, x: number): string {
  return `L${rail} from ${x}`
}
export const RAIL_RE = /^L(6|8|12) from (1[0-2]|[1-9])$/

/**
 * The Link cell: the word, then the rail's lordship when the rail is on, after a middle dot (`with L10 · L6 from 10`:
 * a bare space read `rules L8 from 10` as one phrase, `with L10 L6 from 10` as two lords); a lord with no link whose
 * rail is on, the rail alone (`L8 from 7`; W15: a value never starts with `—` followed by words).
 */
export function linkCell(l: Link, x: number): string {
  if (!l.rail) return linkWord(l, x)
  return l.why ? `${linkWord(l, x)} · ${railNote(l.rail, x)}` : railNote(l.rail, x)
}

/** A period's Link cell as the tree and the inspector write it (`periodLink`). */
export interface PeriodLink {
  text: string
  say: string
  /** The disputed rail's reading (C31, C54, `qualReading`), which its title adds after `say`; null for any other link. */
  reading: string | null
  open: boolean
  qual: Qual | null
  /** The entry's `occupies` and `rules` (C54): the qualifier's words read them. */
  occupies: boolean
  rules: boolean
}

/**
 * What an opt-in period's Link row reads beyond DA1's row for X (ruling C45, IN-river §11.3): DA1's whole table (a Cara
 * period reads its sign's row), the signs whose occupants the birth time leaves open, whether every Cara period varies
 * (`charaVaries`), and a graha's name in the label mode (the sentence names the graha a period reads).
 */
export interface OptLinkFacts {
  links: BhavaLinks
  occ: readonly number[]
  caraVaries: boolean
  name: (g: PlanetId) => string
}

/** A period ended before birth: the river draws no link body there. */
const BEFORE_BIRTH: PeriodLink = Object.freeze({ text: 'before birth', say: 'ended before birth: no link is drawn', reading: null, open: false, qual: null, occupies: false, rules: false })

/**
 * A period's Link cell and its sentence (the tree's `Link to X` column and the period inspector's Link rows read the
 * river's own words): `before birth` for a period that ended before birth (the river draws no link body there); `open`
 * where the river draws its link dotted (`linkOpen`, DA1 at the span's other instants given as `at`). An opt-in
 * system's period (ruling C45: a period the river draws leads to its link) reads as its row draws it (`optLink`,
 * `optOpen`), its sentence naming the graha it reads (`her graha Venus rules 10`; a Cara period's `charaSay`), given
 * `opt`; without it, or for a period the river cannot read, none.
 */
export function periodLink(house: BhavaLinkX, x: number, p: Pick<DashaPeriod, 'system' | 'key' | 'endJdUt' | 'planet'>, jdBirth: number, o: OpenFacts = NOTHING_OPEN, opt: OptLinkFacts | null = null, at: readonly BhavaLinkX[] | null = null): PeriodLink | null {
  if (p.system === 'vimshottari') {
    if (!isPlanet(p.key)) return null
    if (p.endJdUt <= jdBirth) return BEFORE_BIRTH
    const l = linkFor(house, p.key)
    return { text: linkCell(l, x), say: linkSay(l, x), reading: qualReading(l), open: linkOpen(house, p.key, o, at), qual: l.qual, occupies: l.occupies, rules: l.rules }
  }
  if (!opt || !(OPT_SYSTEMS as readonly string[]).includes(p.system)) return null
  const r = optReads(p)
  if (!r) return null
  if (p.endJdUt <= jdBirth) return BEFORE_BIRTH
  const l = optLink(house, opt.links, r)
  const say = r.sign !== null ? charaSay(house, opt.links, r.sign, x, opt.name) : `${p.system === 'yogini' ? 'her graha ' : ''}${opt.name(r.g!)} ${linkSay(l, x)}`
  const open = (p.system === 'chara' && opt.caraVaries) || optOpen(house, opt.links, r, o, opt.occ, at)
  return { text: linkCell(l, x), say, reading: qualReading(l), open, qual: l.qual, occupies: l.occupies, rules: l.rules }
}

/** A lord's link in a sentence: `is with the lord of 10 and also rules the 6th from 10`, the rail's qualifier after it (C5). */
export function linkSay(l: Link, x: number): string {
  let s: string
  if (l.nodeWithLord) s = `is with the lord of ${x}, counted as occupying`
  else if (l.why === 'rules') s = `rules ${x}`
  else if (l.why === 'occupies') s = `occupies ${x}`
  else if (l.why === 'aspects') s = `aspects ${x}`
  else if (l.why === 'conjunctLx') s = `is with the lord of ${x}`
  else if (l.why === 'aspectsLx') s = `aspects the lord of ${x}`
  else s = `has no link to ${x}`
  return l.rail ? `${s} and ${railSay(l.rail, x, l)}` : s
}
/** The rail in a sentence: `also rules the 8th from 10`, then `, excepted (BPHS 34.2–7)` or `, disputed (…)` (C31, C54). */
export function railSay(rail: number, x: number, q: Pick<QualFacts, 'qual' | 'occupies' | 'rules'> = NO_LINK): string {
  return `also rules the ${ord(rail)} from ${x}${q.qual ? `, ${qualWords(q.qual, q.occupies, q.rules)}` : ''}`
}

/** The rail qualifiers among X's lords (C5), in a fixed order: the legend keys one ring for each it holds. */
export function qualsAt(house: BhavaLinkX | null): Qual[] {
  if (!house) return []
  const qs = new Set(PLANET_IDS.map((g) => linkFor(house, g).qual))
  return (['excepted', 'disputed'] as const).filter((q) => qs.has(q))
}

/**
 * The control row's legend, longest first (fitted by width, never an ellipsis): the solid, tint and rail keys. The rail
 * key is the river's own notation at every rung, each lordship its own identifier (`L6/L8/L12 from 10`, R-P): written
 * `L6/8/12`, the shared numerals rule kept only the figure joined to the `L` in Latin digits (`L6/८/१२ from १०`, display
 * §4.4; IN-river §3); the tint key names the reasons in force at X once the long forms do not fit.
 */
export function legendLadder(house: BhavaLinkX | null, x: number): [string, string, string][] {
  const whys = new Set<Why>()
  if (house) for (const g of PLANET_IDS) {
    const w = linkFor(house, g).why
    if (w) whys.add(w)
  }
  const lx = whys.has('conjunctLx') && whys.has('aspectsLx') ? `with or aspects L${x}` : whys.has('conjunctLx') ? `with L${x}` : whys.has('aspectsLx') ? `aspects L${x}` : ''
  const tin = [whys.has('aspects') ? `aspects ${x}` : '', lx].filter(Boolean).join(', ') || `aspects ${x}, with or aspects L${x}`
  const tin2 = whys.has('aspects') && whys.has('aspectsLx') ? [`aspects ${x} or L${x}`, whys.has('conjunctLx') ? `with L${x}` : ''].filter(Boolean).join(', ') : tin
  const rk = `L6/L8/L12 from ${x}`
  return [
    [`rules or occupies ${x}`, `aspects ${x} · with L${x} · aspects L${x}`, rk],
    [`rules or occupies ${x}`, `aspects ${x} · with or aspects L${x}`, rk],
    [`rules, occupies ${x}`, `aspects ${x}, with or aspects L${x}`, rk],
    [`rules, occupies ${x}`, tin, rk],
    [`rules or in ${x}`, tin2, rk],
  ]
}

/**
 * The legend's measures (dashas.css `.br-leg`): every key's swatch takes one 14 px slot (a qualifier's ring at its
 * start and the rail's dots after it), then 4 px, then its words, so the words of a column start at one x (a ring's
 * 6 px slot set `excepted` 8 px left of the rail key's words over it).
 */
export const LEG = { font: 12, sw: 14, gap: 4, col: 16 } as const

/**
 * The legend on two lines (IN-river §1): its columns, each a line over a line, each line the keys it holds (indices
 * into the keys: the solid, tint and rail keys, then the qualifiers). The solid key over the tint key, then the rail key
 * over the qualifier keys that qualify it: one under it, or both side by side, `excepted` then `disputed` LEG.col apart,
 * the rail key over the two (dashas.css `.br-leg.two.q2`).
 */
export function legendColumns(quals: number): number[][][] {
  return [
    [[0], [1]],
    quals ? [[2], Array.from({ length: quals }, (_, i) => 3 + i)] : [[2]],
  ]
}

/**
 * The legend the control row's room takes (IN-river §1): the first rung that fits on one line, else the first that fits
 * on two (`legendColumns`, LEG.col between the columns and between two keys on a line), else the last rung on two lines.
 * `measure` gives a word's width at LEG.font.
 */
export function legendFit(rungs: readonly (readonly string[])[], quals: readonly string[], room: number, measure: (s: string) => number): { keys: readonly string[]; two: boolean } {
  const widths = (t: readonly string[]): number[] => [...t, ...quals].map((w) => LEG.sw + LEG.gap + measure(w))
  const run = (k: readonly number[], keys: readonly number[]): number => keys.reduce((a, i) => a + k[i]!, 0) + (keys.length - 1) * LEG.col
  const one = (t: readonly string[]): number => {
    const k = widths(t)
    return run(k, k.map((_, i) => i))
  }
  const two = (t: readonly string[]): number => {
    const k = widths(t)
    const cols = legendColumns(quals.length)
    return cols.reduce((a, col) => a + Math.max(...col.map((line) => run(k, line))), 0) + (cols.length - 1) * LEG.col
  }
  const line = rungs.find((t) => one(t) <= room)
  if (line) return { keys: line, two: false }
  return { keys: rungs.find((t) => two(t) <= room) ?? rungs[rungs.length - 1]!, two: true }
}

// ---------------------------------------------------------------------------------------------- periods and windows

export type Level = 0 | 1 | 2

/** A period as the river draws it. */
export interface RPeriod {
  id: string
  p: DashaPeriod
  key: PlanetId
  lvl: Level
  s: number
  e: number
  /** The alternate fill (`--seg-b`): the period's index in its level is odd. */
  alt: boolean
  parent: RPeriod | null
}

const isPlanet = (k: unknown): k is PlanetId => typeof k === 'string' && (PLANET_IDS as readonly string[]).includes(k)

/** The id the river gives a period (the tree's own, model/dasha `periodId`, passed in). */
export type IdOf = (p: DashaPeriod) => string

/** The MD and AD levels of a Viṃśottarī tree (computed with the chart), each in time order. */
export function treeLevels(tree: DashaTree, idOf: IdOf): [RPeriod[], RPeriod[]] {
  const md: RPeriod[] = []
  const ad: RPeriod[] = []
  for (const m of tree.periods) {
    if (m.zeroLength || !isPlanet(m.key)) continue
    const rm: RPeriod = { id: idOf(m), p: m, key: m.key, lvl: 0, s: m.startJdUt, e: m.endJdUt, alt: md.length % 2 === 1, parent: null }
    md.push(rm)
    for (const a of m.children ?? []) {
      if (a.zeroLength || !isPlanet(a.key)) continue
      ad.push({ id: idOf(a), p: a, key: a.key, lvl: 1, s: a.startJdUt, e: a.endJdUt, alt: ad.length % 2 === 1, parent: rm })
    }
  }
  return [md, ad]
}

/**
 * The PDs of the given ADs (their children as the engine returned them), in time order. A PD's tone alternates within
 * its AD and starts on the other tone from its AD's (nine PDs to an AD), so neighbours across an AD boundary read apart
 * and a PD's tone never depends on which ADs are loaded.
 */
export function pdLevel(ads: readonly RPeriod[], kids: (ad: RPeriod) => readonly DashaPeriod[] | undefined, idOf: IdOf): RPeriod[] {
  const out: RPeriod[] = []
  for (const a of ads) {
    let i = 0
    for (const p of kids(a) ?? []) {
      if (p.zeroLength || !isPlanet(p.key)) continue
      out.push({ id: idOf(p), p, key: p.key, lvl: 2, s: p.startJdUt, e: p.endJdUt, alt: (i + (a.alt ? 1 : 0)) % 2 === 1, parent: a })
      i++
    }
  }
  return out
}

/** The periods of a level that meet the window [t0, t1). */
export function inWindow<P extends { s: number; e: number }>(level: readonly P[], w: TimeWindow): P[] {
  return level.filter((p) => p.e > w.start && p.s < w.end)
}

/** The whole tree's span: the first MD's start to the last MD's end. */
export function lifeSpan(md: readonly RPeriod[]): TimeWindow {
  return { start: md[0]?.s ?? 0, end: md[md.length - 1]?.e ?? 1 }
}

/** A window clamped to the tree: its span within [MIN_SPAN_DAYS, the tree's], its middle kept where the span allows. */
export function clampWindow(w: TimeWindow, life: TimeWindow): TimeWindow {
  const full = life.end - life.start
  const span = Math.min(full, Math.max(MIN_SPAN_DAYS, w.end - w.start))
  let s = (w.start + w.end) / 2 - span / 2
  s = Math.max(life.start, Math.min(life.end - span, s))
  return { start: s, end: s + span }
}

/** A period fitted with FIT_MARGIN each side (the default window fits the running MD). */
export function fitWindow(s: number, e: number, life: TimeWindow): TimeWindow {
  const m = FIT_MARGIN * (e - s)
  return clampWindow({ start: s - m, end: e + m }, life)
}

/** The period of a level running at t (start ≤ t < end), or null. */
export function atTime<P extends Pick<RPeriod, 's' | 'e'>>(level: readonly P[], t: number): P | null {
  return level.find((p) => p.s <= t && t < p.e) ?? null
}

/** The default window: the MD running at `now` (else the nearest: the last when the tree has ended, else the first). */
export function defaultWindow(md: readonly RPeriod[], now: number): TimeWindow {
  const life = lifeSpan(md)
  const p = atTime(md, now) ?? (now >= life.end ? md[md.length - 1] : md[0])
  return p ? fitWindow(p.s, p.e, life) : life
}

/**
 * `+` (factor > 1: in) or `−` about the instant `at`, which keeps its place across the window (the keys' anchor,
 * `zoomAnchor`; the pointer's instant for the wheel). The caller clamps to the life.
 */
export function zoomAbout(w: TimeWindow, factor: number, at: number): TimeWindow {
  const span = w.end - w.start
  const k = (at - w.start) / span
  const ns = span / factor
  return { start: at - k * ns, end: at - k * ns + ns }
}

/**
 * The keys' zoom anchor: the selected period's middle (kept within the window) when it meets the window, else the view
 * instant when the window holds it, else the window's middle; so `+` never zooms away from what the reader is on.
 */
export function zoomAnchor(w: TimeWindow, sel: { s: number; e: number } | null, instant: number): number {
  if (sel && sel.e > w.start && sel.s < w.end) return Math.min(Math.max((sel.s + sel.e) / 2, w.start), w.end)
  if (instant >= w.start && instant <= w.end) return instant
  return (w.start + w.end) / 2
}

export function isWholeLife(w: TimeWindow, life: TimeWindow): boolean {
  return w.end - w.start >= life.end - life.start - 1e-6
}
export function isNarrowest(w: TimeWindow): boolean {
  return w.end - w.start <= MIN_SPAN_DAYS + 1e-6
}

/** The boundaries of a level in time order (each period's start, and the last one's end). */
export function boundaries(level: readonly RPeriod[]): number[] {
  const out = level.map((p) => p.s)
  const last = level[level.length - 1]
  if (last) out.push(last.e)
  return out
}

/** A millisecond in days: a boundary step from an instant on a boundary passes it (`boundaryStep`). */
const STEP_EPS = 1 / 86_400_000

/**
 * Where a boundary step sets the instant (`boundaryStep`): the boundary, and the deepest period read that starts there
 * (null at the tree's end).
 */
export interface BoundaryStep {
  at: number
  starts: RPeriod | null
}

/**
 * `[` / `]` (ruling C74; INSTRUMENTS §1 I5): the boundary a step from the instant `from` sets the instant to, the last
 * before it (`dir` −1) or the first after it (+1); null where none lies that way (the tree's start, its end). `levels`
 * are the drawn levels deepest first (the PD row's, the AD row's, the MD row's): a level is read while `from` lies
 * within its periods and it has a boundary that way, else the next; the last, the whole tree, is always read. The period
 * that starts there is the first level's, deepest first, that holds one (the PD row's last boundary starts an AD whose
 * PDs it does not hold).
 */
export function boundaryStep(levels: readonly (readonly RPeriod[])[], from: number, dir: -1 | 1): BoundaryStep | null {
  for (const [i, level] of levels.entries()) {
    const first = level[0]
    const last = level[level.length - 1]
    if (!first || !last) continue
    if (i < levels.length - 1 && (from < first.s - STEP_EPS || from > last.e + STEP_EPS)) continue
    const bs = boundaries(level)
    const at = dir > 0 ? bs.find((t) => t > from + STEP_EPS) : [...bs].reverse().find((t) => t < from - STEP_EPS)
    if (at !== undefined) return { at, starts: levels.map((l) => l.find((p) => Math.abs(p.s - at) < STEP_EPS)).find((p) => p !== undefined) ?? null }
  }
  return null
}

/**
 * The window after a boundary step set the instant to `t` (C74): the window itself where `t` lies inside it, else one of
 * the same span centred on `t` (clamped to the tree), as the Gocara Strands' `followInstant`.
 */
export function followWindow(w: TimeWindow, t: number, life: TimeWindow): TimeWindow {
  if (t > w.start && t < w.end) return w
  const half = (w.end - w.start) / 2
  return clampWindow({ start: t - half, end: t + half }, life)
}

/**
 * A boundary step handed to the tab's instant (C74, C90): `set` is the kit's `setInstant`, which refuses an instant
 * outside [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT and has the kit's status say DATE_RANGE_MESSAGE. The instant
 * set, which the window follows and the step's words name; `refused` where the bus kept the instant, so the window
 * stays and the river says nothing more (one message, the kit's); null where no boundary lies that way (`step` null,
 * `boundaryStepSay` says why).
 */
export function boundaryGo(step: BoundaryStep | null, set: (at: number) => boolean): number | 'refused' | null {
  if (step === null) return null
  return set(step.at) ? step.at : 'refused'
}

/**
 * What a boundary key or cap does with `step` (C74, C90; IN-river §6): `set` as `boundaryGo`'s; `to` the window to move
 * to (`followWindow`), null where it stays; `say` the words for the polite live region (`words`, `boundaryStepSay`
 * bound to the key's direction), null where the bus refused the instant, so the kit's status (DATE_RANGE_MESSAGE) is
 * the one message.
 */
export function boundaryMove(step: BoundaryStep | null, set: (at: number) => boolean, win: TimeWindow, life: TimeWindow, words: (step: BoundaryStep | null) => string): { to: TimeWindow | null; say: string | null } {
  const go = boundaryGo(step, set)
  if (go === 'refused') return { to: null, say: null }
  const to = go === null ? null : followWindow(win, go, life)
  return { to: to !== null && !sameWindow(to, win) ? to : null, say: words(step) }
}

/**
 * What `[` `]` and the Boundary caps say in the polite live region (IN-river §6): the instant they set (`at`, written by
 * `dateTime`, the time bar's) and the period that starts there, `Instant 2026-03-14 05:12, where Ve › Su › Ma begins`
 * (`path` the tree's; `where the last mahādaśā ends` at the tree's end), or, `step` null, why the instant did not move.
 * Under a picked seed (`said`, `boundarySaid` bound to the seed's shift) the instant is the tab's, known, but the
 * boundary there is the seed's birth's, which the span moves (R-K; IN-river §8): `Instant 2026-03-14 05:12, where Ve ›
 * Su › Ma begins for the picked seed's birth; over the seed's span it begins between 2025-11 and 2027-06`.
 */
export function boundaryStepSay(dir: -1 | 1, step: BoundaryStep | null, dateTime: (jd: number) => string, path: (p: RPeriod) => string, said: (jd: number) => string | null = () => null): string {
  if (step === null) return dir < 0 ? 'No earlier boundary: the instant is at the first mahādaśā’s start or before it' : 'No later boundary: the instant is at the last mahādaśā’s end or after it'
  const range = said(step.at)
  const what = step.starts ? `where ${path(step.starts)} begins` : 'where the last mahādaśā ends'
  if (range === null) return `Instant ${dateTime(step.at)}, ${what}`
  return `Instant ${dateTime(step.at)}, ${what} for the picked seed's birth; over the seed's span it ${step.starts ? 'begins' : 'ends'} ${range}`
}

/**
 * What the drawing left out for want of room, named for the card's note and the summary (ruling C21): the all-three
 * pointer (`pointer`, its spoken words), the ±U key, the caption band's Unverified Badge, the scale and the balance at
 * birth, each where the scene counted it (`counts`, the scene's). The balance a picked seed's span moves carries the
 * Varies words, as the spoken list says it (R-K; IN-river §8).
 */
export function leftOutNames(counts: Readonly<Record<string, number | undefined>>, o: { pointer: string | null; uKey: string | null; scale: string; balance: { text: string; open: boolean } | null }): string[] {
  return [
    ...(counts.stkPtrLeft && o.pointer !== null ? [`the all-three pointer, ${o.pointer}`] : []),
    ...(counts.uKeyLeft && o.uKey !== null ? [`the ±U key, ${o.uKey}`] : []),
    ...(counts.ubLeft ? ['the Unverified Badge after the double-transit key'] : []),
    ...(counts.scaleLeft ? [`the scale, ${o.scale}`] : []),
    ...(counts.balLeft && o.balance ? [`the balance at birth, ${o.balance.text}${o.balance.open ? ', which varies with the birth time' : ''}`] : []),
  ]
}

/**
 * The card's note, widest first (IN-river §1; SCOPE C21, C64): what the drawing left out, on the kit's ladder
 * (`leftOutRungs`: the words, the count, `+N`), each rung followed by the rate (`rate`, none where empty) after ` · `;
 * the rate alone where nothing is left out. The note draws the widest rung its room holds, never cut, else the last.
 */
export function noteRungs(left: readonly string[], rate: string, num: (s: string) => string): string[] {
  const kit = leftOutRungs(left, num)
  return kit.length ? kit.map((k) => (rate ? `${k} · ${rate}` : k)) : [rate]
}

/** A Julian year in days, the unit the window's span (`zoomStepSay`) and a jump's reach (`jumpWords`) are said in. */
const YEAR_DAYS = 365.25

/**
 * What `+` `−` and the Zoom caps say in the polite live region (IN-river §6): the window they moved to (`to`, clamped),
 * as `Window 2024-10 to 2027-02, 2.3 years` (`ym` the time axis's `yyyy-mm`; the span to one place, truncated, from a
 * year up (Julian years), else in whole days; `the whole life` where it spans the tree), or, `to` null (the window did
 * not move), why: `dir` +1 (in) at one month, −1 (out) at the whole life.
 */
export function zoomStepSay(dir: -1 | 1, to: TimeWindow | null, life: TimeWindow, ym: (jd: number) => string, num: (s: string) => string): string {
  if (to === null) return dir > 0 ? 'No zoom in: the window is one month, the narrowest' : 'No zoom out: the window is the whole life'
  const days = to.end - to.start
  // truncated with the module's SLACK, so a span on a tenth (a halving of the 120 years) is not read a tenth short
  const span = isWholeLife(to, life) ? 'the whole life' : days >= YEAR_DAYS ? num(`${(Math.trunc((days / YEAR_DAYS) * 10 + SLACK) / 10).toFixed(1)} years`) : num(`${Math.trunc(days + SLACK)} days`)
  return `Window ${ym(to.start)} to ${ym(to.end)}, ${span}`
}

/** Two windows the same to a millisecond (a key that leaves the window where it is moved nothing). */
export function sameWindow(a: TimeWindow, b: TimeWindow): boolean {
  const eps = 1 / 86_400_000
  return Math.abs(a.start - b.start) < eps && Math.abs(a.end - b.end) < eps
}

// ---------------------------------------------------------------------------------------------- rungs (A1)

export type RowRung = 'label' | 'fill' | 'mid'

/** The median duration (days) of the periods in the window (the lower middle for an even count). */
export function medianDays(level: readonly { s: number; e: number }[], w: TimeWindow): number {
  const d = inWindow(level, w)
    .map((p) => p.e - p.s)
    .sort((a, b) => a - b)
  return d.length ? d[Math.floor((d.length - 1) / 2)]! : 0
}

/**
 * A row's rung at a width (A1): labels from LABEL_ROW_PX median (kept down to LABEL_ROW_KEEP_PX), the midline under
 * MIDLINE_ENTER_PX (left only at MIDLINE_EXIT_PX), fills between.
 */
export function rowRung(medPx: number, prev: RowRung | undefined): RowRung {
  if (medPx >= LABEL_ROW_PX || (prev === 'label' && medPx >= LABEL_ROW_KEEP_PX)) return 'label'
  if (prev === 'mid' ? medPx >= MIDLINE_EXIT_PX : medPx >= MIDLINE_ENTER_PX) return 'fill'
  return 'mid'
}

/**
 * Whether the PD row needs its periods at this window: its median estimated from the ADs in view (a PD of an AD is the
 * AD × its lord's share of 120 years; the median share is 16/120) is not below the midline. A PD row on its midline
 * reads no period (no request is made for it).
 */
export const PD_MEDIAN_SHARE = 16 / 120
export function pdEstimatePx(ads: readonly RPeriod[], w: TimeWindow, widthPx: number): number {
  return (medianDays(ads, w) * PD_MEDIAN_SHARE * widthPx) / (w.end - w.start)
}
export function pdNeeded(ads: readonly RPeriod[], w: TimeWindow, widthPx: number, prev: RowRung | undefined): boolean {
  return rowRung(pdEstimatePx(ads, w, widthPx), prev) !== 'mid'
}

// ---------------------------------------------------------------------------------------------- all three (the stack)

/**
 * The ADs whose MD and AD lords both rule or occupy X (DA1, solid) and that run after birth: only their PDs can hold
 * an all-three span, so only theirs are read for the row.
 */
export function stackAds(ads: readonly RPeriod[], house: BhavaLinkX, birth: number): RPeriod[] {
  return ads.filter((a) => a.e > birth && linkFor(house, a.parent!.key).tier === 'solid' && linkFor(house, a.key).tier === 'solid')
}

/** The all-three spans from birth: PDs whose MD, AD and PD lords all rule or occupy X, contiguous ones merged. */
export function allThreeSpans(pds: readonly RPeriod[], house: BhavaLinkX, birth: number): [number, number][] {
  const out: [number, number][] = []
  for (const p of [...pds].sort((a, b) => a.s - b.s)) {
    if (p.e <= birth) continue
    const ad = p.parent!
    if (linkFor(house, ad.parent!.key).tier !== 'solid' || linkFor(house, ad.key).tier !== 'solid' || linkFor(house, p.key).tier !== 'solid') continue
    const s = Math.max(p.s, birth)
    const last = out[out.length - 1]
    if (last && Math.abs(last[1] - s) < 1e-9) last[1] = p.e
    else out.push([s, p.e])
  }
  return out
}

/** The stack the row's pointer names when the view holds none: the next (dir 1), else the last (−1), else none (0). */
export function stackNear(spans: readonly [number, number][], w: TimeWindow): { dir: -1 | 0 | 1; sp: [number, number] | null } | null {
  if (spans.some(([s, e]) => e > w.start && s < w.end)) return null
  const nx = spans.find(([s]) => s >= w.end)
  if (nx) return { dir: 1, sp: nx }
  const pv = spans.filter(([, e]) => e <= w.start).pop()
  return pv ? { dir: -1, sp: pv } : { dir: 0, sp: null }
}

/**
 * What `A`, `⇧A` or an `All three` cap says where it moves nothing (IN-river §6): while the spans are on their way
 * (`spans` null) the row's series pending in the kit's words (`All three levels: computing`), else none in this life.
 */
export function stackMissSay(spans: readonly unknown[] | null, x: number): string {
  return spans ? `No all-three span: no period of this life links to ${x} at every level` : pendingText(LABEL.stack)
}

/**
 * `A` / `⇧A`: the span that starts after / before the anchor, wrapping; null when the life holds none. The anchor is the
 * start of the span holding `at` (the selected PD's start) while the window shows that span, else the window's middle:
 * once `A` has reached a span the window fits its AD, whose middle lies past the span's start, so stepping from the
 * middle gave the same span again on `⇧A` and skipped those between on `A` (IN-river §6).
 */
export function stackStep(spans: readonly [number, number][], w: TimeWindow, dir: -1 | 1, at: number | null = null): [number, number] | null {
  if (!spans.length) return null
  const cur = at === null ? undefined : spans.find(([s, e]) => s <= at && at < e && e > w.start && s < w.end)
  const t = cur ? cur[0] : (w.start + w.end) / 2
  if (dir > 0) return spans.find(([s]) => s > t + 1e-6) ?? spans[0]!
  return spans.filter(([s]) => s < t - 1e-6).pop() ?? spans[spans.length - 1]!
}

/**
 * A boundary's spread as the river writes it (ruling C44): how far it can fall earlier and later, in whole days rounded
 * up (`[n, m]`). Read from DA2's piece of that boundary (`pieceSpread`) or, under an unknown time, from the picked seed's
 * span (`seedSpread`); never the symmetric rate × U.
 */
export type Spread = readonly [number, number]

/** Whole days, rounded up (a shift of 0.2 d is 1 d at the shown precision; none is 0). */
const wholeDays = (d: number): number => Math.max(0, Math.ceil(d - 1e-9))

/** The spread of a DA2 piece `[lo, hi]` (days, lo ≤ 0 ≤ hi for the boundary's own piece). */
export function pieceSpread(piece: readonly [number, number]): Spread {
  return [wholeDays(-piece[0]), wholeDays(piece[1])]
}

/** The spread as the pointer draws it: `±3 d` where its two sides are equal at whole days, else `−3 d / +4 d` (C44). */
export function spreadFigure(sp: Spread): string {
  return sp[0] === sp[1] ? `±${sp[0]}\u00a0d` : `−${sp[0]}\u00a0d / +${sp[1]}\u00a0d`
}

/** The spread in words for the title and the spoken list: `up to 3 d either way`, `up to 3 d earlier or 4 d later`. */
export function spreadSay(sp: Spread): string {
  return sp[0] === sp[1] ? `up to ${sp[0]}\u00a0d either way` : `up to ${sp[0]}\u00a0d earlier or ${sp[1]}\u00a0d later`
}

/** DA2's window for the pointer's boundary: a second either side of its instant. */
export function pointerWindow(at: number): TimeWindow {
  return { start: at - 1 / 86400, end: at + 1 / 86400 }
}

/**
 * The pointer's boundary in DA2's call over its instant (`pointerWindow`): the own piece (the one holding 0, a
 * counterpart's jump left out) of the boundary within a second of `at`, its highest level first (the periods starting
 * there share the instant); null where DA2 gives none there.
 */
export function pointerPiece(env: Pick<DashaBoundaryEnvelope, 'boundaries'>, at: number): [number, number] | null {
  const b = env.boundaries.filter((q) => Math.abs(q.jdUt - at) < 1 / 86400).sort((p, q) => p.level - q.level)[0]
  return b ? ownPiece(b) : null
}

/**
 * The pointer's words in its runs (IN-river §2): `next 2044-10`, the spread ` ±3 d` or ` −3 d / +4 d` (`--caution`;
 * '' where none is shown) and the tail ` ›`; `‹ last 2000-09`; `none in this life`.
 */
export function pointerRuns(dir: -1 | 0 | 1, ym: string | null, spread: Spread | null): [string, string, string] {
  if (dir === 0 || ym === null) return ['none in this life', '', '']
  const sp = spread !== null ? ` ${spreadFigure(spread)}` : ''
  return dir > 0 ? [`next ${ym}`, sp, ' ›'] : [`‹ last ${ym}`, sp, '']
}

/**
 * How the keyboard reaches the pointer's span, as its title and the spoken list say it (IN-river §6): `press A`, or for
 * the last span `press A with ⇧` (`shift`: `⇧` in a title, `Shift` in words), while single-key shortcuts are on; with
 * them off (D29) `A` does nothing, so the control row's All three cap that steps there, by its name.
 */
export function stackHint(dir: -1 | 1, singleKeys: boolean, shift: string): string {
  if (singleKeys) return dir > 0 ? 'press A' : `press A with ${shift}`
  return `the ${dir > 0 ? 'Next' : 'Last'} span button under All three`
}

/**
 * The rate the Viṃśottarī boundaries move at, as the card's header and the exact-time summary say it (the engine's
 * `seedSensitivity.daysPerMinute`, truncated to one place): `boundaries move −3.8 d per +1 min`, the system named
 * (`Viṃśottarī boundaries move …`) while an opt-in row is shown, whose boundaries move at their own rates (on the
 * reference chart Yoginī's −0.9 and Aṣṭottarī's −0.3 d per min; Cara's by U itself). Null where the engine gives no rate,
 * and where the rate is the Lagna's at a polar place (`polarSeed`: Viṃśottarī seeded by the Lagna beyond the polar
 * rule), which the engine marks unreliable (`SENSITIVITY_LAGNA_POLAR`), as it does not compute the Lagna's stability there.
 */
export function rateWords(tree: Pick<DashaTree, 'seedSensitivity'>, named: boolean, polarSeed: boolean): string | null {
  const r = tree.seedSensitivity?.daysPerMinute
  if (r === undefined || r === null || polarSeed) return null
  return `${named ? 'Viṃśottarī ' : ''}boundaries move ${rateFigure(r)} d per +1 min`
}

/**
 * The rate's figure as `rateWords` prints it, signed, to one place truncated (`−3.8`; `formatTruncated`, as the Daśā
 * view's chip at two places); a picked seed's range is compared in this form (C145, components/Dasha `seedRate`).
 */
export function rateFigure(rate: number): string {
  return `${rate < 0 ? '−' : '+'}${formatTruncated(Math.abs(rate), 1)}`
}

/**
 * An unknown time's spread, over the picked seed's span: how far the first mahādaśā's end (and with it every boundary,
 * which all follow it by fixed lengths) can fall earlier and later than the tree's, whose birth is a moment of that
 * span: the engine's earliest and latest end over the span (UT-6.3 `md1EndEarliest`, `md1EndLatest`), each side in
 * whole days rounded up (C44: the two sides kept apart); null where the engine gives none.
 */
export function seedSpread(md1End: number, earliest: number | null, latest: number | null): Spread | null {
  if (earliest === null || latest === null) return null
  return [wholeDays(md1End - earliest), wholeDays(latest - md1End)]
}

/**
 * A boundary of a picked seed's tree in words (R-K, W8; IN-river §8), in the river's month form (`ym`, its labels'
 * grammar): the months it can fall between over the seed's span (`shift`, model/dasha `seedShift`), `between 2011-08
 * and 2011-12`, the kit's spoken range of the date as the noon scan registers it (`instantRangeSaid` of
 * `boundaryInstants`' entry, IK.md §9), or `in 2011-10` where both ends fall in one month; null without a seed, where a
 * boundary is a date as the engine gives it.
 */
export function boundarySaid(jd: number, shift: readonly [number, number] | null, ym: (jd: number) => string): string | null {
  const x = boundaryInstants([{ jd, what: '' }], shift)[0]
  if (!x) return null
  const print = (ms: number): string => ym(msToJd(ms))
  return print(x.earliest) === print(x.latest) ? `in ${print(x.earliest)}` : instantRangeSaid(x, print)
}

/**
 * A period's span in words (IN-river §6): `2011-10-15 to 2014-12-16`; under a picked seed each end as `boundarySaid`
 * says it, so no date the birth time moves is said as known: `starting between 2011-08 and 2011-12, ending between
 * 2014-10 and 2015-02`.
 */
export function spanSaid(s: number, e: number, date: (jd: number) => string, shift: readonly [number, number] | null, ym: (jd: number) => string): string {
  const a = boundarySaid(s, shift, ym)
  const b = boundarySaid(e, shift, ym)
  return a === null || b === null ? `${date(s)} to ${date(e)}` : `starting ${a}, ending ${b}`
}

/**
 * The boundaries the river prints that a picked seed's span moves, for the noon scan (IK.md §9, the kit's
 * `noonInstants`): each point once (`what` names it, `Ve mahādaśā start`), with its working, earliest and latest
 * instants in ms; none without a seed.
 */
export function boundaryInstants(points: readonly { jd: number; what: string }[], shift: readonly [number, number] | null): NoonInstant[] {
  if (!shift) return []
  const out = new Map<number, NoonInstant>()
  for (const q of points) if (!out.has(q.jd)) out.set(q.jd, { what: q.what, at: jdToMs(q.jd), earliest: jdToMs(q.jd + shift[0]), latest: jdToMs(q.jd + shift[1]) })
  return [...out.values()]
}

// ---------------------------------------------------------------------------------------------- the relation strip (DA4)

export type Glyph = 'down' | 'up' | null

/**
 * The AD lord's place from the MD lord's (DA4 `lordRelation` on their D1 signs): n = the AD lord's sign counted from the
 * MD lord's, m the reverse. ▾ when n is 6, 8 or 12; ▵ when n is 1, 4, 5, 7, 9, 10 or 11 (BPHS ch. 52–60, the
 * effects of the antardaśās; one condition among several); none for 2 or 3, nor for the AD of the MD lord itself.
 */
export function relationOf(mdKey: PlanetId, adKey: PlanetId, signOf: (g: PlanetId) => number): { n: number; m: number; glyph: Glyph } {
  const { bFromA: n, aFromB: m } = lordRelation(signOf(mdKey), signOf(adKey))
  const glyph: Glyph = mdKey === adKey ? null : n === 6 || n === 8 || n === 12 ? 'down' : [1, 4, 5, 7, 9, 10, 11].includes(n) ? 'up' : null
  return { n, m, glyph }
}

/**
 * The AD lord's place from the MD lord's in words, as Between the lords names the count (model/dasha `COUNT_NAMES`, one
 * wording across surfaces, W17): `in the same sign as the mahādaśā lord`, `the 8th from the mahādaśā lord, a
 * duḥsthāna`, `the 4th from the mahādaśā lord, a kendra`, `the 11th from the mahādaśā lord` (`from`: the lord as named).
 */
export function relationWords(n: number, from = 'the mahādaśā lord'): string {
  if (n === 1) return `in the same sign as ${from}`
  const name = COUNT_NAMES[n] ?? ord(n)
  return name === ord(n) ? `the ${ord(n)} from ${from}` : `the ${ord(n)} from ${from}, a ${name}`
}

/** A glyph's group in words (its title): BPHS ch. 52–60's groups, named as Between the lords names them. */
export const GLYPH_WORDS: Record<'down' | 'up', string> = { down: '▾ a duḥsthāna (6th, 8th or 12th)', up: '▵ the same sign, a kendra, a trikoṇa or the 11th' }

/** The spoken list's relation (the strip's glyph in words), with `varies with the birth time` where either lord's sign is open. */
export function relationSay(r: { n: number; glyph: Glyph; open?: boolean }): string {
  if (!r.glyph) return ''
  return `on the relation strip, ${relationWords(r.n)}${r.open ? ', which varies with the birth time' : ''}`
}

// ---------------------------------------------------------------------------------------------- gocara (GO1–GO3)

export interface TransitSpan {
  body: 'Ju' | 'Sa'
  kind: 'occupy' | 'aspect'
  start: number
  end: number
  nth: number | null
  /** The graha's sign over the span (GO1's span that starts there), or null when GO1 has none. */
  sign: number | null
  enteredBy: SignSpan['enteredBy'] | null
  leftBy: SignSpan['leftBy'] | null
}

/** One lane's spans: GO2's occupy and aspect spans in time order, each with its sign from GO1 (matched by start). */
export function laneSpans(go1: TransitSignSpans, go2: GocaraAspectSpans): TransitSpan[] {
  const signs = go1.spans.find((s) => s.body === go2.body)?.signs ?? []
  const match = (start: number): SignSpan | undefined => signs.find((q) => Math.abs(q.start - start) < 1e-9)
  const out: TransitSpan[] = [
    ...go2.occupy.map((q) => ({ body: go2.body, kind: 'occupy' as const, start: q.start, end: q.end, nth: null })),
    ...go2.aspect.map((q) => ({ body: go2.body, kind: 'aspect' as const, start: q.start, end: q.end, nth: q.nth as number })),
  ].map((q) => {
    const m = match(q.start)
    return { ...q, sign: m?.sign ?? null, enteredBy: m?.enteredBy ?? null, leftBy: m?.leftBy ?? null }
  })
  return out.sort((a, b) => a.start - b.start)
}

export function bracketSpans(go3: DoubleTransitSpans): [number, number][] {
  return go3.spans.map((s) => [s.start, s.end] as [number, number]).sort((a, b) => a[0] - b[0])
}

/**
 * The caption band's words, longest first (fitted by width): every rung names the reference X is counted from, since
 * classical gocara is read from the Janma Rāśi and an unqualified `Gocara to 10` reads as Candra's; the transit aspects
 * are named in the rule line's tag's words, its full form and then its short one (`gocara aspects: K. N. Rao`,
 * `gocara aspects`; W17, one wording; a tag's words hold no bracket, IK §11), and the last rung, with no room for them,
 * drops them, never naming gocara itself as K. N. Rao's; the rule line's tag and the caption's title still say it.
 */
export function gocaraCaption(x: number, ref: RiverRef): string[] {
  const to = `Gocara to ${x} from ${refName(ref)}`
  return [`${to} · whole sign · gocara aspects: K. N. Rao`, `${to} · gocara aspects: K. N. Rao`, `${to} · gocara aspects`, to]
}

/**
 * The aspects of a graha in transit in words (the caption's and the outline key's titles; R-P: never a bare ordinal
 * after a graha): `Guru aspects the 5th, 7th and 9th signs from its own; Śani the 3rd, 7th and 10th from its own`.
 */
export function transitAspectWords(graha: (g: 'Ju' | 'Sa') => string): string {
  return `${graha('Ju')} aspects the 5th, 7th and 9th signs from its own; ${graha('Sa')} the 3rd, 7th and 10th from its own`
}

/** The empty lane's words, longest first (fitted to the room after birth). */
export function emptyLaneWords(x: number, holdsBirth: boolean): string[] {
  return holdsBirth ? [`no relation to ${x} in view after birth`, 'none in view after birth', 'none'] : [`no relation to ${x} in view`]
}

/** The caption band's gocara legend, longest first: [solid, outline, bracket] keys. */
export function gocaraLegend(x: number): [string, string, string][] {
  return [
    [`in ${x}`, `aspects ${x} in transit`, 'double transit'],
    [`in ${x}`, `aspects ${x}`, 'double transit'],
    [`in ${x}`, `aspects ${x}`, 'both'],
  ]
}

/**
 * The transits' fetch window for a view: the view from birth, with one more view each side, snapped out to a grid of
 * a power of two days (≥ the view's span), clipped to [birth, the tree's end]; a pan inside it fetches nothing new.
 * Null when the view ends before birth (the lanes state nothing there).
 */
/**
 * The engine's longest gocara window (GO1–GO3: 120 Julian years, engine/transits.ts `TRANSIT_MAX_WINDOW_DAYS`): the
 * transits are asked for from birth to at most this after it. A tree runs past it (its last Mahādaśā ends after age
 * 120), so the lanes beyond are hatched, not left to read as empty.
 */
export const TRANSIT_MAX_DAYS = 120 * 365.25
export const transitsEnd = (birth: number): number => birth + TRANSIT_MAX_DAYS

export function transitWindow(view: TimeWindow, birth: number, life: TimeWindow): TimeWindow | null {
  const last = Math.min(life.end, transitsEnd(birth))
  if (view.end <= birth || view.start >= last) return null
  const s0 = Math.max(view.start, birth)
  const e0 = Math.min(view.end, last)
  const span = e0 - s0
  const q = 2 ** Math.ceil(Math.log2(Math.max(1, span)))
  const start = Math.max(birth, Math.floor((s0 - span) / q) * q)
  const end = Math.min(last, Math.ceil((e0 + span) / q) * q)
  return end > start ? { start, end } : null
}

/** The fetched window holds the part of the view the transits can cover (from birth, to TRANSIT_MAX_DAYS after it). */
export function coversWindow(f: TimeWindow, v: TimeWindow, birth: number, life: TimeWindow): boolean {
  const last = Math.min(life.end, transitsEnd(birth))
  return f.start <= Math.max(v.start, birth) + 1e-9 && f.end >= Math.min(v.end, last) - 1e-9
}

// ---------------------------------------------------------------------------------------------- checks

const MS = 1 / 86400000

/**
 * Σ MD 120 y (the kit's `checkVimshottari`) over each whole cycle of nine Mahādaśās the tree holds (it runs on to the
 * settings' greatest age, so the first lord's period comes round again); the first failing cycle, else the first.
 */
export function mdCheck(md: readonly RPeriod[]): CheckResult {
  const cycles = new Map<number, number[]>()
  for (const p of md) {
    const c = p.p.cycle ?? 1
    cycles.set(c, [...(cycles.get(c) ?? []), p.p.endYearsFromBirth - p.p.startYearsFromBirth])
  }
  const whole = [...cycles.values()].filter((ys) => ys.length === 9).map((ys) => checkVimshottari(ys))
  return whole.find((r) => !r.ok) ?? whole[0] ?? pass('Viṃśottarī', 'MD years: no whole cycle drawn')
}

/**
 * The checks as the rule line sets them: the label and its words in the numerals setting (`MD years १२०`), as the Sandhi
 * Ladder's; the Withheld panel keeps the engine's figures (`withheldText`).
 */
export function ruleChecks(cs: readonly CheckResult[], num: (s: string) => string): CheckResult[] {
  return cs.map((c) => ({ ...c, label: num(c.label), text: num(c.text) }))
}

/**
 * The rule line's tags with their figures in the numerals setting, as the checks (`num`; the Varga Strata's tags
 * likewise): each tag's words, short form and title, so no tag's figure stands in Latin among the card's Devanagari ones
 * (e2e S18-w3-fix1-r1 found the year of a tag's title raw).
 */
export function ruleTagsIn(ts: readonly RuleTag[], num: (s: string) => string): RuleTag[] {
  return ts.map((t) => ({ ...t, text: num(t.text), ...(t.short !== undefined ? { short: num(t.short) } : {}), ...(t.title !== undefined ? { title: num(t.title) } : {}) }))
}

/** A period as the contiguity check reads it (the Viṃśottarī rows' and the opt-in rows' alike). */
export interface CPeriod {
  id: string
  s: number
  e: number
  lvl: number
  key: string | number
  parent: CPeriod | null
}

/**
 * Boundaries contiguous: siblings meet and children tile their parent, within 1 ms (the levels the river draws; `levels`
 * one tree's, MD first).
 */
export function contiguityCheck(levels: readonly (readonly CPeriod[])[], more: readonly { name: string; levels: readonly (readonly CPeriod[])[] }[] = []): CheckResult {
  const label = 'boundaries contiguous'
  let worst = 0
  let where = ''
  // one check over the Viṃśottarī rows and each opt-in system's (IN-river §11.3), a failure naming its system
  for (const sys of [{ name: '', levels }, ...more]) {
    const see = (d: number, what: string): void => {
      if (Math.abs(d) > worst) {
        worst = Math.abs(d)
        where = sys.name ? `${sys.name}: ${what}` : what
      }
    }
    const md = sys.levels[0] ?? []
    for (let i = 1; i < md.length; i++) see(md[i]!.s - md[i - 1]!.e, `${md[i - 1]!.key} and ${md[i]!.key} mahādaśās`)
    for (const lvl of sys.levels.slice(1)) {
      const byParent = new Map<string, CPeriod[]>()
      for (const p of lvl) {
        const k = p.parent!.id
        const l = byParent.get(k) ?? []
        l.push(p)
        byParent.set(k, l)
      }
      for (const kids of byParent.values()) {
        const par = kids[0]!.parent!
        see(kids[0]!.s - par.s, `the first period under ${par.key} ${LEVELS[par.lvl]}`)
        see(kids[kids.length - 1]!.e - par.e, `the last period under ${par.key} ${LEVELS[par.lvl]}`)
        for (let i = 1; i < kids.length; i++) see(kids[i]!.s - kids[i - 1]!.e, `${kids[i - 1]!.key} and ${kids[i]!.key} under ${par.key} ${LEVELS[par.lvl]}`)
      }
    }
  }
  if (worst <= MS) return pass('contiguous', label)
  return fail('contiguous', label, `${where} are ${(worst * 86400).toFixed(3)} s apart, not contiguous`)
}

// ---------------------------------------------------------------------------------------------- rule line

/**
 * The rule line (INSTRUMENTS T1-02 Rule line): its words name the three readings and the source follows them in their
 * order, written once (the ladder's first rung sets `what · source`): dṛṣṭi BPHS 26.2–5, the verses of the dṛṣṭi
 * chapter; the AD read from its MD BPHS ch. 52–60, the chapters on the effects of the antardaśās (Sūrya's 52 to Śukra's
 * 60), so a chapter range, never read as verses 52–60 of chapter 26 (IN-river §1).
 */
export const RULE_SOURCE = 'BPHS 26.2–5; ch. 52–60'
export const RULE_WHAT = 'Rules or occupies X: whole sign · dṛṣṭi · AD from MD'
/**
 * The short form, without the source: the ladder's second rung sets `whatShort · source`, so the short line keeps the
 * source once (INSTRUMENTS-PORT §6.10 Tradition; IN-river §1). A short form that held the source set it twice there.
 */
export const RULE_WHAT_SHORT = 'Rules or occupies X'
const NODE_WORDS: Record<string, string> = { seventhOnly: 'seventh only', none: 'none', jupiterLike: 'as Guru' }
/**
 * The double transit's provenance in words (INSTRUMENTS §1.9; SCOPE W6): GO3's reply always carries `unverified: true`
 * (IR-GO §4.3: K. N. Rao's rule as two of his readers state it, his book not read), so the `both` key's title, the
 * legend's double-transit key and the spoken line end with it, and the caption band draws the shared Unverified Badge
 * beside the double-transit key (layout.ts `UB`).
 */
export const BOTH_PROVENANCE = 'K. N. Rao, modern; unverified: the source book was not read'
/** The Unverified Badge's title: the component named in words (no developer id, C31) and why it is unverified. */
export const BOTH_UNVERIFIED = "Unverified: the double transit (the both lane) follows K. N. Rao's rule as two of his readers state it; his book (Ups and Downs in Career, 1993) was not read"
/**
 * The rule line's tags, their words with no bracket (the chip is the bracket and the kit says the kind, IK §11): gocara
 * aspects are a modern convention; the reference and the nodes' dṛṣṭi in force; and the promise card's SAV tables as the
 * settings make them (INSTRUMENTS T1-02 Promise card): `BAV <tables>` when they are not BPHS's, in the Settings
 * catalogue's words (`bav`, the tables' label; `bavItem`, the setting's). `savIncludesLagna` is never tagged: the engine
 * does not apply it (reserved; the SAV stays the seven grahas' BAVs, IN-river §1). The double transit, an unverified
 * component, is not tagged here: the kit draws an unverified tag as the Badge's word alone, which beside the K. N. Rao
 * tag (or after any other) read as that tag's; its Badge stands beside its own key in the caption band (layout.ts `UB`,
 * IN-river §1).
 */
export function ruleTags(ref: RiverRef, nodes: string, sav: { variant: string; bav: string; bavItem: string } | null = null, cara = false): RuleTag[] {
  return [
    // the short form keeps what is modern, the aspects (the occupation of X in gocara is classical), its author in the title
    { text: 'gocara aspects: K. N. Rao', short: 'gocara aspects', kind: 'modern', title: 'Gocara aspects (a transiting graha aspecting X) follow K. N. Rao, a modern convention, not BPHS' },
    { text: `ref ${refName(ref)}`, kind: 'variant', title: `X is counted from ${refFrom(ref)}` },
    { text: `node dṛṣṭi ${NODE_WORDS[nodes] ?? nodes}`, short: `nodes ${NODE_WORDS[nodes] ?? nodes}`, kind: 'variant', title: `Rāhu and Ketu dṛṣṭi in force (Settings › ${settingPointer('jaimini.drishti.nodes')})` },
    ...(sav && sav.variant !== 'bphs' ? [{ text: `BAV\u00a0${sav.bav}`, kind: 'variant' as const, title: `Setting in force. ${sav.bavItem}: ${sav.bav}. The card's SAV is summed from these tables.` }] : []),
    // the Cara row's reading (IN-river §11.3), while that row is shown
    ...(cara ? [{ text: 'Cara by lord and occupants', short: 'Cara: lord, occupants', kind: 'convention' as const, title: "A Cara period reads its sign's lord and occupants: a convention of this app, not a classical rule" }] : []),
  ]
}

// ---------------------------------------------------------------------------------------------- 2A-4: windows for DA3 and DA2

/** The engine's longest daśā window (DA2, DA3 validators, IC §6: at most 120 Julian years). */
export const DASHA_MAX_DAYS = 120 * 365.25

/** A window cut into consecutive calls of at most `max` days, in time order. */
export function chunks(w: TimeWindow, max = DASHA_MAX_DAYS): TimeWindow[] {
  const out: TimeWindow[] = []
  for (let s = w.start; s < w.end; s += max) out.push({ start: s, end: Math.min(w.end, s + max) })
  return out
}

/**
 * The PD row's DA3 window (IN-river §11.1): from the start of the AD before the first AD in view to the end of the AD
 * after the last, so every AD in view comes back whole and a pan of less than one AD asks nothing new; null with no AD
 * in view. `ads` is the tree's AD level, `inView` its ADs in the window (the same objects).
 */
export function pdFetchWindow(ads: readonly RPeriod[], inView: readonly RPeriod[]): TimeWindow | null {
  if (!inView.length) return null
  const i0 = ads.indexOf(inView[0]!)
  const i1 = ads.indexOf(inView[inView.length - 1]!)
  return { start: ads[Math.max(0, i0 - 1)]!.s, end: ads[Math.min(ads.length - 1, i1 + 1)]!.e }
}

/** The fetched window holds every AD in view whole. */
export function holdsAds(f: TimeWindow, inView: readonly RPeriod[]): boolean {
  return inView.every((a) => f.start <= a.s && a.e <= f.end)
}

/**
 * DA3's PDs by their AD's id (each call's returned ADs' children, in time order; an AD cut by a call's edge comes back
 * in both calls, its PDs merged by id).
 */
export function windowKids(results: readonly (readonly DashaPeriod[])[], idOf: IdOf): Map<string, DashaPeriod[]> {
  const out = new Map<string, DashaPeriod[]>()
  for (const mds of results)
    for (const m of mds)
      for (const a of m.children ?? []) {
        if (!a.children) continue
        const id = idOf(a)
        const have = out.get(id) ?? []
        const seen = new Set(have.map(idOf))
        out.set(
          id,
          [...have, ...a.children.filter((p) => !seen.has(idOf(p)))].sort((x, y) => x.startJdUt - y.startJdUt),
        )
      }
  return out
}

/**
 * The DA2 window (IN-river §11.2): the view widened on each side by the greater of its span and twice `need` (the reach
 * a boundary's own piece can have, `bandNeed`), snapped out to a grid of a power of two days (≥ that widening) and
 * clipped to the tree; it is kept while it holds the view widened by `need` (`holdsView`), so a pan of up to the rest
 * asks nothing new.
 */
export function bandWindow(view: TimeWindow, life: TimeWindow, need = 0): TimeWindow {
  const m = Math.max(view.end - view.start, 2 * need)
  const q = 2 ** Math.ceil(Math.log2(Math.max(1, m)))
  return { start: Math.max(life.start, Math.floor((view.start - m) / q) * q), end: Math.min(life.end, Math.ceil((view.end + m) / q) * q) }
}

/** The fetched window holds the view widened by `need` on each side (within the tree). */
export function holdsView(f: TimeWindow, v: TimeWindow, life: TimeWindow, need = 0): boolean {
  return f.start <= Math.max(v.start - need, life.start) + 1e-9 && f.end >= Math.min(v.end + need, life.end) - 1e-9
}

/**
 * How far past the view the DA2 window must reach (days): 1.25 × the greater of the shift each system asked can take
 * (`expected`: the engine's rate × U, or U for Cara) and the widest own piece DA2 has returned (`reach`, `ownReach`).
 */
export function bandNeed(expected: number, reach: number): number {
  return 1.25 * Math.max(expected, reach)
}

/** The shift (days) a system's boundaries take within ±U as its tree says it: the rate × U, or U where it has no rate (Cara). */
export function expectedShift(tree: Pick<DashaTree, 'seedSensitivity'>, uSec: number): number {
  const r = tree.seedSensitivity?.daysPerMinute
  return r === undefined || r === null ? uSec / 86400 : (Math.abs(r) * uSec) / 60
}

/**
 * Whether DA2 is asked for a system's bands: never beyond the polar rule for a system the Lagna seeds (Cara, and
 * Viṃśottarī under `dasha.vimshottari.seed = 'lagna'`), which DA2 refuses there (IR-DA §3.1 item 2).
 */
export function lagnaSeeded(sy: DashaSystem, seed: string): boolean {
  return sy === 'chara' || (sy === 'vimshottari' && seed === 'lagna')
}

/**
 * Viṃśottarī seeded by the Lagna beyond the polar rule: the engine's rate is then the Lagna's instantaneous speed, which
 * it flags `SENSITIVITY_LAGNA_POLAR`, so the card gives no spread and no rate (`rateWords`; IN-river §8).
 */
export function polarSeeded(off: 'unknown' | 'polar' | null, seed: string): boolean {
  return off === 'polar' && lagnaSeeded('vimshottari', seed)
}

// ---------------------------------------------------------------------------------------------- 2A-4: the caution bands (DA2)

/** A boundary's DA2 row as the river reads it: its start instant, its level (1 MD … 3 PD) and its pieces (days). */
export interface Band {
  jd: number
  level: number
  pieces: readonly [number, number][]
}

/** The boundaries of one level in DA2's calls, each once (overlapping calls give a boundary twice), in time order. */
export function bandsOf(envs: readonly DashaBoundaryEnvelope[], level: number): Band[] {
  const seen = new Map<number, Band>()
  for (const e of envs) for (const b of e.boundaries) if (b.level === level && !seen.has(b.jdUt)) seen.set(b.jdUt, { jd: b.jdUt, level, pieces: b.pieces })
  return [...seen.values()].sort((a, b) => a.jd - b.jd)
}

/**
 * The washed dates of a row: the union of its boundaries' pieces `[jd + lo, jd + hi]` (one interval per piece, never the
 * hull of several, IR-DA §12 item 4), merged, clipped to the window from birth (a boundary before birth counts where a
 * piece reaches past it).
 */
export function bandIntervals(bands: readonly Band[], w: TimeWindow, birth: number): [number, number][] {
  const lo = Math.max(w.start, birth)
  const iv = bands
    .flatMap((b) => b.pieces.map(([a, c]) => [b.jd + a, b.jd + c] as [number, number]))
    .map(([a, c]) => [Math.max(a, lo), Math.min(c, w.end)] as [number, number])
    .filter(([a, c]) => c > a)
    .sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  for (const [a, c] of iv) {
    const l = out[out.length - 1]
    if (l && a <= l[1]) l[1] = Math.max(l[1], c)
    else out.push([a, c])
  }
  return out
}

/**
 * How a row shows its intervals (the prototype's row mode, IN-river §11.2): `each` draws them; `row` does not and the row
 * key says the widest shift instead, where they cover more than half the row after birth, where six or more boundaries
 * stand one per 12 px or less on average, or where a quarter or more of the intervals drawn with their ends (3 px wide
 * or more) stand under 6 px from a neighbouring interval (dotted ends in crowded pairs: the PD row's short periods
 * crowd where its average pitch does not show it); null with none. `iv` are the merged intervals (time order), `n` the
 * row's boundaries in view after birth (counted before their bands merge), `kpx` pixels per day, `lifePx` the row's
 * width after birth.
 */
export const CROWD_GAP_PX = 6
export const CROWD_SHARE = 0.25
export function bandMode(iv: readonly [number, number][], n: number, kpx: number, lifePx: number): 'each' | 'row' | null {
  if (!iv.length) return null
  const cov = lifePx > 0 ? iv.reduce((s, [a, b]) => s + (b - a) * kpx, 0) / lifePx : 0
  if (cov > 0.5 || (n >= 6 && lifePx / n <= 12)) return 'row'
  const ends = iv.map(([a, b]) => (b - a) * kpx >= 3)
  const gap = (i: number): number => (iv[i + 1]![0] - iv[i]![1]) * kpx
  let crowded = 0
  for (let i = 0; i < iv.length; i++) if (ends[i] && ((i > 0 && gap(i - 1) < CROWD_GAP_PX) || (i < iv.length - 1 && gap(i) < CROWD_GAP_PX))) crowded++
  const withEnds = ends.filter(Boolean).length
  return withEnds > 0 && crowded >= 2 && crowded / withEnds >= CROWD_SHARE ? 'row' : 'each'
}

/** The boundaries of a row that stand in view after birth (`bandMode`'s count). */
export function bandsInView(bands: readonly Band[], w: TimeWindow, birth: number): number {
  return bands.filter((b) => b.jd >= Math.max(w.start, birth) && b.jd < w.end).length
}

/** The share of the row after birth its intervals cover (0 … 1), for the row mode's title. */
export function bandCover(iv: readonly [number, number][], kpx: number, lifePx: number): number {
  return lifePx > 0 ? Math.min(1, iv.reduce((s, [a, b]) => s + (b - a) * kpx, 0) / lifePx) : 0
}

/** A piece's shifts as drawn (days from its boundary), and whether it is the boundary's own piece (it holds shift 0). */
export interface DrawnShift {
  lo: number
  hi: number
  own: boolean
}

/**
 * The shifts of a row's pieces as they would be drawn (IN-river §11.2): each piece `[lo, hi]` clipped to the window from
 * birth, relative to its boundary; a piece wholly outside it (a counterpart's jump before birth, a piece out of view)
 * left out. The row mode's figure and its title's range read these, never a piece the row does not draw.
 */
export function drawnShifts(bands: readonly Band[], w: TimeWindow, birth: number): DrawnShift[] {
  const from = Math.max(w.start, birth)
  const out: DrawnShift[] = []
  for (const b of bands)
    for (const [lo, hi] of b.pieces) {
      const a = Math.max(b.jd + lo, from)
      const c = Math.min(b.jd + hi, w.end)
      if (c > a) out.push({ lo: a - b.jd, hi: c - b.jd, own: lo <= 0 && 0 <= hi })
    }
  return out
}

/** The least and greatest of some shifts (days; 0 when none goes that way): the row mode's words. */
export function shiftRange(shifts: readonly Pick<DrawnShift, 'lo' | 'hi'>[]): [number, number] {
  let lo = 0
  let hi = 0
  for (const q of shifts) {
    lo = Math.min(lo, q.lo)
    hi = Math.max(hi, q.hi)
  }
  return [lo, hi]
}

/** The widest of a row's shifts (days). */
export function widestShift(shifts: readonly Pick<DrawnShift, 'lo' | 'hi'>[]): number {
  const [lo, hi] = shiftRange(shifts)
  return Math.max(-lo, hi)
}

/** A shift's unit, as the ±U chip writes U (W11): days from one day, else hours from one hour, else minutes. */
function shiftUnit(d: number): { per: number; unit: string } {
  return d >= 1 ? { per: 1, unit: 'd' } : d >= 1 / 24 ? { per: 24, unit: 'h' } : { per: 1440, unit: 'min' }
}

/** Float slack in a figure's count (5 min is 5/1440 d, read back as 4.999…). */
const SLACK = 1e-6

/** The row mode's figure: the widest shift rounded up in the unit that holds it (`19 d`, `3 h`, `5 min`). */
export function shiftFigure(d: number): string {
  const { per, unit } = shiftUnit(Math.abs(d))
  return `${Math.ceil(Math.abs(d) * per - SLACK)}\u00a0${unit}`
}

/** A shift in the unit `per` gives, truncated: days with one decimal (`18.9`), hours and minutes whole. */
const amount = (d: number, per: number): string => (per === 1 ? (Math.trunc(Math.abs(d) * 10 + SLACK) / 10).toFixed(1) : String(Math.trunc(Math.abs(d) * per + SLACK)))

/**
 * A piece's shifts in words, both in the unit of the greater (`18.9 d earlier to 19.0 d later`; `5 min earlier to 5
 * min later`), truncated.
 */
export function shiftWords(lo: number, hi: number): string {
  const { per, unit } = shiftUnit(Math.max(Math.abs(lo), Math.abs(hi)))
  return `${amount(lo, per)}\u00a0${unit} earlier to ${amount(hi, per)}\u00a0${unit} later`
}


/**
 * How far a drawn jump piece moves its boundary (a counterpart's other cycle within ±U, IR-DA §3.4), in words, in the
 * unit of the greater: `as far as 5476.4 d earlier or 7677.0 d later`; `as far as 7677.0 d later`. With `years`, a reach
 * of a year or more also in years, truncated (`22280.6 d (61.0 y) later`): Cara's, whose whole sequence changes.
 */
export function jumpWords(lo: number, hi: number, years = false): string {
  const { per, unit } = shiftUnit(Math.max(Math.abs(lo), Math.abs(hi)))
  const y = (d: number): string => (years && Math.abs(d) >= YEAR_DAYS ? ` (${(Math.trunc((Math.abs(d) / YEAR_DAYS) * 10 + SLACK) / 10).toFixed(1)}\u00a0y)` : '')
  const e = lo < 0 ? `${amount(lo, per)}\u00a0${unit}${y(lo)} earlier` : ''
  const l = hi > 0 ? `${amount(hi, per)}\u00a0${unit}${y(hi)} later` : ''
  return `as far as ${[e, l].filter(Boolean).join(' or ')}`
}

/**
 * Where a boundary's period can start, in words (the band's title and the spoken list): the piece holding the boundary
 * from its date to its date, each further piece (the period after its counterpart's jump within ±U, IR-DA §3.4) after
 * `or`: `from 2031-04-25 to 2031-06-02, or from 2075-03-01 to 2075-03-12`; a piece under a day long by its ends' times
 * (`dateTime`), so its words never read `from 2031-04-25 to 2031-04-25`.
 */
export function bandDates(b: Band, date: (jd: number) => string, dateTime: (jd: number) => string): string {
  return b.pieces.map(([lo, hi], i) => `${i ? 'or ' : ''}from ${(hi - lo < 1 ? dateTime : date)(b.jd + lo)} to ${(hi - lo < 1 ? dateTime : date)(b.jd + hi)}`).join(', ')
}

/** The piece that holds the boundary itself (shift 0), whose figures the title gives; every boundary has one. */
export function ownPiece(b: Pick<Band, 'pieces'>): [number, number] {
  return b.pieces.find(([lo, hi]) => lo <= 0 && 0 <= hi) ?? [0, 0]
}

/**
 * The widest reach (days) of any boundary's own piece in DA2's calls, the piece that holds shift 0 (a counterpart's
 * jump left out): the window's check, `bandNeed`.
 */
export function ownReach(envs: readonly DashaBoundaryEnvelope[]): number {
  let m = 0
  for (const e of envs)
    for (const b of e.boundaries) {
      const [lo, hi] = ownPiece(b)
      m = Math.max(m, -lo, hi)
    }
  return m
}

/**
 * A row's caution bands (IN-river §11.2): the union of its boundaries' pieces (`iv`, JD), how it shows them (`mode`),
 * the words of each interval's title (`title`), and, in row mode, the key's figure (`widest`, `shiftFigure`) and its
 * title.
 */
export interface RowBands {
  iv: readonly [number, number][]
  mode: 'each' | 'row' | null
  title: (a: number, b: number) => string
  widest: string
  rowTitle: string
}

/** The words a row's bands are written with (each in the label mode and the numerals setting where it returns text). */
export interface BandText {
  /** Where the birth can fall, as the ±U chip says it (`the assumed ±5 min`). */
  within: string
  /** The row's level in running prose (`mahādaśā`, `Yoginī antardaśā`: lower case, IN-river §3). */
  what: string
  date: (jd: number) => string
  dateTime: (jd: number) => string
  /** The period that starts at a boundary, as its path in keys (null: none in the row). */
  pathAt: (jd: number) => string | null
  num: (s: string) => string
  /**
   * Cara's rows: a jump piece is no other cycle but the whole sequence run from another Lagna sign (its signs, direction
   * and years), so the title says so and gives the reach in years too.
   */
  sequence?: boolean
}

/** A row's caution bands from DA2's boundaries of its level, for the window (`kpx` pixels per day; IN-river §11.2). */
export function rowBands(bands: readonly Band[], w: TimeWindow, birth: number, kpx: number, t: BandText): RowBands {
  const from = Math.max(w.start, birth)
  const lifePx = Math.max(0, w.end - from) * kpx
  const iv = bandIntervals(bands, w, birth)
  const shifts = drawnShifts(bands, w, birth)
  const [lo, hi] = shiftRange(shifts.filter((q) => q.own))
  const jumps = shifts.filter((q) => !q.own)
  const cov = bandCover(iv, kpx, lifePx)
  const n = bandsInView(bands, w, birth)
  const near = bands.filter((b) => b.pieces.some(([l, h]) => b.jd + h > from && b.jd + l < w.end))
  const words = (b: Band): string => `the start of ${t.pathAt(b.jd) ?? t.date(b.jd)} can fall ${bandDates(b, t.date, t.dateTime)} (${shiftWords(...ownPiece(b))})`
  return {
    iv,
    mode: bandMode(iv, n, kpx, lifePx),
    title: (a, c) => t.num(`Within ${t.within} of the birth time ${near.filter((q) => q.pieces.some(([l, h]) => q.jd + l < c && q.jd + h > a)).map(words).join('; ')}`),
    widest: shiftFigure(widestShift(shifts)),
    rowTitle: t.num(`Within ${t.within} of the birth time every ${t.what} boundary in view moves from ${shiftWords(lo, hi)}${!jumps.length ? '' : t.sequence ? `, or, where the Lagna changes sign within ${t.within}, the whole sequence changes and it moves ${jumpWords(...shiftRange(jumps), true)}` : `, or jumps to another cycle ${jumpWords(...shiftRange(jumps))}`}: ${cov > 0.5 ? `their bands would cover ${Math.round(cov * 100)}\u00a0% of the row after birth, so they are not drawn one by one` : `their ${n} bands would stand too close together to draw one by one`}`),
  }
}

// ---------------------------------------------------------------------------------------------- 2A-4: the opt-in rows

export type OptSystem = 'yogini' | 'ashtottari' | 'chara'
export const OPT_SYSTEMS: readonly OptSystem[] = ['yogini', 'ashtottari', 'chara']
/** The systems' names as the explorer writes them (model/dasha `SYSTEM_LABEL`). */
export const OPT_NAME: Readonly<Record<OptSystem, string>> = { yogini: 'Yoginī', ashtottari: 'Aṣṭottarī', chara: 'Cara' }
/** The tab bus's `open` key of an opt-in row (R-Q). */
export const optOpenKey = (s: OptSystem): string => `river.rows.${s}`

/**
 * A period of an opt-in row: `g`, the graha whose link it reads (Yoginī her `planet`, Aṣṭottarī its lord), or `sign`
 * (Cara: the sign whose lord and occupants it reads).
 */
export interface OPeriod {
  id: string
  p: DashaPeriod
  /** The engine's key (a graha, a yoginī's name, a sign). */
  key: DashaPeriod['key']
  lvl: 0 | 1
  s: number
  e: number
  alt: boolean
  parent: OPeriod | null
  g: PlanetId | null
  sign: number | null
}

/** The graha or the sign a period of `tree` reads (null: neither, a key the river cannot read). */
function optReads(p: Pick<DashaPeriod, 'system' | 'key' | 'planet'>): { g: PlanetId | null; sign: number | null } | null {
  if (p.system === 'chara') return typeof p.key === 'number' ? { g: null, sign: p.key } : null
  const g = p.system === 'yogini' ? p.planet : p.key
  return isPlanet(g) ? { g, sign: null } : null
}

/** The MD and AD levels of an opt-in system's tree (eager in the chart), zero-length periods left out, in time order. */
export function optLevels(tree: DashaTree, idOf: IdOf): [OPeriod[], OPeriod[]] {
  const md: OPeriod[] = []
  const ad: OPeriod[] = []
  for (const m of tree.periods) {
    const r = m.zeroLength ? null : optReads(m)
    if (!r) continue
    const om: OPeriod = { id: idOf(m), p: m, key: m.key, lvl: 0, s: m.startJdUt, e: m.endJdUt, alt: md.length % 2 === 1, parent: null, ...r }
    md.push(om)
    for (const a of m.children ?? []) {
      const q = a.zeroLength ? null : optReads(a)
      if (q) ad.push({ id: idOf(a), p: a, key: a.key, lvl: 1, s: a.startJdUt, e: a.endJdUt, alt: ad.length % 2 === 1, parent: om, ...q })
    }
  }
  return [md, ad]
}

/** The grahas a Cara period reads: its sign's lord, then its occupants (DA1's row of that sign, the engine's), once each. */
export function charaGrahas(links: BhavaLinks, sign: number): PlanetId[] {
  const row = links.houses.find((h) => h.sign === sign)
  return row ? [...new Set([row.lord, ...row.occupants])] : []
}

const TIER_RANK: Record<string, number> = { solid: 2, tint: 1 }

/**
 * An opt-in period's link (IN-river §11.3): Yoginī and Aṣṭottarī the graha's own (with the rail); Cara the strongest
 * of its sign's lord's and occupants' (solid where one rules or occupies X, else tint where one has a tint link), its
 * reason that graha's, and no rail (a convention of this app).
 */
export function optLink(house: BhavaLinkX, links: BhavaLinks, p: Pick<OPeriod, 'g' | 'sign'>): Link {
  if (p.g) return linkFor(house, p.g)
  if (p.sign === null) return NO_LINK
  let best: Link = NO_LINK
  for (const g of charaGrahas(links, p.sign)) {
    const l = linkFor(house, g)
    if ((TIER_RANK[l.tier ?? ''] ?? 0) > (TIER_RANK[best.tier ?? ''] ?? 0)) best = l
  }
  return { ...best, rail: null, qual: null }
}

/**
 * A Cara period's link in words: each graha it reads that links to X (`its lord Maṅgala rules 10; Guru, in it, occupies
 * 10`), else that none does; `name` the graha named in the label mode.
 */
export function charaSay(house: BhavaLinkX, links: BhavaLinks, sign: number, x: number, name: (g: PlanetId) => string): string {
  const gs = charaGrahas(links, sign)
  const [lord] = gs
  if (!lord) return `has no link to ${x}`
  const said = gs
    .map((g, i) => ({ g, i, l: { ...linkFor(house, g), rail: null, qual: null } }))
    .filter((q) => q.l.tier !== null)
    .map((q) => (q.i === 0 ? `its lord ${name(q.g)} ${linkSay(q.l, x)}` : `${name(q.g)}, in it, ${linkSay(q.l, x)}`))
  if (said.length) return said.join('; ')
  return gs.length > 1 ? `neither its lord ${name(lord)} nor a graha in it links to ${x}` : `its lord ${name(lord)} has no link to ${x}, and no graha is in it`
}

/**
 * Which opt-in systems the Rows group offers (IN-river §11.3), each with why it is withheld (null: offered). Under an
 * unknown time none: the river's tree is the picked Viṃśottarī seed's chart, whose birth would date another system's
 * periods with no spread of their own (each system has its own seeds, which the Daśā view's system control reads),
 * and Cara runs from the Lagna's sign, which a seed does not fix (R-K).
 */
export const OPT_WITHHELD_UNKNOWN: Readonly<Record<OptSystem, string>> = {
  yogini: 'Not offered: the birth time is unknown, and the picked Viṃśottarī seed’s birth would date the Yoginī periods with no spread of their own (the system control above shows the Yoginī tree from its own seeds)',
  ashtottari: 'Not offered: the birth time is unknown, and the picked Viṃśottarī seed’s birth would date the Aṣṭottarī periods with no spread of their own (the system control above shows the Aṣṭottarī tree from its own seeds)',
  chara: 'Not offered: the birth time is unknown, and the Cara periods run from the Lagna’s sign, which a seed does not fix',
}
export function optOffer(off: 'unknown' | 'polar' | null): readonly { sy: OptSystem; why: string | null }[] {
  return OPT_SYSTEMS.map((sy) => ({ sy, why: off === 'unknown' ? OPT_WITHHELD_UNKNOWN[sy] : null }))
}

/**
 * Whether the engine's Aṣṭottarī applicability can change within ±U (IN-river §11.3; W8), and where to read it: `none`
 * where nothing can change it or the river does not decide it (the rule `always`; no flag; an unknown time, whose key the
 * Daśā view reads; a time recorded as exact; the rule `pakshaDayNight`, whose pakṣa and day or night have no change
 * instants among the engine's facts: deferred to 2B, ruling C99); `polar` where the rule reads the Lagna's sign
 * (`rahuFromLagnaLord`: from the Lagna lord to Rāhu) beyond the polar rule, whose ±U positions are not facts (as DA2's
 * refusal, §11.2); else `read`, the instants of ±U at which the engine's applicability is read (`stretchReads`: one in
 * each stretch between the D1 sign changes, which hold every combination of the Lagna's, its lord's and Rāhu's signs),
 * none where no D1 sign changes. A rule lookup only (D24): the engine computes the flag at each instant.
 */
export type AshtottariOpen = { kind: 'none' } | { kind: 'polar' } | { kind: 'read'; at: readonly number[] }
export function ashtottariOpen(chart: Pick<ChartResult, 'sensitivity' | 'time' | 'dashas' | 'settings'>, off: 'unknown' | 'polar' | null): AshtottariOpen {
  const tree = chart.dashas.ashtottari
  const rule = tree.applicabilityRule ?? chart.settings.dasha.ashtottari.applicability
  const sens = chart.sensitivity
  const u = sens?.uncertaintySec ?? 0
  if (tree.applicable === undefined || rule !== 'rahuFromLagnaLord' || off === 'unknown' || !sens || !(u > 0)) return { kind: 'none' }
  if (off === 'polar') return { kind: 'polar' }
  const jd = chart.time.jdUt
  return { kind: 'read', at: stretchReads(sens, { start: jd - u / 86400, end: jd + u / 86400 }, jd) }
}

/**
 * The engine's Aṣṭottarī applicability over ±U as read (data.ts `useAshtottariSpread`): `none` where it is not decided
 * (`ashtottariOpen`), `polar`, `pending` while a read is on its way, `failed`, else `done` with `others`, the values
 * read within ±U other than the birth's (empty: it holds).
 */
export type AshtottariSpread = { state: 'none' | 'polar' | 'pending' | 'failed' } | { state: 'done'; others: readonly (boolean | null)[] }

/**
 * Why Aṣṭottarī's applicability word carries the Varies rule (IN-river §11.3; the river's reading title and the Daśā
 * view's note): within `within` (±U as the chip says it) the engine reads another value, or at a polar place the rule
 * reads the Lagna's sign (`polar`, the engine's polar words); null where it holds or is not yet read.
 */
export function ashtottariVariesWhy(spread: AshtottariSpread, within: string, polar: string): string | null {
  if (spread.state === 'polar') return `It can change with the birth time: the rule reads the Lagna's sign. ${polar}`
  if (spread.state !== 'done' || spread.others.length === 0) return null
  const words = spread.others.map((v) => (v === true ? 'applies' : v === false ? 'does not apply' : 'is undecided'))
  return `It varies with the birth time: within ${within}, at some instants it ${words.join(' or ')}.`
}

/**
 * Whether every Cara period depends on the birth time (IN-river §11.3): its sequence runs from the Lagna's sign, so where
 * that sign is not stable within ±U (the engine's sensitivity `lagna` fact of D1), or its stability is not computed (a
 * polar place: `lagnaOff` `polar`), each period's sign, direction and years can change. Never under an unknown time (no
 * Cara row is offered) nor at U = 0.
 */
export function charaVaries(chart: Pick<ChartResult, 'sensitivity'>, off: 'unknown' | 'polar' | null): boolean {
  const sens = chart.sensitivity
  if (off === 'unknown' || !sens || !(sens.uncertaintySec > 0)) return false
  return off === 'polar' || sens.facts.some((q) => q.fact === 'lagna' && q.varga === 'D1' && q.status !== 'stable')
}

/**
 * Whether the birth time can change an opt-in period's link: the link of the graha it reads (`linkOpen`, `at` as there),
 * or (Cara) its sign's occupants or their links; a Cara period whenever X is open.
 */
export function optOpen(house: BhavaLinkX, links: BhavaLinks, p: Pick<OPeriod, 'g' | 'sign'>, o: OpenFacts, occ: readonly number[], at: readonly BhavaLinkX[] | null = null): boolean {
  if (p.g) return linkOpen(house, p.g, o, at)
  if (o.ref) return true
  if (p.sign === null) return false
  return occ.includes(p.sign) || charaGrahas(links, p.sign).some((g) => linkOpen(house, g, o))
}
