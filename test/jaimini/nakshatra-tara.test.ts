// spec jaimini-misc §10, test vectors T-NK-01..13 and Tara (§13)
import { describe, expect, it } from 'vitest'
import type { PlanetId } from '@shared/types'
import { nakshatraPadaNavamsa, TARA_NAMES, taraOf, taras } from '@engine/jaimini'
import { sg } from './helpers'

describe('T-NK nakshatra / pada / navamsa (multiply-first, §0.2 / §10.1)', () => {
  // [#, λ, nak (1-based), pada, navamsa]
  const rows: [string, number, number, number, string][] = [
    ['01', 0, 1, 1, 'Ar'],
    ['02', 3.3333333, 1, 1, 'Ar'],
    ['03', 3.33333333334, 1, 2, 'Ta'],
    ['04', 13.3333333333, 1, 4, 'Cn'],
    ['05', 13.333333333334, 2, 1, 'Le'],
    ['06', 119.9999, 9, 4, 'Pi'],
    ['07', 120.0, 10, 1, 'Ar'],
    ['08', 359.9999, 27, 4, 'Pi'],
    ['09', 93.983569, 8, 1, 'Le'],
    ['10', 317.748576, 24, 4, 'Pi'],
    ['11', 199.470529, 15, 4, 'Pi'],
    ['12', 93.33333333333333, 8, 1, 'Le'],
    ['13', 186.66666666666666, 15, 1, 'Sg'],
  ]
  it.each(rows)('NK-%s λ=%f → nak %i pada %i navamsa %s', (_n, lon, nak, pada, nav) => {
    const r = nakshatraPadaNavamsa(lon)
    expect(r.nakshatra + 1).toBe(nak)
    expect(r.pada).toBe(pada)
    expect(r.navamsaSign).toBe(sg(nav))
  })

  it('pada table of §10.1: every nakshatra start, all four padas, navamsa = padaIndex mod 12', () => {
    for (let n = 0; n < 27; n++) {
      for (let p = 0; p < 4; p++) {
        const q = 4 * n + p
        const lon = (q * 10) / 3 + 1e-9 // just inside the pada (exact float starts are covered by NK-07/12/13)
        const r = nakshatraPadaNavamsa(lon)
        expect(r).toEqual({ nakshatra: n, pada: p + 1, padaIndex: q, navamsaSign: q % 12 })
      }
    }
  })

  it('wraps 360 → Ashvini pada 1, negative → Revati', () => {
    expect(nakshatraPadaNavamsa(360)).toMatchObject({ nakshatra: 0, pada: 1, navamsaSign: 0 })
    expect(nakshatraPadaNavamsa(-1e-9)).toMatchObject({ nakshatra: 26, pada: 4, navamsaSign: 11 })
  })
})

describe('Tara bala (§10.2)', () => {
  it('janma Ashvini, target 1..27 → count n, tara cycles Janma..Parama Mitra three times', () => {
    for (let n = 1; n <= 27; n++) {
      const r = taraOf(0, n - 1)
      expect(r.count).toBe(n)
      expect(r.tara).toBe(((n - 1) % 9) + 1)
      expect(r.name).toBe(TARA_NAMES[(n - 1) % 9])
    }
    expect(taraOf(0, 0).name).toBe('Janma')
    expect(taraOf(0, 1).name).toBe('Sampat')
    expect(taraOf(0, 4).name).toBe('Pratyari')
    expect(taraOf(0, 8).name).toBe('ParamaMitra')
    expect(taraOf(0, 9).name).toBe('Janma')
    expect(taraOf(0, 17).name).toBe('ParamaMitra')
    expect(taraOf(0, 18).name).toBe('Janma')
    expect(taraOf(0, 26).name).toBe('ParamaMitra')
  })

  it.each([
    ['janma 24 (Shatabhisha) → target 4 (Rohini)', 24, 4, 8, 'Mitra'],
    ['janma 8 → target 6', 8, 6, 26, 'Mitra'],
    ['janma 15 → target 1', 15, 1, 14, 'Pratyari'],
  ] as const)('wrap: %s', (_n, j, t, c, name) => {
    const r = taraOf(j - 1, t - 1)
    expect(r.count).toBe(c)
    expect(r.name).toBe(name)
  })

  it('taras(): counted from the Moon nakshatra; Moon itself is Janma', () => {
    const lons: Record<PlanetId, number> = { Su: 0, Mo: 93.983569, Ma: 120, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 180 }
    const r = taras(lons)
    expect(r.Mo).toEqual({ count: 1, tara: 1, name: 'Janma' })
    expect(r.Ma).toEqual({ count: 3, tara: 3, name: 'Vipat' }) // Pushya(7) → Magha(9)
    expect(r.Su).toEqual({ count: 21, tara: 3, name: 'Vipat' }) // Pushya(7) → Ashvini(0): (0 − 7) mod 27 + 1
  })

  it('rejects out-of-range nakshatra indices', () => {
    expect(() => taraOf(27, 0)).toThrow(RangeError)
    expect(() => taraOf(0, -1)).toThrow(RangeError)
  })
})
