/**
 * The day pañcāṅga view model (DESIGN §5 Today, §4.7 lanes audit; plan-redesign §3.4; docs/spec/redesign/U5.md):
 * name tables and label ladders, interval lookups, the day-scroll and choghaḍiyā layouts and the compact `04:13 +1d`
 * clock. Formatting and lookups over the engine's day record only (D24): nothing here computes an astronomical or
 * calendrical quantity. Text widths come from an injected `measure`, so the layouts are pure and unit-tested.
 */
import { NAKSHATRA_NAMES, PAKSHA_NAMES, POINT_NAMES, YOGA_NAMES, tithiName } from '@shared/constants'
import { formatClock, toNumerals, wallMs, type Numerals, type WallZone } from '@shared/format'
import type { ChoghadiyaSpan, DayPanchanga, KaranaName, Ritu, SunriseDefinition } from '@shared/types'
import { karanaLabel, masaLabel, sanskritMode, yogaLabel, type LabelMode } from './names'
import { nakRingLabel } from './wheel'

// ---------------------------------------------------------------------------------------------------
// Name tables (display labels of the engine's ids; the engine's ids are ASCII)
// ---------------------------------------------------------------------------------------------------

interface Tri {
  iast: string
  devanagari: string
}

/**
 * A Sanskrit proper name in the label mode: Devanagari, else IAST, English mode too (model/names header and
 * `sanskritMode`: English translates only the grahas, the rāśis and the weekdays; every other Sanskrit name has one
 * transliteration in the whole app, so this screen never writes `Chaturthi` beside the Overview's `Caturthī`).
 */
function tri(n: Tri, mode: LabelMode): string {
  return sanskritMode(mode) === 'hi' ? n.devanagari : n.iast
}

/**
 * Choghaḍiyā names (DESIGN §5: Amṛta, Śubha, Lābha · Cala · Roga, Kāla, Udvega), never a schwa-dropped Hindi form
 * (`Amrit`, `Kaal`): U5 QA3. IAST in English mode too (`tri`). The record keys stay the engine's ids.
 */
export const CHOGHADIYA_NAMES: Readonly<Record<ChoghadiyaSpan['name'], Tri>> = {
  Amrit: { iast: 'Amṛta', devanagari: 'अमृत' },
  Shubh: { iast: 'Śubha', devanagari: 'शुभ' },
  Labh: { iast: 'Lābha', devanagari: 'लाभ' },
  Chal: { iast: 'Cala', devanagari: 'चल' },
  Rog: { iast: 'Roga', devanagari: 'रोग' },
  Kaal: { iast: 'Kāla', devanagari: 'काल' },
  Udveg: { iast: 'Udvega', devanagari: 'उद्वेग' },
}

export function choghadiyaName(n: ChoghadiyaSpan['name'], mode: LabelMode): string {
  return tri(CHOGHADIYA_NAMES[n], mode)
}

/**
 * The vāra line's Sanskrit name in the label mode, from the one vāra table (labels.ts `VARA_NAMES` through
 * model/names): IAST (`Śanivāra`) in both Latin modes, as every Sanskrit name (`tri`), Devanagari in hi. The civil
 * weekday (`Saturday`) is the Vāra row's in English.
 */
export function varaLineName(index: number, mode: LabelMode, iast: (i: number) => string, deva: (i: number) => string): string {
  return sanskritMode(mode) === 'hi' ? deva(index) : iast(index)
}

/** Ṛtu names (display §2.4 has none; the engine's ids are ASCII). */
export const RITU_NAMES: Readonly<Record<Ritu, Tri>> = {
  Vasanta: { iast: 'Vasanta', devanagari: 'वसन्त' },
  Grishma: { iast: 'Grīṣma', devanagari: 'ग्रीष्म' },
  Varsha: { iast: 'Varṣā', devanagari: 'वर्षा' },
  Sharad: { iast: 'Śarad', devanagari: 'शरद्' },
  Hemanta: { iast: 'Hemanta', devanagari: 'हेमन्त' },
  Shishira: { iast: 'Śiśira', devanagari: 'शिशिर' },
}

export const AYANA_NAMES: Readonly<Record<'uttarayana' | 'dakshinayana', Tri>> = {
  uttarayana: { iast: 'Uttarāyaṇa', devanagari: 'उत्तरायण' },
  dakshinayana: { iast: 'Dakṣiṇāyana', devanagari: 'दक्षिणायन' },
}

export function rituName(r: Ritu, mode: LabelMode): string {
  return tri(RITU_NAMES[r], mode)
}

export function ayanaName(a: 'uttarayana' | 'dakshinayana', mode: LabelMode): string {
  return tri(AYANA_NAMES[a], mode)
}

/** panchanga §14.3: the system each ṛtu / ayana is reckoned in, in words (the record echoes the setting). */
export const RITU_SYSTEM_WORDS: Readonly<Record<'lunar' | 'solarSidereal' | 'solarTropical', string>> = {
  lunar: 'by lunar month',
  solarSidereal: 'by the sidereal Sun',
  solarTropical: 'by the tropical Sun',
}

/** The boundary that opens each ayana under each system (a lookup: Makara / Karka saṃkrānti, or the solstices). */
export const AYANA_SYSTEM_WORDS: Readonly<Record<'sidereal' | 'tropical', Readonly<Record<'uttarayana' | 'dakshinayana', string>>>> = {
  sidereal: { uttarayana: 'from Makara saṃkrānti', dakshinayana: 'from Karka saṃkrānti' },
  tropical: { uttarayana: 'from the December solstice', dakshinayana: 'from the June solstice' },
}

/**
 * A qualifier in the label mode (U5 QA #2; U5 w2r #6). A Sanskrit term (`kṣaya`,
 * `nakṣatra`, `amānta`, `pakṣa`, `saṃkrānti`) or name (`Kārttikādi`) is IAST in both Latin modes, as the chrome's keys
 * are (DESIGN §2.2; cohesion review 2: the row keyed `Nakṣatra` said `nakshatra`); an English word (`south`) is the same
 * in both. The Devanagari mode follows the app's one policy (cohesion review, U3.md §4): it changes the script of the
 * Sanskrit names and terms only, so a Sanskrit term is Devanagari there (`क्षय`, `चैत्रादि`) and an English word stays
 * English (`south`, `by lunar month`). `lang` is the word's own language: `sa-Deva` for a Sanskrit word in Devanagari,
 * `sa-Latn` in IAST (DESIGN I8), none for English. `en` equals `iast` in every table (model/names `sanskritMode`); it
 * is kept for callers that index a table by mode.
 */
export interface Qual {
  text: string
  lang: string | undefined
}

interface QualTri {
  en: string
  iast: string
  hi: string
  /** A Sanskrit term (lang `sa-Latn` / `sa-Deva`), not an English phrase (whose `hi` rung is the English words). */
  iastSa?: boolean
}

export function qual(q: QualTri, mode: LabelMode): Qual {
  if (mode === 'hi') return { text: q.hi, lang: q.iastSa ? 'sa-Deva' : undefined }
  if (mode === 'iast') return { text: q.iast, lang: q.iastSa ? 'sa-Latn' : undefined }
  return { text: q.en, lang: q.iastSa && q.en === q.iast ? 'sa-Latn' : undefined }
}

/**
 * The language of a Sanskrit word, a term (`kṣaya`) or a proper name (`Caturthī`, `Śravaṇa`), in the label mode (DESIGN
 * I8): IAST `sa-Latn` in both Latin modes, `sa-Deva` in Devanagari (`tri`). A graha, rāśi or weekday name follows `langOf`.
 */
export function termLang(mode: LabelMode): string {
  return mode === 'hi' ? 'sa-Deva' : 'sa-Latn'
}

/** RITU_SYSTEM_WORDS in the label mode: English words, the same in every mode (`qual`). */
export const RITU_SYSTEM_TRI: Readonly<Record<'lunar' | 'solarSidereal' | 'solarTropical', QualTri>> = {
  lunar: { en: RITU_SYSTEM_WORDS.lunar, iast: RITU_SYSTEM_WORDS.lunar, hi: RITU_SYSTEM_WORDS.lunar },
  solarSidereal: { en: RITU_SYSTEM_WORDS.solarSidereal, iast: RITU_SYSTEM_WORDS.solarSidereal, hi: RITU_SYSTEM_WORDS.solarSidereal },
  solarTropical: { en: RITU_SYSTEM_WORDS.solarTropical, iast: RITU_SYSTEM_WORDS.solarTropical, hi: RITU_SYSTEM_WORDS.solarTropical },
}

/** The saṃkrānti that opens each sidereal ayana, a Sanskrit term in both scripts. */
const AYANA_SANKRANTI: Readonly<Record<'uttarayana' | 'dakshinayana', Tri>> = {
  uttarayana: { iast: 'Makara saṃkrānti', devanagari: 'मकर संक्रान्ति' },
  dakshinayana: { iast: 'Karka saṃkrānti', devanagari: 'कर्क संक्रान्ति' },
}

/**
 * AYANA_SYSTEM_WORDS in the label mode, as words with their own language (DESIGN I8): the English `from` and the
 * saṃkrānti, a Sanskrit term in the label mode's script (`from` `Makara saṃkrānti` sa-Latn, `from` `मकर संक्रान्ति`
 * sa-Deva, as the birth pañcāṅga's `ayanaFrom` writes it); the solstices are English words in every mode.
 */
export function ayanaSystemWords(system: 'sidereal' | 'tropical', ayana: 'uttarayana' | 'dakshinayana', mode: LabelMode): Qual[] {
  if (system === 'tropical') return [{ text: AYANA_SYSTEM_WORDS.tropical[ayana], lang: undefined }]
  return [
    { text: 'from', lang: undefined },
    { text: tri(AYANA_SANKRANTI[ayana], mode), lang: termLang(mode) },
  ]
}

/** The Vikrama year's reckonings (panchanga §13.2): from Caitra or from Kārttika. */
export const ERA_WORDS: Readonly<Record<'chaitradi' | 'kartikadi', QualTri>> = {
  chaitradi: { en: 'Caitrādi', iast: 'Caitrādi', hi: 'चैत्रादि', iastSa: true },
  kartikadi: { en: 'Kārttikādi', iast: 'Kārttikādi', hi: 'कार्त्तिकादि', iastSa: true },
}

/** The saṃvatsara's two reckonings (panchanga §13.3, §13.4): English words in every mode. */
export const REGION_WORDS: Readonly<Record<'south' | 'north', QualTri>> = {
  south: { en: 'south', iast: 'south', hi: 'south' },
  north: { en: 'north', iast: 'north', hi: 'north' },
}

/** The limb named by a kṣaya / vṛddhi flag: a term, IAST in both Latin modes (`qual`). */
export const LIMB_WORDS: Readonly<Record<'tithi' | 'nakshatra' | 'yoga', QualTri>> = {
  tithi: { en: 'tithi', iast: 'tithi', hi: 'तिथि', iastSa: true },
  nakshatra: { en: 'nakṣatra', iast: 'nakṣatra', hi: 'नक्षत्र', iastSa: true },
  yoga: { en: 'yoga', iast: 'yoga', hi: 'योग', iastSa: true },
}

/** The month reckonings and the fortnight as the Home calendar line names them (`amānta`, `pakṣa`): terms. */
export const MASA_SYSTEM_WORDS: Readonly<Record<'amanta' | 'purnimanta', QualTri>> = {
  amanta: { en: 'amānta', iast: 'amānta', hi: 'अमान्त', iastSa: true },
  purnimanta: { en: 'pūrṇimānta', iast: 'pūrṇimānta', hi: 'पूर्णिमान्त', iastSa: true },
}
export const PAKSHA_WORD: QualTri = { en: 'pakṣa', iast: 'pakṣa', hi: 'पक्ष', iastSa: true }

/** The Sun's sign change (the Sun-sign chip; DESIGN §5 `saṃkrānti`): a term. */
export const SANKRANTI_WORD: QualTri = { en: 'saṃkrānti', iast: 'saṃkrānti', hi: 'संक्रान्ति', iastSa: true }

/**
 * The tag on the lunation that holds two saṃkrāntis, the kṣaya māsa: the one term `kṣaya` in the label mode's script
 * (`क्षय` in Devanagari), never `kṣaya follows` (ruling C35).
 */
export const KSHAYA_MONTH_WORD: QualTri = { en: 'kṣaya', iast: 'kṣaya', hi: 'क्षय', iastSa: true }

/**
 * The sunrise definition as the header names it (DESIGN §5 Today: `sunrise 06:22 Hindu geometric`); the full label of
 * SUNRISE_FULL goes in the title. Never the stored id.
 */
export const SUNRISE_SHORT: Readonly<Record<SunriseDefinition, string>> = {
  hinduGeometric: 'Hindu geometric',
  discCentreRefracted: 'disc centre, refracted',
  upperLimbRefracted: 'upper limb, refracted',
}

/**
 * The sunrise definition in full (U5 cf2 #18): the head's short name, then what it means, so the head (`sunrise 06:22
 * Hindu geometric`, this in its title) and the foot (`Sunrise: Hindu geometric (disc centre, no refraction)`) share the
 * key term. The settings' own label (SUNRISE_DEFINITION_LABELS) reads `Hindu (disc centre, no refraction)`.
 */
export const SUNRISE_FULL: Readonly<Record<SunriseDefinition, string>> = {
  hinduGeometric: 'Hindu geometric (disc centre, no refraction)',
  discCentreRefracted: 'Disc centre, refracted',
  upperLimbRefracted: 'Upper limb, refracted',
}

/**
 * The vāra line's sunrise item (`sunrise` · `Hindu geometric`): English words in every label mode (cohesion review, the
 * U3 policy: the Devanagari mode changes the script of Sanskrit names and terms, never an English word).
 */
export function sunriseWords(def: SunriseDefinition): { word: string; definition: string } {
  return { word: 'sunrise', definition: SUNRISE_SHORT[def] }
}

/** A label without its parenthetical gloss: `Viṣṭi (Bhadrā)` → `Viṣṭi`. */
export function stripGloss(s: string): string {
  return s.replace(/\s*\([^)]*\)\s*$/, '')
}

const graphemes = (s: string): string[] => {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((g) => g.segment)
  return Array.from(s)
}

/** DESIGN §4.7 rule 7: the short rung of a lane label, the first three letters and `.` when the name is longer than five. */
export function abbrevName(s: string): string {
  const g = graphemes(s)
  return g.length <= 5 ? s : `${g.slice(0, 3).join('')}.`
}

const isDeva = (s: string): boolean => /[\u0900-\u097F]/.test(s)

/**
 * A lane label's rungs, longest first (DESIGN §4.7 rule 7; U5 QA #5). Latin script: the name, the first three letters
 * and `.` (names over five letters), then the first two and `.`. Devanagari, whose akṣaras are wide (`चतुष्पद` is four
 * akṣaras): the name, the first two akṣaras and `.`, then the first and `.`. A rung equal to the one before is dropped.
 */
export function labelRungs(s: string): string[] {
  const g = graphemes(s)
  const cut = (n: number): string => (g.length > n ? `${g.slice(0, n).join('')}.` : s)
  const out = isDeva(s) ? [s, cut(2), cut(1)] : [s, abbrevName(s), cut(2)]
  return out.filter((x, k) => out.indexOf(x) === k)
}

/** Every graha and Lagna code in both scripts (`Su`, `सू`, `गु`, `बृ`): no lane abbreviation may read as one. */
const POINT_CODES: ReadonlySet<string> = new Set([...Object.values(POINT_NAMES).flatMap((n) => [n.abbrEn, n.abbrHi]), 'बृ'])

/**
 * The lane rungs of every name in one table (U5 QA2 #14): `labelRungs`, less any short rung that two names of the
 * table share (`Vya.` for both Vyāghāta and Vyatīpāta, `Si.` for Siddhi and Siddha) or that reads as a graha's code
 * (`Su.` for Sukarmā, beside the Horā lane's `Su`). The full name always stays.
 */
export function tableRungs(names: readonly string[]): string[][] {
  const all = names.map(labelRungs)
  const count = new Map<string, number>()
  for (const rs of all) for (const r of new Set(rs.slice(1))) count.set(r, (count.get(r) ?? 0) + 1)
  return all.map((rs) => [rs[0] as string, ...rs.slice(1).filter((r) => count.get(r) === 1 && !POINT_CODES.has(r.replace(/\.$/, '')))])
}

const KARANA_IDS: readonly KaranaName[] = ['Kimstughna', 'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti', 'Shakuni', 'Chatushpada', 'Naga']
const rungCache = new Map<string, string[][]>()
const cachedRungs = (key: string, names: () => string[]): string[][] => {
  let v = rungCache.get(key)
  if (!v) {
    v = tableRungs(names())
    rungCache.set(key, v)
  }
  return v
}

/** A yoga's lane rungs in the label mode: distinct across the 27 and never a graha's code (`tableRungs`). */
export function yogaRungs(index0: number, mode: LabelMode): string[] {
  return cachedRungs(`yoga|${mode}`, () => YOGA_NAMES.map((_, i) => yogaLabel(i, mode)))[index0] ?? [yogaLabel(index0, mode)]
}

/** A karaṇa's lane rungs in the label mode (the name without its gloss), distinct across the eleven. */
export function karanaRungs(name: KaranaName, mode: LabelMode): string[] {
  return cachedRungs(`karana|${mode}`, () => KARANA_IDS.map((k) => karanaParts(k, mode).name))[KARANA_IDS.indexOf(name)] ?? [karanaParts(name, mode).name]
}

/**
 * A nakṣatra's lane rungs (U5 QA2 #14, QA3): the name, then the wheel's ring label in the same mode (`nakRingLabel`:
 * `UPha`, `UĀṣā`, `UBhā`; never the ambiguous `Utt.`), and nothing shorter, so a nakṣatra is spelled one way on the
 * ring and in the lane and the full way in the tables: two spellings in all, never a third stub (`UB.`). A sunrise-edge
 * segment too narrow for the ring label stays unlabelled (named in its title and the limb list; `layoutDayScroll`).
 */
export function nakshatraRungs(index0: number, mode: LabelMode): string[] {
  const out = [nakshatraLabel(index0, mode), nakRingLabel(index0, mode)]
  return out.filter((x, k) => out.indexOf(x) === k)
}

export function nakshatraLabel(index0: number, mode: LabelMode): string {
  const n = NAKSHATRA_NAMES[index0]
  if (!n) return '?'
  return sanskritMode(mode) === 'hi' ? n.devanagari : n.iast
}

export function nakshatraDeva(index0: number): string {
  return NAKSHATRA_NAMES[index0]?.devanagari ?? '?'
}

export function yogaDeva(index0: number): string {
  return YOGA_NAMES[index0]?.devanagari ?? '?'
}

/** The tithi's own name without its pakṣa (`Caturdaśī`), 1..30, in the label mode. */
export function tithiOwnName(tithi1: number, mode: LabelMode): string {
  const n = tithiName(tithi1)
  return sanskritMode(mode) === 'hi' ? n.devanagari : n.iast
}

/**
 * The tithi lane's ladder (DESIGN §4.7 rule 7): `Kṛṣṇa 14 Caturdaśī` → `Kṛṣṇa 14`; Pūrṇimā → `Pūr.`, Amāvāsyā → `Amā`.
 * The pakṣa is spelled as the limb list spells it (`pakshaName`), never cut to two letters (cohesion review: `Śu 12`
 * stood over the Horā lane's `Su`, the Sun, and `शु` is Śukra's code in the Devanagari mode).
 */
export function tithiLaneLabels(tithi1: number, mode: LabelMode, numerals: Numerals = 'latin'): { full: string; short: string } {
  if (tithi1 === 15 || tithi1 === 30) {
    const full = tithiOwnName(tithi1, mode)
    const short = mode === 'hi' ? abbrevName(full) : tithi1 === 30 ? 'Amā' : 'Pūr.'
    return { full, short }
  }
  const pk = pakshaName(tithi1 <= 15 ? 'shukla' : 'krishna', mode)
  const n = toNumerals(String(((tithi1 - 1) % 15) + 1), numerals)
  return { full: `${pk} ${n} ${tithiOwnName(tithi1, mode)}`, short: `${pk} ${n}` }
}

export function pakshaName(p: 'shukla' | 'krishna', mode: LabelMode): string {
  return sanskritMode(mode) === 'hi' ? PAKSHA_NAMES[p].devanagari : PAKSHA_NAMES[p].iast
}

/** Karaṇa label without the `(Bhadrā)` gloss, and whether it is Viṣṭi (Bhadrā: the label table's own gloss). */
export function karanaParts(name: KaranaName, mode: LabelMode): { name: string; bhadra: boolean } {
  return { name: stripGloss(karanaLabel(name, mode)), bhadra: name === 'Vishti' }
}

/**
 * The limb list's connectives (cohesion review; the U3 policy, U3.md §4): English words in every label mode, as the
 * birth pañcāṅga, the Graha inspector and the period inspector write them (`lord`, `until`; no Hindi connective in the
 * app), so the Devanagari mode changes only the script of the Sanskrit names and terms beside them. The two Sanskrit
 * terms among them, `pāda` and `vāra`, follow the label mode's script (`पाद`, `वार`) and take `termLang`.
 */
export interface Connectives {
  then: string
  lord: string
  atSunrise: string
  since: string
  until: string
  ended: string
  now: string
  /** A window's nakṣatra (`in Revatī`). */
  in: string
  /** The current horā's place in the day (`11 of 24`). */
  of: string
  /** The nakṣatra's quarter, a Sanskrit term (`pāda`, `पाद`). */
  pada: string
  /** The weekday, a Sanskrit term (`vāra lord`, `वार lord`). */
  vara: string
  /** The two terms' language (`termLang`). */
  termLang: string
}
const ENGLISH_CONNECTIVES = { then: 'then', lord: 'lord', atSunrise: 'at sunrise', since: 'since', until: 'until', ended: 'ended', now: 'now', in: 'in', of: 'of' } as const
export function connectivesOf(mode: LabelMode): Connectives {
  return mode === 'hi' ? { ...ENGLISH_CONNECTIVES, pada: 'पाद', vara: 'वार', termLang: termLang(mode) } : { ...ENGLISH_CONNECTIVES, pada: 'pāda', vara: 'vāra', termLang: termLang(mode) }
}

export const BHADRA_WORD: Readonly<Record<LabelMode, string>> = { iast: 'Bhadrā', en: 'Bhadrā', hi: 'भद्रा' }
/** The limb flags: terms, IAST in both Latin modes (`termLang`), as the chrome writes them (DESIGN §2.2). */
export const KSHAYA_WORD: Readonly<Record<LabelMode, string>> = { iast: 'Kṣaya', en: 'Kṣaya', hi: 'क्षय' }
export const VRDDHI_WORD: Readonly<Record<LabelMode, string>> = { iast: 'Vṛddhi', en: 'Vṛddhi', hi: 'वृद्धि' }
/** The month flags of the calendar lines, lower case as the prototype writes them (`adhika`, `kṣaya`). */
export const ADHIKA_WORD: Readonly<Record<LabelMode, string>> = { iast: 'adhika', en: 'adhika', hi: 'अधिक' }

/**
 * The language tag of a name that follows the label mode, a graha, rāśi or weekday (`sa-Deva`, `sa-Latn`; none for the
 * English `Moon`, `Aquarius`, `Saturday`), as model/names `langOf` gives it (DESIGN I8). A Sanskrit term or proper name
 * takes `termLang`.
 */
export function langOf(mode: LabelMode): string | undefined {
  return mode === 'hi' ? 'sa-Deva' : mode === 'iast' ? 'sa-Latn' : undefined
}

/** One sentence for each month flag, shared by the Pañcāṅga view and Home (panchanga §12.2). */
export const ADHIKA_TITLE = 'An intercalary month: no saṃkrānti falls in it (adhika māsa)'
/**
 * The kṣaya-month tag's title (ruling C35), one sentence everywhere: `name` is the kept month (the engine's
 * `masa.amanta.name` / `CalendarMonth.name`) and the dropped one the month after it, named in IAST in every label mode.
 */
export const kshayaMonthTitle = (name: number): string =>
  `Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name ${masaLabel((name + 1) % 12, false, 'iast')} is dropped from the year (almanacs differ in which name they drop).`

/** A limb whose sunrise status the record flags (panchanga §9.3). */
export type FlagLimb = 'tithi' | 'nakshatra' | 'yoga'

export interface DayFlag {
  kind: 'kshaya' | 'vriddhi'
  limb: FlagLimb
  /** The entry's position in the record's list for the limb (`p.tithi[at]`, …). */
  at: number
}

/**
 * The day's kṣaya and vṛddhi elements, read from the record (panchanga §9.3): every list entry the engine marks
 * `kshaya` (it holds no sunrise), and the udaya tithi / nakṣatra / yoga when the record says it also holds the next
 * sunrise (`tithiVriddhi`, `nakshatraVriddhi`, `yogaVriddhi`; IR-PA §4). Limb order, then time order. Karaṇas are left
 * out: a kṣaya karaṇa is an ordinary event (most days have one), so it is tagged in the limb list only.
 */
export function dayFlags(p: Pick<DayPanchanga, 'tithi' | 'nakshatra' | 'yoga' | 'tithiVriddhi' | 'nakshatraVriddhi' | 'yogaVriddhi'>): DayFlag[] {
  const out: DayFlag[] = []
  const lists: [FlagLimb, readonly { kshaya: boolean }[], boolean][] = [
    ['tithi', p.tithi, p.tithiVriddhi],
    ['nakshatra', p.nakshatra, p.nakshatraVriddhi],
    ['yoga', p.yoga, p.yogaVriddhi],
  ]
  for (const [limb, list, vriddhi] of lists) {
    if (vriddhi && list.length) out.push({ kind: 'vriddhi', limb, at: 0 })
    list.forEach((e, at) => {
      if (e.kshaya) out.push({ kind: 'kshaya', limb, at })
    })
  }
  return out
}

const NEAR_LIMB: Readonly<Record<string, string>> = {
  tithi: 'tithi',
  nakshatra: 'nakṣatra',
  yoga: 'yoga',
  karana: 'karaṇa',
  moonRashi: 'Moon sign',
  sunRashi: 'Sun sign',
}

/** `a`, `a and b`, `a, b and c`. */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`
}

/**
 * The record's near-boundary flags (panchanga §9.4, §12.2: `<limb>:sunrise`, `<limb>:nextSunrise`, `masa`) in words,
 * one sentence per kind. An id the table does not know is left out rather than shown raw.
 */
export function nearBoundaryWords(list: readonly string[], seconds: number): string[] {
  const at: Record<'sunrise' | 'nextSunrise', string[]> = { sunrise: [], nextSunrise: [] }
  let masa = false
  for (const id of list) {
    if (id === 'masa') {
      masa = true
      continue
    }
    const [limb, when] = id.split(':')
    const name = limb ? NEAR_LIMB[limb] : undefined
    if (name && (when === 'sunrise' || when === 'nextSunrise') && !at[when].includes(name)) at[when].push(name)
  }
  const s = `${toNumerals(String(seconds), 'latin')} s`
  const out: string[] = []
  const subject = (names: string[]): string => `The ${listWords(names)} ${names.length > 1 ? 'change' : 'changes'}`
  if (at.sunrise.length) out.push(`${subject(at.sunrise)} within ${s} of sunrise: under another sunrise definition the day may begin with the other one.`)
  if (at.nextSunrise.length) out.push(`${subject(at.nextSunrise)} within ${s} of the next sunrise: ${at.nextSunrise.length > 1 ? 'their' : 'its'} kṣaya or vṛddhi status may differ under another sunrise definition.`)
  if (masa) out.push('A saṃkrānti falls within a minute of the new moon: the month’s name, or whether it is adhika, may differ with the ephemeris or the ayanāṃśa.')
  return out
}

/** A digit in either numeral set a note can be shown in (display §4.4: Latin or Devanagari). */
const DIG = '[0-9\u0966-\u096F]'

/**
 * A space inside a data run: the ordinary space, or the no-break space (U+00A0) the engine writes between a figure and
 * its unit (astro-core §1.4.8; src/shared/astro/sensitivity `spanText` and `uncertaintySpanText`, and the renderer's
 * `uncertaintyText`, `±5 min`). Either may stand in either place, so a run is kept whole however it was joined.
 */
const SP = '[ \u00a0]'

/**
 * A data run inside a note's prose that a line never breaks (U5 f1 item 3: at 1x the callouts broke `1992-01-` / `08`,
 * `D10 3 min` / `50 s after`): a duration with its units and its `after` / `before` (`±5 min`, `D9 22 s after`,
 * `D10 4 min 19 s before`, `under 1 s before`), a date (`1992-01-08`), a clock time with its offset
 * (`12:00:00 (UTC+05:30)`, and a local mean time offset to the second, `(UTC−04:56:02)`, the engine's
 * `formatUtcOffset`), in Latin or Devanagari figures. A figure and its unit, and the parts of a run, are joined by an
 * ordinary or a no-break space (`SP`; U5 q3: the engine binds each figure to its unit with U+00A0, which the plain-space
 * pattern never matched, so Compare's card notes broke `D10` / `4 min 19 s before`). A count before a word (`2 signs`)
 * is prose and may wrap.
 */
export const KEEP_RUN = new RegExp(
  String.raw`((?:D${DIG}+${SP})?(?:under${SP})?±?${DIG}+${SP}(?:h|min|s)\b(?:${SP}${DIG}+${SP}(?:min|s)\b)*(?:${SP}(?:after|before)\b)?|${DIG}{4}-${DIG}{2}-${DIG}{2}|${DIG}{1,2}:${DIG}{2}(?::${DIG}{2})?(?:${SP}\(UTC[+−-]${DIG}{2}:${DIG}{2}(?::${DIG}{2})?\))?)`,
)

/** A piece of a note: prose, or a data run kept on one line (`KEEP_RUN`). */
export interface NoteRun {
  text: string
  keep: boolean
}

/** A note split into prose and its data runs (`KEEP_RUN`), in order; the runs joined give the note back. */
export function noteRuns(text: string): NoteRun[] {
  const out: NoteRun[] = []
  // `split` with a capturing group alternates prose (even) and the captured runs (odd).
  text.split(KEEP_RUN).forEach((s, i) => {
    if (s !== '') out.push({ text: s, keep: i % 2 === 1 })
  })
  return out
}

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const

/** A small count in words (`eight`), a larger one in figures. */
export function countWord(n: number): string {
  return COUNT_WORDS[n] ?? String(n)
}

/**
 * The note of a day-and-night cell strip from the record's own counts (U5 f1 item 2): `eight of the day, eight of the
 * night`; on a day without its next sunrise (panchanga §15.0.2: the night half is not computed) `eight of the day`.
 */
export function halvesNote(day: number, night: number, sep: ', ' | ' and ' = ', '): string {
  const parts: string[] = []
  if (day > 0) parts.push(`${countWord(day)} of the day`)
  if (night > 0) parts.push(`${countWord(night)} of the night`)
  return parts.join(sep)
}

/**
 * The sunrise that falls during the record's date on its clock but is not the date's own (panchanga §15.0.5, astro-core
 * §6.4.1; the record's `SUNRISE_POLAR` `data.clockSunrise` and `clockSunriseKind`), or null: kind (a) `startsNextDay`
 * begins the next date's Vedic day, kind (b) `beforeLocalMeanMidnight` falls before local mean midnight. A lookup of the
 * engine's data, so no screen says the Sun does not rise on a date it rises (Vorkuta 2020-07-07, 23:04 MSK).
 */
export function clockSunriseOf(p: Pick<DayPanchanga, 'warnings'>): { at: number; kind: 'startsNextDay' | 'beforeLocalMeanMidnight' } | null {
  for (const w of p.warnings) {
    if (w.code !== 'SUNRISE_POLAR') continue
    const at = w.data?.['clockSunrise']
    const kind = w.data?.['clockSunriseKind']
    if (typeof at === 'number' && (kind === 'startsNextDay' || kind === 'beforeLocalMeanMidnight')) return { at, kind }
  }
  return null
}

// ---------------------------------------------------------------------------------------------------
// Interval lookups
// ---------------------------------------------------------------------------------------------------

export interface Interval {
  start: number
  end: number
}

/** Index of the span holding `t` (start ≤ t < end), or −1. */
export function spanAt(list: readonly Interval[], t: number): number {
  for (let i = 0; i < list.length; i++) {
    const s = list[i] as Interval
    if (s.start <= t && t < s.end) return i
  }
  return -1
}

/**
 * The element of a day list to show as "the" element: the one holding `now` when the day holds it, else the one at
 * sunrise (the udaya element, the list's first entry).
 */
export function currentOf<T extends Interval>(list: readonly T[], now: number | null): { item: T; index: number } | null {
  if (!list.length) return null
  const i = now === null ? -1 : spanAt(list, now)
  const index = i >= 0 ? i : 0
  return { item: list[index] as T, index }
}

/** `n − 1`'s end when the list has it (the previous element's end is this one's start, as the engine lists them). */
export function previousEnd(list: readonly { end: number }[], index: number): number | null {
  return index > 0 ? (list[index - 1]?.end ?? null) : null
}

// ---------------------------------------------------------------------------------------------------
// Clock and duration text
// ---------------------------------------------------------------------------------------------------

export interface ClockOpts {
  clock: '24h' | '12h'
  numerals: Numerals
  pastMidnight: 'next-day-date' | 'extended-24h'
}

/** Civil "YYYY-MM-DD" → day number since 1970-01-01. */
export function dayNumberOf(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) throw new RangeError(`bad civil date ${date}`)
  const d = new Date(Date.UTC(2000, Number(m[2]) - 1, Number(m[3])))
  d.setUTCFullYear(Number(m[1]))
  return Math.floor(d.getTime() / 86_400_000)
}

/**
 * DESIGN §5 Today: a time on the day's own clock, `04:13` with `+1d` when it falls on a later civil date than `day`
 * (`−1d` before it); `extended-24h` reads `28:13` with no suffix. The caller puts the full date and zone in `title`.
 */
export function dayClock(jd: number, zone: WallZone, day: string, o: ClockOpts): { time: string; plus: string | null } {
  const w = wallMs(jd, zone)
  const D = Math.floor(w / 86_400_000)
  const t = w - D * 86_400_000
  const hour = Math.floor(t / 3_600_000)
  const minute = Math.floor((t - hour * 3_600_000) / 60_000)
  const diff = D - dayNumberOf(day)
  if (diff > 0 && o.pastMidnight === 'extended-24h' && o.clock === '24h') {
    return { time: toNumerals(`${String(hour + 24 * diff).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, o.numerals), plus: null }
  }
  const time = formatClock({ hour, minute, second: 0 }, { clock: o.clock, numerals: o.numerals })
  return { time, plus: diff === 0 ? null : toNumerals(`${diff > 0 ? '+' : '−'}${Math.abs(diff)}d`, o.numerals) }
}

/** The months' English names (the long civil date and the before-sunrise note). */
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const

/** The record's sunrise and next sunrise (what bounds a Vedic day). */
type DaySunEdges = { sun: Pick<DayPanchanga['sun'], 'sunrise' | 'nextSunrise'> }

/**
 * The date's own sunrise on the record of panchanga §15.14's second branch, or null: the record of an instant after the
 * date's local mean midnight and before that sunrise, in no Vedic day (its `SUNRISE_POLAR` `data.dateSunrise`). A lookup
 * of the engine's data: at Tromsø on 2027-01-19 at 09:00 CET the instant's record is the 19th's without a sunrise, its
 * window from local mean midnight (23:44:10 CET on the 18th), and the date's sunrise is 11:44:43.
 */
export function dateSunriseOf(p: Pick<DayPanchanga, 'warnings'>): number | null {
  for (const w of p.warnings) {
    if (w.code !== 'SUNRISE_POLAR') continue
    const at = w.data?.['dateSunrise']
    if (typeof at === 'number') return at
  }
  return null
}

/**
 * Where a record is the day holding an instant (panchanga §15.14, §15.0.3): its window W, the engine's `window` on every
 * record ([sunrise, next sunrise) on an ordinary day; [sunrise, sunrise + 1 d) without a next sunrise; local mean midnight
 * to local mean midnight on a date with no sunrise of its own), ended at the date's own sunrise on §15.14's second-branch
 * record (`dateSunriseOf`): from that sunrise on, the instant's record is the date's own, with its vāra and its day
 * divisions (§15.14: it deep-equals `dayPanchangaFull(date)` from the sunrise). Read from the record, never derived.
 */
export function dayTenure(p: Pick<DayPanchanga, 'window' | 'warnings'>): Interval {
  const sr = dateSunriseOf(p)
  return sr !== null && sr < p.window.end ? { start: p.window.start, end: Math.max(p.window.start, sr) } : p.window
}

/** Whether a span holds `t` (start ≤ t < end; panchanga §15.0.3, §15.15 INV-P14). */
export function windowHolds(w: Interval | null, t: number): boolean {
  return w !== null && w.start <= t && t < w.end
}

/** Whether the record is the day holding `t` (`dayTenure`): only then is anything on it marked now. */
export function dayHolds(p: Pick<DayPanchanga, 'window' | 'warnings'>, t: number): boolean {
  return windowHolds(dayTenure(p), t)
}

/**
 * The request key of a Today surface at `t` (U5.md "The day holding now"; panchanga §15.14: the day request with the
 * instant returns the record whose window holds it, whatever date it is named for, so the engine decides the day and the
 * renderer never re-derives it). `last` is the record last answered for this place and these settings: while it holds
 * `t` (`dayHolds`) it stands and nothing is asked (`held`); once it does not, one request for the instant, keyed on that
 * record and the side `t` lies, so the key moves exactly when the day turns, and stays put while that request is in
 * flight or after it fails (a failure is retried by the user, not each minute); `first` before any record.
 */
export function todayKey(last: Pick<DayPanchanga, 'date' | 'window' | 'warnings'> | null, t: number): { key: string; held: boolean } {
  if (last === null) return { key: 'first', held: false }
  const w = dayTenure(last)
  const id = `${last.date}@${w.start}`
  if (windowHolds(w, t)) return { key: `day ${id}`, held: true }
  return { key: `${t < w.start ? 'before' : 'after'} ${id}`, held: false }
}

/**
 * Now's civil date ("YYYY-MM-DD") when the record's day holds now (`now` not null) and now falls on another civil date
 * than the record's (cohesion review: Today and Pañcāṅga named the Vedic day's date beside the time bar's and Transit's
 * civil date with no word): before sunrise the Vedic day shown began on the civil date before now's; on a date with no
 * sunrise of its own the day runs from local mean midnight, which can fall on either side of the clock's midnight. Null
 * otherwise. A calendar lookup on the day's clock (D24).
 */
export function civilDateOffDay(recordDate: string, now: number | null, zone: WallZone): string | null {
  if (now === null) return null
  const D = Math.floor(wallMs(now, zone) / 86_400_000)
  if (D === dayNumberOf(recordDate)) return null
  const t = new Date(D * 86_400_000)
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`
}

/** `9 December`, with its year when `other` is in another year (`1 January 2027` beside 31 December 2026). */
function dayMonthText(date: string, other: string, numerals: Numerals): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return date
  const year = m[1] !== other.slice(0, 4) ? ` ${toNumerals(String(Number(m[1])), numerals)}` : ''
  return `${toNumerals(String(Number(m[3])), numerals)} ${MONTH_NAMES[Number(m[2]) - 1] ?? ''}${year}`
}

/**
 * The note on a day shown beside another civil date (`civilDateOffDay`): `Before sunrise on 9 December: the Vedic day
 * of 8 December`. Both dates, so the heading (the day's date) and the time bar's Now chip (the civil date) are both
 * accounted for, in the words the chart header uses for a birth ("before sunrise"). The event is the one that bounds the
 * day on now's side: its next sunrise when now's date is the later (`Before`), its own sunrise when it is the earlier
 * (`After`: a Vedic day that began before the clock's midnight, panchanga §15.14); without that sunrise, local mean
 * midnight (§15.0.3), and the day is the date's day, not a Vedic day (`After local mean midnight on 19 December: the
 * day of 20 December`, Tromsø 23:50).
 */
export function dayShiftText(p: DaySunEdges & { date: string }, civil: string, numerals: Numerals): string {
  const before = civil > p.date
  const bySunrise = (before ? p.sun.nextSunrise : p.sun.sunrise) !== null
  const event = bySunrise ? 'sunrise' : 'local mean midnight'
  return `${before ? 'Before' : 'After'} ${event} on ${dayMonthText(civil, p.date, numerals)}: the ${bySunrise ? 'Vedic day' : 'day'} of ${dayMonthText(p.date, civil, numerals)}`
}

/**
 * The line under the vāra line of a Today surface, or null: `dayShiftText` while the day holds now (`now` not null) on
 * another civil date than its own. Nothing else: where no Vedic day is running (panchanga §15.14's second branch) the
 * record shown is the instant's, which holds now, and the engine's own `SUNRISE_POLAR` message says so (W4).
 */
export function dayNoteText(p: DaySunEdges & { date: string }, now: number | null, zone: WallZone, numerals: Numerals): string | null {
  if (now === null) return null
  const civil = civilDateOffDay(p.date, now, zone)
  return civil === null ? null : dayShiftText(p, civil, numerals)
}

/** A time on the day's clock as `dayClock` gives it. */
export interface DayClockText {
  time: string
  plus: string | null
}

/**
 * How a span on the day's clock is written (U5 cf2 #17, U5 f4): `05:10–06:58`; each end carries its own day offset, as
 * every time on the day's clock does (`At`), so a span on the next date reads `05:59 +1d – 07:47 +1d` and one that
 * crosses midnight `23:35 – 00:26 +1d`. An offset written once for both ends (`05:59 – 07:47 +1d`) read as the second
 * form, a 26-hour span from 05:59 today. Whenever an offset is written the range dash is spaced (`19:00 −1d – 06:32`),
 * so the offset's minus sign never butts against the dash and reads as `19:00 - 1d - 06:32`.
 */
export function spanDash(a: DayClockText, b: DayClockText): string {
  return a.plus !== null || b.plus !== null ? ' – ' : '–'
}

/** A span on the day's clock as text (titles, the strips): `spanDash`'s grammar. */
export function spanText(a: DayClockText, b: DayClockText): string {
  const end = (x: DayClockText): string => (x.plus ? `${x.time} ${x.plus}` : x.time)
  return `${end(a)}${spanDash(a, b)}${end(b)}`
}

/** `11h 15m`, `11h 05m` (truncated to the minute; minutes padded once hours are shown) for a span in days. */
export function durationHm(days: number, numerals: Numerals = 'latin'): string {
  // To the millisecond first: a difference of two JDs near 2.46e6 carries up to ~80 µs of float residue.
  const m = Math.floor(Math.round(days * 86_400_000) / 60_000)
  const h = Math.floor(m / 60)
  return toNumerals(h > 0 ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`, numerals)
}

/** `11h 15m 31s`: an exact span (truncated to the second), for the title of a duration shown to the minute. */
export function durationHms(days: number, numerals: Numerals = 'latin'): string {
  const t = Math.floor(Math.round(days * 86_400_000) / 1000)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  return toNumerals(`${h}h ${String(m).padStart(2, '0')}m ${String(t % 60).padStart(2, '0')}s`, numerals)
}

/**
 * A day or night length (Dinamāna, Rātrimāna) as the face shows it (U5 q3, superseding cf2 #19): the true span between
 * the two instants, truncated to the minute as every time on the screen is (DESIGN §5 Today: sunrise 06:22, sunset
 * 17:38, `day 11h 15m`), never the difference of the two minutes shown, which overstates it by a minute whenever the
 * second end's seconds are fewer (06:22:52 → 17:38:23 is 11h 15m 31s, not 11h 16m). A practitioner divides this span
 * into muhūrtas and ghaṭīs, so the face must be the span itself. The exact span, to the second, goes in the title.
 */
export function spanLength(a: number, b: number, numerals: Numerals, what: string): { text: string; title: string } {
  return { text: durationHm(b - a, numerals), title: `${what}: ${durationHms(b - a, numerals)} (each time is shown truncated to its minute)` }
}

/**
 * Whole wall-clock hours strictly inside (t0, t1) on `zone`, as instants with their hour of day. Each candidate wall
 * hour is mapped back with the offset at its own instant (two passes), so a DST change mid-day neither drops nor
 * repeats a tick; ticks are strictly increasing.
 */
export function hourTicks(t0: number, t1: number, zone: WallZone): { jd: number; hour: number }[] {
  const H = 3_600_000
  const out: { jd: number; hour: number }[] = []
  const toJd = (ms: number): number => ms / 86_400_000 + 2440587.5
  const offAt = (jd: number): number => wallMs(jd, zone) - Math.round((jd - 2440587.5) * 86_400_000)
  let wall = Math.floor(wallMs(t0, zone) / H) * H + H
  const endWall = wallMs(t1, zone) + 2 * H
  for (let guard = 0; wall < endWall && guard < 60; guard++, wall += H) {
    let jd = toJd(wall - offAt(t0))
    jd = toJd(wall - offAt(jd))
    jd = toJd(wall - offAt(jd))
    if (!(jd > t0 && jd < t1)) continue
    if (wallMs(jd, zone) !== wall) continue // a wall hour that does not exist (DST gap)
    const prev = out[out.length - 1]
    if (prev && jd <= prev.jd) continue
    out.push({ jd, hour: Math.floor((((wall % 86_400_000) + 86_400_000) % 86_400_000) / H) })
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Day scroll layout (DESIGN §5 Today, §4.7; prototype renderDayScroll)
// ---------------------------------------------------------------------------------------------------

export type Measure = (text: string, px: number, weight: 400 | 500 | 600) => number

export interface ScrollSeg extends Interval {
  full: string
  short: string
  /** Shorter rungs still, tried after `short` (a stub of a few px takes `क.`). */
  more?: readonly string[]
  /** `Bhadrā` / `Kṣaya` chip (the limb list's word and casing), or null. */
  tag: string | null
  title: string
}

export interface ScrollLaneIn {
  name: string
  segs: readonly ScrollSeg[]
}

export interface ScrollBlockIn extends Interval {
  text: string
  /** A shorter text tried inside the block first (favour: `Abh` inside, else `Abhijit` to its right). */
  inner?: string
  /**
   * The Avoid lane's shorter initials, tried in order where a block of the lane cannot hold `text` with 2 px either
   * side (`Rk` → `R`; `layoutDayScroll` picks one rung for the whole lane).
   */
  more?: readonly string[]
  title: string
}

export interface DayScrollIn {
  width: number
  /** Sunrise and next sunrise: the axis. */
  t0: number
  t1: number
  sunset: number | null
  /** Now when the day holds it, else null (no now line, no current or past segments). */
  now: number | null
  ticks: readonly { jd: number; hour: number }[]
  /** HH:MM on the day's clock. */
  clock: (jd: number) => string
  /** Hour labels (`15`, `00`) in the active numerals. */
  hourText: (h: number) => string
  lanes: readonly ScrollLaneIn[]
  /** The avoid lane's hatched blocks (initials inside), or null for no lane. */
  avoid: readonly ScrollBlockIn[] | null
  /** The favour lane's outlined blocks (labelled inside when the short text fits, else to the right), or null. */
  favour: readonly ScrollBlockIn[] | null
  /** A muted line in the favour lane when it has no block (`Abhijit not observed on Wednesday`). */
  favourNote?: string | null
  measure: Measure
  /** The avoid initials' ink (KNOCK_PLATE); `fallbackInk` when absent. */
  ink?: InkMeasure
}

export interface ScrollSegOut {
  x: number
  w: number
  /**
   * Under 3 px: drawn as a 1 px hairline tick at `x` (its title still names it), never a smudge of a box. A sliver
   * within 3 px of either end of the day is not drawn in any lane (U5 QA3): there the lane's end, and the box beside it
   * stopping short of it, mark the change, and a hairline would fuse with that box's outline (a double edge beside a
   * current outline, QA2 #23), so one lane would show the instant and another not.
   */
  hair: boolean
  cur: boolean
  prev: boolean
  label: string | null
  lx: number
  tag: { x: number; w: number; text: string } | null
  title: string
}

export interface ScrollBlockOut {
  x: number
  w: number
  /**
   * The text drawn: an avoid block's initials on the lane's rung, or '' where the block is narrower than even its
   * shortest initials with 2 px either side (an eighth of a high-latitude winter day on Home's column): it is then named
   * by its title and the kāla grid, as a segment too narrow for its shortest rung is by the limb list (DESIGN §4.7
   * rule 7).
   */
  text: string
  tx: number
  /** The text's measured width. */
  tw: number
  /** An avoid block's knock-out plate round its initials (`KNOCK_PLATE`); null for a favour block or a halo. */
  plate: { x: number; y: number; w: number; h: number } | null
  /** An avoid block too narrow for a plate with hatch showing round it: each glyph knocked out by its own halo. */
  halo: boolean
  /** The text sits inside the block. */
  inside: boolean
  title: string
  cur: boolean
}

export interface DayScrollOut {
  width: number
  height: number
  gutter: number
  ticks: { x: number; major: boolean }[]
  axis: { x: number; text: string; anchor: 'start' | 'middle' | 'end'; kind: 'hour' | 'sun' | 'now' }[]
  dayBar: { y: number; h: number; x0: number; xs: number | null; x1: number }
  lanes: { y: number; name: string; segs: ScrollSegOut[] }[]
  avoid: { y: number; blocks: ScrollBlockOut[] } | null
  favour: { y: number; blocks: ScrollBlockOut[]; note: { x: number; text: string } | null } | null
  now: { x: number; pieces: [number, number][]; label: string } | null
  /**
   * Layout faults (DESIGN §8 selfCheck): an unlabelled segment of 24 px or more (except a sunrise-edge stub narrower
   * than its shortest rung, DESIGN §4.7 rule 7: it is named in the limb list), initials that do not fit.
   */
  errors: string[]
}

/**
 * An avoid block's or cell's knock-out (U5 QA3 item 15; U5 cf2 #6, #10): a solid plate in the ground `pad` px round the
 * text's ink box (its advance across, the run's ink up and down), radius `r`, kept only while it leaves at least `side`
 * px of visible hatch left and right of it and `cap` px above and below it inside the outline. Otherwise the glyphs are
 * knocked out one by one (a halo: a 3 px stroke in the ground under each glyph, paint-order stroke, 1.5 px outside the
 * ink), so the hatch shows round and between them, as the reference does; a plate filling the block would read as an
 * outlined chip, the favour lane's mark, and lose the hatch that means avoid (DESIGN I4).
 */
export const KNOCK_PLATE = { pad: 1, r: 1.5, side: 3, cap: 1.5 } as const

/** A text run's ink above and below its baseline, in px (canvas `actualBoundingBox*`; `fallbackInk` without a DOM). */
export type InkMeasure = (text: string, px: number, weight: 400 | 500 | 600) => { ascent: number; descent: number }

/**
 * The ink of a run without a DOM (unit tests, a first paint before the fonts): Inter's cap height plus room for a
 * macron or acute (IAST), Inter's descender where a letter descends; Noto Sans Devanagari's headline and its below-base
 * vowel signs.
 */
export const fallbackInk: InkMeasure = (text, px) => {
  if (/[\u0900-\u097F]/.test(text)) return { ascent: 0.74 * px, descent: /[\u0941-\u0944\u0962\u0963\u094D]/.test(text) ? 0.34 * px : 0.02 * px }
  const d = text.normalize('NFD')
  const above = /[\u0300-\u0322\u0340-\u036F]/.test(d) || /[bdfhklt]/.test(d)
  const below = /[gjpqy]/.test(d) || /[\u0323-\u0333]/.test(d)
  return { ascent: (above ? 0.8 : 0.727) * px, descent: (below ? 0.22 : 0.02) * px }
}

/** A knock-out as drawn: the plate (null for halos) or each glyph's halo. */
export interface KnockOut {
  plate: { x: number; y: number; w: number; h: number } | null
  halo: boolean
}

/**
 * The knock-out for text `[tx, tx + tw]` on `base` with the lane's uniform ink (`ascent`, `descent`) inside a hatched
 * outline `box` (its 1 px stroke centred on the rect's edges). KNOCK_PLATE's rule.
 */
export function knockOut(t: { tx: number; tw: number; base: number; ascent: number; descent: number }, box: { x: number; y: number; w: number; h: number }): KnockOut {
  const P = KNOCK_PLATE.pad
  const plate = { x: r1(t.tx - P), y: r1(t.base - t.ascent - P), w: r1(t.tw + 2 * P), h: r1(t.ascent + t.descent + 2 * P) }
  const x0 = box.x + 0.5
  const x1 = box.x + box.w - 0.5
  const y0 = box.y + 0.5
  const y1 = box.y + box.h - 0.5
  const ok =
    plate.x - x0 >= KNOCK_PLATE.side - 0.05 &&
    x1 - (plate.x + plate.w) >= KNOCK_PLATE.side - 0.05 &&
    plate.y - y0 >= KNOCK_PLATE.cap - 0.05 &&
    y1 - (plate.y + plate.h) >= KNOCK_PLATE.cap - 0.05
  return ok ? { plate, halo: false } : { plate: null, halo: true }
}

/** The tallest ink over and under the baseline among `texts` (one plate height per lane or strip row). */
export function laneInk(texts: readonly string[], px: number, weight: 400 | 500 | 600, ink: InkMeasure): { ascent: number; descent: number } {
  let ascent = 0
  let descent = 0
  for (const t of texts) {
    const m = ink(t, px, weight)
    ascent = Math.max(ascent, m.ascent)
    descent = Math.max(descent, m.descent)
  }
  return { ascent, descent }
}

/**
 * The day scroll's metrics (px). Every text is at the type floor, 10 px (SCOPE I4, DESIGN §2.2 "Floor and steps": the
 * 9.5 px ticks, initials and note and the 8.5 px chips are superseded): the segment labels (`LABEL_PX`, 500), the
 * Kṣaya / Bhadrā chips (`TAG_PX`, 600), the kāla initials and the Favour lane's texts (`K_PX`), the hour, sunrise and
 * sunset labels (`AXIS_PX`) and now's (`NOW_PX`, 600 in the accent). The chip is an 11 px box (`TAG_Y`, `TAG_H`: its
 * 1 px outline from 2 to 14 in the 16 px lane, 1 px clear of the segment's own outline) whose text sits on `TAG_BASE`:
 * the tallest chip word, `Kṣaya` (ascent 7.28, descent 2.16 at 600 10 px in the bundled Inter), keeps its ink inside
 * the outline's inner edge (3 to 13), where the label's 11.5 baseline would set its descender on the outline.
 */
export const DS = { G: 54, Y_AXIS: 10, Y_DN: 16, H_DN: 6, Y0: 30, LH: 16, GAP: 4, LABEL_PX: 10, TAG_PX: 10, TAG_Y: 2.5, TAG_H: 11, TAG_BASE: 10.5, K_PX: 10, AXIS_PX: 10, NOW_PX: 10 } as const

/**
 * The now line's clearances (DESIGN §4.7 rules 1 and 11; U5 QA2 #10, #11, #23): its centre keeps 3 px (2 px of clear
 * paper) from the outline of every current segment and block, so it never fuses with an edge; it breaks around any
 * label it passes within 3 px of; a hairline segment within 3 px of a current outline is not drawn.
 */
export const NOW_EDGE_CLEAR = 3
export const NOW_TEXT_CLEAR = 3

const r1 = (n: number): number => Math.round(n * 10) / 10

/** A segment's drawn box: x on the half pixel, 1 px short of the next. */
const segBox = (a: number, b: number): { x: number; w: number } => ({ x: r1(a) + 0.5, w: r1(Math.max(1, b - a - 1)) })
/** A kāla block's drawn box. */
const blockBox = (a: number, b: number): { x: number; w: number } => ({ x: Math.round(a) + 0.5, w: Math.max(1, Math.round(b - a) - 1) })

/**
 * The now line's x (U5 QA2 #10): now on the half pixel, moved by at most 3 px where it would fall within 3 px of the
 * outline of a current segment or block, staying inside every current box wide enough to hold it clear of both edges.
 */
export function nowLineX(x0: number, edges: readonly number[], inside: readonly [number, number][]): number {
  const fits = (x: number): boolean =>
    edges.every((e) => Math.abs(x - e) >= NOW_EDGE_CLEAR - 1e-9) && inside.every(([a, b]) => b - a < 2 * NOW_EDGE_CLEAR || (x > a && x < b))
  for (const k of [0, 1, -1, 2, -2, 3, -3]) if (fits(x0 + k)) return x0 + k
  return x0
}

/**
 * The day scroll's time axis: the x of an instant, held to [t0, t1], from the gutter to the scroll's last pixel. The one
 * formula of `layoutDayScroll` and of `DayScroll`'s reveal rect (IK §14's request to INT; S15 item 97).
 */
export function dayScrollX(out: Pick<DayScrollOut, 'width' | 'gutter'>, t0: number, t1: number): (jd: number) => number {
  return (jd) => out.gutter + ((Math.max(t0, Math.min(t1, jd)) - t0) / (t1 - t0)) * (out.width - out.gutter - 1)
}

export function layoutDayScroll(i: DayScrollIn): DayScrollOut {
  const { width: W, t0, t1, now, measure } = i
  const G = DS.G
  const LH = DS.LH
  const X = dayScrollX({ width: W, gutter: G }, t0, t1)
  const errors: string[] = []
  const nowIn = now !== null && now >= t0 && now < t1 ? now : null

  // ----- axis: hour ticks every hour, labels every 3 h. Sunrise, sunset and now always carry their times (below); the
  // hour labels give way to them.
  const ticks = i.ticks.map((t) => ({ x: Math.round(X(t.jd)) + 0.5, major: t.hour % 3 === 0 }))
  type Ax = DayScrollOut['axis'][number]
  const placed: { a: number; b: number; kind: Ax['kind'] }[] = []
  const axis: Ax[] = []
  const box = (x: number, w: number, anchor: Ax['anchor']): { a: number; b: number } => (anchor === 'start' ? { a: x, b: x + w } : anchor === 'end' ? { a: x - w, b: x } : { a: x - w / 2, b: x + w / 2 })
  // The day's edges: an hour label keeps 12 px from each, whether or not its label could be placed (an hour beside an
  // unlabelled night band would read as the sunset's time).
  const xsEdge = i.sunset !== null && i.sunset > t0 && i.sunset < t1 ? r1(X(i.sunset)) : null
  const fit = (x: number, text: string, kind: Ax['kind'], weight: 400 | 500 | 600, anchor0: Ax['anchor'], gap: number): { x: number; anchor: Ax['anchor']; a: number; b: number } | null => {
    const w = measure(text, kind === 'now' ? DS.NOW_PX : DS.AXIS_PX, weight)
    let anchor = anchor0
    let bx = box(x, w, anchor)
    if (bx.b > W) {
      anchor = 'end'
      x = W
      bx = box(x, w, anchor)
    }
    // An hour label keeps 12 px from the sunrise, sunset and now labels (6 px from another hour), or is dropped.
    const gapTo = (k: Ax['kind']): number => (kind === 'hour' && k !== 'hour' ? Math.max(gap, 12) : gap)
    if (placed.some((p) => bx.a < p.b + gapTo(p.kind) && bx.b > p.a - gapTo(p.kind))) return null
    if (kind === 'hour' && xsEdge !== null && bx.a < xsEdge + 12 && bx.b > xsEdge - 12) return null
    return { x, anchor, ...bx }
  }
  const put = (f: { x: number; anchor: Ax['anchor']; a: number; b: number }, text: string, kind: Ax['kind']): void => {
    placed.push({ a: f.a, b: f.b, kind })
    axis.push({ x: r1(f.x), text, anchor: f.anchor, kind })
  }
  const tryPlace = (x: number, text: string, kind: Ax['kind'], weight: 400 | 500 | 600, anchor0: Ax['anchor'], gap: number): boolean => {
    const f = fit(x, text, kind, weight, anchor0, gap)
    if (f) put(f, text, kind)
    return !!f
  }
  // ----- now: its x first, clear of every current outline (the axis label and the line share it)
  let nx: number | null = null
  if (nowIn !== null) {
    const edges: number[] = []
    const inside: [number, number][] = []
    const isCur = (q: Interval): boolean => q.start <= nowIn && nowIn < q.end
    for (const lane of i.lanes)
      for (const sg of lane.segs) {
        const a = X(sg.start)
        const b = X(sg.end)
        if (b - a < 0.5 || !isCur(sg)) continue
        if (b - a < 3) edges.push(Math.round(a) + 0.5)
        else {
          const g = segBox(a, b)
          edges.push(g.x, g.x + g.w)
          inside.push([g.x, g.x + g.w])
        }
      }
    for (const q of [...(i.avoid ?? []), ...(i.favour ?? [])]) {
      const a = X(q.start)
      const b = X(q.end)
      if (b - a < 0.5 || !isCur(q)) continue
      const g = blockBox(a, b)
      edges.push(g.x, g.x + g.w)
      inside.push([g.x, g.x + g.w])
    }
    nx = nowLineX(Math.round(X(nowIn)) + 0.5, edges, inside)
  }
  // Sunrise, sunset and now (U5 q3: now's label is never dropped, so the accent line never crosses the axis without its
  // time and is never read as a sun label's; cf2 #9: the day's edges always carry their times). Each sun label has its
  // rest place (sunrise from the axis start, sunset centred on the night band's edge) and a place beside its edge, 2 px
  // off as now's label stands beside its line: sunrise in the gutter, ending at the axis start; sunset on the side of
  // its edge away from now. Now's label stands centred on its line, else beside it, away from the nearer sun label. The
  // first arrangement in which all three fit wins, the sun labels at rest first; then (a day too short for both sun
  // labels beside now, near the polar circle) now and as many sun labels as fit.
  type Spot = { x: number; anchor: Ax['anchor'] }
  const riseText = i.clock(t0)
  const riseSpots: Spot[] = [
    { x: G, anchor: 'start' },
    { x: G - 2, anchor: 'end' },
  ]
  const setText = xsEdge !== null && i.sunset !== null ? i.clock(i.sunset) : null
  const setSpots: Spot[] =
    xsEdge === null ? [] : [{ x: xsEdge, anchor: 'middle' }, ...(nx === null ? [] : nx >= xsEdge ? [{ x: xsEdge - 2, anchor: 'end' as const }] : [{ x: xsEdge + 2, anchor: 'start' as const }])]
  const nowText = nowIn !== null ? i.clock(nowIn) : null
  const placeNow = (): boolean => {
    if (nowText === null || nx === null) return true
    const sun = placed.filter((q) => q.kind === 'sun').sort((p, q) => Math.abs((p.a + p.b) / 2 - nx) - Math.abs((q.a + q.b) / 2 - nx))[0]
    const away: Ax['anchor'][] = sun && (sun.a + sun.b) / 2 > nx ? ['end', 'start'] : ['start', 'end']
    // Beside its line before pinned to the axis end: a label that would run past the end takes its line's other side.
    const w = measure(nowText, DS.NOW_PX, 600)
    const xOf = (anchor: Ax['anchor']): number => (anchor === 'middle' ? nx : anchor === 'end' ? nx - 2 : nx + 2)
    const inside = (anchor: Ax['anchor']): boolean => box(xOf(anchor), w, anchor).b <= W
    const order = (['middle', ...away] as Ax['anchor'][]).sort((p, q) => Number(inside(q)) - Number(inside(p)))
    for (const anchor of order) {
      const f = fit(xOf(anchor), nowText, 'now', 600, anchor, 4)
      if (f) {
        put(f, nowText, 'now')
        return true
      }
    }
    return false
  }
  const arrangements: [Spot, Spot | null][] = []
  for (const k of [0, 1, 2, 3]) {
    const r = riseSpots[k >> 1]!
    const st = setText === null ? null : (setSpots[k & 1] ?? null)
    if (setText !== null && st === null) continue
    arrangements.push([r, st])
  }
  let done = false
  for (const [r, st] of arrangements) {
    placed.length = 0
    axis.length = 0
    if (!tryPlace(r.x, riseText, 'sun', 500, r.anchor, 4)) continue
    if (st && setText !== null && !tryPlace(st.x, setText, 'sun', 500, st.anchor, 4)) continue
    if (placeNow()) {
      done = true
      break
    }
  }
  if (!done) {
    placed.length = 0
    axis.length = 0
    placeNow()
    riseSpots.some((r) => tryPlace(r.x, riseText, 'sun', 500, r.anchor, 4))
    if (setText !== null) setSpots.some((st) => tryPlace(st.x, setText, 'sun', 500, st.anchor, 4))
  }
  for (const t of i.ticks) if (t.hour % 3 === 0) tryPlace(Math.round(X(t.jd)) + 0.5, i.hourText(t.hour), 'hour', 400, 'middle', 6)
  axis.sort((a, b) => a.x - b.x)

  const dayBar = { y: DS.Y_DN, h: DS.H_DN, x0: G, xs: xsEdge, x1: W - 1 }

  // ----- lanes
  const tbox: [number, number, number, number][] = []
  let y = DS.Y0
  const lanes: DayScrollOut['lanes'] = []
  for (const lane of i.lanes) {
    const segs: ScrollSegOut[] = []
    // The current segment's outline in this lane: a hairline within 3 px of it is not drawn (QA2 #23; still named in
    // the limb list and the neighbour's title).
    const curEdges = lane.segs
      .filter((sg) => nowIn !== null && sg.start <= nowIn && nowIn < sg.end && X(sg.end) - X(sg.start) >= 3)
      .flatMap((sg) => {
        const g = segBox(X(sg.start), X(sg.end))
        return [g.x, g.x + g.w]
      })
    for (const sg of lane.segs) {
      const a = X(sg.start)
      const b = X(sg.end)
      if (b - a < 0.5) continue
      const cur = nowIn !== null && sg.start <= nowIn && nowIn < sg.end
      const prev = nowIn !== null && sg.end <= nowIn
      const room = b - a - 6
      const hair = b - a < 3
      if (hair && !cur && curEdges.some((e) => Math.abs(Math.round(a) + 0.5 - e) < NOW_EDGE_CLEAR)) continue
      // A sliver at either end of the day: not drawn in any lane (U5 QA3; `ScrollSegOut.hair`).
      if (hair && (a - G < NOW_EDGE_CLEAR || W - 1 - b < NOW_EDGE_CLEAR)) continue
      const rungs = [sg.full, sg.short, ...(sg.more ?? [])].filter((l) => !!l)
      const lab = hair ? null : (rungs.find((l) => measure(l, DS.LABEL_PX, 500) <= room + 0.5) ?? null)
      let tag: ScrollSegOut['tag'] = null
      if (lab) {
        const lw = measure(lab, DS.LABEL_PX, 500)
        tbox.push([a + 2.5, y + 2, a + 4.5 + lw, y + LH - 2])
        if (sg.tag) {
          const tgw = measure(sg.tag, DS.TAG_PX, 600) + 8
          const tx = a + 3.5 + lw + 5
          if (tx + tgw <= b - 3) {
            tag = { x: r1(tx) + 0.5, w: r1(tgw), text: sg.tag }
            tbox.push([tx, y + 2, tx + tgw + 1, y + LH - 2])
          }
        }
      } else if (b - a >= 24) {
        // DESIGN §4.7 rule 7: only a sunrise-edge stub may stay unlabelled. Where a lane's shortest rung is wider than
        // the 24 px a three-letter stub needs (the nakṣatra's ring label, U5 QA3), an edge stub narrower than that rung
        // is such a stub; anywhere else an unlabelled segment of 24 px or more is a fault.
        const atEdge = sg.start <= t0 || sg.end >= t1
        const shortest = Math.min(...rungs.map((l) => measure(l, DS.LABEL_PX, 500)))
        if (!(atEdge && room + 0.5 < shortest)) errors.push(`day scroll: unlabeled ${lane.name} segment ${sg.full}`)
      }
      const g = segBox(a, b)
      segs.push({ x: hair ? Math.round(a) + 0.5 : g.x, w: hair ? 0 : g.w, hair, cur, prev, label: lab, lx: r1(a + 3.5), tag, title: sg.title })
    }
    lanes.push({ y, name: lane.name, segs })
    y += LH + DS.GAP
  }

  const blocks = (list: readonly ScrollBlockIn[], avoidLane: boolean, laneY: number, what: string): ScrollBlockOut[] => {
    const shown = list.filter((q) => X(q.end) - X(q.start) >= 0.5)
    // The Avoid lane's initials (U5 cohesion f3, SCOPE I4): at the 10 px floor `Gk` is 13.19 px at 600, so an eighth of
    // a December day on Home's 364 px axis (about 16.6 px at Delhi, 17.1 at Ujjain) cannot hold it with 2 px either side
    // (the clearance that keeps a glyph's 1.5 px halo off the block's outline). The lane takes one rung for all its
    // blocks, the first every block holds (`Rk Yg Gk`, else `R Y G`), so one day never mixes the two forms; the kālas
    // are each an eighth of the daytime, so their blocks differ by rounding only.
    const rungsOf = (q: ScrollBlockIn): readonly string[] => [q.text, ...(q.more ?? [])]
    const holds = (q: ScrollBlockIn, t: string): boolean => measure(t, DS.K_PX, 600) + 4 <= X(q.end) - X(q.start) + 1e-9
    const rungOf = (q: ScrollBlockIn, k: number): string => rungsOf(q)[Math.min(k, rungsOf(q).length - 1)]!
    const depth = Math.max(0, ...shown.map((q) => rungsOf(q).length - 1))
    let rung = 0
    while (avoidLane && rung < depth && !shown.every((q) => holds(q, rungOf(q, rung)))) rung++
    const initials = (q: ScrollBlockIn): string => (holds(q, rungOf(q, rung)) ? rungOf(q, rung) : '')
    // One ink height for the lane's initials, so their plates line up.
    const ink = avoidLane ? laneInk(shown.map(initials).filter((t) => !!t), DS.K_PX, 600, i.ink ?? fallbackInk) : { ascent: 0, descent: 0 }
    return shown.map((q) => {
      const a = X(q.start)
      const b = X(q.end)
      const cur = nowIn !== null && q.start <= nowIn && nowIn < q.end
      const g = blockBox(a, b)
      if (avoidLane && !initials(q)) return { x: g.x, w: g.w, text: '', tx: r1(a), tw: 0, plate: null, halo: false, inside: true, title: q.title, cur }
      // Avoid: the initials inside, always. Favour: the short text inside when it fits with 3 px each side, else the
      // whole name to the right of the outline.
      const innerW = q.inner !== undefined ? measure(q.inner, DS.K_PX, 500) : Infinity
      const inside = avoidLane || innerW + 6 <= b - a
      const text = avoidLane ? initials(q) : inside ? (q.inner as string) : q.text
      const tw = avoidLane ? measure(text, DS.K_PX, 600) : inside ? innerW : measure(text, DS.K_PX, 500)
      let tx = inside ? (a + b) / 2 - tw / 2 : b + 4
      if (inside) {
        tbox.push([tx - 1.5, laneY + 2, tx + tw + 1.5, laneY + LH - 2])
        if (b - a < tw + 4) errors.push(`day scroll: ${what} ${text} too narrow for its initials`)
      } else {
        // The name outside the outline: to its right, or to its left where the now line would pass within 3 px of it
        // on the right and the left is clear (QA2 #11: the line never grazes the name).
        const near = (x0: number, x1: number): boolean => nx !== null && nx > x0 - NOW_TEXT_CLEAR && nx < x1 + NOW_TEXT_CLEAR
        const left = a - 4 - tw
        if (near(b + 4, b + 4 + tw) && left >= G + 2 && !near(left, left + tw)) tx = left
        tbox.push([tx - 1, laneY + 2, tx + tw + 1, laneY + LH - 2])
      }
      const k = avoidLane ? knockOut({ tx, tw, base: laneY + 11.5, ...ink }, { x: g.x, y: laneY + 0.5, w: g.w, h: 15 }) : { plate: null, halo: false }
      return { x: g.x, w: g.w, text, tx: r1(tx), tw: r1(tw), plate: k.plate, halo: k.halo, inside, title: q.title, cur }
    })
  }
  let avoid: DayScrollOut['avoid'] = null
  if (i.avoid) {
    avoid = { y, blocks: blocks(i.avoid, true, y, 'kāla') }
    y += LH + DS.GAP
  }
  let favour: DayScrollOut['favour'] = null
  if (i.favour) {
    const fb = blocks(i.favour, false, y, 'favour')
    const note = !fb.length && i.favourNote ? { x: G + 6, text: i.favourNote } : null
    // The note is text in the lane like any label: its box joins the others, so the now line breaks round it (U5 q1: the
    // line ran through "observed" on a Wednesday morning while it broke round `Yg` one lane above; DESIGN §4.7 rule 1).
    if (note) tbox.push([note.x - 1, y + 2, note.x + measure(note.text, DS.K_PX, 400) + 1, y + LH - 2])
    favour = { y, blocks: fb, note }
    y += LH + DS.GAP
  }
  const bottom = y - DS.GAP + 2

  // ----- now line: one 1 px rule from the axis through every lane, broken around each text box it crosses
  let nowOut: DayScrollOut['now'] = null
  if (nowIn !== null && nx !== null) {
    const pieces: [number, number][] = []
    let y0 = DS.Y_AXIS + 3
    // Text boxes carry 1–1.5 px of air; the line breaks for any it passes within 3 px of the glyphs (QA2 #11).
    for (const bx of tbox.filter((q) => nx > q[0] - (NOW_TEXT_CLEAR - 1) && nx < q[2] + (NOW_TEXT_CLEAR - 1)).sort((p, q) => p[1] - q[1])) {
      if (bx[1] > y0) pieces.push([y0, bx[1]])
      y0 = Math.max(y0, bx[3])
    }
    if (bottom > y0) pieces.push([y0, bottom])
    nowOut = { x: nx, pieces, label: i.clock(nowIn) }
  }
  return { width: W, height: bottom, gutter: G, ticks, axis, dayBar, lanes, avoid, favour, now: nowOut, errors }
}

// ---------------------------------------------------------------------------------------------------
// Cell strips: choghaḍiyā and horā (DESIGN §5 Choghaḍiyā; prototype renderChog)
// ---------------------------------------------------------------------------------------------------

export type CellTone = 'fav' | 'kal' | 'plain'

export interface StripCellIn extends Interval {
  text: string
  /** Second line (a start time), drawn only in a two-line strip. */
  sub?: string
  tone: CellTone
  title: string
}

/** A strip row's key glyph: the sun (day), the moon (night) or a clock (equal hours that do not follow the day). */
export type StripRowKind = 'day' | 'night' | 'clock'

export interface StripIn {
  width: number
  rows: readonly { kind: StripRowKind; title?: string; cells: readonly StripCellIn[] }[]
  now: number | null
  /** Two-line cells (name over start time). */
  twoLine: boolean
  measure: Measure
  /** The avoid cells' ink (KNOCK_PLATE); `fallbackInk` when absent. */
  ink?: InkMeasure
}

export interface StripCellOut {
  x: number
  w: number
  cx: number
  tone: CellTone
  cur: boolean
  prev: boolean
  text: string
  /** The name's measured width. */
  tw: number
  sub: string | null
  /** An avoid cell's knock-outs (`KNOCK_PLATE`) of its name and its start time (null where absent). */
  knock: { name: KnockOut; sub: KnockOut | null } | null
  title: string
}

export interface StripOut {
  width: number
  height: number
  rowH: number
  rows: { y: number; kind: StripRowKind; title: string | null; cells: StripCellOut[] }[]
  errors: string[]
}

/**
 * The cell strips' metrics (px): the key glyph's gutter `G`, the one- and two-line row heights, the names (`PX`, 500;
 * 600 in the running cell) and start times (`SUB_PX`, 400) at the 10 px floor (SCOPE I4; were 9.5 and 9). Every name
 * fits its cell with 2 px either side at the weight it is drawn in (DESIGN §5 Choghaḍiyā): the running `Udvega` is
 * 37.3 px at 600 10 px, so a cell needs 41.3 px between its outline's centres. A cell is the strip's eighth rounded to
 * whole pixels, less 1 (`floor(cw) - 1` at the least), so `G` keeps `cw = (W - G - 1) / 8` at 43 or more on Home's
 * 364 px column (363 too): 18, the 14 px glyph's ink ending 13.1 px in, 5 px clear of the first cell (22 left one cell
 * in three 41 px wide at 364, where the running Udvega stood 1.85 px from its outline).
 */
export const STRIP = { G: 18, LH: 16, LH2: 30, GAP: 4, PX: 10, SUB_PX: 10 } as const

export function layoutStrip(i: StripIn): StripOut {
  const LH = i.twoLine ? STRIP.LH2 : STRIP.LH
  const errors: string[] = []
  let y = 0
  const rows: StripOut['rows'] = []
  for (const row of i.rows) {
    const n = row.cells.length
    const cw = n ? (i.width - STRIP.G - 1) / n : 0
    // One ink height per text line of the row, so the plates line up.
    const kal = row.cells.filter((q) => q.tone === 'kal')
    const nameInk = laneInk(kal.map((q) => q.text), STRIP.PX, 500, i.ink ?? fallbackInk)
    const subInk = laneInk(kal.flatMap((q) => (q.sub ? [q.sub] : [])), STRIP.SUB_PX, 400, i.ink ?? fallbackInk)
    const cells = row.cells.map((q, k): StripCellOut => {
      const a = STRIP.G + k * cw
      const b = a + cw
      const x = Math.round(a) + 0.5
      const w = Math.round(b) - Math.round(a) - 1
      const cur = i.now !== null && q.start <= i.now && i.now < q.end
      const prev = i.now !== null && q.end <= i.now
      // The running cell's name is set at 600: its fit and its plate are measured at that weight.
      const tw = i.measure(q.text, STRIP.PX, cur ? 600 : 500)
      if (tw > w - 4) errors.push(`strip: ${q.text} does not fit (${r1(tw)} in ${w - 4})`)
      const sub = i.twoLine && q.sub ? q.sub : null
      const sw = sub ? i.measure(sub, STRIP.SUB_PX, 400) : 0
      if (sub && sw > w - 4) errors.push(`strip: ${sub} does not fit`)
      const cx = (a + b) / 2
      // An avoid cell's name and start time are knocked out alike: both on plates, or (either too tight) both by halos.
      const box = { x, y: y + 0.5, w, h: LH - 1 }
      let knock: StripCellOut['knock'] = null
      if (q.tone === 'kal') {
        const name = knockOut({ tx: cx - tw / 2, tw, base: y + 11.5, ...nameInk }, box)
        const sk = sub ? knockOut({ tx: cx - sw / 2, tw: sw, base: y + 24, ...subInk }, box) : null
        const halo: KnockOut = { plate: null, halo: true }
        knock = name.halo || sk?.halo ? { name: halo, sub: sk ? halo : null } : { name, sub: sk }
      }
      return { x, w, cx: r1(cx), tone: q.tone, cur, prev, text: q.text, tw: r1(tw), sub, knock, title: q.title }
    })
    rows.push({ y, kind: row.kind, title: row.title ?? null, cells })
    y += LH + STRIP.GAP
  }
  return { width: i.width, height: Math.max(0, y - STRIP.GAP), rowH: LH, rows, errors }
}
