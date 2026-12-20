/**
 * Jaimini view helpers (docs/spec/redesign/U6.md §4; owner U6). Pure: lookups in the engine's own output (D24) and
 * formatting, kept DOM-free so test/ui/jaimini.test.ts runs them on engine charts.
 */
import { toNumerals } from '@shared/format'
import type { ArgalaOutcome, ArgalaReference, ArgalaRuleId, ArudhaSet, ChartResult, CompoundRelation, DeeptadiScheme, DeeptadiState, DisplaySettings, KarakaAssignment, KarakaCode, PlanetId, TaraName, VargaKey } from '@shared/types'
import { angleFmt, angleText, shownSign, tableLongitude, type AngleFmt } from '../components/planetFacts'
import { relationName } from './dasha'
import type { LabelMode } from './names'
import type { SettingMeta } from './settingsMeta'
import { VARGA_ORDER } from './vargaNames'

/** A Sanskrit name in its two scripts. */
export interface SaName {
  iast: string
  devanagari: string
}

/**
 * The Jaimini view's Sanskrit row names that `model/names.ts` has no table for yet: the nine tārās (jaimini-misc §10.2),
 * the special lagnas (§8) and the upagrahas (§9), each in IAST and in Devanagari, the Devanagari letter for letter the
 * IAST (IAST transliterates Devanagari one to one; the anusvāra is ṃ). The tārā spellings are the inspector's
 * (`components/Inspector.tsx` TARA_NAME), so both screens write a tārā alike; the shared home for all three tables is
 * `names.ts` (Requests: INT-R), which both screens would then read.
 */
export const TARA_NAMES: Readonly<Record<TaraName, SaName>> = {
  Janma: { iast: 'Janma', devanagari: 'जन्म' },
  Sampat: { iast: 'Sampat', devanagari: 'सम्पत्' },
  Vipat: { iast: 'Vipat', devanagari: 'विपत्' },
  Kshema: { iast: 'Kṣema', devanagari: 'क्षेम' },
  Pratyari: { iast: 'Pratyari', devanagari: 'प्रत्यरि' },
  Sadhana: { iast: 'Sādhana', devanagari: 'साधन' },
  Naidhana: { iast: 'Naidhana', devanagari: 'नैधन' },
  Mitra: { iast: 'Mitra', devanagari: 'मित्र' },
  ParamaMitra: { iast: 'Parama-mitra', devanagari: 'परम-मित्र' },
}

/** The special lagnas and upagrahas by the codes the view writes beside them (BL … VL; Dh … Yg). */
export const POINT_ROW_NAMES = {
  BL: { iast: 'Bhāva Lagna', devanagari: 'भाव लग्न' },
  HL: { iast: 'Horā Lagna', devanagari: 'होरा लग्न' },
  GL: { iast: 'Ghaṭī Lagna', devanagari: 'घटी लग्न' },
  SL: { iast: 'Śrī Lagna', devanagari: 'श्री लग्न' },
  PP: { iast: 'Prāṇapada', devanagari: 'प्राणपद' },
  VL: { iast: 'Varṇada Lagna', devanagari: 'वर्णद लग्न' },
  Dh: { iast: 'Dhūma', devanagari: 'धूम' },
  Vy: { iast: 'Vyatīpāta', devanagari: 'व्यतीपात' },
  Pv: { iast: 'Pariveṣa', devanagari: 'परिवेष' },
  IC: { iast: 'Indracāpa', devanagari: 'इन्द्रचाप' },
  UK: { iast: 'Upaketu', devanagari: 'उपकेतु' },
  Gk: { iast: 'Gulika', devanagari: 'गुलिक' },
  Md: { iast: 'Māndi', devanagari: 'मान्दि' },
  Kl: { iast: 'Kāla', devanagari: 'काल' },
  Mr: { iast: 'Mṛtyu', devanagari: 'मृत्यु' },
  Ap: { iast: 'Ardhaprahara', devanagari: 'अर्धप्रहर' },
  Yg: { iast: 'Yamaghaṇṭaka', devanagari: 'यमघण्टक' },
} as const satisfies Readonly<Record<string, SaName>>

export type PointRowCode = keyof typeof POINT_ROW_NAMES

/**
 * The code a special lagna's or upagraha's row writes before its name: one scheme for the column, two ASCII letters of
 * the name, the first capital (BL, Dh, Gk, Md, Yg). It is the engine's code (`SpecialPointCode`) except Kāla's: the
 * engine's "Kl" is written "Ka", because the bundled Inter draws a lowercase l and a capital I alike (both 1490 units
 * tall, 180 and 190 wide, and the subset has no tailed-l alternate), so "Kl" read as "KI" under "IC" in the next table.
 * It was "Kā", the one code with a diacritic in the column (cohesion QA).
 */
export function pointRowCode(code: PointRowCode): string {
  return code === 'Kl' ? 'Ka' : code
}

/**
 * A Sanskrit row name in the label language (Devanagari in the Devanagari mode, else IAST: a Sanskrit proper name is
 * IAST in English mode too, `names.ts` `sanskritMode`), and its other script for the tooltip.
 */
export function saLabel(n: SaName, mode: LabelMode): { text: string; other: string } {
  return mode === 'hi' ? { text: n.devanagari, other: n.iast } : { text: n.iast, other: n.devanagari }
}

/** A longitude as the Jaimini tables write it: the sign it is written in (null under an absolute style) and the figure. */
export interface ShownLongitude {
  sign: number | null
  figure: string
}

/**
 * A longitude in the app's one form (DESIGN §2.2; the Overview planet table, the inspector, Gocara): the sign's
 * abbreviation first, then the position in the sign with unpadded degrees, truncated (or the rounding and seconds
 * decimals in force), in the numerals in force: `Pi 7°17′34″`. The figure is the Overview Longitude cell's own
 * (`tableLongitude`) and the sign the one that cell is written in (`shownSign`, KEEP_SIGN), so a point reads the same
 * on every screen. Under the absolute styles (`absolute-dms`, `decimal`) the figure is the whole longitude, as the
 * Overview writes it, and there is no sign.
 */
export function shownLongitude(lon: number, d: Pick<DisplaySettings, 'format'>): ShownLongitude {
  const style = d.format.longitude
  const absolute = style === 'absolute-dms' || style === 'decimal'
  return { sign: absolute ? null : shownSign(lon, angleFmt(d)), figure: tableLongitude(lon, d) }
}

/**
 * An arc within a sign (a kāraka's advancement, 0–30°; Rāhu's degree in its sign) in the same figures: `9°17′04″`,
 * degrees unpadded. Split as a position in the sign (KEEP_SIGN: rounding never writes 30°00′00″ for an arc short of
 * 30°), so Guru advanced 9°17′04″ reads as his Overview Longitude cell does; only a full 30° (Rāhu at 0° of a sign)
 * splits as a plain arc. Always to the second, whatever the longitude style: the kārakas are ranked by it.
 */
export function arcInSignText(x: number, d: Pick<DisplaySettings, 'format'>): string {
  return arcInSignAt(x, angleFmt(d))
}

/** `arcInSignText` under an angle rule of its own (a tied kāraka's: `karakaFmt`). */
export function arcInSignAt(x: number, f: AngleFmt): string {
  return angleText(x, f, { kind: x < 30 ? 'inSign' : 'arc' })
}

/** The Vedic-day events a `SUNRISE_POLAR` warning lists in `data.missing` (jaimini-misc §8.7, §9.4), in words. */
const POLAR_EVENT: Readonly<Record<string, string>> = { sunrise: 'sunrise', sunset: 'sunset', nextSunrise: 'next sunrise' }

/** Why a special lagna or a time-based upagraha has no value, as its table cell says it, and the engine's sentence. */
export interface PolarReason {
  /**
   * "no next sunrise", "no sunset or next sunrise": the reason in words (W15: a value never starts with "—" followed by
   * words); null when the engine gave no reason, and the cell is the one empty value, "—" spoken "none".
   */
  text: string | null
  /** The engine's own sentence in the display spelling (the cell's tooltip), or undefined. */
  title: string | undefined
}

/**
 * Why the engine left the special lagnas (`specialLagnas`) or the time-based upagrahas (`upagrahas`) without a value:
 * its `SUNRISE_POLAR` warning for that scope names the missing Vedic-day events (jaimini-misc §8.7, §9.4), in the
 * order sunrise, sunset, next sunrise. A day with a sunrise can still lack its sunset or its next sunrise, so the cell
 * says which ("no next sunrise"), never a fixed "no sunrise". Without such a warning the value is simply absent.
 */
export function polarReason(chart: Pick<ChartResult, 'warnings'>, scope: 'specialLagnas' | 'upagrahas'): PolarReason {
  const w = chart.warnings.find((x) => x.code === 'SUNRISE_POLAR' && x.data?.scope === scope)
  if (!w) return { text: null, title: undefined }
  const missing = String(w.data?.missing ?? '')
    .split(',')
    .flatMap((m) => (POLAR_EVENT[m] ? [POLAR_EVENT[m]] : []))
  // The engine's own wording when it lists no event (jaimini-misc §8.7: "usable sunrise").
  const title = w.message.replace(/\bBhava\b/g, 'Bhāva').replace(/\bHora\b/g, 'Horā')
  return { text: `no ${missing.length ? missing.join(' or ') : 'usable sunrise'}`, title }
}

// ---------------------------------------------------------------------------------------------------
// Varga ārūḍhas (jaimini-misc §7.4)
// ---------------------------------------------------------------------------------------------------

/**
 * The vargas whose ārūḍha set the engine computed (`arudhas.byVarga`: one per charted varga), in the app's varga order
 * (D1 first, the sixteen, then the extras). Empty when the result carries no varga sets (a set computed without the
 * vargas; the renderer mock): the view then offers no choice and shows the D1 set.
 */
export function arudhaVargas(chart: Pick<ChartResult, 'arudhas'>): VargaKey[] {
  const by = chart.arudhas.byVarga
  return by ? VARGA_ORDER.filter((k) => by[k] !== undefined) : []
}

/** The ārūḍha set of `varga` as the engine computed it, the D1 set (the top-level one) when there is none for it. */
export function arudhaSetOf(chart: Pick<ChartResult, 'arudhas'>, varga: VargaKey): ArudhaSet {
  return (varga === 'D1' ? undefined : chart.arudhas.byVarga?.[varga]) ?? chart.arudhas
}

// ---------------------------------------------------------------------------------------------------
// Argalā (points §7): words for the engine's rule ids and outcomes
// ---------------------------------------------------------------------------------------------------

/** An argalā rule in words: its name in the table, and what it says with its sources (the row head's tooltip). */
export interface ArgalaRuleText {
  name: string
  title: string
}

/** The engine's three argalā rules (points §7.2–7.3), in words. */
export const ARGALA_RULE_TEXT: Readonly<Record<ArgalaRuleId, ArgalaRuleText>> = {
  'points.argala.primary': {
    name: 'primary',
    title: 'Grahas in the 2nd, 4th and 11th give argalā; those in the 12th, 10th and 3rd obstruct it (BPHS 31.2–9).',
  },
  'points.argala.secondary': {
    name: 'secondary',
    title: 'Grahas in the 5th give a secondary argalā; those in the 9th obstruct it (BPHS 31.2–9).',
  },
  'points.argala.vipareeta': {
    name: 'viparīta',
    title: 'Three or more malefics in the 3rd give viparīta argalā (BPHS 31.2–9); the grahas in the 11th are taken to obstruct it, which two Jaimini commentators deny (disputed).',
  },
}

/**
 * The engine's argalā outcome in words (points §7.5: more grahas prevail; equal counts are a tie, and strength is not
 * compared, so the UI says so). `none`: no graha in the argalā house, so there is nothing to obstruct.
 */
export const ARGALA_OUTCOME_WORDS: Readonly<Record<ArgalaOutcome, string>> = {
  argala: 'argalā',
  obstructed: 'obstructed',
  tie: 'tie (strength not compared)',
  none: '—',
}

/** A reference of the argalā table as its selector names it: "1" … "12", "AL". */
export function argalaReferenceLabel(r: ArgalaReference): string {
  return r === 'AL' ? 'AL' : String(r)
}

// ---------------------------------------------------------------------------------------------------
// Dīptādi avasthā (jaimini-misc §11.3): the clause that decided a state, in words
// ---------------------------------------------------------------------------------------------------

/**
 * A part of a Dīptādi clause: connective words, or a relation of the graha to the lord of the sign it occupies, named
 * at display time by the one relation vocabulary (W2: `relationName`, built on `DIGNITY_NAMES`), so the clause writes
 * `Adhiśatru` / `अधिशत्रु` / `Great enemy` as the Daśā "Between the lords", the Compare view's Grahamaitrī and the
 * Dignity column write the same relation, in the label mode.
 */
export type DeeptadiClausePart = string | { rel: CompoundRelation }

/** The clause a Dīptādi state comes from: what held, and the verse. */
export interface DeeptadiBasis {
  /** The clause in parts: only the connective words are this table's; each relation is `relationName`'s (W2). */
  clause: readonly DeeptadiClausePart[]
  verse: string
  /**
   * Set on a clause that is this app's construction, which the engine holds UNVERIFIED: the reason, for the Unverified
   * tag's tooltip (W6: the shared tag wherever such a state is stated, never a plain fact credited to the verse).
   */
  unverified?: string
}

/**
 * Why the Phaladīpikā varga clauses (Śānta, Khala) are unverified: jaimini-misc §11.3.9 Q6, the engine's
 * `deeptadiPhaladeepika3` ("UNVERIFIED, held by no source"), and the Settings catalogue's note on the scheme. PD 3.18
 * and 3.19 say only "in a benefic's (a malefic's) varga".
 */
const PD3_VARGA_UNVERIFIED =
  'Unverified: the verse names no vargas, weights or signs. The weighted ṣaḍvarga test, made only in a neutral’s sign, is this app’s construction, which no source states.'

/**
 * "in a sign of its <relation>" (or "… <relation> or <relation>"): the connective words, with each relation left to the
 * relation vocabulary (W2). The possessive sits on "its", never on the relation's name, so no English article or "’s"
 * has to agree with a Sanskrit or Devanagari word (`an Adhiśatru’s`, `a अधिशत्रु’s`).
 */
const inSignOf = (...rels: readonly CompoundRelation[]): DeeptadiClausePart[] => ['in a sign of its ', ...rels.flatMap((rel, i): DeeptadiClausePart[] => (i === 0 ? [{ rel }] : [' or ', { rel }]))]

/**
 * The deciding clause of each Dīptādi state (`DeeptadiState.ruleId`, the engine's tables in jaimini-misc §11.3.4 and
 * §11.3.5), in words. A relation is the graha's to the lord of the sign it occupies, as the Relationship setting reads
 * it (compound by default); Phaladīpikā's *suhṛd* is friend or great friend, its *śatru* enemy or great enemy (§11.3.5).
 * Display words for the engine's ids only (D24): the state itself is the engine's.
 */
export const DEEPTADI_BASIS: Readonly<Record<string, DeeptadiBasis>> = {
  'BPHS45.8/svocca': { clause: ['in its exaltation sign'], verse: 'BPHS 45.8' },
  'BPHS45.8/svarksha': { clause: ['in its own sign'], verse: 'BPHS 45.8' },
  'BPHS45.8/adhimitra': { clause: inSignOf('greatFriend'), verse: 'BPHS 45.8' },
  'BPHS45.8/mitra': { clause: inSignOf('friend'), verse: 'BPHS 45.8' },
  'BPHS45.8/sama': { clause: inSignOf('neutral'), verse: 'BPHS 45.8' },
  'BPHS45.9/shatru': { clause: inSignOf('enemy'), verse: 'BPHS 45.9' },
  'BPHS45.9/papa-samyuta': { clause: ['a malefic in the same sign'], verse: 'BPHS 45.9' },
  'BPHS45.9/khala-griha': { clause: inSignOf('greatEnemy'), verse: 'BPHS 45.9' },
  'BPHS45.9/arka-samyuta': { clause: ['combust'], verse: 'BPHS 45.9' },
  'PD3.18/svocca': { clause: ['in its exaltation portion'], verse: 'Phaladīpikā 3.18' },
  'PD3.18/trikona': { clause: ['in its mūlatrikoṇa portion'], verse: 'Phaladīpikā 3.18' },
  'PD3.18/svagriha': { clause: ['in its own sign'], verse: 'Phaladīpikā 3.18' },
  'PD3.18/suhrid': { clause: inSignOf('friend', 'greatFriend'), verse: 'Phaladīpikā 3.18' },
  'PD3.18/saumya-varga': { clause: [...inSignOf('neutral'), ', in benefic vargas'], verse: 'Phaladīpikā 3.18', unverified: PD3_VARGA_UNVERIFIED },
  'PD3.18/sphuta-rashmi': { clause: ['retrograde'], verse: 'Phaladīpikā 3.18' },
  'PD3.19/graha-abhibhuta': { clause: ['defeated in graha yuddha'], verse: 'Phaladīpikā 3.19' },
  'PD3.19/papa-varga': { clause: [...inSignOf('neutral'), ', in malefic vargas'], verse: 'Phaladīpikā 3.19', unverified: PD3_VARGA_UNVERIFIED },
  'PD3.19/shatru-griha': { clause: inSignOf('enemy', 'greatEnemy'), verse: 'Phaladīpikā 3.19' },
  'PD3.19/nicha': { clause: ['in its debilitation sign'], verse: 'Phaladīpikā 3.19' },
  'PD3.19/asta': { clause: ['combust'], verse: 'Phaladīpikā 3.19' },
}

/** A word run of a Dīptādi clause as shown: connective words, or a relation's name in the label mode with its English. */
export type DeeptadiClauseWord = { text: string } | { text: string; rel: CompoundRelation; english: string }

/**
 * A Dīptādi clause in the label mode: the connective words as they are, each relation by `relationName` (model/dasha.ts,
 * W2), its English name beside it for a tooltip. A lookup and formatting only (D24).
 */
export function deeptadiClauseWords(basis: Pick<DeeptadiBasis, 'clause'>, mode: LabelMode): DeeptadiClauseWord[] {
  return basis.clause.map((x) => {
    if (typeof x === 'string') return { text: x }
    const r = relationName(x.rel, mode)
    return { text: r.text, rel: x.rel, english: r.english }
  })
}

/** A Dīptādi clause as plain text in the label mode (a tooltip, an accessible name). */
export function deeptadiClauseText(basis: Pick<DeeptadiBasis, 'clause'>, mode: LabelMode): string {
  return deeptadiClauseWords(basis, mode)
    .map((w) => w.text)
    .join('')
}

/**
 * The Dīptādi schemes that rest on a clause the engine holds unverified, and why, for the Unverified tag on the Avasthā
 * card's scheme chip and on every state that rests on that clause: Phaladīpikā's varga test decides Śānta and Khala, and
 * through them a Śakta raised from Khala or a Nipīḍita lowered from Śānta (the reference chart's Ma and Ju: Śakta over a
 * Khala of B = 1 and 0). The engine names each such state (`DeeptadiState.restsOnVargaTest`, jaimini-misc §11.3.1), so
 * every row and the inspector tag exactly those (`deeptadiUnverifiedReason`), and the chip states the reading once. A
 * display lookup on the engine's scheme id (D24); the unit test ties it to the clause table above.
 */
export const DEEPTADI_SCHEME_UNVERIFIED: Readonly<Record<DeeptadiScheme, string | null>> = {
  bphs45: null,
  phaladeepika3:
    'Unverified: Śānta and Khala rest on a varga test, a weighted ṣaḍvarga made only in a neutral’s sign, which is this app’s construction: Phaladīpikā 3.18 and 3.19 name no vargas, weights or signs. A Śakta raised from Khala, or a Nipīḍita lowered from Śānta, in a neutral’s sign rests on it too.',
}

/**
 * Why a Dīptādi state is unverified, for its shared Unverified tag (W6), or undefined for a state stated by its verse:
 * the deciding clause's own reason where the clause is this app's construction (Śānta, Khala: `deeptadiBasis`), else
 * the scheme's reason where the engine marks the state `restsOnVargaTest` (a Śakta raised from Khala, a Nipīḍita lowered
 * from Śānta: decided by another clause, but the varga test's other verdict would give another state). One rule for the
 * Avasthā card's rows and the inspector. A lookup on the engine's own fields (D24).
 */
export function deeptadiUnverifiedReason(state: Pick<DeeptadiState, 'ruleId' | 'restsOnVargaTest'>, scheme: DeeptadiScheme): string | undefined {
  const clause = deeptadiBasis(state.ruleId)?.unverified
  if (clause) return clause
  return state.restsOnVargaTest ? (DEEPTADI_SCHEME_UNVERIFIED[scheme] ?? undefined) : undefined
}

/** The deciding clause of a Dīptādi state in words, or null for an id this table does not know (never shown as an id). */
export function deeptadiBasis(ruleId: string): DeeptadiBasis | null {
  return DEEPTADI_BASIS[ruleId] ?? null
}

/**
 * The Dīptādi DISPUTED sources that bear on the scheme in force, in the catalogue's order. The catalogue keeps one list
 * for `jaimini.avastha.deeptadiScheme` (settingsMeta/avastha.ts) and says, source by source, which schemes each concerns
 * (`disputed.options`: the option values, or null for both); the filter looks that up and never reads the prose, so a
 * reworded source keeps its place. A source with no entry concerns both lists, as Settings shows it. A reader of a
 * Phaladīpikā chart is not told of BPHS's Khala and Kopa readings, nor that one of them is "the default" (U6 QA); the
 * Settings view keeps the whole list.
 */
export function deeptadiDisputes(disputed: SettingMeta['disputed'], scheme: DeeptadiScheme): string[] {
  const per = disputed?.options
  return (disputed?.sources ?? []).filter((_, n) => {
    const concerns = per?.[n] ?? null
    return concerns === null || concerns.includes(scheme)
  })
}

/** One Cara kāraka row as the view lists it (`karakaRows`). */
export interface KarakaRow {
  karaka: KarakaCode
  planets: PlanetId[]
  advancement: number | null
  /** Why the role has no graha, in words (W15: a sentence, never the word "none" beside the empty value). */
  vacant: string | null
}

/**
 * A verse of Bṛhat Parāśara Horā Śāstra in the Jaimini view's citation form (`BPHS 32.3–8`), as its Ārūḍha, Argalā and
 * Avasthā titles cite their verses: one form in every title of the Cara kāraka card and the Kāraka Ladder, whose SVG
 * titles take Latin letters only (IN-karaka §3.1).
 */
export const bphsVerse = (ref: string): string => `BPHS ${ref}`

/**
 * The Cara kāraka scheme in one wording for the Cara kāraka card's head and the Kāraka Ladder's rule line (W17;
 * docs/spec/redesign/IN-karaka.md §3.1): the short form, and in full (its title) with Rāhu named in the label language.
 */
export const KARAKA_SCHEME_TEXT: Readonly<Record<ChartResult['karakas']['scheme'], { short: string; long: (rahu: string) => string }>> = {
  eight: { short: '8 kārakas', long: (ra) => `Eight cara kārakas (${bphsVerse('32.13–17')}), ${ra} included (${bphsVerse('32.1–2')})` },
  sevenNoPitri: { short: '7 kārakas, no PiK', long: (ra) => `Seven cara kārakas, no Pitṛkāraka; ${ra} not included` },
  sevenMatruPutraSame: { short: '7 kārakas, MK/PK', long: (ra) => `Seven cara kārakas, Mātṛ and Putra one kāraka; ${ra} not included` },
}

/**
 * Why a seven-kāraka scheme is Unverified, in words, with its published sources (jaimini-misc §6, §6.1; IN-karaka
 * §3.1): the engine's message names the scheme by its settings id (`sevenNoPitri`), which is never shown, and its
 * source is the app's own spec, which a reader cannot look up. A seven-graha count has a classical basis (BPHS 32.1–2:
 * the kārakas are taken from the seven grahas, the Sun to Saturn); what is unverified is which role each scheme drops.
 */
const KARAKA_SCHEME_WHY: Readonly<Partial<Record<ChartResult['karakas']['scheme'], string>>> = {
  sevenNoPitri: `${bphsVerse('32.1–2')} takes the kārakas from the seven grahas, the Sun to Saturn; leaving out the Pitṛkāraka in particular is attributed to B. V. Raman, Studies in Jaimini Astrology, pp. 6–9, by secondary sources only.`,
  sevenMatruPutraSame: `${bphsVerse('32.13–17')} says that some take the Mātṛ and Putra kārakas as one; reading that as a seven-kāraka scheme is an interpretation.`,
}

/**
 * The Unverified title of the kāraka scheme (W6, the shared tooltip grammar), where the engine raises its
 * `UNVERIFIED_RULE` warning on it: the one whose source is jaimini-misc §6.1 (`jaiminiSettingWarnings`: the two
 * seven-kāraka schemes). The reason in words with its published sources (KARAKA_SCHEME_WHY; a scheme it has no words
 * for, that the engine flags it). Null where the engine raises none.
 */
export function karakaSchemeUnverified(warnings: readonly ChartResult['warnings'][number][], scheme: ChartResult['karakas']['scheme']): string | null {
  const w = warnings.find((x) => x.code === 'UNVERIFIED_RULE' && x.source.startsWith('jaimini-misc §6.1'))
  return w ? `Unverified: ${KARAKA_SCHEME_WHY[scheme] ?? 'the engine flags this kāraka scheme unverified.'}` : null
}

/**
 * The angle rule a kāraka's advancement is written in (IN-karaka §2): the display's, but a tied role's as the engine
 * compares it, truncated to the whole second (jaimini.ts `KARAKA_TIE`, whose message writes it so; under the default
 * tie precision a tie is exact equality, so every rule writes it alike). The holders of one role then read one figure
 * on each of their rows and in the table's one cell, whatever the display's decimals or rounding.
 */
export function karakaFmt(d: Pick<DisplaySettings, 'format'>, tied: boolean): AngleFmt {
  const f = angleFmt(d)
  return tied ? { rounding: 'truncate', decimals: 0, numerals: f.numerals } : f
}

/** How Rāhu's two printed figures relate under an angle rule (`rahuConvention`), written and spoken. */
export interface RahuConvention {
  /** `truncated`, `truncated to 0.1″`, `rounded to the second`. */
  rule: string
  /** `truncated` or `rounded`. */
  verb: string
  /** `sum to 30° or to 1″ less`; rounded, `sum to 30° or differ from it by 1″`. */
  sum: string
  ruleSpoken: string
  sumSpoken: string
}

/**
 * Rāhu's two figures under an angle rule (IN-karaka §2), in its numerals: his advancement is the engine's 30° − d at
 * full precision, then written by the rule, and d is written by it on its own. Truncated to a unit u (1″, 0.1″, 0.01″)
 * the pair sums to 30° − ceil(d) + floor(d): 30°, or u less. Rounded to the second (`splitZodiacal`: half a second
 * added, never past the sign's end) it sums to 30°, but to 1″ more where d is an exact half second (both round up) and
 * to 1″ less where a figure stands within half a second of its sign's end (that one is truncated).
 */
export function rahuConvention(f: AngleFmt): RahuConvention {
  const num = (s: string): string => toNumerals(s, f.numerals)
  if (f.rounding === 'round-sec-keep-sign')
    return { rule: 'rounded to the second', verb: 'rounded', sum: num('sum to 30° or differ from it by 1″'), ruleSpoken: 'rounded to the second', sumSpoken: num('sum to 30 degrees or differ from it by 1 second') }
  const unit = [
    { text: '1″', said: '1 second', rule: '' },
    { text: '0.1″', said: 'a tenth of a second', rule: ' to a tenth of a second' },
    { text: '0.01″', said: 'a hundredth of a second', rule: ' to a hundredth of a second' },
  ][f.decimals]!
  return {
    rule: num(`truncated${f.decimals ? ` to ${unit.text}` : ''}`),
    verb: 'truncated',
    sum: num(`sum to 30° or to ${unit.text} less`),
    ruleSpoken: `truncated${unit.rule}`,
    sumSpoken: num(`sum to 30 degrees or ${unit.said} less`),
  }
}

/** A role left without a graha by a tie (jaimini-misc §6.1): the engine's `KARAKA_TIE` advice, as a row's words. */
export const KARAKA_VACANT_TIE = 'vacant after a tie: use the sthira kāraka'

/**
 * The Pitṛkāraka under the seven-kāraka scheme without it (`jaimini.karaka.scheme = sevenNoPitri`, the setting's own label
 * "Seven, no Pitṛkāraka"): worded as the tie's vacancy beside it, in words (W15: the row's Advanced cell is the empty
 * value, spoken "none", so the word "none" is not written beside it; the setting's "seven", not a figure).
 */
export const KARAKA_VACANT_NO_PITRI = 'vacant: the seven-kāraka scheme has no Pitṛkāraka'

/**
 * The two vacancies in the Kāraka Ladder's Graha column (IN-karaka §2), the words above shortened to the width the
 * ladder has before its plot, in the same order and words (W17). The full wording stands in the companion's row above
 * and in the ladder row's name, not in an SVG title, which would leave its IAST word untagged (DESIGN I8).
 */
export const KARAKA_VACANT_TIE_SHORT = 'vacant: use sthira kāraka'
export const KARAKA_VACANT_NO_PITRI_SHORT = 'vacant: not in this scheme'

/** One row per kāraka in the scheme's order; a tie lists every graha; a vacant role says why, in words (W15). */
export function karakaRows(k: Pick<ChartResult['karakas'], 'assignments' | 'scheme'>): KarakaRow[] {
  const rows: KarakaRow[] = []
  const byKaraka = new Map<KarakaCode, KarakaAssignment[]>()
  for (const a of k.assignments) byKaraka.set(a.karaka, [...(byKaraka.get(a.karaka) ?? []), a])
  for (const [karaka, list] of byKaraka) {
    const planets = list.flatMap((a) => (a.planet ? [a.planet] : []))
    rows.push({ karaka, planets, advancement: list.find((a) => a.advancement !== null)?.advancement ?? null, vacant: planets.length ? null : KARAKA_VACANT_TIE })
    // The seven-kāraka scheme without Pitṛ names no Pitṛkāraka: say so where the eight-kāraka table has it.
    if (karaka === 'MK' && k.scheme === 'sevenNoPitri') rows.push({ karaka: 'PiK', planets: [], advancement: null, vacant: KARAKA_VACANT_NO_PITRI })
  }
  return rows
}

/**
 * How an unknown birth time is marked on a card whose record the engine judges (ruling W14; unknown-time UT-7.2), for
 * the Jaimini records `karakas`, `arudhas` and `argala`. Each shown fact has its own key under the record's
 * (`<record>.<item>`; the items requested from the engine: `karakas.<role>`, `karakas.<P>.advancement`,
 * `karakas.karakamsha`; `arudhas.<K>.A<n>`, `arudhas.<K>.A<n>.lord`, `arudhas.<K>.UL`, `arudhas.<K>.colord.<sign>`;
 * `argala.<R>`, `argala.<R>.<a>/<b>`): where the engine lists any of them, they are its whole judgement, and each fact is
 * marked by its own (`item`). Where it lists only the record's key (`whole`), it has judged the record for the day as
 * a whole: no fact is marked as moving, which the engine has not judged, and none is shown as fixed; the column heads
 * and the facts outside a table take the mark with the words "may change". Nothing on a known time.
 */
export interface RecordMarks {
  /** The record's key is listed and no key of its items: the engine judges it for the day as a whole. */
  readonly whole: boolean
  /** The item's own key (`<record>.<item>`) is listed. */
  item(key: string): boolean
}

export function recordMarks(chart: Pick<ChartResult, 'indeterminate'>, record: 'karakas' | 'arudhas' | 'argala'): RecordMarks {
  const listed = chart.indeterminate ?? []
  const prefix = `${record}.`
  const items = new Set(listed.filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)))
  return { whole: items.size === 0 && listed.includes(record), item: (key) => items.has(key) }
}

/**
 * What the dotted underline means on a card whose values are marked one by one (W14): the marked values are the working
 * chart's and change with the birth time. The plural of planetFacts `VARIES_TITLE`, a marked value's own title. It names
 * the dotted underline, the mark's cue that is not colour, and not the grey: the Aṣṭakavarga grid keeps its ramp's ink
 * under the rule.
 */
export const VARIES_MARKED_VALUES = 'Values with a dotted underline are the working chart’s, and they change with the birth time'

/**
 * The card-head "varies with birth time" tag's title over values marked one by one (W14: the engine decides each, so
 * the unmarked values hold all day), one sentence on the Jaimini, Strength and Aṣṭakavarga views (W17; they had three).
 * A card whose record the engine judges only as a whole says so in its own sentence (`VARIES_MARKED_VALUES` and why
 * its other values may change too).
 */
export const VARIES_MARKED = `The birth time is unknown. ${VARIES_MARKED_VALUES}; the others hold all day.`

/**
 * The card-head tag's title over values the unknown birth time leaves open with no engine day range (R-U): such a value
 * reads "undetermined" in the shared varies mark, never the noon chart's figure (R-K). The Kāraka and Kārakāṃśa cards
 * and the Kāraka Ladder (IN-karaka §7) treat a role alike; a record the engine judges only as a whole keeps `wholeTag`.
 */
export const UNDETERMINED_MARKED = 'The birth time is unknown. Values that read “undetermined” change within the birth day; the others hold all day.'

/**
 * The Cara kāraka and Kārakāṃśa cards' head tag once the engine's day ladder (JA4) has landed (IN-karaka §13.6): each
 * role's holders (in turn, where they change) and advancement (a range) are read over the birth day.
 */
export const KARAKA_DAY_MARKED = 'The birth time is unknown. Each value with a dotted underline gives its range, or its values in turn, over the birth day; the others hold all day.'

/**
 * The Kārakāṃśa card's head tag over its Ātmakāraka and kārakāṃśa lines (IN-karaka §7, §13.6): `KARAKA_DAY_MARKED` and
 * `UNDETERMINED_MARKED` scoped to the two lines, as the card's D9 chart below them dots values with another meaning.
 */
export const KARAKAMSHA_DAY_MARKED = 'The birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, each value with a dotted underline gives its range, or its values in turn, over the birth day; the others hold all day.'
export const KARAKAMSHA_UNDETERMINED_MARKED = 'The birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, values that read “undetermined” change within the birth day; the others hold all day.'

/** What a dotted value of the Kārakāṃśa card's D9 chart means (planetFacts `VARIES_TITLE`, the chart's own titles). */
export const D9_CHART_MARKED = 'In the D9 chart, each value with a dotted underline is the working chart’s, and it changes with the birth time.'

/**
 * The Kārakāṃśa card's head tag title (IN-karaka §13.6): what its kāraka lines' marks mean (`lines`), and where its D9
 * chart dots values too (`d9`), what those mean: one card, two meanings of one mark, each named (W16, W17; review 2 of
 * the S11 wave 3: the tag said every dotted value was a day range or values in turn, over the D9 chart's working values).
 */
export const karakamshaTag = (lines: string, d9: boolean): string => (d9 ? `${lines} ${D9_CHART_MARKED}` : lines)

/**
 * A marked value's own title after its words, under JA4: the range or the holders in turn are the day's, never the
 * working chart's value (IN-karaka §13.6).
 */
export const KARAKA_DAY_TITLE = 'The birth time is unknown: this is its range, or its values in turn, over the birth day.'

/**
 * A kāraka's advancement over the birth day (JA4), truncated to the minute: `20°51′–28°23′`, one figure where the two
 * ends are the same (IN-karaka §13.6). Latin numerals; the caller converts.
 */
export function karakaDayRange(lo: number, hi: number): string {
  const f: AngleFmt = { rounding: 'truncate', decimals: 0, numerals: 'latin' }
  const a = angleText(lo, f, { unit: 'dm' })
  const b = angleText(hi, f, { unit: 'dm' })
  return a === b ? a : `${a}–${b}`
}
