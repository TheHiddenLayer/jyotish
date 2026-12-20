/**
 * Name lookup in the three label modes (English / IAST / Devanagari). Tables come from @shared/constants
 * (display §2); nothing here invents a name.
 *
 * The label mode is stored through existing display keys: `labels.script` ('hi' → Devanagari) and
 * `nakshatra.nameStyle` ('simple' → English, 'iast'/'short' → IAST).
 *
 * English mode translates only what has an English name: the grahas (`Moon`), the rāśis (`Aquarius`) and the weekdays
 * (`Saturday`), plus the descriptive words that are translations (dignities, avasthās). Every Sanskrit proper name
 * (nakṣatras, tithis and pakṣas, yogas, karaṇas, months, yoginīs, saṃvatsaras, ayana, ṛtu, the eras) is written in
 * IAST there, as in IAST mode (`sanskritMode`): one transliteration of a Sanskrit word in the whole app, never an
 * ASCII spelling (`Dhanishtha`) beside an IAST one (`Viṃśottarī`) on one screen. The display §2.3 "simple" spellings
 * are search aliases only (`NakshatraName.simple`), never shown.
 */
import {
  ADHIKA_NAME,
  BALADI_NAMES,
  DIGNITY_NAMES,
  JAGRADADI_NAMES,
  KARAKA_NAMES,
  MASA_NAMES,
  NAKSHATRA_NAMES,
  PAKSHA_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
  CHATUSHPADA_NAME,
  KIMSTUGHNA_NAME,
  MOVABLE_KARANA_NAMES,
  NAGA_NAME,
  SHAKUNI_NAME,
  tithiName,
  type DualName,
} from '@shared/constants'
import type {
  BaladiAvastha,
  DeepPartial,
  DignityKey,
  DisplaySettings,
  JagradadiAvastha,
  KarakaCode,
  KaranaName,
  PointId,
  TaraName,
  YoginiName,
} from '@shared/types'

export type LabelMode = 'en' | 'iast' | 'hi'

export function labelModeOf(d: DisplaySettings): LabelMode {
  if (d.labels.script === 'hi') return 'hi'
  return d.nakshatra.nameStyle === 'simple' ? 'en' : 'iast'
}

export function labelModePatch(mode: LabelMode): DeepPartial<DisplaySettings> {
  switch (mode) {
    case 'en':
      return { labels: { script: 'en' }, nakshatra: { nameStyle: 'simple' } }
    case 'iast':
      return { labels: { script: 'en' }, nakshatra: { nameStyle: 'iast' } }
    case 'hi':
      return { labels: { script: 'hi' }, nakshatra: { nameStyle: 'devanagari' } }
  }
}

/**
 * BCP-47 language tag for a label in this mode (DESIGN I8, display §11.2, WCAG 3.1.2): Sanskrit in Devanagari
 * `sa-Deva`, Sanskrit in IAST `sa-Latn`, English untagged (the document's own language).
 */
export function langOf(mode: LabelMode): string | undefined {
  if (mode === 'hi') return 'sa-Deva'
  if (mode === 'iast') return 'sa-Latn'
  return undefined
}

/**
 * The mode a Sanskrit proper name is written in under a label mode: Devanagari in Devanagari mode, else IAST (English
 * mode translates only grahas, rāśis and weekdays; see the header). Pass it to `Nm` with such a name, so its `lang`
 * is `sa-Latn` in English mode too.
 */
export function sanskritMode(mode: LabelMode): 'iast' | 'hi' {
  return mode === 'hi' ? 'hi' : 'iast'
}

function pick(n: DualName, english: string, mode: LabelMode): string {
  if (mode === 'hi') return n.devanagari
  if (mode === 'iast') return n.iast
  return english
}

// ---------------------------------------------------------------------------------------------------
// Grahas and signs
// ---------------------------------------------------------------------------------------------------

/** Chart abbreviation (display §2.1), honouring `labels.hiJupiter`. */
export function pointAbbr(code: PointId, d: Pick<DisplaySettings, 'labels'>): string {
  const n = POINT_NAMES[code]
  if (d.labels.script === 'hi') return code === 'Ju' ? d.labels.hiJupiter : n.abbrHi
  return n.abbrEn
}

export function pointName(code: PointId, mode: LabelMode): string {
  const n = POINT_NAMES[code]
  if (mode === 'hi') return n.devanagari
  if (mode === 'iast') return n.iast
  return pointEnglish(code)
}

/** A word without its diacritics, lower case (`Rāhu` → `rahu`): what an ASCII transliteration of it would be. */
const bareLatin = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/**
 * The point's name in English text (English mode, tooltips, spoken labels): its English name where it has one (`Moon`,
 * `Ascendant`), else its IAST. Rāhu and Ketu have no English name: the table's `english` for them is their IAST
 * (display §2.1, `Rāhu` since 2026-12-09; it was `Rahu`, the IAST without its macron), and English mode never writes an
 * ASCII spelling beside the IAST one (`Rahu` in a Daśā row beside `Rāhu kāla`; see the header). The comparison without
 * diacritics stays, so a table entry that is an ASCII spelling of its IAST can never come back on screen.
 */
export function pointEnglish(code: PointId): string {
  const n = POINT_NAMES[code]
  return bareLatin(n.english) === bareLatin(n.iast) ? n.iast : n.english
}

/**
 * The point's English gloss beside its IAST or Devanagari name (a tooltip, a muted `.en` span): its English name, or
 * null where it has none (Rāhu, Ketu), so a gloss never repeats the name it glosses.
 */
export function pointGloss(code: PointId): string | null {
  const n = POINT_NAMES[code]
  return bareLatin(n.english) === bareLatin(n.iast) ? null : n.english
}

/**
 * Sign 0..11 name, in its primary form: `Karka`, `Dhanus`. display §2.2 lists an alias beside two IAST names
 * (`Karka (Karkaṭa)`, `Dhanus (Dhanu)`); a one-word label in a header, a tab, a table cell or the palette preview takes
 * the primary name only, and the alias stays for a tooltip (`signNameFull`).
 */
export function signName(sign0: number, mode: LabelMode): string {
  const n = SIGN_NAMES[sign0]
  if (!n) return '?'
  if (mode === 'hi') return n.devanagari
  if (mode === 'iast') return n.iast.replace(/\s*\([^)]*\)$/, '')
  return n.english
}

/** Sign 0..11 name with display §2.2's alias where it has one (`Karka (Karkaṭa)`): for a tooltip, never a label. */
export function signNameFull(sign0: number, mode: LabelMode): string {
  const n = SIGN_NAMES[sign0]
  if (!n) return '?'
  return mode === 'iast' ? n.iast : signName(sign0, mode)
}

export function signEnglish(sign0: number): string {
  return SIGN_NAMES[sign0]?.english ?? '?'
}

/** Sign 0..11 abbreviation in the active script (display §2.2). */
export function signAbbr(sign0: number, script: 'en' | 'hi'): string {
  const n = SIGN_NAMES[sign0]
  if (!n) return '?'
  return script === 'hi' ? n.abbrHi : n.abbrEn
}

// ---------------------------------------------------------------------------------------------------
// Nakshatra (display §2.3, `display.nakshatra.nameStyle`)
// ---------------------------------------------------------------------------------------------------

/**
 * Nakṣatra 0..26 in IAST whatever the name style (`Dhaniṣṭhā`): the chart header's sub line and the palette preview
 * read `Lagna Mīna 8°38′ · Moon Dhaniṣṭhā 4` in every label mode, as the reference does, never an un-accented form.
 */
export function nakshatraIast(index0: number): string {
  return NAKSHATRA_NAMES[index0]?.iast ?? '?'
}

/**
 * Nakṣatra 0..26 under the display's name style. `simple` is the English label mode's style, and English mode writes a
 * nakṣatra in IAST like every Sanskrit proper name (the header), so it reads `Dhaniṣṭhā`, never `Dhanishtha`.
 */
export function nakshatraName(index0: number, d: Pick<DisplaySettings, 'nakshatra' | 'labels'>): string {
  const n = NAKSHATRA_NAMES[index0]
  if (!n) return '?'
  switch (d.nakshatra.nameStyle) {
    case 'iast':
    case 'simple':
      return n.iast
    case 'devanagari':
      return n.devanagari
    case 'short':
      return d.labels.script === 'hi' ? n.shortHi : n.shortEn
  }
}

/**
 * The script `nakshatraName` writes under the display's name style, for the name's `lang` tag and face: Devanagari for
 * `devanagari` (and `short` under the Devanagari label script), the ASCII short forms (`Dhan`) for `short` under the
 * Latin script, else IAST (`iast`, and `simple`, the English label mode's style).
 */
export function nakshatraNameMode(d: Pick<DisplaySettings, 'nakshatra' | 'labels'>): LabelMode {
  switch (d.nakshatra.nameStyle) {
    case 'devanagari':
      return 'hi'
    case 'short':
      return d.labels.script === 'hi' ? 'hi' : 'en'
    case 'iast':
    case 'simple':
      return 'iast'
  }
}

// ---------------------------------------------------------------------------------------------------
// Panchanga (display §2.4)
// ---------------------------------------------------------------------------------------------------

/** A Sanskrit proper name (display §2.4) in the label mode: Devanagari, else IAST (English mode too; the header). */
function sa(n: DualName, mode: LabelMode): string {
  return sanskritMode(mode) === 'hi' ? n.devanagari : n.iast
}

/** Tithi 1..30 name ("Śukla Daśamī"), IAST in English mode too. */
export function tithiLabel(tithi1: number, mode: LabelMode): string {
  if (tithi1 === 15 || tithi1 === 30) return sa(tithiName(tithi1), mode)
  const paksha = tithi1 <= 15 ? PAKSHA_NAMES.shukla : PAKSHA_NAMES.krishna
  return `${sa(paksha, mode)} ${sa(tithiName(tithi1), mode)}`
}

export function pakshaLabel(p: 'shukla' | 'krishna', mode: LabelMode): string {
  return sa(PAKSHA_NAMES[p], mode)
}

export function yogaLabel(index0: number, mode: LabelMode): string {
  const n = YOGA_NAMES[index0]
  return n ? sa(n, mode) : '?'
}

/** Engine KaranaName (panchanga §6, resolved by the engine for fixedOrder) → display names (display §2.4). */
const KARANA_BY_NAME: Record<KaranaName, DualName> = {
  Kimstughna: KIMSTUGHNA_NAME,
  Bava: MOVABLE_KARANA_NAMES[0] as DualName,
  Balava: MOVABLE_KARANA_NAMES[1] as DualName,
  Kaulava: MOVABLE_KARANA_NAMES[2] as DualName,
  Taitila: MOVABLE_KARANA_NAMES[3] as DualName,
  Gara: MOVABLE_KARANA_NAMES[4] as DualName,
  Vanija: MOVABLE_KARANA_NAMES[5] as DualName,
  Vishti: MOVABLE_KARANA_NAMES[6] as DualName,
  Shakuni: SHAKUNI_NAME,
  Chatushpada: CHATUSHPADA_NAME,
  Naga: NAGA_NAME,
}

/** Karana label from the engine's resolved name (never re-derived from the index; types.ts KaranaName). */
export function karanaLabel(name: KaranaName, mode: LabelMode): string {
  return sa(KARANA_BY_NAME[name], mode)
}

const VARA_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Vāra 0..6 (0 = Sunday): a weekday has an English name, so English mode writes it (`Saturday`). */
export function varaLabel(index: number, mode: LabelMode): string {
  const n = VARA_NAMES[index]
  return n ? pick(n, VARA_EN[index] ?? n.iast, mode) : '?'
}

export function weekdayEnglish(index: number): string {
  return VARA_EN[index] ?? '?'
}

/** Lunar month 0..11 (0 = Caitra), `Adhika` before an intercalary one; IAST in English mode too. */
export function masaLabel(name0: number, adhika: boolean, mode: LabelMode): string {
  const n = MASA_NAMES[name0]
  const base = n ? sa(n, mode) : '?'
  return adhika ? `${sa(ADHIKA_NAME, mode)} ${base}` : base
}

// ---------------------------------------------------------------------------------------------------
// Dignity / avastha / karaka (display §2.5) — looked up by engine KEY, never by list position.
// ---------------------------------------------------------------------------------------------------

export function dignityLabel(key: DignityKey, mode: LabelMode): { abbr: string; full: string } | null {
  if (key === 'none') return null
  const n = DIGNITY_NAMES[key]
  return { abbr: n.abbr, full: mode === 'hi' ? n.devanagari : mode === 'iast' ? n.iast : n.english }
}

const BALADI_KEYS: readonly BaladiAvastha[] = ['BALA', 'KUMARA', 'YUVA', 'VRIDDHA', 'MRITA']
const BALADI_EN = ['Infant', 'Youth', 'Adult', 'Old', 'Dead']
const JAGRADADI_KEYS: readonly JagradadiAvastha[] = ['JAGRAT', 'SWAPNA', 'SUSHUPTI']
const JAGRADADI_EN = ['Awake', 'Dreaming', 'Deep sleep']

export function baladiLabel(key: BaladiAvastha, mode: LabelMode): string {
  const i = BALADI_KEYS.indexOf(key)
  const n = BALADI_NAMES[i]
  return n ? pick(n, BALADI_EN[i] ?? n.iast, mode) : key
}

export function jagradadiLabel(key: JagradadiAvastha, mode: LabelMode): string {
  if (key === 'UNDEFINED') return '—'
  const i = JAGRADADI_KEYS.indexOf(key)
  const n = JAGRADADI_NAMES[i]
  return n ? pick(n, JAGRADADI_EN[i] ?? n.iast, mode) : key
}

const KARAKA_EN: Record<KarakaCode, string> = {
  AK: 'Self', AmK: 'Minister / career', BK: 'Siblings', MK: 'Mother', PiK: 'Father', PK: 'Children', GK: 'Kin / rivals',
  DK: 'Spouse', 'MK/PK': 'Mother and children',
}

export function karakaLabel(code: KarakaCode, mode: LabelMode): string {
  const n = KARAKA_NAMES[code]
  if (mode === 'hi') return n.devanagari
  if (mode === 'iast') return n.iast
  return `${n.iast} (${KARAKA_EN[code]})`
}

// ---------------------------------------------------------------------------------------------------
// Jaimini row names: kārakas, tārās, special lagnas, upagrahas (jaimini-misc §6, §8–§10)
// ---------------------------------------------------------------------------------------------------

/**
 * A Sanskrit name as a row or fact writes it, in the label language's script (Devanagari in the Devanagari mode, else
 * IAST: a Sanskrit proper name is IAST in English mode too, `sanskritMode`), and the other script for its tooltip.
 */
export function saName(n: DualName, mode: LabelMode): { text: string; other: string } {
  return sanskritMode(mode) === 'hi' ? { text: n.devanagari, other: n.iast } : { text: n.iast, other: n.devanagari }
}

/** A cara kāraka's name ("Ātmakāraka" / "आत्मकारक"; display §2 KARAKA_NAMES) in the label language's script. */
export function karakaName(code: KarakaCode, mode: LabelMode): { text: string; other: string } {
  return saName(KARAKA_NAMES[code], mode)
}

/**
 * The nine tārās (jaimini-misc §10.2), by the engine's `TaraName`, in IAST and Devanagari: the Devanagari letter for
 * letter the IAST (the anusvāra is ṃ; a final consonant takes the virāma). One table for the Jaimini view and the
 * inspector, so both screens write a tārā alike.
 */
export const TARA_NAMES: Readonly<Record<TaraName, DualName>> = {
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

/** "Tārā" itself (the inspector's fact "Tārā Sampat" / "तारा सम्पत्"). */
export const TARA_WORD: DualName = { iast: 'Tārā', devanagari: 'तारा' }

/** A tārā's name in the label language's script, and the other script for its tooltip. */
export function taraName(name: TaraName, mode: LabelMode): { text: string; other: string } {
  return saName(TARA_NAMES[name], mode)
}

/** The special lagnas (jaimini-misc §8) by the codes the Jaimini view writes beside them; title case, as display.md §2 names them (`Horā Lagna`). */
export const SPECIAL_LAGNA_NAMES = {
  BL: { iast: 'Bhāva Lagna', devanagari: 'भाव लग्न' },
  HL: { iast: 'Horā Lagna', devanagari: 'होरा लग्न' },
  GL: { iast: 'Ghaṭī Lagna', devanagari: 'घटी लग्न' },
  SL: { iast: 'Śrī Lagna', devanagari: 'श्री लग्न' },
  PP: { iast: 'Prāṇapada', devanagari: 'प्राणपद' },
  VL: { iast: 'Varṇada Lagna', devanagari: 'वर्णद लग्न' },
} as const satisfies Readonly<Record<string, DualName>>

/** The upagrahas (jaimini-misc §9): the five from the Sun (Dh … UK), then the time-based ones (Gk … Yg). */
export const UPAGRAHA_NAMES = {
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
} as const satisfies Readonly<Record<string, DualName>>

export type SpecialLagnaCode = keyof typeof SPECIAL_LAGNA_NAMES
export type UpagrahaCode = keyof typeof UPAGRAHA_NAMES

// ---------------------------------------------------------------------------------------------------
// Dasha rulers
// ---------------------------------------------------------------------------------------------------

/** dashas §3 (BPHS 46.195–199): planet born of each yogini. */
export const YOGINI_PLANET: Record<YoginiName, PointId> = {
  Mangala: 'Mo', Pingala: 'Su', Dhanya: 'Ju', Bhramari: 'Ma', Bhadrika: 'Me', Ulka: 'Sa', Siddha: 'Ve', Sankata: 'Ra',
}

/**
 * The yoginīs' names (dashas §3, BPHS 46.195–199; the engine's ids are the source's unaccented spelling) in each label
 * mode: IAST as the owner gave them (SCOPE's IAST rule), in English mode too like every Sanskrit proper name (the
 * header), and Devanagari letter for letter from the IAST (a lossless transliteration, not a new name). The born-of
 * planet is shown alongside by the caller.
 *
 * The third is धन्या / Dhanyā, as BPHS 46.196 prints it (ruling C75, 2026-12-13; it was धान्या / Dhānyā): `मङ्गला
 * पिङ्गला धन्या भ्रामरी भद्रिका तथा`, and 46.197 `धन्यातो देवपूज्योऽभूद्` (Jupiter born of her). Read on two web
 * editions of the Sanskrit in this chapter numbering, never downloaded: sanskritdocuments.org,
 * doc_z_misc_sociology_astrology/par4650.html (chapters 46–50), and enjoylearningsanskrit.com,
 * scriptures/parashara/chapter-46/verse-196 (`maṅgalā piṅgalā dhanyā bhrāmarī bhadrikā tathā`).
 */
const YOGINI_NAMES: Record<YoginiName, { iast: string; devanagari: string }> = {
  Mangala: { iast: 'Maṅgalā', devanagari: 'मङ्गला' },
  Pingala: { iast: 'Piṅgalā', devanagari: 'पिङ्गला' },
  Dhanya: { iast: 'Dhanyā', devanagari: 'धन्या' },
  Bhramari: { iast: 'Bhrāmarī', devanagari: 'भ्रामरी' },
  Bhadrika: { iast: 'Bhadrikā', devanagari: 'भद्रिका' },
  Ulka: { iast: 'Ulkā', devanagari: 'उल्का' },
  Siddha: { iast: 'Siddhā', devanagari: 'सिद्धा' },
  Sankata: { iast: 'Saṅkaṭā', devanagari: 'सङ्कटा' },
}

/**
 * A yoginī's name in the label mode. The mode defaults to IAST, the app's default label mode, for a caller that does
 * not pass one yet (the Daśā view writes IAST names in every mode until it passes its mode).
 */
export function yoginiLabel(name: YoginiName, mode: LabelMode = 'iast'): string {
  const n = YOGINI_NAMES[name]
  return sanskritMode(mode) === 'hi' ? n.devanagari : n.iast
}

export const LEVEL_NAMES: readonly { short: string; long: string }[] = [
  { short: 'MD', long: 'Mahādaśā' },
  { short: 'AD', long: 'Antardaśā' },
  { short: 'PD', long: 'Pratyantardaśā' },
  { short: 'SD', long: 'Sūkṣmadaśā' },
  { short: 'PrD', long: 'Prāṇadaśā' },
  { short: 'DeD', long: 'Dehadaśā' },
]

/** panchanga §13.2: the 60 samvatsara names, index 0 = Prabhava. */
export const SAMVATSARA_NAMES: readonly string[] = [
  'Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajapati', 'Angirasa', 'Shrimukha', 'Bhava', 'Yuva', 'Dhatri', 'Ishvara',
  'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrisha', 'Chitrabhanu', 'Svabhanu', 'Tarana', 'Parthiva', 'Vyaya', 'Sarvajit',
  'Sarvadhari', 'Virodhi', 'Vikriti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi', 'Hevilambi', 'Vilambi',
  'Vikari', 'Sharvari', 'Plava', 'Shubhakrit', 'Shobhakrit', 'Krodhi', 'Vishvavasu', 'Parabhava', 'Plavanga', 'Kilaka',
  'Saumya', 'Sadharana', 'Virodhikrit', 'Paridhavi', 'Pramadicha', 'Ananda', 'Rakshasa', 'Nala', 'Pingala', 'Kalayukta',
  'Siddharthi', 'Raudra', 'Durmati', 'Dundubhi', 'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Akshaya',
]
