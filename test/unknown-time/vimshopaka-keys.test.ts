/**
 * UT-7.2 per-graha Viṃśopaka keys (2026-12-09): `vargas.vimshopaka.<S>.<P>` (the score), `vargas.vimshopaka.<S>.<P>.grade` and
 * `vargas.amsaGroups.<S>.<P>` (count and name), from the vimśopaka walk (pieces between D1 sign changes, cells of the
 * four schemes' vargas). The expected lists are the keys a known-time sweep every minute moves, found by the oracle's own
 * vimśopaka (oracle/tests/test_unknown_time.py `test_vimshopaka_per_graha_keys_exact`, which also checks its walk against
 * that sweep), so the engine and the oracle agree through a vector neither walk produced. Soundness (no key missing) is
 * T4's (soundness.test.ts); these lists also pin precision (no key flagged that the day does not move).
 */
import { describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { computeChart } from '@engine/index'
import { S } from './helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const input = (place: ChartInput['place'], y: number, m: number, d: number): ChartInput => ({
  name: 'vimshopaka keys',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  timeKnown: false,
})
const perGraha = (keys: readonly string[]): string[] => keys.filter((k) => /^vargas\.(?:vimshopaka|amsaGroups)\.\w+\.\w\w(?:\.grade)?$/.test(k)).sort()
const expand = (spec: Record<string, string>): string[] =>
  Object.entries(spec)
    .flatMap(([prefix, list]) => list.split(' ').map((x) => `vargas.${prefix}.${x}`))
    .sort()

const CASES: [string, ChartInput, Record<string, string>][] = [
  [
    'Chennai 1980-03-15 (the e2e chart)',
    input(CHENNAI, 1980, 3, 15),
    {
      'amsaGroups.dasavarga': 'Me Mo Sa Su Ve',
      'amsaGroups.saptavarga': 'Mo Sa',
      'amsaGroups.shadvarga': 'Mo',
      'amsaGroups.shodasavarga': 'Ma Me Mo Su Ve',
      'vimshopaka.dasavarga': 'Ju Ju.grade Ma Me Me.grade Mo Mo.grade Sa Sa.grade Su Ve Ve.grade',
      'vimshopaka.saptavarga': 'Ju Ma Me Mo Mo.grade Sa Sa.grade',
      'vimshopaka.shadvarga': 'Ju Ma Mo Mo.grade Sa Sa.grade',
      'vimshopaka.shodasavarga': 'Ju Ju.grade Ma Me Me.grade Mo Mo.grade Sa Sa.grade Su Ve Ve.grade',
    },
  ],
  [
    'Chennai 1987-08-23 (DESIGN 08)',
    input(CHENNAI, 1987, 8, 23),
    {
      'amsaGroups.dasavarga': 'Me Mo Su Ve',
      'amsaGroups.saptavarga': 'Me Mo',
      'amsaGroups.shadvarga': 'Mo',
      'amsaGroups.shodasavarga': 'Ma Me Mo Su Ve',
      'vimshopaka.dasavarga': 'Ma Ma.grade Me Mo Mo.grade Su Ve Ve.grade',
      'vimshopaka.saptavarga': 'Ma Me Mo Mo.grade',
      'vimshopaka.shadvarga': 'Ma Mo Mo.grade',
      'vimshopaka.shodasavarga': 'Ma Ma.grade Me Mo Mo.grade Su Ve Ve.grade',
    },
  ],
  [
    'New Delhi 2025-01-14 (the Sun enters Makara: a piece boundary that is not the Moon’s)',
    input(DELHI, 2025, 1, 14),
    {
      'amsaGroups.dasavarga': 'Me Mo Ve',
      'amsaGroups.saptavarga': 'Me Mo Su Ve',
      'amsaGroups.shadvarga': 'Me Mo Su',
      'amsaGroups.shodasavarga': 'Me Mo Su Ve',
      'vimshopaka.dasavarga': 'Ma Me Me.grade Mo Mo.grade Sa Su Ve',
      'vimshopaka.saptavarga': 'Ma Ma.grade Me Mo Mo.grade Sa Su Ve',
      'vimshopaka.shadvarga': 'Ma Ma.grade Me Me.grade Mo Mo.grade Su Ve',
      'vimshopaka.shodasavarga': 'Ma Me Me.grade Mo Mo.grade Sa Su Ve',
    },
  ],
]

describe('UT-7.2 per-graha vimśopaka keys: exactly the scores, grades and groups the day moves', () => {
  for (const [label, inp, spec] of CASES) {
    it(label, () => {
      const c = computeChart(inp, S({}))
      const keys = c.indeterminate ?? []
      expect(perGraha(keys)).toEqual(expand(spec))
      // the coarse keys stay, for the records' breakdowns (contributions, goodVargas)
      expect(keys).toContain('vargas.vimshopaka')
      expect(keys).toContain('vargas.amsaGroups')
    })
  }

  it('under the ārūḍha good-varga rule every amśa group is flagged, per graha too (the Lagna moves the Ārūḍha Lagna)', () => {
    const c = computeChart(CASES[0]?.[1] as ChartInput, S({ vargas: { amsa: { goodVarga: 'bphsWithArudha' } } }))
    const keys = new Set(c.indeterminate ?? [])
    for (const [scheme, r] of Object.entries(c.vargas.amsaGroups)) for (const p of Object.keys(r)) expect(keys.has(`vargas.amsaGroups.${scheme}.${p}`), `${scheme} ${p}`).toBe(true)
  })

  it('a known birth time lists nothing', () => {
    expect(computeChart({ ...input(CHENNAI, 1980, 3, 15), timeKnown: true }, S({})).indeterminate).toBeUndefined()
  })
})
