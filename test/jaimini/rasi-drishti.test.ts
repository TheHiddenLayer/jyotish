// spec jaimini-misc §5, test vectors T-RD (§13)
import { describe, expect, it } from 'vitest'
import { grahaRasiAspects, rasiAspects, rasiAspectTable, signAspects } from '@engine/jaimini'
import { sg, SIGNS } from './helpers'

// The complete §5 table (expected output for T-RD).
const TABLE: [string, string[]][] = [
  ['Ar', ['Le', 'Sc', 'Aq']],
  ['Ta', ['Cn', 'Li', 'Cp']],
  ['Ge', ['Vi', 'Sg', 'Pi']],
  ['Cn', ['Ta', 'Sc', 'Aq']],
  ['Le', ['Ar', 'Li', 'Cp']],
  ['Vi', ['Ge', 'Sg', 'Pi']],
  ['Li', ['Ta', 'Le', 'Aq']],
  ['Sc', ['Ar', 'Cn', 'Cp']],
  ['Sg', ['Ge', 'Vi', 'Pi']],
  ['Cp', ['Ta', 'Le', 'Sc']],
  ['Aq', ['Ar', 'Cn', 'Li']],
  ['Pi', ['Ge', 'Vi', 'Sg']],
]

describe('T-RD rasi drishti (BPHS 8.1-3)', () => {
  it.each(TABLE)('%s aspects %j', (s, targets) => {
    expect(rasiAspects(sg(s))).toEqual(targets.map(sg).sort((a, b) => a - b))
  })

  it('full table helper equals the §5 table', () => {
    expect(rasiAspectTable()).toEqual(TABLE.map(([, t]) => t.map(sg).sort((a, b) => a - b)))
  })

  it.each([
    ['Ar', 'Ta', false], // adjacent fixed
    ['Ta', 'Ar', false], // adjacent movable (Ta − 1 = Ar)
    ['Ta', 'Ge', false], // fixed does not aspect dual
    ['Le', 'Cn', false],
    ['Le', 'Ar', true],
    ['Ge', 'Ge', false],
    ['Pi', 'Ge', true],
  ] as const)('additional check %s → %s = %s', (a, b, exp) => {
    expect(signAspects(sg(a), sg(b))).toBe(exp)
  })

  it('relation is symmetric over all 144 pairs, never reflexive, 3 targets each', () => {
    for (let a = 0; a < 12; a++) {
      expect(rasiAspects(a)).toHaveLength(3)
      expect(signAspects(a, a)).toBe(false)
      for (let b = 0; b < 12; b++) expect(signAspects(a, b)).toBe(signAspects(b, a))
    }
  })

  it('graha aspects as its sign (BPHS 8.1-3 last sentence), sign boundaries half-open', () => {
    expect(grahaRasiAspects(29.999999, sg('Le'))).toBe(true) // Ar
    expect(grahaRasiAspects(30, sg('Le'))).toBe(false) // Ta exactly
    expect(grahaRasiAspects(30, sg('Cn'))).toBe(true)
    expect(grahaRasiAspects(360, sg('Le'))).toBe(true) // 360 wraps to Ar
    expect(grahaRasiAspects(-0.000001, sg('Vi'))).toBe(true) // Pi
  })

  it('rejects invalid sign indices', () => {
    expect(() => rasiAspects(12)).toThrow(RangeError)
    expect(() => rasiAspects(-1)).toThrow(RangeError)
    expect(() => rasiAspects(1.5)).toThrow(RangeError)
  })

  it('sign list helper has 12 entries', () => expect(SIGNS).toHaveLength(12))
})

describe('consistency with dignity.ts (DignityResult.rasiAspects)', () => {
  it('both modules give the same §5 table', async () => {
    const dignity = await import('@engine/dignity')
    expect(dignity.rasiAspectTable()).toEqual(rasiAspectTable())
  })
})
