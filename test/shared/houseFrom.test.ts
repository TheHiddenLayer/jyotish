/**
 * GO6 `houseFrom` and DA4 `lordRelation` (docs/spec/redesign/IR-SKY.md §5, §7.3): all 144 pairs against the inclusive
 * count written independently, the identities of §5.1, the external vectors of §6.3
 * (test/fixtures/external/IR-SKY.json) and the domain errors; and the merge conditions of §10 R4 and R9, which hold the two
 * count copies still waiting on a request to their last importer.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { houseFrom, lordRelation } from '@shared/astro/houseFrom'

interface CountVector {
  id: string
  provenance: string
  calls?: [string, number, number, number | [number, number]][]
  throws?: [string, number | string, number | string][]
  accepts?: [string, number | string, number, number][]
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-SKY.json'), 'utf8')) as { vectors: CountVector[] }
const COUNT_VECTORS = FIXTURE.vectors.filter((v) => v.id.startsWith('V-GO6-') || v.id.startsWith('V-DA4-'))

const SIGNS = Array.from({ length: 12 }, (_, i) => i)

/** The fixture spells the non-JSON values as strings: 'NaN' and '-0' are the numbers, any other string stays a string. */
function arg(x: number | string): unknown {
  if (x === 'NaN') return Number.NaN
  if (x === '-0') return -0
  return x
}

describe('GO6 houseFrom (IR-SKY §5.1)', () => {
  it('the module is pure and DOM-safe (D24): it imports nothing and loads nothing', () => {
    // the code without its comments
    const src = readFileSync(resolve('src/shared/astro/houseFrom.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(src).not.toMatch(/^\s*import\s/m)
    expect(src).not.toMatch(/require\(|import\(|sweph|node:|@engine|document|window/)
  })

  it('equals the inclusive count from the reference for all 144 pairs', () => {
    for (const s of SIGNS) {
      for (const r of SIGNS) {
        // independent form: step from r to s one sign at a time, counting r as the first house
        let h = 1
        for (let x = r; x !== s; x = (x + 1) % 12) h++
        expect(houseFrom(s, r), `houseFrom(${s}, ${r})`).toBe(h)
      }
    }
  })

  it('counts the reference as 1, and the n-th sign from r as n', () => {
    for (const r of SIGNS) {
      expect(houseFrom(r, r)).toBe(1)
      for (let n = 1; n <= 12; n++) expect(houseFrom((r + n - 1) % 12, r), `n=${n} r=${r}`).toBe(n)
    }
  })
})

describe('DA4 lordRelation (IR-SKY §5.1)', () => {
  it('is the pair of counts, summing to 14 apart from the same sign (1, 1); swapping the arguments swaps the fields', () => {
    for (const a of SIGNS) {
      for (const b of SIGNS) {
        const r = lordRelation(a, b)
        expect(Object.keys(r)).toEqual(['bFromA', 'aFromB'])
        expect(r).toEqual({ bFromA: houseFrom(b, a), aFromB: houseFrom(a, b) })
        if (a === b) expect(r).toEqual({ bFromA: 1, aFromB: 1 })
        else expect(r.bFromA + r.aFromB, `${a}, ${b}`).toBe(14)
        expect(lordRelation(b, a)).toEqual({ bFromA: r.aFromB, aFromB: r.bFromA })
        if ((b - a + 12) % 12 === 6) expect(r).toEqual({ bFromA: 7, aFromB: 7 })
      }
    }
  })
})

describe('external vectors (IR-SKY §6.3)', () => {
  it('the fixture carries every GO6 and DA4 vector of §6.3, each with its provenance class', () => {
    expect(COUNT_VECTORS.map((v) => v.id).sort()).toEqual([
      'V-DA4-01', 'V-DA4-02', 'V-DA4-03', 'V-DA4-04', 'V-DA4-05', 'V-DA4-06',
      'V-GO6-01', 'V-GO6-02', 'V-GO6-03', 'V-GO6-04', 'V-GO6-05', 'V-GO6-06',
    ])
    for (const v of COUNT_VECTORS) expect(['published', 'derived from published', 'derived'], v.id).toContain(v.provenance)
    // MC 6.31 prints three pairs only: the claim about all 132 is derived from them (§6.3)
    expect(COUNT_VECTORS.find((v) => v.id === 'V-DA4-05')?.provenance).toBe('derived from published')
  })

  it.each(COUNT_VECTORS.filter((v) => v.calls !== undefined).map((v) => [v.id, v] as const))('%s', (_id, v) => {
    for (const [fn, a, b, want] of v.calls ?? []) {
      if (fn === 'houseFrom') expect(houseFrom(a, b), `houseFrom(${a}, ${b})`).toBe(want)
      else if (fn === 'lordRelation') {
        const [bFromA, aFromB] = want as [number, number]
        expect(lordRelation(a, b), `lordRelation(${a}, ${b})`).toEqual({ bFromA, aFromB })
      } else throw new Error(`${v.id}: unknown function ${fn}`)
    }
  })

  it('V-DA4-05: the three printed doṣa pairs occur, and every distinct pair of signs sums to 14 (all 132)', () => {
    const seen = new Set<string>()
    for (const a of SIGNS) {
      for (const b of SIGNS) {
        if (a === b) continue
        const { bFromA, aFromB } = lordRelation(a, b)
        expect(bFromA + aFromB).toBe(14)
        seen.add(`${bFromA}/${aFromB}`)
      }
    }
    // MC 6.31's pairs 6/8, 9/5, 2/12, each in both orders
    for (const pair of ['6/8', '8/6', '9/5', '5/9', '2/12', '12/2']) expect(seen.has(pair), pair).toBe(true)
    let pairs = 0
    for (const a of SIGNS) for (const b of SIGNS) if (a !== b) pairs++
    expect(pairs).toBe(132)
  })

  it('V-GO6-06: the domain (a RangeError naming the argument, the first argument checked first; −0 counts as 0)', () => {
    const v = COUNT_VECTORS.find((x) => x.id === 'V-GO6-06')
    if (v?.throws === undefined || v.accepts === undefined) throw new Error('V-GO6-06 missing from the fixture')
    const call = houseFrom as (sign: unknown, refSign: unknown) => number
    for (const [name, a, b] of v.throws) {
      expect(() => call(arg(a), arg(b)), `houseFrom(${String(a)}, ${String(b)})`).toThrow(RangeError)
      expect(() => call(arg(a), arg(b))).toThrow(`${name} must be a sign index 0..11`)
    }
    for (const [fn, a, b, want] of v.accepts) {
      expect(fn).toBe('houseFrom')
      expect(call(arg(a), b)).toBe(want)
    }
  })

  it('lordRelation names its own arguments, the first checked first', () => {
    const call = lordRelation as (aSign: unknown, bSign: unknown) => unknown
    expect(() => call(12, 0)).toThrow(new RangeError('aSign must be a sign index 0..11'))
    expect(() => call(0, -1)).toThrow(new RangeError('bSign must be a sign index 0..11'))
    expect(() => call(-1, 12)).toThrow(new RangeError('aSign must be a sign index 0..11'))
    expect(() => houseFrom(12, -1)).toThrow(new RangeError('sign must be a sign index 0..11'))
    expect(() => (houseFrom as (s: unknown, r: unknown) => number)(Infinity, 0)).toThrow(RangeError)
  })
})

describe('the count copies that wait on a request (IR-SKY §5.4, §10 R4 and R9: merge conditions)', () => {
  /** A source file without its comments. */
  const code = (file: string): string =>
    readFileSync(resolve(file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  /** The engine's source files that use the identifier `name` in code (not a property of that name, `x.name`). */
  const engineUsers = (name: string): string[] =>
    readdirSync(resolve('src/engine'), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .map((f) => join('src/engine', f))
      .filter((f) => new RegExp(`(?<![.\\w])${name}\\b`).test(code(f)))
      .sort()

  it('facts.ts exports countFrom exactly while catalog.ts still imports it (R4)', () => {
    const imported = /\bcountFrom\b/.test(code('src/engine/yogas/catalog.ts'))
    expect(/^export function countFrom\(/m.test(code('src/engine/yogas/facts.ts')), 'countFrom is exported').toBe(imported)
    expect(engineUsers('countFrom')).toEqual(imported ? ['src/engine/yogas/catalog.ts', 'src/engine/yogas/facts.ts'] : [])
  })

  it('math.ts keeps houseOfSign exactly while test/core/math.test.ts still holds its vectors (R9)', () => {
    const imported = /\bhouseOfSign\b/.test(code('test/core/math.test.ts'))
    expect(/^export function houseOfSign\(/m.test(code('src/engine/math.ts')), 'houseOfSign is exported').toBe(imported)
    // nothing in the engine calls it: math.ts alone names it, once, in its declaration
    expect(engineUsers('houseOfSign')).toEqual(imported ? ['src/engine/math.ts'] : [])
    expect(code('src/engine/math.ts').match(/\bhouseOfSign\b/g)?.length ?? 0).toBe(imported ? 1 : 0)
  })
})
