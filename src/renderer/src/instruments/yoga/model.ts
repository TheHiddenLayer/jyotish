/**
 * T1-09 Yoga Figures (docs/spec/redesign/IN-yoga.md; INSTRUMENTS-PORT §6.5): the pure model of the card. What the
 * figure rings and why, the marks it draws from the engine's refs (lit, dashed, dotted, hatched bhāvas and the badges,
 * IN-yoga §13), Show how's steps, its checks (fail closed), its rule line's tags, its spoken lines, its caption's fit
 * ladders and its edge. Formatting, lookups and unions of the engine's lists only (D24): the participants, the presence,
 * the refs and every decision are the engine's (`YogaResultItem`); the words are `model/yogas.ts`'s and IR-YO's.
 */
import type { ChartResult, DisplaySettings, PlanetId, PointId, YogaCondition, YogaResultItem, YogaRuleCheck } from '@shared/types'
import { PLANET_IDS, POINT_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { figShown, stepShown, type BadgeSpec, type FigureDrawn, type FigureMark, type FigureMarks, type UnplacedBadge } from '../../model/chartScene'
import { VARIES_TITLE } from '../../components/planetFacts'
import { VARIES } from '../../model/labels'
import { grahaName } from '../../model/nameForms'
import { pointAbbr, pointEnglish, sanskritMode, signEnglish, signName, type LabelMode } from '../../model/names'
import * as Y from '../../model/yogas'
import { fail, pass, type CheckResult } from '../kit/checks'
import { DEVA_EM, fitLadder } from '../kit/fit'
import { ruleInForce, tagSaid, type RuleTag } from '../kit/rule'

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
 * Where the figure stands and its edge (IN-yoga §1). `segment` (the wide and compact tiers): the view bar's
 * `Yoga detail` segment picks column 2's one card, the conditions card (its default) or the figure card, whose chart
 * fills the row's height `fill` under the card's chrome (the card stands at the row's top, C58), capped by a
 * CAPTION_MIN column beside it in the card's inner width `inner`; `stacked`: the figure card between the list and the
 * conditions card, its edge the width's. Never under EDGE_FLOOR or over EDGE_MAX.
 */
export function figurePlace(fill: number, tier: Tier, inner: number): { place: 'segment' | 'stacked'; s: number } {
  const byWidth = Math.floor(inner - CHART_PAD - BODY_GAP - CAPTION_MIN)
  const edge = (byHeight: number): number => Math.max(EDGE_FLOOR, Math.min(EDGE_MAX, byHeight, byWidth))
  if (tier === 'stacked') return { place: 'stacked', s: edge(Infinity) }
  return { place: 'segment', s: edge(Math.floor(fill - CARD_CHROME - CHART_PAD)) }
}

/** What a first paint was timed from (the kit's `firstPaintFrom`, IK.md §7): a mount's first render, or a show. */
export type PaintFrom = 'mount' | 'show'

/**
 * The time a mount's next first paint is timed from, and what that is (MeasuredMount's attach rule, IN-yoga §9): its
 * first render's `since`, a `mount`; after a teardown (`tornAt`) that followed a recorded first paint (an Activity
 * hidden and shown again), the attach `now`, never the time it stood hidden, a `show`; after one before it
 * (StrictMode's rehearsal), `since` with the time torn down left out, still what it was.
 */
export function attachTiming(c: { since: number; tornAt: number | null; recorded: boolean; from: PaintFrom }, now: number): { since: number; from: PaintFrom } {
  if (c.tornAt === null) return { since: c.since, from: c.from }
  return c.recorded ? { since: now, from: 'show' } : { since: c.since + (now - c.tornAt), from: c.from }
}

/** Why the figure rings what it rings (IN-yoga §2, §4). */
export type RingReason = 'ringed' | 'absent' | 'none'

/** What the figure rings: the grahas, why, and whether the birth time decides them (dotted rings, IN-yoga §2, §6). */
export interface Ring {
  ring: PlanetId[]
  reason: RingReason
  varies: boolean
}

type RingItem = Pick<YogaResultItem, 'participants' | 'present' | 'applicable' | 'presenceVaries' | 'participantsVary'>

/**
 * The grahas ringed: the engine's participants at the working moment. `varies` where the engine says they differ
 * within the birth day (`participantsVary`), whether or not any is ringed now: the grahas ringed are dotted, and where
 * none is ringed at the working moment its nothing-ringed line is in the varies mark, since at another instant the
 * yoga has grahas (Harṣa absent at noon, present with the 6th lord at other instants; IN-yoga §4, §6). `absent`:
 * nothing to ring (the yoga is not present at the working moment); `none`: a present yoga whose engine lists no
 * participant.
 */
export function ringOf(item: RingItem): Ring {
  const varies = Y.participantsVary(item)
  if (item.participants.length) return { ring: [...item.participants], reason: 'ringed', varies }
  return { ring: [], reason: item.present ? 'none' : 'absent', varies }
}

/** The rings check's label (IN-yoga §3). */
export const RINGED_LABEL = 'ringed = engine'

/**
 * `ringed = engine` (IN-yoga §3): every participant is one of the nine grahas and a body of the chart with a sign (so
 * the D1 chart draws its token and can ring it), and, once the chart has drawn (`drawn`: the tokens it ringed), the
 * drawn rings are the engine's participants, no more and no fewer. A failure withholds the drawing (T-FAIL). Where the
 * birth time decides the participants it holds the working moment's, which the figure rings dotted.
 */
export function checkRinged(item: RingItem, chart: Pick<ChartResult, 'bodies'>, drawn: readonly string[] | null): CheckResult {
  const { ring } = ringOf(item)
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

/** A reading as the conditions card's Readings list writes it, in plain words with its source. */
function readingWords(r: Y.Reading): string {
  const p = Y.readingParts(r)
  return `${p.lead}${Y.plainText(p.parts)}${p.tail}`
}

/**
 * The `disputed` tag's title (IN-yoga §3): the reading in force and the other readings with their sources, in words. No
 * developer-spec ids: the Q column is the check's evidence, never shown as text (S2's model).
 */
export function disputedTitle(item: Pick<YogaResultItem, 'id' | 'key' | 'ruleVariant' | 'conditions'>, readings: readonly Y.Reading[]): string {
  const rule = Y.rulePhrase(item)
  const inForce = rule ? `In force: ${Y.plainText(rule)}.` : `In force: ${Y.RULE_NOT_DESCRIBED}.`
  return ['Disputed.', inForce, ...readings.map(readingWords)].join(' ')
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
 * `disputed` tag's title states each reading. Fails on a reading §11 does not list, a §11 row with no reading, or a
 * reading the title leaves out.
 */
export function checkDisputes(item: Pick<YogaResultItem, 'id' | 'ruleVariant'>, readings: readonly Y.Reading[], title: string): CheckResult {
  const label = 'disputes named'
  const want = section11Of(item)
  const got = readings.map((r) => r.q)
  const missing = want.filter((q) => !got.includes(q))
  const extra = got.filter((q) => !want.includes(q))
  const unnamed = readings.filter((r) => !title.includes(readingWords(r))).map((r) => r.q)
  const why = [
    missing.length ? `yogas section 11 ${missing.join(', ')} has no reading here` : '',
    extra.length ? `the reading ${extra.join(', ')} is not a yogas section 11 dispute of this rule` : '',
    unnamed.length ? `the tag does not state the reading ${unnamed.join(', ')}` : '',
  ].filter(Boolean)
  return why.length === 0 ? pass('disputes', label) : fail('disputes', label, why.join('; '))
}

/**
 * A rule line tag as the figure sets it: the kit's `RuleTag` (kit/rule.ts, DOM-free) in the two kinds the figure uses,
 * the rule a setting chooses (`variant`) and the dispute (`disputed`, heard as its words alone, IN-yoga §3);
 * YogaFigures hands it to RuleLine, which takes it as a RuleTag.
 */
export interface FigureRuleTag extends Pick<RuleTag, 'text' | 'title'> {
  kind: Extract<RuleTag['kind'], 'disputed' | 'variant'>
}

/**
 * The variant tag's title (IN-yoga §3; SCOPE C89): the rule in force by its Settings option, the setting's other value
 * and where it is set; null for a yoga no setting chooses.
 */
export function variantTitle(id: string, value: string): string | null {
  const key = Y.VARIANT_SETTING[id]
  const label = key ? Y.optionLabel(key, value) : null
  if (!key || !label) return null
  const others = Y.otherOptionLabels(key, value)
  const other = others.length ? ` The other value${others.length > 1 ? 's' : ''} of this setting: ${others.join('; ')}.` : ''
  return `Rule in force: ${label}.${other} ${Y.settingsSentence(key)}`
}

/**
 * The rule line's tags (IN-yoga §3): the rule a setting chooses (kind `variant`) and the dispute (kind `disputed`, heard
 * `disputed`, never `in force: disputed`). The rule in force is the Settings option's words as the kit's `ruleInForce`
 * sets them beside the line's source (`rule in force` where they are the source, `rule in force (from the Moon only)`
 * where they begin with it; SCOPE C89, C108), so the spoken lines say the tag the line draws. No catalogue tag (an engine
 * id, one fixed value) and no `unverified` tag (the caption's shared badge marks it, W6).
 */
export function ruleTags(item: Pick<YogaResultItem, 'id' | 'key' | 'ruleVariant' | 'conditions' | 'source'>, readings: readonly Y.Reading[]): FigureRuleTag[] {
  const tags: FigureRuleTag[] = []
  const setting = Y.VARIANT_SETTING[item.id]
  const label = setting ? Y.optionLabel(setting, item.ruleVariant) : null
  if (label) {
    const [set] = ruleInForce([{ text: label, kind: 'variant', title: variantTitle(item.id, item.ruleVariant) ?? undefined }], Y.sourceDisplay(item.source).short)
    tags.push({ text: set!.text, kind: 'variant', title: set!.title })
  }
  if (readings.length) tags.push({ text: 'disputed', kind: 'disputed', title: disputedTitle(item, readings) })
  return tags
}

/**
 * The instance as the list, the caption and the rule line write it (IN-yoga §3, §4): `Y.instanceText` in the label mode
 * (`Rāja Ma–Ve`, `नीचभङ्ग चन्द्र`); the rule line tags its Devanagari runs `sa-Deva` as the caption does. `spoken`: the
 * instance as the spoken lines say it (§5, Latin letters only), under Devanagari labels (or Devanagari abbreviations) the
 * IAST mode's text with the Latin abbreviations, so `latinName` folds it to Latin letters.
 */
export function instanceWords(item: Pick<YogaResultItem, 'id' | 'key' | 'flags'>, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>, spoken = false): { full: string; name: string } {
  const latin = spoken && (mode === 'hi' || display.labels.script === 'hi')
  const m: LabelMode = latin ? 'iast' : mode
  const l = Y.instanceLabel(item, m)
  return { full: Y.instanceText(l, m, latin ? { labels: { ...display.labels, script: 'en' } } : display), name: l.name.text }
}

/** A text with its marks folded into Latin letters (A11Y-008: a spoken `<li>` cannot tag an IAST run). */
export function latinName(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '')
}

type FigureItem = Pick<YogaResultItem, 'id' | 'key' | 'flags' | 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries' | 'participantsVary' | 'applicabilityReason'>

/**
 * Why the outcome varies with the birth time (IN-yoga §4, §5): the engine's reason (`applicabilityReason`) in the
 * conditions card's sentence, the Lagna in its English name; null where the outcome does not vary or the engine gives
 * no reason.
 */
export function statusReason(item: Pick<YogaResultItem, 'applicable' | 'presenceVaries' | 'applicabilityReason'>): string | null {
  const r = Y.unknownTimeReason(item)
  return r === null ? null : Y.APPLICABILITY_SENTENCES[r]
}

/**
 * The status line's title (IN-yoga §4): where the outcome varies, VARIES_TITLE, the reason (`statusReason`) and the full
 * status; else the full status where the line is shortened, and none where it shows its full words.
 */
export function statusTitle(item: Pick<YogaResultItem, 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries' | 'applicabilityReason'>, shortened: boolean): string | undefined {
  const full = Y.statusText(item)
  if (!Y.presenceVaries(item)) return shortened ? full : undefined
  return [VARIES_TITLE, statusReason(item), full].filter((t) => t !== null).join(' ')
}

const lower = (t: string): string => t.replace(/^./, (c) => c.toLowerCase())
const upper = (t: string): string => t.replace(/^./, (c) => c.toUpperCase())

/**
 * `Figure: Raja Ma–Ve, present` (IN-yoga §5): the instance as the spoken lines say it (`what`, `instanceWords(…, true)`),
 * so one instance is spoken one way on every line; an unverified instance `(unverified)` after its name (W6); where the
 * outcome varies, the status with the varies words the caption's status line speaks (R-K). Latin letters only.
 */
function figureHead(item: FigureItem, what: string): string {
  const unverified = Y.instanceLabel(item, 'iast').unverified ? ' (unverified)' : ''
  return `Figure: ${latinName(what)}${unverified}, ${lower(Y.statusText(item))}${Y.presenceVaries(item) ? ` (${VARIES})` : ''}`
}

/**
 * Why nothing is ringed, in words (IN-yoga §4, §5): the caption's rungs, widest first, the first of which the spoken
 * lines say, so the seen and the heard reason are one text. An absent yoga's is the bare clause: the status line above
 * it already says not present.
 */
export const NOTHING_RINGED: Readonly<Record<Exclude<RingReason, 'ringed'>, readonly string[]>> = {
  absent: ['No graha ringed'],
  none: ['No graha ringed: the engine names no graha for this yoga', 'No graha ringed: none named', 'No graha ringed'],
}

/**
 * The ringed clause in words (IN-yoga §5), lower case: the ringed line's and the chart's figure item's. The grahas by
 * their English names, Latin letters only (`Rahu`: Rāhu and Ketu have no English name but their IAST, A11Y-008), with
 * the varies words where the birth time decides them, the nothing-ringed reason included (`No graha ringed (varies
 * with birth time)`: the conditions card's empty Grahas value, `none, varies with birth time`).
 */
function ringedClause(r: Ring): string {
  const v = r.varies ? ` (${VARIES})` : ''
  if (r.reason === 'ringed') return `ringed: ${r.ring.map((p) => latinName(pointEnglish(p))).join(', ')}${v}; every other graha dimmed`
  return `${lower(NOTHING_RINGED[r.reason][0]!)}${v}`
}

/** The figure's first spoken line: `Figure: Gajakesari, not present.` (`what`: the spoken instance). */
export function figureLine(item: FigureItem, what: string): string {
  return `${figureHead(item, what)}.`
}

/** The ringed line in words (IN-yoga §5): `Ringed: Moon, Jupiter; every other graha dimmed.` */
export function ringedLine(r: Ring): string {
  return `${upper(ringedClause(r))}.`
}

/**
 * The figure in the chart's own spoken list: the first two lines as one sentence (IN-yoga §5). The clause lines are the
 * card's spoken list's alone, which describes the chart's drawing (IN-yoga §13.6): said in both, each clause was heard
 * twice.
 */
export function chartFigureLine(item: FigureItem, what: string, r: Ring): string {
  return `${figureHead(item, what)}; ${ringedClause(r)}.`
}

/** The chart's style in words (the card's note, the spoken chart line). */
export const STYLE_WORD: Readonly<Record<DisplaySettings['chartStyle'], string>> = { north: 'North', south: 'South', east: 'East' }

/** The chart's traditional name (IN-yoga §1: the card's note and the chart's title; never `D1`). */
export const CHART_NAME = 'Rāśi'

/**
 * The chart's spoken line (IN-yoga §5): ChartView's own accessible name (`<title>, <Style> Indian chart, Lagna <sign>`,
 * `(varies with birth time)` after an open sign) with its marks folded, so the drawing is named one way.
 */
export function chartLineOf(style: DisplaySettings['chartStyle'], lagnaSign: number, open: boolean): string {
  return latinName(`${CHART_NAME}, ${STYLE_WORD[style]} Indian chart, Lagna ${signEnglish(lagnaSign)}${open ? ` (${VARIES})` : ''}`)
}

/** The rule line's words the spoken lines read (RuleLine's props, declared here: see FigureRuleTag). */
export interface FigureRule {
  what: string
  source: string
  tags: readonly FigureRuleTag[]
  checks: readonly CheckResult[]
}

/**
 * The card's spoken lines (IN-yoga §5, §13.6), Latin letters only: the figure (and, where its outcome varies, why:
 * `statusReason`), the rings, the clause lines, the chart,
 * the rule line, the checks. `chartLine` is the chart's own accessible name (`chartLineOf`); `said` is the spoken
 * instance (`instanceWords(…, true)`), one form on every line. The rule line's tags as its hidden words say them (the
 * kit's `tagSaid`: `rule in force`, `rule in force (from the Moon only)`, `disputed`; IN-yoga §3, W17).
 */
export function spokenLines(o: { item: FigureItem; ring: Ring; chartLine: string; rule: FigureRule; said: string; withheld: CheckResult | null; clauses?: readonly string[] }): string[] {
  const tags = o.rule.tags.map((t) => latinName(tagSaid(t)))
  const rule = `Rule · ${latinName(o.said)} · ${latinName(o.rule.source)}${tags.length ? ` · ${tags.join(' · ')}` : ''}`
  const reason = statusReason(o.item)
  const lines = [figureLine(o.item, o.said), ...(reason === null ? [] : [latinName(reason)])]
  if (o.withheld) lines.push(`Figure withheld: ${o.withheld.withheldText}.`)
  else lines.push(ringedLine(o.ring), ...(o.clauses ?? []), o.chartLine)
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

/** The ringed line's lead before its grahas (IN-yoga §4). */
export const RINGED_LEAD = 'Ringed: '

/**
 * A ringed line's grahas (IN-yoga §2, §4), each with the label mode it is written in, so the caption tags each one's
 * language (`Nm`): the chart's abbreviations in the label script (as `Ab` writes them, the form of the tokens, the
 * badges, the legend, the key and Show how's step line), so one card writes each graha one way; with `names`, their
 * names in the label mode (the line's title).
 */
export function ringedGrahas(r: Ring, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>, names = false): { text: string; mode: LabelMode }[] {
  if (names) return r.ring.map((p) => ({ text: grahaName(p, mode), mode }))
  const abMode: LabelMode = display.labels.script === 'hi' ? 'hi' : 'en'
  return r.ring.map((p) => ({ text: pointAbbr(p, display), mode: abMode }))
}

/** A ringed line's words (IN-yoga §4): `Ringed:` and the abbreviations; with `names`, the names (its title). */
export function ringedText(r: Ring, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>, names = false): string {
  return `${RINGED_LEAD}${ringedGrahas(r, mode, display, names)
    .map((g) => g.text)
    .join(', ')}`
}

/** The ringed line's rungs (IN-yoga §4): one, `Ringed:` and the abbreviations; where nothing is ringed, its reason's. */
function ringedRungs(r: Ring, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>): string[] {
  return r.reason === 'ringed' ? [ringedText(r, mode, display)] : [...NOTHING_RINGED[r.reason]]
}

/** The caption's ladders (IN-yoga §4): the yoga line's, the status line's and the ringed line's rungs, widest first. */
export function captionRungs(item: Pick<YogaResultItem, 'id' | 'key' | 'flags' | 'present' | 'minor' | 'cancellations' | 'applicable' | 'presenceVaries' | 'participantsVary'>, r: Ring, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>): CaptionRungs {
  const inst = Y.instanceLabel(item, mode)
  const name = inst.name.text
  const withInst = instanceWords(item, mode, display).full
  return { name: withInst === name ? [name] : [withInst, name], status: statusRungs(item), ringed: ringedRungs(r, mode, display) }
}

/** The caption's type (yogas.css `.yf-name`, `.yf-line`): the name 500 15 px, the other lines 400 12 px. */
export const NAME_PX = 15
export const NAME_WEIGHT = 500
export const LINE_PX = 12
/**
 * A caption text's runs: Devanagari words (`deva`, tagged `sa-Deva`) and the rest, in order (a space joining two
 * Devanagari words stays in the run). Devanagari digits (the numerals setting: `Bhāva १०`) are numbers, not Sanskrit
 * words: they stay in the plain run, at the line's own size, drawn by the digits' face.
 */
export function captionRuns(text: string): { text: string; deva: boolean }[] {
  return text
    .split(/([\u0900-\u0965\u0970-\u097F]+(?:[\s–]+[\u0900-\u0965\u0970-\u097F]+)*)/u)
    .map((t, i) => ({ text: t, deva: i % 2 === 1 }))
    .filter((r) => r.text !== '')
}

/** A text's width (fractional px) in a face at a size and weight: the UI family's, or the Devanagari family's. */
export type FaceMeasure = (text: string, px: number, weight: 400 | 500 | 600, deva: boolean) => number

/** A caption line's drawn width: each run in its own face, a Devanagari run at the kit's DEVA_EM of the line's size. */
export function captionWidth(text: string, px: number, weight: 400 | 500 | 600, measure: FaceMeasure): number {
  return captionRuns(text).reduce((w, r) => w + measure(r.text, r.deva ? px * DEVA_EM : px, weight, r.deva), 0)
}

/**
 * A legend row's box (yogas.css `.yf-opt`): 2 px of ground each side of its words and the comma after them, its left
 * margin giving 2 back (beside a head it keeps them, `headAlone`).
 */
export const ROW_PAD = 2
/** A legend line's hang (yogas.css `.yf-legend > li`): 1 em at the line's size. */
export const ROW_HANG = LINE_PX

/**
 * How a legend row stands (IN-yoga §13.3, §13.10): `whole` where its words, the comma after them (`end`, inside its box)
 * and its box's right ground fit the line it starts, kept on one line: the column (`room`) less the line's hang, or the
 * whole column for the first row of a line with no head (`first`: it starts the line's first line, which hangs
 * nothing); else `long`, one box over lines of its own; null before the column's width is known. Fractional, as the
 * caption's lines (S13-A2).
 */
export function rowFit(runs: readonly CaptionRun[], end: string, room: number | null, measure: FaceMeasure, first = false): 'whole' | 'long' | null {
  if (room === null) return null
  const w = captionWidth(runsText(runs), LINE_PX, 400, measure) + ROW_PAD + captionWidth(end, LINE_PX, 400, measure)
  return w <= room - (first ? 0 : ROW_HANG) ? 'whole' : 'long'
}

/** A legend line's head's separator (IN-yoga §13.10): drawn after the head only where its first row stands beside it. */
export const HEAD_SEP = ' · '

/**
 * Whether a legend line's head stands alone on its line (IN-yoga §13.3, §13.10): where its first row (its words and the
 * comma after them, with its box's ground on both sides: beside a head the row keeps its left ground, so the head's
 * separator never meets the row's outline) does not fit the column (`room`) after the head and its separator. A head
 * alone drops its separator, which would separate nothing, and its rows start on the next line at the hang. False for a
 * line with no head; null before the column's width is known.
 */
export function headAlone(line: Pick<ListedLine, 'head' | 'parts'>, room: number | null, measure: FaceMeasure): boolean | null {
  if (line.head.length === 0) return false
  if (room === null) return null
  const p = line.parts[0]
  if (!p) return true
  const w = captionWidth(runsText(line.head), LINE_PX, 400, measure) + 2 * ROW_PAD + captionWidth(`${runsText(p.runs)}${p.end}`, LINE_PX, 400, measure)
  return w > room
}

/** A head's runs as drawn (IN-yoga §13.10): without its separator where it stands alone (`headAlone`). */
export function headRuns(head: readonly CaptionRun[], alone: boolean): CaptionRun[] {
  if (!alone) return [...head]
  const last = head[head.length - 1]
  if (!last?.text.endsWith(HEAD_SEP)) return [...head]
  const cut = last.text.slice(0, -HEAD_SEP.length)
  return [...head.slice(0, -1), ...(cut ? [{ ...last, text: cut }] : [])]
}

/**
 * The rung of each caption line that fits `room` (fractional px, never rounded: S13-A2), or -1 (none fits: the line's
 * shortest rung wraps, `captionRung`; never an ellipsis). Before the column's box is known (`room` null), the widest rungs.
 */
export function fitCaption(r: CaptionRungs, room: number | null, measure: FaceMeasure): { name: number; status: number; ringed: number } {
  if (room === null) return { name: 0, status: 0, ringed: 0 }
  return { name: fitRung(r.name, NAME_PX, NAME_WEIGHT, room, measure), status: fitRung(r.status, LINE_PX, 400, room, measure), ringed: fitRung(r.ringed, LINE_PX, 400, room, measure) }
}

/**
 * The rung a caption line is drawn at (IN-yoga §4, ruling C21): the fitted rung, or where none fits (`fit` -1) the
 * shortest, wrapping at word boundaries (`wrap`), so a line is never dropped.
 */
export function captionRung(fit: number, ladder: readonly string[]): { i: number; wrap: boolean } {
  return fit >= 0 ? { i: fit, wrap: false } : { i: ladder.length - 1, wrap: true }
}

/** The kit's fit ladder (kit/fit.ts: the first rung within the room to 1e-9 px, else -1) on a caption line's drawn width. */
function fitRung(rungs: readonly string[], px: number, weight: 400 | 500 | 600, room: number, measure: FaceMeasure): number {
  return fitLadder(rungs, room, (t) => captionWidth(t, px, weight, measure))
}

/** The ids of the chart's natal grahas the figure dims (every other graha while one is ringed). */
export function dimmedOf(ring: readonly PlanetId[]): PlanetId[] {
  return ring.length ? PLANET_IDS.filter((p) => !ring.includes(p)) : []
}

// ---------------------------------------------------------------------------------------------------- the figures (§13)

/** A shown clause (IN-yoga §13.1) with its Show how step (1-based, group order) and whether the birth time decides it. */
export interface ShownClause {
  c: YogaCondition
  step: number
  varies: boolean
}

/** A condition's fields the birth time can change (IR-YO §4.4): its fact or its result. */
const clauseVaries = (c: Pick<YogaCondition, 'valueVaries' | 'passVaries'>): boolean => c.valueVaries === true || c.passVaries === true

/**
 * The clauses the figure draws (IR-YO §3.2, §4.2, as SCOPE C94 amends them): the clauses that decide the result. A group
 * of the item's own conditions holds when one of them passes (yogas §3: OR within a group, AND across); a present
 * item draws its passing conditions, an absent one the conditions of its failing groups, so a failing alternative of
 * a group that holds is drawn in neither. In group order (the groups as their letters first appear, each group's
 * clauses in rule order), each with its Show how step. The groups and their results are the engine's fields (D24).
 */
export function shownClauses(item: Pick<YogaResultItem, 'present' | 'conditions'>): ShownClause[] {
  const letters = Y.groupLetters(item.conditions)
  const holds = new Set(item.conditions.filter((c) => c.pass).map((c) => c.group))
  const order = item.conditions.map((c, i) => ({ c, i, g: letters[i] ?? '' })).sort((a, b) => a.g.localeCompare(b.g) || a.i - b.i)
  return order.filter(({ c }) => (item.present ? c.pass : !holds.has(c.group))).map(({ c }, k) => ({ c, step: k + 1, varies: clauseVaries(c) }))
}

/** A Show how step (IN-yoga §13.4): a clause's, or a cancellation's (its veto hatched). */
export type HowStep = { kind: 'clause'; clause: ShownClause } | { kind: 'cancel'; rule: YogaRuleCheck; step: number }

/** Show how's steps: the shown clauses, then one per cancellation, in the fields' order. */
export function howSteps(item: Pick<YogaResultItem, 'present' | 'conditions' | 'cancellations'>): HowStep[] {
  const clauses = shownClauses(item)
  return [...clauses.map((clause): HowStep => ({ kind: 'clause', clause })), ...item.cancellations.map((rule, j): HowStep => ({ kind: 'cancel', rule, step: clauses.length + j + 1 }))]
}

type Labels = Pick<DisplaySettings, 'labels'>
/** What a badge's words read (IN-yoga §13.2): the label script of their abbreviations and the numerals in force. */
type Words = Pick<DisplaySettings, 'labels' | 'format'>

/** A graha or the Lagna by its abbreviation in the label script, as the chart's token beside a badge writes it (IN-yoga §13.2). */
const abbr = (p: string, display: Labels): string => ((POINT_IDS as readonly string[]).includes(p) ? pointAbbr(p as PointId, display) : p)

/** An absent set's words, by the set (IN-yoga §13.2; IR-YO §9 D3: the set named, never `empty`; yogas §11 Q17: of the seven). */
const NONE_WORDS: Readonly<Record<string, (display: Labels) => string>> = {
  TARA: () => 'no tārāgraha',
  SEVEN_NOT_MO: (display) => `none of the seven but ${abbr('Mo', display)}`,
  ALL: () => 'no graha',
}
/**
 * A graha list's set as a legend row names what it counts (IN-yoga §13.10: `12 from Mo × a tārāgraha`), where its badge's
 * words are its place alone: on the chart the badge stands among the grahas it counts, in words nothing else says what.
 */
const SOME_WORDS: Readonly<Record<string, (display: Labels) => string>> = {
  TARA: () => 'a tārāgraha',
  SEVEN_NOT_MO: (display) => `one of the seven but ${abbr('Mo', display)}`,
  ALL: () => 'a graha',
}
/**
 * The `onlyBenefic` test's words (IN-yoga §13.2): both halves of the engine's test, the bhāva occupied and only by
 * benefics (yogas §3), so `×` over an empty bhāva never reads as `no malefic there`.
 */
const ONLY_BENEFIC = 'occupied, benefics only'
/**
 * A dignity clause's words, by its condition id (IR-YO §2.4: the test each id carries), in its label's terms
 * (Mahāpuruṣa's `in own, mūlatrikoṇa or exaltation sign`).
 */
const DIGNITY_WORDS: Readonly<Record<string, string>> = { dignity: 'own, mūlatrikoṇa or exalted', notDebilitated: 'not debilitated', notEnemySign: 'not in inimical sign', debilitated: 'debilitated' }
/**
 * A conjunction or aspect clause's words, by its fact, read after the graha the badge stands by (IN-yoga §13.2):
 * `beneficsFullAspect(X)` is a benefic aspecting X, so X is `aspected by a benefic`, as `fullAspect(D,P)` by P is
 * `aspected by D`.
 */
const FACT_WORDS: Readonly<Record<string, string>> = { beneficsConjunct: 'with a benefic', sameSign: 'one sign', beneficsFullAspect: 'aspected by a benefic', mutualFullAspect: 'mutual aspect' }

/** The kendras, worded `kendra` (IN-yoga §13.2). */
const KENDRA_HOUSES = [1, 4, 7, 10]

/**
 * The places a `houseFrom` clause requires, by its condition id (the catalog's `inHouseFrom` sets, the same sets S2's
 * labels word: `in a kendra from the Lagna`, `in the 6th, 8th or 12th from Jupiter`), and whether it requires the place
 * not to be one of them. A badge states its clause's requirement, never the place found (IN-yoga §13.2), so `×` always
 * denies the words it stands before. The unit test holds the table to the catalog's sets.
 */
export const HOUSE_TESTS: Readonly<Record<string, { houses: readonly number[]; not?: true }>> = {
  kendraFromLagna: { houses: KENDRA_HOUSES },
  kendraFromMoon: { houses: KENDRA_HOUSES },
  'a.lagna': { houses: KENDRA_HOUSES },
  'a.moon': { houses: KENDRA_HOUSES },
  'b.lagna': { houses: KENDRA_HOUSES },
  'b.moon': { houses: KENDRA_HOUSES },
  'c.lagna': { houses: KENDRA_HOUSES },
  'c.moon': { houses: KENDRA_HOUSES },
  jupiter: { houses: [6, 7, 8] },
  venus: { houses: [6, 7, 8] },
  mercury: { houses: [6, 7, 8] },
  moonFromJupiter: { houses: [6, 8, 12] },
  lordInDusthana: { houses: [6, 8, 12] },
  dusthanaA: { houses: [6, 8, 12] },
  dusthanaB: { houses: [6, 8, 12] },
  noDusthanaA: { houses: [6, 8, 12], not: true },
  noDusthanaB: { houses: [6, 8, 12], not: true },
  thirdA: { houses: [3] },
  thirdB: { houses: [3] },
  mahaA: { houses: [3, 6, 8, 12], not: true },
  mahaB: { houses: [3, 6, 8, 12], not: true },
}

/** `× ` before a failing clause's words (IN-yoga §13.2): the words state the requirement, which `×` denies. */
const resultMark = (pass: boolean, words: string): string => (pass ? words : `× ${words}`)

/** A clause draws a badge (IN-yoga §13.1): its refs carry a count or a role. */
const hasBadge = (c: Pick<YogaCondition, 'refs'>): boolean => !!c.refs && (c.refs.count !== null || c.refs.role !== null)

/**
 * A counted place in words (IN-yoga §13.2): `n from R`, a count of 1 from a graha `with R` (IR-YO §9 D14: a graha in the
 * 1st from another is with it); from the Lagna the count stands. The number in the numerals in force.
 */
function placeWords(n: number, from: string, display: Words): string {
  return n === 1 && from !== 'As' ? `with ${abbr(from, display)}` : `${toNumerals(String(n), display.format.numerals)} from ${abbr(from, display)}`
}

/**
 * The place a `houseFrom` clause requires (`HOUSE_TESTS`): `kendra from As`, `6, 8 or 12 from Ju`, `not 6, 8 or 12 from
 * As`, `3 from As`; null for an id the table does not have.
 */
function requiredPlace(c: Pick<YogaCondition, 'id'>, from: string, display: Words): string | null {
  const t = HOUSE_TESTS[c.id]
  if (!t) return null
  const hs = t.houses.map((h) => toNumerals(String(h), display.format.numerals))
  const set = t.houses.join() === KENDRA_HOUSES.join() ? 'kendra' : hs.length > 1 ? `${hs.slice(0, -1).join(', ')} or ${hs[hs.length - 1]}` : null
  const at = set === null ? placeWords(t.houses[0] ?? 0, from, display) : `${set} from ${abbr(from, display)}`
  return t.not ? `not ${at}` : at
}

/**
 * A badge's words by its own graha (IN-yoga §13.2), or null for a clause with no badge (count and role null), the
 * grahas and the Lagna in the label script and the numbers in the numerals in force. The words state the clause's
 * requirement (a `houseFrom` clause's the places it requires, a graha list's the place it counts), and `×` before a
 * failing clause's denies them. Lookups on the condition's refs, its fact's name and its id; no astrology.
 */
export function badgeWords(c: YogaCondition, display: Words): string | null {
  const r = c.refs
  if (!r || !hasBadge(c)) return null
  const f = Y.readFactKey(c.factKey)
  const name = f?.name ?? ''
  const args = f?.args ?? []
  const num = (n: number | null): string => toNumerals(String(n), display.format.numerals)
  const count = r.count === null ? '' : placeWords(r.count, r.from ?? '', display)
  const words = ((): string => {
    switch (r.role) {
      case null:
        // a houseFrom clause's count is the place found, so its words are the places it requires; a graha list's count
        // is the place it counts, its requirement
        return (name === 'houseFrom' ? requiredPlace(c, r.from ?? '', display) : null) ?? count
      case 'none':
        return NONE_WORDS[args[args.length - 1] ?? '']?.(display) ?? 'no graha'
      case 'occupied':
        return 'tārāgraha in a kendra'
      case 'onlyBenefic':
        return r.count === null ? ONLY_BENEFIC : `${count}: ${ONLY_BENEFIC}`
      case 'dignity':
        return DIGNITY_WORDS[c.id] ?? 'dignity'
      case 'combust':
        return 'not combust'
      case 'nature':
        return 'malefic'
      case 'exchange':
        return 'exchange'
      case 'navamsha':
        return 'exalted in navāṃśa'
      case 'lord':
        return `lord of ${r.houses.map(num).join(', ')}`
      case 'aspect':
        return name === 'fullAspect' ? `aspects ${abbr(args[1] ?? '', display)}` : (FACT_WORDS[name] ?? 'aspect')
      case 'conjunct':
        return FACT_WORDS[name] ?? 'conjunct'
      default:
        return r.role
    }
  })()
  return resultMark(c.pass, words)
}

/** A graha list's facts: their badge stands by a bhāva's number, not by a graha (IN-yoga §13.2). */
const LIST_FACTS = new Set(['grahasIn', 'grahasInKendra'])

/**
 * A badge's own graha (IN-yoga §13.2): the fact's first graha argument (`Y.readFactKey`: `fullAspect(A,B)` → A, the
 * aspecting graha), else the refs' one graha (`lordOf(h)`'s value); null for a graha list or a clause about no graha.
 * Never `refs.grahas[0]` of two or more, whose order is canonical (IR-YO §2.2). A lookup.
 */
export function badgeSubject(c: Pick<YogaCondition, 'factKey' | 'refs'>): PlanetId | null {
  const r = c.refs
  const f = Y.readFactKey(c.factKey)
  if (!r || LIST_FACTS.has(f?.name ?? '')) return null
  const arg = f?.args.find((a) => (r.grahas as readonly string[]).includes(a))
  return (arg as PlanetId | undefined) ?? (r.grahas.length === 1 ? (r.grahas[0] ?? null) : null)
}

/**
 * A relation's words by each other graha its clause names, where its own graha has no room (IN-yoga §13.2): `aspected
 * by A` by the aspected graha of `fullAspect(A,B)`; `aspects X` and `with X` by a benefic `beneficsFullAspect(X)` and
 * `beneficsConjunct(X)` list; a symmetric relation's own words. Empty for every other badge (it stands by its own graha).
 */
function badgeBy(c: YogaCondition, subject: PlanetId | null, display: Words): Record<string, string> {
  const own = badgeWords(c, display)
  if (own === null || subject === null || !c.refs) return {}
  const words = ((): string | null => {
    switch (Y.readFactKey(c.factKey)?.name) {
      case 'fullAspect':
        return resultMark(c.pass, `aspected by ${abbr(subject, display)}`)
      case 'beneficsFullAspect':
        return resultMark(c.pass, `aspects ${abbr(subject, display)}`)
      case 'beneficsConjunct':
        return resultMark(c.pass, `with ${abbr(subject, display)}`)
      case 'sameSign':
      case 'mutualFullAspect':
      case 'exchange':
        return own
      default:
        return null
    }
  })()
  return words === null ? {} : Object.fromEntries(c.refs.grahas.filter((g) => g !== subject).map((g) => [g, words]))
}

/** A clause has no place (IR-YO §3.2): no houses, no signs, count and role null. */
export function noPlace(c: Pick<YogaCondition, 'refs'>): boolean {
  const r = c.refs
  return !!r && r.houses.length === 0 && r.signs.length === 0 && r.count === null && r.role === null
}

/**
 * The figure's marks (IN-yoga §13.1): lit = the shown passing clauses' bhāvas (a present item only), dashed = the shown
 * failing ones', dotted = the bhāvas of a shown clause the birth time decides; the badges in clause order, in the label
 * script and the numerals in force; each cancellation's veto with its Show how step (ChartView shows it at that step
 * only), dotted at that step where a condition of the cancellation the birth time decides marks the bhāva, and with
 * whether the cancellation applies (holds, on an absent item): the engine's `applies`, its hatch broken where false.
 * Unions of `refs.houses` only.
 */
export function figureMarks(item: Pick<YogaResultItem, 'key' | 'present' | 'conditions' | 'cancellations'>, display: Words): FigureMarks {
  const lit: FigureMark[] = []
  const dash: FigureMark[] = []
  const dot: FigureMark[] = []
  const badges: BadgeSpec[] = []
  for (const { c, step: k, varies } of shownClauses(item)) {
    const r = c.refs
    if (!r) continue
    const marks = r.houses.map((house) => ({ house, step: k }))
    if (varies) dot.push(...marks)
    if (c.pass && item.present) lit.push(...marks)
    if (!c.pass && !varies) dash.push(...marks)
    const text = badgeWords(c, display)
    if (text === null) continue
    const subject = badgeSubject(c)
    // a graha list over several bhāvas stands in its first listed graha's cell (IN-yoga §13.2); a badge with neither a
    // graha nor a bhāva (house 0) finds no cell, so the chart lists it in words (§13.3)
    const cellOf = subject === null && r.houses.length > 1 ? (r.grahas[0] ?? null) : null
    const names = subject === null ? [...r.grahas] : [subject, ...r.grahas.filter((g) => g !== subject)]
    badges.push({ key: `${item.key}/${c.id}`, text, title: termTitle(text), house: r.houses[0] ?? 0, subject, cellOf, names, by: badgeBy(c, subject, display), pass: c.pass, varies, step: k })
  }
  const veto = howSteps(item).flatMap((h) =>
    h.kind === 'cancel'
      ? [...new Set(h.rule.conditions.flatMap((c) => c.refs?.houses ?? []))]
          .sort((a, b) => a - b)
          .map((house) => ({ house, step: h.step, varies: h.rule.conditions.some((c) => clauseVaries(c) && (c.refs?.houses ?? []).includes(house)), holds: h.rule.applies }))
      : [],
  )
  return { lit, dash, dot, veto, badges }
}

/** The figure's second check's label (T1-09 Rule line). */
export const CLAUSES_LABEL = 'every clause drawn'

/**
 * `every clause drawn` (IN-yoga §13.5): every shown clause (and every cancellation's) has its refs (T-FAIL `a clause
 * without refs`); once the chart has drawn (its report, `figureDrawn`), each shown clause's badge is placed or listed,
 * and its bhāvas are marked. A clause with no place counts as drawn by its listed words (IR-YO §3.2).
 */
export function checkClauses(item: Pick<YogaResultItem, 'key' | 'present' | 'conditions' | 'cancellations'>, drawn: FigureDrawn | null): CheckResult {
  const bare = [...item.conditions, ...item.cancellations.flatMap((k) => k.conditions)].filter((c) => !c.refs).map((c) => c.id)
  if (bare.length) return fail('clauses', CLAUSES_LABEL, `the clause ${bare.join(', ')} has no refs, so the figure cannot draw it`)
  if (drawn) {
    const shown = shownClauses(item)
    const keys = [...drawn.placed.map((b) => b.key), ...drawn.unplaced.map((b) => b.key)]
    const lost = shown.filter(({ c }) => hasBadge(c) && !keys.includes(`${item.key}/${c.id}`)).map(({ c }) => c.id)
    const marked = drawn.cells.filter((x) => x.fig.lit.length > 0 || x.fig.dash.length > 0 || x.fig.dot.length > 0).map((x) => x.house)
    const unmarked = [...new Set(shown.flatMap(({ c }) => c.refs?.houses ?? []))].filter((h) => !marked.includes(h))
    const why = [lost.length ? `the badge of ${lost.join(', ')} is neither on the chart nor listed` : '', unmarked.length ? `bhāva ${unmarked.join(', ')} is not marked` : ''].filter(Boolean)
    if (why.length) return fail('clauses', CLAUSES_LABEL, why.join('; '))
  }
  return pass('clauses', CLAUSES_LABEL)
}

/** The varies words as a spoken clause appends them (IR-YO §4.2). */
const VY = `, ${VARIES}`

/**
 * A clause spoken (IR-YO §4.2, normative): `label: passes. Fact.`, the varies words before the result's full stop
 * where `passVaries`, before the fact's where `valueVaries`, and before a marked label's colon (`labelVaries`: Viparīta's
 * `lordInDusthana` whose item's `lord` varies). Latin letters only.
 */
export function clauseSentence(c: YogaCondition, labelVaries = false): string {
  const label = latinName(c.label ?? Y.CONDITION_NOT_DESCRIBED)
  const fact = latinName(c.fact ?? '')
  return `${label}${labelVaries ? VY : ''}: ${Y.passWord(c.pass)}${c.passVaries ? VY : ''}.${fact ? ` ${fact}${c.valueVaries ? VY : ''}.` : ''}`
}

/** IR-YO §4.2 item 3: Viparīta's `lordInDusthana` label restates its `lord` value, so it varies with it. */
export function labelVaries(item: Pick<YogaResultItem, 'figure' | 'conditions'>, c: Pick<YogaCondition, 'id'>): boolean {
  return item.figure?.template === 'viparita' && c.id === 'lordInDusthana' && item.conditions.some((q) => q.id === 'lord' && q.valueVaries === true)
}

/** A cancellation's words (S2's CANCEL_LABELS, plain). */
export function cancelWords(k: Pick<YogaRuleCheck, 'ruleId'>): string {
  const l = Y.CANCEL_LABELS[k.ruleId]
  return l ? Y.plainText(l.parts) : Y.CANCELLATION_NOT_DESCRIBED
}

/** A cancellation spoken (IN-yoga §13.6): `Cancelled if: <S2's words>: applies.`, the varies words where `appliesVaries`. */
function cancelSentence(k: Pick<YogaRuleCheck, 'ruleId' | 'applies' | 'appliesVaries'>, present: boolean): string {
  return `Cancelled if: ${latinName(cancelWords(k))}: ${Y.cancelResultWord(k.applies, present)}${k.appliesVaries ? VY : ''}.`
}

/**
 * The clause lines of the figure in words (IR-YO §4.2; IN-yoga §13.6): each shown clause, then each cancellation
 * (`Cancelled if: <words>: applies.`) with its clauses. Latin letters only.
 */
export function clauseLines(item: Pick<YogaResultItem, 'present' | 'conditions' | 'cancellations' | 'figure'>): string[] {
  const own = shownClauses(item).map(({ c }) => clauseSentence(c, labelVaries(item, c)))
  const cancels = item.cancellations.flatMap((k) => [cancelSentence(k, item.present), ...k.conditions.map((c) => clauseSentence(c))])
  return [...own, ...cancels]
}

/**
 * Show how's step `step` as the card's spoken list says it (IN-yoga §13.4, §13.10): its clause's line, or its
 * cancellation's (`clauseLines`' own sentences), Latin letters only; null where there is no such step. A legend row is
 * heard by it, the drawn row writing the chart's abbreviations (`Ma lord of 5`, `from As`).
 */
export function stepSaid(item: Pick<YogaResultItem, 'present' | 'conditions' | 'cancellations' | 'figure'>, step: number): string | null {
  const h = howSteps(item)[step - 1]
  if (!h) return null
  return h.kind === 'clause' ? clauseSentence(h.clause.c, labelVaries(item, h.clause.c)) : cancelSentence(h.rule, item.present)
}

/**
 * A run of a caption line (IN-yoga §13.3, §13.4): its words, whether the birth time decides them (the varies mark),
 * for a graha's or the Lagna's name or abbreviation, the label mode it is written in (`mode`: drawn as a name, `Nm`, so
 * it carries its `lang`), and for a term S2 titles, its title (`title`: "tārāgraha" names the five, S2 §6, as the
 * conditions card's).
 */
export interface CaptionRun {
  text: string
  varies: boolean
  mode?: LabelMode
  title?: string
}

/** Runs with each pair of plain untitled neighbours that agree on the varies mark joined, and empty ones left out. */
function joinRuns(runs: readonly CaptionRun[]): CaptionRun[] {
  const out: CaptionRun[] = []
  for (const r of runs) {
    const last = out[out.length - 1]
    if (r.text === '') continue
    if (last && last.varies === r.varies && last.mode === undefined && r.mode === undefined && last.title === undefined && r.title === undefined) last.text += r.text
    else out.push({ ...r })
  }
  return out
}

/** The term "tārāgraha" in the words the figure writes (NONE_WORDS, SOME_WORDS, a badge's `tārāgraha in a kendra`). */
const TARA_TERM = /[Tt]ārāgrahas?/

/**
 * The title of words the figure writes (S2 §6: "tārāgraha" carries the title that names the five wherever it appears),
 * or undefined where they hold no such term: a badge's, on the chart (IN-yoga §13.2).
 */
export function termTitle(text: string): string | undefined {
  return TARA_TERM.test(text) ? Y.TARA_TITLE : undefined
}

/** Words as runs, the term "tārāgraha" a run of its own that carries its title (S2 §6), all in one varies mark. */
function termRuns(text: string, varies: boolean): CaptionRun[] {
  const m = TARA_TERM.exec(text)
  if (!m) return [plain(text, varies)]
  return [plain(text.slice(0, m.index), varies), { text: m[0], varies, title: Y.TARA_TITLE }, plain(text.slice(m.index + m[0].length), varies)]
}

/** A caption line's words, its runs joined (the line as text, for its title and the tests). */
export function runsText(runs: readonly CaptionRun[]): string {
  return runs.map((r) => r.text).join('')
}

/** What a caption line's words are written in (IN-yoga §13.3, §13.4): the label mode, the label script, the numerals. */
export interface CaptionLang {
  mode: LabelMode
  display: Words
}

const plain = (text: string, varies = false): CaptionRun => ({ text, varies })

/**
 * S2's label parts (`Y.conditionLabel`, `Y.CANCEL_LABELS`) as caption runs in the label mode (IN-yoga §13.3, §13.4), as
 * the conditions card's Condition column draws them but for its grahas and the Lagna: a graha by the chart's
 * abbreviation in the label script (`pointAbbr`), as the figure's chart, its badges and its legend's leads write it, so
 * the card names a graha one way in every label mode (`Ju`, `गु`; review 2 of wave 3: under Devanagari names the step
 * line wrote `गुरु` beside the legend's and the chart's `गु`); one the sentence qualifies itself (`bare`) by its name in
 * the Latin modes; the Lagna by its abbreviation too (`As`, `ल`), as the badges write it (`kendra from As`; review 2 of
 * wave 4: the step line and the cancellation rows wrote `the Lagna` beside the badges' `As`), each with the mode it is
 * written in; an ordinal by `Y.ordinalText` (a word under
 * Devanagari numerals, U6 §1). `lordVaries`: the graha run read from the Lagna (`lagna`, Viparīta's lord) is in the
 * varies mark, and nothing else: the duḥsthānas are the rule's own (§13.6). `allVary`: every run is (a fact the birth
 * time decides).
 */
function partRuns(parts: readonly Y.Part[], lang: CaptionLang, lordVaries = false, allVary = false): CaptionRun[] {
  const { mode, display } = lang
  const numerals = display.format.numerals
  const abMode: LabelMode = display.labels.script === 'hi' ? 'hi' : 'en'
  return parts.flatMap((x): CaptionRun[] => {
    if (typeof x === 'string') return [plain(x, allVary)]
    if ('g' in x) {
      const varies = allVary || (x.lagna === true && lordVaries)
      return x.bare && mode !== 'hi' ? [{ text: grahaName(x.g, mode), varies, mode }] : [{ text: pointAbbr(x.g, display), varies, mode: abMode }]
    }
    if ('la' in x) return [{ text: pointAbbr('As', display), varies: allVary, mode: abMode }]
    if ('s' in x) return [{ text: signName(x.s, mode), varies: allVary, mode }]
    if ('f' in x) return [{ text: Y.flagName(x.f, mode), varies: allVary, mode: sanskritMode(mode) }]
    if ('tara' in x) return [{ text: x.tara, varies: allVary, title: Y.TARA_TITLE }]
    return [plain(Y.partPlain(x, numerals), allVary)]
  })
}

/**
 * A condition's label as caption runs (IN-yoga §13.3, §13.4): S2's parts in the label mode; a label S2 does not have,
 * the engine's English `label` with its ordinals as `Y.ordinalWords` writes them.
 */
function labelRuns(item: Pick<YogaResultItem, 'id' | 'key' | 'conditions' | 'figure'>, c: YogaCondition, lang: CaptionLang): CaptionRun[] {
  const l = Y.conditionLabel(item, c)
  if (l) return partRuns(l.parts, lang, labelVaries(item, c))
  return [plain(Y.ordinalWords(c.label ?? Y.CONDITION_NOT_DESCRIBED, lang.display.format.numerals), labelVaries(item, c))]
}

/** A cancellation's words as caption runs (S2's CANCEL_LABELS in the label mode, IN-yoga §13.4). */
function cancelRuns(k: Pick<YogaRuleCheck, 'ruleId'>, lang: CaptionLang): CaptionRun[] {
  const l = Y.CANCEL_LABELS[k.ruleId]
  return l ? partRuns(l.parts, lang) : [plain(Y.CANCELLATION_NOT_DESCRIBED)]
}

/**
 * The fact of a clause with no place as parts (IN-yoga §13.3), the engine's `fact` (IR-YO §4.2) in S2's runs:
 * `houseFrom(X,X)` `X not counted from itself`, `houseFrom(none,·)` `No graha of the seven exalted in P’s debilitation
 * sign` (P the instance's graha); null for any other fact (its English words stand).
 */
export function noPlaceFactParts(item: Pick<YogaResultItem, 'key'>, c: Pick<YogaCondition, 'factKey'>): Y.Part[] | null {
  const f = Y.readFactKey(c.factKey)
  const [x, r] = f?.args ?? []
  const p = Y.instanceOf(item.key)[0]
  if (f?.name !== 'houseFrom') return null
  if (x === 'none' && p) return ['No graha of the seven exalted in ', { g: p }, '’s debilitation sign']
  if (Y.isGraha(x) && x === r) return [{ g: x }, ' not counted from itself']
  return null
}

/** The step line's rungs (IN-yoga §13.4): its full words, the step and its result, the step alone. */
export const HOW_RUNGS = 3

/**
 * The step line's lead and count (IN-yoga §13.4, §13.10): `Show how · 2 of 5`, a legend row's `Isolated` for a clause
 * and `Hatched` for a cancellation, the step and the count in the numerals in force.
 */
function howHead(h: HowStep, step: number, n: number, numerals: DisplaySettings['format']['numerals'], legend: boolean): string {
  const lead = !legend ? 'Show how' : h.kind === 'cancel' ? 'Hatched' : 'Isolated'
  return `${lead} · ${toNumerals(String(step), numerals)} of ${toNumerals(String(n), numerals)}`
}

/**
 * The step line as a screen reader hears it (IN-yoga §13.4, §13.10): its lead and count as drawn, then the step as the
 * card's spoken list says it (`stepSaid`) and, on an absent item, a cancellation's S2 note after it, as the drawn line
 * has it. The drawn line writes the chart's abbreviations (`from Mo`); this says the spoken list's words (`from the
 * Moon`), so the live region announces what the list says. Null where there is no such step.
 */
export function howSaid(item: Pick<YogaResultItem, 'present' | 'conditions' | 'cancellations' | 'figure'>, step: number, numerals: DisplaySettings['format']['numerals'], legend = false): string | null {
  const steps = howSteps(item)
  const h = steps[step - 1]
  const said = stepSaid(item, step)
  if (!h || said === null) return null
  return `${howHead(h, step, steps.length, numerals, legend)} · ${said}${h.kind === 'cancel' && !item.present ? ` ${Y.CANCEL_ABSENT_NOTE}` : ''}`
}

/**
 * Show how's step line (IN-yoga §13.4): `Show how · 2 of 5 · <label>: passes`, or a cancellation's with, on an absent
 * item, S2's note after its result; in runs, the label and the cancellation's words in the label mode (`partRuns`), the
 * step and the count in the numerals in force; the result in the varies mark where the engine says the birth time
 * decides it (`passVaries`, a cancellation's `appliesVaries`), and the lord of a label that restates it (`labelVaries`).
 * A legend row's (§13.10, `legend`): the same words led by `Isolated` for a clause, `Hatched` for a cancellation. At a
 * shorter `rung`, where the full words do not fit the column's free ground: the step and its result (`Show how · 2 of
 * 5 · passes`), then the step alone (`Show how · 2 of 5`).
 */
export function howLine(item: Pick<YogaResultItem, 'id' | 'key' | 'present' | 'conditions' | 'cancellations' | 'figure'>, step: number, lang: CaptionLang, legend = false, rung = 0): CaptionRun[] | null {
  const steps = howSteps(item)
  const h = steps[step - 1]
  if (!h) return null
  const at = howHead(h, step, steps.length, lang.display.format.numerals, legend)
  if (rung >= 2) return [plain(at)]
  const head = plain(`${at} · `)
  const result = h.kind === 'cancel' ? plain(Y.cancelResultWord(h.rule.applies, item.present), h.rule.appliesVaries === true) : plain(Y.passWord(h.clause.c.pass), h.clause.c.passVaries === true)
  if (rung === 1) return joinRuns([head, result])
  if (h.kind === 'cancel')
    return joinRuns([
      head,
      plain('Cancelled if: '),
      ...cancelRuns(h.rule, lang),
      plain(': '),
      result,
      ...(item.present ? [] : [plain(`. ${Y.CANCEL_ABSENT_NOTE}`)]),
    ])
  return joinRuns([head, ...labelRuns(item, h.clause.c, lang), plain(': '), result])
}

/**
 * A clause listed in words (IN-yoga §13.3): a badge with no room, by the bhāva it would have stood in (`house`), led by
 * its graha's abbreviation in the label script as it would have stood by its token; or a clause with no place, by its
 * label, result and fact in the label mode (`house` null). Its runs carry the varies mark; `step` is its Show how step.
 */
export interface ListedClause {
  key: string
  house: number | null
  step: number
  runs: CaptionRun[]
}

/**
 * Whether the birth time decides a badge's own graha (IN-yoga §13.3): only where the graha is the clause's varying value,
 * a lord the engine names (`lordOf(h)` with `valueVaries`) or a clause whose label restates such a lord (Viparīta's
 * `lordInDusthana`, `labelVaries`). Elsewhere the graha is the fact's own argument, which no birth time changes.
 */
function leadVaries(item: Pick<YogaResultItem, 'figure' | 'conditions'>, c: YogaCondition): boolean {
  return (Y.readFactKey(c.factKey)?.name === 'lordOf' && c.valueVaries === true) || labelVaries(item, c)
}

/** A symmetric relation's facts: their words (`one sign`, `mutual aspect`, `exchange`) name neither graha. */
const PAIR_FACTS = new Set(['sameSign', 'mutualFullAspect', 'exchange'])

/**
 * A graha list's row in words (IN-yoga §13.10), its place and its test: the place it counts (`2 from Mo`, `with Mo`, a
 * kendra list's `kendra from As`), then its result's `×` and the set or the test (`no tārāgraha`, `a tārāgraha`,
 * `occupied, benefics only`), so every such row says where and what, read alone. Null for a clause that is not a graha
 * list or whose role the tables do not word. Lookups on the condition's refs and its fact's name; no astrology.
 */
function listRow(c: YogaCondition, display: Words): { place: string; test: string } | null {
  const r = c.refs
  const f = Y.readFactKey(c.factKey)
  if (!r || r.from === null || !LIST_FACTS.has(f?.name ?? '')) return null
  const set = f?.args[f.args.length - 1] ?? ''
  const place = r.count !== null ? placeWords(r.count, r.from, display) : f?.name === 'grahasInKendra' ? `kendra from ${abbr(r.from, display)}` : null
  const test = r.role === 'none' ? NONE_WORDS[set]?.(display) : r.role === null ? SOME_WORDS[set]?.(display) : r.role === 'onlyBenefic' ? ONLY_BENEFIC : undefined
  return place === null || test === undefined ? null : { place, test: resultMark(c.pass, test) }
}

/**
 * A badge's words as caption runs (IN-yoga §13.3, §13.10): led by what it stands by on the chart, then its words. A
 * graha's badge by its graha's abbreviation (`leadVaries`); a symmetric relation's by both its grahas, its own first
 * (`Ma–Ve one sign`): on the chart its badge stands by their rings, in words nothing else says with whom. A graha
 * list's badge, about no graha, by its place and its test (`listRow`: `12 from Mo × no tārāgraha`, `2 from Mo a
 * tārāgraha`, `10 from As × occupied, benefics only`): on the chart it stands by that bhāva's number among the grahas
 * it counts, and in words Kemadruma's clauses read alike without the place, Sunaphā's without the set. The place is
 * the rule's own; the test (its `×` with it) is in the varies mark where the badge's words are.
 */
function badgeRuns(item: Pick<YogaResultItem, 'key' | 'figure' | 'conditions'>, b: Pick<BadgeSpec, 'key' | 'subject' | 'text' | 'varies'>, lang: CaptionLang): CaptionRun[] {
  const c = item.conditions.find((q) => `${item.key}/${q.id}` === b.key)
  const s = b.subject
  const other = s !== null && c?.refs && PAIR_FACTS.has(Y.readFactKey(c.factKey)?.name ?? '') ? c.refs.grahas.filter((g) => g !== s) : []
  const who = s === null ? '' : [s, ...other].map((g) => abbr(g, lang.display)).join('–')
  const row = s === null && c !== undefined ? listRow(c, lang.display) : null
  if (row !== null) return joinRuns([plain(`${row.place} `), ...termRuns(row.test, b.varies)])
  const lead = s !== null ? [{ text: who, varies: c !== undefined && leadVaries(item, c) }, plain(' ')] : []
  return joinRuns([...lead, ...termRuns(b.text, b.varies)])
}

/**
 * The clauses listed in the caption (IN-yoga §13.3): the badges the chart could not place, then the clauses with no
 * place. A badge's lead (its graha's abbreviation) is a run of its own, in the varies mark only where `leadVaries`; its
 * words whole in the mark where its clause varies. A clause with no place: its label and its fact in the label mode
 * (`partRuns`), its result in the mark where `passVaries`, its fact where `valueVaries`.
 */
export function listedClauses(item: Pick<YogaResultItem, 'id' | 'key' | 'present' | 'conditions' | 'cancellations' | 'figure'>, unplaced: readonly UnplacedBadge[], lang: CaptionLang): ListedClause[] {
  const lost = unplaced.map((b): ListedClause => ({ key: b.key, house: b.at || null, step: b.step, runs: badgeRuns(item, b, lang) }))
  const factRuns = (c: YogaCondition): CaptionRun[] => {
    const parts = noPlaceFactParts(item, c)
    const v = c.valueVaries === true
    return parts ? partRuns(parts, lang, false, v) : [plain(c.fact ?? '', v)]
  }
  const bare = shownClauses(item)
    .filter(({ c }) => noPlace(c))
    .map(
      ({ c, step }): ListedClause => ({
        key: `${item.key}/${c.id}`,
        house: null,
        step,
        runs: joinRuns([...labelRuns(item, c, lang), plain(': '), plain(Y.passWord(c.pass), c.passVaries === true), plain('.'), ...(c.fact ? [plain(' '), ...factRuns(c), plain('.')] : [])]),
      }),
    )
  return [...lost, ...bare]
}

/**
 * One line of the listed clauses (IN-yoga §13.3): the clauses it lists, its head (`Bhāva 2 · `, or none: runs, the
 * bhāva's number in the varies mark where the engine leaves the houses open; its separator dropped where it stands
 * alone, `headRuns`) and each clause's step, its runs and the comma after it (`end`: `,` where another clause follows,
 * drawn inside the clause's box after its words and shown or pending with it, so a line breaks after the comma, never
 * before it; the clauses joined by a space); a line held off from a clause on (Show how) shows its first clauses whole.
 */
export interface ListedLine {
  keys: string[]
  head: CaptionRun[]
  parts: { key: string; step: number; runs: CaptionRun[]; end: string }[]
}

/**
 * How a listed line's head writes its bhāva (IN-yoga §13.3): in the numerals in force, and in the varies mark where the
 * engine leaves the houses open (`factVaries(chart, 'houses')`: every bhāva number is counted from the working Lagna).
 */
export interface HeadForm {
  numerals: DisplaySettings['format']['numerals']
  varies: boolean
}

/**
 * The listed clauses as the caption writes them: one line per bhāva, its badges' words after its number in clause
 * order (`Bhāva 2 · Ma lord of 5, Ve × exchange`), then one line per clause with no place.
 */
export function listedLines(listed: readonly ListedClause[], form: HeadForm): ListedLine[] {
  const part = (l: ListedClause, i: number, all: readonly ListedClause[]): ListedLine['parts'][number] => ({ key: l.key, step: l.step, runs: l.runs, end: i < all.length - 1 ? ',' : '' })
  const head = (h: number): CaptionRun[] => joinRuns([plain('Bhāva '), plain(toNumerals(String(h), form.numerals), form.varies), plain(HEAD_SEP)])
  const by = new Map<number, ListedClause[]>()
  for (const l of listed) if (l.house !== null) by.set(l.house, [...(by.get(l.house) ?? []), l])
  return [
    ...[...by.entries()].map(([h, ls]): ListedLine => ({ keys: ls.map((l) => l.key), head: head(h), parts: ls.map(part) })),
    ...listed.filter((l) => l.house === null).map((l): ListedLine => ({ keys: [l.key], head: [], parts: [part(l, 0, [l])] })),
  ]
}

/** A listed line as text (its head and every clause's separator and runs). */
export function listedText(l: ListedLine): string {
  return `${runsText(l.head)}${l.parts.map((p) => `${runsText(p.runs)}${p.end}`).join(' ')}`
}

/** Which of the figure's marks the key explains (IN-yoga §13.7). */
export interface KeyMarks {
  lit: boolean
  dash: boolean
  dot: boolean
  pass: boolean
  fail: boolean
  veto: boolean
  open: boolean
}

/**
 * The key's mark rows (IN-yoga §13.7): the kinds the chart drew (its report, `figureDrawn`) that show at Show how's step
 * `upTo` (null at rest): each bhāva's marks as `figShown` draws them (a dotted edge replacing the dashed one), the
 * badges it placed by result (a badge listed in words keys nothing), the veto hatch whole and broken. None before the
 * chart has drawn. With `only` (a clause isolated from the legend, §13.10), the kinds of step `upTo`'s clause alone.
 */
export function keyMarks(drawn: FigureDrawn | null, upTo: number | null, only = false): KeyMarks {
  const on = (drawn?.cells ?? []).map((c) => figShown(c.fig, upTo, only))
  const badges = (drawn?.placed ?? []).filter((b) => stepShown(b.step, upTo, only))
  return {
    lit: on.some((o) => o.lit),
    dash: on.some((o) => o.dash),
    dot: on.some((o) => o.dot),
    pass: badges.some((b) => b.pass),
    fail: badges.some((b) => !b.pass),
    veto: on.some((o) => o.veto),
    open: on.some((o) => o.open),
  }
}

/**
 * A key swatch's edge, `w` × `h` with its stroke `inset` from the box (IN-yoga §13.7), as four subpaths, so every
 * corner is closed: a dashed edge's sides run the box's full length, two dashes' ends meeting over each corner (a side
 * butt-capped on the corner's centre line leaves the corner's outer half open); a dotted edge's sides run clockwise each
 * from its own corner, which its first dot covers.
 */
export function swatchSides(kind: 'dash' | 'dot', w: number, h: number, inset: number): string {
  const [l, t, r, b] = [inset, inset, w - inset, h - inset]
  if (kind === 'dash') return `M0 ${t}H${w}M${r} 0V${h}M0 ${b}H${w}M${l} 0V${h}`
  return `M${l} ${t}H${r}M${r} ${t}V${b}M${r} ${b}H${l}M${l} ${b}V${t}`
}

/**
 * The key's mark rows that hold their places (IN-yoga §13.7): every kind the rest, any of the `steps` or any clause
 * isolated shows (an isolated clause's dashed edge where Show how's step has a dotted one over it), at rest too, so a
 * row keeps its place from rest to step to rest and through a legend row's isolation (those `keyMarks` leaves out stand
 * pending, §13.4) and nothing of the caption's foot block moves as `D` steps or a row is isolated.
 */
export function keyHeld(drawn: FigureDrawn | null, steps: number): KeyMarks {
  const all = [keyMarks(drawn, null), ...Array.from({ length: steps }, (_, i) => [keyMarks(drawn, i + 1), keyMarks(drawn, i + 1, true)]).flat()]
  return {
    lit: all.some((m) => m.lit),
    dash: all.some((m) => m.dash),
    dot: all.some((m) => m.dot),
    pass: all.some((m) => m.pass),
    fail: all.some((m) => m.fail),
    veto: all.some((m) => m.veto),
    open: all.some((m) => m.open),
  }
}

/**
 * The key's mark rows in their one order (IN-yoga §13.7): the bhāvas' marks, the badges, the hatch. One order at every
 * step and every size; a row a step does not show stands pending in its place (§13.4).
 */
export const KEY_KINDS: readonly (keyof KeyMarks)[] = ['lit', 'dash', 'dot', 'pass', 'fail', 'veto', 'open']

/**
 * The figure's legend (IN-yoga §13.10, ruling C13): every Show how step the listed clauses (§13.3) do not already name,
 * in step order, as caption runs: one line headed `Conditions · ` with each clause whose badge stands on the chart (its
 * graha's abbreviation and its words, as a listed badge is written) or whose only marks are its bhāvas (its label and
 * its result), then one line per cancellation (`Cancelled if: <words>: holds`). With the listed lines they name every
 * step once; each part is a row of the legend.
 */
export function legendLines(item: Pick<YogaResultItem, 'id' | 'key' | 'present' | 'conditions' | 'cancellations' | 'figure'>, marks: Pick<FigureMarks, 'badges'>, drawn: FigureDrawn | null, lang: CaptionLang): ListedLine[] {
  if (!drawn) return []
  const listed = new Set(drawn.unplaced.map((b) => b.key))
  const entries = shownClauses(item).flatMap(({ c, step }): ListedClause[] => {
    const key = `${item.key}/${c.id}`
    if (listed.has(key) || noPlace(c)) return []
    const b = marks.badges.find((x) => x.key === key)
    if (b) return [{ key, house: null, step, runs: badgeRuns(item, b, lang) }]
    if ((c.refs?.houses.length ?? 0) === 0) return []
    return [{ key, house: null, step, runs: joinRuns([...labelRuns(item, c, lang), plain(': '), plain(Y.passWord(c.pass), c.passVaries === true)]) }]
  })
  const clauses: ListedLine[] = entries.length ? [{ keys: entries.map((e) => e.key), head: [plain(`Conditions${HEAD_SEP}`)], parts: entries.map((e, i) => ({ key: e.key, step: e.step, runs: e.runs, end: i < entries.length - 1 ? ',' : '' })) }] : []
  const cancels = howSteps(item).flatMap((h): ListedLine[] => {
    if (h.kind !== 'cancel') return []
    const key = `${item.key}/${h.rule.ruleId}`
    const runs = joinRuns([plain('Cancelled if: '), ...cancelRuns(h.rule, lang), plain(': '), plain(Y.cancelResultWord(h.rule.applies, item.present), h.rule.appliesVaries === true)])
    return [{ keys: [key], head: [], parts: [{ key, step: h.step, runs, end: '' }] }]
  })
  return [...clauses, ...cancels]
}

/**
 * The legend's lines in the rule's order (IN-yoga §13.10): the condition lines (the legend's `Conditions` line and the
 * listed lines, §13.3) by their first step, then the cancellations, which follow every condition in Show how; `listed`
 * marks a listed line.
 */
export function legendOrder(legend: readonly ListedLine[], listed: readonly ListedLine[]): { line: ListedLine; listed: boolean }[] {
  const first = (l: ListedLine): number => Math.min(...l.parts.map((p) => p.step))
  const cancel = (l: ListedLine): boolean => l.head.length === 0
  const conditions = [...legend.filter((l) => !cancel(l)).map((line) => ({ line, listed: false })), ...listed.map((line) => ({ line, listed: true }))].sort((x, y) => first(x.line) - first(y.line))
  return [...conditions, ...legend.filter(cancel).map((line) => ({ line, listed: false }))]
}
