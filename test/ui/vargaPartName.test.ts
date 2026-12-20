/**
 * SCOPE C37: every varga part (a deity, or a D60 aṃśa) is written in Devanagari under `labels = hi`, in every view,
 * through one `partName(varga, name, mode)` (model/vargaNames). The spelling is the app's IAST name transliterated by
 * the standard IAST ↔ Devanagari mapping, which is lossless for Sanskrit: this test reads each Devanagari spelling back
 * to IAST with a decoder of its own and asks for the IAST it came from. D60's agree with planetFacts'
 * `SHASHTIAMSA_SPELLED`, the D60 table's hand-written Devanagari.
 */
import { describe, expect, it } from 'vitest'
import { SHASHTIAMSA_NAMES, vargaDeity, VARGA_DIVISIONS } from '@engine/vargas'
import { SHASHTIAMSA_SPELLED } from '../../src/renderer/src/components/planetFacts'
import { deityIast, partName, VARGA_ORDER } from '../../src/renderer/src/model/vargaNames'

/** Devanagari independent vowels, read as IAST. */
const VOWEL: Readonly<Record<string, string>> = { अ: 'a', आ: 'ā', इ: 'i', ई: 'ī', उ: 'u', ऊ: 'ū', ऋ: 'ṛ', ॠ: 'ṝ', ऌ: 'ḷ', ॡ: 'ḹ', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au' }
/** Devanagari vowel signs after a consonant, read as IAST. */
const SIGN: Readonly<Record<string, string>> = { 'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'ॣ': 'ḹ', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' }
/** Devanagari consonants, read as IAST (each with its inherent `a` unless a sign or the virāma follows). */
const CONSONANT: Readonly<Record<string, string>> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ṅ', च: 'c', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'ñ', ट: 'ṭ', ठ: 'ṭh', ड: 'ḍ', ढ: 'ḍh', ण: 'ṇ',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v',
  श: 'ś', ष: 'ṣ', स: 's', ह: 'h',
}
const VIRAMA = '्'

/** Devanagari read back to IAST, lower case. */
function toIast(deva: string): string {
  const cs = [...deva]
  let out = ''
  for (let i = 0; i < cs.length; i++) {
    const ch = cs[i]!
    const next = cs[i + 1]
    if (CONSONANT[ch] !== undefined) {
      out += CONSONANT[ch]
      if (next === VIRAMA) i++
      else if (next !== undefined && SIGN[next] !== undefined) {
        out += SIGN[next]
        i++
      } else out += 'a'
    } else if (VOWEL[ch] !== undefined) out += VOWEL[ch]
    else if (ch === 'ं') out += 'ṃ'
    else if (ch === 'ः') out += 'ḥ'
    else out += ch
  }
  return out
}

/** One name in Devanagari, or two with the second in brackets (`चन्द्ररेखा (इन्दुरेखा)`). */
const DEVA_NAME = /^[ऀ-ॿ]+(?: \([ऀ-ॿ]+\))?$/u

/** Every part name the engine gives (`vargaDeity`), by varga, over every sign and part. */
function engineParts(): { varga: (typeof VARGA_ORDER)[number]; name: string }[] {
  const seen = new Map<string, { varga: (typeof VARGA_ORDER)[number]; name: string }>()
  for (const varga of VARGA_ORDER) {
    const n = VARGA_DIVISIONS[varga]
    for (let s = 0; s < 12; s++)
      for (let p = 0; p < n; p++) {
        const name = vargaDeity(varga, s, ((p + 0.5) * 30) / n)
        if (name !== undefined) seen.set(`${varga}:${name}`, { varga, name })
      }
  }
  return [...seen.values()]
}

describe('partName (SCOPE C37): one spelling of a varga part per label mode, Devanagari under the Devanagari labels', () => {
  const parts = engineParts()

  it('every part the engine gives is held, IAST in the English and IAST modes, Devanagari that reads back to that IAST', () => {
    expect(parts.length).toBeGreaterThan(150)
    for (const { varga, name } of parts) {
      const iast = deityIast(varga, name)
      expect(iast, `${varga} ${name}`).toBeDefined()
      expect(partName(varga, name, 'iast'), `${varga} ${name}`).toBe(iast)
      expect(partName(varga, name, 'en'), `${varga} ${name}`).toBe(iast)
      const deva = partName(varga, name, 'hi')
      expect(deva, `${varga} ${name}`).toMatch(DEVA_NAME)
      expect(toIast(deva), `${varga} ${name}: ${deva}`).toBe(iast!.normalize('NFC').toLowerCase())
    }
  })

  it("D60's Devanagari is the D60 table's (SHASHTIAMSA_SPELLED), aṃśa by aṃśa", () => {
    expect(SHASHTIAMSA_NAMES).toHaveLength(60)
    SHASHTIAMSA_NAMES.forEach((name, i) => {
      const spelled = SHASHTIAMSA_SPELLED[i]!
      expect(partName('D60', name, 'iast'), `D60 ${i + 1} ${name}`).toBe(spelled.iast)
      expect(partName('D60', name, 'hi'), `D60 ${i + 1} ${name}`).toBe(spelled.deva)
    })
  })

  it('writes conjuncts, the aspirates, the virāma and the anusvāra by the standard mapping', () => {
    // standard IAST ↔ Devanagari letters (the names BPHS ch. 6 gives; worked letter by letter, provenance: derived)
    expect(partName('D27', 'Pitara', 'hi')).toBe('पितृ') // p i t ṛ: the vowel sign ृ on त
    expect(partName('D27', 'Bhaga', 'hi')).toBe('भग') // bh, an aspirate as one letter
    expect(partName('D12', 'Aswini Kumara', 'hi')).toBe('अश्विनीकुमार') // ś + v joined by the virāma
    expect(partName('D20', 'Chinnasi', 'hi')).toBe('छिन्नशीर्षा') // ch = छ, n + n, r + ṣ
    expect(partName('D20', 'Chuchchuka', 'hi')).toBe('चुच्छुका') // c + ch = च्छ
    expect(partName('D20', 'Pratyangira', 'hi')).toBe('प्रत्यङ्गिरा') // ṅ + g
    expect(partName('D27', 'Sakragni', 'hi')).toBe('शक्राग्नी') // k + r, g + n
    expect(partName('D60', 'Marutwan', 'hi')).toBe('मरुत्वान्') // a final consonant takes the virāma
    expect(partName('D60', 'Apampathi', 'hi')).toBe('अपांपति') // ṃ = ं
    expect(partName('D20', 'Vaishnavi', 'hi')).toBe('वैष्णवी') // ai = ै
    expect(partName('D20', 'Raudri', 'hi')).toBe('रौद्री') // au = ौ
    // the varga decides a spelling two lists share (D20's goddess Analā, D24's Anala)
    expect(partName('D20', 'Anala', 'hi')).toBe('अनला')
    expect(partName('D24', 'Anala', 'hi')).toBe('अनल')
  })

  it('a name the tables do not hold is shown as the engine gives it, in every mode', () => {
    for (const mode of ['en', 'iast', 'hi'] as const) expect(partName('D3', 'Unlisted', mode)).toBe('Unlisted')
  })
})
