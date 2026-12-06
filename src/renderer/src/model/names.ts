/**
 * Name lookup in the three label modes (English / IAST / Devanagari). Tables come from @shared/constants
 * (display §2); nothing here invents a name.
 *
 * The label mode is stored through existing display keys: `labels.script` ('hi' → Devanagari) and
 * `nakshatra.nameStyle` ('simple' → English, 'iast'/'short' → IAST).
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

/** BCP-47 language tag for a label in this mode (display §11.2, WCAG 3.1.2). */
export function langOf(mode: LabelMode): string | undefined {
  if (mode === 'hi') return 'hi'
  if (mode === 'iast') return 'sa-Latn'
  return undefined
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
  return n.english
}

export function pointEnglish(code: PointId): string {
  return POINT_NAMES[code].english
}

/** Sign 0..11 full name. */
export function signName(sign0: number, mode: LabelMode): string {
  const n = SIGN_NAMES[sign0]
  if (!n) return '?'
  if (mode === 'hi') return n.devanagari
  if (mode === 'iast') return n.iast
  return n.english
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

export function nakshatraName(index0: number, d: Pick<DisplaySettings, 'nakshatra' | 'labels'>): string {
  const n = NAKSHATRA_NAMES[index0]
  if (!n) return '?'
  switch (d.nakshatra.nameStyle) {
    case 'iast':
      return n.iast
    case 'simple':
      return n.simple
    case 'devanagari':
      return n.devanagari
    case 'short':
      return d.labels.script === 'hi' ? n.shortHi : n.shortEn
  }
}

// ---------------------------------------------------------------------------------------------------
// Panchanga (display §2.4)
// ---------------------------------------------------------------------------------------------------

const TITHI_EN = [
  'Pratipada', 'Dvitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi',
]

/** Tithi 1..30 name ("Śukla Daśamī"). */
export function tithiLabel(tithi1: number, mode: LabelMode): string {
  const paksha = tithi1 <= 15 ? PAKSHA_NAMES.shukla : PAKSHA_NAMES.krishna
  const pakEn = tithi1 <= 15 ? 'Shukla' : 'Krishna'
  if (tithi1 === 15) return pick(tithiName(15), 'Purnima', mode)
  if (tithi1 === 30) return pick(tithiName(30), 'Amavasya', mode)
  const n = tithiName(tithi1)
  const en = TITHI_EN[(tithi1 - 1) % 15] ?? '?'
  return `${pick(paksha, pakEn, mode)} ${pick(n, en, mode)}`
}

export function pakshaLabel(p: 'shukla' | 'krishna', mode: LabelMode): string {
  return pick(PAKSHA_NAMES[p], p === 'shukla' ? 'Shukla' : 'Krishna', mode)
}

const YOGA_EN = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi',
  'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya',
  'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
]

export function yogaLabel(index0: number, mode: LabelMode): string {
  const n = YOGA_NAMES[index0]
  return n ? pick(n, YOGA_EN[index0] ?? n.iast, mode) : '?'
}

/** Engine KaranaName (panchanga §6, resolved by the engine for fixedOrder) → display names (display §2.4). */
const KARANA_BY_NAME: Record<KaranaName, { dual: DualName; en: string }> = {
  Kimstughna: { dual: KIMSTUGHNA_NAME, en: 'Kimstughna' },
  Bava: { dual: MOVABLE_KARANA_NAMES[0] as DualName, en: 'Bava' },
  Balava: { dual: MOVABLE_KARANA_NAMES[1] as DualName, en: 'Balava' },
  Kaulava: { dual: MOVABLE_KARANA_NAMES[2] as DualName, en: 'Kaulava' },
  Taitila: { dual: MOVABLE_KARANA_NAMES[3] as DualName, en: 'Taitila' },
  Gara: { dual: MOVABLE_KARANA_NAMES[4] as DualName, en: 'Gara' },
  Vanija: { dual: MOVABLE_KARANA_NAMES[5] as DualName, en: 'Vanija' },
  Vishti: { dual: MOVABLE_KARANA_NAMES[6] as DualName, en: 'Vishti (Bhadra)' },
  Shakuni: { dual: SHAKUNI_NAME, en: 'Shakuni' },
  Chatushpada: { dual: CHATUSHPADA_NAME, en: 'Chatushpada' },
  Naga: { dual: NAGA_NAME, en: 'Naga' },
}

/** Karana label from the engine's resolved name (never re-derived from the index; types.ts KaranaName). */
export function karanaLabel(name: KaranaName, mode: LabelMode): string {
  const n = KARANA_BY_NAME[name]
  return pick(n.dual, n.en, mode)
}

const VARA_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function varaLabel(index: number, mode: LabelMode): string {
  const n = VARA_NAMES[index]
  return n ? pick(n, VARA_EN[index] ?? n.iast, mode) : '?'
}

export function weekdayEnglish(index: number): string {
  return VARA_EN[index] ?? '?'
}

const MASA_EN = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna']

export function masaLabel(name0: number, adhika: boolean, mode: LabelMode): string {
  const n = MASA_NAMES[name0]
  const base = n ? pick(n, MASA_EN[name0] ?? n.iast, mode) : '?'
  return adhika ? `${pick(ADHIKA_NAME, 'Adhika', mode)} ${base}` : base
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
// Dasha rulers
// ---------------------------------------------------------------------------------------------------

/** dashas §3 (BPHS 46.195–199): planet born of each yogini. */
export const YOGINI_PLANET: Record<YoginiName, PointId> = {
  Mangala: 'Mo', Pingala: 'Su', Dhanya: 'Ju', Bhramari: 'Ma', Bhadrika: 'Me', Ulka: 'Sa', Siddha: 'Ve', Sankata: 'Ra',
}

/**
 * Yogini names are shown in the spelling of dashas §3 (BPHS-S wording) in every mode: no spec table gives IAST or
 * Devanagari forms, and display §2 forbids inventing names. The born-of planet is shown alongside.
 */
export function yoginiLabel(name: YoginiName): string {
  return name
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
