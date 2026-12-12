/**
 * Name and label tables (display §2). DOM-safe; part of the `@shared/constants` barrel. Frozen hub in Wave 1
 * (plan-final §8). Name tables are copied verbatim from docs/spec/display.md §2. Indices: signs 0..11 (Aries = 0),
 * nakshatras 0..26 (Ashvini = 0), weekdays 0..6 (Sunday = 0).
 */
import type { DeeptadiBphs45Key, DignityKey, KarakaCode, PlanetId, PointId } from '../types'

// ---------------------------------------------------------------------------------------------------
// Grahas (display §2.1)
// ---------------------------------------------------------------------------------------------------

export interface PointName {
  code: PointId
  iast: string
  devanagari: string
  abbrEn: string
  abbrHi: string
  english: string
}

/** display §2.1 (Jupiter Hindi abbreviation default गु, alternative बृ via display.labels.hiJupiter). */
export const POINT_NAMES: Readonly<Record<PointId, PointName>> = {
  Su: { code: 'Su', iast: 'Sūrya', devanagari: 'सूर्य', abbrEn: 'Su', abbrHi: 'सू', english: 'Sun' },
  Mo: { code: 'Mo', iast: 'Candra', devanagari: 'चन्द्र', abbrEn: 'Mo', abbrHi: 'चं', english: 'Moon' },
  Ma: { code: 'Ma', iast: 'Maṅgala', devanagari: 'मङ्गल', abbrEn: 'Ma', abbrHi: 'मं', english: 'Mars' },
  Me: { code: 'Me', iast: 'Budha', devanagari: 'बुध', abbrEn: 'Me', abbrHi: 'बु', english: 'Mercury' },
  Ju: { code: 'Ju', iast: 'Guru (Bṛhaspati)', devanagari: 'गुरु', abbrEn: 'Ju', abbrHi: 'गु', english: 'Jupiter' },
  Ve: { code: 'Ve', iast: 'Śukra', devanagari: 'शुक्र', abbrEn: 'Ve', abbrHi: 'शु', english: 'Venus' },
  Sa: { code: 'Sa', iast: 'Śani', devanagari: 'शनि', abbrEn: 'Sa', abbrHi: 'श', english: 'Saturn' },
  Ra: { code: 'Ra', iast: 'Rāhu', devanagari: 'राहु', abbrEn: 'Ra', abbrHi: 'रा', english: 'Rāhu' },
  Ke: { code: 'Ke', iast: 'Ketu', devanagari: 'केतु', abbrEn: 'Ke', abbrHi: 'के', english: 'Ketu' },
  As: { code: 'As', iast: 'Lagna', devanagari: 'लग्न', abbrEn: 'As', abbrHi: 'ल', english: 'Ascendant' },
}

/** display §2.1: alternative Hindi abbreviation for Jupiter (`display.labels.hiJupiter = 'बृ'`). */
export const JUPITER_HI_ALT = 'बृ'

// ---------------------------------------------------------------------------------------------------
// Signs (display §2.2)
// ---------------------------------------------------------------------------------------------------

export interface SignName {
  /** 1..12 */
  number: number
  iast: string
  devanagari: string
  english: string
  abbrEn: string
  abbrHi: string
}

/**
 * display §2.2, index 0 = Aries. `abbrHi` follows the §2.2 rule: the shortest run of whole akṣaras from the
 * start of the name that begins no other sign's name, a nasal before a stop written as the anusvāra (कुम्भ → कुं), and
 * never a graha letter with or without its anusvāra (मकर → मक, since म is मं without its dot). The same rule gives the
 * graha letters of `POINT_NAMES` (`test/core/display-names-spec.test.ts`). Ruling W12: no sign abbreviation equals a
 * graha letter (बृ included) or is one with a single Devanagari combining mark (U+0900–0903, U+093A–094F, U+0951–0957,
 * U+0962–0963) inserted or removed; a substituted mark (मे, मि, मी beside मं) is a different letter. The same test file
 * guards it.
 */
export const SIGN_NAMES: readonly SignName[] = [
  { number: 1, iast: 'Meṣa', devanagari: 'मेष', english: 'Aries', abbrEn: 'Ar', abbrHi: 'मे' },
  { number: 2, iast: 'Vṛṣabha', devanagari: 'वृषभ', english: 'Taurus', abbrEn: 'Ta', abbrHi: 'वृष' },
  { number: 3, iast: 'Mithuna', devanagari: 'मिथुन', english: 'Gemini', abbrEn: 'Ge', abbrHi: 'मि' },
  { number: 4, iast: 'Karka (Karkaṭa)', devanagari: 'कर्क', english: 'Cancer', abbrEn: 'Cn', abbrHi: 'कर्क' },
  { number: 5, iast: 'Siṃha', devanagari: 'सिंह', english: 'Leo', abbrEn: 'Le', abbrHi: 'सिं' },
  { number: 6, iast: 'Kanyā', devanagari: 'कन्या', english: 'Virgo', abbrEn: 'Vi', abbrHi: 'कन्या' },
  { number: 7, iast: 'Tulā', devanagari: 'तुला', english: 'Libra', abbrEn: 'Li', abbrHi: 'तु' },
  { number: 8, iast: 'Vṛścika', devanagari: 'वृश्चिक', english: 'Scorpio', abbrEn: 'Sc', abbrHi: 'वृश्चि' },
  { number: 9, iast: 'Dhanus (Dhanu)', devanagari: 'धनु', english: 'Sagittarius', abbrEn: 'Sg', abbrHi: 'ध' },
  { number: 10, iast: 'Makara', devanagari: 'मकर', english: 'Capricorn', abbrEn: 'Cp', abbrHi: 'मक' },
  { number: 11, iast: 'Kumbha', devanagari: 'कुम्भ', english: 'Aquarius', abbrEn: 'Aq', abbrHi: 'कुं' },
  { number: 12, iast: 'Mīna', devanagari: 'मीन', english: 'Pisces', abbrEn: 'Pi', abbrHi: 'मी' },
]

/** display §4.3 sign abbreviations used by the formatters (en). */
export const SIGN_ABBR_EN: readonly string[] = SIGN_NAMES.map((s) => s.abbrEn)
/** display §4.3 sign abbreviations used by the formatters (hi). */
export const SIGN_ABBR_HI: readonly string[] = SIGN_NAMES.map((s) => s.abbrHi)

// ---------------------------------------------------------------------------------------------------
// Nakshatras (display §2.3; deities panchanga §4, BS 98.4–5)
// ---------------------------------------------------------------------------------------------------

export interface NakshatraName {
  /** 1..27 (28 = Abhijit, muhurta only). */
  number: number
  iast: string
  devanagari: string
  simple: string
  /** Vimshottari lord (BPHS 46.12–14; display §2.3). Abhijit has none. */
  lord: PlanetId | null
  /** Parashara's Light / JH Hindi variant spelling, where display §2.3 lists one. */
  hiVariant: string | null
  shortEn: string
  shortHi: string
  /** Presiding deity (panchanga §4, BS 98.4–5). */
  deity: string
}

/** display §2.3, index 0 = Ashvini … 26 = Revati. */
export const NAKSHATRA_NAMES: readonly NakshatraName[] = [
  { number: 1, iast: 'Aśvinī', devanagari: 'अश्विनी', simple: 'Ashwini', lord: 'Ke', hiVariant: 'अश्विनि', shortEn: 'Asw', shortHi: 'अश्वि', deity: 'Ashvini Kumaras (Ashvins)' },
  { number: 2, iast: 'Bharaṇī', devanagari: 'भरणी', simple: 'Bharani', lord: 'Ve', hiVariant: null, shortEn: 'Bha', shortHi: 'भर', deity: 'Yama' },
  { number: 3, iast: 'Kṛttikā', devanagari: 'कृत्तिका', simple: 'Krittika', lord: 'Su', hiVariant: null, shortEn: 'Kri', shortHi: 'कृत्त', deity: 'Agni' },
  { number: 4, iast: 'Rohiṇī', devanagari: 'रोहिणी', simple: 'Rohini', lord: 'Mo', hiVariant: null, shortEn: 'Roh', shortHi: 'रोहि', deity: 'Prajapati (Brahma)' },
  { number: 5, iast: 'Mṛgaśirā', devanagari: 'मृगशिरा', simple: 'Mrigashira', lord: 'Ma', hiVariant: 'मृगशीर्षा', shortEn: 'Mrig', shortHi: 'मृग', deity: 'Soma' },
  { number: 6, iast: 'Ārdrā', devanagari: 'आर्द्रा', simple: 'Ardra', lord: 'Ra', hiVariant: null, shortEn: 'Ardr', shortHi: 'आर्द्र', deity: 'Rudra' },
  { number: 7, iast: 'Punarvasu', devanagari: 'पुनर्वसु', simple: 'Punarvasu', lord: 'Ju', hiVariant: null, shortEn: 'Puna', shortHi: 'पुनर्व', deity: 'Aditi' },
  { number: 8, iast: 'Puṣya', devanagari: 'पुष्य', simple: 'Pushya', lord: 'Sa', hiVariant: null, shortEn: 'Push', shortHi: 'पुष्य', deity: 'Brihaspati' },
  { number: 9, iast: 'Āśleṣā', devanagari: 'आश्लेषा', simple: 'Ashlesha', lord: 'Me', hiVariant: null, shortEn: 'Asre', shortHi: 'आश्ले', deity: 'Sarpa (Nagas)' },
  { number: 10, iast: 'Maghā', devanagari: 'मघा', simple: 'Magha', lord: 'Ke', hiVariant: null, shortEn: 'Magh', shortHi: 'मघा', deity: 'Pitris' },
  { number: 11, iast: 'Pūrvaphalgunī', devanagari: 'पूर्वफल्गुनी', simple: 'Purva Phalguni', lord: 'Ve', hiVariant: 'पूर्व फल्गुनी', shortEn: 'PPha', shortHi: 'पू.फ', deity: 'Bhaga' },
  { number: 12, iast: 'Uttaraphalgunī', devanagari: 'उत्तरफल्गुनी', simple: 'Uttara Phalguni', lord: 'Su', hiVariant: 'उत्तर फल्गुनी', shortEn: 'UPha', shortHi: 'उ.फ', deity: 'Aryaman' },
  { number: 13, iast: 'Hasta', devanagari: 'हस्त', simple: 'Hasta', lord: 'Mo', hiVariant: null, shortEn: 'Hast', shortHi: 'हस्त', deity: 'Savitr' },
  { number: 14, iast: 'Citrā', devanagari: 'चित्रा', simple: 'Chitra', lord: 'Ma', hiVariant: null, shortEn: 'Chit', shortHi: 'चित्रा', deity: 'Tvashtr' },
  { number: 15, iast: 'Svātī', devanagari: 'स्वाती', simple: 'Swati', lord: 'Ra', hiVariant: 'स्वाति', shortEn: 'Swat', shortHi: 'स्वा', deity: 'Vayu' },
  { number: 16, iast: 'Viśākhā', devanagari: 'विशाखा', simple: 'Vishakha', lord: 'Ju', hiVariant: null, shortEn: 'Visa', shortHi: 'विशा', deity: 'Indragni (Indra-Agni)' },
  { number: 17, iast: 'Anurādhā', devanagari: 'अनुराधा', simple: 'Anuradha', lord: 'Sa', hiVariant: null, shortEn: 'Anu', shortHi: 'अनु', deity: 'Mitra' },
  { number: 18, iast: 'Jyeṣṭhā', devanagari: 'ज्येष्ठा', simple: 'Jyeshtha', lord: 'Me', hiVariant: null, shortEn: 'Jye', shortHi: 'ज्ये', deity: 'Indra' },
  { number: 19, iast: 'Mūla', devanagari: 'मूल', simple: 'Mula', lord: 'Ke', hiVariant: null, shortEn: 'Mool', shortHi: 'मूल', deity: 'Nirriti' },
  { number: 20, iast: 'Pūrvāṣāḍhā', devanagari: 'पूर्वाषाढा', simple: 'Purva Ashadha', lord: 'Ve', hiVariant: 'पूर्वाषाढ़ा', shortEn: 'PSha', shortHi: 'पू.षा', deity: 'Apah (Waters)' },
  { number: 21, iast: 'Uttarāṣāḍhā', devanagari: 'उत्तराषाढा', simple: 'Uttara Ashadha', lord: 'Su', hiVariant: 'उत्तराषाढ़ा', shortEn: 'USha', shortHi: 'उ.षा', deity: 'Vishvedevas' },
  { number: 22, iast: 'Śravaṇa', devanagari: 'श्रवण', simple: 'Shravana', lord: 'Mo', hiVariant: null, shortEn: 'Srav', shortHi: 'श्रव', deity: 'Vishnu' },
  { number: 23, iast: 'Dhaniṣṭhā', devanagari: 'धनिष्ठा', simple: 'Dhanishtha', lord: 'Ma', hiVariant: null, shortEn: 'Dhan', shortHi: 'धनि', deity: 'Vasus' },
  { number: 24, iast: 'Śatabhiṣaj', devanagari: 'शतभिषज्', simple: 'Shatabhisha', lord: 'Ra', hiVariant: 'शतभिषा', shortEn: 'Sat', shortHi: 'शत', deity: 'Varuna' },
  { number: 25, iast: 'Pūrvabhādrapadā', devanagari: 'पूर्वभाद्रपदा', simple: 'Purva Bhadrapada', lord: 'Ju', hiVariant: 'पूर्वभाद्र', shortEn: 'PBha', shortHi: 'पू.भा', deity: 'Aja Ekapada' },
  { number: 26, iast: 'Uttarabhādrapadā', devanagari: 'उत्तरभाद्रपदा', simple: 'Uttara Bhadrapada', lord: 'Sa', hiVariant: 'उत्तरभाद्र', shortEn: 'UBha', shortHi: 'उ.भा', deity: 'Ahirbudhnya' },
  { number: 27, iast: 'Revatī', devanagari: 'रेवती', simple: 'Revati', lord: 'Me', hiVariant: null, shortEn: 'Rev', shortHi: 'रेव', deity: 'Pushan' },
]

/** display §2.3 row 28: Abhijit, for muhurta displays only (never a chart nakshatra). */
export const ABHIJIT_NAME: NakshatraName = {
  number: 28,
  iast: 'Abhijit',
  devanagari: 'अभिजित्',
  simple: 'Abhijit',
  lord: null,
  hiVariant: 'अभिजित',
  shortEn: 'Abhi',
  shortHi: 'अभि',
  deity: 'Brahma',
}

/** panchanga §4 note: Mula's deity variant (Prajāpati per Iyer); the default is Nirriti. */
export const MULA_DEITY_VARIANT = 'Prajapati'

// ---------------------------------------------------------------------------------------------------
// Panchanga names (display §2.4)
// ---------------------------------------------------------------------------------------------------

export interface DualName {
  iast: string
  devanagari: string
}

/** display §2.4 vara, index 0 = Sunday. */
export const VARA_NAMES: readonly DualName[] = [
  { iast: 'Ravivāra', devanagari: 'रविवार' },
  { iast: 'Somavāra', devanagari: 'सोमवार' },
  { iast: 'Maṅgalavāra', devanagari: 'मङ्गलवार' },
  { iast: 'Budhavāra', devanagari: 'बुधवार' },
  { iast: 'Guruvāra', devanagari: 'गुरुवार' },
  { iast: 'Śukravāra', devanagari: 'शुक्रवार' },
  { iast: 'Śanivāra', devanagari: 'शनिवार' },
]

/** display §2.4 paksha. */
export const PAKSHA_NAMES: Readonly<Record<'shukla' | 'krishna', DualName>> = {
  shukla: { iast: 'Śukla', devanagari: 'शुक्ल' },
  krishna: { iast: 'Kṛṣṇa', devanagari: 'कृष्ण' },
}

/** display §2.4 tithi names 1..14 within a paksha (index 0 = Pratipadā). */
export const TITHI_NAMES: readonly DualName[] = [
  { iast: 'Pratipadā', devanagari: 'प्रतिपदा' },
  { iast: 'Dvitīyā', devanagari: 'द्वितीया' },
  { iast: 'Tṛtīyā', devanagari: 'तृतीया' },
  { iast: 'Caturthī', devanagari: 'चतुर्थी' },
  { iast: 'Pañcamī', devanagari: 'पञ्चमी' },
  { iast: 'Ṣaṣṭhī', devanagari: 'षष्ठी' },
  { iast: 'Saptamī', devanagari: 'सप्तमी' },
  { iast: 'Aṣṭamī', devanagari: 'अष्टमी' },
  { iast: 'Navamī', devanagari: 'नवमी' },
  { iast: 'Daśamī', devanagari: 'दशमी' },
  { iast: 'Ekādaśī', devanagari: 'एकादशी' },
  { iast: 'Dvādaśī', devanagari: 'द्वादशी' },
  { iast: 'Trayodaśī', devanagari: 'त्रयोदशी' },
  { iast: 'Caturdaśī', devanagari: 'चतुर्दशी' },
]
/** display §2.4: tithi 15 (end of Shukla). */
export const PURNIMA_NAME: DualName = { iast: 'Pūrṇimā', devanagari: 'पूर्णिमा' }
/** display §2.4: tithi 30 (end of Krishna). */
export const AMAVASYA_NAME: DualName = { iast: 'Amāvāsyā', devanagari: 'अमावास्या' }

/** Name of tithi 1..30 (display §2.4). */
export function tithiName(tithiNumber: number): DualName {
  if (!Number.isInteger(tithiNumber) || tithiNumber < 1 || tithiNumber > 30) {
    throw new RangeError(`tithi number out of range: ${tithiNumber}`)
  }
  if (tithiNumber === 15) return PURNIMA_NAME
  if (tithiNumber === 30) return AMAVASYA_NAME
  const n = TITHI_NAMES[(tithiNumber - 1) % 15]
  if (n === undefined) throw new Error('unreachable: tithi name')
  return n
}

/** display §2.4 yoga 1..27 (index 0 = Viṣkambha). */
export const YOGA_NAMES: readonly DualName[] = [
  { iast: 'Viṣkambha', devanagari: 'विष्कम्भ' },
  { iast: 'Prīti', devanagari: 'प्रीति' },
  { iast: 'Āyuṣmān', devanagari: 'आयुष्मान्' },
  { iast: 'Saubhāgya', devanagari: 'सौभाग्य' },
  { iast: 'Śobhana', devanagari: 'शोभन' },
  { iast: 'Atigaṇḍa', devanagari: 'अतिगण्ड' },
  { iast: 'Sukarmā', devanagari: 'सुकर्मा' },
  { iast: 'Dhṛti', devanagari: 'धृति' },
  { iast: 'Śūla', devanagari: 'शूल' },
  { iast: 'Gaṇḍa', devanagari: 'गण्ड' },
  { iast: 'Vṛddhi', devanagari: 'वृद्धि' },
  { iast: 'Dhruva', devanagari: 'ध्रुव' },
  { iast: 'Vyāghāta', devanagari: 'व्याघात' },
  { iast: 'Harṣaṇa', devanagari: 'हर्षण' },
  { iast: 'Vajra', devanagari: 'वज्र' },
  { iast: 'Siddhi', devanagari: 'सिद्धि' },
  { iast: 'Vyatīpāta', devanagari: 'व्यतीपात' },
  { iast: 'Varīyān', devanagari: 'वरीयान्' },
  { iast: 'Parigha', devanagari: 'परिघ' },
  { iast: 'Śiva', devanagari: 'शिव' },
  { iast: 'Siddha', devanagari: 'सिद्ध' },
  { iast: 'Sādhya', devanagari: 'साध्य' },
  { iast: 'Śubha', devanagari: 'शुभ' },
  { iast: 'Śukla', devanagari: 'शुक्ल' },
  { iast: 'Brahmā', devanagari: 'ब्रह्मा' },
  { iast: 'Indra', devanagari: 'इन्द्र' },
  { iast: 'Vaidhṛti', devanagari: 'वैधृति' },
]

/** display §2.4 movable karanas, cycle order (slot k in 2..57 → MOVABLE_KARANAS[(k − 2) mod 7]). */
export const MOVABLE_KARANA_NAMES: readonly DualName[] = [
  { iast: 'Bava', devanagari: 'बव' },
  { iast: 'Bālava', devanagari: 'बालव' },
  { iast: 'Kaulava', devanagari: 'कौलव' },
  { iast: 'Taitila', devanagari: 'तैतिल' },
  { iast: 'Gara', devanagari: 'गर' },
  { iast: 'Vaṇija', devanagari: 'वणिज' },
  { iast: 'Viṣṭi (Bhadrā)', devanagari: 'विष्टि (भद्रा)' },
]
/** display §2.4 fixed karanas. */
export const KIMSTUGHNA_NAME: DualName = { iast: 'Kiṃstughna', devanagari: 'किंस्तुघ्न' }
export const SHAKUNI_NAME: DualName = { iast: 'Śakuni', devanagari: 'शकुनि' }
export const CHATUSHPADA_NAME: DualName = { iast: 'Catuṣpada', devanagari: 'चतुष्पद' }
export const NAGA_NAME: DualName = { iast: 'Nāga', devanagari: 'नाग' }

/**
 * Karana name for 1-based slot 1..60 under the default fixed order (display §2.4; panchanga §6
 * `karana.fixedOrder = shakuniChatushpadaNaga`): 1 Kiṃstughna; 2..57 movable; 58 Śakuni; 59 Catuṣpada; 60 Nāga.
 */
export function karanaName(slot: number): DualName {
  if (!Number.isInteger(slot) || slot < 1 || slot > 60) throw new RangeError(`karana slot out of range: ${slot}`)
  if (slot === 1) return KIMSTUGHNA_NAME
  if (slot === 58) return SHAKUNI_NAME
  if (slot === 59) return CHATUSHPADA_NAME
  if (slot === 60) return NAGA_NAME
  const n = MOVABLE_KARANA_NAMES[(slot - 2) % 7]
  if (n === undefined) throw new Error('unreachable: karana name')
  return n
}

/** display §2.4 lunar months, index 0 = Caitra. */
export const MASA_NAMES: readonly DualName[] = [
  { iast: 'Caitra', devanagari: 'चैत्र' },
  { iast: 'Vaiśākha', devanagari: 'वैशाख' },
  { iast: 'Jyeṣṭha', devanagari: 'ज्येष्ठ' },
  { iast: 'Āṣāḍha', devanagari: 'आषाढ' },
  { iast: 'Śrāvaṇa', devanagari: 'श्रावण' },
  { iast: 'Bhādrapada', devanagari: 'भाद्रपद' },
  { iast: 'Āśvina', devanagari: 'आश्विन' },
  { iast: 'Kārttika', devanagari: 'कार्त्तिक' },
  { iast: 'Mārgaśīrṣa', devanagari: 'मार्गशीर्ष' },
  { iast: 'Pauṣa', devanagari: 'पौष' },
  { iast: 'Māgha', devanagari: 'माघ' },
  { iast: 'Phālguna', devanagari: 'फाल्गुन' },
]
/** display §2.4 adhika prefix. */
export const ADHIKA_NAME: DualName = { iast: 'Adhika', devanagari: 'अधिक' }

// ---------------------------------------------------------------------------------------------------
// Dignity, avastha, karaka, special point names (display §2.5)
// ---------------------------------------------------------------------------------------------------

export interface LabelName {
  english: string
  iast: string
  devanagari: string
  abbr: string
}

/** display §2.5 dignity labels; 'none' has no label. */
export const DIGNITY_NAMES: Readonly<Record<Exclude<DignityKey, 'none'>, LabelName>> = {
  exalted: { english: 'Exalted', iast: 'Ucca', devanagari: 'उच्च', abbr: 'Ex' },
  moolatrikona: { english: 'Moolatrikona', iast: 'Mūlatrikoṇa', devanagari: 'मूलत्रिकोण', abbr: 'MT' },
  own: { english: 'Own sign', iast: 'Svakṣetra', devanagari: 'स्वक्षेत्र', abbr: 'Own' },
  greatFriend: { english: 'Great friend', iast: 'Adhimitra', devanagari: 'अधिमित्र', abbr: 'GF' },
  friend: { english: 'Friend', iast: 'Mitra', devanagari: 'मित्र', abbr: 'Fr' },
  neutral: { english: 'Neutral', iast: 'Sama', devanagari: 'सम', abbr: 'Nt' },
  enemy: { english: 'Enemy', iast: 'Śatru', devanagari: 'शत्रु', abbr: 'En' },
  greatEnemy: { english: 'Great enemy', iast: 'Adhiśatru', devanagari: 'अधिशत्रु', abbr: 'GE' },
  debilitated: { english: 'Debilitated', iast: 'Nīca', devanagari: 'नीच', abbr: 'Db' },
}

/** display §2.5 Baladi avasthas, in BALA..MRITA order. */
export const BALADI_NAMES: readonly DualName[] = [
  { iast: 'Bāla', devanagari: 'बाल' },
  { iast: 'Kumāra', devanagari: 'कुमार' },
  { iast: 'Yuvā', devanagari: 'युवा' },
  { iast: 'Vṛddha', devanagari: 'वृद्ध' },
  { iast: 'Mṛta', devanagari: 'मृत' },
]
/** display §2.5 Jagradadi avasthas, JAGRAT, SWAPNA, SUSHUPTI. */
export const JAGRADADI_NAMES: readonly DualName[] = [
  { iast: 'Jāgrat', devanagari: 'जाग्रत्' },
  { iast: 'Svapna', devanagari: 'स्वप्न' },
  { iast: 'Suṣupti', devanagari: 'सुषुप्ति' },
]
/**
 * display §2.5 Dīptādi names of the BPHS ch. 45 scheme, keyed by state (display Review log: translations order the
 * states differently, so labels are keyed by value, never by position). The engine's `DeeptadiState` carries the
 * names of whichever scheme is in force.
 */
export const DEEPTADI_NAMES: Readonly<Record<DeeptadiBphs45Key, DualName>> = {
  dipta: { iast: 'Dīpta', devanagari: 'दीप्त' },
  svastha: { iast: 'Svastha', devanagari: 'स्वस्थ' },
  pramudita: { iast: 'Pramudita', devanagari: 'प्रमुदित' },
  shanta: { iast: 'Śānta', devanagari: 'शान्त' },
  dina: { iast: 'Dīna', devanagari: 'दीन' },
  vikala: { iast: 'Vikala', devanagari: 'विकल' },
  duhkhita: { iast: 'Duḥkhita', devanagari: 'दुःखित' },
  khala: { iast: 'Khala', devanagari: 'खल' },
  kopa: { iast: 'Kopa', devanagari: 'कोप' },
}

/** display §2.5 chara karakas. */
export const KARAKA_NAMES: Readonly<Record<KarakaCode, DualName>> = {
  AK: { iast: 'Ātmakāraka', devanagari: 'आत्मकारक' },
  AmK: { iast: 'Amātyakāraka', devanagari: 'अमात्यकारक' },
  BK: { iast: 'Bhrātṛkāraka', devanagari: 'भ्रातृकारक' },
  MK: { iast: 'Mātṛkāraka', devanagari: 'मातृकारक' },
  PiK: { iast: 'Pitṛkāraka', devanagari: 'पितृकारक' },
  PK: { iast: 'Putrakāraka', devanagari: 'पुत्रकारक' },
  GK: { iast: 'Jñātikāraka', devanagari: 'ज्ञातिकारक' },
  DK: { iast: 'Dārakāraka', devanagari: 'दारकारक' },
  'MK/PK': { iast: 'Mātṛ-Putrakāraka', devanagari: 'मातृ-पुत्रकारक' },
}

/** display §2.5 special-point chart labels. */
export const SPECIAL_POINT_LABELS: readonly string[] = [
  'AL', 'UL', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12',
  'HL', 'GL', 'BL', 'Md', 'Gk', 'Dh', 'Vy', 'Pv', 'IC', 'UK',
]

