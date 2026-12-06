import { describe, expect, it } from 'vitest'
import {
  AYANAMSA_MODES,
  AYANAMSA_SE_ID,
  EXALTATION,
  karanaName,
  MOOLATRIKONA,
  NAKSHATRA_NAMES,
  nakshatraLord,
  OWN_SIGNS,
  SIGN_LORD,
  SIGN_NAMES,
  tithiName,
  VIMSHOTTARI_ORDER,
  VIMSHOTTARI_TOTAL_YEARS,
  VIMSHOTTARI_YEARS,
  YOGA_NAMES,
} from '@shared/constants'
import { constants as C } from 'sweph'

describe('name tables (display §2)', () => {
  it('sizes and numbering', () => {
    expect(SIGN_NAMES).toHaveLength(12)
    expect(SIGN_NAMES.map((s) => s.abbrEn).join(' ')).toBe('Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi')
    expect(NAKSHATRA_NAMES).toHaveLength(27)
    NAKSHATRA_NAMES.forEach((n, i) => expect(n.number).toBe(i + 1))
    expect(NAKSHATRA_NAMES.map((n) => n.shortEn).join(' ')).toBe(
      'Asw Bha Kri Roh Mrig Ardr Puna Push Asre Magh PPha UPha Hast Chit Swat Visa Anu Jye Mool PSha USha Srav Dhan Sat PBha UBha Rev',
    )
    expect(YOGA_NAMES).toHaveLength(27)
  })
  it('nakshatra lords in the display table equal the Vimshottari cycle (dashas §2.1)', () => {
    NAKSHATRA_NAMES.forEach((n, i) => expect(n.lord).toBe(VIMSHOTTARI_ORDER[i % 9]))
    expect(nakshatraLord(26)).toBe('Me')
    expect(nakshatraLord(9)).toBe('Ke')
  })
  it('Vimshottari years sum to 120', () => {
    expect(Object.values(VIMSHOTTARI_YEARS).reduce((a, b) => a + b, 0)).toBe(VIMSHOTTARI_TOTAL_YEARS)
  })
  it('tithi and karana names (display §2.4; panchanga §6 slot table)', () => {
    expect(tithiName(1).iast).toBe('Pratipadā')
    expect(tithiName(15).iast).toBe('Pūrṇimā')
    expect(tithiName(16).iast).toBe('Pratipadā')
    expect(tithiName(30).iast).toBe('Amāvāsyā')
    expect(karanaName(1).iast).toBe('Kiṃstughna')
    expect(karanaName(2).iast).toBe('Bava')
    expect(karanaName(8).iast).toBe('Viṣṭi (Bhadrā)')
    expect(karanaName(9).iast).toBe('Bava')
    expect(karanaName(57).iast).toBe('Viṣṭi (Bhadrā)')
    expect(karanaName(58).iast).toBe('Śakuni')
    expect(karanaName(59).iast).toBe('Catuṣpada')
    expect(karanaName(60).iast).toBe('Nāga')
    expect(() => karanaName(61)).toThrow(RangeError)
  })
})

describe('dignity tables (jaimini-misc §1–2)', () => {
  it('exaltation/debilitation are 180° apart', () => {
    for (const e of Object.values(EXALTATION)) {
      expect(e.abs).toBe(e.sign * 30 + e.deg)
      expect((e.debilAbs - e.abs + 360) % 360).toBe(180)
      expect(e.debilSign).toBe((e.sign + 6) % 12)
    }
  })
  it('sign lords and own signs agree', () => {
    for (const [p, signs] of Object.entries(OWN_SIGNS)) for (const s of signs) expect(SIGN_LORD[s]).toBe(p)
    for (const [p, mt] of Object.entries(MOOLATRIKONA)) expect(SIGN_LORD[mt.sign]).toBe(p === 'Mo' ? 'Ve' : p)
  })
})

describe('ayanamsa ids (astro-core §2.4) match sweph constants', () => {
  it('ids', () => {
    const map: Record<string, number> = {
      LAHIRI: C.SE_SIDM_LAHIRI,
      LAHIRI_ICRC: C.SE_SIDM_LAHIRI_ICRC,
      LAHIRI_1940: C.SE_SIDM_LAHIRI_1940,
      LAHIRI_VP285: C.SE_SIDM_LAHIRI_VP285,
      TRUE_CITRA: C.SE_SIDM_TRUE_CITRA,
      KRISHNAMURTI: C.SE_SIDM_KRISHNAMURTI,
      KRISHNAMURTI_VP291: C.SE_SIDM_KRISHNAMURTI_VP291,
      RAMAN: C.SE_SIDM_RAMAN,
      YUKTESHWAR: C.SE_SIDM_YUKTESHWAR,
      TRUE_PUSHYA: C.SE_SIDM_TRUE_PUSHYA,
      TRUE_REVATI: C.SE_SIDM_TRUE_REVATI,
      SURYASIDDHANTA: C.SE_SIDM_SURYASIDDHANTA,
      SS_CITRA: C.SE_SIDM_SS_CITRA,
      USER: C.SE_SIDM_USER,
    }
    for (const m of AYANAMSA_MODES) expect(AYANAMSA_SE_ID[m]).toBe(map[m])
  })
})
