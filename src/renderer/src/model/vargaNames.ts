/**
 * Varga names and the words for their methods (vargas.md §2 Ṣoḍaśavarga, BPHS ch. 6 vv. 2–4; §3 variants; §4 extras).
 *
 * Names are IAST with the anusvāra always ṃ (DESIGN §5 Vargas), read from the chart layer's `VARGA_IAST` so the
 * Overview slots, the chart headings and the Vargas view share one spelling; so are the Parāśara scheme notes (the
 * tile captions), so a rule has one wording on every screen (`cara · sthira · dvi`). A varga's method is shown only
 * through `methodInfo`: a short caption for a tile header, a name, the rule in words and its sources named in full.
 * The engine's method id (VargaChart.method) is never shown; an id this table does not know is "Other method".
 * Everything here is a lookup keyed by the engine's own results (D24).
 */
import type { CalcSettings, VargaKey } from '@shared/types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'
import { VARGA_IAST } from './labels'
import type { LabelMode } from './names'
import { bphs, PVR, pvrVa } from './sourceNames'

/** The sixteen of BPHS ch. 6, then the extras (vargas §2, §4): the display order everywhere. */
export const VARGA_ORDER: readonly VargaKey[] = [...SHODASHAVARGA_KEYS, ...EXTRA_VARGA_KEYS]

/** IAST name of every varga (`Navāṃśa`). */
export const VARGA_NAMES: Readonly<Record<VargaKey, string>> = Object.fromEntries(VARGA_ORDER.map((k) => [k, VARGA_IAST[k].iast])) as Record<VargaKey, string>

/** Devanagari name of every varga (`नवांश`). */
export const VARGA_DEVA: Readonly<Record<VargaKey, string>> = Object.fromEntries(VARGA_ORDER.map((k) => [k, VARGA_IAST[k].deva])) as Record<VargaKey, string>

/** `D9 Navāṃśa`: a chart's accessible title and the name of its Enlarge button. */
export function vargaTitle(v: VargaKey): string {
  return `${v} ${VARGA_NAMES[v]}`
}

/**
 * The two Saptavarga weight orders (vargas §7.1, disputed), in the words of Settings' options and of the Viṃśopaka
 * table's note (`weightsLabel`, which adds "weights"): one name for one setting value in both places.
 */
export const SAPTAVARGA_WEIGHTS_NAMES: Readonly<Record<CalcSettings['vargas']['vimshopaka']['saptavargaWeights'], string>> = {
  santhanamTable: 'Santhanam’s table',
  chapter6Order: 'BPHS ch. 6 order',
}

/** Where a method stands (vargas §2–§4): the BPHS text, a named variant, secondary sources only, or experimental. */
export type MethodStatus = 'classical' | 'variant' | 'secondary' | 'experimental'

export interface MethodInfo {
  /** The method's name (`Parāśara`, `Parivṛtti`, `Narasimha Rao`). */
  name: string
  /** Short scheme note for a tile header (`cara · sthira · dvi`), at most ~20 characters. */
  caption: string
  /** The rule in words, one sentence. */
  rule: string
  /** Sources named in full (`Bṛhat Parāśara Horā Śāstra 6.12; P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 6.2.9`). */
  sources: string
  status: MethodStatus
}

/**
 * Sources are named in full, as Settings' Technical disclosure names them (model/sourceNames): BPHS by chapter and
 * verse, P. V. R. Narasimha Rao's textbook (vargas source PVR-VA) by section, his articles by their printed titles.
 */
const PVR_D2 = `${PVR}, “Parasara’s Hora Chart Decoded”`
const PVR_D3 = `${PVR}, “Interpreting Parasara’s Dreshkana”`

/**
 * The Parāśara rule of each of the sixteen (vargas §2 table): rule and sources. Its caption is the varga's scheme note
 * in `VARGA_IAST` (DESIGN 08's words, IAST: `cara` for चर), the one the chart headings show, so the Vargas tile, the
 * Overview slot and the Kārakāṃśa heading can never word a rule two ways (QA coh: the tile read `chara`, the
 * headings `cara`).
 */
const PARASHARA: Readonly<Partial<Record<VargaKey, Omit<MethodInfo, 'name' | 'status' | 'caption'>>>> = {
  D1: {
    rule: 'The sign itself.',
    sources: `${bphs('6.5')}; ${pvrVa('6.2.1')}`,
  },
  D2: {
    rule: 'Odd signs: the first half is the Sun’s horā (Leo), the second the Moon’s (Cancer); even signs the reverse.',
    sources: `${bphs('6.5–6')}; ${pvrVa('6.2.2')}; ${PVR_D2}`,
  },
  D3: {
    rule: 'The 1st, 5th and 9th signs from the sign.',
    sources: `${bphs('6.7–8')}; ${pvrVa('6.2.3')}`,
  },
  D4: {
    rule: 'The 1st, 4th, 7th and 10th signs from the sign.',
    sources: `${bphs('6.9')}; ${pvrVa('6.2.4')}`,
  },
  D7: {
    rule: 'Odd signs count from the sign, even signs from the 7th from it.',
    sources: `${bphs('6.10–11')}; ${pvrVa('6.2.7')}`,
  },
  D9: {
    rule: 'Movable signs count from the sign, fixed signs from the 9th, dual signs from the 5th.',
    sources: `${bphs('6.12')}; ${pvrVa('6.2.9')}`,
  },
  D10: {
    rule: 'Odd signs count from the sign, even signs from the 9th from it.',
    sources: `${bphs('6.13–14')}; ${pvrVa('6.2.10')}`,
  },
  D12: {
    rule: 'Counted from the sign itself.',
    sources: `${bphs('6.15')}; ${pvrVa('6.2.12')}`,
  },
  D16: {
    rule: 'Movable signs count from Aries, fixed from Leo, dual from Sagittarius.',
    sources: `${bphs('6.16')}; ${pvrVa('6.2.13')}`,
  },
  D20: {
    rule: 'Movable signs count from Aries, fixed from Sagittarius, dual from Leo.',
    sources: `${bphs('6.17–21')}; ${pvrVa('6.2.14')}`,
  },
  D24: {
    rule: 'Odd signs count from Leo, even signs from Cancer.',
    sources: `${bphs('6.22–23')}; ${pvrVa('6.2.15')}`,
  },
  D27: {
    rule: 'Fire signs count from Aries, earth from Cancer, air from Libra, water from Capricorn.',
    sources: `${bphs('6.24–26')}; ${pvrVa('6.2.16')}`,
  },
  D30: {
    rule: 'Five unequal parts. Odd signs: Mars 5°, Saturn 5°, Jupiter 8°, Mercury 7°, Venus 5°; even signs in reverse.',
    sources: `${bphs('6.27–28')}; ${pvrVa('6.2.17')}`,
  },
  D40: {
    rule: 'Odd signs count from Aries, even signs from Libra.',
    sources: `${bphs('6.29–30')}; ${pvrVa('6.2.18')}`,
  },
  D45: {
    rule: 'Movable signs count from Aries, fixed from Leo, dual from Sagittarius.',
    sources: `${bphs('6.31–32')}; ${pvrVa('6.2.19')}`,
  },
  D60: {
    rule: 'Counted from the sign itself, as in R. Santhanam’s note on the verse.',
    sources: `${bphs('6.33')} (R. Santhanam’s note); ${pvrVa('6.2.20')}`,
  },
}

/** The extras' own rules (vargas §4): all rest on secondary sources only. */
const EXTRA: Readonly<Record<string, MethodInfo>> = {
  'D5:pvr': {
    name: 'Narasimha Rao',
    caption: 'D30 signs, equal parts',
    rule: 'Odd signs: Aries, Aquarius, Sagittarius, Gemini, Libra; even signs: Taurus, Virgo, Pisces, Capricorn, Scorpio (the D30 signs, in equal parts).',
    sources: pvrVa('6.2.5'),
    status: 'secondary',
  },
  'D6:pvr': {
    name: 'Narasimha Rao',
    caption: 'odd Ar · even Li',
    rule: 'Odd signs count from Aries, even signs from Libra.',
    sources: pvrVa('6.2.6'),
    status: 'secondary',
  },
  'D8:pvr': {
    name: 'Narasimha Rao',
    caption: 'Ar · Sg · Le',
    rule: 'Movable signs count from Aries, fixed from Sagittarius, dual from Leo.',
    sources: pvrVa('6.2.8'),
    status: 'secondary',
  },
  'D11:pvr': {
    name: 'Narasimha Rao',
    caption: 'Ar mirrored, forward',
    rule: 'Start as many signs before Aries as the sign is after it, then count forward.',
    sources: pvrVa('6.2.11'),
    status: 'secondary',
  },
  'D81:navaNavamsa': {
    name: 'Nava-navāṃśa',
    caption: 'D9 of D9',
    rule: 'The navāṃśa of the navāṃśa: 81 parts counted on from Aries.',
    sources: 'Praśna Mārga as cited in a secondary summary; no primary text read',
    status: 'secondary',
  },
  'D108:d9ThenD12': {
    name: 'D12 of D9',
    caption: 'D12 of D9',
    rule: 'The dvādaśāṃśa of the navāṃśa position.',
    sources: 'PyJHora (traditional D108); no primary text read',
    status: 'secondary',
  },
  'D108:d12ThenD9': {
    name: 'D9 of D12',
    caption: 'D9 of D12',
    rule: 'The navāṃśa of the dvādaśāṃśa position.',
    sources: 'PyJHora; no primary text read',
    status: 'secondary',
  },
  'D144:d12ThenD12': {
    name: 'D12 of D12',
    caption: 'D12 of D12',
    rule: 'The dvādaśāṃśa of the dvādaśāṃśa position, as the name says.',
    sources: 'PyJHora; no primary text read',
    status: 'secondary',
  },
  'D150:ownSignForward': {
    name: 'From the sign',
    caption: 'from sign',
    rule: '150 equal parts of 0°12′ counted forward from the sign.',
    sources: 'PyJHora (the method matching Jagannātha Horā); R. Santhanam only names the Nāḍyaṃśa',
    status: 'experimental',
  },
}

/** Variant methods of D2, D3 and D60 (vargas §3.1, §3.2, §3.6). */
const VARIANT: Readonly<Record<string, MethodInfo>> = {
  'D2:pvrEvenReverse': {
    name: 'Narasimha Rao even-reverse',
    caption: 'cyclic, even reversed',
    rule: 'The 24 horās counted cyclically from Aries, with the two halves of an even sign taken in reverse.',
    sources: PVR_D2,
    status: 'variant',
  },
  'D2:kashinatha': {
    name: 'Kāśīnātha',
    caption: 'lord’s day, night sign',
    rule: 'The Sun’s horā goes to the day-strong sign of the sign’s lord, the Moon’s horā to its night-strong sign.',
    sources: `${PVR_D2}; a Kāśīnātha horā handout (excerpts only, unverified)`,
    status: 'variant',
  },
  'D2:suprajarama': {
    name: 'Suprajarama',
    caption: 'tabled',
    // the RS-D2 table (vargas §3.1) in words, every one of its 24 entries (test/ui/vargaNames: against the engine); the
    // day and night signs are those of the Kāśīnātha table (Jupiter’s day sign Pisces)
    rule: 'A fixed table: in an odd sign the first half goes to the sign lord’s day sign and the second to the night sign of the lord of the 11th; in an even sign, to the lord’s night sign and to the 11th lord’s day sign.',
    sources: 'Raman Suprajarama, horā table in a jyotish-blog post (August 2005)',
    status: 'variant',
  },
  'D3:jagannatha': {
    name: 'Jagannātha',
    caption: '1·5·9 from movable',
    rule: 'The 1st, 5th and 9th signs from the movable sign of the same element.',
    sources: PVR_D3,
    status: 'variant',
  },
  'D3:somanatha': {
    name: 'Somanātha',
    caption: 'odd Ar · even Pi',
    rule: 'Odd signs count forward from Aries, even signs backward from Pisces, in alternation.',
    sources: 'PyJHora only; no primary text found',
    status: 'experimental',
  },
  'D60:fromAries': {
    name: 'From Aries',
    caption: 'from Ar',
    rule: 'Counted from Aries whatever the sign: the verse read literally.',
    sources: bphs('6.33'),
    status: 'variant',
  },
}

/** The cyclic method any varga can take (vargas §3.3): named for D2 and D3, a generalisation for the others. */
function parivritti(v: VargaKey): MethodInfo {
  const named = v === 'D2' || v === 'D3'
  return {
    name: 'Parivṛtti',
    caption: 'cyclic from Ar',
    rule: 'The parts laid on the signs cyclically from Aries.',
    sources: v === 'D2' ? `${bphs('6.6')}; ${PVR_D2}` : v === 'D3' ? PVR_D3 : 'Generalised from the D2 and D3 parivṛtti; not a named classical method for this varga',
    status: named ? 'variant' : 'secondary',
  }
}

/** Method names by engine id, for a place that names a method without its varga (the Scheme menu, Settings). */
const METHOD_NAMES: Readonly<Record<string, string>> = {
  parashara: 'Parāśara',
  parivritti: 'Parivṛtti',
  pvrEvenReverse: 'Narasimha Rao even-reverse',
  kashinatha: 'Kāśīnātha',
  suprajarama: 'Suprajarama',
  jagannatha: 'Jagannātha',
  somanatha: 'Somanātha',
  fromAries: 'From Aries',
  pvr: 'Narasimha Rao',
  navaNavamsa: 'Nava-navāṃśa',
  d9ThenD12: 'D12 of D9',
  d12ThenD9: 'D9 of D12',
  d12ThenD12: 'D12 of D12',
  ownSignForward: 'From the sign',
}

/** The name of a method id; an id this table does not know is "Other method", never the id. */
export function methodName(method: string): string {
  return METHOD_NAMES[method] ?? 'Other method'
}

/** Everything the view shows about the method a varga was charted with (never the engine's id). */
export function methodInfo(v: VargaKey, method: string): MethodInfo {
  if (method === 'parivritti') return parivritti(v)
  const own = EXTRA[`${v}:${method}`] ?? VARIANT[`${v}:${method}`]
  if (own) return own
  const p = method === 'parashara' ? PARASHARA[v] : undefined
  if (p) return { name: 'Parāśara', status: 'classical', caption: VARGA_IAST[v].note, ...p }
  return {
    name: methodName(method),
    caption: methodName(method),
    rule: 'A method this version does not describe.',
    sources: 'none recorded',
    status: 'variant',
  }
}

/** One line for a tooltip: `D9 Navāṃśa · Parāśara: Movable signs … Sources: Bṛhat Parāśara Horā Śāstra 6.12; …`. */
export function methodTitle(v: VargaKey, method: string): string {
  const m = methodInfo(v, method)
  return `${vargaTitle(v)} · ${m.name}: ${m.rule} Sources: ${m.sources}.`
}

// ---------------------------------------------------------------------------------------------------
// Names the engine gives in Santhanam's ASCII spellings, shown in IAST (DESIGN §5 Vargas; display §2.2)
// ---------------------------------------------------------------------------------------------------

/**
 * Deities of the parts of a sign (vargas §5; BPHS ch. 6), keyed by the engine's spelling. One table serves every varga
 * but D20 and D60, whose lists reuse a spelling for a different name (D20 `Anala` the goddess Analā, D24 `Anala` Agni;
 * D20 `Ghora` Ghorā, D60 `Ghora` the aṃśa).
 */
const DEITY_IAST: Readonly<Record<string, string>> = {
  // D3, D4 (BPHS 6.7–9)
  Narada: 'Nārada',
  Agastya: 'Agastya',
  Durvasa: 'Durvāsā',
  Sanaka: 'Sanaka',
  Sananda: 'Sananda',
  Kumara: 'Kumāra',
  Sanatana: 'Sanātana',
  // D7 (6.10–11)
  Kshara: 'Kṣāra',
  Ksheera: 'Kṣīra',
  Dadhi: 'Dadhi',
  Ghrita: 'Ghṛta',
  Ikshurasa: 'Ikṣurasa',
  Madya: 'Madya',
  Shuddhajala: 'Śuddhajala',
  // D9 (6.12)
  Deva: 'Deva',
  Manushya: 'Manuṣya',
  Rakshasa: 'Rākṣasa',
  // D10, D30 (6.13–14, 6.27–28)
  Indra: 'Indra',
  Agni: 'Agni',
  Yama: 'Yama',
  Varuna: 'Varuṇa',
  Vayu: 'Vāyu',
  Kubera: 'Kubera',
  Isana: 'Īśāna',
  Brahma: 'Brahmā',
  Anantha: 'Ananta',
  // D12, D16, D45 (6.15–16, 6.31–32)
  Ganesa: 'Gaṇeśa',
  'Aswini Kumara': 'Aśvinīkumāra',
  Sarpa: 'Sarpa',
  Vishnu: 'Viṣṇu',
  Siva: 'Śiva',
  Surya: 'Sūrya',
  // D24 (6.22–23)
  Skanda: 'Skanda',
  Parsudhara: 'Paraśudhara',
  Anala: 'Anala',
  Viswakarma: 'Viśvakarmā',
  Bhaga: 'Bhaga',
  Mitra: 'Mitra',
  Maya: 'Maya',
  Antaka: 'Antaka',
  Vrishadhwaja: 'Vṛṣadhvaja',
  Govinda: 'Govinda',
  Madana: 'Madana',
  Bhima: 'Bhīma',
  // D27 (6.24–26)
  Dastra: 'Dasra',
  Chandra: 'Candra',
  Isa: 'Īśa',
  Aditi: 'Aditi',
  Jiva: 'Jīva',
  Ahi: 'Ahi',
  Pitara: 'Pitṛ',
  Aryama: 'Aryamā',
  Tvashta: 'Tvaṣṭā',
  Marut: 'Marut',
  Sakragni: 'Śakrāgnī',
  Vasava: 'Vāsava',
  Visvadeva: 'Viśvedeva',
  Vasu: 'Vasu',
  Ajapa: 'Ajapāda',
  Ahirbudhanya: 'Ahirbudhnya',
  Pusha: 'Pūṣā',
  // D40 (6.29–30)
  Marichi: 'Marīci',
  Dhata: 'Dhātā',
  Ravi: 'Ravi',
  Yaksha: 'Yakṣa',
  Gandharva: 'Gandharva',
  Kala: 'Kāla',
}

/** D20's goddesses (BPHS 6.17–21), odd and even signs. */
const D20_IAST: Readonly<Record<string, string>> = {
  Kali: 'Kālī',
  Gauri: 'Gaurī',
  Jaya: 'Jayā',
  Lakshmi: 'Lakṣmī',
  Vijaya: 'Vijayā',
  Vimala: 'Vimalā',
  Sati: 'Satī',
  Tara: 'Tārā',
  Jvalamukhi: 'Jvālāmukhī',
  Sveta: 'Śvetā',
  Lalita: 'Lalitā',
  Bagalamukhi: 'Bagalāmukhī',
  Pratyangira: 'Pratyaṅgirā',
  Sachi: 'Śacī',
  Raudri: 'Raudrī',
  Bhavani: 'Bhavānī',
  Varada: 'Varadā',
  Tripura: 'Tripurā',
  Sumukhi: 'Sumukhī',
  Daya: 'Dayā',
  Megha: 'Meghā',
  Chinnasi: 'Chinnaśīrṣā',
  Pisachini: 'Piśācinī',
  Dhoomavathi: 'Dhūmāvatī',
  Matangi: 'Mātaṅgī',
  Bala: 'Bālā',
  Bhadra: 'Bhadrā',
  Aruna: 'Aruṇā',
  Anala: 'Analā',
  Pingala: 'Piṅgalā',
  Chuchchuka: 'Cucchukā',
  Ghora: 'Ghorā',
  Vaarahi: 'Vārāhī',
  Vaishnavi: 'Vaiṣṇavī',
  Sita: 'Sitā',
  Bhuvanesvari: 'Bhuvaneśvarī',
  Bhairavi: 'Bhairavī',
  Mangala: 'Maṅgalā',
  Aparajita: 'Aparājitā',
}

/** The sixty aṃśas of D60 (BPHS 6.33–41). */
const D60_IAST: Readonly<Record<string, string>> = {
  Ghora: 'Ghora',
  Rakshasa: 'Rākṣasa',
  Deva: 'Deva',
  Kubera: 'Kubera',
  Yaksha: 'Yakṣa',
  Kinnara: 'Kinnara',
  Bhrashta: 'Bhraṣṭa',
  Kulaghna: 'Kulaghna',
  Garala: 'Garala',
  Vahni: 'Vahni',
  Maya: 'Māyā',
  Purishaka: 'Purīṣaka',
  Apampathi: 'Apāṃpati',
  Marutwan: 'Marutvān',
  Kala: 'Kāla',
  Kaala: 'Kāla',
  Sarpa: 'Sarpa',
  Amrita: 'Amṛta',
  Indu: 'Indu',
  Mridu: 'Mṛdu',
  Komala: 'Komala',
  Heramba: 'Heramba',
  Brahma: 'Brahmā',
  Vishnu: 'Viṣṇu',
  Maheswara: 'Maheśvara',
  Ardra: 'Ārdra',
  Kalinasa: 'Kalināśa',
  Kshiteesa: 'Kṣitīśa',
  Kamalakara: 'Kamalākara',
  Gulika: 'Gulika',
  Mrityu: 'Mṛtyu',
  Davagni: 'Dāvāgni',
  Yama: 'Yama',
  Kantaka: 'Kaṇṭaka',
  Sudha: 'Sudhā',
  Poornachandra: 'Pūrṇacandra',
  Vishadagdha: 'Viṣadagdha',
  Kulanasa: 'Kulanāśa',
  Vamsakshaya: 'Vaṃśakṣaya',
  Utpata: 'Utpāta',
  Saumya: 'Saumya',
  Seetala: 'Śītala',
  Karaladamshtra: 'Karāladaṃṣṭra',
  Chandramukhi: 'Candramukhī',
  Praveena: 'Pravīṇa',
  Kalapavaka: 'Kālapāvaka',
  Dandayudha: 'Daṇḍāyudha',
  Nirmala: 'Nirmala',
  Kroora: 'Krūra',
  Atiseetala: 'Atiśītala',
  Payodhi: 'Payodhi',
  Bhramana: 'Bhramaṇa',
  'Chandrarekha (Indurekha)': 'Candrarekhā (Indurekhā)',
}

/** The `santhanam8` Viṃśopaka grades (BPHS 7.30–32). */
const GRADE_IAST: Readonly<Record<string, string>> = {
  Atipoorna: 'Atipūrṇa',
  Poorna: 'Pūrṇa',
  Atimadhya: 'Atimadhya',
  Madhya: 'Madhya',
  Swalpa: 'Svalpa',
  Atiswalpa: 'Atisvalpa',
  Heena: 'Hīna',
  Atiheena: 'Atihīna',
}

/** The aṃśa groups (vargas §8; BPHS 6.42–53). */
const AMSA_GROUP_IAST: Readonly<Record<string, string>> = {
  Kimsuka: 'Kiṃśuka',
  Vyanjana: 'Vyañjana',
  Chamara: 'Cāmara',
  Chatra: 'Chatra',
  Kundala: 'Kuṇḍala',
  Mukuta: 'Mukuṭa',
  Parijata: 'Pārijāta',
  Uttama: 'Uttama',
  Gopura: 'Gopura',
  Simhasana: 'Siṃhāsana',
  Paravata: 'Pārāvata',
  Devaloka: 'Devaloka',
  Brahmaloka: 'Brahmaloka',
  Sakravahana: 'Śakravāhana',
  Sridhama: 'Śrīdhāma',
  Bhedaka: 'Bhedaka',
  Kusuma: 'Kusuma',
  Nagapushpa: 'Nāgapuṣpa',
  Kanduka: 'Kanduka',
  Kerala: 'Kerala',
  Kalpavriksha: 'Kalpavṛkṣa',
  Chandanavana: 'Candanavana',
  Poornachandra: 'Pūrṇacandra',
  Uchchaisrava: 'Uccaiḥśravas',
  Dhanvantari: 'Dhanvantari',
  Suryakanta: 'Sūryakānta',
  Vidruma: 'Vidruma',
  Sakrasimhasana: 'Śakrasiṃhāsana',
  Goloka: 'Goloka',
  'Sri Vallabha': 'Śrīvallabha',
}

/** The IAST name of a deity or aṃśa the engine gives for a varga's part (`vargaDeity`, the D60 aṃśa), if the tables hold it. */
export function deityIast(varga: VargaKey, name: string): string | undefined {
  const table = varga === 'D60' ? D60_IAST : varga === 'D20' ? D20_IAST : DEITY_IAST
  return table[name]
}

/** The name shown for a deity or aṃśa: its IAST name; a spelling the tables do not hold is shown as the engine gives it. */
export function deityName(varga: VargaKey, name: string): string {
  return deityIast(varga, name) ?? name
}

/** IAST vowels: the independent letter and the sign after a consonant (none for `a`). */
const DEVA_VOWEL: Readonly<Record<string, readonly [string, string]>> = {
  a: ['अ', ''],
  ā: ['आ', 'ा'],
  i: ['इ', 'ि'],
  ī: ['ई', 'ी'],
  u: ['उ', 'ु'],
  ū: ['ऊ', 'ू'],
  ṛ: ['ऋ', 'ृ'],
  ṝ: ['ॠ', 'ॄ'],
  ḷ: ['ऌ', 'ॢ'],
  ḹ: ['ॡ', 'ॣ'],
  e: ['ए', 'े'],
  ai: ['ऐ', 'ै'],
  o: ['ओ', 'ो'],
  au: ['औ', 'ौ'],
}

/** IAST consonants, the aspirates as two letters (`kh`, `ch`). */
const DEVA_CONSONANT: Readonly<Record<string, string>> = {
  k: 'क', kh: 'ख', g: 'ग', gh: 'घ', ṅ: 'ङ',
  c: 'च', ch: 'छ', j: 'ज', jh: 'झ', ñ: 'ञ',
  ṭ: 'ट', ṭh: 'ठ', ḍ: 'ड', ḍh: 'ढ', ṇ: 'ण',
  t: 'त', th: 'थ', d: 'द', dh: 'ध', n: 'न',
  p: 'प', ph: 'फ', b: 'ब', bh: 'भ', m: 'म',
  y: 'य', r: 'र', l: 'ल', v: 'व',
  ś: 'श', ṣ: 'ष', s: 'स', h: 'ह',
}

/** The anusvāra and the visarga. */
const DEVA_SIGN: Readonly<Record<string, string>> = { ṃ: 'ं', ṁ: 'ं', ḥ: 'ः' }

const VIRAMA = '्'

/**
 * A Sanskrit word in IAST written in Devanagari by the standard IAST ↔ Devanagari mapping, letter for letter (lossless
 * for Sanskrit; SCOPE C37): a consonant takes the vowel after it as its sign, and one with no vowel after it the
 * virāma, so consonants join (`Kṣitīśa` → `क्षितीश`, `Marutvān` → `मरुत्वान्`). The longer letter is read first
 * (`ai` before `a`, `kh` before `k`). A space or a bracket stays as it is.
 */
function iastToDevanagari(iast: string): string {
  const s = iast.normalize('NFC').toLowerCase()
  let out = ''
  let bare = false // the last letter written is a consonant with no vowel yet
  for (let i = 0; i < s.length; ) {
    const two = s.slice(i, i + 2)
    const one = s.charAt(i)
    const cons = DEVA_CONSONANT[two] !== undefined ? two : DEVA_CONSONANT[one] !== undefined ? one : null
    const vowel = cons === null ? (DEVA_VOWEL[two] !== undefined ? two : DEVA_VOWEL[one] !== undefined ? one : null) : null
    if (cons !== null) {
      out += (bare ? VIRAMA : '') + DEVA_CONSONANT[cons]
      bare = true
      i += cons.length
    } else if (vowel !== null) {
      const [own, sign] = DEVA_VOWEL[vowel]!
      out += bare ? sign : own
      bare = false
      i += vowel.length
    } else {
      out += (bare ? VIRAMA : '') + (DEVA_SIGN[one] ?? one)
      bare = false
      i += 1
    }
  }
  return bare ? out + VIRAMA : out
}

/**
 * A varga part's name (a deity, or a D60 aṃśa; the engine's `deity`, BT2's `part`) in the label mode, one spelling on
 * every view (SCOPE C37; the Vargas view's deity column, the Strata, the Sandhi lanes): IAST (`deityName`, ruling 14),
 * and under the Devanagari labels that IAST in Devanagari (`Pitṛ` → `पितृ`; D60's are `SHASHTIAMSA_SPELLED`'s). A name
 * the tables do not hold is shown as the engine gives it, in every mode.
 */
export function partName(varga: VargaKey, name: string, mode: LabelMode): string {
  const iast = deityIast(varga, name)
  if (iast === undefined) return name
  return mode === 'hi' ? iastToDevanagari(iast) : iast
}

/** The IAST name of a `santhanam8` Viṃśopaka grade, or undefined for a key that is not one. */
export function gradeName(grade: string): string | undefined {
  return GRADE_IAST[grade]
}

/** The IAST name of an aṃśa group, if the table holds it. */
export function amsaGroupIast(name: string): string | undefined {
  return AMSA_GROUP_IAST[name]
}

/** The name shown for an aṃśa group: its IAST name; a name the table does not hold is shown as the engine gives it. */
export function amsaGroupName(name: string): string {
  return amsaGroupIast(name) ?? name
}
