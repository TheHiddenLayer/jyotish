/**
 * Named invariant checks (INSTRUMENTS §1.9; T-FAIL): each holds on the engine's numbers and fails with its numbers in
 * words; a failure is the first one `Withheld` names, in INSTRUMENTS §1.9's sentence; every label, spoken text and
 * withheld sentence is set in the bundled Inter's ranges only (the bundled faces have no Σ, ✓, ✗, → or ≤: the rule line
 * draws its check and cross as icons). An empty or partial BAV table never holds; a check's figures are never a
 * float's tail and never in exponent notation; every engine boundary on a fixed grid is checked, printed or not (R-D).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkBav,
  checkKakshya,
  checkKarana,
  checkLagna,
  checkNakshatra,
  checkNodes,
  checkSav,
  checkSeries,
  checkVimshopaka,
  checkVimshottari,
  checksText,
  fail,
  firstFailure,
  gridCheck,
  pass,
  withheldSentence,
  type CheckResult,
} from '../../../../src/renderer/src/instruments/kit/checks'
import { angleSeries, refusalText, type Samples } from '../../../../src/renderer/src/instruments/kit/series'

/** A two-sample angle patch a series accepts (13°/day over a day): only the declared error decides. */
const MOON_PATCH: Samples = { t0: 2451545, stepDays: 1, n: 2, value: [10, 23], rate: [13, 13] }

/** The code points the bundled Inter faces cover (base.css `@font-face { font-family: Inter … unicode-range }`). */
function interRanges(): [number, number][] {
  const css = readFileSync(resolve('src/renderer/src/styles/base.css'), 'utf8')
  const out: [number, number][] = []
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = m[1]!
    if (!/font-family:\s*Inter\s*;/.test(body)) continue
    const ur = /unicode-range:\s*([^;]+);/.exec(body)
    for (const part of ur ? ur[1]!.split(',') : []) {
      const [a, b] = part.trim().replace(/^U\+/i, '').split('-')
      out.push([parseInt(a!, 16), parseInt(b ?? a!, 16)])
    }
  }
  return out
}
const INTER = interRanges()
const outside = (s: string): string[] => [...new Set([...s].filter((ch) => !INTER.some(([a, b]) => ch.codePointAt(0)! >= a && ch.codePointAt(0)! <= b)))]

/** A BAV row of 12 signs summing to `total` (the engine's rows are 0–8 bindus a sign). */
const row = (total: number): number[] => Array.from({ length: 12 }, (_, i) => Math.floor(total / 12) + (i < total % 12 ? 1 : 0))
const EXPECTED_BAV = { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }
const BAV = Object.fromEntries(Object.entries(EXPECTED_BAV).map(([p, t]) => [p, row(t)]))

const HOLD: CheckResult[] = [
  checkSav([28, 30, 25, 31, 27, 26, 29, 33, 24, 30, 28, 26], 337, 'standard'),
  checkBav(BAV, EXPECTED_BAV),
  checkKakshya([{ id: 'Su', slots: 96, marks: 48, bav: 48 }]),
  checkNakshatra(27, 108),
  checkKarana(60, 8),
  checkVimshottari([6, 10, 7, 18, 16, 19, 17, 7, 20]),
  checkVimshopaka([3.5, 1.5, 1.5, 1.5, 1.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 0.5, 0.5, 3.5], 'ṣoḍaśavarga'),
  checkNodes(123.456789, 303.456789),
  checkLagna(-90.004, -90),
  checkSeries('Moon path', null, 0.0001),
]

const FAIL: CheckResult[] = [
  checkSav([28, 30, 25, 31, 27, 26, 29, 33, 24, 30, 28, 24], 337, 'standard'),
  checkBav({ ...BAV, Mo: row(47) }, EXPECTED_BAV),
  checkKakshya([{ id: 'Ma', slots: 95, marks: 39, bav: 39 }]),
  checkNakshatra(27, 107),
  checkKarana(60, 7),
  checkVimshottari([6, 10, 7, 18, 16, 19, 17, 7, 19]),
  checkVimshopaka([3.5, 1.5, 1.5, 1.5, 1.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 0.5, 0.5, 2.5], 'ṣoḍaśavarga'),
  checkNodes(123.456789, 303.456),
  checkLagna(-90.02, -90),
  checkSeries('Moon path', null, 0.02),
]

describe('each check holds on agreeing numbers and fails with its numbers', () => {
  it('holds', () => {
    for (const c of HOLD) {
      expect(c.ok, c.name).toBe(true)
      expect(c.text).toBe(`${c.label}: holds`)
      expect(c.withheldText).toBe('')
    }
    expect(HOLD.map((c) => c.label)).toEqual([
      'SAV sum 337',
      '7 BAV totals',
      '1 × 96 kakṣyā',
      '27 nakṣatras · 108 pādas',
      '60 karaṇas · 8 Viṣṭi',
      'MD years 120',
      'weights 20',
      'Ke = Ra + 180°',
      'Lagna within 0.01°',
      'Moon path within 0.01°',
    ])
  })

  it('fails, naming the numbers', () => {
    for (const c of FAIL) {
      expect(c.ok, c.name).toBe(false)
      expect(c.text).toBe(`${c.label}: fails`)
    }
    const words = FAIL.map((c) => c.withheldText)
    // Nodes: below
    expect([...words.slice(0, 7), ...words.slice(8)]).toEqual([
      'SAV sums to 335 over 12 signs, expected 337 over 12 under bavVariant standard',
      'BAV totals Mo 47 (expected 49)',
      'kakṣyā ring Ma has 95 slots and 39 marks (expected 96 and 39)',
      '27 nakṣatra sectors and 107 pādas, expected 27 and 108',
      '60 karaṇa cells with 7 Viṣṭi, expected 60 with 8',
      'the mahādaśā years sum to 119, expected 120',
      'the ṣoḍaśavarga weights sum to 19, expected 20',
      'the Lagna is drawn 0.0200° from its longitude',
      'Moon path: the engine series declares a maximum error of 0.02°, over the 0.01° the instrument draws to',
    ])
    expect(FAIL[7]!.withheldText).toBe('Ketu stands 2.84″ from Rāhu + 180°')
    // the least failure (just over 1e-9°) is still written in figures, never in exponent notation
    expect(checkNodes(10, 190 + 1.01e-9).withheldText).toBe('Ketu stands 0.00000364″ from Rāhu + 180°')
    // the failing SAV and Viṃśottarī labels carry the sum found, never the sum expected
    expect(FAIL[0]!.label).toBe('SAV sum 335')
    expect(FAIL[5]!.label).toBe('MD years 119')
  })

  it('an empty or partial BAV never holds: every one of the seven rows on both sides, of 12 signs', () => {
    expect(checkBav({}, {})).toMatchObject({ ok: false, label: '7 BAV totals', withheldText: 'BAV totals Su missing, Mo missing, Ma missing, Me missing, Ju missing, Ve missing, Sa missing' })
    const { Sa: _sa, ...noSa } = BAV
    expect(checkBav(noSa, EXPECTED_BAV).withheldText).toBe('BAV totals Sa missing')
    const { Ju: _ju, ...noJuExpected } = EXPECTED_BAV
    expect(checkBav(BAV, noJuExpected).withheldText).toBe('BAV totals Ju has no expected total')
    // 48 bindus over 11 signs: the right total, the wrong table
    expect(checkBav({ ...BAV, Su: [5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4] }, EXPECTED_BAV).withheldText).toBe('BAV totals Su over 11 signs (expected 12)')
    expect(row(48).reduce((a, b) => a + b, 0)).toBe(48)
  })

  it("a failing sum is written to 10 decimals, never as the float's tail; a Nodes miss of 1000″ or more is never in exponent notation", () => {
    // 0.1 + 0.2 + … : a float sum with a tail
    const tail = checkVimshottari([6, 10, 7, 18, 16, 19, 17, 7, 20, 0.1 + 0.2 - 0.3 + 0.0000002])
    expect(tail.ok).toBe(false)
    expect(tail.label).toBe('MD years 120.0000002')
    expect(tail.withheldText).toBe('the mahādaśā years sum to 120.0000002, expected 120')
    // a miss just over the 1e-9 allowed is still shown, never written as 120
    expect(checkVimshottari([60, 60.0000000015]).label).toBe('MD years 120.0000000015')
    expect(checkVimshopaka([0.1, 0.2, 19.6999999], 'ṣaḍvarga').withheldText).toBe('the ṣaḍvarga weights sum to 19.9999999, expected 20')
    expect(checkNodes(10, 190.3416667).withheldText).toBe('Ketu stands 1230″ from Rāhu + 180°')
    expect(checkNodes(10, 200).withheldText).toBe('Ketu stands 36000″ from Rāhu + 180°')
    for (const c of [checkNodes(0, 180 + 1e-3), checkNodes(0, 90), checkNodes(0, 180 + 2e-9)]) expect(c.withheldText).not.toMatch(/\de[+-]?\d/)
  })

  it('Series holds the series’ own rule on the declared error: a size (finite, not negative) at most 0.01°, so −1, NaN and ∞ fail as the series refuses them', () => {
    for (const ok of [0, 0.0001, 0.01]) {
      expect(checkSeries('Moon path', null, ok).ok, String(ok)).toBe(true)
      expect(angleSeries([MOON_PATCH], ok).ok, String(ok)).toBe(true)
    }
    for (const bad of [-1, -1e-12, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0.011]) {
      const c = checkSeries('Moon path', null, bad)
      expect(c.ok, String(bad)).toBe(false)
      expect(angleSeries([MOON_PATCH], bad).ok, String(bad)).toBe(false)
      expect(c.withheldText).toBe(`Moon path: ${refusalText({ kind: 'maxError', maxErrorDeg: bad })}`)
    }
    expect(checkSeries('Moon path', null, -1).withheldText).toBe('Moon path: the engine series declares a maximum error of −1°, which is not a size')
  })

  it('a SAV of the wrong length fails even at the expected sum; a series refused for its step fails', () => {
    expect(checkSav([337], 337, 'standard').ok).toBe(false)
    const s = checkSeries('Moon path', { kind: 'unwrap', t: 2451545, turnDeg: 190.25 }, 0.001)
    expect(s.ok).toBe(false)
    expect(s.withheldText).toBe('Moon path: the engine series turns 190.3° in one step, too far to interpolate')
  })

  it('Nodes holds within 1e-9° across the 0°/360° seam; Lagna holds at 0.01° and fails just over it', () => {
    expect(checkNodes(359.9999999995, 179.9999999995).ok).toBe(true)
    expect(checkNodes(200, 20.0000000001).ok).toBe(true)
    expect(checkLagna(179.995, -179.995).ok).toBe(true)
    expect(checkLagna(0, 0.0101).ok).toBe(false)
  })
})

describe('Grid (R-D)', () => {
  it('every engine boundary is checked against its grid, printed or not; one a second low fails, named in figures', () => {
    // nakṣatra boundaries as an engine computes them, in float degrees
    const naks = Array.from({ length: 27 }, (_, k) => ({ name: `nak ${k}`, lon: (k * 40) / 3 }))
    expect(gridCheck('nak', naks)).toMatchObject({ name: 'Grid', ok: true, label: '27 boundaries on the nak grid' })
    const padas = Array.from({ length: 108 }, (_, k) => ({ name: `pada ${k}`, lon: (k * 10) / 3 }))
    expect(gridCheck('pada', padas).ok).toBe(true)
    const low = naks.map((b, k) => (k === 17 ? { ...b, lon: b.lon - 1 / 3600 } : b))
    const r = gridCheck('nak', low)
    expect(r.ok).toBe(false)
    expect(r.text).toBe('27 boundaries on the nak grid: fails')
    // the longitude to 9 decimals and the miss to 3 significant figures, never the float's 17 digits
    expect(r.withheldText).toBe('boundary nak 17 at 226.666388889° is 1.00″ off its grid')
    // a miss of 2e-6″ is shown as such, never as 0.000″
    const tiny = naks.map((b, k) => (k === 3 ? { ...b, lon: b.lon + 2e-6 / 3600 } : b))
    expect(gridCheck('nak', tiny).withheldText).toBe('boundary nak 3 at 40.000000001° is 0.00000200″ off its grid')
    // an engine boundary that is not a number fails, named
    expect(gridCheck('nak', [{ name: 'nak 0', lon: Number.NaN }]).withheldText).toBe('boundary nak 0 at NaN° is NaN″ off its grid')
    expect(gridCheck(9, Array.from({ length: 108 }, (_, k) => ({ name: `D9 ${k}`, lon: (k * 10) / 3 })))).toMatchObject({ ok: true, label: '108 boundaries on the D9 grid' })
  })
})

describe('Withheld (T-FAIL)', () => {
  it('names the first failure in the sentence of INSTRUMENTS §1.9', () => {
    const checks = [HOLD[0]!, FAIL[3]!, FAIL[0]!]
    const first = firstFailure(checks)
    expect(first?.name).toBe('Nakṣatra')
    expect(withheldSentence(first!, 'below')).toBe("Instrument withheld: 27 nakṣatra sectors and 107 pādas, expected 27 and 108. The table below is the engine's output.")
    expect(firstFailure(HOLD)).toBeNull()
    expect(checksText([HOLD[0]!, FAIL[3]!])).toBe('SAV sum 337: holds · 27 nakṣatras · 108 pādas: fails')
  })

  it('pass and fail build the same shape', () => {
    expect(pass('X', 'x 1')).toEqual({ name: 'X', ok: true, label: 'x 1', text: 'x 1: holds', withheldText: '' })
    expect(fail('X', 'x 2', 'why')).toEqual({ name: 'X', ok: false, label: 'x 2', text: 'x 2: fails', withheldText: 'why' })
  })
})

describe('every label and sentence is in the bundled faces', () => {
  it('the Inter ranges are read (and do not hold the glyphs the prototype drew)', () => {
    expect(INTER.length).toBeGreaterThan(10)
    expect(outside('Σ✓✗→≤')).toEqual(['Σ', '✓', '✗', '→', '≤'])
  })

  it('no check writes a glyph outside them', () => {
    for (const c of [...HOLD, ...FAIL]) {
      expect(outside(c.label), c.label).toEqual([])
      expect(outside(c.text), c.text).toEqual([])
      expect(outside(withheldSentence(c, 'beside it')), c.name).toEqual([])
    }
  })
})
