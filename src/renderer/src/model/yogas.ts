/**
 * The Yogas view's words (docs/spec/redesign/S2.md; owner S2). DOM-free lookups and formatting over engine values
 * (D24): the view computes no astrology. It never evaluates a condition, decides presence, combines `or` groups,
 * counts conditions or infers a cancellation's effect; it reads the engine's booleans and values and finds words for
 * the engine's ids.
 *
 * - Yogas (`ChartResult.yogas`, docs/spec/yogas.md, catalogue `core@1`): names (§6.1), rule phrases by id and rule
 *   variant (§6.2), sources (§6.3), condition labels (§6.4), cancellation labels (§6.5), values by the fact key's name
 *   (§6.6), status, flags and unknown-time sentences (§6.7), disputed readings (§6.8), list groups and group letters,
 *   and the relation of a row to the focused graha (§2 `relationOf`).
 * - Functional natures (`ChartResult.functional`, docs/spec/functional.md §1.5 and §2.9, normative here): verdict and
 *   flag words, the trace reader (`readTrace`, functional §2.7) and the derivation it gives, the dispute and
 *   qualification texts, the rule labels and the natural-nature reason lines.
 *
 * Copy with a graha in it is a list of `Part`s: the view writes a graha run with `GrahaShort` (the abbreviation in the
 * Latin label modes, the name in Devanagari), and a title, an accessible name or a test reads the plain text
 * (`plainText`: the English name, the Sun and the Moon with their article). An ordinal is a part too, written by
 * `ordinalText` under the numerals in force (a word under Devanagari numerals, U6 §1 Numerals).
 */
import type { ChartResult, DignityKey, DisplaySettings, FunctionalPlanet, FunctionalResult, FunctionalVerdict, NaturalNature, PlanetId, PlanetNature, PointId, YogaApplicabilityReason, YogaCondition, YogaFlag, YogaResultItem, YogaRuleCheck } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { toNumerals, type Numerals } from '@shared/format'
import { curly } from '../shell/defaultsText'
import { dignityLabel, pointAbbr, pointEnglish, pointName, sanskritMode, signAbbr, signEnglish, type LabelMode } from './names'
import { grahaName, namesOnly } from './nameForms'
import { ordinal } from './saturnCycle'
import { CALC_SETTING_CATALOGUE } from './settingsMeta'
import { bphs } from './sourceNames'

// ---------------------------------------------------------------------------------------------------
// Parts, ordinals, plain text
// ---------------------------------------------------------------------------------------------------

/**
 * A run of copy: literal text, a graha (`g`), the Lagna (`la`, with or without its article), an ordinal (`o`; `cap` at
 * the start of a sentence), the term "tārāgraha" (`tara`, its title names the five), or a figure that follows the
 * numerals (`num`, a source note's "10°").
 *
 * The Lagna is a run, not literal text, so the label mode names it as it names the grahas beside it: "the Lagna" in the
 * English and IAST modes, `लग्न` alone in Devanagari (as a Devanagari graha name stands bare: "from चन्द्र"), the name
 * the chart header and the inspector's Kuja line write in that mode ("मीन लग्न", "from लग्न").
 *
 * Functional §2.9's verse notes (the Derivation card's Disputed and Qualified notes, S2 §5.2) also name a sign (`s`, 0
 * Aries … 11 Pisces: its name in the label mode, as the by-verdict head writes "Mīna Lagna"; English in plain text) and
 * a functional flag (`f`: its name in the label mode's Sanskrit script, as the Derivation card's own flag rows). A graha
 * run with `bare` reads without the article in plain text ("a waning Moon", "the Libra Moon"), where the sentence has
 * its own; it is drawn as any graha run. Words inside a quotation of a translation stay literal text (they are the
 * translator's English).
 *
 * A graha run with `lagna` is read from the Lagna: a Viparīta label's 6th, 8th or 12th lord (the value of the item's
 * `lord` condition, a lordship). Under an unknown birth time it is drawn as the Value it restates (S2 §6.4, §7, ruling
 * W14): dotted, titled and spoken as varying when the engine's `houses` is indeterminate.
 */
export type Part =
  | string
  | { g: PointId; bare?: true; lagna?: true }
  | { la: 'the Lagna' | 'Lagna' }
  | { o: number; cap?: boolean }
  | { tara: 'Tārāgraha' | 'tārāgraha' | 'Tārāgrahas' | 'tārāgrahas' }
  | { num: string }
  | { s: number }
  | { f: FlagKey }

/** The title of the word "tārāgraha" wherever it appears (S2 §6.2). */
export const TARA_TITLE = 'Mars, Mercury, Jupiter, Venus or Saturn'

const ORD_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'] as const

/**
 * An ordinal as the view writes it (S2 §6.6): `9th` under Latin numerals; under Devanagari numerals the English word
 * (`ninth`), as U6 §1 Numerals replaces an ordinal that would meet a Devanagari digit.
 */
export function ordinalText(n: number, numerals: Numerals): string {
  if (numerals === 'latin') return ordinal(n)
  return ORD_WORDS[n - 1] ?? ordinal(n)
}

/** The ordinals typed in a normative string (functional §2.9's rule labels and texts), written as `ordinalText` writes them. */
export function ordinalWords(text: string, numerals: Numerals): string {
  if (numerals === 'latin') return text
  return text.replace(/\b(\d{1,2})(st|nd|rd|th)\b/g, (m, d: string) => ORD_WORDS[Number(d) - 1] ?? m)
}

const capFirst = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

/** A graha in plain English (titles, accessible names, tests): the Sun and the Moon with their article. */
export function grahaPlain(p: PointId): string {
  return p === 'Su' || p === 'Mo' ? `the ${pointEnglish(p)}` : pointEnglish(p)
}

/**
 * One part in plain text, as it stands in its sentence: an ordinal keeps its case ("in the second from", never "in the
 * Second from" under Devanagari numerals), unless the part says it starts the sentence (`cap`).
 */
export function partPlain(x: Part, numerals: Numerals): string {
  if (typeof x === 'string') return x
  if ('g' in x) return x.bare ? pointEnglish(x.g) : grahaPlain(x.g)
  if ('la' in x) return x.la
  if ('o' in x) return x.cap ? capFirst(ordinalText(x.o, numerals)) : ordinalText(x.o, numerals)
  if ('tara' in x) return x.tara
  if ('s' in x) return signEnglish(x.s)
  if ('f' in x) return FLAG_NAMES[x.f]
  return toNumerals(x.num, numerals)
}

/** Parts as plain text: English graha names, ordinals in the numerals in force, the first letter a capital. */
export function plainText(parts: readonly Part[], numerals: Numerals = 'latin'): string {
  return capFirst(parts.map((x) => partPlain(x, numerals)).join(''))
}

const tara = (t: 'Tārāgraha' | 'tārāgraha' | 'Tārāgrahas' | 'tārāgrahas'): Part => ({ tara: t })
const o = (n: number): Part => ({ o: n })
const g = (p: PointId): Part => ({ g: p })
/** "the Lagna" (`लग्न` in Devanagari). */
const LA: Part = { la: 'the Lagna' }

/**
 * A Lagna run in the label mode: its name in the mode's Sanskrit script (`pointName('As', …)`: `Lagna`, `लग्न`; the
 * English mode writes the Sanskrit term too, as the chart header and the inspector do, never "Ascendant"), and "the "
 * before it in the Latin modes when the run has it.
 */
export function lagnaText(la: 'the Lagna' | 'Lagna', mode: LabelMode): { article: string; name: string; script: 'iast' | 'hi' } {
  const script = sanskritMode(mode)
  return { article: la === 'the Lagna' && script !== 'hi' ? 'the ' : '', name: pointName('As', script), script }
}
/** "6th, 8th or 12th", "3rd, 6th, 8th or 12th": a list of ordinals. */
function ords(ns: readonly number[], last = 'or'): Part[] {
  const out: Part[] = []
  ns.forEach((n, i) => {
    if (i > 0) out.push(i === ns.length - 1 ? ` ${last} ` : ', ')
    out.push(o(n))
  })
  return out
}

/**
 * Where a calculation setting is set, as a sentence: "Settings › <group> › <label>.", the group's title and the item's
 * label from the settings catalogue (as `settingPointer`, model/gochara.ts, finds them). The parts are joined by "›",
 * the app's path separator (Library, PrepBrief: "Settings › Daśā systems › Generate up to age"), never by a comma: a
 * group title holds commas of its own ("Dignity, aspects, Jaimini"), and "Settings: Dignity, aspects, Jaimini,
 * Relationship." read as a list of four. Empty for a key the catalogue does not hold.
 */
export function settingsSentence(key: string): string {
  for (const grp of CALC_SETTING_CATALOGUE) {
    const item = grp.items.find((i) => i.technical.key === key)
    if (item) return `Settings › ${grp.title} › ${item.label}.`
  }
  return ''
}

// ---------------------------------------------------------------------------------------------------
// Fact keys (yogas §2 grammar)
// ---------------------------------------------------------------------------------------------------

/** A fact key read by the yogas §2 grammar: `houseFrom(Ve,La)` ⇒ `{name: 'houseFrom', args: ['Ve', 'La']}`. */
export function readFactKey(factKey: string): { name: string; args: string[] } | null {
  const m = /^([A-Za-z][A-Za-z0-9]*)\(([^()]*)\)$/.exec(factKey)
  if (!m) return null
  return { name: m[1]!, args: m[2] === '' ? [] : m[2]!.split(',') }
}

/**
 * Whether a fact reads the Lagna, by its key (yogas §2 grammar; the engine's `readsLagna`, yogas/facts.ts): a count
 * from the Lagna (an argument `La`: `houseFrom(X,La)`, `grahasIn(n,La,SET)`, `grahasInKendra(La,SET)`) or a house
 * lordship (`lordOf(h)`, `housesRuled(X)`, counted from the Lagna sign, yogas §1.2). These are the facts that make an
 * unknown-time item `birth-time-unknown` (yogas §4). A lookup over the key's grammar, not an evaluation.
 */
export function readsLagna(factKey: string): boolean {
  const fk = readFactKey(factKey)
  if (!fk) return false
  return fk.name === 'lordOf' || fk.name === 'housesRuled' || fk.args.includes('La')
}

/**
 * Whether a condition's value is the working Lagna's, so an unknown birth time decides it (with the engine's `houses`
 * indeterminate): a fact that reads the Lagna (`readsLagna`) and has a value. `houseFrom(none,La)` has none at any
 * Lagna (yogas §2: not evaluable), so its "—" is certain.
 */
export function valueReadsLagna(c: Pick<YogaCondition, 'factKey' | 'value'>): boolean {
  return c.value !== null && readsLagna(c.factKey)
}

/**
 * Whether a condition's result (passes or fails) is the working Lagna's, so an unknown birth time decides it (with the
 * engine's `houses` indeterminate; ruling W8): a count from the Lagna (an argument `La`) that has a value. A lordship
 * (`lordOf`, `housesRuled`) reads the Lagna for its value but passes at every Lagna by construction (yogas §3.12,
 * §3.14: "always"), so its "passes" is certain though its value is not; `houseFrom(none,La)` fails at every Lagna.
 */
export function passReadsLagna(c: Pick<YogaCondition, 'factKey' | 'value'>): boolean {
  return c.value !== null && (readFactKey(c.factKey)?.args.includes('La') ?? false)
}

/** A graha id (`La`, `none`, numbers and set names such as `TARA` are not). */
export function isGraha(x: string | undefined): x is PlanetId {
  return x !== undefined && (PLANET_IDS as readonly string[]).includes(x)
}

/** The grahas a multi-instance key names: `raja:Ma-Ve` ⇒ Ma, Ve; `neechabhanga:Su` ⇒ Su; a single-instance key none. */
export function instanceOf(key: string): PlanetId[] {
  const i = key.indexOf(':')
  if (i < 0) return []
  return key
    .slice(i + 1)
    .split('-')
    .filter(isGraha)
}

/** The option id of a list row (S2 §10): `<idPrefix>-yo-<key, non-alphanumerics as ->`. */
export function optionId(idPrefix: string, key: string): string {
  return `${idPrefix}-yo-${key.replace(/[^A-Za-z0-9]/g, '-')}`
}

// ---------------------------------------------------------------------------------------------------
// Names (S2 §6.1)
// ---------------------------------------------------------------------------------------------------

const MAHAPURUSHA = 'Pañca mahāpuruṣa (BPHS ch. 75)'
const CANDRA = 'Candra yoga (BPHS ch. 37)'
const SURYA = 'Sūrya yoga (BPHS ch. 38)'

/** IAST and Devanagari names by catalogue id, and the family a source groups the yoga in (the row title's prefix). */
export const YOGA_NAMES: Readonly<Record<string, { iast: string; deva: string; family: string | null }>> = {
  'mahapurusha.ruchaka': { iast: 'Rucaka', deva: 'रुचक', family: MAHAPURUSHA },
  'mahapurusha.bhadra': { iast: 'Bhadra', deva: 'भद्र', family: MAHAPURUSHA },
  'mahapurusha.hamsa': { iast: 'Haṃsa', deva: 'हंस', family: MAHAPURUSHA },
  'mahapurusha.malavya': { iast: 'Mālavya', deva: 'मालव्य', family: MAHAPURUSHA },
  'mahapurusha.sasa': { iast: 'Śaśa', deva: 'शश', family: MAHAPURUSHA },
  gajakesari: { iast: 'Gajakesarī', deva: 'गजकेसरी', family: null },
  sunapha: { iast: 'Sunaphā', deva: 'सुनफा', family: CANDRA },
  anapha: { iast: 'Anaphā', deva: 'अनफा', family: CANDRA },
  durudhara: { iast: 'Durudharā', deva: 'दुरुधरा', family: CANDRA },
  kemadruma: { iast: 'Kemadruma', deva: 'केमद्रुम', family: CANDRA },
  vesi: { iast: 'Veśi', deva: 'वेशि', family: SURYA },
  vasi: { iast: 'Vāśi', deva: 'वाशि', family: SURYA },
  ubhayachari: { iast: 'Ubhayacarī', deva: 'उभयचरी', family: SURYA },
  adhi: { iast: 'Adhi', deva: 'अधि', family: CANDRA },
  amala: { iast: 'Amala', deva: 'अमल', family: null },
  sakata: { iast: 'Śakaṭa', deva: 'शकट', family: null },
  chandraMangala: { iast: 'Candra-Maṅgala', deva: 'चन्द्रमङ्गल', family: null },
  budhaditya: { iast: 'Budhāditya', deva: 'बुधादित्य', family: null },
  raja: { iast: 'Rāja', deva: 'राज', family: null },
  dhana: { iast: 'Dhana', deva: 'धन', family: null },
  'viparita.harsha': { iast: 'Harṣa', deva: 'हर्ष', family: 'Viparīta rāja' },
  'viparita.sarala': { iast: 'Sarala', deva: 'सरल', family: 'Viparīta rāja' },
  'viparita.vimala': { iast: 'Vimala', deva: 'विमल', family: 'Viparīta rāja' },
  neechabhanga: { iast: 'Nīcabhaṅga', deva: 'नीचभङ्ग', family: null },
  'parivartana.maha': { iast: 'Mahā parivartana', deva: 'महा परिवर्तन', family: 'Parivartana' },
  'parivartana.khala': { iast: 'Khala parivartana', deva: 'खल परिवर्तन', family: 'Parivartana' },
  'parivartana.dainya': { iast: 'Dainya parivartana', deva: 'दैन्य परिवर्तन', family: 'Parivartana' },
}

/** An id the table does not name (a contract change): a word, never the id (S2 §6.1). */
export const UNNAMED = 'Unnamed yoga'

export function yogaName(id: string): { iast: string; deva: string; family: string | null; known: boolean } {
  const n = YOGA_NAMES[id]
  return n ? { ...n, known: true } : { iast: UNNAMED, deva: UNNAMED, family: null, known: false }
}

/**
 * One yoga instance as every surface names it (orchestrator ruling W1): the Yogas list's row and the inspector's Flags
 * line both format an instance here, so the two cannot drift apart (cohesion review: the Flags line wrote `राज चं–बु`
 * beside the list's `राज चन्द्र–बुध` for the same item).
 *
 * - `name`: the yoga's name (§6.1) in the label mode's Sanskrit script, IAST in the English and IAST modes and
 *   Devanagari in Devanagari mode, with the mode its run is written in (`Nm mode`); an id the table does not name
 *   reads `UNNAMED`, in English (`en`), so it is never tagged as Sanskrit.
 * - `grahas`: the grahas the instance names, from the engine's key (`instanceOf`): a Rāja or Dhana pair, an exchange's
 *   two, and a Nīcabhaṅga by its debilitated graha alone. Never the rule's participants: those of a nīcabhaṅga include
 *   the grahas that cancel the debilitation, which are its detail (the conditions card's Grahas fact). Empty for a
 *   single-instance yoga. A surface writes each graha by `GrahaShort` (`instanceGrahaText` in words: the abbreviation in
 *   the Latin label modes, the name in Devanagari, U6 §4b `namesOnly`), joined by `sep`.
 * - `unverified`: the engine flags the item unverified (§6.7), so the surface shows the shared Unverified badge beside
 *   the name and never states the instance as a plain fact (ruling W6).
 */
export interface InstanceLabel {
  name: { text: string; script: 'iast' | 'hi' | 'en' }
  grahas: PlanetId[]
  sep: '–'
  unverified: boolean
}

export function instanceLabel(item: Pick<YogaResultItem, 'id' | 'key' | 'flags'>, mode: LabelMode): InstanceLabel {
  const n = yogaName(item.id)
  const script = sanskritMode(mode)
  return {
    name: n.known ? { text: script === 'hi' ? n.deva : n.iast, script } : { text: UNNAMED, script: 'en' },
    grahas: instanceOf(item.key),
    sep: '–',
    unverified: item.flags.some((f) => f.startsWith('unverified:')),
  }
}

/** An instance's graha in words, by `GrahaShort`'s rule (U6 §4b): its name in Devanagari (`namesOnly`), else its abbreviation. */
export function instanceGrahaText(p: PlanetId, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>): string {
  return namesOnly(mode, display) ? grahaName(p, mode) : pointAbbr(p, display)
}

/** An instance in words, as both surfaces write it (titles, accessible names, tests): `Rāja Mo–Me`, `नीचभङ्ग चन्द्र`. */
export function instanceText(l: InstanceLabel, mode: LabelMode, display: Pick<DisplaySettings, 'labels'>): string {
  return l.grahas.length ? `${l.name.text} ${l.grahas.map((p) => instanceGrahaText(p, mode, display)).join(l.sep)}` : l.name.text
}

// ---------------------------------------------------------------------------------------------------
// Rule phrases (S2 §6.2)
// ---------------------------------------------------------------------------------------------------

/** A rule the table does not describe (a contract change). */
export const RULE_NOT_DESCRIBED = 'Rule not described'

const EACH_OTHERS_SIGNS = 'Two grahas in each other’s signs'

/** The variant each id runs under in `core@1` (yogas §3.2); Gajakesarī and Kemadruma follow their settings. */
const RULES: Readonly<Record<string, (item: YogaResultItem) => Part[] | null>> = {
  'bphs-75.1': (it) => {
    if (!it.id.startsWith('mahapurusha.')) return null
    const x = readFactKey(it.conditions.find((c) => c.id === 'dignity')?.factKey ?? '')?.args[0]
    return isGraha(x) ? [g(x), ' in own, mūlatrikoṇa or exaltation sign, in a kendra from ', LA] : null
  },
  'gajakesari|bphs-36.3': () => [g('Ju'), ' in a kendra from ', LA, ' or ', g('Mo'), ', joined or aspected by a benefic, not debilitated, combust or in an inimical sign'],
  'gajakesari|moon-kendra': () => [g('Ju'), ' in a kendra from ', g('Mo'), ' only'],
  'sunapha|bphs-37.7': () => ['A ', tara('tārāgraha'), ' in the ', o(2), ' from ', g('Mo'), ', none in the ', o(12)],
  'anapha|bphs-37.7': () => ['A ', tara('tārāgraha'), ' in the ', o(12), ' from ', g('Mo'), ', none in the ', o(2)],
  'durudhara|bphs-37.7': () => [tara('Tārāgrahas'), ' in both the ', o(2), ' and the ', o(12), ' from ', g('Mo')],
  'kemadruma|bphs-37.11': () => ['No ', tara('tārāgraha'), ' with ', g('Mo'), ' or in the ', o(2), ' or ', o(12), ' from it, and none of the seven grahas but ', g('Mo'), ' in a kendra from ', LA],
  'kemadruma|bj-13.3': () => ['No ', tara('tārāgraha'), ' in the ', o(2), ' or the ', o(12), ' from ', g('Mo')],
  'vesi|bphs-38.1': () => ['A ', tara('tārāgraha'), ' in the ', o(2), ' from ', g('Su'), ', none in the ', o(12)],
  'vasi|bphs-38.1': () => ['A ', tara('tārāgraha'), ' in the ', o(12), ' from ', g('Su'), ', none in the ', o(2)],
  'ubhayachari|bphs-38.1': () => [tara('Tārāgrahas'), ' in both the ', o(2), ' and the ', o(12), ' from ', g('Su')],
  'adhi|adhi.all-benefics-in-6-7-8': () => ['Every benefic but ', g('Mo'), ' in the ', ...ords([6, 7, 8]), ' from ', g('Mo')],
  'amala|bphs-36.5': () => ['The ', o(10), ' from ', LA, ' or from ', g('Mo'), ' occupied, and by benefics only'],
  'sakata|pd-6.14': () => [g('Mo'), ' in the ', ...ords([6, 8, 12]), ' from ', g('Ju')],
  'chandraMangala|raman-6': () => [g('Mo'), ' and ', g('Ma'), ' in one sign'],
  'budhaditya|raman-24': () => [g('Su'), ' and ', g('Me'), ' in one sign'],
  'raja|kt-association': () => ['A kendra lord and a trikoṇa lord in one sign, in mutual full aspect or in exchange, in any house'],
  'dhana|dhana.2-11x1-5-9': () => ['A lord of the ', ...ords([2, 11]), ' and a lord of the ', ...ords([1, 5, 9]), ' in one sign, in mutual full aspect or in exchange, in any house'],
  'viparita.harsha|pd-6.57': () => ['The ', o(6), ' lord in the ', ...ords([6, 8, 12])],
  'viparita.sarala|pd-6.57': () => ['The ', o(8), ' lord in the ', ...ords([6, 8, 12])],
  'viparita.vimala|pd-6.57': () => ['The ', o(12), ' lord in the ', ...ords([6, 8, 12])],
  'neechabhanga|nb.a-f': (it) => {
    const p = instanceOf(it.key)[0]
    return p ? [g(p), ' debilitated, and at least one of the conditions that cancel its debilitation holds'] : null
  },
  'parivartana.maha|pd-6.32': () => [`${EACH_OTHERS_SIGNS}, neither in the `, ...ords([3, 6, 8, 12])],
  'parivartana.khala|pd-6.32': () => [`${EACH_OTHERS_SIGNS}, one in the `, o(3), ', neither in the ', ...ords([6, 8, 12])],
  'parivartana.dainya|pd-6.32': () => [`${EACH_OTHERS_SIGNS}, one or both in the `, ...ords([6, 8, 12])],
}

/** The rule in force as a phrase (S2 §6.2), by id and rule variant; null for a pair the table does not describe. */
export function rulePhrase(item: Pick<YogaResultItem, 'id' | 'key' | 'ruleVariant' | 'conditions'>): Part[] | null {
  const f = RULES[`${item.id}|${item.ruleVariant}`] ?? (item.ruleVariant === 'bphs-75.1' ? RULES['bphs-75.1'] : undefined)
  return f ? f(item as YogaResultItem) : null
}

/** The variant settings and their keys (S2 §4.2 Rule fact): the rule in force is named by its Settings option label. */
export const VARIANT_SETTING: Readonly<Record<string, 'yogas.gajakesari' | 'yogas.kemadruma'>> = {
  gajakesari: 'yogas.gajakesari',
  kemadruma: 'yogas.kemadruma',
}

/** The Settings catalogue's label for an option of a calculation setting (`model/settingsMeta`), or null. */
export function optionLabel(key: string, value: string): string | null {
  for (const grp of CALC_SETTING_CATALOGUE) {
    const item = grp.items.find((i) => i.technical.key === key)
    if (item) return item.options?.find((op) => op.value === value)?.label ?? null
  }
  return null
}

/** The labels of a calculation setting's options other than `value`, in the catalogue's order (`model/settingsMeta`). */
export function otherOptionLabels(key: string, value: string): string[] {
  for (const grp of CALC_SETTING_CATALOGUE) {
    const item = grp.items.find((i) => i.technical.key === key)
    if (item) return (item.options ?? []).filter((op) => op.value !== value).map((op) => op.label)
  }
  return []
}

/** The Rule fact's title for a variant yoga: the rule in force by its Settings option label, and where it is set. */
export function ruleInForceTitle(id: string, value: string): string | null {
  const key = VARIANT_SETTING[id]
  if (!key) return null
  const label = optionLabel(key, value)
  return label ? `Rule in force: ${label}. ${settingsSentence(key)}` : null
}

// ---------------------------------------------------------------------------------------------------
// Sources (S2 §6.3)
// ---------------------------------------------------------------------------------------------------

const enDash = (s: string): string => s.replace(/(\d)-(\d)/g, '$1–$2')

/** A source as shown (`short`) and in full (`full`, the title); `known` false for a text the table does not name. */
export function sourceDisplay(source: { text: string; ref: string }): { short: string; full: string; known: boolean } {
  const ref = enDash(source.ref)
  switch (source.text) {
    case 'BPHS':
      return { short: `BPHS ${ref}`, full: bphs(ref), known: true }
    case 'Phaladeepika':
      return { short: `Phaladīpikā ${ref}`, full: `Mantreśvara, Phaladīpikā ${ref}`, known: true }
    case 'Brihat Jataka':
      return { short: `Bṛhat Jātaka ${ref}`, full: `Varāhamihira, Bṛhat Jātaka ${ref}`, known: true }
    case 'Three Hundred Important Combinations':
      return { short: `Raman, ${ref}`, full: `B. V. Raman, Three Hundred Important Combinations, ${ref}`, known: true }
    case 'core@1 pair table': {
      const v = /^cf\. BPHS (.+)$/.exec(ref)?.[1]
      if (v) return { short: `Catalogue pair table (cf. BPHS ${v})`, full: `The catalogue’s own pair table, not a classical verse; compare ${bphs(v)}`, known: true }
      return { short: 'Catalogue pair table', full: 'The catalogue’s own pair table, not a classical verse', known: false }
    }
    default:
      return { short: `${source.text} ${ref}`.trim(), full: `${source.text} ${ref}`.trim(), known: false }
  }
}

// ---------------------------------------------------------------------------------------------------
// Condition labels (S2 §6.4)
// ---------------------------------------------------------------------------------------------------

/** A label the table does not have (a contract change). */
export const CONDITION_NOT_DESCRIBED = 'Condition not described'

export interface Label {
  parts: Part[]
  /** The row's title: the clause's source, or what a word means here. */
  title?: string
  /** The row carries the Unverified badge after its label (the nīcabhaṅga `f` row). */
  unverified?: boolean
}

const NB_AB = 'Phaladīpikā 7.26; Jātaka Pārijāta 7.13'
const NB_C = 'Phaladīpikā 7.26, note; Raman, yoga 250'
const BENEFIC_TITLE = 'Benefic by natural nature: the Moon only when waxing, Mercury by its rule (the Natural column of Functional natures).'

/** A yoga's family for the condition table (the ids that share their condition labels). */
function familyOf(id: string): string {
  if (id.startsWith('mahapurusha.')) return 'mahapurusha'
  if (id === 'sunapha' || id === 'anapha' || id === 'durudhara' || id === 'vesi' || id === 'vasi' || id === 'ubhayachari') return 'tara'
  if (id === 'raja' || id === 'dhana') return 'pair'
  if (id.startsWith('viparita.')) return 'viparita'
  if (id.startsWith('parivartana.')) return 'parivartana'
  return id
}

/** The graha of a fact key's argument `i`, or undefined. */
function argGraha(c: Pick<YogaCondition, 'factKey'>, i: number): PlanetId | undefined {
  const a = readFactKey(c.factKey)?.args[i]
  return isGraha(a) ? a : undefined
}

/**
 * A condition's label (S2 §6.4): the clause in words, its graha runs read from the fact key's arguments and the key's
 * grahas. Null for an id the table does not have.
 */
export function conditionLabel(item: Pick<YogaResultItem, 'id' | 'key' | 'conditions'>, c: YogaCondition): Label | null {
  const fam = familyOf(item.id)
  const x = argGraha(c, 0)
  const args = readFactKey(c.factKey)?.args ?? []
  const [a, b] = instanceOf(item.key)
  switch (fam) {
    case 'mahapurusha':
      if (!x) return null
      if (c.id === 'dignity') return { parts: [g(x), ' in own, mūlatrikoṇa or exaltation sign'] }
      if (c.id === 'kendraFromLagna') return { parts: [g(x), ' in a kendra from ', LA] }
      return null
    case 'gajakesari': {
      if (!x) return null
      const r = argGraha(c, 1)
      switch (c.id) {
        case 'kendraFromLagna':
          return { parts: [g(x), ' in a kendra from ', LA] }
        case 'kendraFromMoon':
          return r ? { parts: [g(x), ' in a kendra from ', g(r)] } : null
        case 'beneficConjunct':
          return { parts: ['A benefic with ', g(x)], title: BENEFIC_TITLE }
        case 'beneficAspect':
          return { parts: ['A benefic aspecting ', g(x)], title: BENEFIC_TITLE }
        case 'notDebilitated':
          return { parts: [g(x), ' not debilitated'] }
        case 'notCombust':
          return { parts: [g(x), ' not combust'] }
        case 'notEnemySign':
          return { parts: [g(x), ' not in an inimical sign'], title: `Inimical: an Enemy or Great enemy sign under the relationship in force. ${settingsSentence('jaimini.dignity.relationshipMode')}` }
        default:
          return null
      }
    }
    case 'tara':
    case 'kemadruma': {
      // grahasIn(n,R,SET): the n-th from R. Sunaphā, Anaphā and Durudharā count from the Moon, Veśi, Vāśi and Ubhayacarī
      // from the Sun; Kemadruma also reads the Moon's own sign and the kendras from the Lagna.
      const n = Number(args[0])
      const r = argGraha(c, 1)
      if (c.id === 'kendraFromLagnaEmpty' && fam === 'kemadruma') return { parts: ['None of the seven grahas but ', g('Mo'), ' in a kendra from ', LA], title: 'Rāhu and Ketu are not counted; the Sun is.' }
      if (c.id === 'moonSignEmpty' && fam === 'kemadruma') return r ? { parts: ['No ', tara('tārāgraha'), ' with ', g(r)] } : null
      if (!r || !Number.isInteger(n)) return null
      if ((c.id === 'second' || c.id === 'twelfth') && fam === 'tara') return { parts: ['A ', tara('tārāgraha'), ' in the ', o(n), ' from ', g(r)] }
      if (c.id === 'secondEmpty' || c.id === 'twelfthEmpty') return { parts: ['No ', tara('tārāgraha'), ' in the ', o(n), ' from ', g(r)] }
      return null
    }
    case 'adhi':
      if (!x) return null
      if (c.id === 'mercuryMalefic') return { parts: [g(x), ' a malefic, so not required'] }
      if (c.id === 'jupiter' || c.id === 'venus' || c.id === 'mercury') {
        const r = argGraha(c, 1)
        return r ? { parts: [g(x), ' in the ', ...ords([6, 7, 8]), ' from ', g(r)] } : null
      }
      return null
    case 'amala':
      // Both read grahasIn(10,·,ALL): the nodes count as occupants, and as malefics.
      if (c.id === 'tenthFromLagna') return { parts: ['The ', o(10), ' from ', LA, ' occupied, by benefics only'], title: 'Rāhu and Ketu count, as malefics.' }
      if (c.id === 'tenthFromMoon') return { parts: ['The ', o(10), ' from ', g('Mo'), ' occupied, by benefics only'], title: 'Rāhu and Ketu count, as malefics.' }
      return null
    case 'sakata': {
      const r = argGraha(c, 1)
      return c.id === 'moonFromJupiter' && x && r ? { parts: [g(x), ' in the ', ...ords([6, 8, 12]), ' from ', g(r)] } : null
    }
    case 'chandraMangala':
    case 'budhaditya': {
      const y = argGraha(c, 1)
      return c.id === 'conjunct' && x && y ? { parts: [g(x), ' and ', g(y), ' in one sign'] } : null
    }
    case 'pair':
      if (!a || !b) return null
      switch (c.id) {
        case 'lordshipA':
          return { parts: ['Houses ', g(a), ' rules'] }
        case 'lordshipB':
          return { parts: ['Houses ', g(b), ' rules'] }
        case 'conjunct':
          return { parts: [g(a), ' and ', g(b), ' in one sign'] }
        case 'mutualAspect':
          return { parts: [g(a), ' and ', g(b), ' in mutual full aspect'] }
        case 'exchange':
          return { parts: [g(a), ' and ', g(b), ' in exchange'] }
        default:
          return null
      }
    case 'viparita': {
      if (c.id === 'lord') {
        const h = Number(args[0])
        return Number.isInteger(h) ? { parts: ['Lord of the ', o(h)] } : null
      }
      if (c.id === 'lordInDusthana') {
        // The only label built from a value: the `lord` condition's graha, a lordship the Lagna decides (`lagna`, S2 §6.4).
        const l = item.conditions.find((k) => k.id === 'lord')?.value
        return typeof l === 'string' && isGraha(l) ? { parts: [{ g: l, lagna: true }, ' in the ', ...ords([6, 8, 12])] } : null
      }
      return null
    }
    case 'neechabhanga': {
      const p = a
      if (!p) return null
      const kendraFrom = (ref: string | undefined): Part[] | null => (ref === 'La' ? [' in a kendra from ', LA] : isGraha(ref) ? [' in a kendra from ', g(ref)] : null)
      switch (c.id) {
        case 'debilitated':
          return { parts: [g(p), ' debilitated'] }
        case 'a.lagna':
        case 'a.moon': {
          const tail = kendraFrom(args[1])
          return x && tail ? { parts: ['Dispositor ', g(x), ...tail], title: NB_AB } : null
        }
        case 'b.lagna':
        case 'b.moon': {
          const tail = kendraFrom(args[1])
          return x && tail ? { parts: [g(x), ', lord of ', g(p), '’s exaltation sign,', ...tail], title: NB_AB } : null
        }
        case 'c.lagna':
        case 'c.moon': {
          const tail = kendraFrom(args[1])
          if (!tail) return null
          if (args[0] === 'none') return { parts: ['A graha exalted in ', g(p), '’s debilitation sign,', ...tail], title: NB_C }
          return x ? { parts: [g(x), ', exalted in ', g(p), '’s debilitation sign,', ...tail], title: NB_C } : null
        }
        case 'd':
          return x ? { parts: ['Dispositor ', g(x), ' aspecting ', g(p)], title: 'Phaladīpikā 7.28' } : null
        case 'e':
          return { parts: [g(p), ' in its exaltation sign in the navāṃśa'], title: 'Jātaka Pārijāta 6.35; Raman, yoga 252' }
        case 'f': {
          const d = argGraha(c, 1)
          return d ? { parts: [g(p), ' and its dispositor ', g(d), ' in exchange'], title: 'A modern list; no classical source located', unverified: true } : null
        }
        default:
          return null
      }
    }
    case 'parivartana': {
      if (!a || !b) return null
      const side = c.id.endsWith('A') ? a : c.id.endsWith('B') ? b : null
      if (c.id === 'exchange') return { parts: [g(a), ' and ', g(b), ' exchange signs'] }
      if (!side) return null
      if (c.id.startsWith('dusthana')) return { parts: [g(side), ' in the ', ...ords([6, 8, 12])] }
      if (c.id.startsWith('noDusthana')) return { parts: [g(side), ' not in the ', ...ords([6, 8, 12])] }
      if (c.id.startsWith('third')) return { parts: [g(side), ' in the ', o(3)] }
      if (c.id.startsWith('maha')) return { parts: [g(side), ' not in the ', ...ords([3, 6, 8, 12])] }
      return null
    }
    default:
      return null
  }
}

// ---------------------------------------------------------------------------------------------------
// Cancellations (S2 §6.5)
// ---------------------------------------------------------------------------------------------------

/** A cancellation the table does not describe (a contract change). */
export const CANCELLATION_NOT_DESCRIBED = 'Cancellation not described'

export const CANCEL_LABELS: Readonly<Record<string, { parts: Part[]; sources: readonly string[] }>> = {
  'kemadruma.cancel.moonConjunct': { parts: ['A ', tara('tārāgraha'), ' with ', g('Mo')], sources: ['Bṛhat Jātaka 13.3', 'Phaladīpikā 6.5', 'Raman, yoga 5'] },
  'kemadruma.cancel.kendraFromLagna': { parts: ['A ', tara('tārāgraha'), ' in a kendra from ', LA], sources: ['Bṛhat Jātaka 13.3', 'Raman, yoga 5'] },
  'kemadruma.cancel.kendraFromMoon': { parts: ['A ', tara('tārāgraha'), ' in a kendra from ', g('Mo')], sources: ['Phaladīpikā 6.5', 'Raman, yoga 5'] },
  'sakata.cancel.moonKendraFromLagna': { parts: [g('Mo'), ' in a kendra from ', LA], sources: ['Phaladīpikā 6.14'] },
}

/** The sources of an item's cancellations, each once, in row order. */
export function cancelSources(cancellations: readonly Pick<YogaRuleCheck, 'ruleId'>[]): string[] {
  const out: string[] = []
  for (const c of cancellations) for (const s of CANCEL_LABELS[c.ruleId]?.sources ?? []) if (!out.includes(s)) out.push(s)
  return out
}

/**
 * A cancellation's result in words (S2 §4.2): on a present item "applies" / "does not apply"; on an absent one nothing
 * is cancelled, so the engine's boolean reads "holds" / "does not hold".
 */
export function cancelResultWord(applies: boolean, present: boolean): string {
  if (present) return applies ? 'applies' : 'does not apply'
  return applies ? 'holds' : 'does not hold'
}

/** The caption note of an absent item's cancellations. */
export const CANCEL_ABSENT_NOTE = 'Not present, so none is in force; each is shown as evaluated.'

/** A condition's result in words. */
export const passWord = (pass: boolean): string => (pass ? 'passes' : 'fails')

// ---------------------------------------------------------------------------------------------------
// Values (S2 §6.6)
// ---------------------------------------------------------------------------------------------------

/** A condition's value as the view writes it: what kind of value, and what to write. */
export type Value =
  | { k: 'ord'; n: number }
  | { k: 'dash'; title?: string }
  | { k: 'grahas'; list: PlanetId[] }
  | { k: 'dignity'; key: Exclude<DignityKey, 'none'> }
  | { k: 'word'; text: string }
  | { k: 'sign'; s: number }
  | { k: 'graha'; p: PlanetId }
  | { k: 'nums'; list: number[] }
  | { k: 'unknown' }

const DIGNITY_KEYS: readonly DignityKey[] = ['exalted', 'moolatrikona', 'own', 'greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy', 'debilitated', 'none']
const BOOL_WORDS: Readonly<Record<string, [string, string]>> = {
  combust: ['combust', 'not combust'],
  sameSign: ['one sign', 'different signs'],
  fullAspect: ['aspects', 'no aspect'],
  mutualFullAspect: ['mutual aspect', 'no mutual aspect'],
  exchange: ['exchange', 'no exchange'],
}

/** A condition's value by its fact key's name (S2 §6.6); `unknown` for a fact the table does not have (never the raw value). */
export function factValue(c: Pick<YogaCondition, 'factKey' | 'value'>): Value {
  const fk = readFactKey(c.factKey)
  const v = c.value
  if (!fk) return { k: 'unknown' }
  switch (fk.name) {
    case 'houseFrom':
      if (v === null) return { k: 'dash', title: fk.args[0] === 'none' ? 'No graha is exalted in this sign' : 'Not counted from itself' }
      return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12 ? { k: 'ord', n: v } : { k: 'unknown' }
    case 'grahasIn':
    case 'grahasInKendra':
    case 'beneficsConjunct':
    case 'beneficsFullAspect':
      return Array.isArray(v) && v.every((x) => typeof x === 'string' && isGraha(x)) ? { k: 'grahas', list: v as PlanetId[] } : { k: 'unknown' }
    case 'dignity':
      if (typeof v !== 'string' || !(DIGNITY_KEYS as readonly string[]).includes(v)) return { k: 'unknown' }
      return v === 'none' ? { k: 'dash' } : { k: 'dignity', key: v as Exclude<DignityKey, 'none'> }
    case 'nature':
      return v === 'benefic' || v === 'malefic' ? { k: 'word', text: NATURE_WORDS[v] } : { k: 'unknown' }
    case 'd9Sign':
      return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 11 ? { k: 'sign', s: v } : { k: 'unknown' }
    case 'lordOf':
      return typeof v === 'string' && isGraha(v) ? { k: 'graha', p: v } : { k: 'unknown' }
    case 'housesRuled':
      return Array.isArray(v) && v.every((x) => typeof x === 'number') ? { k: 'nums', list: v as number[] } : { k: 'unknown' }
    default: {
      const w = BOOL_WORDS[fk.name]
      return w && typeof v === 'boolean' ? { k: 'word', text: v ? w[0] : w[1] } : { k: 'unknown' }
    }
  }
}

/** Grahas listed as the view lists them (`GrahaShort` runs joined ", "), plain: English abbreviations. */
const ABBR_EN: Readonly<Record<PlanetId, string>> = { Su: 'Su', Mo: 'Mo', Ma: 'Ma', Me: 'Me', Ju: 'Ju', Ve: 'Ve', Sa: 'Sa', Ra: 'Ra', Ke: 'Ke' }

/** A value in plain text: English abbreviations, the dignity word of the label mode (titles, accessible names, tests). */
export function valueText(v: Value, numerals: Numerals = 'latin', mode: LabelMode = 'en'): string {
  switch (v.k) {
    case 'ord':
      return ordinalText(v.n, numerals)
    case 'dash':
    case 'unknown':
      return '—'
    case 'grahas':
      return v.list.length ? v.list.map((p) => ABBR_EN[p]).join(', ') : 'none'
    case 'dignity':
      return dignityLabel(v.key, mode)?.full ?? '—'
    case 'word':
      return v.text
    case 'sign':
      return signEnglish(v.s)
    case 'graha':
      return ABBR_EN[v.p]
    case 'nums':
      return toNumerals(v.list.join(', '), numerals)
  }
}

// ---------------------------------------------------------------------------------------------------
// Groups, letters, status (S2 §4, §6.7)
// ---------------------------------------------------------------------------------------------------

/** Each condition's group letter: A for the first group met in row order, B for the next, and so on. */
export function groupLetters(conditions: readonly Pick<YogaCondition, 'group'>[]): string[] {
  const seen = new Map<string, string>()
  return conditions.map((c) => {
    let l = seen.get(c.group)
    if (l === undefined) {
      l = String.fromCharCode(65 + seen.size)
      seen.set(c.group, l)
    }
    return l
  })
}

/** The list's two groups, each in the engine's order (never re-sorted). */
export function listGroups<T extends Pick<YogaResultItem, 'present'>>(yogas: readonly T[]): { present: T[]; absent: T[] } {
  return { present: yogas.filter((y) => y.present), absent: yogas.filter((y) => !y.present) }
}

/** Some cancellation of the item applies (the engine's boolean); on a present item that is the `cancelled` tag. */
export const cancelled = (item: Pick<YogaResultItem, 'present' | 'cancellations'>): boolean => item.present && item.cancellations.some((c) => c.applies)

/** The status words (S2 §6.7): Present / Not present, "at the working moment" for an outcome that can vary. */
export function groupHeading(present: boolean, undetermined: boolean): string {
  return `${present ? 'Present' : 'Not present'}${undetermined ? ' at the working moment' : ''}`
}

/**
 * The engine's presence-level decision for an item of an unknown-time chart (yogas §4; requested of ENGINE as S2 §12
 * R14, ruling W8). `applicable: 'undetermined'` says that some fact the item reads varies over the birth day, not that
 * its outcome does: Rucaka reads the Lagna, yet with Mars in Leo all day it is absent at every instant of 1987-08-23,
 * and Amala is present all day with Jupiter its only participant. These two fields say so, per item:
 * - `presenceVaries`: whether the item's outcome differs at some instant of the window; `false` when it is the same at
 *   every instant. The outcome is `present` (absent at an instant where the catalogue does not emit the item's key, a
 *   Rāja pair at another Lagna), its `id` (a parivartana's class) and, on a present item, whether a listed
 *   cancellation applies.
 * - `participantsVary`: whether `participants` differs at some instant (`[]` where the item is absent); `false` when
 *   the list is the same at every instant.
 * The contract (`YogaResultItem`, src/shared/types/yogas.ts) carries both exactly when `applicable` is 'undetermined'
 * (R14, landed 2026-12-09: Rucaka and Amala are `false`/`false` on E2E Ananya). An undetermined item without them reads
 * as its `applicable` says: its outcome can vary (the conservative reading), its grahas are not inferred to.
 */
type WindowDecision = Pick<YogaResultItem, 'applicable' | 'presenceVaries' | 'participantsVary'>

/**
 * Whether an item's outcome can differ at another instant of the birth day (ruling W8: a fact that varies is marked
 * wherever it is stated, a fact that cannot vary never is): the card's varies tag, the status's "at the working moment"
 * and the unknown-time sentence (S2 §6.7), and its list row's dotted name (§4.1), follow it. True only for an
 * undetermined item the engine does not decide over the window (`presenceVaries !== false`).
 */
export function presenceVaries(item: WindowDecision): boolean {
  return item.applicable === 'undetermined' && item.presenceVaries !== false
}

/**
 * Whether an item's participants can differ at another instant of the birth day: the Grahas fact is dotted by it (S2
 * §4.2). Only when the engine says so (`participantsVary: true`): an undetermined item's grahas may be the same all day
 * (Amala's Jupiter on 1987-08-23), so the renderer infers nothing from `applicable`, and the head's varies tag speaks
 * for an item the engine has not decided.
 */
export function participantsVary(item: WindowDecision): boolean {
  return item.applicable === 'undetermined' && item.participantsVary === true
}

/** The unknown-time sentence's reason (S2 §6.7), only for an item whose outcome can vary (`presenceVaries`). */
export function unknownTimeReason(item: WindowDecision & Pick<YogaResultItem, 'applicabilityReason'>): YogaApplicabilityReason | null {
  return presenceVaries(item) ? (item.applicabilityReason ?? null) : null
}

/**
 * A list group's heading (S2 §4.1): the plain "Present" / "Not present", under an unknown birth time too. A heading
 * marks no fact of its own: each row says whether its outcome varies (`presenceVaries`, the row's dotted name, ruling
 * W8). The heading that said "… at the working moment" for the whole group stood over rows the engine decides for the
 * whole birth day (Sunaphā, Amala, Rucaka), whose cards read the plain status (QA S2-q1/38).
 */
export function groupTitle(present: boolean): string {
  return present ? 'Present' : 'Not present'
}

/**
 * The heading's title (S2 §4.1) when the birth time is unknown (`presentCount === null`, yogas §5.3): the instant the
 * rows are grouped at, and what a dotted row says. Null for a known birth time (the heading needs no title).
 */
export function groupHeadTitle(present: boolean, unknownTime: boolean): string | null {
  if (!unknownTime) return null
  return `${groupHeading(present, true)}. A dotted yoga’s outcome varies with the birth time; every other yoga here is ${present ? 'present at every instant' : 'not present at any instant'} of the birth date.`
}

/** The conditions card's status (S2 §6.7), from the engine's booleans; "at the working moment" by `presenceVaries`. */
export function statusText(item: WindowDecision & Pick<YogaResultItem, 'present' | 'minor' | 'cancellations'>): string {
  const base = groupHeading(item.present, presenceVaries(item))
  if (!item.present) return base
  if (item.cancellations.some((c) => c.applies)) return `${base}; a cancellation applies, so it is not counted`
  if (item.minor) return `${base}; minor, so it is not counted`
  return base
}

/** The list head's note and its title (S2 §4.1). */
export function countNote(presentCount: number | null, numerals: Numerals): string {
  return presentCount === null ? 'not counted' : `${toNumerals(String(presentCount), numerals)} counted`
}
export const COUNT_TITLE = 'The engine’s count of present yogas. A minor yoga, or one whose listed cancellation applies, is shown but not counted.'
/**
 * The title of the list head's "not counted" (S2 §4.1; `presentCount` null, yogas §5.3), drawn as the shared varies mark
 * (ruling W16): why no count stands there. It leads the head's own title (`COUNT_TITLE`).
 */
export const NOT_COUNTED_TITLE = 'The birth time is unknown: which yogas are present and counted can change with the birth time, so the engine states no count.'

/**
 * Whether the list's group counts can differ at another instant of the birth day (S2 §4.1, ruling W14): under an unknown
 * birth time (`presentCount` null) when some item's outcome can vary (`presenceVaries`, the engine's per-item decision),
 * since a group holds the items present (or not) at the working moment. A display of the engine's booleans: the view
 * counts the rows it draws, never the yogas.
 */
export function groupCountsVary(presentCount: number | null, yogas: readonly WindowDecision[]): boolean {
  return presentCount === null && yogas.some(presenceVaries)
}

export const FLAG_SENTENCES: Readonly<Record<YogaFlag, string>> = {
  'unverified:yogas.dhana.pairTable': 'The Dhana pair table is the catalogue’s own rule, not a classical verse (compare BPHS 41.16).',
  'unverified:yogas.neechabhanga.f': 'The exchange with the dispositor has no classical source located; it alone may make this nīcabhaṅga.',
}

/** The unknown-time sentences (S2 §6.7) as the view writes them, the Lagna a run (§6 conventions). */
export const APPLICABILITY_PARTS: Readonly<Record<YogaApplicabilityReason, readonly Part[]>> = {
  'birth-time-unknown': ['The birth time is unknown and this rule reads ', LA, ': the yoga is evaluated at the working moment only.'],
  'positions-vary-in-window': ['The birth time is unknown: on the birth date a graha may change sign, or the Moon its pakṣa, so the yoga is evaluated at the working moment only.'],
}
/** The same sentences in plain text (titles, tests). */
export const APPLICABILITY_SENTENCES: Readonly<Record<YogaApplicabilityReason, string>> = {
  'birth-time-unknown': plainText(APPLICABILITY_PARTS['birth-time-unknown']),
  'positions-vary-in-window': plainText(APPLICABILITY_PARTS['positions-vary-in-window']),
}

export const NO_YOGA_PRESENT = 'None of the catalogue’s yogas is present. Every yoga checked is listed under Not present, with the conditions it missed.'
export const YOGAS_MISSING = 'This chart’s result has no yogas. Close its tab and open the chart again from Home to compute them.'
export const NATURES_MISSING = 'This chart’s result has no functional natures. Close its tab and open the chart again from Home to compute them.'
export const CONDITIONS_NOTE = 'Every lettered group must hold; within a group, one row is enough.'
export const GRAHAS_DT_TITLE = 'The grahas that fill the rule’s roles; none when the yoga is not present.'

// ---------------------------------------------------------------------------------------------------
// Disputed readings (S2 §6.8)
// ---------------------------------------------------------------------------------------------------

export interface Reading {
  /** The row's key into yogas §11 (S2 §6.8's Q column): never shown as text, named by the figure's `disputed` tag. */
  q: string
  parts: Part[]
  /** Both readings are applied (Q11): no "Other reading, not applied" prefix. */
  both?: boolean
  /** The setting that offers this reading: the item ends with "Settings › <group> › <label>." (`settingsSentence`). */
  setting?: string
}

const NOT_APPLIED = 'Other reading, not applied: '

/** The disputed readings of an item's rule (S2 §6.8), by id and, where a row is restricted to one, by rule variant. */
export function ruleDisputes(item: Pick<YogaResultItem, 'id' | 'ruleVariant'>): Reading[] {
  const { id, ruleVariant: v } = item
  if (id.startsWith('mahapurusha.')) return [{ q: 'Q7', parts: ['Phaladīpikā 6.4 and B. V. Raman also count the kendras from the Moon.'] }]
  if (id.startsWith('viparita.'))
    return [
      { q: 'Q3', parts: ['P. V. R. Narasimha Rao: each lord in its own duḥsthāna only (the ', o(6), ' lord in the ', o(6), ', and so on).'] },
      { q: 'Q18', parts: ['Phaladīpikā 6.57’s second clause: the duḥsthāna joined or aspected by malefics.'] },
    ]
  switch (id) {
    case 'gajakesari':
      if (v === 'bphs-36.3')
        return [
          { q: 'Q20', parts: [g('Ju'), ' in a kendra from ', g('Mo'), ' only (B. V. Raman, yoga 1; Phaladīpikā 6.14), the other value of this setting. P. V. R. Narasimha Rao’s form, from the Moon with BPHS’s clauses, is neither value.'], setting: 'yogas.gajakesari' },
          { q: 'Q5', parts: ['B. V. Raman’s sign labels, which fit neither the compound nor the natural relationship. The natural relationship is a setting.'], setting: 'jaimini.dignity.relationshipMode' },
        ]
      if (v === 'moon-kendra') return [{ q: 'Q20', parts: [g('Ju'), ' in a kendra from ', LA, ' or ', g('Mo'), ', joined or aspected by a benefic, not debilitated, combust or in an inimical sign (BPHS 36.3–4), the other value of this setting.'], setting: 'yogas.gajakesari' }]
      return []
    case 'kemadruma':
      if (v === 'bphs-37.11')
        return [
          { q: 'Q21', parts: ['No ', tara('tārāgraha'), ' in the ', o(2), ' or the ', o(12), ' from ', g('Mo'), ', with no clause for its sign or the kendras (Bṛhat Jātaka 13.3; Raman, yoga 5), the other value of this setting.'], setting: 'yogas.kemadruma' },
          { q: 'Q6', parts: ['Santhanam’s English excepts ', g('Su'), ' from both clauses; here ', g('Su'), ' counts in the ', { la: 'Lagna' }, ' clause, as the Sanskrit and P. V. R. Narasimha Rao read it.'] },
        ]
      if (v === 'bj-13.3') return [{ q: 'Q21', parts: ['No ', tara('tārāgraha'), ' with ', g('Mo'), ' or in the ', o(2), ' or ', o(12), ' from it, and none of the seven grahas but ', g('Mo'), ' in a kendra from ', LA, ' (BPHS 37.11–13), the other value of this setting.'], setting: 'yogas.kemadruma' }]
      return []
    case 'adhi':
      return [{ q: 'Q10', parts: ['B. V. Raman: one or two benefics suffice; Phaladīpikā 6.42 also counts from ', LA, '; Santhanam adds conditions (Lagnādhi).'] }]
    case 'amala':
      return [{ q: 'Q15', parts: ['Phaladīpikā 6.19 and B. V. Raman, yoga 13: a benefic in the ', o(10), ', a malefic there not excluded.'] }, { q: 'Q9', parts: ['Santhanam’s note counts the houses of named yogas in the bhāva chart; every house here is counted by whole sign.'] }]
    case 'chandraMangala':
      return [{ q: 'Q12', parts: ['B. V. Raman’s remark: a mutual aspect of ', g('Mo'), ' and ', g('Ma'), ' also forms it.'] }]
    case 'budhaditya':
      return [{ q: 'Q13', parts: ['B. V. Raman’s remark: no yoga when ', g('Me'), ' is within ', { num: '10°' }, ' of ', g('Su'), '.'] }]
    case 'raja':
      return [
        { q: 'Q1', parts: ['BPHS 34.11–12 as Santhanam reads it: the joining only in an angle or a trine, full aspect only as mutual opposition.'] },
        { q: 'Q22', parts: ['BPHS 34.15, 34.20, 34.25 and 34.29 deny the yoga to some pairs: a lord that also owns an evil house, and named conjunctions for Aries, Gemini and Leo.'] },
        { q: 'Q23', parts: ['Santhanam’s weaker relationships to BPHS 41.28 (mutual angular or trinal placement) and BPHS 34.11–12 form (iii), placement without association.'] },
      ]
    case 'neechabhanga':
      return [
        { q: 'Q11', parts: ['“Thaduchchanatha” read two ways, the exaltation-sign lord and the graha exalted in the debilitation sign: both are conditions here.'], both: true },
        { q: 'Q19', parts: ['Phaladīpikā 7.27: the dispositor and the exaltation-sign lord in mutual kendras.'] },
      ]
    default:
      return []
  }
}

/** A reading as the list writes it: the prefix (unless both readings apply), the text, and where a setting offers it. */
export function readingParts(r: Reading): { lead: string; parts: Part[]; tail: string } {
  return { lead: r.both ? '' : NOT_APPLIED, parts: r.parts, tail: r.setting ? ` ${settingsSentence(r.setting)}` : '' }
}

// ---------------------------------------------------------------------------------------------------
// Relation to the focused graha (S2 §2, §4.1, §9)
// ---------------------------------------------------------------------------------------------------

export type Relation = 'part' | 'named' | 'none'

/**
 * How a row relates to the focused graha: `part` when it takes part; `named` when the rule names it (the key's grahas,
 * or a graha argument of one of its conditions' fact keys), read from the rule's own arguments, never a value; else
 * `none`. The engine gives an absent item no participants (yogas §3.0), so without `named` a focused Jupiter would dim
 * Haṃsa and Gajakesarī, the two yogas whose rule is about Jupiter.
 */
export function relationOf(item: Pick<YogaResultItem, 'key' | 'participants' | 'conditions'>, p: PlanetId): Relation {
  if (item.participants.includes(p)) return 'part'
  if (instanceOf(item.key).includes(p)) return 'named'
  for (const c of item.conditions) if ((readFactKey(c.factKey)?.args ?? []).includes(p)) return 'named'
  return 'none'
}

export const RELATION_WORDS: Readonly<Record<Exclude<Relation, 'none'>, { title: string; spoken: string }>> = {
  part: { title: 'Takes part', spoken: ', takes part' },
  named: { title: 'Named in the rule, not taking part', spoken: ', named in the rule' },
}

// ---------------------------------------------------------------------------------------------------
// The list's scroll (S2 §8: the selection stays in view, `block: 'nearest'`)
// ---------------------------------------------------------------------------------------------------

/** The listbox as a scroller, in px: its scroll offset, the height it shows, its paddings and its content height. */
export interface ListScroller {
  scrollTop: number
  viewH: number
  padTop: number
  padBottom: number
  scrollH: number
}

/**
 * The listbox's scroll offset that shows a row (`row.top` in the scroller's content coordinates), with the least scroll
 * (`block: 'nearest'`: none when the row already shows). A sticky group heading (`stickyTop`, its CSS `top`; null when
 * it scrolls with its rows) covers the band above it, so the row is kept below that band, as a `scroll-margin-top` of
 * the heading's height would keep it: brought up from below, a group's first row lands under its own heading, which
 * then shows whole; and whatever row shows first, its group's heading stands above it. The padding under the last row
 * is kept under a row brought up from below, never the card's edge.
 */
export function revealScrollTop(box: ListScroller, row: { top: number; h: number }, head: { h: number; stickyTop: number | null }): number {
  const above = head.stickyTop === null ? box.padTop : Math.max(box.padTop, head.stickyTop + head.h)
  const below = box.padBottom
  let s = box.scrollTop
  if (row.top < box.scrollTop + above) s = row.top - above
  else if (row.top + row.h > box.scrollTop + box.viewH - below) s = row.top + row.h - (box.viewH - below)
  return Math.min(Math.max(0, s), Math.max(0, box.scrollH - box.viewH))
}

// ---------------------------------------------------------------------------------------------------
// Placed (S2 §4.2)
// ---------------------------------------------------------------------------------------------------

/** "Moon in Aquarius, the 12th house from the Lagna (whole sign)": a Placed run's title. */
export function placedTitle(p: PointId, sign: number, house: number, numerals: Numerals): string {
  return capFirst(`${grahaPlain(p)} in ${signEnglish(sign)}, the ${ordinalText(house, numerals)} house from the Lagna (whole sign)`)
}

/** One Placed run: a participant, its D1 sign and its whole-sign house, read from the chart (never counted here). */
export interface PlacedRun {
  p: PlanetId
  sign: number
  house: number
}

/** The Placed runs of an item, in `participants` order. */
export function placedRuns(chart: Pick<ChartResult, 'bodies' | 'houses'>, participants: readonly PlanetId[]): PlacedRun[] {
  return participants.map((p) => ({ p, sign: chart.bodies[p].sign, house: chart.houses.houseOf[p] }))
}

/** The Placed fact in plain text with English abbreviations, "Mo Aq 12th, Ju Le 6th"; "—" with no participant. */
export function placedPlain(runs: readonly PlacedRun[], numerals: Numerals = 'latin'): string {
  if (!runs.length) return '—'
  return runs.map((r) => `${ABBR_EN[r.p]} ${signAbbr(r.sign, 'en')} ${ordinalText(r.house, numerals)}`).join(', ')
}

// ---------------------------------------------------------------------------------------------------
// Natural natures (functional §1.5)
// ---------------------------------------------------------------------------------------------------

export const NATURE_WORDS: Readonly<Record<NaturalNature, string>> = { benefic: 'Benefic', malefic: 'Malefic' }

const NATURE_REASONS: Readonly<Record<string, string>> = {
  'fixed-benefic': 'Natural benefic',
  'fixed-malefic': 'Natural malefic',
  'node-malefic': 'Node: natural malefic (BPHS 3.11)',
  'mercury-alone': 'No co-tenant',
  'mercury-majority': 'Majority of co-tenants',
  'mercury-any-malefic': 'Any malefic co-tenant decides',
  'mercury-tie-nearest': 'Tie: nearest co-tenant decides',
  'mercury-tie-nearest-equidistant': 'Tie, nearest co-tenants equally far: benefic',
  'mercury-tie-benefic': 'Tie: benefic by setting',
  'mercury-tie-malefic': 'Tie: malefic by setting',
}

/** The reason line of a natural nature (functional §1.5), the Moon's by her nature; null for an unknown rule id. */
export function natureReason(n: Pick<PlanetNature, 'nature' | 'ruleId'>): string | null {
  if (n.ruleId === 'moon-paksha') return n.nature === 'benefic' ? 'Waxing Moon' : 'Waning Moon'
  return NATURE_REASONS[n.ruleId] ?? null
}

/** A tie-break the engine warns about (functional §1.4): the title adds the `NATURE_TIE_BREAK` message. */
export const warnsTieBreak = (ruleId: string): boolean => ruleId === 'mercury-tie-nearest' || ruleId === 'mercury-tie-nearest-equidistant'

export const VARIES_NATURE = 'Varies with birth time: the working chart’s nature.'

/**
 * The Natural cell's title (S2 §5.1): the varies sentence when the birth time decides it, the reason line, the
 * co-tenants in `PLANET_IDS` order by English name, and the `NATURE_TIE_BREAK` message when the tie-break decided it.
 */
export function naturalTitle(n: PlanetNature, opts: { varies: boolean; tieBreakMessage: string | null }): string {
  const reason = natureReason(n) ?? 'Nature'
  const co = n.basis.coTenants.length ? `: ${n.basis.coTenants.map((p) => pointEnglish(p)).join(', ')}` : ''
  const parts = [opts.varies ? VARIES_NATURE : '', `${reason}${co}.`, warnsTieBreak(n.ruleId) && opts.tieBreakMessage ? curly(opts.tieBreakMessage) : '']
  return parts.filter(Boolean).join(' ')
}

// ---------------------------------------------------------------------------------------------------
// Functional natures (functional §2.9)
// ---------------------------------------------------------------------------------------------------

export const VERDICT_WORDS: Readonly<Record<FunctionalVerdict, string>> = {
  auspicious: 'Auspicious',
  slightlyAuspicious: 'Slightly auspicious',
  neutral: 'Neutral',
  malefic: 'Malefic',
}
export const VERDICTS: readonly FunctionalVerdict[] = ['auspicious', 'slightlyAuspicious', 'neutral', 'malefic']

export type FlagKey = keyof FunctionalPlanet['flags']
/** The flags in the order the table writes them (S2 §5.1; functional §2.9's order). */
export const FLAG_ORDER: readonly FlagKey[] = ['yogakaraka', 'rajayogaKaraka', 'maraka', 'badhaka', 'kendradhipati']
/**
 * The flags' names, IAST and Devanagari: the words of the inspector's Roles chips (`components/planetFacts`
 * `FUNCTIONAL_FLAGS`, which imports this module, so it is not imported here; test/ui/yogas.test.ts holds the two tables
 * equal), so a role is named alike in the natures table, the derivation, the by-verdict list and the inspector beside
 * them, in every label mode.
 */
export const FLAG_FORMS: Readonly<Record<FlagKey, { iast: string; deva: string }>> = {
  yogakaraka: { iast: 'Yogakāraka', deva: 'योगकारक' },
  rajayogaKaraka: { iast: 'Rājayoga-kāraka', deva: 'राजयोगकारक' },
  maraka: { iast: 'Māraka', deva: 'मारक' },
  badhaka: { iast: 'Bādhaka', deva: 'बाधक' },
  kendradhipati: { iast: 'Kendrādhipatya doṣa', deva: 'केन्द्राधिपत्य दोष' },
}
/** The IAST names (plain text: titles, tests; `flagName` for the label mode). */
export const FLAG_NAMES: Readonly<Record<FlagKey, string>> = Object.fromEntries(FLAG_ORDER.map((f) => [f, FLAG_FORMS[f].iast])) as Record<FlagKey, string>

/** A flag's name in the label mode's Sanskrit script (as planetFacts `roleWord`): `Māraka` in the English and IAST modes, `मारक` in Devanagari. */
export function flagName(f: FlagKey, mode: LabelMode): string {
  return sanskritMode(mode) === 'hi' ? FLAG_FORMS[f].deva : FLAG_FORMS[f].iast
}

export const CONFLICT_TEXT = 'Table and derivation differ'
export const NOT_CLASSIFIED = 'Not classified'
export const NOT_CLASSIFIED_TITLE = 'Not classified: BPHS 34.16 gives Rāhu and Ketu the results of their conjunctions and houses.'
export const NODE_REF = 'BPHS 34.16'

/** The functional-nature basis by its Settings option label (`yogas.functional.basis`). */
export function basisLabel(basis: FunctionalResult['basis']): string {
  return optionLabel('yogas.functional.basis', basis) ?? (basis === 'derived' ? 'Derived from lordship' : 'BPHS ch. 34 table')
}

/** The by-verdict card's note (S2 §5.3): never "as BPHS lists them" for a list the verses did not give. */
export function byVerdictNote(basis: FunctionalResult['basis']): string {
  return basis === 'derived' ? 'derived from lordship, not the verses' : 'by the BPHS ch. 34 table; a graha its verses do not grade is derived'
}

export const RULE_LABELS: Readonly<Record<string, string>> = {
  '34.7-luminary-randhra': '8th lord, but the Sun and Moon carry no 8th-lord blemish (34.7)',
  '34.13-kendra-kona': 'Lord of a kendra and a trikoṇa (34.13)',
  '34.6-randhra-kona': '8th lord who also rules a trikoṇa (34.6)',
  '34.6-randhra-trimadaya': '8th lord who also rules the 3rd, 7th or 11th (34.6)',
  '34.2-kona': 'Trikoṇa lord (34.2–3)',
  '34.4-trishadaya': 'Lord of the 3rd, 6th or 11th (34.4)',
  '34.10-kendradhipatya': 'Natural benefic ruling a kendra (34.2, 34.10)',
  '34.2-kendra-krura': 'Natural malefic ruling a kendra: not inauspicious (34.2, 34.14)',
  '34.5-sahacarya': 'Lord of the 2nd or 12th only: results by association (34.5)',
}

/**
 * The class of a ruled house (functional §2.9 class tokens), written after the house's ordinal in the Derivation card's
 * Houses row (S2 §5.2): each class by its name as a house set (functional §0: trikoṇa, kendra, triṣaḍāya, randhra, and
 * sāhacarya, BPHS 34.5's "sāhacaryāt", for the 2nd and 12th), so the row reads "1st trikoṇa · 8th randhra". A house
 * list as the class word repeated the ordinal before it ("8th 8th", "6th 3rd/6th/11th", QA S2-q1).
 */
export const CLASS_WORDS: Readonly<Record<string, string>> = {
  kona: 'trikoṇa',
  'kendra-benefic': 'kendra (natural benefic)',
  'kendra-malefic': 'kendra (natural malefic)',
  trishadaya: 'triṣaḍāya',
  sahacarya: 'sāhacarya',
  randhra: 'randhra',
}

/** The houses of each class (functional §0 "House sets"; the 1st is a trikoṇa only), for the class word's title. */
const CLASS_HOUSES: Readonly<Record<string, { name: string; houses: readonly number[]; tail?: string }>> = {
  kona: { name: 'Trikoṇa', houses: [1, 5, 9] },
  'kendra-benefic': { name: 'Kendra', houses: [4, 7, 10], tail: ' (the 1st is counted as a trikoṇa)' },
  'kendra-malefic': { name: 'Kendra', houses: [4, 7, 10], tail: ' (the 1st is counted as a trikoṇa)' },
  trishadaya: { name: 'Triṣaḍāya', houses: [3, 6, 11] },
  sahacarya: { name: 'Sāhacarya', houses: [2, 12], tail: ', whose lords give results by association (BPHS 34.5)' },
  randhra: { name: 'Randhra', houses: [8] },
}

/** A class word's title (S2 §5.2): "Triṣaḍāya: the 3rd, 6th and 11th houses"; null for a token the table lacks. */
export function classTitle(cls: string, numerals: Numerals): string | null {
  const c = CLASS_HOUSES[cls]
  if (!c) return null
  const w = c.houses.map((h) => ordinalText(h, numerals))
  const list = w.length < 2 ? `the ${w[0]!} house` : `the ${w.slice(0, -1).join(', ')} and ${w[w.length - 1]!} houses`
  return `${c.name}: ${list}${c.tail ?? ''}`
}

/** A record's ref as the natures table writes it: `BPHS 34.37` as is, a derived ref as "Derived" with its label. */
/**
 * Whether the natures table's Source word for a graded graha can read otherwise at another Lagna (S2 §5.1, ruling W14:
 * a fact is marked only where its shown text can change). Under the BPHS ch. 34 table basis each Lagna cites its own
 * verse ("BPHS 34.36", or "Derived" where the verse is silent). Under the `derived` basis every record cites a rule at
 * every Lagna (functional §2.5: `ref` is `derived:<ruleId>`), which the cell writes as the one word "Derived" whatever
 * the rule (`refShown`): its text never changes, and the rule it names is dotted where it is shown (the Derivation card's
 * Derived and Shown rows).
 */
export function sourceWordVaries(basis: FunctionalResult['basis']): boolean {
  return basis !== 'derived'
}

export function refShown(ref: string, numerals: Numerals): { short: string; full: string; derived: boolean } {
  const m = /^derived:(.+)$/.exec(ref)
  if (!m) return { short: ref, full: ref, derived: false }
  const label = RULE_LABELS[m[1]!]
  return { short: 'Derived', full: `Derived: ${label ? ordinalWords(label, numerals) : 'rule not described'}`, derived: true }
}

const KIND_TEXT: Readonly<Record<string, string>> = {
  graded: 'Graded in the verse',
  association: 'Results by association',
  'yoga-named': 'Named as a yoga-giver',
}

/** A table cell's kind in words (functional §2.9); `excluded` by its verse. Null for an unknown kind or verse. */
export function kindText(kind: string, verse: string): string | null {
  if (kind === 'excluded') return verse === '25' ? 'Excluded: the verse says Venus alone is auspicious' : verse === '37' ? 'Excluded: the verse says Venus alone is malefic' : null
  if (kind === 'silent') return 'Not graded in the verse; derived'
  return KIND_TEXT[kind] ?? null
}

/** A named killer's text (functional §2.9). */
export function namedKiller(verse: string, q: 'stated' | 'conditional' | 'notIndependent'): string {
  if (q === 'stated') return `Named a killer (BPHS 34.${verse})`
  if (q === 'conditional') return `Named a killer acting through association (BPHS 34.${verse})`
  return `Named a killer, not by himself (BPHS 34.${verse})`
}

/** One trace line read by functional §2.7's grammar; null for a line the grammar does not have. */
export type TraceLine =
  | { t: 'houses'; houses: number[] }
  | { t: 'class'; h: number; cls: string }
  | { t: 'derived'; ruleId: string; verdict: FunctionalVerdict }
  | { t: 'table'; verse: string; kind: string; verdict: FunctionalVerdict }
  | { t: 'silent'; from: string; to: string }
  | { t: 'qualified'; verse: string; condition: string }
  | { t: 'yogakaraka'; houses: number[] }
  | { t: 'kendradhipati'; houses: number[] }
  | { t: 'rajayoga'; verse: string }
  | { t: 'marakaLord'; h: number }
  | { t: 'marakaNamed'; verse: string; q: 'stated' | 'conditional' | 'notIndependent' }
  | { t: 'badhaka'; h: number }
  | { t: 'disputed'; q: 'Q4' | 'Q6' | 'Q14' | 'Q15' }

const VERDICT_RE = '(auspicious|slightlyAuspicious|neutral|malefic)'
const nums = (s: string): number[] => s.split(',').map(Number)

export function readTrace(line: string): TraceLine | null {
  let m: RegExpExecArray | null
  if ((m = /^houses (\d+(?:,\d+)*)$/.exec(line))) return { t: 'houses', houses: nums(m[1]!) }
  if ((m = /^H(\d+) (kona|kendra-benefic|kendra-malefic|trishadaya|sahacarya|randhra)$/.exec(line))) return { t: 'class', h: Number(m[1]), cls: m[2]! }
  if ((m = new RegExp(`^derived (\\S+) ${VERDICT_RE}$`).exec(line)) && RULE_LABELS[m[1]!]) return { t: 'derived', ruleId: m[1]!, verdict: m[2] as FunctionalVerdict }
  if ((m = new RegExp(`^table 34\\.(\\d+) (graded|association|yoga-named|excluded) ${VERDICT_RE}$`).exec(line)) && kindText(m[2]!, m[1]!)) return { t: 'table', verse: m[1]!, kind: m[2]!, verdict: m[3] as FunctionalVerdict }
  if ((m = /^table 34\.(\d+)-(\d+) silent$/.exec(line))) return { t: 'silent', from: m[1]!, to: m[2]! }
  if ((m = /^qualified 34\.(\d+) (\S+)$/.exec(line)) && QUALIFICATIONS[`${m[1]} ${m[2]}`]) return { t: 'qualified', verse: m[1]!, condition: m[2]! }
  if ((m = /^yogakaraka (\d+),(\d+)$/.exec(line))) return { t: 'yogakaraka', houses: [Number(m[1]), Number(m[2])] }
  if ((m = /^kendradhipati (\d+(?:,\d+)*)$/.exec(line))) return { t: 'kendradhipati', houses: nums(m[1]!) }
  if ((m = /^rajayoga 34\.(\d+)$/.exec(line))) return { t: 'rajayoga', verse: m[1]! }
  if ((m = /^maraka lord ([27])$/.exec(line))) return { t: 'marakaLord', h: Number(m[1]) }
  if ((m = /^maraka named 34\.(\d+) (stated|conditional|notIndependent)$/.exec(line))) return { t: 'marakaNamed', verse: m[1]!, q: m[2] as 'stated' | 'conditional' | 'notIndependent' }
  if ((m = /^badhaka (11|9|7)$/.exec(line))) return { t: 'badhaka', h: Number(m[1]) }
  if ((m = /^disputed (Q4|Q6|Q14|Q15)$/.exec(line))) return { t: 'disputed', q: m[1] as 'Q4' | 'Q6' | 'Q14' | 'Q15' }
  return null
}

/**
 * Copy as a template: the literal text between the runs, the runs (`Part`s) in place. `runs\`names ${g('Ju')} only\``
 * is `['names ', { g: 'Ju' }, ' only']`.
 */
function runs(strs: TemplateStringsArray, ...xs: Part[]): Part[] {
  const out: Part[] = []
  strs.forEach((s, i) => {
    if (s) out.push(s)
    if (i < xs.length) out.push(xs[i]!)
  })
  return out
}

/** The 12 signs' English abbreviations: a §2.9 record key is `<Lagna> <graha>`, e.g. `Li Mo`. */
const SIGN_KEY = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
/** A sign run by its abbreviation (`sg('Pi')`: Pisces, Mīna, मीन). */
const sg = (k: (typeof SIGN_KEY)[number]): Part => ({ s: SIGN_KEY.indexOf(k) })
/** "Lagna" with no article: "for Pisces Lagna", "the per-Lagna table" (`लग्न` in Devanagari). */
const LAG: Part = { la: 'Lagna' }
/** The Moon where the sentence has its own article or adjective: "a waning Moon", "the Libra Moon". */
const MO_BARE: Part = { g: 'Mo', bare: true }

/**
 * functional §2.9 qualification texts, by `<verse> <condition>`, as runs (S2 §5.2): each graha, sign, Lagna and flag
 * the note names is a run the label mode writes, so the note names them as the card around it does (QA S2-q1: the note
 * said "Jupiter" and "Pisces" under a "गुरु · लग्न lord" head). Their plain text (`plainText`, English names) is §2.9's
 * text word for word; a quotation of a translation stays literal.
 */
const QUALIFICATIONS: Readonly<Record<string, readonly Part[]>> = {
  '21 dependence': runs`BPHS 34.21 adds that ${g('Ju')} gives evil results when he depends on a malefic: in Santhanam’s translation, “If Jupiter is at the disposal of a malefic, he will surely give inauspicious results”, and his note says his good results are stalled if another adversary captures him. Whether that holds depends on the chart’s placements, which the per-${LAG} table does not examine, so the verdict shown does not apply it.`,
}

/** functional §2.9 dispute texts by line and record (Q6 of Li Mo and Cp Mo by the record's ref instead), as runs. */
const DISPUTES: Readonly<Record<string, readonly Part[]>> = {
  'Q6 Ar Mo': runs`BPHS 34.19–22 does not grade ${g('Mo')} for ${sg('Ar')} ${LAG}, so this verdict is the derivation, which follows BPHS 34.10: it counts ${g('Mo')} among the benefics blemished by owning a kendra, whatever her phase. Santhanam’s note to 34.19–22 says the sage does not discuss her and that, as an angular ruler, she gives mixed results according to association; B. V. Raman’s table (as transcribed in PyJHora) lists her neutral; P. V. R. Narasimha Rao treats a waning ${MO_BARE} owning a kendra as neutral, and Santhanam’s note to 34.2–7 a weak one.`,
  'Q4 Li Mo': runs`BPHS 34.33 names ${g('Mo')} only with ${g('Me')}, as the two makers of a rājayoga, and puts her in neither the auspicious nor the malefic list. The per-${LAG} table reads the naming as auspicious, as it does for every planet named only as a yoga-giver, but no source consulted grades the ${sg('Li')} ${MO_BARE} so: Santhanam’s translation does not grade her, B. V. Raman’s table (as transcribed in PyJHora) lists her malefic, and P. V. R. Narasimha Rao malefic if waxing and neutral if waning.`,
  'Q4 Sc Su': runs`BPHS 34.35 names ${g('Su')} only with ${g('Mo')}, as the yogakārakas, and puts him in neither nature list. The per-${LAG} table reads the naming as auspicious, as Santhanam does (“the best yogakarakas”) and as B. V. Raman’s table (as transcribed in PyJHora) lists him; P. V. R. Narasimha Rao lists ${g('Su')} neutral for ${sg('Sc')}.`,
  'Q4 Sg Me': runs`BPHS 34.37 names ${g('Me')} only in a yoga with ${g('Su')} and puts him in neither nature list. The per-${LAG} table reads the naming as auspicious, as Santhanam does (“he is declared auspicious”); P. V. R. Narasimha Rao lists ${g('Me')} neutral for ${sg('Sg')}, and B. V. Raman’s table (as transcribed in PyJHora) malefic.`,
  'Q4 Pi Ju': runs`BPHS 34.43 names ${g('Ju')} only with ${g('Ma')}, as the yogakārakas, and puts him in neither nature list. The per-${LAG} table reads the naming as auspicious, as Santhanam does (“a very favourable planet”); P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list ${g('Ju')} neutral for ${sg('Pi')}.`,
  'Q14 Ge Sa': runs`BPHS 34.25 says ${g('Ve')} alone is auspicious for ${sg('Ge')} ${LAG}, and Santhanam translates it so (“Venus is the only auspicious planet”). The per-${LAG} table therefore grades ${g('Sa')}, whom the verse does not name, neutral, as P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) also list him. Santhanam’s notes to 34.2–7 call ${g('Sa')} favourable for ${sg('Ge')} as lord of the 9th as well as the 8th, and so does the derivation.`,
  'Q14 Sg Sa': runs`BPHS 34.37 says ${g('Ve')} alone is malefic for ${sg('Sg')} ${LAG}, and Santhanam translates it so (“Only Venus is inauspicious”). The per-${LAG} table therefore grades ${g('Sa')}, whom the verse names only as the killer, neutral; he is still a māraka. P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list ${g('Sa')}, lord of the 2nd and 3rd, malefic, and so does the derivation.`,
  'Q15 Ta Ma': runs`BPHS 34.23–24 names ${g('Ma')} only as a killer for ${sg('Ta')} ${LAG} and does not grade him. This verdict is the derivation (a natural malefic ruling a kendra, the 7th, with the 12th: neutral), which P. V. R. Narasimha Rao shares; B. V. Raman’s table (as transcribed in PyJHora) lists ${g('Ma')} a benefic.`,
  'Q15 Vi Sa': runs`BPHS 34.31–32 does not grade ${g('Sa')} for ${sg('Vi')} ${LAG}. This verdict is the derivation (lord of the 5th, a trikoṇa, which prevails over the 6th: auspicious). Santhanam’s note agrees but adds that the 6th lordship stains him; P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list ${g('Sa')} neutral, and taking his mūlatrikoṇa sign (${sg('Aq')}, the 6th) as decisive would make him malefic.`,
  'Q15 Cp Sa': runs`BPHS 34.39–40 says only that ${g('Sa')} does not kill by himself for ${sg('Cp')} ${LAG}. This verdict is the derivation (${LA} lord, also lord of the 2nd: auspicious), which P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) share. Santhanam’s note calls ${g('Sa')} “neither very favourable nor very adverse”, and taking his mūlatrikoṇa sign (${sg('Aq')}, the 2nd) as decisive would make him neutral.`,
  'Q15 Aq Su': runs`BPHS 34.41–42 names ${g('Su')} only as a killer for ${sg('Aq')} ${LAG} and does not grade him. This verdict is the derivation (a natural malefic ruling a kendra, the 7th: neutral), which P. V. R. Narasimha Rao shares; B. V. Raman’s table (as transcribed in PyJHora) lists ${g('Su')} a benefic.`,
}

/**
 * The runs of a dispute line's text for a record (functional §2.9): by the line and the record `<Lagna> <graha>`; for
 * Q6 of Li Mo and Cp Mo by the record's ref, which says what the shown verdict rests on. Null when §2.9 has no text.
 */
export function disputeParts(q: 'Q4' | 'Q6' | 'Q14' | 'Q15', lagnaSign: number, p: PlanetId, ref: string): readonly Part[] | null {
  const rec = `${SIGN_KEY[lagnaSign] ?? '?'} ${p}`
  if (q === 'Q6' && rec !== 'Ar Mo' && p === 'Mo') {
    if (ref === 'derived:34.10-kendradhipatya')
      return runs`This verdict follows BPHS 34.10, which counts ${g('Mo')} among the benefics blemished by owning a kendra, whatever her phase. P. V. R. Narasimha Rao treats a waning ${MO_BARE} owning a kendra as neutral, and Santhanam’s note to 34.2–7 a weak one.`
    const v = /^BPHS 34\.(\d+)$/.exec(ref)?.[1]
    if (v && (rec === 'Li Mo' || rec === 'Cp Mo'))
      return runs`The verdict shown comes from BPHS 34.${v}. Only the derivation and the ${{ f: 'kendradhipati' }} flag rest on BPHS 34.10, which counts ${g('Mo')} among the benefics blemished by owning a kendra, whatever her phase; P. V. R. Narasimha Rao treats a waning ${MO_BARE} owning a kendra as neutral, and Santhanam’s note to 34.2–7 a weak one.`
    return null
  }
  return DISPUTES[`${q} ${rec}`] ?? null
}

/** A dispute line's text in plain words (§2.9 word for word: English names; titles, the inspector, tests). */
export function disputeText(q: 'Q4' | 'Q6' | 'Q14' | 'Q15', lagnaSign: number, p: PlanetId, ref: string): string | null {
  const x = disputeParts(q, lagnaSign, p, ref)
  return x ? plainText(x) : null
}

/** The runs of a `qualified` line's text (functional §2.9). */
export function qualificationParts(verse: string, condition: string): readonly Part[] | null {
  return QUALIFICATIONS[`${verse} ${condition}`] ?? null
}

/** The qualification text of a `qualified` line in plain words (§2.9 word for word). */
export function qualificationText(verse: string, condition: string): string | null {
  const x = qualificationParts(verse, condition)
  return x ? plainText(x) : null
}

const BADHAKA_LAGNA: Readonly<Record<number, string>> = { 11: 'movable', 9: 'fixed', 7: 'dual' }

/** "Lord of the 4th and 5th", "Lord of the 7th", "Lord of the 4th, 7th and 10th". */
function lordOfText(houses: readonly number[], numerals: Numerals): string {
  const w = houses.map((h) => ordinalText(h, numerals))
  return `Lord of the ${w.length < 2 ? (w[0] ?? '') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`}`
}

/**
 * One run of a derivation row (S2 §5.2), the runs of a row joined " · ": its plain text, its copy as runs where it names
 * the Lagna (the Bādhaka row), its title, and the engine key under which an unknown birth time decides it (S2 §7, rulings
 * W8, W14): `houses` for a ruled house and its class, `functional` for everything else, the record being the working
 * Lagna's: the derived rule, a verdict, a flag's reason, and the verse citations too (the BPHS 34 table row and the
 * Shown row's ref: each Lagna has its own verse of BPHS ch. 34, so the verse cited changes with the Lagna).
 */
export interface DerivRun {
  text: string
  parts?: Part[]
  title?: string
  reads?: 'houses' | 'functional'
}

/** One row of the derivation card (S2 §5.2): its term, its runs and their plain text (each row starting with a capital). */
export interface DerivRow {
  key: 'houses' | 'derived' | 'table' | 'shown' | 'yogakaraka' | 'kendradhipati' | 'rajayoga' | 'maraka' | 'badhaka'
  dt: string
  /** The plain text: the runs' texts joined " · ". */
  dd: string
  runs: DerivRun[]
  /** A flag's row: its term is the flag's name, which the view writes in the label mode (`flagName`). */
  flag?: FlagKey
  /** The Shown row carries the conflict tag. */
  conflict?: boolean
}

/** A row from its runs: `dd` is their plain text joined " · ". */
function derivRow(key: DerivRow['key'], dt: string, runs: DerivRun[], extra: Pick<DerivRow, 'flag' | 'conflict'> = {}): DerivRow {
  return { key, dt, dd: runs.map((r) => r.text).join(' · '), runs, ...extra }
}

/**
 * A note under the derivation: a qualification (its `.tag`) or a dispute (its Disputed badge), its runs as the card
 * writes them (`parts`: grahas, signs, the Lagna and a flag in the label mode, S2 §5.2) and its plain text (`text`, §2.9
 * word for word with English names: the inspector's title, tests). Typed ordinals follow the numerals in both.
 */
export interface DerivNote {
  kind: 'qualified' | 'disputed'
  text: string
  parts: Part[]
}

/** A note's runs and plain text, its typed ordinals written as `ordinalText` writes them under the numerals in force. */
function derivNote(kind: DerivNote['kind'], parts: readonly Part[], numerals: Numerals): DerivNote {
  const ps = parts.map((x) => (typeof x === 'string' ? ordinalWords(x, numerals) : x))
  return { kind, text: plainText(ps, numerals), parts: ps }
}

/**
 * The derivation of one functional record (S2 §5.2), read from its trace: the rows in the card's order, the notes, and
 * the trace lines `readTrace` does not know (none, or the unit test fails; such a line is never shown).
 */
export function derivation(rec: FunctionalPlanet, lagnaSign: number, p: PlanetId, numerals: Numerals): { rows: DerivRow[]; notes: DerivNote[]; unknown: string[] } {
  const lines = rec.trace.map((l) => ({ l, r: readTrace(l) }))
  const unknown = lines.filter((x) => x.r === null).map((x) => x.l)
  const rs = lines.flatMap((x) => (x.r ? [x.r] : []))
  const ow = (s: string): string => capFirst(ordinalWords(s, numerals))
  const rows: DerivRow[] = []
  // Houses: each ruled house's ordinal and its class word, one run each (the Lagna decides both: `houses`).
  const classes = rs.flatMap((r): DerivRun[] =>
    r.t === 'class' ? [{ text: `${ordinalText(r.h, numerals)} ${CLASS_WORDS[r.cls] ?? r.cls}`, title: classTitle(r.cls, numerals) ?? undefined, reads: 'houses' }] : [],
  )
  if (classes.length) rows.push(derivRow('houses', 'Houses', classes.map((c, i) => (i === 0 ? { ...c, text: capFirst(c.text) } : c))))
  for (const r of rs) {
    if (r.t === 'derived')
      rows.push(
        derivRow('derived', 'Derived', [
          { text: ow(RULE_LABELS[r.ruleId]!), reads: 'functional' },
          { text: VERDICT_WORDS[r.verdict], reads: 'functional' },
        ]),
      )
    // The verse of the working Lagna, its kind and its grade: each Lagna has its own verse (`functional`; `readTrace`
    // reads a table line only for a kind with text).
    if (r.t === 'table')
      rows.push(derivRow('table', 'BPHS 34 table', [{ text: `BPHS 34.${r.verse}`, reads: 'functional' }, { text: kindText(r.kind, r.verse)!, reads: 'functional' }, { text: VERDICT_WORDS[r.verdict], reads: 'functional' }]))
    if (r.t === 'silent') rows.push(derivRow('table', 'BPHS 34 table', [{ text: `BPHS 34.${r.from}–${r.to}`, reads: 'functional' }, { text: kindText('silent', '')!, reads: 'functional' }]))
  }
  const ref = refShown(rec.ref, numerals)
  rows.push(derivRow('shown', 'Shown', [{ text: VERDICT_WORDS[rec.verdict], reads: 'functional' }, { text: ref.derived ? ref.full : ref.short, reads: 'functional' }], { conflict: rec.conflict }))
  const yk = rs.find((r) => r.t === 'yogakaraka')
  if (yk?.t === 'yogakaraka') rows.push(derivRow('yogakaraka', FLAG_NAMES.yogakaraka, [{ text: lordOfText(yk.houses, numerals), reads: 'functional' }], { flag: 'yogakaraka' }))
  const kd = rs.find((r) => r.t === 'kendradhipati')
  if (kd?.t === 'kendradhipati') rows.push(derivRow('kendradhipati', FLAG_NAMES.kendradhipati, [{ text: lordOfText(kd.houses, numerals), reads: 'functional' }], { flag: 'kendradhipati' }))
  const rj = rs.find((r) => r.t === 'rajayoga')
  if (rj?.t === 'rajayoga') rows.push(derivRow('rajayoga', FLAG_NAMES.rajayogaKaraka, [{ text: `Named a yoga-giver (BPHS 34.${rj.verse})`, reads: 'functional' }], { flag: 'rajayogaKaraka' }))
  const mk = marakaRuns(rs, numerals)
  if (mk.length) rows.push(derivRow('maraka', FLAG_NAMES.maraka, mk.map((text) => ({ text, reads: 'functional' as const })), { flag: 'maraka' }))
  const bd = rs.find((r) => r.t === 'badhaka')
  if (bd?.t === 'badhaka') {
    const parts = badhakaParts(bd.h)
    rows.push(derivRow('badhaka', FLAG_NAMES.badhaka, [{ text: plainText(parts, numerals), parts, reads: 'functional' }], { flag: 'badhaka' }))
  }
  const notes: DerivNote[] = []
  for (const r of rs) {
    if (r.t === 'qualified') notes.push(derivNote('qualified', qualificationParts(r.verse, r.condition) ?? [], numerals))
    if (r.t === 'disputed') {
      const parts = disputeParts(r.q, lagnaSign, p, rec.ref)
      if (parts) notes.push(derivNote('disputed', parts, numerals))
      else unknown.push(`disputed ${r.q}`)
    }
  }
  // Order the rows as the card does: Houses, Derived, BPHS 34 table, Shown, then the flags.
  const order: DerivRow['key'][] = ['houses', 'derived', 'table', 'shown', 'yogakaraka', 'kendradhipati', 'rajayoga', 'maraka', 'badhaka']
  rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  return { rows, notes, unknown }
}

/** The Māraka row's runs (S2 §5.2): the lord lines and the named-killer text, in trace order. */
function marakaRuns(rs: readonly TraceLine[], numerals: Numerals): string[] {
  return rs.flatMap((r) => (r.t === 'marakaLord' ? [`Lord of the ${ordinalText(r.h, numerals)}`] : r.t === 'marakaNamed' ? [namedKiller(r.verse, r.q)] : []))
}

/** The Māraka row (S2 §5.2) as one text, joined " · "; null for a record that is no māraka. */
function marakaText(rs: readonly TraceLine[], numerals: Numerals): string | null {
  const runs = marakaRuns(rs, numerals)
  return runs.length ? runs.join(' · ') : null
}

/** The Bādhaka row: "Lord of the 11th, the bādhaka house for a movable Lagna" (11 movable, 9 fixed, 7 dual). */
function badhakaParts(h: number): Part[] {
  return ['Lord of the ', o(h), `, the bādhaka house for a ${BADHAKA_LAGNA[h] ?? '?'} `, { la: 'Lagna' }]
}
function badhakaText(h: number, numerals: Numerals): string {
  return plainText(badhakaParts(h), numerals)
}

/** The flag tags' titles (S2 §6.9), from the record's own trace lines. */
export function flagTitle(flag: FlagKey, rec: FunctionalPlanet, numerals: Numerals): string {
  const rs = rec.trace.flatMap((l) => {
    const r = readTrace(l)
    return r ? [r] : []
  })
  switch (flag) {
    case 'yogakaraka':
      return 'Lord of a kendra and a trikoṇa (BPHS 34.13)'
    case 'rajayogaKaraka': {
      const rj = rs.find((r) => r.t === 'rajayoga')
      return rj?.t === 'rajayoga' ? `Named a yoga-giver for this Lagna (BPHS 34.${rj.verse})` : 'Named a yoga-giver for this Lagna'
    }
    case 'maraka':
      return marakaText(rs, numerals) ?? FLAG_NAMES.maraka
    case 'badhaka': {
      const bd = rs.find((r) => r.t === 'badhaka')
      return bd?.t === 'badhaka' ? `${badhakaText(bd.h, numerals)} (P. V. R. Narasimha Rao)` : FLAG_NAMES.badhaka
    }
    case 'kendradhipati':
      return 'A natural benefic owning a kendra and no trikoṇa (BPHS 34.10; the Lagna lord is not blemished)'
  }
}

/** The record's notes column (S2 §5.1): conflict, a dispute line, a qualification line. */
export function recordNotes(rec: FunctionalPlanet): { differs: boolean; disputed: boolean; qualified: boolean } {
  return {
    differs: rec.conflict,
    disputed: rec.trace.some((l) => l.startsWith('disputed ')),
    qualified: rec.trace.some((l) => l.startsWith('qualified ')),
  }
}

/** The Lagna lord's record: the one whose houses include the 1st (S2 §5.2's default). */
export function lagnaLord(byPlanet: FunctionalResult['byPlanet']): PlanetId | null {
  for (const p of PLANET_IDS) if (byPlanet[p]?.housesRuled.includes(1)) return p
  return null
}
