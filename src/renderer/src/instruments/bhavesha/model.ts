/**
 * The Bhāveśa Web's model (T1-08; docs/spec/redesign/IN-bhavesha.md): the engine's lordship table and its chains
 * (`ChartResult.bhavesha`, OV1 and OV2) read into what the web draws and says. Formatting and lookups only (D24): every
 * house, lord, count, terminal and exchange is the engine's; the class word of an exchange is the parivartana item's
 * catalog id, looked up by the exchange's `yogaKey`. No DOM: the node program typechecks it with the unit tests.
 */
import type { BhaveshaHouse, BhaveshaResult, ChartResult, PlanetId, YogaResultItem } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { houseFrom } from '@shared/astro/houseFrom'
import { mappedSign, selectionVisibleIn, type HouseMapping, type Selection } from '../../model/interaction'
import { GRAHA_ORDER_SPOKEN } from '../../model/labels'
import { yogaName } from '../../model/yogas'
import { fail, pass, type CheckResult } from '../kit/checks'
import { fitLadder } from '../kit/fit'
import { leftOutAt, leftOutRungs, leftOutText } from '../kit/leftOut'
import { polarNote } from '../sandhi/model'

export const BHAVESHA_ID = 'bhavesha'
export const BW_TITLE = 'Bhāveśa Web'
export const BW_IAST = 'Bhāveśa'
export const BW_DEVA = 'भावेश'
/** The name parts the web's r1 may shed before a varga chip folds (IN-bhavesha §1): its gloss (1), then its name (2). */
export const BW_SHED = 2

/**
 * The rule line's words (INSTRUMENTS T1-08 Rule line). The `nodes: no lordship` convention is the rule's last clause,
 * not a tag, so it never takes the room the rule's own words need (IN-bhavesha §3): it reads at full width and in the
 * rule's title, and the frame words stand in the drawing's key. Both forms say where the lord sits, as the key's
 * thread line does (`to where its lord sits`), never `bhāva of X’s lord` or `X’s lord’s bhāva`, which a jyotiṣī can
 * read as the bhāva the lord rules. The short form says the same in fewer letters, so at 1280 it stands beside the
 * folded checks (`Rule · ` and it about 136.5 px in Inter 10 px, the room there 138 px).
 */
export const RULE_WHAT = 'f(X) = the bhāva where X’s lord sits · whole sign · counted inclusively · nodes: no lordship'
export const RULE_WHAT_SHORT = 'f(X) = where X’s lord is'
/**
 * The rule's clause where a class word is drawn: PD 6.32 classes an exchange by its two bhāvas (IN-bhavesha §3; yogas
 * §11 Q24, `[VERIFIED PD 6.32]`, SCOPE C91), so it needs no convention qualifier.
 */
export const RULE_CLASS = 'an exchange classed by its two bhāvas'

/** The rule's words for a model: RULE_WHAT, and the class's rule where the web draws a class word. */
export function ruleWhat(m: BwModel): string {
  return m.exchanges.some((e) => e.word !== null) ? `${RULE_WHAT} · ${RULE_CLASS}` : RULE_WHAT
}

/** The script a Sanskrit word is written in under the label mode (names.ts `sanskritMode`), and its run's language. */
export type SaScript = 'iast' | 'hi'
export type SaLang = 'sa-Latn' | 'sa-Deva'
export const saLang = (script: SaScript): SaLang => (script === 'hi' ? 'sa-Deva' : 'sa-Latn')

/**
 * A parivartana item's name and class word in a script, from the shared yoga names (SCOPE W1: `yogaName`, which the
 * Yogas list and the inspector's Flags name it by): its name (`Mahā parivartana`, `महा परिवर्तन` under Devanagari
 * labels) and the class part of that name, its first word (`Mahā`, `महा`). Null for an id that is not a named
 * parivartana item.
 */
export function classWord(id: string, script: SaScript): { word: string; name: string } | null {
  const n = yogaName(id)
  if (!n.known || n.family !== 'Parivartana') return null
  const name = script === 'hi' ? n.deva : n.iast
  return { word: name.split(' ')[0]!, name }
}

/**
 * An exchange as the web draws it: the two bhāvas (a < b), their lords, and its class word with the yoga's name and
 * their run's language (none from the Candra lagna).
 */
export interface BwExchange {
  a: number
  b: number
  lords: readonly [PlanetId, PlanetId]
  word: string | null
  name: string | null
  lang: SaLang
}

/**
 * What the card shows: the web, or (unknown time, a sign that changes during the day) the S1 banner's words (R19), with
 * the reason the web is absent where the engine's facts name it (`noWebReason`).
 */
export type BwState = { kind: 'web'; m: BwModel } | { kind: 'banner'; text: string }

/** The web's model: the engine's rows and chains, the exchanges with their words, and the frame's words. */
export interface BwModel {
  b: BhaveshaResult
  rows: readonly BhaveshaHouse[]
  reference: 'lagna' | 'moon'
  /** The engine's `SENSITIVITY_LAGNA_POLAR` words beyond the polar limit, else null. */
  polar: string | null
  /** The bhāvas whose node rims are inked: every terminal's members. */
  terminals: ReadonlySet<number>
  exchanges: readonly BwExchange[]
  checks: readonly CheckResult[]
}

/**
 * The withheld state's closing sentence (INSTRUMENTS §1.9, IK.md §7): the web's companions are a chart and a table, so
 * the sentence names both (`Instrument withheld: <the check's words>. The D1 chart and the Grahas table are the
 * engine's output.`; the Candra lagna chart under the Moon's reference), not the kit's `The table <where>` form.
 */
export function withheldCompanion(m: Pick<BwModel, 'reference'>): { sentence: string } {
  return { sentence: `The ${m.reference === 'moon' ? 'Candra lagna' : 'D1'} chart and the Grahas table are the engine's output.` }
}

/** The engine's unknown-time banner words (S1), which replace the web when the reference sign is not a fact (R19). */
function bannerText(chart: Pick<ChartResult, 'warnings'>): string {
  return chart.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.message ?? 'The engine gives no lordship table for this chart, so the web is not drawn.'
}

/** The parivartana items the yoga generator found (present), by key. */
function parivartanaItems(chart: Pick<ChartResult, 'yogas'>): YogaResultItem[] {
  return (chart.yogas?.yogas ?? []).filter((y) => y.key.startsWith('parivartana:') && y.present)
}

const pairKey = (p: readonly string[]): string => [...p].sort().join('-')

/**
 * `12 threads` (T-COUNT): twelve rows, one per bhāva in order, each with a lord's bhāva in 1…12 and the engine's count
 * and own-house flag agreeing with it (counted inclusively).
 */
export function threadsCheck(rows: readonly BhaveshaHouse[]): CheckResult {
  const label = '12 threads'
  if (rows.length !== 12) return fail('threads', label, `the engine gives ${rows.length} rows, not 12`)
  for (let i = 0; i < 12; i++) {
    const r = rows[i]!
    if (r.h !== i + 1) return fail('threads', label, `row ${i + 1} is bhāva ${r.h}`)
    if (!(Number.isInteger(r.lordHouse) && r.lordHouse >= 1 && r.lordHouse <= 12)) return fail('threads', label, `the lord of ${r.h} is in bhāva ${r.lordHouse}`)
    // GO6's inclusive count (D24: one implementation); a row is bhāva i + 1 by the check above, and its lord's bhāva in 1…12
    const count = houseFrom(r.lordHouse - 1, r.h - 1)
    if (r.countFromHouse !== count || r.ownHouse !== (r.lordHouse === r.h)) return fail('threads', label, `the lord of ${r.h} in ${r.lordHouse} is counted ${r.countFromHouse}, not ${count}`)
  }
  return pass('threads', label)
}

/**
 * `exchanges = engine` (T-COUNT): the engine's exchanges are exactly its exchange terminals (OV2), and their lords are
 * exactly the present parivartana items' participants, each exchange naming its own item where it names one.
 */
export function exchangesCheck(b: BhaveshaResult, items: readonly YogaResultItem[]): CheckResult {
  const label = 'exchanges = engine'
  const ex = b.exchanges.map((e) => pairKey([String(e.a), String(e.b)])).sort()
  const term = b.cycles.terminals.filter((t) => t.kind === 'exchange').map((t) => pairKey(t.members.map(String))).sort()
  if (ex.join(' ') !== term.join(' ')) return fail('exchanges', label, `the exchanges ${ex.join(', ') || 'none'} are not the exchange chains ${term.join(', ') || 'none'}`)
  const lordOf = (h: number): PlanetId | undefined => b.houses[h - 1]?.lord
  const lords = b.exchanges.map((e) => pairKey([lordOf(e.a) ?? '?', lordOf(e.b) ?? '?'])).sort()
  const yoga = items.map((y) => pairKey(y.participants)).sort()
  if (lords.join(' ') !== yoga.join(' ')) return fail('exchanges', label, `the exchanged lords ${lords.join(', ') || 'none'} are not the parivartana yogas ${yoga.join(', ') || 'none'}`)
  for (const e of b.exchanges) {
    if (e.yogaKey === null) continue
    const it = items.find((y) => y.key === e.yogaKey)
    if (!it || pairKey(it.participants) !== pairKey([lordOf(e.a) ?? '?', lordOf(e.b) ?? '?'])) return fail('exchanges', label, `the exchange of ${e.a} and ${e.b} names ${e.yogaKey}, which is not its lords' yoga`)
  }
  return pass('exchanges', label)
}

/**
 * The model of a chart's web, or the banner's words where the engine gives no table (R19); the class words in `script`,
 * the label mode's Sanskrit script.
 */
export function bwState(chart: Pick<ChartResult, 'bhavesha' | 'warnings' | 'yogas'>, script: SaScript = 'iast'): BwState {
  const b = chart.bhavesha
  if (!b) return { kind: 'banner', text: bannerText(chart) }
  const items = parivartanaItems(chart)
  const terminals = new Set(b.cycles.terminals.flatMap((t) => t.members))
  const exchanges: BwExchange[] = b.exchanges.map((e) => {
    const a = Math.min(e.a, e.b)
    const bb = Math.max(e.a, e.b)
    const id = e.yogaKey === null ? undefined : items.find((y) => y.key === e.yogaKey)?.id
    // the class reads the Lagna-counted houses: from the Candra lagna there is none to draw (T1-08 States)
    const cw = b.reference === 'lagna' && id !== undefined ? classWord(id, script) : null
    return { a, b: bb, lords: [b.houses[a - 1]?.lord ?? 'Su', b.houses[bb - 1]?.lord ?? 'Su'], word: cw?.word ?? null, name: cw?.name ?? null, lang: saLang(script) }
  })
  const m: BwModel = {
    b,
    rows: b.houses,
    reference: b.reference,
    polar: b.reference === 'lagna' ? polarNote(chart.warnings) : null,
    terminals,
    exchanges,
    checks: [threadsCheck(b.houses), exchangesCheck(b, items)],
  }
  return { kind: 'web', m }
}

/**
 * The node a selection focuses (T-LINK): the bhāva, counted from the web's reference sign (0-based), of the sign the
 * companion charts fill for it, by their own rules (display §9.3: `sync.selection`, whether a selection made in another
 * chart shows in `chartId`, the chart the web counts from; `sync.houseMapping`, which sign a house selection names);
 * null where it names none (a graha, nothing).
 */
export function focusNode(sel: Selection, refSign: number, chartId: string, sync: { selection: boolean; houseMapping: HouseMapping }): number | null {
  if (!sel || sel.kind === 'graha' || !selectionVisibleIn(sel, chartId, sync.selection)) return null
  const sign = mappedSign(sel, refSign + 1, sync.houseMapping)
  return sign === null ? null : houseFrom(sign - 1, refSign)
}

/**
 * Why there is no web under an unknown time (IN-bhavesha §9), by the engine's own rule (engine/bhavesha.ts, IR-OV §4.1):
 * it gives no table while any of the nine grahas changes sign during the day, so the reason names every graha whose
 * `bodies.<P>.sign` is in `chart.indeterminate`, the Moon first. The Moon, with its signs from `unknownTime.moonSigns`
 * on the birth day's clock: `the Moon changes sign during the day (Aq until 20:04, Pi after), so neither the Lagna nor
 * the Candra lagna holds` (Chennai 16 Mar 1980). Another graha, with the signs at the ends of its day's arc
 * (`unknownTime.arcs.<P>`, `Ge to Cn`; `between Ge and Cn` where it stations that day): a lord, `the Sun changes sign
 * during the day (Ge to Cn), so the bhāva its lordship reaches is not one fact`, never a claim that the Candra lagna
 * fails; a node, which lords nothing, `so the bhāva it occupies is not one fact`. Null where every sign holds (the
 * engine then gives a table) or the time is known. Formatting and lookups only: `sign` writes a sign's abbreviation
 * (0-based), `at` an instant on the birth day's clock, `name` a graha's English name.
 */
export function noWebReason(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>, sign: (s: number) => string, at: (jd: number) => string, name: (p: PlanetId) => string): string | null {
  const ut = chart.unknownTime
  const moving = new Set(chart.indeterminate ?? [])
  const gs = PLANET_IDS.filter((p) => moving.has(`bodies.${p}.sign`))
  if (!ut || !gs.length) return null
  const signOf = (lon: number): string => sign(Math.floor((((lon % 360) + 360) % 360) / 30))
  const the = (p: PlanetId): string => (p === 'Su' || p === 'Mo' ? `the ${name(p)}` : name(p))
  const parts = [...gs.filter((p) => p === 'Mo'), ...gs.filter((p) => p !== 'Mo')].map((p) => {
    if (p === 'Mo') {
      const ms = ut.moonSigns
      const signs = ms.map((x, i) => (i < ms.length - 1 ? `${sign(x.value)} until ${at(x.end)}` : `${sign(x.value)} after`))
      return `the Moon changes sign during the day (${signs.join(', ')}), so neither the Lagna nor the Candra lagna holds`
    }
    const a = ut.arcs[p]
    const span = a.stations.length ? `between ${signOf(a.lo)} and ${signOf(a.hi)}` : `${signOf(a.startLon)} to ${signOf(a.endLon)}`
    const so = p === 'Ra' || p === 'Ke' ? 'the bhāva it occupies is not one fact' : 'the bhāva its lordship reaches is not one fact'
    return `${the(p)} changes sign during the day (${span}), so ${so}`
  })
  return `No lordship web: ${parts.join('; ')}.`
}

/** The exchange a thread X → Y belongs to, if any. */
export function exchangeOf(m: BwModel, x: number, y: number): BwExchange | null {
  return m.exchanges.find((e) => (e.a === x && e.b === y) || (e.a === y && e.b === x)) ?? null
}

// ------------------------------------------------------------------------------------------------------------ words

/** The words a model is said and drawn in: graha names and abbreviations, numerals and ordinals (display settings). */
export interface BwWords {
  /** A graha's spoken English name (`Saturn`, `the Moon` without its article: `Moon`). */
  name: (p: PlanetId) => string
  /** A graha's abbreviation as the charts draw it (`Sa`, or its Devanagari). */
  abbr: (p: PlanetId) => string
  /**
   * A figure in the display's numerals (`display.format.numerals`, through the shared `citedNumerals`, SCOPE C23): every
   * figure the card writes goes through it, in its titles, spoken words, Copy as text and readout. A citation the words
   * hold (`PD 6.32`) is written as printed, never through it.
   */
  num: (n: number | string) => string
  /** An ordinal in the display's numerals (`12th`). */
  ord: (n: number) => string
  /** A sign's name in the label mode (sign 0-based). */
  sign: (s: number) => string
  /** The grahas of a bhāva (its sign 0-based) in the order the web draws and says them (`occupantOrder`). */
  order: (sign: number, ps: readonly PlanetId[]) => readonly PlanetId[]
  /** The basis each graha of an occupant block states in its title (`GRAHA_ORDER_TITLE` under an unknown time), or none. */
  orderTitle: string | null
}

/** The basis an occupant block states under an unknown time (SCOPE C80), in each of its grahas' titles: the charts' own. */
export { GRAHA_ORDER_TITLE } from '../../model/labels'

/** A bhāva's grahas in graha order: Su Mo Ma Me Ju Ve Sa Ra Ke (SCOPE C80). */
export function grahaOrder(ps: readonly PlanetId[]): PlanetId[] {
  return [...ps].sort((a, b) => PLANET_IDS.indexOf(a) - PLANET_IDS.indexOf(b))
}

/**
 * The order the web draws and says a bhāva's grahas in (T-EQ, SCOPE C80): under an unknown time graha order, whatever
 * the label order and whatever the day does, since a degree order the day can reverse is not a birth fact; with the
 * time known the order its companion chart's cell lists them in (`cell`: the cell of a sign, 0-based, as the D1 or the
 * Candra lagna chart lists it under `display.labels.order`), a graha the cell does not list after those it does.
 */
export function occupantOrder(timeUnknown: boolean, cell: (sign: number) => readonly (string | null)[]): BwWords['order'] {
  if (timeUnknown) return (_sign, ps) => grahaOrder(ps)
  return (sign, ps) => {
    const seq = cell(sign)
    const at = (p: PlanetId): number => (seq.includes(p) ? seq.indexOf(p) : seq.length + ps.indexOf(p))
    return [...ps].sort((a, b) => at(a) - at(b))
  }
}

const listAnd = (xs: readonly string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`)

/**
 * The class word's title (the chip's, IN-bhavesha §3; the prototype's disclosure): `Mahā parivartana between bhāvas 9
 * and 11: Saturn ⇄ Mars. Class from the two exchanged bhāvas (PD 6.32); Saturn also lords 8, Mars also lords 6: not
 * considered.` PD 6.32 classes the 66 pairs of bhāvas (yogas §11 Q24, SCOPE C91), so a graha's other lordships do not
 * count. It names the book (SCOPE C31, C46: no developer id and no `§` in a visible string). Each graha's other
 * lordships are the engine's rows.
 */
export function classTitle(m: BwModel, e: BwExchange, w: Pick<BwWords, 'name' | 'num'>): string {
  const other = e.lords.map((p) => {
    const hs = m.rows.filter((r) => r.lord === p && r.h !== e.a && r.h !== e.b).map((r) => w.num(r.h))
    return `${w.name(p)} also lords ${hs.length ? listAnd(hs) : 'no other bhāva'}`
  })
  return `${e.name ?? ''} between bhāvas ${w.num(e.a)} and ${w.num(e.b)}: ${e.lords.map(w.name).join(' ⇄ ')}. Class from the two exchanged bhāvas (PD 6.32); ${other.join(', ')}: not considered.`
}

/**
 * A bhāva's line (the spoken list, Copy as text): `House 7, lord Saturn in house 5, 11th from 7`, then its sign and
 * occupants in the companion chart's order; under an unknown time in graha order (SCOPE C80). The count from the bhāva
 * is said as a count, never as a verdict (IR-OV §10 Q1: whether a lord 6th, 8th or 12th from its bhāva harms it is
 * disputed; the drawn key says the count too).
 */
export function rowLine(m: BwModel, r: BhaveshaHouse, w: BwWords): string {
  const ex = exchangeOf(m, r.h, r.lordHouse)
  const exw = ex && !r.ownHouse ? `; exchange with house ${w.num(r.lordHouse)}${ex.word ? ` (${ex.word})` : m.reference === 'moon' ? ' (its class reads the Lagna, which is undetermined)' : ''}` : ''
  const occ = r.occupants.length ? `occupied by ${listAnd(w.order(r.sign, r.occupants).map(w.name))}` : 'empty'
  return `${nodeLabel(m, r, w)}${exw}; ${w.sign(r.sign)}, ${occ}.`
}

/** The frame in words: what the web counts from. */
export function frameWords(m: BwModel, w: BwWords): string {
  const sign = w.sign(m.rows[0]?.sign ?? 0)
  if (m.reference === 'moon')
    return `The birth time is unknown, so the Lagna is undetermined; each bhāva, counted from the Candra lagna (the Moon's sign, ${sign}) in whole signs, sends a thread to the bhāva its lord occupies. ${GRAHA_ORDER_SPOKEN}`
  const polar = m.polar ? ` Polar place: ${m.polar.replace(/\.$/, '')}. The web counts from the D1 Lagna, as the D1 chart beside it does.` : ''
  return `Each bhāva of the D1, counted from the Lagna (${sign}) in whole signs, sends a thread to the bhāva its lord occupies.${polar}`
}

/**
 * The frame's words as the drawing's key states them (T1-08: `from Lagna · whole sign`; States: `from Candra lagna ·
 * Lagna undetermined`; the polar Lagna), as wordings, the first the key has room for: each a list of key lines. Under
 * the Moon's reference the last is the prototype's narrow form, `time unknown` (its tag's at the narrowest widths),
 * for a crowded web at the narrow slot; the lines' title says the whole (`frameTitle`). From the Lagna the last is the
 * reference alone (`from Lagna`), for a web whose occupants leave no corner a line clear of their rows (IN-bhavesha §3):
 * its title says the whole (`frameTitle`), and the D1 card beside the web says `whole sign` in its heading.
 */
export function frameLines(m: BwModel): string[][] {
  if (m.reference === 'moon') return [['from Candra lagna', 'Lagna undetermined'], ['Candra lagna', 'Lagna undetermined'], ['Candra lagna', 'time unknown']]
  const from = m.polar ? 'polar Lagna' : 'from Lagna'
  return [[`${from} · whole sign`], [from, 'whole sign'], [from]]
}

/**
 * The frame's wordings where it stands first, its key's lines after it (IN-bhavesha §3): `frameLines`, and under the
 * Moon's reference the reference alone after them (`Candra lagna`, its title the whole frame), for a web whose corners
 * hold no two-line wording even with no key line in them. From the Lagna the reference alone is already the last.
 */
export function frameFirstLines(m: BwModel): string[][] {
  return m.reference === 'moon' ? [...frameLines(m), ['Candra lagna']] : frameLines(m)
}

/** The word of the frame that the birth time leaves undetermined, drawn in the shared Varies mark (SCOPE W16). */
export const FRAME_VARIES = 'undetermined'

/**
 * The frame the card's name states in its title (IN-bhavesha §1): what the web counts from (T1-08 r1's `from Lagna ·
 * whole sign`); with no table, the prototype's caption under an undetermined Lagna, `Lagna undetermined`, which r2
 * shows too (IN-bhavesha §9; never `from Lagna`, which the banner says does not hold), or, a time known, `no lordship
 * table`.
 */
export function cardFrame(st: BwState, timeUnknown: boolean): string {
  if (st.kind === 'banner') return timeUnknown ? 'Lagna undetermined' : 'no lordship table'
  const m = st.m
  return m.reference === 'moon' ? 'from Candra lagna · Lagna undetermined' : m.polar ? 'polar Lagna · whole sign' : 'from Lagna · whole sign'
}

/**
 * The frame lines' title: the engine's polar words, or under the Moon's reference the frame in a sentence; else none.
 * A wording that leaves `whole sign` out (`from Lagna` alone) says it in its title: `from Lagna · whole sign`, with the
 * polar words after it at a polar place.
 */
export function frameTitle(m: BwModel, lines: readonly string[] = frameLines(m)[0]!): string | null {
  if (m.reference === 'moon') return 'Counted from the Candra lagna (the Moon’s sign): the birth time is unknown, so the Lagna is undetermined.'
  if (lines.some((l) => l.includes('whole sign'))) return m.polar
  const whole = frameLines(m)[0]!.join(' · ')
  return m.polar ? `${whole}: ${m.polar}` : whole
}

/**
 * Where the chains end, in words (the readout's title and the spoken list's last line): `Where the chains end: lords at
 * home in 1 and 2. 11 of 12 bhāvas lead to 2; 1 of 12 bhāvas leads to 1.` An exchange's bhāvas are joined by `and`, a
 * cycle's named as the cycle (`lead to the cycle 9, 11, 10, 12`).
 */
export function endsWords(m: BwModel, w: Pick<BwWords, 'num'>): string {
  const ts = m.b.cycles.terminals
  const out: string[] = []
  const own = ts.filter((t) => t.kind === 'own').map((t) => w.num(t.members[0]!))
  if (own.length) out.push(`${own.length > 1 ? 'lords' : 'lord'} at home in ${listAnd(own)}`)
  for (const t of ts) {
    if (t.kind === 'exchange') {
      const e = exchangeOf(m, t.members[0]!, t.members[1]!)
      out.push(`${e?.word ? `${e.word} exchange` : 'exchange'} of ${t.members.map(w.num).join(' and ')}`)
    } else if (t.kind === 'cycle') out.push(`the cycle ${t.members.map(w.num).join(', ')}`)
  }
  const to = (t: (typeof ts)[number]): string => (t.kind === 'cycle' ? `the cycle ${t.members.map(w.num).join(', ')}` : t.members.map(w.num).join(' and '))
  const lead = ts.map((t) => `${w.num(t.basin.length)} of ${w.num(12)} bhāvas ${t.basin.length === 1 ? 'leads' : 'lead'} to ${to(t)}`).join('; ')
  return `Where the chains end: ${out.join('; ')}. ${lead}.`
}

/**
 * The spoken list (and Copy as text): the frame, one line per bhāva, then where the chains end; with a bhāva focused
 * whose focus line the key has no corner for, that line (`unplaced`); and what the drawing left out for want of room
 * (`left`, the layout's list). SCOPE C21: a label that cannot be placed is listed in words, in the spoken list and Copy
 * as text as well as on the card.
 */
export function spokenLines(m: BwModel, w: BwWords, unplaced: number | null = null, left: readonly string[] = []): string[] {
  // the graha by its name, as every row line names it (the abbreviation is the drawn key's: a screen reader says `Ju` as a syllable)
  const focus = unplaced === null ? [] : focusLines(m, unplaced, { ...w, abbr: w.name }).slice(0, 1).map((l) => `House ${w.num(unplaced)} focused: ${l}.`)
  const lost = leftOutText(left)
  return [`${BW_TITLE}: ${frameWords(m, w)}`, ...m.rows.map((r) => rowLine(m, r, w)), endsWords(m, w), ...focus, ...(lost === null ? [] : [`${lost}.`])]
}

// ------------------------------------------------------------------------------------------------------- left out

/*
 * What the drawing leaves out for want of room, each in words (SCOPE C21, IN-bhavesha §4): the layout lists them, the
 * card's note shows them (the kit's ladder, C64), and the spoken list and Copy as text end with them.
 */

/** A count tag left out: `the 8th tag of house 3 (its lord in 10)`. */
export function leftTag(r: BhaveshaHouse, w: Pick<BwWords, 'num' | 'ord'>): string {
  return `the ${w.ord(r.countFromHouse)} tag of house ${w.num(r.h)} (its lord in ${w.num(r.lordHouse)})`
}

/** A class word left out: `Mahā, the class word of the exchange of 9 and 11`. */
export function leftClass(e: BwExchange, w: Pick<BwWords, 'num'>): string {
  return `${e.word ?? ''}, the class word of the exchange of ${w.num(e.a)} and ${w.num(e.b)}`
}

/** A line of the corner key left out: `the key’s thread line (to where its lord sits)`, or its tag line. */
export function leftKeyLine(kind: 'thread' | 'tag', words: string): string {
  return `the key’s ${kind} line (${words})`
}

/** The frame left out: `the frame (from Lagna · whole sign)`. */
export function leftFrame(m: BwModel): string {
  return `the frame (${frameLines(m)[0]!.join(' · ')})`
}

/** A block of grahas left out: `the grahas of house 4 (Sun and Mercury)`. */
export function leftGrahas(h: number, ps: readonly PlanetId[], w: Pick<BwWords, 'num' | 'name'>): string {
  return `the ${ps.length > 1 ? 'grahas' : 'graha'} of house ${w.num(h)} (${listAnd(ps.map(w.name))})`
}

/** The drawing's accessible name: `Bhāveśa of the D1 from Lagna; chains end at house 1 and house 2 (lords in their own house)`. */
export function ariaLabel(m: BwModel, w: Pick<BwWords, 'name' | 'num'>): string {
  const ts = m.b.cycles.terminals
  const parts: string[] = []
  const own = ts.filter((t) => t.kind === 'own').map((t) => `house ${w.num(t.members[0]!)}`)
  if (own.length) parts.push(`${listAnd(own)} (${own.length > 1 ? 'lords in their own house' : 'lord in its own house'})`)
  for (const t of ts.filter((x) => x.kind === 'exchange')) {
    const e = exchangeOf(m, t.members[0]!, t.members[1]!)
    parts.push(`the ${e?.word ? `${e.word} ` : ''}exchange of houses ${t.members.map(w.num).join(' and ')}${e ? ` (${e.lords.map(w.name).join(' and ')})` : ''}`)
  }
  for (const t of ts.filter((x) => x.kind === 'cycle')) parts.push(`the cycle of houses ${t.members.map(w.num).join(', ')}`)
  return `Bhāveśa ${m.reference === 'moon' ? 'from the Candra lagna (the Lagna undetermined)' : 'of the D1 from Lagna'}; chains end at ${listAnd(parts)}`
}

/** A node's hit label: the bhāva's line without its occupants (the hit target's name, as the spoken list says it). */
export function nodeLabel(m: BwModel, r: BhaveshaHouse, w: Pick<BwWords, 'name' | 'num' | 'ord'>): string {
  const where = r.ownHouse ? 'its own house' : `${w.ord(r.countFromHouse)} from ${w.num(r.h)}`
  return `House ${w.num(r.h)}, lord ${w.name(r.lord)} in house ${w.num(r.lordHouse)}, ${where}`
}

// --------------------------------------------------------------------------------------------------------- readout

/**
 * One part of the readout (r2): a lord at home, an exchange, a cycle, or the convergence: how many bhāvas lead to the
 * largest basin's terminal (`kind`, and `only` where no other terminal is of its kind, so a word names it).
 */
export type ReadoutPart =
  | { t: 'own'; h: number }
  | { t: 'exchange'; a: number; b: number; word: string | null; lang: SaLang }
  | { t: 'cycle'; members: readonly number[] }
  | { t: 'lead'; n: number; to: readonly number[]; kind: 'own' | 'exchange' | 'cycle'; only: boolean }

/** An exchange terminal as a readout part: its two bhāvas and its class word, in its run's language. */
function exchangePart(m: BwModel, a: number, b: number): Extract<ReadoutPart, { t: 'exchange' }> {
  const e = exchangeOf(m, a, b)
  return { t: 'exchange', a, b, word: e?.word ?? null, lang: e?.lang ?? 'sa-Latn' }
}

/** The readout's parts, from OV2's terminals: lords at home, exchanges and cycles, then how many bhāvas lead to the largest. */
export function readoutParts(m: BwModel): ReadoutPart[] {
  const ts = m.b.cycles.terminals
  const out: ReadoutPart[] = []
  for (const t of ts) if (t.kind === 'own') out.push({ t: 'own', h: t.members[0]! })
  for (const t of ts)
    if (t.kind === 'exchange') out.push(exchangePart(m, t.members[0]!, t.members[1]!))
    else if (t.kind === 'cycle') out.push({ t: 'cycle', members: t.members })
  const big = ts.reduce((a, b) => (b.basin.length > a.basin.length ? b : a), ts[0]!)
  if (big) out.push({ t: 'lead', n: big.basin.length, to: big.members, kind: big.kind, only: ts.filter((t) => t.kind === big.kind).length === 1 })
  return out
}

/**
 * The readout's fit rungs, the first that fits (never an ellipsis, never the count dropped; IN-bhavesha §4): 0 as
 * written; 1 drops `bhāvas`; 2 drops `exchange` after a class word; 3 drops `Ends:`; 4 writes the count compact (`11 of
 * 12 → 2`), and where all twelve lead to the one end, the count and the end in one (`all 12 → 9 ⇄ 11 Mahā`); 5 names
 * the convergence's cycle by its kind where it is the only one (`10 of 12 → the cycle`; an exchange's two mini nodes are
 * narrower than `the exchange`); 6 writes each cycle as its length (`cycle of 4`); 7, where an exchange's class word
 * stands, the terminals alone, each as at 6 (`9 ⟲ · 3 ⇄ 12 Dainya`): the class word outranks the counts clause (SCOPE
 * C86), which the threads draw and the title, the spoken list and Copy as text say; where none stands, the terminals
 * and the counts clause, a wordless exchange without `exchange`; 8 the counts alone
 * (`3 ends · 10 of 12 lead to one`), the terminals left to the drawing's inked rims and to the title, the spoken list
 * and Copy as text. Where none fits (a room under the card's least width) the line is left empty, its words kept in its
 * title, the spoken list and Copy as text.
 */
export const READOUT_RUNGS = 9
/** The rung of the terminals alone where a class word stands (the follow's ladder: its rungs 7 and 8 draw as 6). */
const RUNG_TERMINALS = 7
/** The last rung, the counts alone (where some bhāva leads to another end). */
const RUNG_COUNTS = 8

/**
 * A piece of the readout as it is drawn, so its text, its width and its drawing are one list: words (a run, a space at
 * either end a word space), a bhāva's mini node (with its loop for a lord at home; `home`: its loop is said by the words
 * beside it), the drawn arrow and exchange mark, and the separator.
 */
export type RoPiece = { k: 'w'; t: string; lang?: SaLang } | { k: 'n'; h: number; loop?: boolean; home?: boolean; cur?: boolean } | { k: 'arrow' } | { k: 'ex' } | { k: 'sep' }

const word = (t: string, lang?: SaLang): RoPiece => (lang ? { k: 'w', t, lang } : { k: 'w', t })
const nodeP = (h: number, loop = false, home = false, cur = false): RoPiece => ({ k: 'n', h, ...(loop ? { loop } : {}), ...(home ? { home } : {}), ...(cur ? { cur } : {}) })
/** Bhāvas joined by a mark (the exchange's, or the arrow along a cycle). */
const joined = (hs: readonly number[], mark: 'arrow' | 'ex'): RoPiece[] => hs.flatMap((h, i) => (i ? [{ k: mark }, nodeP(h)] : [nodeP(h)]))

/** A terminal part as drawn at a rung (the rest readout's and the follow's end); `home`: a lord at home's loop said by the words after it. */
function termPieces(p: ReadoutPart, rung: number, num: (n: number | string) => string, home = false): RoPiece[] {
  if (p.t === 'own') return [nodeP(p.h, true, home)]
  if (p.t === 'exchange') {
    // the class word's run holds the word alone, its space before it in the readout's own face; `exchange` goes after
    // a class word at 2, and after a wordless exchange at 7 (the rung that keeps the counts clause there)
    const ex = p.word ? rung < 2 : rung < RUNG_TERMINALS
    return [...joined([p.a, p.b], 'ex'), ...(p.word ? [word(' '), word(p.word, p.lang)] : []), ...(ex ? [word(' exchange')] : [])]
  }
  if (p.t === 'cycle') return rung >= 6 ? [word(`cycle of ${num(p.members.length)}`)] : joined([...p.members, p.members[0]!], 'arrow')
  return []
}

/** The convergence as drawn at a rung: `11 of 12 bhāvas lead to 2`, `all 12 bhāvas lead there`, `10 of 12 → 9 → 11 → 10 → 12`. */
function leadPieces(p: Extract<ReadoutPart, { t: 'lead' }>, rung: number, num: (n: number | string) => string, ends: number): RoPiece[] {
  const bh = rung >= 1 ? '' : ' bhāvas'
  if (p.n === 12) return [word(`all ${num(12)}${bh} lead there`)]
  const count = `${num(p.n)} of ${num(12)}`
  if (rung >= RUNG_COUNTS) return [word(`${num(ends)} ${ends === 1 ? 'end' : 'ends'}`), { k: 'sep' }, word(`${count} lead to one`)]
  const to = p.kind === 'own' ? [nodeP(p.to[0]!)] : rung >= 5 && p.only && p.kind === 'cycle' ? [word('the cycle')] : joined(p.to, p.kind === 'exchange' ? 'ex' : 'arrow')
  return rung >= 4 ? [word(count), { k: 'arrow' }, ...to] : [word(`${count}${bh} ${p.n === 1 ? 'leads' : 'lead'} to `), ...to]
}

/** The rest readout as drawn at a rung: `Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2` at rung 0. */
export function readoutPieces(parts: readonly ReadoutPart[], rung: number, num: (n: number | string) => string): RoPiece[] {
  const lead = parts.find((p): p is Extract<ReadoutPart, { t: 'lead' }> => p.t === 'lead')
  const ends = parts.length - (lead ? 1 : 0)
  // the last rung: the counts alone
  if (rung >= RUNG_COUNTS && lead && lead.n < 12) return leadPieces(lead, rung, num, ends)
  // a class word outranks the counts clause (SCOPE C86): the terminals alone, each as at 6
  if (rung >= RUNG_TERMINALS && parts.some((p) => p.t === 'exchange' && p.word !== null))
    return parts.filter((p) => p.t !== 'lead').flatMap((p, i) => [...(i ? [{ k: 'sep' } as const] : []), ...termPieces(p, RUNG_TERMINALS - 1, num)])
  // all twelve lead to the one end: the count and the end in one
  if (rung >= 4 && lead && lead.n === 12 && ends === 1) return [word(`all ${num(12)}`), { k: 'arrow' }, ...termPieces(parts[0]!, rung, num)]
  const out: RoPiece[] = rung >= 3 ? [] : [word('Ends: ')]
  parts.forEach((p, i) => {
    if (i) out.push({ k: 'sep' })
    out.push(...(p.t === 'lead' ? leadPieces(p, rung, num, ends) : termPieces(p, rung, num)))
  })
  return out
}

/**
 * The readout during a follow (IN-bhavesha §4): the bhāvas the chain has reached (a lord-at-home hop is the node's
 * loop, not a second node: `loops` holds those bhāvas), and once it has reached its end, its terminal as the rest
 * readout states it.
 */
export interface FollowReadout {
  seen: readonly number[]
  loops: ReadonlySet<number>
  end: ReadoutPart | null
}

/** The follow's readout after `hops` hops from `start` (OV2's path and terminal). */
export function followReadout(m: BwModel, start: number, hops: number): FollowReadout {
  const path = followPath(m, start).slice(0, hops + 1)
  const seen: number[] = []
  const loops = new Set<number>()
  path.forEach((h, i) => (i > 0 && h === path[i - 1] ? loops.add(h) : seen.push(h)))
  if (hops < followPath(m, start).length - 1) return { seen, loops, end: null }
  const t = m.b.cycles.terminals[m.b.cycles.terminalOf[start - 1] ?? -1]
  const end: ReadoutPart | null = !t
    ? null
    : t.kind === 'own'
      ? { t: 'own', h: t.members[0]! }
      : t.kind === 'exchange'
        ? exchangePart(m, t.members[0]!, t.members[1]!)
        : { t: 'cycle', members: t.members }
  return { seen, loops, end }
}

/**
 * The chain a follow's readout draws at a rung: every bhāva reached, or at rung 4 and on (where the chain has gone past
 * its start) only the bhāva reached, after `at`.
 */
export function followChain(f: FollowReadout, rung: number): { at: boolean; nodes: readonly number[] } {
  return rung >= 4 && f.seen.length > 1 ? { at: true, nodes: f.seen.slice(-1) } : { at: false, nodes: f.seen }
}

/**
 * The follow's readout as drawn at a rung: `Follow: 1 → 10 → 2 ⟲ · ends: 2 ⟲ lord at home` at rung 0; 1 drops `lord
 * at home`, 2 `exchange` after a class word, 3 `Follow:` and `ends:`, 4 shows only the bhāva reached, 6 a cycle by its
 * length; 7 and 8 draw as 6. A lord at home is said once, at the end: the chain's last node and the end's node leave it to the words
 * after them at rung 0, and the chain's last node to the end's node at the others.
 */
export function followPieces(f: FollowReadout, rung: number, num: (n: number | string) => string): RoPiece[] {
  const c = followChain(f, rung)
  const own = f.end?.t === 'own'
  const out: RoPiece[] = [...(rung >= 3 ? [] : [word('Follow: ')]), ...(c.at ? [word('at ')] : [])]
  c.nodes.forEach((h, i) => {
    if (i) out.push({ k: 'arrow' })
    // the bhāva the follow stands on, which the drawing rings in the accent, has the accent rim (`cur`)
    out.push(nodeP(h, f.loops.has(h), own && i === c.nodes.length - 1, i === c.nodes.length - 1))
  })
  if (f.end) out.push({ k: 'sep' }, ...(rung >= 3 ? [] : [word('ends: ')]), ...termPieces(f.end, Math.min(rung, RUNG_TERMINALS - 1), num, own && rung < 1), ...(own && rung < 1 ? [word(' lord at home')] : []))
  return out
}

/** Pieces as plain text (`data-text`, the unit tests): a loop as `⟲`, the marks as `→` and `⇄`, the separator `·`. */
export function piecesText(ps: readonly RoPiece[], num: (n: number | string) => string): string {
  return ps.map((p) => (p.k === 'w' ? p.t : p.k === 'n' ? `${num(p.h)}${p.loop ? ' ⟲' : ''}` : p.k === 'arrow' ? ' → ' : p.k === 'ex' ? ' ⇄ ' : ' · ')).join('')
}

/** The readout's type (DESIGN §5 Chart card r2): 11 px, the mini nodes 15 px tall, a lord at home's loop 4.25 px. */
export const RO_PX = 11
export const MINI_H = 15
export const MINI_LOOP_R = 4.25
/** The drawn widths of the marks: each icon's box and its 2 px margins (`.bw-i`); the separator's margins (`.bw-sep`). */
export const ARROW_W = 10 + 4
export const EX_W = 11 + 4
export const SEP_MARGIN = 5

/**
 * How the readout is measured: a text at a size and weight, fractional px (kit/measure, or the units' rule), a run in
 * its language (`sa-Deva`: as the page sets it, in the Devanagari face at base.css's 1.1 em), and a word space at 11 px.
 */
export interface RoMeasure {
  text: (t: string, size: number, weight: 400 | 600, lang?: SaLang) => number
  gap: number
}

/** A mini node's rim width: its numeral at 10 px 600 with 4 px each side, never narrower than it is tall. */
export const miniRim = (label: string, mx: RoMeasure): number => Math.max(MINI_H, Math.ceil(mx.text(label, 10, 600)) + 8)

/**
 * A mini node's drawn width: its rim, and for a lord at home the loop beyond it (the loop's centre `R + rl − 2.5` past
 * the rim's right centre, its far side `rl` and half its 1 px stroke further: the rim and `2·rl − 2`, rounded up).
 */
export const miniWidth = (label: string, mx: RoMeasure, loop = false): number => {
  const w = miniRim(label, mx)
  return loop ? Math.ceil(w + 2 * MINI_LOOP_R - 2) : w
}

/** A run of words at 11 px, in its language: the probe drops a space at either end of a text, so each is a word space's advance. */
export function roWord(t: string, mx: RoMeasure, lang?: SaLang): number {
  const core = t.trim()
  const ends = t.length - t.trimStart().length + (core ? t.length - t.trimEnd().length : 0)
  return mx.text(core, RO_PX, 400, lang) + ends * mx.gap
}

/** The separator's drawn width in r2: its `·` and its margins (`.bw-sep`). */
export const sepWidth = (mx: RoMeasure): number => roWord('·', mx) + 2 * SEP_MARGIN

/** The width the pieces take as drawn (the ladder's measure, which e2e holds the drawn line to). */
export function piecesWidth(ps: readonly RoPiece[], num: (n: number | string) => string, mx: RoMeasure): number {
  return ps.reduce((a, p) => a + (p.k === 'w' ? roWord(p.t, mx, p.lang) : p.k === 'n' ? miniWidth(num(p.h), mx, p.loop) : p.k === 'arrow' ? ARROW_W : p.k === 'ex' ? EX_W : sepWidth(mx)), 0)
}

/** The note's rungs for what was left out (the kit's ladder: the words, the two counts, then `+N`), in the display's numerals. */
export const noteRungs = (left: readonly string[], num: (n: number | string) => string): string[] => leftOutRungs(left, (s) => num(s))

/**
 * The room r2 keeps for the note (SCOPE C64: its last rung, `+N`, never gives way): the separator and `+N`; 0 where
 * nothing is left out. The readout sets its rung in the room less this.
 */
export function noteReserve(left: readonly string[], num: (n: number | string) => string, mx: RoMeasure): number {
  const rungs = noteRungs(left, num)
  return rungs.length ? sepWidth(mx) + roWord(rungs[rungs.length - 1]!, mx) : 0
}

/**
 * The two rooms r2 offers a readout beside the note of what the drawing left out (IN-bhavesha §4): the room less the
 * separator and `+N`, the note's last rung, which never gives way (SCOPE C64), and the room less the separator and `N not
 * drawn`, beside which the note never falls to `+N`; null where nothing is left out (the readout has the whole room).
 */
export function noteRooms(left: readonly string[], room: number, num: (n: number | string) => string, mx: RoMeasure): { plus: number; words: number } | null {
  const rungs = noteRungs(left, num)
  if (!rungs.length) return null
  return { plus: room - noteReserve(left, num, mx), words: room - sepWidth(mx) - roWord(rungs[rungs.length - 2]!, mx) }
}

/** A text whose last letter is a figure, Latin or Devanagari (`in 10`, `cycle of 4`, `in १०`). */
const endsInFigureText = (t: string): boolean => /[0-9\u0966-\u096F]$/u.test(t.trimEnd())

/**
 * Whether drawn pieces end in a figure: a mini node, or a run whose last letter is a figure. A `+N` after them can be
 * read as an addend (`3 ⇄ 12 · +1` as `12 + 1`; SCOPE C86).
 */
export function endsInFigure(ps: readonly RoPiece[]): boolean {
  const p = ps[ps.length - 1]
  return p !== undefined && (p.k === 'n' || (p.k === 'w' && endsInFigureText(p.t)))
}

/** Whether a ladder (`pieces` at each rung) at its first rung that fits `room` ends in a figure; false where none fits. */
function ladderEndsInFigure(pieces: (rung: number) => readonly RoPiece[], room: number, num: (n: number | string) => string, mx: RoMeasure): boolean {
  const r = readoutRung(pieces, room, num, mx)
  return r >= 0 && endsInFigure(pieces(r))
}

/**
 * The room a readout sets its rung in beside the note (SCOPE C86, the kit's guard: no drawn `+N` after a figure on its
 * line): the room less `N not drawn` where the readout in the room less `+N` would end in a figure (`endsAt(room)`: a
 * mini node, `in 10`), even where it then says less; else the room less `+N`. The whole room where nothing is left out.
 * The follow's and the focus line's ladders take it as it is (`followRoom`, `focusRoom`); the rest readout's `restRoom`
 * adds its own rule.
 */
function noteRoom(left: readonly string[], room: number, num: (n: number | string) => string, mx: RoMeasure, endsAt: (room: number) => boolean): number {
  const rooms = noteRooms(left, room, num, mx)
  if (!rooms) return room
  return endsAt(rooms.plus) ? rooms.words : rooms.plus
}

/**
 * What the rest readout states at a rung beyond its wording: whether it names the terminals (and so draws any class
 * word, which stands wherever they are named), and whether it draws the counts clause, which the class word outranks
 * at 7 (SCOPE C86).
 */
function restSays(parts: readonly ReadoutPart[], rung: number): string {
  const lead = parts.find((p) => p.t === 'lead')
  const named = !(rung >= RUNG_COUNTS && lead !== undefined && lead.n < 12)
  const counted = lead !== undefined && !(named && rung >= RUNG_TERMINALS && parts.some((p) => p.t === 'exchange' && p.word !== null))
  return `${named} ${counted}`
}

/**
 * The room the readout at rest sets its rung in beside the note of what the drawing left out (IN-bhavesha §4): the room
 * less the separator and `N not drawn` where the readout in the room less `+N` would end in a figure (SCOPE C86:
 * `9 of 12 → 3 ⇄ 12 · +1` reads as `12 + 1`), or where the rung that fits there states what the rung in the room less
 * `+N` states (the terminals named, the class word and the counts clause where that one draws them), so the note says
 * `N not drawn` and never a bare `+N` beside a readout that gave up nothing for it (`+1` after `all 12 bhāvas lead
 * there` reads as an addend to the count); else the room less the separator and `+N`, the note's last rung, which never
 * gives way (SCOPE C64). The whole room where nothing is left out.
 */
export function restRoom(m: BwModel, left: readonly string[], room: number, num: (n: number | string) => string, mx: RoMeasure): number {
  const rooms = noteRooms(left, room, num, mx)
  if (!rooms) return room
  const parts = readoutParts(m)
  const pieces = (k: number): RoPiece[] => readoutPieces(parts, k, num)
  if (ladderEndsInFigure(pieces, rooms.plus, num, mx)) return rooms.words
  const [rp, rw] = [readoutRung(pieces, rooms.plus, num, mx), readoutRung(pieces, rooms.words, num, mx)]
  return rp >= 0 && rw >= 0 && restSays(parts, rw) === restSays(parts, rp) ? rooms.words : rooms.plus
}

/** The room the follow's readout sets its rung in beside the note (`noteRoom`): a follow's chain ends in a mini node. */
export function followRoom(f: FollowReadout, left: readonly string[], room: number, num: (n: number | string) => string, mx: RoMeasure): number {
  return noteRoom(left, room, num, mx, (r) => ladderEndsInFigure((k) => followPieces(f, k, num), r, num, mx))
}

/** The focus line's rung in a room: its longest wording that fits, else none (-1). */
export const focusRung = (lines: readonly string[], room: number, mx: RoMeasure): number => fitLadder(lines, room, (t) => roWord(t, mx))

/** The room a focus line in the readout's place sets its wording in beside the note (`noteRoom`): it ends `in 10`. */
export function focusRoom(lines: readonly string[], left: readonly string[], room: number, num: (n: number | string) => string, mx: RoMeasure): number {
  return noteRoom(left, room, num, mx, (r) => {
    const k = focusRung(lines, r, mx)
    return k >= 0 && endsInFigureText(lines[k]!)
  })
}

/**
 * The note as r2 draws it beside a readout `used` px wide (0: none drawn): the first of its rungs that fits the rest of
 * the room, else `+N` (`leftOutAt`), and its title, the words; null where nothing is left out.
 */
export function notePlaced(left: readonly string[], room: number, used: number, num: (n: number | string) => string, mx: RoMeasure): { rung: number; text: string; title: string } | null {
  const rungs = noteRungs(left, num)
  if (!rungs.length) return null
  const rung = leftOutAt(rungs, room - used - (used > 0 ? sepWidth(mx) : 0), (t) => roWord(t, mx))
  return { rung, text: rungs[rung]!, title: num(leftOutText(left) ?? '') }
}

/** The readout as plain text at a rung (`Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2` at rung 0). */
export function readoutText(parts: readonly ReadoutPart[], rung = 0, num: (n: number | string) => string = String): string {
  return piecesText(readoutPieces(parts, rung, num), num)
}

/** The follow's readout as plain text at a rung (`Follow: 1 → 10 → 2 ⟲ · ends: 2 ⟲ lord at home` at rung 0). */
export function followText(f: FollowReadout, rung = 0, num: (n: number | string) => string = String): string {
  return piecesText(followPieces(f, rung, num), num)
}

/** The first rung whose pieces fit `room` (fractional px), or -1 where none does (the line is then left empty). */
export function readoutRung(pieces: (rung: number) => readonly RoPiece[], room: number, num: (n: number | string) => string, mx: RoMeasure): number {
  for (let r = 0; r < READOUT_RUNGS; r++) if (piecesWidth(pieces(r), num, mx) <= room + 1e-9) return r
  return -1
}

// ---------------------------------------------------------------------------------------------------------- follow

/**
 * The bhāva a selected graha stands in, in the web's reference (OV1's occupants): the Lagna's own is bhāva 1 counted
 * from the Lagna; counted from the Candra lagna the Lagna is undetermined, so it names none (bhāva 1 there is the
 * Moon's sign, where the Lagna is not known to be).
 */
export function grahaBhava(m: BwModel, graha: string): number | null {
  if (graha === 'As') return m.reference === 'moon' ? null : 1
  return m.rows.find((x) => (x.occupants as readonly string[]).includes(graha))?.h ?? null
}

/**
 * Where Follow starts (T1-08 Interaction): the focused bhāva; else, with a graha selected, the bhāva it stands in
 * (`grahaBhava`); else bhāva 1.
 */
export function followStart(m: BwModel, focused: number | null, graha: string | null): number {
  return focused ?? (graha ? grahaBhava(m, graha) : null) ?? 1
}

/**
 * Why a follow starts at bhāva 1 though a graha is selected, said with its start (IN-bhavesha §5): the Lagna selected
 * under an unknown time, which names no bhāva of the Candra lagna; null otherwise.
 */
export function followFromNote(m: BwModel, focused: number | null, graha: string | null): string | null {
  return focused === null && graha === 'As' && m.reference === 'moon' ? 'the Lagna is undetermined, so from the Candra lagna' : null
}

/** The chain from a bhāva (OV2's path: each hop the lord's bhāva, to and round its terminal). */
export function followPath(m: BwModel, start: number): readonly number[] {
  return m.b.cycles.paths[start - 1] ?? [start]
}

/** The follow's mode in the tab's bus (R-Q): `follow-<start>-<hops>`, or none at rest. */
export function followMode(start: number, hops: number): string {
  return `follow-${start}-${hops}`
}

/** A bus mode read back: the start and the hops taken, within the chain; null at rest or for a stale value. */
export function followOf(m: BwModel, mode: string | undefined): { start: number; hops: number } | null {
  const g = /^follow-(\d{1,2})-(\d{1,2})$/.exec(mode ?? '')
  if (!g) return null
  const start = Number(g[1])
  const hops = Number(g[2])
  const path = m.b.cycles.paths[start - 1]
  if (!path || hops < 1 || hops > path.length - 1) return null
  return { start, hops }
}

/**
 * The follow in words, as far as it has gone: `Follow from house 3: 3 to 2, stays in 2 (lord at home); the chain ends at
 * house 2, its lord in its own house`; a cycle by its houses (`the chain ends in the cycle of houses 4, 5, 12`). `again`:
 * a press past the chain's end that starts the same follow over (`Follow again from house 1: …`), so the live region
 * says the restart, not the words it already holds. `note`: why it starts where it does (`followFromNote`).
 */
export function followSaid(m: BwModel, start: number, hops: number, w: Pick<BwWords, 'num'>, again = false, note: string | null = null): string {
  const path = followPath(m, start)
  const seen = path.slice(0, hops + 1)
  const said = seen.map((h, i) => (i === 0 ? w.num(h) : h === seen[i - 1] ? `, stays in ${w.num(h)} (lord at home)` : ` to ${w.num(h)}`)).join('')
  const head = `Follow ${again ? 'again ' : ''}from house ${w.num(start)}${note ? ` (${note})` : ''}: ${said}`
  if (hops < path.length - 1) return head
  const term = m.b.cycles.terminals[m.b.cycles.terminalOf[start - 1] ?? -1]
  const word = term?.kind === 'exchange' ? exchangeOf(m, term.members[0]!, term.members[1]!)?.word : null
  const end =
    term?.kind === 'own'
      ? `the chain ends at house ${w.num(seen[seen.length - 1]!)}, its lord in its own house`
      : term?.kind === 'exchange'
        ? `the chain ends in the ${word ? `${word} ` : ''}exchange of houses ${term.members.map(w.num).join(' and ')}`
        : `the chain ends in the cycle of houses ${(term?.members ?? []).map(w.num).join(', ')}`
  return `${head}; ${end}`
}

/**
 * The key's focus line, longest first (a fit ladder, never an ellipsis): `Ju, lord of 6 and 9, in 10`, then
 * `Ju lords 6, 9; in 10`.
 */
export function focusLines(m: BwModel, h: number, w: BwWords): string[] {
  const r = m.rows[h - 1]
  if (!r) return []
  const owns = m.rows.filter((x) => x.lord === r.lord).map((x) => w.num(x.h))
  return [`${w.abbr(r.lord)}, lord of ${listAnd(owns)}, in ${w.num(r.lordHouse)}`, `${w.abbr(r.lord)} lords ${owns.join(', ')}; in ${w.num(r.lordHouse)}`]
}
