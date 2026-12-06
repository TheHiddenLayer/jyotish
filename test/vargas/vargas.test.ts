import { describe, expect, it } from 'vitest'
import type { CalcSettings, DeepPartial, VargaKey } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { partIndex, splitLongitude } from '@engine/math'
import {
  ALL_VARGA_KEYS,
  D30_EVEN,
  D30_ODD,
  SHASHTIAMSA_NAMES,
  VARGA_DIVISIONS,
  isVargottama,
  shashtiamsa,
  vargaBoundaryDistance,
  vargaDeity,
  vargaMethod,
  vargaPosition,
  vargaSign,
} from '@engine/vargas'
import {
  PER_SIGN_DEFAULTS,
  PER_SIGN_EXTRAS,
  PUBLISHED,
  SHASHTIAMSA_TABLE,
  V1,
  V2,
  V3,
  V4,
  V5,
  V6,
  V7,
} from './spec-tables'
import { cell, dms, parseTable, rng, signOf } from './md'

const S = DEFAULT_CALC_SETTINGS

/** Largest float64 below a positive x (bit decrement). */
function prevDouble(x: number): number {
  const f = new Float64Array([x])
  const b = new BigInt64Array(f.buffer)
  b[0] = (b[0] ?? 0n) - 1n
  return f[0] ?? Number.NaN
}
const withV = (patch: DeepPartial<CalcSettings['vargas']>): CalcSettings => mergeCalcSettings({ vargas: patch })

describe('vargas §11.5 Table V1 — Shodashavarga defaults (every cell)', () => {
  const { header, body } = parseTable(V1)
  it('has 60 rows and 16 varga columns', () => {
    expect(body).toHaveLength(60)
    expect(header.slice(3)).toEqual(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'])
  })
  it.each(body.map((r) => [cell(r, 0), r] as const))('λ = %s', (lam, row) => {
    const lon = Number(lam)
    expect(splitLongitude(lon).sign).toBe(signOf(cell(row, 1)))
    for (let c = 3; c < header.length; c++) {
      expect([cell(header, c), vargaSign(lon, cell(header, c) as VargaKey, S)]).toEqual([cell(header, c), signOf(cell(row, c))])
    }
  })
})

describe('vargas §11.5 Table V2 — extra vargas defaults (every cell)', () => {
  const { header, body } = parseTable(V2)
  it('has 60 rows', () => expect(body).toHaveLength(60))
  it.each(body.map((r) => [cell(r, 0), r] as const))('λ = %s', (lam, row) => {
    const lon = Number(lam)
    for (let c = 3; c < header.length; c++) {
      const key = cell(header, c) as VargaKey
      expect([key, vargaSign(lon, key, S)]).toEqual([key, signOf(cell(row, c))])
    }
  })
})

describe('vargas §11.5 Table V3 — variant methods (every cell)', () => {
  const { header, body } = parseTable(V3)
  const settingsFor: Record<string, [VargaKey, CalcSettings]> = {
    'D2 parivritti': ['D2', withV({ d2: { method: 'parivritti' } })],
    'D2 kashinatha': ['D2', withV({ d2: { method: 'kashinatha' } })],
    'D2 pvrEvenReverse': ['D2', withV({ d2: { method: 'pvrEvenReverse' } })],
    'D2 suprajarama': ['D2', withV({ d2: { method: 'suprajarama' } })],
    'D3 jagannatha': ['D3', withV({ d3: { method: 'jagannatha' } })],
    'D3 parivritti': ['D3', withV({ d3: { method: 'parivritti' } })],
    'D3 somanatha': ['D3', withV({ d3: { method: 'somanatha' }, experimental: true })],
    'D60 fromAries': ['D60', withV({ d60: { countFrom: 'aries' } })],
    'D108 parivritti': ['D108', withV({ d108: { method: 'parivritti' } })],
    'D144 parivritti': ['D144', withV({ d144: { method: 'parivritti' } })],
  }
  it('covers every variant column', () => {
    expect(body).toHaveLength(60)
    expect(header.slice(3).every((h) => h in settingsFor)).toBe(true)
  })
  it.each(body.map((r) => [cell(r, 0), r] as const))('λ = %s', (lam, row) => {
    const lon = Number(lam)
    for (let c = 3; c < header.length; c++) {
      const entry = settingsFor[cell(header, c)]
      if (entry === undefined) throw new Error(cell(header, c))
      const [key, st] = entry
      expect([cell(header, c), vargaSign(lon, key, st)]).toEqual([cell(header, c), signOf(cell(row, c))])
    }
  })
})

describe('vargas §11.5 Table V4 — D30 lord/sign, D60 part/sign/shashtiamsa (every cell)', () => {
  const { body } = parseTable(V4)
  it('has 60 rows', () => expect(body).toHaveLength(60))
  it.each(body.map((r) => [cell(r, 0), r] as const))('λ = %s', (lam, row) => {
    const lon = Number(lam)
    const d30 = vargaPosition(lon, 'D30', S)
    expect(d30.lord).toBe(cell(row, 3))
    expect(d30.sign).toBe(signOf(cell(row, 4)))
    const d60 = vargaPosition(lon, 'D60', S)
    expect(d60.part).toBe(Number(cell(row, 5)))
    expect(d60.sign).toBe(signOf(cell(row, 6)))
    const sh = shashtiamsa(lon, S)
    expect(sh.number).toBe(Number(cell(row, 7)))
    expect(sh.name.split(' (')[0]).toBe(cell(row, 8))
    expect(sh.nature).toBe(cell(row, 9) === 'M' ? 'malefic' : 'benefic')
    expect(d60.deity).toBe(sh.name)
  })
})

describe('vargas §11.5 Table V5 — normalization / wrap', () => {
  const { body } = parseTable(V5)
  it('has 11 rows', () => expect(body).toHaveLength(11))
  it.each(body.map((r) => [cell(r, 0), r] as const))('input %s', (inp, row) => {
    const { sign, deg } = splitLongitude(Number(inp))
    expect(sign).toBe(signOf(cell(row, 2)))
    expect(deg).toBe(Number(cell(row, 3))) // exact float64 (spec §1.2 Sterbenz)
    expect(30 * sign + deg).toBe(Number(cell(row, 1)))
    expect(vargaSign(Number(inp), 'D9', S)).toBe(signOf(cell(row, 4)))
  })
})

describe('vargas §11.5 Table V6 — exact boundaries and 1e-7° below', () => {
  const { body } = parseTable(V6)
  it('has 64 rows', () => expect(body).toHaveLength(64))
  it.each(body.map((r) => [`${cell(r, 0)} ${cell(r, 1)}`, r] as const))('%s', (_l, row) => {
    const key = cell(row, 0) as VargaKey
    const lon = Number(cell(row, 1))
    const pos = vargaPosition(lon, key, S)
    expect(splitLongitude(lon).sign).toBe(signOf(cell(row, 2)))
    const partCell = cell(row, 4)
    expect(pos.part).toBe(Number(partCell.replace('seg ', '')))
    expect(pos.sign).toBe(signOf(cell(row, 5)))
  })
})

describe('vargas §11.5 Table V7 / §6 vargottama', () => {
  const { body } = parseTable(V7)
  it('has 17 rows', () => expect(body).toHaveLength(17))
  it.each(body.map((r) => [cell(r, 0), r] as const))('λ = %s', (lam, row) => {
    const lon = Number(lam)
    expect(vargaSign(lon, 'D9', S)).toBe(signOf(cell(row, 3)))
    expect(isVargottama(lon, S)).toBe(cell(row, 4) === 'yes')
  })
  it('closed form (§6, §11.4): movable p=0, fixed p=4, dual p=8 ⇔ D9 == D1 on 200 000 random longitudes', () => {
    const r = rng(12345)
    for (let i = 0; i < 200_000; i++) {
      const lon = r() * 360
      const { sign, deg } = splitLongitude(lon)
      const p = partIndex(deg, 9)
      const closed = [0, 4, 8][sign % 3] === p
      if (closed !== isVargottama(lon, S)) throw new Error(`mismatch at ${lon}`)
    }
  })
  it('the vargottama check honours other charts (modern extension)', () => {
    // Ar 0.5°: D12 = Ar (p=0) → vargottama in D12
    expect(isVargottama(0.5, S, 'D12')).toBe(true)
    expect(isVargottama(3, S, 'D12')).toBe(false)
  })
})

describe('vargas §2.2 per-sign lookup (defaults, every cell)', () => {
  const { header, body } = parseTable(PER_SIGN_DEFAULTS)
  const MOD = ['movable', 'fixed', 'dual']
  const EL = ['fire', 'earth', 'air', 'water']
  it.each(body.map((r, i) => [cell(r, 1), i, r] as const))('%s', (_n, s, row) => {
    expect(cell(row, 2)).toBe(s % 2 === 0 ? 'odd' : 'even')
    expect(cell(row, 3)).toBe(MOD[s % 3])
    expect(cell(row, 4)).toBe(EL[s % 4])
    for (let c = 6; c < header.length; c++) {
      const h = cell(header, c)
      const key = h.split(' ')[0] as VargaKey
      const N = VARGA_DIVISIONS[key]
      const expected = cell(row, c).split(',').map(signOf)
      // "pN" lists give parts 0..N−1; "start" gives part 0
      expected.forEach((e, p) => {
        const lon = 30 * s + ((p + 0.5) * 30) / N
        expect([h, p, vargaSign(lon, key, S)]).toEqual([h, p, e])
      })
      if (h.endsWith('start')) {
        // later parts continue zodiacally from the start
        for (let p = 0; p < N; p++) {
          const lon = 30 * s + ((p + 0.5) * 30) / N
          expect(vargaSign(lon, key, S)).toBe(((expected[0] ?? -1) + p) % 12)
        }
      }
    }
  })
})

describe('vargas §4 per-sign lookup for extras and D2/D3 variants (every cell)', () => {
  const { header, body } = parseTable(PER_SIGN_EXTRAS)
  const settingFor = (h: string): [VargaKey, CalcSettings] => {
    switch (h) {
      case 'D2 parivritti':
        return ['D2', withV({ d2: { method: 'parivritti' } })]
      case 'D2 kashinatha':
        return ['D2', withV({ d2: { method: 'kashinatha' } })]
      case 'D2 pvrEvenReverse':
        return ['D2', withV({ d2: { method: 'pvrEvenReverse' } })]
      case 'D2 suprajarama':
        return ['D2', withV({ d2: { method: 'suprajarama' } })]
      case 'D3 jagannatha':
        return ['D3', withV({ d3: { method: 'jagannatha' } })]
      case 'D3 parivritti':
        return ['D3', withV({ d3: { method: 'parivritti' } })]
      case 'D3 somanatha':
        return ['D3', withV({ d3: { method: 'somanatha' } })]
      default:
        return [h.split(' ')[0] as VargaKey, S]
    }
  }
  it.each(body.map((r, i) => [cell(r, 1), i, r] as const))('%s', (_n, s, row) => {
    for (let c = 2; c < header.length; c++) {
      const h = cell(header, c)
      const [key, st] = settingFor(h)
      const N = VARGA_DIVISIONS[key]
      const expected = cell(row, c).split(',').map(signOf)
      expected.forEach((e, p) => {
        const lon = 30 * s + ((p + 0.5) * 30) / N
        expect([h, p, vargaSign(lon, key, st)]).toEqual([h, p, e])
      })
    }
  })
})

describe('vargas §11.1 PUBLISHED worked examples P1–P42 (rule results)', () => {
  type Row = [id: string, lon: number, key: VargaKey, expected: string, settings?: CalcSettings]
  const d2 = (m: CalcSettings['vargas']['d2']['method']): CalcSettings => withV({ d2: { method: m } })
  const d3 = (m: CalcSettings['vargas']['d3']['method']): CalcSettings => withV({ d3: { method: m } })
  const rows: Row[] = [
    ['P1', 63, 'D3', 'Ge'], ['P2', 79, 'D3', 'Li'], ['P3', 81, 'D3', 'Aq'],
    ['P4', 33, 'D4', 'Ta'], ['P5', 44, 'D4', 'Le'], ['P6', 53, 'D4', 'Aq'],
    ['P7', 71, 'D6', 'Ge'], ['P8', 229, 'D6', 'Cp'],
    ['P9', 70, 'D7', 'Le'], ['P10', 169, 'D7', 'Cn'],
    ['P11', 70, 'D8', 'Li'], ['P12', 229, 'D8', 'Ta'], // P11: source erratum ("Le"); derivation gives Li
    ['P13', 71, 'D9', 'Cp'], ['P14', 229, 'D9', 'Sg'],
    ['P15', 70, 'D10', 'Vi'], ['P16', 229, 'D10', 'Cp'],
    ['P17', 71, 'D11', 'Ge'], ['P18', 229, 'D11', 'Pi'],
    ['P19', 71, 'D12', 'Li'], ['P20', 229, 'D12', 'Ge'],
    ['P21', 71, 'D16', 'Ta'], ['P22', 229, 'D16', 'Ge'],
    ['P23', 71, 'D20', 'Pi'], ['P24', 229, 'D20', 'Sg'],
    ['P25', 71, 'D24', 'Ar'], ['P26', 229, 'D24', 'Li'],
    ['P27', 71, 'D27', 'Cn'], ['P28', 229, 'D27', 'Ge'], // P27: source erratum ("Le"); rule gives Cn
    ['P29', 71, 'D40', 'Ge'], ['P30', 229, 'D40', 'Sc'],
    ['P31', 71, 'D45', 'Ar'], ['P32', 229, 'D45', 'Sg'],
    ['P33', 210 + dms(12, 58), 'D60', 'Sg'],
    ['P34', 270 + dms(13, 25), 'D60', 'Pi'],
    ['P35', 270 + dms(4, 32, 30), 'D1', 'Cp'], ['P35', 270 + dms(4, 32, 30), 'D2', 'Cn'],
    ['P35', 270 + dms(4, 32, 30), 'D3', 'Cp'], ['P35', 270 + dms(4, 32, 30), 'D9', 'Aq'],
    ['P35', 270 + dms(4, 32, 30), 'D12', 'Aq'], ['P35', 270 + dms(4, 32, 30), 'D30', 'Ta'],
    ['P36', 35, 'D3', 'Cp', d3('jagannatha')], ['P36', 75, 'D3', 'Aq', d3('jagannatha')], ['P36', 115, 'D3', 'Pi', d3('jagannatha')],
    ['P37', 35, 'D3', 'Cn', d3('parivritti')],
    ['P38', 50, 'D2', 'Ge', d2('pvrEvenReverse')], ['P38', 95, 'D2', 'Sc', d2('pvrEvenReverse')],
    ['P39', 80, 'D2', 'Vi', d2('parivritti')],
    ['P40', 5, 'D2', 'Sc', d2('kashinatha')], ['P40', 50, 'D2', 'Li', d2('kashinatha')],
    ['P41', 240 + dms(18, 53), 'D2', 'Sg', d2('kashinatha')],
    ['P42', 5, 'D2', 'Sc', d2('suprajarama')], ['P42', 350, 'D2', 'Aq', d2('suprajarama')],
  ]
  it('the encoded rows cover every published row P1..P42', () => {
    const ids = parseTable(PUBLISHED).body.map((r) => cell(r, 0))
    expect(ids).toHaveLength(42)
    expect(new Set(rows.map((r) => r[0]))).toEqual(new Set(ids))
  })
  it.each(rows)('%s λ=%s %s → %s', (_id, lon, key, exp, st) => {
    expect(vargaSign(lon, key, st ?? S)).toBe(signOf(exp))
  })
  it('P33 / P34 shashtiamsa detail', () => {
    const p33 = 210 + dms(12, 58)
    expect(vargaPosition(p33, 'D60', S).part).toBe(25)
    expect(shashtiamsa(p33, S)).toEqual({ number: 35, name: 'Yama', nature: 'malefic' })
    const p34 = 270 + dms(13, 25)
    expect(vargaPosition(p34, 'D60', S).part).toBe(26)
    expect(shashtiamsa(p34, S)).toEqual({ number: 34, name: 'Ghora', nature: 'malefic' })
  })
})

describe('vargas §5.1 Shashtiamsa table (60 names, natures, ranges)', () => {
  const { body } = parseTable(SHASHTIAMSA_TABLE)
  const parseLo = (r: string): number => {
    const m = /^(\d+)°(\d+)'/.exec(r)
    if (m === null) throw new Error(r)
    return Number(m[1]) + Number(m[2]) / 60
  }
  it('has 60 rows', () => expect(body).toHaveLength(60))
  it.each(body.map((r) => [cell(r, 0), r] as const))('#%s', (num, row) => {
    const n = Number(num)
    expect(SHASHTIAMSA_NAMES[n - 1]).toBe(cell(row, 1))
    // odd sign (Ar) at the lower end of its range, and just inside it
    for (const lon of [parseLo(cell(row, 3)), parseLo(cell(row, 3)) + 0.25]) {
      const sh = shashtiamsa(lon, S)
      expect(sh.number).toBe(n)
      expect(sh.nature).toBe(cell(row, 2) === 'M' ? 'malefic' : 'benefic')
    }
    // even sign (Ta)
    expect(shashtiamsa(30 + parseLo(cell(row, 4)), S).number).toBe(n)
    expect(shashtiamsa(30 + parseLo(cell(row, 4)) + 0.25, S).number).toBe(n)
  })
  it('phaladeepika natures (§5.1 alt, UNVERIFIED): odd-sign list; even signs not reversed, natures swapped', () => {
    const pd = withV({ shashtiamsa: { natureSource: 'phaladeepika' } })
    const pdMalefic = [1, 2, 8, 9, 10, 11, 12, 15, 16, 30, 31, 32, 33, 34, 35, 39, 40, 42, 43, 44, 48, 51, 52, 59]
    for (let n = 1; n <= 60; n++) {
      const odd = shashtiamsa((n - 1) * 0.5 + 0.1, pd)
      expect(odd.number).toBe(n)
      expect(odd.nature).toBe(pdMalefic.includes(n) ? 'malefic' : 'benefic')
      const even = shashtiamsa(30 + (n - 1) * 0.5 + 0.1, pd)
      expect(even.number).toBe(n)
      expect(even.nature).toBe(pdMalefic.includes(n) ? 'benefic' : 'malefic')
    }
  })
})

describe('vargas §5 deity / amsa-name tables', () => {
  // (varga, sign, degInSign) → expected name; even-sign reversal uses list[(N−1−p) mod n]
  const rows: [VargaKey, number, number, string][] = [
    ['D3', 0, 1, 'Narada'], ['D3', 1, 11, 'Agastya'], ['D3', 1, 21, 'Durvasa'],
    ['D4', 1, 1, 'Sanaka'], ['D4', 0, 29, 'Sanatana'],
    ['D7', 0, 0.1, 'Kshara'], ['D7', 1, 0.1, 'Shuddhajala'], ['D7', 1, 29.9, 'Kshara'],
    ['D9', 0, 0.1, 'Deva'], ['D9', 0, 3.4, 'Manushya'], ['D9', 1, 0.1, 'Manushya'], ['D9', 2, 0.1, 'Rakshasa'],
    ['D9', 2, 3.4, 'Manushya'], ['D9', 2, 29.9, 'Deva'],
    ['D10', 0, 0.1, 'Indra'], ['D10', 1, 0.1, 'Anantha'], ['D10', 1, 29.9, 'Indra'],
    ['D12', 0, 0.1, 'Ganesa'], ['D12', 1, 12.6, 'Aswini Kumara'], ['D12', 1, 29.9, 'Sarpa'],
    ['D16', 0, 0.1, 'Brahma'], ['D16', 0, 29.9, 'Surya'], ['D16', 1, 0.1, 'Surya'], ['D16', 1, 2, 'Siva'], ['D16', 1, 29.9, 'Brahma'],
    ['D20', 0, 0.1, 'Kali'], ['D20', 0, 29.9, 'Sumukhi'], ['D20', 1, 0.1, 'Daya'], ['D20', 1, 29.9, 'Aparajita'],
    ['D24', 0, 0.1, 'Skanda'], ['D24', 0, 15.1, 'Skanda'], ['D24', 1, 0.1, 'Bhima'], ['D24', 1, 15.1, 'Bhima'], ['D24', 1, 29.9, 'Skanda'],
    ['D27', 0, 0.1, 'Dastra'], ['D27', 0, 29.9, 'Pusha'], ['D27', 1, 0.1, 'Pusha'], ['D27', 1, 29.9, 'Dastra'],
    ['D40', 0, 0.1, 'Vishnu'], ['D40', 1, 0.1, 'Vishnu'], ['D40', 1, 29.9, 'Tvashta'], ['D40', 1, 8.9, 'Varuna'],
    ['D45', 0, 0.1, 'Brahma'], ['D45', 1, 0.1, 'Siva'], ['D45', 2, 0.1, 'Vishnu'], ['D45', 2, 0.8, 'Brahma'],
  ]
  it.each(rows)('%s sign %s d=%s → %s', (key, s, d, name) => {
    expect(vargaDeity(key, s, d)).toBe(name)
    expect(vargaPosition(30 * s + d, key, S).deity).toBe(name)
  })
  it('D30 segments: lords, signs and deities per §2.1 (odd and even)', () => {
    for (const [s, table] of [[0, D30_ODD], [1, D30_EVEN]] as const) {
      for (const seg of table) {
        for (const d of [seg.lo, (seg.lo + seg.hi) / 2]) {
          const pos = vargaPosition(30 * s + d, 'D30', S)
          expect(pos.sign).toBe(seg.sign)
          expect(pos.lord).toBe(seg.lord)
          expect(pos.deity).toBe(seg.deity)
        }
      }
    }
    expect(D30_ODD.map((x) => [x.lo, x.hi, x.lord, x.deity])).toEqual([
      [0, 5, 'Ma', 'Agni'], [5, 10, 'Sa', 'Vayu'], [10, 18, 'Ju', 'Indra'], [18, 25, 'Me', 'Kubera'], [25, 30, 'Ve', 'Varuna'],
    ])
    expect(D30_EVEN.map((x) => [x.lo, x.hi, x.lord, x.deity])).toEqual([
      [0, 5, 'Ve', 'Varuna'], [5, 12, 'Me', 'Kubera'], [12, 20, 'Ju', 'Indra'], [20, 25, 'Sa', 'Vayu'], [25, 30, 'Ma', 'Agni'],
    ])
  })
  it('D2 hora lord: Sun in the odd first / even second half', () => {
    expect(vargaPosition(5, 'D2', S).lord).toBe('Su')
    expect(vargaPosition(20, 'D2', S).lord).toBe('Mo')
    expect(vargaPosition(35, 'D2', S).lord).toBe('Mo')
    expect(vargaPosition(50, 'D2', S).lord).toBe('Su')
    expect(vargaPosition(5, 'D1', S).deity).toBeUndefined()
  })
  it('no deity is attached under a non-default method', () => {
    expect(vargaPosition(5, 'D3', withV({ d3: { method: 'jagannatha' } })).deity).toBeUndefined()
    expect(vargaPosition(5, 'D9', withV({ parivrittiOverride: ['D9'] })).deity).toBeUndefined()
  })
})

describe('vargas §3.3 generic parivritti and §11.4 identities (200 000 random longitudes)', () => {
  const pv = (keys: VargaKey[]): CalcSettings => withV({ parivrittiOverride: keys })
  it('parivritti override uses (N·s + p) mod 12 and labels the method', () => {
    const st = pv(['D7', 'D30'])
    expect(vargaMethod('D7', st.vargas).method).toBe('parivritti')
    // Ta 10°: p = floor(10·7/30) = 2 → (7 + 2) = 9 = Cp
    expect(vargaSign(40, 'D7', st)).toBe(9)
    // D30 under the override: equal 1° parts, (30s + p) mod 12; Ta 10.5° → (30 + 10) mod 12 = 4 = Le
    const pos = vargaPosition(40.5, 'D30', st)
    expect([pos.sign, pos.part, pos.partCount]).toEqual([4, 10, 30])
  })
  it('D9 = parivritti(9), D27 = parivritti(27), D60 aries = parivritti(60), D81 = parivritti(81)', () => {
    const r = rng(12345)
    const P = pv(['D9', 'D27', 'D60', 'D81'])
    const A = withV({ d60: { countFrom: 'aries' } })
    for (let i = 0; i < 200_000; i++) {
      const lon = r() * 360
      if (vargaSign(lon, 'D9', S) !== vargaSign(lon, 'D9', P)) throw new Error(`D9 ${lon}`)
      if (vargaSign(lon, 'D27', S) !== vargaSign(lon, 'D27', P)) throw new Error(`D27 ${lon}`)
      if (vargaSign(lon, 'D60', A) !== vargaSign(lon, 'D60', P)) throw new Error(`D60 ${lon}`)
      if (vargaSign(lon, 'D81', S) !== vargaSign(lon, 'D81', P)) throw new Error(`D81 ${lon}`)
    }
  })
  it('D81 = D9∘D9, D108 = D12∘D9, D108 d12ThenD9 = D9∘D12, D144 = D12∘D12 by float composition', () => {
    const r = rng(777)
    const vlon = (lon: number, key: VargaKey): number => {
      const p = vargaPosition(lon, key, S)
      return 30 * p.sign + (p.vargaDeg ?? NaN)
    }
    const alt = withV({ d108: { method: 'd12ThenD9' } })
    let checked = 0
    for (let i = 0; i < 200_000; i++) {
      const lon = r() * 360
      // skip points within 1e-9° of a D108/D144 boundary (float composition is ulp-sensitive there, §11.4)
      if (vargaBoundaryDistance(lon, 'D144', S) < 1e-9 || vargaBoundaryDistance(lon, 'D108', S) < 1e-9 || vargaBoundaryDistance(lon, 'D81', S) < 1e-9) continue
      checked++
      if (vargaSign(lon, 'D81', S) !== vargaSign(vlon(lon, 'D9'), 'D9', S)) throw new Error(`D81 ${lon}`)
      if (vargaSign(lon, 'D108', S) !== vargaSign(vlon(lon, 'D9'), 'D12', S)) throw new Error(`D108 ${lon}`)
      if (vargaSign(lon, 'D108', alt) !== vargaSign(vlon(lon, 'D12'), 'D9', S)) throw new Error(`D108alt ${lon}`)
      if (vargaSign(lon, 'D144', S) !== vargaSign(vlon(lon, 'D12'), 'D12', S)) throw new Error(`D144 ${lon}`)
    }
    expect(checked).toBeGreaterThan(199_000)
  })
})

describe('vargas §1.2–1.3 numerics and edge cases', () => {
  it('splitLongitude at the largest double below each multiple of 30° returns sign k−1 with d < 30', () => {
    for (let k = 1; k <= 12; k++) {
      const prev = prevDouble(30 * k)
      expect(prev).toBeLessThan(30 * k)
      const { sign, deg } = splitLongitude(prev)
      expect(sign).toBe((k - 1) % 12)
      expect(deg).toBeLessThan(30)
    }
  })
  it('exact sign boundaries and 0/360 wrap for every varga: 360 ≡ 0, −30 ≡ 330', () => {
    for (const key of ALL_VARGA_KEYS) {
      expect(vargaSign(360, key, S)).toBe(vargaSign(0, key, S))
      expect(vargaSign(-30, key, S)).toBe(vargaSign(330, key, S))
      expect(vargaSign(720.5, key, S)).toBe(vargaSign(0.5, key, S))
      expect(vargaSign(-1e-15, key, S)).toBe(vargaSign(0, key, S))
    }
  })
  it('vargaDeg is in [0, 30) and is d·N − 30p (D30 proportional)', () => {
    const pos = vargaPosition(45 + 1, 'D9', S) // Ta 16°: 16·9 = 144 → p = 4, 144 − 120 = 24
    expect(pos.part).toBe(4)
    expect(pos.vargaDeg).toBeCloseTo(24, 12)
    const d30 = vargaPosition(14, 'D30', S) // Ar 14°: seg [10,18) → (14−10)/8·30 = 15
    expect(d30.vargaDeg).toBeCloseTo(15, 12)
    for (const key of ALL_VARGA_KEYS) {
      for (const lon of [0, 29.9999999, 123.456, 359.9999999]) {
        const v = vargaPosition(lon, key, S).vargaDeg ?? -1
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThan(30)
      }
    }
  })
  it('vargaBoundaryDistance is 0 on a boundary and small just below it', () => {
    expect(vargaBoundaryDistance(45, 'D2', S)).toBe(0)
    expect(vargaBoundaryDistance(35, 'D30', S)).toBe(0)
    expect(vargaBoundaryDistance(34.9999999, 'D30', S)).toBeCloseTo(1e-7, 9)
  })
  it('methods and experimental flags (§3, §4, §10)', () => {
    expect(vargaMethod('D2', S.vargas)).toEqual({ method: 'parashara', experimental: false })
    expect(vargaMethod('D150', S.vargas)).toEqual({ method: 'ownSignForward', experimental: true })
    expect(vargaMethod('D3', withV({ d3: { method: 'somanatha' } }).vargas).experimental).toBe(true)
    expect(vargaMethod('D60', withV({ d60: { countFrom: 'aries' } }).vargas).method).toBe('fromAries')
    expect(vargaMethod('D108', S.vargas).method).toBe('d9ThenD12')
  })
})
