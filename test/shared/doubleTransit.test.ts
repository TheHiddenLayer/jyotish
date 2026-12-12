/**
 * GO2's relation and GO3's double transit, the pure module src/shared/astro/doubleTransit.ts (docs/spec/redesign/IR-GO.md
 * §3.1, §4.2 step 5, §4.3; §7.1 item 3): the 144 × 2 relations against the relation sets of §3.1 written independently,
 * the targets, the span algebra on hand-written tilings (merges, one elementary interval, an empty result, the
 * inclusive reading of V-GO3-04), the domain errors, and its imports.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { doubleTransitSpansOf, doubleTransitTargets, GOCARA_ASPECT_HOUSES, gocaraRelation } from '@shared/astro/doubleTransit'

const SIGNS = Array.from({ length: 12 }, (_, i) => i)
const mod12 = (x: number): number => ((x % 12) + 12) % 12

/** IR-GO §3.1: the signs from which each graha relates to target T, and the house it names from each. */
const RELATION_OFFSETS: Record<'Ju' | 'Sa', [number, number][]> = {
  // [offset of the graha's sign below T, the relation]: Jupiter in T, T − 4, T − 6, T − 8; Saturn in T, T − 2, T − 6, T − 9
  Ju: [[0, 1], [4, 5], [6, 7], [8, 9]],
  Sa: [[0, 1], [2, 3], [6, 7], [9, 10]],
}

/** Sign spans [start, end) with signs, from a list of [end, sign] after `start`. */
function tiling(start: number, pieces: [number, number][]): { start: number; end: number; sign: number }[] {
  let a = start
  return pieces.map(([end, sign]) => {
    const s = { start: a, end, sign }
    a = end
    return s
  })
}

describe('gocaraRelation (IR-GO §3.1)', () => {
  it('equals the relation sets of §3.1 for all 144 (sign, target) pairs of each graha', () => {
    for (const body of ['Ju', 'Sa'] as const) {
      for (const target of SIGNS) {
        for (const sign of SIGNS) {
          const hit = RELATION_OFFSETS[body].find(([k]) => mod12(target - k) === sign)
          expect(gocaraRelation(body, sign, target), `${body} in ${sign} → ${target}`).toBe(hit === undefined ? null : hit[1])
        }
      }
    }
  })

  it('counts inclusively from the graha: Saturn in Aquarius aspects Leo as the 7th, Jupiter in Cancer Pisces as the 9th', () => {
    expect(gocaraRelation('Sa', 10, 4)).toBe(7)
    expect(gocaraRelation('Sa', 9, 11)).toBe(3)
    expect(gocaraRelation('Sa', 0, 9)).toBe(10)
    expect(gocaraRelation('Ju', 3, 11)).toBe(9)
    expect(gocaraRelation('Ju', 1, 5)).toBe(5)
    expect(gocaraRelation('Ju', 2, 2)).toBe(1)
    expect(gocaraRelation('Sa', 11, 4)).toBeNull()
  })

  it('the aspect houses are BPHS 26.2–5 for Jupiter and Saturn, frozen', () => {
    expect(GOCARA_ASPECT_HOUSES).toEqual({ Ju: [5, 7, 9], Sa: [3, 7, 10] })
    expect(Object.isFrozen(GOCARA_ASPECT_HOUSES) && Object.isFrozen(GOCARA_ASPECT_HOUSES.Ju) && Object.isFrozen(GOCARA_ASPECT_HOUSES.Sa)).toBe(true)
  })

  it('no two signs of one relation set are adjacent (§3.2: GO2 needs no merge)', () => {
    for (const body of ['Ju', 'Sa'] as const) {
      const offsets = RELATION_OFFSETS[body].map(([k]) => k)
      for (const a of offsets) for (const b of offsets) expect(mod12(a - b), `${body} ${a} ${b}`).not.toBe(1)
    }
  })

  it('throws a plain RangeError for a non-sign or a graha other than Jupiter and Saturn', () => {
    for (const bad of [-1, 12, 1.5, Number.NaN]) {
      expect(() => gocaraRelation('Ju', bad, 0)).toThrow(RangeError)
      expect(() => gocaraRelation('Sa', 0, bad)).toThrow(RangeError)
    }
    expect(() => gocaraRelation('Ma' as never, 0, 0)).toThrow(RangeError)
  })
})

describe('doubleTransitTargets (IR-GO §4.2 step 5)', () => {
  it("'x' is X's sign; 'xOrLordSign' adds the lord's sign unless it is X's own", () => {
    expect(doubleTransitTargets(1, 'x', 4)).toEqual([1])
    expect(doubleTransitTargets(1, 'xOrLordSign', 4)).toEqual([1, 4])
    expect(doubleTransitTargets(1, 'xOrLordSign', 1)).toEqual([1])
  })

  it('throws a plain RangeError for a non-sign or an unknown variant', () => {
    expect(() => doubleTransitTargets(12, 'x', 0)).toThrow(RangeError)
    expect(() => doubleTransitTargets(0, 'x', -1)).toThrow(RangeError)
    expect(() => doubleTransitTargets(0, 'lord' as never, 0)).toThrow(RangeError)
  })
})

describe('doubleTransitSpansOf (IR-GO §4.3)', () => {
  it('V-GO3-03 written by hand: the five pieces of 2025 from a Cancer Lagna', () => {
    // Jupiter Ta, Ge, Cn, Ge; Saturn Aq, Pi (the instants are labels: 0 … 5 for t0, the four crossings and t1)
    const ju = tiling(0, [[2, 1], [3, 2], [4, 3], [5, 2]])
    const sa = tiling(0, [[1, 10], [5, 11]])
    expect(doubleTransitSpansOf(ju, sa, [7])).toEqual([{ start: 0, end: 1 }]) // Sc: the 7th from Jupiter's Ta, the 10th from Saturn's Aq
    expect(doubleTransitSpansOf(ju, sa, [1])).toEqual([{ start: 1, end: 2 }]) // Ta
    expect(doubleTransitSpansOf(ju, sa, [8])).toEqual([
      { start: 2, end: 3 },
      { start: 4, end: 5 },
    ]) // Sg: Jupiter's retrograde return to Gemini restarts it
    expect(doubleTransitSpansOf(ju, sa, [11])).toEqual([{ start: 3, end: 4 }]) // Pi
    expect(doubleTransitSpansOf(ju, sa, [0])).toEqual([]) // Ar: the 12th, 11th and 10th from Jupiter's Ta, Ge and Cn
  })

  it('the inclusive reading merges across a crossing where each graha relates to a different target (V-GO3-04)', () => {
    const ju = tiling(0, [[2, 1], [3, 2], [4, 3], [5, 2]])
    const sa = tiling(0, [[1, 10], [5, 11]])
    // targets {Ta, Le}: in P1 Jupiter occupies Ta while Saturn in Aq aspects Le; in P2 both relate to Ta
    expect(doubleTransitSpansOf(ju, sa, [1, 4])).toEqual([{ start: 0, end: 2 }])
    expect(doubleTransitSpansOf(ju, sa, [4, 1])).toEqual([{ start: 0, end: 2 }])
  })

  it('a window with one elementary interval gives [[start, end)] or []', () => {
    expect(doubleTransitSpansOf([{ start: 10, end: 20, sign: 0 }], [{ start: 10, end: 20, sign: 0 }], [0])).toEqual([{ start: 10, end: 20 }])
    expect(doubleTransitSpansOf([{ start: 10, end: 20, sign: 0 }], [{ start: 10, end: 20, sign: 1 }], [0])).toEqual([])
  })

  it('takes every boundary of both grahas, and the result lies in [start, end) in time order', () => {
    const ju = tiling(0.5, [[3.25, 4], [7, 5], [9, 4]])
    const sa = tiling(0.5, [[2, 11], [4.5, 0], [9, 11]])
    // target Sg: from Jupiter's Le the 5th (in), from Vi the 4th (out); from Saturn's Pi the 10th (in), from Ar the 9th (out)
    expect(doubleTransitSpansOf(ju, sa, [8])).toEqual([
      { start: 0.5, end: 2 },
      { start: 7, end: 9 },
    ])
  })

  it('the result never holds two touching spans, and never a span outside the tiling', () => {
    let seed = 7
    const rnd = (n: number): number => {
      seed = (seed * 48271) % 2147483647 // Park–Miller: the product stays below 2^53
      return seed % n
    }
    for (let k = 0; k < 300; k += 1) {
      const cuts = (): [number, number][] => {
        const n = 1 + rnd(6)
        const ends = [...new Set(Array.from({ length: n - 1 }, () => 1 + rnd(99)))].sort((a, b) => a - b)
        return [...ends, 100].map((e) => [e, rnd(12)])
      }
      const ju = tiling(0, cuts())
      const sa = tiling(0, cuts())
      const targets = rnd(2) === 0 ? [rnd(12)] : [rnd(12), rnd(12)]
      const out = doubleTransitSpansOf(ju, sa, targets)
      out.forEach((s, i) => {
        expect(s.start < s.end && s.start >= 0 && s.end <= 100).toBe(true)
        if (i > 0) expect(s.start).toBeGreaterThan((out[i - 1] as { end: number }).end)
      })
      // brute force at the midpoint of every unit step: in ⇔ inside a returned span
      for (let t = 0.5; t < 100; t += 1) {
        const j = ju.find((s) => s.start <= t && t < s.end)?.sign as number
        const a = sa.find((s) => s.start <= t && t < s.end)?.sign as number
        const isIn = targets.some((T) => gocaraRelation('Ju', j, T) !== null) && targets.some((T) => gocaraRelation('Sa', a, T) !== null)
        expect(out.some((s) => s.start <= t && t < s.end), `case ${k} t ${t}`).toBe(isIn)
      }
    }
  })

  it('throws a plain RangeError for an empty target list, a non-sign, or tilings that differ or break', () => {
    const ju = tiling(0, [[2, 1], [5, 2]])
    const sa = tiling(0, [[5, 10]])
    expect(() => doubleTransitSpansOf(ju, sa, [])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf(ju, sa, [12])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf(ju, tiling(0, [[6, 10]]), [1])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf(ju, tiling(1, [[5, 10]]), [1])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf([{ start: 0, end: 2, sign: 1 }, { start: 3, end: 5, sign: 2 }], sa, [1])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf([{ start: 0, end: 5, sign: 13 }], sa, [1])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf([{ start: 5, end: 5, sign: 1 }], sa, [1])).toThrow(RangeError)
    expect(() => doubleTransitSpansOf([], sa, [1])).toThrow(RangeError)
  })
})

describe('the module is pure and DOM-safe (D24)', () => {
  it("imports only '../types' and './houseFrom', and loads nothing else", () => {
    // the code without its comments
    const src = readFileSync(resolve('src/shared/astro/doubleTransit.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    const from = [...src.matchAll(/^import\s[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1])
    expect(from.length).toBeGreaterThan(0)
    for (const f of from) expect(['../types', './houseFrom'], f).toContain(f)
    expect(src).not.toMatch(/require\(|import\(|sweph|node:|@engine|document|window/)
  })
})
