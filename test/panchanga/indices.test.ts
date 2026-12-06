/**
 * Pure (ephemeris-free) panchanga rules: spec panchanga §2.2 index arithmetic, §3 tithi, §4 nakshatra, §5 yoga,
 * §6 karana (incl. fixedOrder setting), §13.2 samvatsara list, §14 ayana/ritu tables, §15 day divisions.
 */
import { describe, expect, it } from 'vitest'
import {
  abhijitSpan,
  ayanaOfLongitude,
  CHALDEAN_ORDER,
  choghadiya,
  elementIndexFromAngle,
  horas,
  jovianIndex,
  jovianYearChange,
  kalams,
  karanaName,
  muhurtas,
  pakshaOfTithi,
  panchangaIndices,
  rituOfMasa,
  rituOfSunSign,
  SAMVATSARA_NAMES,
} from '@engine/panchanga'
import { VARA_LORDS } from '@shared/constants'

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.1 — all 17 rows verbatim. Columns: λS, λM, E, tithi (No.), karana k (default name, SS-order
// name), nakshatra (No.), pada, Y, yoga (No.).
// ---------------------------------------------------------------------------------------------------

interface IdxRow {
  lS: number
  lM: number
  E: number
  tithiNo: number
  k: number
  kName: string
  kNameSS: string
  nakNo: number
  pada: number
  Y: number
  yogaNo: number
}

const ROWS: IdxRow[] = [
  { lS: 0, lM: 0, E: 0, tithiNo: 1, k: 0, kName: 'Kimstughna', kNameSS: 'Kimstughna', nakNo: 1, pada: 1, Y: 0, yogaNo: 1 },
  { lS: 0, lM: 11.999999, E: 11.999999, tithiNo: 1, k: 1, kName: 'Bava', kNameSS: 'Bava', nakNo: 1, pada: 4, Y: 11.999999, yogaNo: 1 },
  { lS: 0, lM: 12, E: 12, tithiNo: 2, k: 2, kName: 'Balava', kNameSS: 'Balava', nakNo: 1, pada: 4, Y: 12, yogaNo: 1 },
  { lS: 0, lM: 6, E: 6, tithiNo: 1, k: 1, kName: 'Bava', kNameSS: 'Bava', nakNo: 1, pada: 2, Y: 6, yogaNo: 1 },
  { lS: 100, lM: 280, E: 180, tithiNo: 16, k: 30, kName: 'Balava', kNameSS: 'Balava', nakNo: 22, pada: 1, Y: 20, yogaNo: 2 },
  { lS: 350, lM: 349.9999, E: 359.9999, tithiNo: 30, k: 59, kName: 'Naga', kNameSS: 'Chatushpada', nakNo: 27, pada: 1, Y: 339.9999, yogaNo: 26 },
  { lS: 359.5, lM: 0.5, E: 1.0, tithiNo: 1, k: 0, kName: 'Kimstughna', kNameSS: 'Kimstughna', nakNo: 1, pada: 1, Y: 0.0, yogaNo: 1 },
  { lS: 200, lM: 374, E: 174, tithiNo: 15, k: 29, kName: 'Bava', kNameSS: 'Bava', nakNo: 2, pada: 1, Y: 214, yogaNo: 17 },
  { lS: 10, lM: 352, E: 342, tithiNo: 29, k: 57, kName: 'Shakuni', kNameSS: 'Shakuni', nakNo: 27, pada: 2, Y: 2, yogaNo: 1 },
  { lS: 10, lM: 358, E: 348, tithiNo: 30, k: 58, kName: 'Chatushpada', kNameSS: 'Naga', nakNo: 27, pada: 4, Y: 8, yogaNo: 1 },
  { lS: 0, lM: 354, E: 354, tithiNo: 30, k: 59, kName: 'Naga', kNameSS: 'Chatushpada', nakNo: 27, pada: 3, Y: 354, yogaNo: 27 },
  { lS: 0, lM: 336, E: 336, tithiNo: 29, k: 56, kName: 'Vishti', kNameSS: 'Vishti', nakNo: 26, pada: 1, Y: 336, yogaNo: 26 },
  { lS: 0, lM: 40 / 3, E: 40 / 3, tithiNo: 2, k: 2, kName: 'Balava', kNameSS: 'Balava', nakNo: 2, pada: 1, Y: 40 / 3, yogaNo: 2 },
  { lS: 0, lM: 10 / 3, E: 10 / 3, tithiNo: 1, k: 0, kName: 'Kimstughna', kNameSS: 'Kimstughna', nakNo: 1, pada: 2, Y: 10 / 3, yogaNo: 1 },
  { lS: 0, lM: 120, E: 120, tithiNo: 11, k: 20, kName: 'Vanija', kNameSS: 'Vanija', nakNo: 10, pada: 1, Y: 120, yogaNo: 10 },
  { lS: 123.456, lM: 301.789, E: 178.333, tithiNo: 15, k: 29, kName: 'Bava', kNameSS: 'Bava', nakNo: 23, pada: 3, Y: 65.245, yogaNo: 5 },
  { lS: 0, lM: -1e-17, E: 0, tithiNo: 1, k: 0, kName: 'Kimstughna', kNameSS: 'Kimstughna', nakNo: 1, pada: 1, Y: 0, yogaNo: 1 },
]

describe('spec panchanga §17.1 pure index vectors (all rows)', () => {
  it.each(ROWS.map((r, i) => [i, r] as const))('row %i', (_i, r) => {
    const d = panchangaIndices(r.lS, r.lM)
    expect(d.elongation).toBeCloseTo(r.E, 9)
    expect(d.yogaAngle).toBeCloseTo(r.Y, 9)
    expect(d.tithi + 1).toBe(r.tithiNo)
    expect(d.karana).toBe(r.k)
    expect(d.karanaName).toBe(r.kName)
    expect(d.nakshatra + 1).toBe(r.nakNo)
    expect(d.pada).toBe(r.pada)
    expect(d.yoga + 1).toBe(r.yogaNo)
    // spec panchanga §6 SS order (`karana.fixedOrder = suryaSiddhanta`)
    expect(panchangaIndices(r.lS, r.lM, 'suryaSiddhanta').karanaName).toBe(r.kNameSS)
  })

  it('IEEE edges: 40/3 and 10/3 land in the later element; −1e−17 folds to 0', () => {
    expect(elementIndexFromAngle('nakshatra', 40 / 3)).toBe(1)
    expect(elementIndexFromAngle('pada', 10 / 3)).toBe(1)
    expect(elementIndexFromAngle('yoga', 40 / 3)).toBe(1)
    expect(elementIndexFromAngle('tithi', -1e-17)).toBe(0)
    expect(elementIndexFromAngle('nakshatra', -1e-17)).toBe(0)
  })
})

describe('spec panchanga §2.2 boundaries (half-open, later element) and 0/360 wrap', () => {
  it('every tithi/karana/nakshatra/pada/yoga/rashi boundary belongs to the later element', () => {
    for (let i = 0; i < 30; i++) {
      expect(elementIndexFromAngle('tithi', i * 12)).toBe(i)
      expect(elementIndexFromAngle('tithi', i * 12 + 11.999999999)).toBe(i)
    }
    for (let i = 0; i < 60; i++) expect(elementIndexFromAngle('karana', i * 6)).toBe(i)
    for (let i = 0; i < 27; i++) {
      expect(elementIndexFromAngle('nakshatra', (i * 40) / 3)).toBe(i)
      expect(elementIndexFromAngle('yoga', (i * 40) / 3)).toBe(i)
      if (i > 0) expect(elementIndexFromAngle('nakshatra', (i * 40) / 3 - 1e-9)).toBe(i - 1)
    }
    for (let p = 0; p < 108; p++) expect(elementIndexFromAngle('pada', (p * 10) / 3)).toBe(p)
    for (let r = 0; r < 12; r++) {
      expect(elementIndexFromAngle('moonRashi', r * 30)).toBe(r)
      expect(elementIndexFromAngle('sunRashi', r * 30)).toBe(r)
    }
  })

  it('values just below 360 clamp to the last element; 360 itself wraps to 0', () => {
    const top = 359.99999999999994
    expect(elementIndexFromAngle('tithi', top)).toBe(29)
    expect(elementIndexFromAngle('karana', top)).toBe(59)
    expect(elementIndexFromAngle('nakshatra', top)).toBe(26)
    expect(elementIndexFromAngle('pada', top)).toBe(107)
    expect(elementIndexFromAngle('yoga', top)).toBe(26)
    expect(elementIndexFromAngle('sunRashi', top)).toBe(11)
    expect(elementIndexFromAngle('tithi', 360)).toBe(0)
    expect(panchangaIndices(180, 180).tithi).toBe(0) // E = 0 exactly: new moon → Shukla Pratipada
    expect(panchangaIndices(180, 0).tithi).toBe(15) // E = 180 exactly: Krishna Pratipada
  })
})

describe('spec panchanga §3 paksha / tithi number', () => {
  it('idx 0..14 Shukla, 15..29 Krishna; number in paksha = idx mod 15 + 1', () => {
    expect(pakshaOfTithi(0)).toEqual({ paksha: 'shukla', numberInPaksha: 1 })
    expect(pakshaOfTithi(14)).toEqual({ paksha: 'shukla', numberInPaksha: 15 }) // Purnima
    expect(pakshaOfTithi(15)).toEqual({ paksha: 'krishna', numberInPaksha: 1 })
    expect(pakshaOfTithi(29)).toEqual({ paksha: 'krishna', numberInPaksha: 15 }) // Amavasya
  })
})

describe('spec panchanga §6 karana table (all 60 rows, DEFAULT order)', () => {
  const M = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti']
  const table: string[] = ['Kimstughna']
  for (let k = 1; k <= 56; k++) table.push(M[(k - 1) % 7] ?? '')
  table.push('Shakuni', 'Chatushpada', 'Naga')
  it('k 0..59', () => {
    expect(table).toHaveLength(60)
    // spot rows transcribed from the §6 table
    expect(table[7]).toBe('Vishti')
    expect(table[28]).toBe('Vishti')
    expect(table[29]).toBe('Bava')
    expect(table[56]).toBe('Vishti')
    for (let k = 0; k < 60; k++) expect(karanaName(k, 'shakuniChatushpadaNaga')).toBe(table[k])
  })
  it('suryaSiddhanta order swaps k 58/59 only (SS 2.67)', () => {
    for (let k = 0; k < 58; k++) expect(karanaName(k, 'suryaSiddhanta')).toBe(table[k])
    expect(karanaName(58, 'suryaSiddhanta')).toBe('Naga')
    expect(karanaName(59, 'suryaSiddhanta')).toBe('Chatushpada')
  })
  it('each movable karana occurs 8 times in a month (SS 2.68)', () => {
    for (const name of M) expect(table.filter((n) => n === name)).toHaveLength(8)
  })
  it('rejects out-of-range k', () => {
    expect(() => karanaName(60, 'shakuniChatushpadaNaga')).toThrow(RangeError)
    expect(() => karanaName(-1, 'shakuniChatushpadaNaga')).toThrow(RangeError)
  })
})

describe('spec panchanga §13.2 samvatsara list', () => {
  it('60 names, Vijaya = idx 26 (SS 1.55), cross-checked DRIK names at their indices', () => {
    expect(SAMVATSARA_NAMES).toHaveLength(60)
    expect(new Set(SAMVATSARA_NAMES).size).toBe(60)
    const idx: Record<string, number> = {
      Prabhava: 0, Vijaya: 26, Krodhi: 37, Vishvavasu: 38, Parabhava: 39, Plavanga: 40, Kilaka: 41, Saumya: 42,
      Rakshasa: 48, Nala: 49, Pingala: 50, Kalayukta: 51, Siddharthi: 52, Raudra: 53, Durmati: 54, Dundubhi: 55,
      Rudhirodgari: 56, Akshaya: 59,
    }
    for (const [n, i] of Object.entries(idx)) expect(SAMVATSARA_NAMES[i]).toBe(n)
  })
})

describe('spec panchanga §13.4 Jovian model (pure)', () => {
  it('year change instants are 1/12 of a mean Jovian revolution apart and consistent with jovianIndex', () => {
    const n = 5000
    const a = jovianYearChange(n)
    const b = jovianYearChange(n + 1)
    expect(b - a).toBeCloseTo(1577917828 / (12 * 364212), 9)
    expect(jovianIndex(a + 1e-6)).toBe((n + 26) % 60)
    expect(jovianIndex(a - 1e-6)).toBe((n + 25) % 60)
  })
})

describe('spec panchanga §14 ayana and ritu tables', () => {
  it('ayana: Uttarayana on [270, 360) ∪ [0, 90), Dakshinayana on [90, 270) (SS 14.9)', () => {
    expect(ayanaOfLongitude(270)).toBe('uttarayana')
    expect(ayanaOfLongitude(269.999999)).toBe('dakshinayana')
    expect(ayanaOfLongitude(0)).toBe('uttarayana')
    expect(ayanaOfLongitude(359.9999)).toBe('uttarayana')
    expect(ayanaOfLongitude(89.9999)).toBe('uttarayana')
    expect(ayanaOfLongitude(90)).toBe('dakshinayana')
  })
  it('lunar ritu pairing (Drik "Vedic Ritu")', () => {
    const exp = ['Vasanta', 'Vasanta', 'Grishma', 'Grishma', 'Varsha', 'Varsha', 'Sharad', 'Sharad', 'Hemanta', 'Hemanta', 'Shishira', 'Shishira']
    for (let m = 0; m < 12; m++) expect(rituOfMasa(m)).toBe(exp[m])
  })
  it('solar ritu pairing (SS 14.10: Shishira = Makara + Kumbha, Vasanta = Meena + Mesha, …)', () => {
    const exp = ['Vasanta', 'Grishma', 'Grishma', 'Varsha', 'Varsha', 'Sharad', 'Sharad', 'Hemanta', 'Hemanta', 'Shishira', 'Shishira', 'Vasanta']
    for (let s = 0; s < 12; s++) expect(rituOfSunSign(s)).toBe(exp[s])
  })
})

describe('spec panchanga §15 day divisions (pure)', () => {
  const sr0 = 100
  const ss0 = 100.5
  const sr1 = 101
  it('§15.1 Rahu/Yamaganda/Gulika parts, all 21 cells', () => {
    const table: [number, number, number][] = [
      [8, 5, 7], [2, 4, 6], [7, 3, 5], [5, 2, 4], [6, 1, 3], [4, 7, 2], [3, 6, 1],
    ]
    table.forEach(([r, y, g], vara) => {
      const k = kalams(vara, sr0, ss0)
      const part = (p: number): { start: number; end: number } => ({ start: sr0 + ((p - 1) * 0.5) / 8, end: sr0 + (p * 0.5) / 8 })
      expect(k.rahuKalam.start).toBeCloseTo(part(r).start, 12)
      expect(k.rahuKalam.end).toBeCloseTo(part(r).end, 12)
      expect(k.yamaganda.start).toBeCloseTo(part(y).start, 12)
      expect(k.gulikaKalam.start).toBeCloseTo(part(g).start, 12)
    })
  })
  it('§15.2 muhurtas and §15.3 Abhijit = 8th day muhurta', () => {
    const m = muhurtas(sr0, ss0, sr1)
    expect(m.day).toHaveLength(15)
    expect(m.night).toHaveLength(15)
    expect(m.day[14]?.end).toBeCloseTo(ss0, 12)
    expect(m.night[14]?.end).toBeCloseTo(sr1, 12)
    const a = abhijitSpan(sr0, ss0)
    expect(a.start).toBeCloseTo(m.day[7]?.start ?? NaN, 12)
    expect(a.end).toBeCloseTo(m.day[7]?.end ?? NaN, 12)
    // centred on the middle of the day
    expect((a.start + a.end) / 2).toBeCloseTo((sr0 + ss0) / 2, 12)
  })
  it('§15.4 hora: first hora = vara lord; hora 25 would be the next weekday lord', () => {
    for (let vara = 0; vara < 7; vara++) {
      const h = horas(vara, sr0, ss0, sr1, 'unequal')
      expect(h).toHaveLength(24)
      expect(h[0]?.lord).toBe(VARA_LORDS[vara])
      const k0 = CHALDEAN_ORDER.indexOf(VARA_LORDS[vara] ?? 'Su')
      expect(CHALDEAN_ORDER[(k0 + 24) % 7]).toBe(VARA_LORDS[(vara + 1) % 7])
      expect(h[11]?.end).toBeCloseTo(ss0, 12)
      expect(h[23]?.end).toBeCloseTo(sr1, 12)
    }
    const e = horas(2, sr0, ss0, sr1, 'equal60')
    expect(e[1]?.start).toBeCloseTo(sr0 + 1 / 24, 12)
    expect(e[23]?.end).toBeCloseTo(sr0 + 1, 12)
  })
  it('§15.5 choghadiya first parts for every weekday (day and night)', () => {
    const day = ['Udveg', 'Amrit', 'Rog', 'Labh', 'Shubh', 'Chal', 'Kaal']
    const night = ['Shubh', 'Chal', 'Kaal', 'Udveg', 'Amrit', 'Rog', 'Labh']
    for (let vara = 0; vara < 7; vara++) {
      const c = choghadiya(vara, sr0, ss0, sr1)
      expect(c.day).toHaveLength(8)
      expect(c.night).toHaveLength(8)
      expect(c.day[0]?.name).toBe(day[vara])
      expect(c.night[0]?.name).toBe(night[vara])
      // day sequence = Chaldean order starting at the vara lord
      const k0 = CHALDEAN_ORDER.indexOf(VARA_LORDS[vara] ?? 'Su')
      c.day.forEach((p, j) => expect(p.lord).toBe(CHALDEAN_ORDER[(k0 + j) % 7]))
    }
  })
})
