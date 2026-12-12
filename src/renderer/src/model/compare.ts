/**
 * Compare (Aṣṭakūṭa matching; plan-final §6 S3, docs/spec/redesign/S3.md §9): the DOM-free lookups and formatters of
 * the Compare route. Everything shown is an engine field (`MatchResult`, `ChartResult`) or a fixed lookup of one (D24):
 * nothing here counts signs, nakṣatras or relations, decides a doṣa or an exception, or sums the guṇas. The basis
 * strings are read only in the formats compatibility §2 and §3.4 define; anything else throws, and the view then shows
 * nothing of the match (S3 §6 "Unreadable result").
 */
import type { ComputeMatchRequest } from '@shared/api'
import { formatClock, formatDate, toNumerals, type Numerals } from '@shared/format'
import { SEVEN_PLANET_IDS } from '@shared/types'
import type {
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartSummary,
  DisplaySettings,
  Gana,
  KootaName,
  KujaReference,
  KujaResult,
  MatchResult,
  MoonProfile,
  MoonProfileOpen,
  Nadi,
  SevenPlanetId,
  Varna,
  VashyaClass,
  Yoni,
} from '@shared/types'
import type { DualName } from '@shared/constants'
import { VARIES_TITLE } from '../components/planetFacts'
import { curly } from '../shell/defaultsText'
import { messageNumerals } from '../shell/warningText'
import type { OpenedChart } from '../shell/workspaceModel'
import { relationName } from './dasha'
import { degMin, placeText } from './format'
import { grahaName } from './nameForms'
import { langOf, nakshatraIast, nakshatraName, nakshatraNameMode, pointEnglish, pointName, saName, signEnglish, signName, taraName, type LabelMode } from './names'
import { isSavedContext, pinOf, sameOffset } from './saved'
import { CALC_SETTING_CATALOGUE, type SettingMeta } from './settingsMeta'
import { birthWallParts, chartZone, formatOffset, zoneAbbr } from './time'
import { ordinalText, ordinalWords } from './yogas'

export type Role = 'bride' | 'groom'

/** The other role (the partner's, when the tab's chart has `r`). */
export const otherRole = (r: Role): Role => (r === 'bride' ? 'groom' : 'bride')

/** A name as a cell writes it: its text in the label mode, its other script(s) for the title, and its `lang`. */
export interface Name {
  text: string
  other: string
  lang: 'sa-Latn' | 'sa-Deva' | undefined
  /**
   * In a run (`Part`): a fact of a partner's Moon that the unknown birth day changes (`MoonProfile.open`), marked where
   * it stands as the card marks it (the Doṣa basis's nāḍī and gaṇa). A cell's own name is marked by its row's `open`.
   */
  open?: boolean
}

/**
 * In a run (`Part`): a word that says the unknown birth day leaves a fact open, English in every label mode. The Kuja
 * doṣa basis writes "undetermined" after a reference whose place in the set some moment of that day would change (the
 * engine's `?`); like every "undetermined" of the view (the doṣa and exception states, In the set, Cancelled), it is
 * drawn in the shared varies mark (ruling W16: the dotted rule, the unknown-time title, the spoken words).
 */
export interface OpenWord {
  text: string
  word: true
}

/**
 * In a run (`Part`): an empty value (ruling W15), drawn as every view draws one, the shared `None` of components/ui.tsx
 * ("—" in text-3, `aria-hidden`, then a visually hidden "none"), with `title` saying why it is empty. The Kuja doṣa
 * Basis writes it for a partner none of whose references has Mars in the set ("— / Lagna, Venus": the bride's own empty
 * value, as "Ādi / Ādi" writes her own class), and once for the whole cell when neither partner has one. It was the
 * word "none", while the Kuja panel below wrote its empty Cancelled cells as the shared "—" (Wave 2A residue).
 */
export interface NoneValue {
  text: '—'
  none: true
  title: string
}

/** A run of a cell: English words (stay English in every mode, S3 §5), a name, a word in the varies mark, or nothing. */
export type Part = string | Name | OpenWord | NoneValue

/**
 * A citation inside a convention's sentence (an option's note that names its source: "Muhūrta Cintāmaṇi 6.24", "the
 * “lagne vyaye…” verse"): drawn as every source is, its verse or page on one line, and in Latin digits under Devanagari
 * numerals, as U6 §1 Numerals keeps a citation's. Every other figure of the sentence follows the numerals (`figures`).
 */
export interface Cite {
  text: string
  cite: true
}

/** A run of a convention's sentence (`ConventionChip.full`): a cell's run, or a citation. */
export type NotePart = Part | Cite

/**
 * A label's figures in the numerals in force (U6 §1 Numerals, S3 §5): an ordinal that would meet a Devanagari digit
 * becomes its word, as the Yogas view writes it (`ordinalWords`: "Mars seventh in Pisces"), and every other figure goes
 * through `toNumerals` ("Friendly ६/८ pairs", "Groom equal or higher १"). For labels and data notes only: a source's
 * verse and page numbers are citations and keep their Latin digits.
 */
function figures(text: string, numerals: Numerals): string {
  return toNumerals(ordinalWords(text, numerals), numerals)
}

const LANG = (mode: LabelMode): Name['lang'] => langOf(mode) as Name['lang']

/** A Sanskrit name in the label language's script (IAST in English mode too), the other script its title. */
function sa(n: DualName, mode: LabelMode): Name {
  const s = saName(n, mode)
  return { text: s.text, other: s.other, lang: mode === 'hi' ? 'sa-Deva' : 'sa-Latn' }
}

// ---------------------------------------------------------------------------------------------------
// Names (S3 §8.1)
// ---------------------------------------------------------------------------------------------------

/** The eight kūṭas in the 1..8 guṇa order of Muhūrta Cintāmaṇi 6.21 (= the engine's KOOTA_NAMES). */
export const KOOTA_ROWS: readonly { name: KootaName; name2: DualName }[] = [
  { name: 'varna', name2: { iast: 'Varṇa', devanagari: 'वर्ण' } },
  { name: 'vashya', name2: { iast: 'Vaśya', devanagari: 'वश्य' } },
  { name: 'tara', name2: { iast: 'Tārā', devanagari: 'तारा' } },
  { name: 'yoni', name2: { iast: 'Yoni', devanagari: 'योनि' } },
  { name: 'grahaMaitri', name2: { iast: 'Grahamaitrī', devanagari: 'ग्रहमैत्री' } },
  { name: 'gana', name2: { iast: 'Gaṇa', devanagari: 'गण' } },
  { name: 'bhakoot', name2: { iast: 'Bhakūṭa', devanagari: 'भकूट' } },
  { name: 'nadi', name2: { iast: 'Nāḍī', devanagari: 'नाडी' } },
]

const VARNA_NAMES: Readonly<Record<Varna, DualName>> = {
  Brahmin: { iast: 'Brāhmaṇa', devanagari: 'ब्राह्मण' },
  Kshatriya: { iast: 'Kṣatriya', devanagari: 'क्षत्रिय' },
  Vaishya: { iast: 'Vaiśya', devanagari: 'वैश्य' },
  Shudra: { iast: 'Śūdra', devanagari: 'शूद्र' },
}

/** The vaśya classes; the English word is a title gloss only (they have no English name). */
const VASHYA_NAMES: Readonly<Record<VashyaClass, DualName & { gloss: string }>> = {
  Chatushpada: { iast: 'Catuṣpada', devanagari: 'चतुष्पद', gloss: 'quadruped' },
  Manava: { iast: 'Mānava', devanagari: 'मानव', gloss: 'human' },
  Jalachara: { iast: 'Jalacara', devanagari: 'जलचर', gloss: 'water' },
  Vanachara: { iast: 'Vanacara', devanagari: 'वनचर', gloss: 'wild' },
  Keeta: { iast: 'Kīṭa', devanagari: 'कीट', gloss: 'insect' },
}

/** The yonis are animals: English mode writes the engine's English word, the others the Sanskrit name. */
const YONI_NAMES: Readonly<Record<Yoni, DualName>> = {
  Horse: { iast: 'Aśva', devanagari: 'अश्व' },
  Elephant: { iast: 'Gaja', devanagari: 'गज' },
  Sheep: { iast: 'Meṣa', devanagari: 'मेष' },
  Serpent: { iast: 'Sarpa', devanagari: 'सर्प' },
  Dog: { iast: 'Śvāna', devanagari: 'श्वान' },
  Cat: { iast: 'Mārjāra', devanagari: 'मार्जार' },
  Rat: { iast: 'Mūṣaka', devanagari: 'मूषक' },
  Cow: { iast: 'Go', devanagari: 'गो' },
  Buffalo: { iast: 'Mahiṣa', devanagari: 'महिष' },
  Tiger: { iast: 'Vyāghra', devanagari: 'व्याघ्र' },
  Deer: { iast: 'Mṛga', devanagari: 'मृग' },
  Monkey: { iast: 'Vānara', devanagari: 'वानर' },
  Mongoose: { iast: 'Nakula', devanagari: 'नकुल' },
  Lion: { iast: 'Siṃha', devanagari: 'सिंह' },
}

const GANA_NAMES: Readonly<Record<Gana, DualName>> = {
  Deva: { iast: 'Deva', devanagari: 'देव' },
  Manushya: { iast: 'Manuṣya', devanagari: 'मनुष्य' },
  Rakshasa: { iast: 'Rākṣasa', devanagari: 'राक्षस' },
}

const NADI_NAMES: Readonly<Record<Nadi, DualName>> = {
  Adi: { iast: 'Ādi', devanagari: 'आदि' },
  Madhya: { iast: 'Madhya', devanagari: 'मध्य' },
  Antya: { iast: 'Antya', devanagari: 'अन्त्य' },
}

/** The MC 6.31 terms of the bad bhakūṭas, by the bride-to-groom count (and its reverse). */
const BHAKOOT_TERMS: Readonly<Record<string, DualName>> = {
  '6/8': { iast: 'ṣaṣṭhāṣṭaka', devanagari: 'षष्ठाष्टक' },
  '8/6': { iast: 'ṣaṣṭhāṣṭaka', devanagari: 'षष्ठाष्टक' },
  '5/9': { iast: 'navātmaja', devanagari: 'नवात्मज' },
  '9/5': { iast: 'navātmaja', devanagari: 'नवात्मज' },
  '2/12': { iast: 'dvirdvādaśa', devanagari: 'द्विर्द्वादश' },
  '12/2': { iast: 'dvirdvādaśa', devanagari: 'द्विर्द्वादश' },
}

const DOSHA_NAMES: Readonly<Record<string, DualName>> = {
  'DOSHA-NADI': { iast: 'Nāḍī doṣa', devanagari: 'नाडी दोष' },
  'DOSHA-BHAKOOT': { iast: 'Bhakūṭa doṣa', devanagari: 'भकूट दोष' },
  'DOSHA-GANA': { iast: 'Gaṇa doṣa', devanagari: 'गण दोष' },
  'DOSHA-KUJA': { iast: 'Kuja doṣa', devanagari: 'कुज दोष' },
}

/** The panels' titles and glosses (S3 §8.1). */
export const PANEL_NAMES = {
  ashtakoota: { iast: 'Aṣṭakūṭa', devanagari: 'अष्टकूट' },
  dosha: { iast: 'Doṣa', devanagari: 'दोष' },
  kuja: { iast: 'Kuja doṣa', devanagari: 'कुज दोष' },
} as const satisfies Record<string, DualName>

/** The role words and their Sanskrit (S3 §3.3: `title` "kanyā, कन्या" / "vara, वर"). */
export const ROLE_WORDS: Readonly<Record<Role, { word: string; title: string }>> = {
  bride: { word: 'Bride', title: 'kanyā, कन्या' },
  groom: { word: 'Groom', title: 'vara, वर' },
}

/** A kūṭa's name in the label mode. */
export function kootaName(name: KootaName, mode: LabelMode): Name {
  const row = KOOTA_ROWS.find((r) => r.name === name)
  if (!row) throw new RangeError(`compare: unknown kūṭa ${name}`)
  return sa(row.name2, mode)
}

function className(kind: 'varna' | 'vashya' | 'yoni' | 'gana' | 'nadi', v: string, mode: LabelMode): Name {
  switch (kind) {
    case 'varna':
      return sa(VARNA_NAMES[v as Varna], mode)
    case 'gana':
      return sa(GANA_NAMES[v as Gana], mode)
    case 'nadi':
      return sa(NADI_NAMES[v as Nadi], mode)
    case 'vashya': {
      const n = VASHYA_NAMES[v as VashyaClass]
      const s = sa(n, mode)
      return { ...s, other: `${s.other} · ${n.gloss}` }
    }
    case 'yoni': {
      const n = YONI_NAMES[v as Yoni]
      if (mode === 'en') return { text: v, other: `${n.iast} · ${n.devanagari}`, lang: undefined }
      const s = sa(n, mode)
      return { ...s, other: `${s.other} · ${v}` }
    }
  }
}

/** A graha's name in the label mode, its English (or IAST) for the title. */
function graha(p: SevenPlanetId, mode: LabelMode): Name {
  const text = grahaName(p, mode)
  const other = mode === 'en' ? pointName(p, 'iast') : pointEnglish(p)
  return { text, other, lang: LANG(mode) }
}

function sign(s: number, mode: LabelMode): Name {
  return { text: signName(s, mode), other: mode === 'en' ? signName(s, 'iast') : signEnglish(s), lang: LANG(mode) }
}

function nakshatra(i: number, d: DisplaySettings): Name {
  const m = nakshatraNameMode(d)
  const text = nakshatraName(i, d)
  return { text, other: m === 'hi' ? nakshatraIast(i) : nakshatraName(i, { ...d, nakshatra: { ...d.nakshatra, nameStyle: 'devanagari' } }), lang: LANG(m) }
}

/** A Kuja reference as the Kuja table names it: the Lagna by its Sanskrit name in every mode, Mo and Ve as grahas. */
export function referenceName(r: KujaReference, mode: LabelMode): Name {
  if (r === 'As') return mode === 'hi' ? { text: 'लग्न', other: 'Lagna', lang: 'sa-Deva' } : { text: 'Lagna', other: 'लग्न', lang: 'sa-Latn' }
  return { text: pointName(r, mode), other: mode === 'en' ? pointName(r, 'iast') : pointEnglish(r), lang: LANG(mode) }
}

// ---------------------------------------------------------------------------------------------------
// Rule copy (S3 §8.2, §8.3)
// ---------------------------------------------------------------------------------------------------

export interface RuleCopy {
  label: string
  source: string
  /** The fuller citation, for the source's `title`. */
  sourceFull: string
}

const rule = (label: string, source: string, sourceFull = source): RuleCopy => ({ label, source, sourceFull })

const KOOTA_RULES: Readonly<Record<string, RuleCopy>> = {
  'KOOTA-VARNA-MC': rule(
    'Groom equal or higher 1',
    'Muhūrta Cintāmaṇi 6.22',
    'Muhūrta Cintāmaṇi 6.22, with the Daivajña-manohara’s points quoted in the Pīyūṣadhārā on it; Basistha Tiwari, Analysis of Marriage through Astrology, p. 148',
  ),
  'KOOTA-VARNA-MC-HALF': rule('Groom higher 1, equal ½', 'Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.22', '“ke ’py āhuḥ sadṛśe dalam”: some give half for equal varṇas, in the Daivajña-manohara verse quoted in the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.22'),
  'KOOTA-VASHYA-5CLASS': rule('Five classes, half signs', 'Basistha Tiwari, p. 148', 'Basistha Tiwari, Analysis of Marriage through Astrology, p. 148; Bṛhat Parāśara Horā Śāstra 4.17–20'),
  'KOOTA-TARA-BOTH': rule('Counted both ways', 'Muhūrta Cintāmaṇi 6.24'),
  'KOOTA-TARA-BRIDE-TO-GROOM': rule('Kaśyapa: bride to groom only', 'Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.24', 'Kaśyapa, quoted in the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.24'),
  'KOOTA-YONI-14': rule('Fourteen yonis', 'Muhūrta Cintāmaṇi 6.25–26', 'Muhūrta Cintāmaṇi 6.25–26: the enemy pairs of 6.26 graded by the Daivajña-manohara; the other cells from software tables'),
  'KOOTA-MAITRI-NAISARGIKA': rule('Natural relation of the lords', 'Muhūrta Cintāmaṇi 6.27–28'),
  'KOOTA-GANA-PITAMBARA': rule('Pītāmbarā cakra', 'Pītāmbarā on Muhūrta Cintāmaṇi 6.30'),
  'KOOTA-GANA-DM': rule(
    'Daivajña-manohara',
    'Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.30',
    'The Daivajña-manohara verse quoted in the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.30; Deva bride with Manuṣya groom 4 as printed by Basistha Tiwari, p. 153',
  ),
  'KOOTA-GANA-TRANSPOSED': rule('Pītāmbarā, roles swapped', 'software (Maitreya, PyJHora)'),
  'KOOTA-BHAKOOT-MC': rule('2/12, 5/9, 6/8 give 0', 'Muhūrta Cintāmaṇi 6.31'),
  'KOOTA-NADI-MC': rule('Same nāḍī gives 0', 'Muhūrta Cintāmaṇi 6.34'),
}

const DOSHA_RULES: Readonly<Record<string, RuleCopy>> = {
  'DOSHA-NADI': rule('Same nāḍī', 'Muhūrta Cintāmaṇi 6.34'),
  'DOSHA-BHAKOOT': rule('Signs 2/12, 5/9 or 6/8', 'Muhūrta Cintāmaṇi 6.31'),
  'DOSHA-GANA': rule('One partner Rākṣasa', 'Muhūrta Cintāmaṇi 6.30'),
  // The source shown is the house set's own (`kujaDoshaSource`); this is the default's.
  'DOSHA-KUJA': rule('Mars in the set for either partner', 'the “lagne vyaye…” verse'),
}

/** Each exception's and cancellation's setting (the catalogue key and value its label is read from). */
export const EXCEPTION_VALUES: Readonly<Record<string, { key: string; value: string }>> = {
  'NADI-X-RASHI-AIKYA': { key: 'matching.doshas.nadiExceptions', value: 'rashiAikya' },
  'NADI-X-NAKSHATRA-AIKYA': { key: 'matching.doshas.nadiExceptions', value: 'nakshatraAikya' },
  'NADI-X-PADA-BHEDA': { key: 'matching.doshas.nadiExceptions', value: 'padaBheda' },
  'BHAKOOT-X-EKADHIPATYA': { key: 'matching.doshas.bhakootExceptions', value: 'ekadhipatya' },
  'BHAKOOT-X-RASHISHA-MAITRI': { key: 'matching.doshas.bhakootExceptions', value: 'rashishaMaitri' },
  'BHAKOOT-X-AMSHESHA-MAITRI': { key: 'matching.doshas.bhakootExceptions', value: 'amsheshaMaitri' },
  'BHAKOOT-X-AMSHESHA-BALA-MAITRI': { key: 'matching.doshas.bhakootExceptions', value: 'amsheshaBalaMaitri' },
  'BHAKOOT-X-TARA-SHUDDHI': { key: 'matching.doshas.bhakootExceptions', value: 'taraShuddhi' },
  'BHAKOOT-X-RASHI-VASHYA': { key: 'matching.doshas.bhakootExceptions', value: 'rashiVashya' },
  'BHAKOOT-X-MITRA-SHADASHTAKA': { key: 'matching.doshas.bhakootExceptions', value: 'mitraShadashtaka' },
  'BHAKOOT-X-SHUBHA-DVIRDVADASHA': { key: 'matching.doshas.bhakootExceptions', value: 'shubhaDvirdvadasha' },
  'GANA-X-LORDS-MAITRI': { key: 'matching.doshas.ganaExceptions', value: 'lordsMaitri' },
  'GANA-X-GARGA': { key: 'matching.doshas.ganaExceptions', value: 'garga' },
  'GANA-X-RASHI-AIKYA': { key: 'matching.doshas.ganaExceptions', value: 'rashiAikya' },
  'KUJA-X-HOUSE-SIGN': { key: 'matching.kuja.cancellations', value: 'houseSign' },
  'KUJA-X-LEO-AQ': { key: 'matching.kuja.cancellations', value: 'leoAquarius' },
  'KUJA-X-OWN-EXALT': { key: 'matching.kuja.cancellations', value: 'ownExalt' },
  'KUJA-X-YUTI-JU-MO': { key: 'matching.kuja.cancellations', value: 'yutiJupiterMoon' },
  'KUJA-X-JU-ME': { key: 'matching.kuja.cancellations', value: 'jupiterMercury' },
  'KUJA-X-CN-LE': { key: 'matching.kuja.cancellations', value: 'cancerLeo' },
  'KUJA-X-PARIJATA': { key: 'matching.kuja.cancellations', value: 'parijata' },
  'KUJA-X-7PI-8AQ': { key: 'matching.kuja.cancellations', value: 'pisAqMc' },
}

/**
 * The source shown for each exception and cancellation (S3 §8.3): the engine's `source` string in IAST, nothing added
 * or dropped (test/ui/compare.test.ts holds each to the engine's work and verse or page).
 */
export const EXCEPTION_SOURCES: Readonly<Record<string, string>> = {
  'NADI-X-RASHI-AIKYA': 'Muhūrta Cintāmaṇi 6.37',
  'NADI-X-NAKSHATRA-AIKYA': 'Muhūrta Cintāmaṇi 6.37',
  'NADI-X-PADA-BHEDA': 'Muhūrta Cintāmaṇi 6.37',
  'GANA-X-RASHI-AIKYA': 'Muhūrta Cintāmaṇi 6.37',
  'BHAKOOT-X-EKADHIPATYA': 'Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-RASHISHA-MAITRI': 'Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-AMSHESHA-BALA-MAITRI': 'Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-TARA-SHUDDHI': 'Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-AMSHESHA-MAITRI': 'Vasiṣṭha (Jaganmohana) in the commentary on Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-RASHI-VASHYA': 'Muhūrta Cintāmaṇi 6.32, as read by Tiwari',
  'BHAKOOT-X-MITRA-SHADASHTAKA': 'Jaganmohana in the commentary on Muhūrta Cintāmaṇi 6.32',
  'BHAKOOT-X-SHUBHA-DVIRDVADASHA': 'Vasiṣṭha and Kaśyapa (Jaganmohana) in the commentary on Muhūrta Cintāmaṇi 6.32',
  'GANA-X-LORDS-MAITRI': 'Muhūrta Cintāmaṇi 6.33',
  'GANA-X-GARGA': 'Garga in the commentary on Muhūrta Cintāmaṇi 6.30',
  'KUJA-X-HOUSE-SIGN': 'B. V. Raman, Muhurtha (1948), pp. 99–100',
  'KUJA-X-LEO-AQ': 'B. V. Raman, Muhurtha (1948), p. 100',
  'KUJA-X-YUTI-JU-MO': 'B. V. Raman, Muhurtha (1948), p. 100',
  'KUJA-X-OWN-EXALT': 'Trivedi, An Insight into Kuja Dosha, p. 103',
  'KUJA-X-CN-LE': 'Trivedi, An Insight into Kuja Dosha, p. 103',
  'KUJA-X-JU-ME': 'Jātaka Candrikā (Kālidāsa), quoted by Trivedi, p. 104',
  'KUJA-X-PARIJATA': 'Muhūrta Pārijāta, quoted by Trivedi, p. 104',
  'KUJA-X-7PI-8AQ': 'Trivedi, p. 104 (attributed to Muhūrta Cintāmaṇi; not found there)',
  'KUJA-X-SAMYA': 'B. V. Raman, Muhurtha (1948), p. 99',
  'KUJA-X-NATAL-CANCELLED': 'the natal cancellations under Kuja doṣa',
}

/** The two match-level Kuja rows, which have no setting (compatibility §3.4). */
const KUJA_MATCH_LABELS: Readonly<Record<string, string>> = {
  'KUJA-X-SAMYA': 'Both partners have Kuja doṣa',
  'KUJA-X-NATAL-CANCELLED': 'Cancelled in the chart of each partner who has it',
}

const CATALOGUE_ITEMS: readonly SettingMeta[] = CALC_SETTING_CATALOGUE.flatMap((g) => g.items)

/** A matching setting's catalogue item (read at run time, never copied: a relabel there shows here). */
export function catalogueItem(key: string): SettingMeta {
  const item = CATALOGUE_ITEMS.find((i) => i.technical.key === key)
  if (!item) throw new RangeError(`compare: no catalogue item ${key}`)
  return item
}

function catalogueOption(key: string, value: unknown): { label: string; note: string | null } {
  const o = catalogueItem(key).options?.find((x) => x.value === value)
  if (!o) throw new RangeError(`compare: no catalogue option ${key} = ${String(value)}`)
  return { label: curly(o.label), note: o.note === undefined ? null : curly(o.note) }
}

/**
 * Copy of a rule ID the engine emits (label, source shown, fuller citation); throws on an unknown ID. The label's
 * figures follow `numerals` (`figures`: "2/12, 5/9, 6/8 give 0" reads "२/१२, ५/९, ६/८ give ०" beside the Between box's
 * "६/८"); the source and its fuller citation are citations and keep their Latin digits (U6 §1 Numerals).
 */
export function ruleCopy(ruleId: string, numerals: Numerals = 'latin'): RuleCopy {
  const c = ruleCopyLatin(ruleId)
  return numerals === 'latin' ? c : { ...c, label: figures(c.label, numerals) }
}

function ruleCopyLatin(ruleId: string): RuleCopy {
  const k = KOOTA_RULES[ruleId] ?? DOSHA_RULES[ruleId]
  if (k) return k
  const src = EXCEPTION_SOURCES[ruleId]
  const match = KUJA_MATCH_LABELS[ruleId]
  if (src !== undefined && match !== undefined) return rule(match, src)
  const setting = EXCEPTION_VALUES[ruleId]
  if (src !== undefined && setting) {
    const o = catalogueOption(setting.key, setting.value)
    return rule(o.label, src, o.note ?? src)
  }
  throw new RangeError(`compare: no copy for ${ruleId}`)
}

/** The source of DOSHA-KUJA: the house set's own verse (the catalogue option's note), its fuller citation the title. */
function kujaDoshaSource(calc: CalcSettings): Pick<RuleCopy, 'source' | 'sourceFull'> {
  const item = catalogueItem('matching.kuja.houseSet')
  const o = catalogueOption('matching.kuja.houseSet', calc.matching.kuja.houseSet)
  const full = item.disputed?.sources.find((s) => s.startsWith(`${o.label}:`))
  return { source: o.note ?? o.label, sourceFull: curly(full ?? o.note ?? o.label) }
}

// ---------------------------------------------------------------------------------------------------
// The request and the identity guard (S3 §2)
// ---------------------------------------------------------------------------------------------------

function withoutChoice(input: ChartInput): ChartInput {
  const { offsetChoice: _choice, ...rest } = input
  return rest
}

/**
 * The input that computed the chart the user sees (S3 §2), which `chart.input` of a saved chart is not (it is the
 * stored input: a reading, a pin for a changed time setting and an iṣṭakāla's clock time are left out). It mirrors
 * model/openChart.ts `computeSaved` branch by branch (Request E17: record the input on the context instead).
 */
export function matchInputOf(o: Pick<OpenedChart, 'chart' | 'saved'>): ChartInput {
  const ctx = isSavedContext(o.saved) ? o.saved : null
  if (!ctx) return o.chart.input
  const use = ctx.use
  switch (use.kind) {
    case 'current': {
      const choice = ctx.input.offsetChoice
      // After a stale offset choice the fallback computed the input without it (the time resolves on its own now).
      if (choice && !sameOffset(choice.offsetMinutes, o.chart.time.offsetMinutes ?? Number.NaN)) return withoutChoice(ctx.input)
      return ctx.input
    }
    case 'pinned':
      return { ...ctx.input, pinnedResolution: pinOf(ctx.resolved) }
    case 'unresolved':
      if (use.reading === 'choice') return { ...withoutChoice(ctx.input), offsetChoice: { offsetMinutes: o.chart.time.offsetMinutes ?? ctx.resolved.offsetMinutes } }
      return { ...ctx.input, pinnedResolution: pinOf(ctx.resolved) }
    case 'ishtakala': {
      const { ishtakala: _ik, ...clock } = ctx.input
      return { ...clock, dateTime: use.wall, timeMode: 'fixedOffset', fixedOffsetMinutes: ctx.resolved.offsetMinutes }
    }
  }
}

/** The `computeMatch` request: the tab's chart in `role`, the partner in the other, both under `calc`. */
export function matchRequest(tab: Pick<OpenedChart, 'chart' | 'saved'>, partner: Pick<OpenedChart, 'chart' | 'saved'>, role: Role, calc: CalcSettings): ComputeMatchRequest {
  const own = matchInputOf(tab)
  const other = matchInputOf(partner)
  return role === 'bride' ? { bride: own, groom: other, settings: calc } : { bride: other, groom: own, settings: calc }
}

const MOON_TOL_DEG = 1e-9

const arc = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

/** The match was computed for the two charts on screen: each partner's Moon is the chart's own, to 1e-9°. */
export function sameMoment(m: Pick<MatchResult, 'profiles'>, bride: Pick<ChartResult, 'bodies'>, groom: Pick<ChartResult, 'bodies'>): boolean {
  return arc(m.profiles.bride.lon, bride.bodies.Mo.lon) <= MOON_TOL_DEG && arc(m.profiles.groom.lon, groom.bodies.Mo.lon) <= MOON_TOL_DEG
}

// ---------------------------------------------------------------------------------------------------
// The basis formats (compatibility §2, §3.4)
// ---------------------------------------------------------------------------------------------------

export type BasisParts =
  | { kind: 'classes'; bride: string; groom: string }
  | { kind: 'counts'; bg: number; gb: number }
  | { kind: 'lords'; bride: SevenPlanetId; groom: SevenPlanetId; rel: readonly ['F' | 'N' | 'E', 'F' | 'N' | 'E'] | 'same' }
  | { kind: 'kuja'; bride: readonly KujaToken[]; groom: readonly KujaToken[] }

/** A reference of a Kuja basis part: in the set in every possibility (`sure`), or in some (`?`). */
export interface KujaToken {
  ref: KujaReference
  sure: boolean
}

const CLASS_SETS: Readonly<Record<string, readonly string[]>> = {
  varna: Object.keys(VARNA_NAMES),
  vashya: Object.keys(VASHYA_NAMES),
  yoni: Object.keys(YONI_NAMES),
  gana: Object.keys(GANA_NAMES),
  nadi: Object.keys(NADI_NAMES),
}

const COUNT_MAX: Readonly<Record<string, number>> = { tara: 9, bhakoot: 12 }

function bad(name: string, basis: string): never {
  throw new RangeError(`compare: unreadable ${name} basis "${basis}"`)
}

function kujaPart(name: string, basis: string, s: string): KujaToken[] {
  if (s === '-') return []
  const out: KujaToken[] = []
  for (const t of s.split(',')) {
    const m = /^(As|Mo|Ve)(\?)?$/.exec(t)
    if (!m) bad(name, basis)
    const ref = m[1] as KujaReference
    if (out.some((x) => x.ref === ref)) bad(name, basis)
    out.push({ ref, sure: m[2] === undefined })
  }
  const order = out.map((x) => ['As', 'Mo', 'Ve'].indexOf(x.ref))
  if (order.some((x, i) => i > 0 && x <= (order[i - 1] ?? -1))) bad(name, basis)
  return out
}

/** Read a basis string in the one format spec §2 (kūṭas) or §3.4 (`kuja`) defines for it; throws a RangeError otherwise. */
export function parseBasis(name: KootaName | 'kuja', basis: string): BasisParts {
  if (name === 'kuja') {
    const m = /^([^/]+)\/([^/]+)$/.exec(basis)
    if (!m) bad(name, basis)
    return { kind: 'kuja', bride: kujaPart(name, basis, m[1] ?? ''), groom: kujaPart(name, basis, m[2] ?? '') }
  }
  const classes = CLASS_SETS[name]
  if (classes) {
    const m = /^([A-Za-z]+)\/([A-Za-z]+)$/.exec(basis)
    if (!m || !classes.includes(m[1] ?? '') || !classes.includes(m[2] ?? '')) bad(name, basis)
    return { kind: 'classes', bride: m[1] as string, groom: m[2] as string }
  }
  const max = COUNT_MAX[name]
  if (max !== undefined) {
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(basis)
    const bg = Number(m?.[1])
    const gb = Number(m?.[2])
    if (!m || !(bg >= 1 && bg <= max && gb >= 1 && gb <= max)) bad(name, basis)
    return { kind: 'counts', bg, gb }
  }
  if (name === 'grahaMaitri') {
    const m = /^([A-Z][a-z])\/([A-Z][a-z]) (?:(same)|([FNE])\/([FNE]))$/.exec(basis)
    const ids: readonly string[] = SEVEN_PLANET_IDS
    if (!m || !ids.includes(m[1] ?? '') || !ids.includes(m[2] ?? '')) bad(name, basis)
    const p = m[1] as SevenPlanetId
    const q = m[2] as SevenPlanetId
    if (m[3] === 'same') {
      if (p !== q) bad(name, basis)
      return { kind: 'lords', bride: p, groom: q, rel: 'same' }
    }
    if (p === q) bad(name, basis)
    return { kind: 'lords', bride: p, groom: q, rel: [m[4] as 'F' | 'N' | 'E', m[5] as 'F' | 'N' | 'E'] }
  }
  return bad(name, basis)
}

// ---------------------------------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------------------------------

/** Guṇas with the half as "½": the integer part (empty for ½ alone) in the numerals in force, and whether a half follows. */
export function pointsParts(x: number, numerals: Numerals): { whole: string; half: boolean } {
  const whole = Math.floor(x + 1e-9)
  const half = Math.abs(x - whole - 0.5) < 1e-9
  if (!half && Math.abs(x - whole) > 1e-9) throw new RangeError(`compare: ${x} is not a multiple of ½`)
  return { whole: half && whole === 0 ? '' : toNumerals(String(whole), numerals), half }
}

/** The points as one string ("1½", "½", "8"). */
export function pointsText(x: number, numerals: Numerals): string {
  const p = pointsParts(x, numerals)
  return `${p.whole}${p.half ? '½' : ''}`
}

/** The points as a screen reader says them: "8", "1 and a half", "a half" (never the "½" glyph). */
export function pointsSpoken(x: number, numerals: Numerals): string {
  const p = pointsParts(x, numerals)
  if (!p.half) return p.whole
  return p.whole === '' ? 'a half' : `${p.whole} and a half`
}

/**
 * The announcement of a computed match (S3 §7). A total the unknown birth day changes says it is the working moment's
 * (`vary(m.totalVaries, …)`, S3 §6 Unknown birth time); a total the day cannot change is said plainly.
 */
export function matchAnnouncement(m: Pick<MatchResult, 'total' | 'max' | 'partial' | 'totalVaries'>, numerals: Numerals, workingMoment = false): string {
  const moment = vary(m.totalVaries, workingMoment) !== null
  return `Aṣṭakūṭa: ${pointsSpoken(m.total, numerals)} of ${toNumerals(String(m.max), numerals)} guṇas${moment ? ' at the working moment' : ''}${m.partial ? ', partial' : ''}.`
}

// ---------------------------------------------------------------------------------------------------
// The working moment (S3 §6 Unknown birth time; compatibility §5.2, §5.2.1)
// ---------------------------------------------------------------------------------------------------

/**
 * Whether the match was read at a working moment: a shown chart's birth time is unknown, so its Moon is the Moon at
 * the time taken for that day (compatibility §5.2). Which values the day changes is the engine's to say (§5.2.1:
 * `KootaScore.varies`, `totalVaries`, `meetsVaries`, `MatchDosha.varies`, `MatchException.varies`, `MoonProfile.open`;
 * ruling W8); this only says that a result without those fields was read at one (`vary`). Kuja is not read that way:
 * the engine assesses it over the whole day and says "undetermined" itself (a null).
 */
export function atWorkingMoment(bride: Pick<ChartResult, 'input'>, groom: Pick<ChartResult, 'input'>): boolean {
  return bride.input.timeKnown === false || groom.input.timeKnown === false
}

/**
 * How a value read at the working moment is marked (ruling W8: what varies is marked, and only that). `'changes'`: the
 * engine says the birth day changes it (its §5.2.1 field is true). `'may'`: the engine did not say (the field is
 * absent, which its contract reads "not computed: say may"; IPC always sets it) and the value was read at a working
 * moment. `null`: certain, never marked (the field is false, or both birth times are known).
 */
export type Vary = 'changes' | 'may' | null

/** The mark of a value from its engine field (`varies`, `totalVaries`, `meetsVaries`); see `Vary`. */
export function vary(engine: boolean | undefined, workingMoment: boolean): Vary {
  if (engine === true) return 'changes'
  return engine === undefined && workingMoment ? 'may' : null
}

/**
 * The title of the varies mark on a value whose determinacy the engine did not give (`Vary` `'may'`): the shared
 * unknown-time title's own words (planetFacts `VARIES_TITLE`, "The birth time is unknown: this is the working chart’s
 * value, and it changes with the birth time."), with "may give another" in place of "changes", which the engine has not
 * said (appended after it, the sentence would contradict it).
 */
export const VARIES_MAY_TITLE = 'The birth time is unknown: this is the working chart’s value, and another time of that day may give another.'

/**
 * The title of every "undetermined" the view writes (ruling W16, the shared varies mark; the engine's null: a doṣa or
 * exception state, a Kuja In the set or Cancelled, a Kuja basis reference, a cancellation that holds for part of the
 * day). Not `VARIES_TITLE`: an undetermined fact is no working chart's value (at the working moment the bride's Mars of
 * E11-KUJA-DAY-01 is 12th from her Moon, in the set), it is what the moments of the day disagree on.
 */
export const UNDETERMINED_TITLE = 'The birth time is unknown: this holds at some times of that day and not at others.'

/** The title of a `Vary` mark: the shared unknown-time title where the engine says the day changes the value. */
export function varyTitle(v: Exclude<Vary, null>): string {
  return v === 'changes' ? VARIES_TITLE : VARIES_MAY_TITLE
}

/**
 * The total's threshold line: "Threshold 18 (a convention): met", and "… not met at the working moment" only when the
 * day changes whether it is met (`meetsVaries`): a total that varies while every value meets 18 is "met", all day.
 */
export function thresholdText(m: Pick<MatchResult, 'threshold'>, numerals: Numerals, workingMoment = false): string {
  const moment = vary(m.threshold.meetsVaries, workingMoment) !== null
  return `Threshold ${toNumerals(String(m.threshold.value), numerals)} (a convention): ${m.threshold.meets ? 'met' : 'not met'}${moment ? ' at the working moment' : ''}`
}

/** Which partner's birth time is unknown (`chart.input.timeKnown === false`): the partners whose Moon facts can be open. */
export type Unknown = Readonly<Record<Role, boolean>>

/** Both birth times known. */
export const BOTH_KNOWN: Unknown = { bride: false, groom: false }

/** Which partner of the two shown charts has an unknown birth time. */
export function unknownOf(bride: Pick<ChartResult, 'input'>, groom: Pick<ChartResult, 'input'>): Unknown {
  return { bride: bride.input.timeKnown === false, groom: groom.input.timeKnown === false }
}

const ALL_OPEN: MoonProfileOpen = { sign: true, nakshatra: true, pada: true, navamsaSign: true, signLord: true, navamsaLord: true, varna: true, vashya: true, yoni: true, gana: true, nadi: true }
const NONE_OPEN: MoonProfileOpen = { sign: false, nakshatra: false, pada: false, navamsaSign: false, signLord: false, navamsaLord: false, varna: false, vashya: false, yoni: false, gana: false, nadi: false }

/**
 * Which facts of a partner's Moon profile the unknown birth day changes: the engine's `MoonProfile.open`
 * (compatibility §5.2.1, the partner's own day, vaśya over its 15° division). Absent for a known time (nothing open);
 * absent for an unknown one only on a result the engine did not compute it for, and then every fact is open (an
 * unknown birth time's fact is never stated as certain).
 */
export function profileOpen(p: Pick<MoonProfile, 'open'>, unknown: boolean): MoonProfileOpen {
  return p.open ?? (unknown ? ALL_OPEN : NONE_OPEN)
}

// ---------------------------------------------------------------------------------------------------
// Rows (S3 §4)
// ---------------------------------------------------------------------------------------------------

/** The Between cell: a boxed figure (a count pair) and the words after it. */
export interface Between {
  box: string | null
  parts: Part[]
  title: string | null
  /**
   * The unknown birth day changes the count the cell states (`countOpen`; ruling W8): the boxed count and its words
   * are marked as one open fact, as a card marks one (S3 §3.6, §3.7). False for a relation of the lords, whose
   * determinacy the engine does not give, and for the bases whose names carry their own marks (`Name.open`).
   */
  open: boolean
}

/**
 * Whether the unknown birth day changes the count a Between cell or the Bhakūṭa doṣa Basis states (ruling W8: a fact
 * that varies over the birth day is marked wherever it is stated). Tārā's count is read from exactly the two Moons'
 * nakṣatras, Bhakūṭa's from exactly their signs (compatibility §2.3, §2.7); with one partner's held, distinct values of
 * the other's give distinct counts (a day's Moon meets a few consecutive nakṣatras and at most two signs, never the
 * nine and twelve a count wraps at), and the match's possibilities are every pair of the two days (§5.2.1 "Pairs"). So
 * the count changes exactly when either partner's `MoonProfile.open` says its fact does (E11-VARIES-01: Tārā 3/8, then
 * 2/9; Bhakūṭa 10/4, then 9/5). Nothing is counted here (D24): the engine's open facts are only read. A relation of the
 * lords is not such a function (two lords can stand in one relation), so Grahamaitrī's is never marked from them.
 */
export function countOpen(fact: 'nakshatra' | 'sign', bride: Pick<MoonProfileOpen, 'nakshatra' | 'sign'>, groom: Pick<MoonProfileOpen, 'nakshatra' | 'sign'>): boolean {
  return bride[fact] || groom[fact]
}

export interface KootaRow {
  name: KootaName
  label: Name
  bride: Name | null
  groom: Name | null
  /**
   * The Bride or Groom cell states a fact of that partner's Moon that the unknown birth day changes, and is marked as
   * the card marks an open fact (S3 §3.6): the engine's `MoonProfile.open` (compatibility §5.2.1) of the fact the cell
   * states: a class cell its class (varṇa, vaśya, yoni, gaṇa, nāḍī), Tārā's the nakṣatra, Bhakūṭa's the sign,
   * Grahamaitrī's the sign lord.
   */
  open: { bride: boolean; groom: boolean }
  between: Between | null
  points: { whole: string; half: boolean }
  /**
   * The day changes the points (`KootaScore.varies`; `Vary`): the figure is drawn in the shared varies mark (ruling W16);
   * null for points that hold all day.
   */
  varies: Vary
  max: string
  rule: RuleCopy
}

/** The basis letters of the lords' natural relation, as the relation keys of the one relation table (model/dasha.ts). */
const REL_KEY: Readonly<Record<'F' | 'N' | 'E', 'friend' | 'neutral' | 'enemy'>> = { F: 'friend', N: 'neutral', E: 'enemy' }
const REL_AS: Readonly<Record<'F' | 'N' | 'E', string>> = { F: 'as a friend', N: 'as neutral', E: 'as an enemy' }

/**
 * A relation of the lords in the label mode, by the one per-label-mode relation table (W2: model/dasha.ts
 * `relationName`, built on `DIGNITY_NAMES`, which the Daśā "Between the lords" and the Grahas table's Dignity column
 * also read: Friend / Mitra / मित्र, Neutral / Sama / सम, Enemy / Śatru / शत्रु), never a second vocabulary. Only the
 * title is assembled here: the other forms and the direction it is read in (`sentence`: "Mercury regards Mars as
 * neutral (naisargika)").
 */
function lordsRelation(x: 'F' | 'N' | 'E', mode: LabelMode, sentence: string): Name {
  const key = REL_KEY[x]
  const en = relationName(key, 'en').text
  const iast = relationName(key, 'iast').text
  const deva = relationName(key, 'hi').text
  const other = mode === 'hi' ? `${iast} · ${en.toLowerCase()}` : mode === 'iast' ? `${deva} · ${en.toLowerCase()}` : `${iast} · ${deva}`
  return { text: relationName(key, mode).text, other: `${other}: ${sentence}`, lang: LANG(mode) }
}

function joinNames(names: readonly Name[], sep: string): Part[] {
  return names.flatMap((n, i) => (i === 0 ? [n] : [sep, n]))
}

const TARA_BY_REMAINDER = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhana', 'Naidhana', 'Mitra', 'ParamaMitra'] as const

/**
 * The eight kūṭa rows, in MC 6.21 order, from the engine's scores and profiles (bride first). `unknown` (`unknownOf`):
 * the partners whose birth time is unknown. A row's points are marked only where the engine says the day changes them
 * (`KootaScore.varies`), a Bride or Groom cell is marked only where the partner's `MoonProfile.open` says the day
 * changes the fact it states, and Tārā's and Bhakūṭa's Between count only where the day changes it (`countOpen`;
 * ruling W8).
 */
export function kootaRows(m: MatchResult, mode: LabelMode, d: DisplaySettings, unknown: Unknown = BOTH_KNOWN): KootaRow[] {
  const num = (s: string): string => toNumerals(s, d.format.numerals)
  const b = m.profiles.bride
  const g = m.profiles.groom
  const ob = profileOpen(b, unknown.bride)
  const og = profileOpen(g, unknown.groom)
  const workingMoment = unknown.bride || unknown.groom
  const fact = (f: keyof MoonProfileOpen): KootaRow['open'] => ({ bride: ob[f], groom: og[f] })
  return KOOTA_ROWS.map(({ name }) => {
    const k = m.kootas[name]
    if (!k) throw new RangeError(`compare: the match has no ${name} kūṭa`)
    const basis = parseBasis(name, k.basis)
    let bride: Name | null = null
    let groom: Name | null = null
    let cells: KootaRow['open'] = { bride: false, groom: false }
    let between: Between | null = null
    if (basis.kind === 'classes') {
      const kind = name as 'varna' | 'vashya' | 'yoni' | 'gana' | 'nadi'
      bride = className(kind, basis.bride, mode)
      groom = className(kind, basis.groom, mode)
      cells = fact(kind)
    } else if (basis.kind === 'counts' && name === 'tara') {
      bride = nakshatra(b.nakshatra, d)
      groom = nakshatra(g.nakshatra, d)
      cells = fact('nakshatra')
      const t1 = TARA_BY_REMAINDER[basis.bg - 1]
      const t2 = TARA_BY_REMAINDER[basis.gb - 1]
      if (!t1 || !t2) bad(name, k.basis)
      const n1 = taraName(t1, mode)
      const n2 = taraName(t2, mode)
      const lang: Name['lang'] = mode === 'hi' ? 'sa-Deva' : 'sa-Latn'
      between = { box: num(`${basis.bg}/${basis.gb}`), parts: joinNames([{ ...n1, lang }, { ...n2, lang }], ' / '), title: null, open: countOpen('nakshatra', ob, og) }
    } else if (basis.kind === 'counts' && name === 'bhakoot') {
      bride = sign(b.sign, mode)
      groom = sign(g.sign, mode)
      cells = fact('sign')
      const term = BHAKOOT_TERMS[`${basis.bg}/${basis.gb}`]
      between = { box: num(`${basis.bg}/${basis.gb}`), parts: term ? [sa(term, mode)] : [], title: null, open: countOpen('sign', ob, og) }
    } else if (basis.kind === 'lords') {
      bride = graha(basis.bride, mode)
      groom = graha(basis.groom, mode)
      cells = fact('signLord')
      const P = pointEnglish(basis.bride)
      const Q = pointEnglish(basis.groom)
      if (basis.rel === 'same') between = { box: null, parts: ['same lord'], title: `${P} is the lord of both Moon signs (naisargika)`, open: false }
      else {
        const [x, y] = basis.rel
        const xs = `${P} regards ${Q} ${REL_AS[x]} (naisargika)`
        const ys = `${Q} regards ${P} ${REL_AS[y]} (naisargika)`
        between = { box: null, parts: [lordsRelation(x, mode, xs), ' / ', lordsRelation(y, mode, ys)], title: `${P} regards ${Q} ${REL_AS[x]}; ${Q} regards ${P} ${REL_AS[y]} (naisargika)`, open: false }
      }
    } else bad(name, k.basis)
    return { name, label: kootaName(name, mode), bride, groom, open: cells, between, points: pointsParts(k.points, d.format.numerals), varies: vary(k.varies, workingMoment), max: num(String(k.max)), rule: ruleCopy(k.ruleId, d.format.numerals) }
  })
}

// ---------------------------------------------------------------------------------------------------
// Doṣas (S3 §3.7, §4.3)
// ---------------------------------------------------------------------------------------------------

export type DoshaState = 'present' | 'absent' | 'undetermined'
export type ExceptionState = 'applies' | 'does not apply' | 'undetermined'

export interface ExceptionRow {
  ruleId: string
  label: string
  state: ExceptionState
  /**
   * The day changes whether it applies (`MatchException.varies`, compatibility §5.2.1; `Vary`): the state word is drawn
   * in the shared varies mark (ruling W16); null for a state that holds all day, an undetermined one (marked as every
   * "undetermined" is) and the Kuja rows (the engine's nulls).
   */
  varies: Vary
  source: string
  sourceFull: string
}

export interface DoshaRow {
  ruleId: string
  name: Name
  /** The basis: names and English words; a boxed count for Bhakūṭa. */
  basis: Between
  /**
   * The same basis for layout, where it has no boxed count: the bride's half, then the groom's, each a list of tokens (a
   * class name, or a reference with its "not assessed" / "undetermined"). A cell too narrow for the whole line breaks
   * between the halves, then between tokens, never inside one (an unknown-time Kuja basis is wider than its column).
   * Null for Bhakūṭa's boxed count, and for a Kuja basis that is one empty value (`basis.parts`, W15).
   */
  halves: readonly [Part[][], Part[][]] | null
  state: DoshaState
  /**
   * The day changes whether it is present (`MatchDosha.varies` of the Moon-read Nāḍī, Bhakūṭa and Gaṇa doṣas,
   * compatibility §5.2.1; `Vary`): the state word is drawn in the shared varies mark (ruling W16); null for a state that
   * holds all day, and always for Kuja (the engine assesses it over the day: its null is "undetermined").
   */
  varies: Vary
  rule: RuleCopy
  exceptions: ExceptionRow[]
  /**
   * The condition every listed exception shares and no label states (`EXCEPTION_NOTES`), drawn as a muted row under
   * them; null where the doṣa has none, or lists no exception.
   */
  note: string | null
  /** The sentence of the exceptions the settings leave off, or null. */
  moreOff: string | null
}

/**
 * The condition every exception of a doṣa shares and its label does not state (S3 §3.7), by the doṣa's rule ID. Each
 * Bhakūṭa exception counts only when the nāḍīs differ: compatibility §3.2 makes every row `nadiShuddhi and <condition>`
 * (the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32, p. 343). Unsaid, "Navāṃśa lords the same or mutual friends: does not
 * apply" beside two cards whose navāṃśa lords are Mars and Jupiter, mutual friends, read as the app's error on any pair
 * with one nāḍī (Wave 2A residue). The sentence states the rule, never an outcome (D24), so it stands under the listed
 * exceptions whatever they say. The catalogue note of `matching.doshas.bhakootExceptions` states the same condition; the
 * unit test holds the two together. The verse stays in Latin digits under Devanagari numerals (a citation, U6 §1).
 */
export const EXCEPTION_NOTES: Readonly<Record<string, string>> = {
  'DOSHA-BHAKOOT': 'Each exception counts only when the nāḍīs differ (Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32).',
}

/** The Kuja doṣa Basis's empty values (W15): one partner's half, and the whole cell when neither has a reference. */
export const KUJA_BASIS_NONE = {
  half: 'No reference has Mars in the set',
  both: 'No reference of either partner has Mars in the set',
} as const

const noneValue = (title: string): NoneValue => ({ text: '—', none: true, title })

const tri = <T extends string>(v: boolean | null, yes: T, no: T, unknown: T): T => (v === true ? yes : v === false ? no : unknown)

const EXCEPTION_KIND: Readonly<Record<string, 'nadi' | 'bhakoot' | 'gana'>> = { 'DOSHA-NADI': 'nadi', 'DOSHA-BHAKOOT': 'bhakoot', 'DOSHA-GANA': 'gana' }

/** How many of a list's catalogue options the settings leave off (S3 §3.7, §3.8). */
export function moreOff(kind: 'nadi' | 'bhakoot' | 'gana' | 'kuja', calc: CalcSettings): number {
  const key = kind === 'kuja' ? 'matching.kuja.cancellations' : `matching.doshas.${kind}Exceptions`
  const on = kind === 'kuja' ? calc.matching.kuja.cancellations.length : calc.matching.doshas[`${kind}Exceptions`].length
  return Math.max(0, (catalogueItem(key).options?.length ?? 0) - on)
}

/** "1 more exception is turned off in Settings" / "<k> more exceptions …", or null for none. */
export function moreOffText(k: number, word: 'exception' | 'cancellation', numerals: Numerals): string | null {
  if (k <= 0) return null
  return k === 1 ? `1 more ${word} is turned off in Settings` : `${toNumerals(String(k), numerals)} more ${word}s are turned off in Settings`
}

/**
 * A Kuja basis half's tokens: a reference, then " not assessed" (the engine leaves it out: a certain fact, plain) or
 * "undetermined" in the varies mark (`OpenWord`, ruling W16; the reference itself never varies and keeps its ink). A
 * half with no reference (the engine's `-`: every reference out of the set) is the empty value (`NoneValue`, W15).
 */
function kujaBasisHalves(basis: Extract<BasisParts, { kind: 'kuja' }>, kuja: MatchResult['kuja'], mode: LabelMode): [Part[][], Part[][]] {
  const half = (tokens: readonly KujaToken[], k: KujaResult): Part[][] => {
    if (!tokens.length) return [[noneValue(KUJA_BASIS_NONE.half)]]
    return tokens.map((t) => {
      const said: Part[] = [referenceName(t.ref, mode)]
      if (!t.sure) said.push(...(k.unavailable.includes(t.ref) ? [' not assessed'] : [' ', { text: 'undetermined', word: true } as const]))
      return said
    })
  }
  return [half(basis.bride, kuja.bride), half(basis.groom, kuja.groom)]
}

/** The halves as one run: tokens joined ", ", the halves " / " (the cell's text, as it reads on one line). */
function basisRun(halves: readonly (readonly Part[][])[]): Part[] {
  return halves.flatMap((h, i) => [...(i > 0 ? [' / '] : []), ...h.flatMap((tok, j) => (j > 0 ? [', ', ...tok] : tok))])
}

/**
 * The four doṣas in the engine's order, each with its enabled exceptions (S3 §3.7). `unknown` (`unknownOf`): the
 * partners whose birth time is unknown. A Nāḍī, Bhakūṭa or Gaṇa state is marked only where the engine says the day
 * changes it (`MatchDosha.varies`, `MatchException.varies`), a class the basis names (nāḍī, gaṇa) is marked as the
 * Aṣṭakūṭa's class cell marks it (`MoonProfile.open`), and Bhakūṭa's count as its Between cell (`countOpen`); Kuja's
 * are the engine's over the whole day (a null is "undetermined", in the mark as every "undetermined" is).
 */
export function doshaRows(m: MatchResult, calc: CalcSettings, mode: LabelMode, d: DisplaySettings, unknown: Unknown = BOTH_KNOWN): DoshaRow[] {
  const numerals = d.format.numerals
  const workingMoment = unknown.bride || unknown.groom
  const ob = profileOpen(m.profiles.bride, unknown.bride)
  const og = profileOpen(m.profiles.groom, unknown.groom)
  return m.doshas.map((x) => {
    const moon = x.ruleId !== 'DOSHA-KUJA'
    const dual = DOSHA_NAMES[x.ruleId]
    if (!dual) throw new RangeError(`compare: no copy for ${x.ruleId}`)
    let basis: Between
    let halves: [Part[][], Part[][]] | null = null
    let rc = ruleCopy(x.ruleId, numerals)
    if (x.ruleId === 'DOSHA-KUJA') {
      const p = parseBasis('kuja', x.basis)
      if (p.kind !== 'kuja') bad('kuja', x.basis)
      if (!p.bride.length && !p.groom.length) {
        // Neither partner has a reference in the set: the cell is one empty value, not "— / —" (W15).
        basis = { box: null, parts: [noneValue(KUJA_BASIS_NONE.both)], title: null, open: false }
      } else {
        halves = kujaBasisHalves(p, m.kuja, mode)
        basis = { box: null, parts: basisRun(halves), title: null, open: false }
      }
      rc = { ...rc, ...kujaDoshaSource(calc) }
    } else if (x.ruleId === 'DOSHA-BHAKOOT') {
      const p = parseBasis('bhakoot', x.basis)
      if (p.kind !== 'counts') bad('bhakoot', x.basis)
      const term = BHAKOOT_TERMS[`${p.bg}/${p.gb}`]
      // The Aṣṭakūṭa's Bhakūṭa count, marked as its Between cell is (`countOpen`), beside a state the day may change.
      basis = { box: toNumerals(`${p.bg}/${p.gb}`, numerals), parts: term ? [sa(term, mode)] : [], title: null, open: countOpen('sign', ob, og) }
    } else {
      const name = x.ruleId === 'DOSHA-NADI' ? 'nadi' : 'gana'
      const p = parseBasis(name, x.basis)
      if (p.kind !== 'classes') bad(name, x.basis)
      halves = [[[{ ...className(name, p.bride, mode), open: ob[name] }]], [[{ ...className(name, p.groom, mode), open: og[name] }]]]
      basis = { box: null, parts: basisRun(halves), title: null, open: false }
    }
    const exceptions = x.exceptions.map((e) => {
      const c = ruleCopy(e.ruleId, numerals)
      return { ruleId: e.ruleId, label: c.label, state: tri<ExceptionState>(e.applies, 'applies', 'does not apply', 'undetermined'), varies: moon && e.applies !== null ? vary(e.varies, workingMoment) : null, source: c.source, sourceFull: c.sourceFull }
    })
    const kind = EXCEPTION_KIND[x.ruleId]
    const off = kind && x.present !== false ? moreOffText(moreOff(kind, calc), 'exception', numerals) : null
    const note = exceptions.length > 0 ? (EXCEPTION_NOTES[x.ruleId] ?? null) : null
    return { ruleId: x.ruleId, name: sa(dual, mode), basis, halves, state: tri<DoshaState>(x.present, 'present', 'absent', 'undetermined'), varies: moon && x.present !== null ? vary(x.varies, workingMoment) : null, rule: rc, exceptions, note, moreOff: off }
  })
}

/**
 * The Doṣa panel's note: "No doṣa is present" only when every state is absent, and "… at the working moment" when the
 * day changes one of them (a row whose state is marked); absent all day, it is said plainly.
 */
export function doshaNote(rows: readonly Pick<DoshaRow, 'state' | 'varies'>[]): string {
  const none = rows.length > 0 && rows.every((r) => r.state === 'absent')
  const moment = rows.some((r) => r.varies !== null)
  return `${none ? `No doṣa is present${moment ? ' at the working moment' : ''}. ` : ''}Listed apart: no doṣa or exception changes the guṇas.`
}

// ---------------------------------------------------------------------------------------------------
// Kuja halves (S3 §3.8, §4.4)
// ---------------------------------------------------------------------------------------------------

export interface KujaRefRow {
  ref: KujaReference
  from: Name
  /** Not assessed (birth time unknown): Mars in and In the set are one cell. */
  unavailable: boolean
  /**
   * The houses Mars stands in from here over the birth day, in words ("11th or 12th"): plain, never marked, since the
   * words already state the day's houses and no moment of the day changes them (ruling W14; S3 §3.8).
   */
  marsIn: string
  inSet: 'yes' | 'no' | 'undetermined'
  cancelled: 'yes' | 'no' | 'cancellation undetermined' | 'yes, whatever the house' | null
}

/**
 * A cancellation line's outcome (S3 §3.8), from the engine's `KujaCancellation.holds` (compatibility §4.5): `cancels`
 * (`'always'`), `nothing` (no reference is ever in the set), `no` ("does not apply": `'never'`, which a known birth time
 * and an unknown one both state as certain), `undetermined` (`'sometimes'`: it holds in some possibility of the day but
 * cancels from no reference all day; the word in the shared varies mark, as the table's "cancellation undetermined" for
 * the same day-dependence, rulings W16, W17).
 */
export type KujaOutcome = { kind: 'cancels'; refs: Part[] } | { kind: 'nothing' } | { kind: 'no' } | { kind: 'undetermined' }

export interface KujaRuleLine {
  ruleId: string
  label: string
  outcome: KujaOutcome
  source: string
  sourceFull: string
}

export interface KujaHalf {
  houses: string
  basis: 'wholeSign' | 'chalit'
  rows: KujaRefRow[]
  lines: KujaRuleLine[]
  noneEnabled: boolean
  moreOff: string | null
}

/**
 * "7th", "11th or 12th", "11th, 12th or 1st" (the houses as the engine gives them). Under Devanagari numerals the
 * words, "seventh", "eleventh or twelfth": U6 §1 Numerals replaces an ordinal that would meet a Devanagari digit
 * ("११th" mixed two scripts in one figure), and the Yogas view writes the same houses the same way (`ordinalText`).
 */
export function housesText(houses: readonly number[], numerals: Numerals): string {
  const o = houses.map((h) => ordinalText(h, numerals))
  if (o.length <= 1) return o[0] ?? ''
  return `${o.slice(0, -1).join(', ')} or ${o[o.length - 1]}`
}

/** "the Lagna", "the Moon", "Venus" in English; the bare name in IAST and Devanagari (Strength's `theGraha` rule). */
function withArticle(r: KujaReference, mode: LabelMode): Part[] {
  const n = referenceName(r, mode)
  return mode === 'en' && (r === 'As' || r === 'Mo') ? ['the ', n] : [n]
}

/** "<a>", "<a> and <b>", "<a>, <b> and <c>". */
function andList(items: readonly Part[][]): Part[] {
  return items.flatMap((p, i) => (i === 0 ? p : [i === items.length - 1 ? ' and ' : ', ', ...p]))
}

/** One partner's natal Kuja: per reference, and each enabled cancellation (S3 §3.8). */
export function kujaHalf(k: KujaResult, chart: Pick<ChartResult, 'input'>, calc: CalcSettings, mode: LabelMode, numerals: Numerals): KujaHalf {
  const timeKnown = chart.input.timeKnown !== false
  const rows: KujaRefRow[] = k.references.map((ref) => {
    const r = k.byReference[ref]
    if (!r) throw new RangeError(`compare: Kuja has no result from ${ref}`)
    const unavailable = k.unavailable.includes(ref)
    const inSet = tri(r.inSet, 'yes' as const, 'no' as const, 'undetermined' as const)
    let cancelled: KujaRefRow['cancelled']
    if (r.inSet === false) cancelled = null
    else if (r.cancelled === true) cancelled = unavailable ? 'yes, whatever the house' : 'yes'
    else if (r.cancelled === false) cancelled = 'no'
    else cancelled = 'cancellation undetermined'
    return { ref, from: referenceName(ref, mode), unavailable, marsIn: housesText(r.houses, numerals), inSet, cancelled }
  })
  const noneInSet = k.references.every((ref) => k.byReference[ref]?.inSet === false)
  const lines: KujaRuleLine[] = k.cancellations.map((c) => {
    const copy = ruleCopy(c.ruleId, numerals)
    let outcome: KujaOutcome
    if (c.applies) outcome = { kind: 'cancels', refs: andList(c.references.map((r) => [...withArticle(r, mode), ...(k.unavailable.includes(r) ? [' (whatever the house)'] : [])])) }
    else if (noneInSet) outcome = { kind: 'nothing' }
    else if (c.holds === 'never') outcome = { kind: 'no' }
    else if (c.holds === 'sometimes') outcome = { kind: 'undetermined' }
    // `holds` absent (a result the engine did not compute it for): a known time has one possibility, so not cancelling
    // is "does not apply"; an unknown one cannot tell "never" from "some of the day", and is never stated as a "no".
    else outcome = timeKnown ? { kind: 'no' } : { kind: 'undetermined' }
    return { ruleId: c.ruleId, label: copy.label, outcome, source: copy.source, sourceFull: copy.sourceFull }
  })
  return {
    houses: toNumerals(k.houses.join(', '), numerals),
    basis: k.houseBasis,
    rows,
    lines,
    noneEnabled: k.cancellations.length === 0,
    moreOff: moreOffText(moreOff('kuja', calc), 'cancellation', numerals),
  }
}

// ---------------------------------------------------------------------------------------------------
// Conventions (S3 §3.5)
// ---------------------------------------------------------------------------------------------------

export interface ConventionChip {
  key: string
  k: string
  v: Part[]
  /** The whole setting in words (the detail region); a note that names its source is a `Cite`. */
  full: NotePart[]
  /** The sources that disagree (empty when the item is not disputed). */
  sources: string[]
}

/**
 * The matching conventions in force, from the settings catalogue (S3 §3.5): "Kuja from" follows the label mode. The
 * open region's first line is the chip's own key and value ("Equal varṇas: 1 point."), then the option's note: the
 * catalogue labels carry their own colon ("Varṇa: equal varṇas"), so "<label>: <value>" would read with two.
 *
 * The figures follow `numerals` (U6 §1 Numerals, S3 §5): the value ("१ point", "१, ४, ७, ८, १२") and a note that states
 * data (the Gaṇa tables' "१ point for a Rākṣasa groom …"). A note that names the option's source (Tārā's "Muhūrta
 * Cintāmaṇi 6.24", the Kuja houses' verse) is a citation (`Cite`) and keeps its Latin digits, as do the disputed
 * `sources`.
 */
export function conventionChips(calc: CalcSettings, mode: LabelMode, numerals: Numerals): ConventionChip[] {
  const sources = (key: string): string[] => catalogueItem(key).disputed?.sources.map(curly) ?? []
  const one = (id: string, k: string, key: string, value: unknown, note: 'cites' | 'states'): ConventionChip => {
    const o = catalogueOption(key, value)
    const label = figures(o.label, numerals)
    const said: NotePart[] = o.note === null ? [] : [' (', note === 'cites' ? { text: o.note, cite: true } : figures(o.note, numerals), ')']
    return { key: id, k, v: [label], full: [`${k}: ${label}`, ...said, '.'], sources: sources(key) }
  }
  const refs = calc.matching.kuja.references.map((r) => referenceName(r, mode))
  const refKey = 'matching.kuja.references'
  return [
    one('varna', 'Equal varṇas', 'matching.ashtakoota.varnaSame', calc.matching.ashtakoota.varnaSame, 'states'),
    one('tara', 'Tārā', 'matching.ashtakoota.taraDirection', calc.matching.ashtakoota.taraDirection, 'cites'),
    one('gana', 'Gaṇa', 'matching.ashtakoota.ganaTable', calc.matching.ashtakoota.ganaTable, 'states'),
    one('houses', 'Kuja houses', 'matching.kuja.houseSet', calc.matching.kuja.houseSet, 'cites'),
    { key: 'from', k: 'Kuja from', v: joinNames(refs, ', '), full: ['Kuja from: ', ...joinNames(refs, ', '), '.'], sources: sources(refKey) },
    one('basis', 'Kuja basis', 'matching.kuja.houseBasis', calc.matching.kuja.houseBasis, 'states'),
  ]
}

/** Whether a catalogue item is flagged unverified (the Doṣa and Kuja panels' badge). */
export function unverified(...keys: string[]): boolean {
  return keys.some((k) => catalogueItem(k).unverified === true)
}

// ---------------------------------------------------------------------------------------------------
// The setup and the cards (S3 §3.2, §3.3)
// ---------------------------------------------------------------------------------------------------

export interface PartnerOption {
  id: string
  text: string
}

/** The partner choices: the library minus the tab's own file; a repeated name is told apart by its birth and place. */
export function partnerOptions(list: readonly ChartSummary[], exclude: string | null, d: DisplaySettings): PartnerOption[] {
  const rest = list.filter((s) => s.id !== exclude)
  const count = new Map<string, number>()
  for (const s of rest) count.set(s.name, (count.get(s.name) ?? 0) + 1)
  return rest.map((s) => {
    if ((count.get(s.name) ?? 0) < 2) return { id: s.id, text: s.name }
    const m = /^(\d{4,})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s.wallTime)
    if (!m) return { id: s.id, text: `${s.name} · ${s.wallTime} · ${s.placeName}` }
    const p = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), hour: Number(m[4]), minute: Number(m[5]), second: 0 }
    const when = `${formatDate(p, d.format.date, d.format.numerals)} ${formatClock(p, { clock: d.format.clock, numerals: d.format.numerals })}`
    return { id: s.id, text: `${s.name} · ${when} · ${s.placeName}` }
  })
}

/**
 * A card's birth line, as the chart header writes its Born line: the date and clock time with the zone's short name
 * (or the offset where it has none), never a bare clock time; an unknown birth time says so. Then the place.
 */
export function birthLine(chart: Pick<ChartResult, 'input' | 'time'>, d: DisplaySettings): { text: string; zoneId: string | null } {
  const { input, time } = chart
  const z = chartZone(input, time)
  const w = birthWallParts(input, time, z)
  const fmt = d.format
  const date = formatDate(w, fmt.date, fmt.numerals)
  const place = placeText(input.place)
  const zoneId = z.kind === 'iana' ? z.zone : null
  if (input.timeKnown === false) return { text: `${date} · birth time unknown · ${place}`, zoneId }
  const clock = formatClock(w, { clock: fmt.clock, numerals: fmt.numerals })
  const abbr = zoneAbbr(time.jdUt, z, input.place.countryCode, time.offsetMinutes)
  const zone = abbr ?? toNumerals(z.kind === 'iana' && time.offsetMinutes !== null ? formatOffset(time.offsetMinutes) : z.label, fmt.numerals)
  return { text: `${date} ${clock} ${zone} · ${place}`, zoneId }
}

/** The Moon fact line of a card (S3 §3.3), from the engine's profile. */
export interface MoonFacts {
  sign: Name
  deg: string
  nakshatra: Name
  pada: string
  navamsa: Name
  signLord: Name
  navamsaLord: Name
  /**
   * Which facts the unknown birth time leaves open (all false for a known time): each is the working chart's value and
   * is marked so (S3 §3.3, §6 Unknown birth time), never stated as certain.
   */
  varies: MoonFactsVary
}

/** The facts of a card's Moon line that another moment of an unknown birth day would change. */
export interface MoonFactsVary {
  /** The Moon's sign (`open.sign`). */
  sign: boolean
  /** The degree in the sign: a longitude is continuous, so always the working moment's (as the Grahas table's). */
  deg: boolean
  /** The nakṣatra (`open.nakshatra`); when open, it and its pāda are one mark, as the sign and its degree. */
  nakshatra: boolean
  /**
   * The pāda (`open.pada`, and with the nakṣatra). It can be open alone: the Moon may cross a pāda boundary and stay in
   * one nakṣatra all day (a slow Moon covers less than 13°20′), and the nakṣatra is then certain, on the card as in the
   * Tārā row.
   */
  pada: boolean
  /** The navāṃśa sign (`open.navamsaSign`). */
  navamsa: boolean
  /** The sign lord (`open.signLord`): false when the day's signs share a lord (Capricorn → Aquarius: Saturn). */
  signLord: boolean
  /** The navāṃśa lord (`open.navamsaLord`). */
  navamsaLord: boolean
}

/**
 * The open facts of a card's Moon line: the engine's `MoonProfile.open` of that partner (compatibility §5.2.1, the
 * partner's own day; `profileOpen`), the one record the Aṣṭakūṭa and Doṣa cells that restate the same facts read, so a
 * fact is marked alike wherever it is stated (ruling W8). `unknown`: the partner's birth time is unknown, which also
 * leaves the degree open (a longitude is continuous).
 */
export function moonFactsOpen(p: Pick<MoonProfile, 'open'>, unknown: boolean): MoonFactsVary {
  const o = profileOpen(p, unknown)
  return {
    sign: o.sign,
    deg: unknown || p.open !== undefined,
    nakshatra: o.nakshatra,
    pada: o.nakshatra || o.pada,
    navamsa: o.navamsaSign,
    signLord: o.signLord,
    navamsaLord: o.navamsaLord,
  }
}

export function moonFacts(p: MoonProfile, mode: LabelMode, d: DisplaySettings, unknown = false): MoonFacts {
  const num = (s: string): string => toNumerals(s, d.format.numerals)
  return {
    sign: sign(p.sign, mode),
    deg: num(degMin(p.lon - 30 * p.sign)),
    nakshatra: nakshatra(p.nakshatra, d),
    pada: num(String(p.pada)),
    navamsa: sign(p.navamsaSign, mode),
    signLord: graha(p.signLord, mode),
    navamsaLord: graha(p.navamsaLord, mode),
    varies: moonFactsOpen(p, unknown),
  }
}

/**
 * The card notes and the match banner: the warnings of the banner tiers (S3 §3.3, §3.4), formatted as the Pañcāṅga and
 * Today notes are (DayParts `dayNotes`): typographic quotes (`curly`) and every number in the display's numerals
 * (`messageNumerals`, display §4.4), so a date or a duration is not the one Latin figure under Devanagari numerals;
 * identifiers such as `D10` keep their digits. Formatting only.
 */
export function warningNotes(
  ws: readonly { severity: 'info' | 'warning' | 'error'; code: string; message: string }[],
  numerals: Numerals = 'latin',
): { severity: 'info' | 'warning' | 'error'; code: string; text: string }[] {
  return ws.filter((w) => w.severity !== 'info').map((w) => ({ severity: w.severity, code: w.code, text: messageNumerals(curly(w.message), numerals) }))
}
