/**
 * T1-09 Yoga Figures, the rings phase (docs/spec/redesign/IN-yoga.md; INSTRUMENTS-PORT §6.5): the pure model of the
 * card. What the figure rings and why, its checks (fail closed), its rule line's tags, its spoken lines, its caption's
 * fit ladders and its edge. Formatting and lookups only (D24): the participants, the presence and every decision are the
 * engine's (`YogaResultItem`); the words are `model/yogas.ts`'s.
 */
import type { ChartResult, DisplaySettings, PlanetId, YogaResultItem } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { grahaName } from '../../model/nameForms'
import { pointAbbr, pointEnglish, type LabelMode } from '../../model/names'
import * as Y from '../../model/yogas'
import { fail, pass, type CheckResult } from '../kit/checks'

/** The registry key and the collapse surface (IN-yoga §1). */
export const YOGA_ID = 'yoga'
export const YOGA_SURFACE = 'yogas'

/** The card's chrome around its body (kit: padding 12 + title 28 + gap 6 + rule 18 + padding 12). */
export const CARD_CHROME = 76
/** The card's padding across (kit: 16 on each side, open or collapsed). */
export const CARD_PAD_X = 32
/** The view's tiers (yogas.css container queries, S2 §3.2): compact at 999 px and under, stacked at 860 and under. */
export const COMPACT_MAX = 999
export const STACK_MAX = 860
/** The chart's box past its edge s (ChartView's pad of 1 on each side). */
export const CHART_PAD = 2
/** The row's gap between the segment and the card under it (yogas.css, column 2's own gap). */
export const ROW_GAP = 8
/** The segment's row (I1): a small Segmented, 24 px labels in 2 px padding. */
export const SEG_H = 28
/**
 * The least edge the figure is drawn at (IN-yoga §1, §2): the unit test holds every ring-able token's ring clean from
 * here to EDGE_MAX on its four charts in all three styles at DPR 1 and 2, in Latin labels and in Devanagari labels on
 * their measured ink; below it the eight grahas of 1962-02-04 17:30 New Delhi in one South cell let rings touch (to 383
 * in Latin, to 394 in Devanagari, whose ū hangs 0.13 em past its advance: `ringOverhang`).
 */
export const EDGE_FLOOR = 395
/** The largest edge the figure takes: the last of size class L (DESIGN §4.1; XL from 600). */
export const EDGE_MAX = 599
/** The caption column's least width, and its gap to the chart. */
export const CAPTION_MIN = 200
export const BODY_GAP = 16

/** The view's tier (yogas.css container queries): wide over COMPACT_MAX, stacked at STACK_MAX and under. */
export type Tier = 'wide' | 'compact' | 'stacked'

export function tierOf(rootW: number): Tier {
  return rootW <= STACK_MAX ? 'stacked' : rootW > COMPACT_MAX ? 'wide' : 'compact'
}

/**
 * Where the figure stands and its edge (IN-yoga §1). `segment` (the wide and compact tiers): column 2 holds the
 * `Yoga detail` segment and, under it, the conditions card (its default) or the figure card, whose chart fills the
 * row's height `fill` under the segment and the card's chrome, capped by a CAPTION_MIN column beside it in the card's
 * inner width `inner`; `stacked`: the figure card between the list and the conditions card, its edge the width's. Never
 * under EDGE_FLOOR or over EDGE_MAX.
 */
export function figurePlace(fill: number, tier: Tier, inner: number): { place: 'segment' | 'stacked'; s: number } {
  const byWidth = Math.floor(inner - CHART_PAD - BODY_GAP - CAPTION_MIN)
  const edge = (byHeight: number): number => Math.max(EDGE_FLOOR, Math.min(EDGE_MAX, byHeight, byWidth))
  if (tier === 'stacked') return { place: 'stacked', s: edge(Infinity) }
  return { place: 'segment', s: edge(Math.floor(fill - SEG_H - ROW_GAP - CARD_CHROME - CHART_PAD)) }
}

/**
 * The time a mount's next first paint is timed from (MeasuredMount's attach rule, IN-yoga §9): its first render's
 * `since`; after a teardown (`tornAt`) that followed a recorded first paint (an Activity hidden and shown again), the
 * attach `now`, never the time it stood hidden; after one before it (StrictMode's rehearsal), `since` with the time
 * torn down left out.
 */
export function attachSince(c: { since: number; tornAt: number | null; recorded: boolean }, now: number): number {
  if (c.tornAt === null) return c.since
  return c.recorded ? now : c.since + (now - c.tornAt)
}

/** Why the figure rings what it rings (IN-yoga §2, §6). */
export type RingReason = 'ringed' | 'absent' | 'varies' | 'none'

/**
 * The grahas ringed: the engine's participants, unless the birth time decides them (`participantsVary`), when nothing
 * is ringed. `none`: a present yoga whose engine lists no participant.
 */
export function ringOf(item: Pick<YogaResultItem, 'participants' | 'present' | 'applicable' | 'presenceVaries' | 'participantsVary'>): { ring: PlanetId[]; reason: RingReason } {
  if (Y.participantsVary(item)) return { ring: [], reason: 'varies' }
  if (item.participants.length) return { ring: [...item.participants], reason: 'ringed' }
  return { ring: [], reason: item.present ? 'none' : 'absent' }
}

/** The rings check's label (IN-yoga §3). */
export const RINGED_LABEL = 'ringed = engine'

/**
 * `ringed = engine` (IN-yoga §3): every participant is one of the nine grahas and a body of the chart with a sign (so
 * the D1 chart draws its token and can ring it), and, once the chart has drawn (`drawn`: the tokens it ringed), the
 * drawn rings are the engine's participants, no more and no fewer. A failure withholds the drawing (T-FAIL). Null where
 * the birth time decides the participants (`participantsVary`): nothing is ringed, so there is no set to hold to the
 * engine's, and a check mark there would vouch for grahas the figure does not show (the caption's varies line says why).
 */
export function checkRinged(item: Pick<YogaResultItem, 'participants' | 'present' | 'applicable' | 'presenceVaries' | 'participantsVary'>, chart: Pick<ChartResult, 'bodies'>, drawn: readonly string[] | null): CheckResult | null {
  const { ring, reason } = ringOf(item)
  if (reason === 'varies') return null
  const bad = item.participants.filter((p) => !(PLANET_IDS as readonly string[]).includes(p) || !Number.isInteger(chart.bodies[p]?.sign))
  if (bad.length) return fail('participants', RINGED_LABEL, `participant ${bad.join(', ')} is not a graha of this chart's bodies, so the chart cannot ring it`)
  if (drawn) {
    const want = [...ring].sort().join(', ')
    const got = [...drawn].sort().join(', ')
    if (want !== got) return fail('participants', RINGED_LABEL, `the chart ringed ${got || 'no graha'}, the engine's participants are ${want || 'none'}`)
  }
  return pass('participants', RINGED_LABEL)
}

/** The rule's disputes (S2 §6.8) with their yogas §11 ids. */
export function disputesOf(item: Pick<YogaResultItem, 'id' | 'ruleVariant'>): Y.Reading[] {
  return Y.ruleDisputes(item)
}

/** The `disputed` tag's title (IN-yoga §3): the Q ids, the reading in force and the other readings, in words. */
export function disputedTitle(item: Pick<YogaResultItem, 'id' | 'key' | 'ruleVariant' | 'conditions'>, readings: readonly Y.Reading[]): string {
  const qs = readings.map((r) => r.q)
  const ids = qs.length > 1 ? `${qs.slice(0, -1).join(', ')} and ${qs.at(-1)!}` : (qs[0] ?? '')
  const rule = Y.rulePhrase(item)
  const inForce = rule ? `In force: ${Y.plainText(rule)}.` : `In force: ${Y.RULE_NOT_DESCRIBED}.`
  const others = readings.map((r) => {
    const p = Y.readingParts(r)
    return `${p.lead}${Y.plainText(p.parts)}${p.tail}`
  })
  return [`Disputed, yogas section 11 ${ids}.`, inForce, ...others].join(' ')
}

const MAHAPURUSHA = ['mahapurusha.ruchaka', 'mahapurusha.bhadra', 'mahapurusha.hamsa', 'mahapurusha.malavya', 'mahapurusha.sasa']
const VIPARITA = ['viparita.harsha', 'viparita.sarala', 'viparita.vimala']

/**
 * The yogas §11 rows marked DISPUTED, each with the yogas whose rule it shapes and, where the row is one rule
 * variant's, that variant (IN-yoga §3), copied from docs/spec/yogas.md §11, not from the readings: Q5 is Gajakesarī's
 * inimical-sign clause, which only `bphs-36.3` has; Q6 is the Lagna clause of Kemadruma's `bphs-37.11`.
 */
const SECTION_11: readonly { q: string; ids: readonly string[]; variant?: string }[] = [
  { q: 'Q1', ids: ['raja'] },
  { q: 'Q3', ids: VIPARITA },
  { q: 'Q5', ids: ['gajakesari'], variant: 'bphs-36.3' },
  { q: 'Q6', ids: ['kemadruma'], variant: 'bphs-37.11' },
  { q: 'Q7', ids: MAHAPURUSHA },
  { q: 'Q9', ids: ['amala'] },
  { q: 'Q10', ids: ['adhi'] },
  { q: 'Q11', ids: ['neechabhanga'] },
  { q: 'Q12', ids: ['chandraMangala'] },
  { q: 'Q13', ids: ['budhaditya'] },
  { q: 'Q15', ids: ['amala'] },
  { q: 'Q18', ids: VIPARITA },
  { q: 'Q19', ids: ['neechabhanga'] },
  { q: 'Q20', ids: ['gajakesari'] },
  { q: 'Q21', ids: ['kemadruma'] },
  { q: 'Q22', ids: ['raja'] },
  { q: 'Q23', ids: ['raja'] },
]

/** The yogas §11 DISPUTED ids that shape an item's rule (`SECTION_11`), in the table's order. */
export function section11Of(item: Pick<YogaResultItem, 'id' | 'ruleVariant'>): string[] {
  return SECTION_11.filter((r) => r.ids.includes(item.id) && (r.variant === undefined || r.variant === item.ruleVariant)).map((r) => r.q)
}

/**
 * `disputes named` (IN-yoga §3): the readings' Q ids are exactly yogas §11's for the item (`section11Of`), and the
 * `disputed` tag's title names each. Fails on a reading §11 does not list, a §11 row with no reading, or an id the
 * title leaves out.
 */
export function checkDisputes(item: Pick<YogaResultItem, 'id' | 'ruleVariant'>, readings: readonly Y.Reading[], title: string): CheckResult {
  const label = 'disputes named'
  const want = section11Of(item)
  const got = readings.map((r) => r.q)
  const missing = want.filter((q) => !got.includes(q))
  const extra = got.filter((q) => !want.includes(q))
  const unnamed = got.filter((q) => !new RegExp(`\\b${q}\\b`).test(title))
  const why = [
    missing.length ? `yogas section 11 ${missing.join(', ')} has no reading here` : '',
    extra.length ? `the reading ${extra.join(', ')} is not a yogas section 11 dispute of this rule` : '',
    unnamed.length ? `the tag does not name ${unnamed.join(', ')}` : '',
  ].filter(Boolean)
  return why.length === 0 ? pass('disputes', label) : fail('disputes', label, why.join('; '))
}

/**
 * A rule line tag as the figure sets it: RuleLine's `RuleTag` (ui/RuleLine.tsx) in the one kind the figure uses.
 * Declared here, not imported, so this DOM-free model (and its unit test, typechecked without JSX) never loads a .tsx
 * module (as karaka/layout.ts's `KlRuleTag`); YogaFigures hands it to RuleLine, which takes it as a RuleTag.
 */
export interface FigureRuleTag {
  text: string
  kind: 'variant'
  title?: string
}

/**
 * The rule line's tags (IN-yoga §3): the rule a setting chooses, in the Settings option's words, and `disputed`. No
 * catalogue tag (an engine id, one fixed value) and no `unverified` tag (the caption's shared badge marks it, W6).
 */
export function ruleTags(item: Pick<YogaResultItem, 'id' | 'key' | 'ruleVariant' | 'conditions'>, readings: readonly Y.Reading[]): FigureRuleTag[] {
  const tags: FigureRuleTag[] = []
  const setting = Y.VARIANT_SETTING[item.id]
  const label = setting ? Y.optionLabel(setting, item.ruleVariant) : null
  if (label) tags.push({ text: `rule ${label}`, kind: 'variant', title: Y.ruleInForceTitle(item.id, item.ruleVariant) ?? undefined })
  if (readings.length) tags.push({ text: 'disputed', kind: 'variant', title: disputedTitle(item, readings) })
  return tags
}

/**
 * The instance in IAST with its grahas by their IAST names, `Rāja Maṅgala–Śukra` (W1's `instanceLabel`): with its
 * marks folded (`latinName`), the spoken lines' name, one line per instance in every label mode (IN-yoga §5).
 */
export function instanceIast(item: Pick<YogaResultItem, 'id' | 'key' | 'flags'>): string {
  const l = Y.instanceLabel(item, 'iast')
  return l.grahas.length ? `${l.name.text} ${l.grahas.map((p) => grahaName(p, 'iast')).join(l.sep)}` : l.name.text
}

/**
 * The instance as the list, the caption and the rule line write it (IN-yoga §3, §4): `Y.instanceText` in the label mode
 * (`Rāja Ma–Ve`, `नीचभङ्ग चन्द्र`). Under Devanagari labels (or Devanagari abbreviations) the rule line,
 * whose kit runs tag IAST only (§12 IK), writes the IAST mode's text with the Latin abbreviations, so no Devanagari run
 * stands there untagged; the caption keeps the label mode.
 */
export function instanceWords(item: Pick<YogaResultItem, 'id' | 'key' | 'flags'>, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>, onRuleLine = false): { full: string; name: string } {
  const latin = onRuleLine && (mode === 'hi' || display.labels.script === 'hi')
  const m: LabelMode = latin ? 'iast' : mode
  const l = Y.instanceLabel(item, m)
  return { full: Y.instanceText(l, m, latin ? { labels: { ...display.labels, script: 'en' } } : display), name: l.name.text }
}

/** A text with its marks folded into Latin letters (A11Y-008: a spoken `<li>` cannot tag an IAST run). */
export function latinName(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '')
}

type FigureItem = Pick<YogaResultItem, 'id' | 'key' | 'flags' | 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries' | 'participantsVary'>

const lower = (t: string): string => t.replace(/^./, (c) => c.toLowerCase())
const upper = (t: string): string => t.replace(/^./, (c) => c.toUpperCase())

/** `Figure: Raja Mangala–Sukra, present` (an unverified instance `(unverified)` after its name, W6): Latin letters only. */
function figureHead(item: FigureItem): string {
  const unverified = Y.instanceLabel(item, 'iast').unverified ? ' (unverified)' : ''
  return `Figure: ${latinName(instanceIast(item))}${unverified}, ${lower(Y.statusText(item))}`
}

/**
 * Why nothing is ringed, in words (IN-yoga §4, §5): the caption's rungs, widest first, the first of which the spoken
 * lines say, so the seen and the heard reason are one text.
 */
export const NOTHING_RINGED: Readonly<Record<Exclude<RingReason, 'ringed'>, readonly string[]>> = {
  absent: ['No graha ringed: the yoga is not present', 'No graha ringed: not present', 'No graha ringed'],
  varies: ['No graha ringed: its grahas vary with the birth time', 'No graha ringed: grahas vary', 'No graha ringed'],
  none: ['No graha ringed: the engine names no graha for this yoga', 'No graha ringed: none named', 'No graha ringed'],
}

/**
 * The ringed clause in words (IN-yoga §5), lower case: the ringed line's and the chart's figure item's. The grahas by
 * their English names, Latin letters only (`Rahu`: Rāhu and Ketu have no English name but their IAST, A11Y-008).
 */
function ringedClause(ring: readonly PlanetId[], reason: RingReason): string {
  if (reason === 'ringed') return `ringed: ${ring.map((p) => latinName(pointEnglish(p))).join(', ')}; every other graha dimmed`
  return lower(NOTHING_RINGED[reason][0]!)
}

/** The figure's first spoken line: `Figure: Gajakesari, not present.` */
export function figureLine(item: FigureItem): string {
  return `${figureHead(item)}.`
}

/** The ringed line in words (IN-yoga §5): `Ringed: Moon, Jupiter; every other graha dimmed.` */
export function ringedLine(ring: readonly PlanetId[], reason: RingReason): string {
  return `${upper(ringedClause(ring, reason))}.`
}

/** The figure in the chart's own spoken list: the first two lines as one sentence (IN-yoga §5). */
export function chartFigureLine(item: FigureItem, ring: readonly PlanetId[], reason: RingReason): string {
  return `${figureHead(item)}; ${ringedClause(ring, reason)}.`
}

/** The chart's style in words (the card's note, the spoken chart line). */
export const STYLE_WORD: Readonly<Record<DisplaySettings['chartStyle'], string>> = { north: 'North', south: 'South', east: 'East' }

/** The chart's traditional name (IN-yoga §1: the card's note and the chart's title; never `D1`). */
export const CHART_NAME = 'Rāśi'

/** The rule line's words the spoken lines read (RuleLine's props, declared here: see FigureRuleTag). */
export interface FigureRule {
  what: string
  source: string
  tags: readonly FigureRuleTag[]
  checks: readonly CheckResult[]
}

/**
 * The card's spoken lines (IN-yoga §5), Latin letters only: the figure, the rings, the chart, the rule line, the checks.
 * `chartLine` is the chart's own accessible name.
 */
export function spokenLines(o: { item: FigureItem; ring: readonly PlanetId[]; reason: RingReason; chartLine: string; rule: FigureRule; withheld: CheckResult | null }): string[] {
  const tags = o.rule.tags.map((t) => latinName(t.text))
  const rule = `Rule · ${latinName(o.rule.what)} · ${latinName(o.rule.source)}${tags.length ? ` · ${tags.join(' · ')}` : ''}`
  const lines = [figureLine(o.item)]
  if (o.withheld) lines.push(`Figure withheld: ${o.withheld.withheldText}.`)
  else lines.push(ringedLine(o.ring, o.reason), o.chartLine)
  lines.push(rule)
  if (o.rule.checks.length) lines.push(`Checks: ${o.rule.checks.map((c) => c.text).join(' · ')}`)
  return lines
}

/** The caption's three lines, each a ladder of rungs widest first (IN-yoga §4), as plain text for the measure. */
export interface CaptionRungs {
  name: string[]
  status: string[]
  ringed: string[]
}

/**
 * The status line's rungs (IN-yoga §4), widest first: the conditions card's words (`Y.statusText`), then shorter forms
 * that keep every qualifier it states (the working moment of an unknown time, a cancellation in force, a minor yoga),
 * so no rung says less than the first; the line's title is always the first.
 */
export function statusRungs(item: Pick<YogaResultItem, 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries'>): string[] {
  const word = Y.groupHeading(item.present, false)
  const v = Y.presenceVaries(item)
  const q = !item.present ? null : item.cancellations.some((c) => c.applies) ? 'cancelled' : item.minor ? 'minor' : null
  const rungs = [Y.statusText(item), `${Y.groupHeading(item.present, v)}${q ? `; ${q}, not counted` : ''}`, `${word}${v ? ', varies' : ''}${q ? `; ${q}` : ''}`]
  return [...new Set(rungs)]
}

/** A graha as the caption's ringed line writes it: the name in the label mode, else its abbreviation. */
export function captionRungs(item: Pick<YogaResultItem, 'id' | 'key' | 'flags' | 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries' | 'participantsVary'>, ring: readonly PlanetId[], reason: RingReason, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>): CaptionRungs {
  const inst = Y.instanceLabel(item, mode)
  const name = inst.name.text
  const withInst = instanceWords(item, mode, display).full
  const names = ring.map((p) => grahaName(p, mode)).join(', ')
  const abbrs = ring.map((p) => pointAbbr(p, display)).join(', ')
  const ringed = reason === 'ringed' ? [`Ringed: ${names}`, `Ringed: ${abbrs}`] : [...NOTHING_RINGED[reason]]
  return { name: withInst === name ? [name] : [withInst, name], status: statusRungs(item), ringed: [...new Set(ringed)] }
}

/** The caption's type (yogas.css `.yf-name`, `.yf-line`): the name 600 13 px, the other lines 400 12 px. */
export const NAME_PX = 13
export const LINE_PX = 12
/** A Devanagari run's size against its line's (base.css `[lang='sa-Deva']`: a label is never smaller, 1.1em). */
export const DEVA_EM = 1.1

/** A caption text's runs: Devanagari (`deva`, tagged `sa-Deva`) and the rest, in order (a space joining two Devanagari words stays in the run). */
export function captionRuns(text: string): { text: string; deva: boolean }[] {
  return text
    .split(/([\u0900-\u097F]+(?:[\s–]+[\u0900-\u097F]+)*)/u)
    .map((t, i) => ({ text: t, deva: i % 2 === 1 }))
    .filter((r) => r.text !== '')
}

/** A text's width (fractional px) in a face at a size and weight: the UI family's, or the Devanagari family's. */
export type FaceMeasure = (text: string, px: number, weight: 400 | 600, deva: boolean) => number

/** A caption line's drawn width: each run in its own face, a Devanagari run at DEVA_EM of the line's size. */
export function captionWidth(text: string, px: number, weight: 400 | 600, measure: FaceMeasure): number {
  return captionRuns(text).reduce((w, r) => w + measure(r.text, r.deva ? px * DEVA_EM : px, weight, r.deva), 0)
}

/**
 * The rung of each caption line that fits `room` (fractional px, never rounded: S13-A2), or -1 (the line is dropped;
 * never an ellipsis). Before the column's box is known (`room` null), the widest rungs.
 */
export function fitCaption(r: CaptionRungs, room: number | null, measure: FaceMeasure): { name: number; status: number; ringed: number } {
  if (room === null) return { name: 0, status: 0, ringed: 0 }
  // the kit's `fitLadder` rule (the first rung within the room to 1e-9 px, else -1), written out: kit/measure.ts holds
  // the DOM measure too, outside the node typecheck the unit test puts this model under (IN-yoga §12 IK)
  const fit = (rungs: readonly string[], px: number, weight: 400 | 600): number => rungs.findIndex((t) => captionWidth(t, px, weight, measure) <= room + 1e-9)
  return { name: fit(r.name, NAME_PX, 600), status: fit(r.status, LINE_PX, 400), ringed: fit(r.ringed, LINE_PX, 400) }
}

/** The ids of the chart's natal grahas the figure dims (every other graha while one is ringed). */
export function dimmedOf(ring: readonly PlanetId[]): PlanetId[] {
  return ring.length ? PLANET_IDS.filter((p) => !ring.includes(p)) : []
}
