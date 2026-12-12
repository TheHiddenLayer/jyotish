/**
 * The U6 views' graha and sign forms (docs/spec/redesign/U6.md §4b; model/nameForms.ts) and the Jaimini view's
 * Sanskrit row names (model/jaiminiView.ts):
 * - (W2 QA) one rule for Aṣṭakavarga, Strength and Jaimini: in Devanagari each graha and sign is its name, never its
 *   short form beside the name ("श शनि", "सू सूर्य") nor alone; the short form is the tooltip's "in the charts"; the
 *   Latin modes keep the abbreviation;
 * - (W2 QA) the tārā, special lagna and upagraha names have a Devanagari form for the Devanagari mode (they stayed IAST:
 *   "3 Vipat", "Bhāva lagna", "Gulika"), and each is its IAST name letter for letter: checked by an IAST → Devanagari
 *   transliteration written here, independent of the tables.
 */
import { describe, expect, it } from 'vitest'
import type { DisplaySettings, PointId, TaraName } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { POINT_NAMES, SIGN_NAMES } from '@shared/constants'
import { POINT_ROW_NAMES, TARA_NAMES, saLabel } from '../../src/renderer/src/model/jaiminiView'
import { grahaName, grahaShort, grahaTip, namesOnly, signHeadTip, signHeadTitle, signShort, signTip } from '../../src/renderer/src/model/nameForms'
import { labelModeOf, labelModePatch, type LabelMode } from '../../src/renderer/src/model/names'

const display = (mode: LabelMode): DisplaySettings => {
  const p = labelModePatch(mode)
  return { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, ...p.labels }, nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, ...p.nakshatra } } as DisplaySettings
}
const GRAHAS: readonly PointId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
const DEVA = /^[ऀ-ॿ]+(?:[ -][ऀ-ॿ]+)*$/u

describe('namesOnly: the Devanagari mode writes names alone', () => {
  it('only Devanagari labels in the Devanagari script', () => {
    for (const m of ['en', 'iast', 'hi'] as const) {
      const d = display(m)
      expect(labelModeOf(d)).toBe(m)
      expect(namesOnly(m, d)).toBe(m === 'hi')
    }
  })

  it('Devanagari: every graha is its name ("शनि", never "श" or "श शनि"), its short form in the tooltip', () => {
    const d = display('hi')
    for (const p of GRAHAS) {
      const name = grahaShort(p, 'hi', d)
      expect(name).toBe(POINT_NAMES[p].devanagari)
      expect(name).not.toBe(POINT_NAMES[p].abbrHi)
      // the IAST name, its English gloss where it has one (none for Rāhu and Ketu: no "Ketu · Ketu"), the charts' form
      const gloss = p === 'Ra' || p === 'Ke' ? '' : ` · ${POINT_NAMES[p].english}`
      expect(grahaTip(p, 'hi', d)).toBe(`${POINT_NAMES[p].iast}${gloss} · ${p === 'Ju' ? d.labels.hiJupiter : POINT_NAMES[p].abbrHi} in the charts`)
    }
    expect(grahaTip('Ra', 'hi', d)).toBe('Rāhu · रा in the charts')
    expect(grahaTip('Ke', 'hi', d)).toBe('Ketu · के in the charts')
    expect(grahaShort('Sa', 'hi', d)).toBe('शनि')
    expect(grahaTip('Sa', 'hi', d)).toBe('Śani · Saturn · श in the charts')
  })

  it('Devanagari: every sign is its name, the cut short forms (वृश्चि, मक, ध) only in the tooltip', () => {
    const d = display('hi')
    SIGN_NAMES.forEach((s, i) => {
      expect(signShort(i, 'hi', d)).toBe(s.devanagari)
      // The charts' short form, unless it is the name itself (कर्क, कन्या): "… · कर्क in the charts" under a label
      // reading कर्क only repeated it (U6 polish, the tip's wording).
      if (s.abbrHi === s.devanagari) expect(signTip(i, 'hi', d)).not.toMatch(/in the charts/)
      else expect(signTip(i, 'hi', d).endsWith(`· ${s.abbrHi} in the charts`)).toBe(true)
    })
    expect(SIGN_NAMES.filter((s) => s.abbrHi === s.devanagari).map((s) => s.devanagari)).toEqual(['कर्क', 'कन्या'])
    expect(signShort(7, 'hi', d)).toBe('वृश्चिक')
  })

  it('the Latin modes keep the abbreviation, and the tooltip names the other forms only', () => {
    for (const m of ['en', 'iast'] as const) {
      const d = display(m)
      for (const p of GRAHAS) {
        expect(grahaShort(p, m, d)).toBe(POINT_NAMES[p].abbrEn)
        expect(grahaTip(p, m, d)).not.toMatch(/in the charts/)
      }
      expect(signShort(7, m, d)).toBe('Sc')
    }
    expect(grahaTip('Sa', 'iast', display('iast'))).toBe('Śani · Saturn')
    expect(grahaTip('Sa', 'en', display('en'))).toBe('Śani')
  })

  it('a sign column head (Aṣṭakavarga grid and prastāra): the twelve names in Devanagari, never the mixed short forms; the abbreviation in the Latin modes', () => {
    // U6 QA: the heads read मे वृष मि कर्क सिं कन्या तु वृश्चि ध मक कुं मी, whole names (कर्क, कन्या) beside cut ones.
    const d = display('hi')
    const heads = SIGN_NAMES.map((_, i) => signShort(i, 'hi', d))
    expect(heads).toEqual(['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'])
    for (const cut of ['मे', 'वृष', 'मि', 'सिं', 'तु', 'वृश्चि', 'ध', 'मक', 'कुं', 'मी']) expect(heads).not.toContain(cut)
    // The tooltip of a name head: its other forms and the charts' short form; of an abbreviation: the sign in the mode.
    expect(signHeadTip(7, 'hi', d)).toBe('Vṛścika · Scorpio · वृश्चि in the charts')
    // कर्क is its own short form: the tip names the other forms only (was "… · कर्क in the charts", U6 polish).
    expect(signHeadTip(3, 'hi', d)).toBe('Karka (Karkaṭa) · Cancer')
    expect(SIGN_NAMES.map((_, i) => signShort(i, 'en', display('en')))).toEqual(['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'])
    // An abbreviation is spelled out in both forms, the mode's first, as a graha's tip ("Śani · Saturn"): the IAST
    // tip was the bare name "Vṛścika" and the English one the bare "Scorpio" (U6 polish, the tip's wording).
    expect(signHeadTip(7, 'en', display('en'))).toBe('Scorpio · Vṛścika')
    expect(signHeadTip(3, 'en', display('en'))).toBe('Cancer · Karka (Karkaṭa)')
    expect(signShort(7, 'iast', display('iast'))).toBe('Sc')
    expect(signHeadTip(7, 'iast', display('iast'))).toBe('Vṛścika · Scorpio')
    // The whole head tooltip names the Lagna before the sign, never after the charts' form ("… वृश्चि in the charts (Lagna)").
    expect(signHeadTitle(7, 'hi', d, true, '१')).toBe('House १ (Lagna): Vṛścika · Scorpio · वृश्चि in the charts')
    expect(signHeadTitle(7, 'iast', display('iast'), true)).toBe('Lagna: Vṛścika · Scorpio')
    expect(signHeadTitle(0, 'en', display('en'), false, '6')).toBe('House 6: Aries · Meṣa')
    expect(signHeadTitle(0, 'en', display('en'), false)).toBe('Aries · Meṣa')
    // An unknown birth time names the Lagna as the chart legend does, "Lagna (time unknown)" (W8); only the Lagna's head.
    expect(signHeadTitle(7, 'iast', display('iast'), true, undefined, true)).toBe('Lagna (time unknown): Vṛścika · Scorpio')
    expect(signHeadTitle(7, 'hi', d, true, '१', true)).toBe('House १ (Lagna, time unknown): Vṛścika · Scorpio · वृश्चि in the charts')
    expect(signHeadTitle(0, 'en', display('en'), false, '6', true)).toBe('House 6: Aries · Meṣa')
    expect(signHeadTitle(0, 'en', display('en'), false, undefined, true)).toBe('Aries · Meṣa')
    for (const m of ['en', 'iast', 'hi'] as const) for (let i = 0; i < 12; i++) expect(signHeadTip(i, m, display(m))).not.toMatch(/undefined|\(\)|· ·/)
  })

  it('a name is its primary form: "Guru", not "Guru (Bṛhaspati)"', () => {
    expect(grahaName('Ju', 'iast')).toBe('Guru')
    expect(grahaName('Ju', 'hi')).toBe('गुरु')
    expect(grahaName('Ju', 'en')).toBe('Jupiter')
  })
})

/**
 * IAST → Devanagari, enough for these names (no vocalic ḷ, no visarga): a consonant takes its vowel sign, or the
 * inherent a, or a virāma before another consonant or at the end of a word; a vowel opening a word is its letter.
 */
const CONS: Readonly<Record<string, string>> = {
  kh: 'ख', gh: 'घ', ch: 'छ', jh: 'झ', ṭh: 'ठ', ḍh: 'ढ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ',
  k: 'क', g: 'ग', ṅ: 'ङ', c: 'च', j: 'ज', ñ: 'ञ', ṭ: 'ट', ḍ: 'ड', ṇ: 'ण', t: 'त', d: 'द', n: 'न', p: 'प', b: 'ब', m: 'म',
  y: 'य', r: 'र', l: 'ल', v: 'व', ś: 'श', ṣ: 'ष', s: 'स', h: 'ह',
}
const VOWEL: Readonly<Record<string, [string, string]>> = {
  ai: ['ऐ', 'ै'], au: ['औ', 'ौ'], a: ['अ', ''], ā: ['आ', 'ा'], i: ['इ', 'ि'], ī: ['ई', 'ी'], u: ['उ', 'ु'], ū: ['ऊ', 'ू'],
  ṛ: ['ऋ', 'ृ'], e: ['ए', 'े'], o: ['ओ', 'ो'],
}
function deva(iast: string): string {
  const s = iast.toLowerCase()
  let out = ''
  let i = 0
  const take = (table: Readonly<Record<string, unknown>>): string | null => {
    for (const len of [2, 1]) if (s.slice(i, i + len) in table) return s.slice(i, i + len)
    return null
  }
  while (i < s.length) {
    const c = take(CONS)
    if (c) {
      out += CONS[c]
      i += c.length
      const v = take(VOWEL)
      if (v) {
        out += VOWEL[v]![1]
        i += v.length
      } else out += '्'
      continue
    }
    const v = take(VOWEL)
    if (v) {
      out += VOWEL[v]![0]
      i += v.length
      continue
    }
    if (s[i] === 'ṃ') out += 'ं'
    else out += s[i]
    i += 1
  }
  return out
}

describe('the Jaimini view’s Sanskrit row names (tārā, special lagnas, upagrahas)', () => {
  it('the transliteration reads known names right (the graha and sign tables)', () => {
    expect(deva('Maṅgala')).toBe('मङ्गल')
    expect(deva('Vṛścika')).toBe('वृश्चिक')
    expect(deva('Kumbha')).toBe('कुम्भ')
    expect(deva('Candra')).toBe('चन्द्र')
  })

  it('every tārā has its Devanagari name, the IAST letter for letter', () => {
    const keys: TaraName[] = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhana', 'Naidhana', 'Mitra', 'ParamaMitra']
    expect(Object.keys(TARA_NAMES).sort()).toEqual([...keys].sort())
    for (const k of keys) {
      const n = TARA_NAMES[k]
      expect(n.devanagari).toMatch(DEVA)
      expect(n.devanagari).toBe(deva(n.iast))
    }
    expect(TARA_NAMES.Vipat.devanagari).toBe('विपत्')
    expect(TARA_NAMES.Sadhana.devanagari).toBe('साधन')
  })

  it('every special lagna and upagraha has its Devanagari name, the IAST letter for letter', () => {
    const codes = Object.keys(POINT_ROW_NAMES) as (keyof typeof POINT_ROW_NAMES)[]
    expect(codes).toEqual(['BL', 'HL', 'GL', 'SL', 'PP', 'VL', 'Dh', 'Vy', 'Pv', 'IC', 'UK', 'Gk', 'Md', 'Kl', 'Mr', 'Ap', 'Yg'])
    for (const c of codes) {
      const n = POINT_ROW_NAMES[c]
      expect(n.devanagari).toMatch(DEVA)
      expect(n.devanagari).toBe(deva(n.iast))
    }
    expect(POINT_ROW_NAMES.BL.devanagari).toBe('भाव लग्न')
    expect(POINT_ROW_NAMES.Gk.devanagari).toBe('गुलिक')
    expect(POINT_ROW_NAMES.Yg.devanagari).toBe('यमघण्टक')
  })

  it('saLabel: Devanagari in the Devanagari mode, IAST in the IAST and English modes, the other script for the tooltip', () => {
    expect(saLabel(TARA_NAMES.Vipat, 'hi')).toEqual({ text: 'विपत्', other: 'Vipat' })
    expect(saLabel(TARA_NAMES.Vipat, 'iast')).toEqual({ text: 'Vipat', other: 'विपत्' })
    // Title case, as display §2 names them (Horā Lagna, Ghaṭī Lagna, Bhāva Lagna; cohesion #23).
    expect(saLabel(POINT_ROW_NAMES.BL, 'en')).toEqual({ text: 'Bhāva Lagna', other: 'भाव लग्न' })
  })
})
