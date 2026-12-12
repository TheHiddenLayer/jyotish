/**
 * Names in the three label modes (src/renderer/src/model/names.ts over the display §2 tables in
 * src/shared/constants/labels.ts):
 *
 * - every IAST / Devanagari pair spells one word one way: the Devanagari, transliterated letter for letter (a consonant
 *   carries its inherent a unless a virāma or a vowel sign follows; ं is ṃ, ः is ḥ), is the IAST. The anusvāra is
 *   written the way the IAST writes the nasal (मङ्गलवार beside Maṅgalavāra, never मंगलवार, which reads Maṃgalavāra), a
 *   long vowel or a doubled consonant is in both or neither (अमावास्या / Amāvāsyā, कार्त्तिक / Kārttika, ब्रह्मा /
 *   Brahmā). An IAST name with an alias (`Karka (Karkaṭa)`, `Dhanus (Dhanu)`) agrees through either of its two names.
 * - English mode translates only grahas, rāśis and weekdays; every other Sanskrit proper name is the IAST, never a
 *   third, ASCII spelling (cohesion ruling, names.ts header).
 * - Sanskrit is tagged `sa-Deva` / `sa-Latn` (DESIGN I8).
 */
import { describe, expect, it } from 'vitest'
import {
  ABHIJIT_NAME,
  ADHIKA_NAME,
  AMAVASYA_NAME,
  BALADI_NAMES,
  CHATUSHPADA_NAME,
  DEEPTADI_NAMES,
  DIGNITY_NAMES,
  JAGRADADI_NAMES,
  KARAKA_NAMES,
  KIMSTUGHNA_NAME,
  MASA_NAMES,
  MOVABLE_KARANA_NAMES,
  NAGA_NAME,
  NAKSHATRA_NAMES,
  PAKSHA_NAMES,
  POINT_NAMES,
  PURNIMA_NAME,
  SHAKUNI_NAME,
  SIGN_NAMES,
  TITHI_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
} from '@shared/constants'
import type { DisplaySettings, KaranaName, YoginiName } from '@shared/types'
import {
  karakaName,
  karanaLabel,
  langOf,
  masaLabel,
  nakshatraName,
  nakshatraNameMode,
  pakshaLabel,
  pointEnglish,
  pointGloss,
  pointName,
  sanskritMode,
  saName,
  signName,
  SPECIAL_LAGNA_NAMES,
  TARA_NAMES,
  TARA_WORD,
  taraName,
  tithiLabel,
  UPAGRAHA_NAMES,
  varaLabel,
  yogaLabel,
  yoginiLabel,
  type LabelMode,
} from '../../src/renderer/src/model/names'

const VOWEL: Readonly<Record<string, string>> = { अ: 'a', आ: 'ā', इ: 'i', ई: 'ī', उ: 'u', ऊ: 'ū', ऋ: 'ṛ', ॠ: 'ṝ', ऌ: 'ḷ', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au' }
const SIGN: Readonly<Record<string, string>> = { 'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' }
const CONS: Readonly<Record<string, string>> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ṅ', च: 'c', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'ñ', ट: 'ṭ', ठ: 'ṭh', ड: 'ḍ', ढ: 'ḍh', ण: 'ṇ',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'ś',
  ष: 'ṣ', स: 's', ह: 'h',
}
const VIRAMA = '्'

/** Sanskrit Devanagari → IAST, letter for letter (no Hindi schwa deletion: `आयुष्मान` is āyuṣmāna, not āyuṣmān). */
function iastOf(deva: string): string {
  const cs = [...deva]
  let out = ''
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]!
    const cons = CONS[c]
    if (cons !== undefined) {
      out += cons
      const next = cs[i + 1]
      if (next === VIRAMA) i += 1
      else if (next !== undefined && SIGN[next] !== undefined) {
        out += SIGN[next]
        i += 1
      } else out += 'a'
    } else if (VOWEL[c] !== undefined) out += VOWEL[c]
    else if (c === 'ं') out += 'ṃ'
    else if (c === 'ः') out += 'ḥ'
    else out += c
  }
  return out
}

/** The IAST forms a Devanagari name may agree with: the whole name, its primary name and its alias. */
function iastForms(iast: string): string[] {
  const m = /^(.*?)\s*\(([^)]*)\)$/.exec(iast)
  return [iast, ...(m ? [m[1]!, m[2]!] : [])].map((s) => s.toLowerCase())
}

const PAIRS: readonly (readonly [string, string, string])[] = [
  ...Object.values(POINT_NAMES).map((n) => [`graha ${n.code}`, n.iast, n.devanagari] as const),
  ...SIGN_NAMES.map((n) => [`rāśi ${n.number}`, n.iast, n.devanagari] as const),
  ...[...NAKSHATRA_NAMES, ABHIJIT_NAME].map((n) => [`nakṣatra ${n.number}`, n.iast, n.devanagari] as const),
  ...VARA_NAMES.map((n, i) => [`vāra ${i}`, n.iast, n.devanagari] as const),
  ...Object.entries(PAKSHA_NAMES).map(([k, n]) => [`pakṣa ${k}`, n.iast, n.devanagari] as const),
  ...[...TITHI_NAMES, PURNIMA_NAME, AMAVASYA_NAME].map((n, i) => [`tithi ${i + 1}`, n.iast, n.devanagari] as const),
  ...YOGA_NAMES.map((n, i) => [`yoga ${i + 1}`, n.iast, n.devanagari] as const),
  ...[...MOVABLE_KARANA_NAMES, KIMSTUGHNA_NAME, SHAKUNI_NAME, CHATUSHPADA_NAME, NAGA_NAME].map((n) => [`karaṇa ${n.iast}`, n.iast, n.devanagari] as const),
  ...[...MASA_NAMES, ADHIKA_NAME].map((n) => [`māsa ${n.iast}`, n.iast, n.devanagari] as const),
  ...Object.entries(DIGNITY_NAMES).map(([k, n]) => [`dignity ${k}`, n.iast, n.devanagari] as const),
  ...[...BALADI_NAMES, ...JAGRADADI_NAMES].map((n) => [`avasthā ${n.iast}`, n.iast, n.devanagari] as const),
  ...Object.entries(DEEPTADI_NAMES).map(([k, n]) => [`dīptādi ${k}`, n.iast, n.devanagari] as const),
  ...Object.entries(KARAKA_NAMES).map(([k, n]) => [`kāraka ${k}`, n.iast, n.devanagari] as const),
]

/** The Jaimini row names names.ts holds (tārās, special lagnas, upagrahas), for the Jaimini view and the inspector. */
const JAIMINI_PAIRS: readonly (readonly [string, string, string])[] = [
  ...Object.entries(TARA_NAMES).map(([k, n]) => [`tārā ${k}`, n.iast, n.devanagari] as const),
  ['tārā', TARA_WORD.iast, TARA_WORD.devanagari],
  ...Object.entries(SPECIAL_LAGNA_NAMES).map(([k, n]) => [`special lagna ${k}`, n.iast, n.devanagari] as const),
  ...Object.entries(UPAGRAHA_NAMES).map(([k, n]) => [`upagraha ${k}`, n.iast, n.devanagari] as const),
]

const YOGINIS: readonly YoginiName[] = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata']

describe('one word, one spelling: every IAST / Devanagari pair agrees letter for letter', () => {
  it('the transliteration is strict (inherent a, virāma, anusvāra as ṃ)', () => {
    expect(iastOf('मङ्गलवार')).toBe('maṅgalavāra')
    expect(iastOf('मंगलवार')).toBe('maṃgalavāra')
    expect(iastOf('आयुष्मान')).toBe('āyuṣmāna')
    expect(iastOf('वरीयान्')).toBe('varīyān')
    expect(iastOf('दुःखित')).toBe('duḥkhita')
  })

  it('in every display §2 table', () => {
    const bad = PAIRS.filter(([, iast, deva]) => !iastForms(iast).includes(iastOf(deva))).map(([k, iast, deva]) => `${k}: ${iast} ≠ ${deva} (${iastOf(deva)})`)
    expect(bad).toEqual([])
    expect(PAIRS.length).toBeGreaterThan(150)
  })

  it('the tārās, special lagnas and upagrahas (names.ts)', () => {
    const bad = JAIMINI_PAIRS.filter(([, iast, deva]) => !iastForms(iast).includes(iastOf(deva))).map(([k, iast, deva]) => `${k}: ${iast} ≠ ${deva} (${iastOf(deva)})`)
    expect(bad).toEqual([])
    expect(Object.keys(TARA_NAMES)).toHaveLength(9)
    expect(Object.keys(SPECIAL_LAGNA_NAMES)).toEqual(['BL', 'HL', 'GL', 'SL', 'PP', 'VL'])
    expect(Object.keys(UPAGRAHA_NAMES)).toEqual(['Dh', 'Vy', 'Pv', 'IC', 'UK', 'Gk', 'Md', 'Kl', 'Mr', 'Ap', 'Yg'])
  })

  it('a kāraka, tārā or row name in the label language: Devanagari in the Devanagari mode, else IAST (English too)', () => {
    expect(karakaName('AK', 'hi')).toEqual({ text: 'आत्मकारक', other: 'Ātmakāraka' })
    expect(karakaName('AK', 'iast')).toEqual({ text: 'Ātmakāraka', other: 'आत्मकारक' })
    expect(karakaName('AK', 'en')).toEqual({ text: 'Ātmakāraka', other: 'आत्मकारक' })
    expect(taraName('Sampat', 'hi')).toEqual({ text: 'सम्पत्', other: 'Sampat' })
    expect(taraName('ParamaMitra', 'en').text).toBe('Parama-mitra')
    expect(saName(UPAGRAHA_NAMES.Yg, 'hi').text).toBe('यमघण्टक')
    // Updated (Cohesion #23): title case, as display.md §2 names the special lagnas (`Horā Lagna`); Devanagari unchanged.
    expect(saName(SPECIAL_LAGNA_NAMES.SL, 'iast')).toEqual({ text: 'Śrī Lagna', other: 'श्री लग्न' })
    expect(Object.values(SPECIAL_LAGNA_NAMES).map((n) => n.iast)).toEqual(['Bhāva Lagna', 'Horā Lagna', 'Ghaṭī Lagna', 'Śrī Lagna', 'Prāṇapada', 'Varṇada Lagna'])
  })

  it('the yoginīs (names.ts)', () => {
    for (const y of YOGINIS) expect(iastOf(yoginiLabel(y, 'hi')), y).toBe(yoginiLabel(y, 'iast').toLowerCase())
  })

  it('the vāra, tithi, month and yoga the e2e found split (Maṅgalavāra, Amāvāsyā, Kārttika, Brahmā)', () => {
    expect(VARA_NAMES[2]).toEqual({ iast: 'Maṅgalavāra', devanagari: 'मङ्गलवार' })
    expect(POINT_NAMES.Ma.devanagari).toBe('मङ्गल')
    expect(AMAVASYA_NAME).toEqual({ iast: 'Amāvāsyā', devanagari: 'अमावास्या' })
    expect(MASA_NAMES[7]).toEqual({ iast: 'Kārttika', devanagari: 'कार्त्तिक' })
    expect(YOGA_NAMES[24]).toEqual({ iast: 'Brahmā', devanagari: 'ब्रह्मा' })
  })
})

const display = (nameStyle: DisplaySettings['nakshatra']['nameStyle'], script: 'en' | 'hi' = 'en'): Pick<DisplaySettings, 'nakshatra' | 'labels'> => ({
  nakshatra: { nameStyle },
  labels: { script, order: 'graha-first', hiJupiter: 'गु' } as unknown as DisplaySettings['labels'],
})

describe('English mode translates grahas, rāśis and weekdays only', () => {
  const KARANAS: readonly KaranaName[] = ['Kimstughna', 'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti', 'Shakuni', 'Chatushpada', 'Naga']

  // QA cohesion: English mode wrote `Rahu` (display §2.1's `english`, the IAST without its macron) in the Grahas table, the
  // Daśā rows and the Pañcāṅga inspector, on screens that say `Rāhu kāla` and `Rāhu and Ketu in gocara`.
  it('Rāhu and Ketu, which have no English name, are their IAST in English text; no gloss repeats them', () => {
    expect(pointName('Ra', 'en')).toBe('Rāhu')
    expect(pointEnglish('Ra')).toBe('Rāhu')
    expect(pointName('Ke', 'en')).toBe('Ketu')
    expect(pointGloss('Ra')).toBeNull()
    expect(pointGloss('Ke')).toBeNull()
    expect(pointGloss('Mo')).toBe('Moon')
    expect(pointGloss('As')).toBe('Ascendant')
    // every other point keeps its English name, and no English name of a point is an ASCII spelling of its IAST
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'As'] as const) expect(pointName(p, 'en')).toBe(POINT_NAMES[p].english)
    const bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    for (const p of Object.keys(POINT_NAMES) as (keyof typeof POINT_NAMES)[]) {
      const en = pointName(p, 'en')
      expect(en === POINT_NAMES[p].iast || bare(en) !== bare(POINT_NAMES[p].iast), `${p}: ${en}`).toBe(true)
    }
  })

  it('a graha, a rāśi and a weekday are English', () => {
    expect(pointName('Mo', 'en')).toBe('Moon')
    expect(signName(10, 'en')).toBe('Aquarius')
    expect(varaLabel(6, 'en')).toBe('Saturday')
    expect(varaLabel(6, 'iast')).toBe('Śanivāra')
    expect(varaLabel(2, 'hi')).toBe('मङ्गलवार')
  })

  it('every other Sanskrit proper name is the IAST (never an ASCII third spelling)', () => {
    for (let t = 1; t <= 30; t++) expect(tithiLabel(t, 'en')).toBe(tithiLabel(t, 'iast'))
    expect(tithiLabel(28, 'en')).toBe('Kṛṣṇa Trayodaśī')
    expect(tithiLabel(30, 'en')).toBe('Amāvāsyā')
    expect(pakshaLabel('krishna', 'en')).toBe('Kṛṣṇa')
    for (let y = 0; y < 27; y++) expect(yogaLabel(y, 'en')).toBe(YOGA_NAMES[y]!.iast)
    for (const k of KARANAS) expect(karanaLabel(k, 'en')).toBe(karanaLabel(k, 'iast'))
    for (let m = 0; m < 12; m++) expect(masaLabel(m, true, 'en')).toBe(`Adhika ${MASA_NAMES[m]!.iast}`)
    for (const y of YOGINIS) expect(yoginiLabel(y, 'en')).toBe(yoginiLabel(y, 'iast'))
  })

  it('a nakṣatra: the English mode style (`simple`) writes the IAST, its script mode says so', () => {
    for (let i = 0; i < 27; i++) expect(nakshatraName(i, display('simple'))).toBe(NAKSHATRA_NAMES[i]!.iast)
    expect(nakshatraName(22, display('simple'))).toBe('Dhaniṣṭhā')
    expect(nakshatraNameMode(display('simple'))).toBe('iast')
    expect(nakshatraNameMode(display('iast'))).toBe('iast')
    expect(nakshatraNameMode(display('devanagari'))).toBe('hi')
    expect(nakshatraNameMode(display('short', 'en'))).toBe('en')
    expect(nakshatraNameMode(display('short', 'hi'))).toBe('hi')
  })

  it('Devanagari mode writes Devanagari', () => {
    expect(tithiLabel(30, 'hi')).toBe('अमावास्या')
    expect(masaLabel(7, false, 'hi')).toBe('कार्त्तिक')
    expect(yogaLabel(24, 'hi')).toBe('ब्रह्मा')
  })
})

describe('language tags (DESIGN I8)', () => {
  it('Sanskrit in Devanagari is sa-Deva, in IAST sa-Latn; English is untagged', () => {
    expect((['hi', 'iast', 'en'] as LabelMode[]).map(langOf)).toEqual(['sa-Deva', 'sa-Latn', undefined])
    expect((['hi', 'iast', 'en'] as LabelMode[]).map(sanskritMode)).toEqual(['hi', 'iast', 'iast'])
  })
})
