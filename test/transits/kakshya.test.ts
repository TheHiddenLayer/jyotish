/**
 * Kakṣyā (docs/spec/transits.md §6, src/shared/astro/kakshya.ts): the §6.5 boundary vectors, INV-T6 (index =
 * partIndex(deg, 8), sign and deg bit for bit the engine's splitLongitude), INV-T7 (the eight kakṣyā bindus of a sign
 * sum to the BAV), the Rāhu/Ketu nulls and the input errors. The external vectors (KAK-*) are in external.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { SEVEN_PLANET_IDS, type AvContributor, type PlanetId, type SevenPlanetId } from '@shared/types'
import { KAKSHYA_ORDER, KAKSHYA_SPAN_DEG, kakshyaOf, kakshyaRow } from '@shared/astro/kakshya'
import { partIndex, splitLongitude } from '@engine/math'
import { AV_CONTRIBUTORS, bavFromPrastara, KAKSHYA_ORDER as ENGINE_KAKSHYA_ORDER, prastara, savFromBav, type AvSigns } from '@engine/ashtakavarga'
import { computeChart } from '@engine/chart'
import { ANY_CHART, initEphe, settingsOf } from './helpers'

/** Deterministic PRNG (mulberry32) so a failure names a reproducible value. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NEXT_BELOW_3_75 = 3.7499999999999996 // the float64 just below 3.75
const NEXT_BELOW_360 = 359.99999999999994

describe('kakṣyā of a longitude (transits §6.1, §6.5, INV-T6)', () => {
  it('order and span: Sa Ju Ma Su Ve Me Mo As, 3°45′ each; the engine Aṣṭakavarga uses the same order', () => {
    expect(KAKSHYA_ORDER).toEqual(['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As'])
    expect(KAKSHYA_SPAN_DEG).toBe(30 / 8)
    expect(ENGINE_KAKSHYA_ORDER).toEqual(KAKSHYA_ORDER)
    // the eight lords are exactly the eight prastāra contributors (§6.3)
    expect([...KAKSHYA_ORDER].sort()).toEqual([...AV_CONTRIBUTORS].sort())
  })

  it('§6.5 boundary vectors (half-open parts; 3°45′ exactly is Jupiter)', () => {
    const rows: [number, number, number, AvContributor][] = [
      [0, 0, 0, 'Sa'],
      [3.75 - 1e-9, 0, 0, 'Sa'],
      [NEXT_BELOW_3_75, 0, 0, 'Sa'],
      [3.75, 0, 1, 'Ju'],
      [7.5, 0, 2, 'Ma'],
      [11.25, 0, 3, 'Su'],
      [15, 0, 4, 'Ve'],
      [18.75, 0, 5, 'Me'],
      [22.5, 0, 6, 'Mo'],
      [26.25, 0, 7, 'As'],
      [26.25 - 1e-9, 0, 6, 'Mo'],
      [29 + 59 / 60 + 59 / 3600, 0, 7, 'As'],
      [NEXT_BELOW_360, 11, 7, 'As'],
      [360, 0, 0, 'Sa'],
      [-0, 0, 0, 'Sa'],
      [-1e-17, 0, 0, 'Sa'], // norm(−1e−17) rounds to 360 and wraps to 0 (astro-core §1.4)
      [-1e-9, 11, 7, 'As'],
      [-3.75, 11, 7, 'As'],
      [-3.75 - 1e-9, 11, 6, 'Mo'],
      [720 + 33.75, 1, 1, 'Ju'],
      [123.75, 4, 1, 'Ju'],
    ]
    for (const [lon, sign, index, lord] of rows) {
      expect(kakshyaOf(lon), `λ = ${lon}`).toEqual({ sign, index, lord })
    }
  })

  it('INV-T6: sign, index = partIndex(deg, 8) and lord agree bit for bit with the engine over edges and random λ', () => {
    const next = rng(0x6b616b)
    const values: number[] = [0, -0, 360, 720, -360, -720, 1e-300, -1e-300, 1e-17, -1e-17, NEXT_BELOW_360, 1e6, -1e6, 1e15]
    // every part boundary of every sign, and its float64 neighbours
    for (let s = 0; s < 12; s += 1) {
      for (let k = 0; k <= 8; k += 1) {
        const x = s * 30 + k * 3.75
        values.push(x, x - 1e-9, x + 1e-9, x - x * Number.EPSILON, x + x * Number.EPSILON, -x)
      }
    }
    for (let i = 0; i < 20_000; i += 1) values.push((next() - 0.5) * 2160)
    for (const lon of values) {
      const e = splitLongitude(lon)
      const k = kakshyaOf(lon)
      expect(k.sign, `sign of ${lon}`).toBe(e.sign)
      expect(Object.is(k.index, partIndex(e.deg, 8)), `index of ${lon}`).toBe(true)
      expect(k.lord, `lord of ${lon}`).toBe(KAKSHYA_ORDER[partIndex(e.deg, 8)])
      // the spec's alternative form floor(deg / 3.75) gives the same part (3.75 and ×8 are exact in binary)
      expect(Math.min(7, Math.floor(e.deg / 3.75)), `floor form at ${lon}`).toBe(k.index)
    }
  })

  it('non-finite longitudes are a RangeError', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => kakshyaOf(bad)).toThrow(RangeError)
    }
  })
})

/** An Aṣṭakavarga (strength §A3) for D1 contributor signs. */
function avOf(signs: AvSigns): {
  prastara: Record<SevenPlanetId, Record<AvContributor, number[]>>
  bav: Record<SevenPlanetId, number[]>
  sav: number[]
} {
  const prast = {} as Record<SevenPlanetId, Record<AvContributor, number[]>>
  const bav = {} as Record<SevenPlanetId, number[]>
  for (const T of SEVEN_PLANET_IDS) {
    prast[T] = prastara(T, signs)
    bav[T] = bavFromPrastara(prast[T] as never)
  }
  return { prastara: prast, bav, sav: savFromBav(bav as never) }
}

describe('kakṣyā rows against a natal Aṣṭakavarga (transits §6.2, §6.3)', () => {
  beforeAll(initEphe)

  it('INV-T7: for random contributor signs, the bindus of the eight kakṣyās of a sign sum to the raw BAV', () => {
    const next = rng(0x4156)
    for (let trial = 0; trial < 200; trial += 1) {
      const signs = {} as AvSigns
      for (const c of AV_CONTRIBUTORS) signs[c] = Math.floor(next() * 12)
      const av = avOf(signs)
      for (const p of SEVEN_PLANET_IDS) {
        for (let s = 0; s < 12; s += 1) {
          let sum = 0
          for (let k = 0; k < 8; k += 1) {
            const row = kakshyaRow(p, s * 30 + k * 3.75 + 1.875, av as never)
            expect([row.sign, row.index]).toEqual([s, k])
            expect(row.bav, `${p} sign ${s}`).toBe(av.bav[p][s])
            expect(row.sav).toBe(av.sav[s])
            sum += row.bindu ?? Number.NaN
          }
          expect(sum, `${p} sign ${s} trial ${trial}`).toBe(av.bav[p][s])
        }
      }
    }
  })

  it('bindu is the prastāra cell of the kakṣyā lord (As reads the Lagna row); Rāhu and Ketu have null bindu and BAV', () => {
    const chart = computeChart(ANY_CHART, settingsOf({}), { sensitivity: false })
    const av = chart.ashtakavarga
    const next = rng(0x726f77)
    const bodies: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    for (let i = 0; i < 2000; i += 1) {
      const lon = next() * 360
      const sign = Math.floor(lon / 30)
      const index = Math.floor((lon - 30 * sign) / 3.75)
      const lord = KAKSHYA_ORDER[index] as AvContributor
      for (const p of bodies) {
        const row = kakshyaRow(p, lon, av)
        if (p === 'Ra' || p === 'Ke') {
          expect(row).toEqual({ body: p, sign, index, lord, bindu: null, bav: null, sav: av.sav[sign] })
        } else {
          expect(row, `${p} at ${lon}`).toEqual({
            body: p,
            sign,
            index,
            lord,
            bindu: av.prastara[p][lord][sign],
            bav: av.bav[p][sign],
            sav: av.sav[sign],
          })
        }
      }
    }
    // the Lagna's kakṣyā reads the contributor row 'As' (not 'La'), which the chart's prastāra has for every target
    for (const p of SEVEN_PLANET_IDS) {
      const row = kakshyaRow(p, 27, av)
      expect(row.lord).toBe('As')
      expect(row.bindu).toBe(av.prastara[p].As[0])
    }
  })

  it('a malformed Aṣṭakavarga is a RangeError, never a silent undefined', () => {
    const av = avOf({ Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, As: 7 })
    expect(() => kakshyaRow('Su', 10, { ...av, sav: av.sav.slice(0, 0) } as never)).toThrow(RangeError)
    expect(() => kakshyaRow('Ra', 10, { ...av, sav: [] } as never)).toThrow(RangeError)
    expect(() => kakshyaRow('Su', 10, { ...av, bav: { ...av.bav, Su: [] } } as never)).toThrow(RangeError)
    expect(() => kakshyaRow('Su', 400, av as never)).not.toThrow()
  })
})
