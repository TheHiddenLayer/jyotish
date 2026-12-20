/**
 * Named invariant checks (INSTRUMENTS §1.9; T-FAIL): each holds on the engine's numbers and fails with its numbers in
 * words; a failure is the first one `Withheld` names, in INSTRUMENTS §1.9's sentence; every label, spoken text and
 * withheld sentence is set in the bundled Inter's ranges only (the bundled faces have no Σ, ✓, ✗, → or ≤: the rule line
 * draws its check and cross as icons). An empty or partial BAV table never holds; a check's figures are never a
 * float's tail and never in exponent notation; every engine boundary on a fixed grid is checked, printed or not (R-D).
 * What a screen reader hears of a check says its degrees in words (DESIGN §6), and a setting a check names is named in
 * the Settings catalogue's words, never by its code.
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
  checkSaid,
  checkSav,
  checkState,
  checkSeries,
  checkVimshopaka,
  checkVimshottari,
  checksText,
  fail,
  firstFailure,
  gridCheck,
  pass,
  pendingCheck,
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
  checkSav([28, 30, 25, 31, 27, 26, 29, 33, 24, 30, 28, 26], 337, 'bphs'),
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
  checkSav([28, 30, 25, 31, 27, 26, 29, 33, 24, 30, 28, 24], 337, 'bphs'),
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
  /** What a screen reader hears of each label: its degrees in words, the nodes by their names. */
  const SPOKEN: Readonly<Record<string, string>> = { 'Ke = Ra + 180°': 'Ketu = Rāhu + 180 degrees', 'Lagna within 0.01°': 'Lagna within 0.01 degrees', 'Moon path within 0.01°': 'Moon path within 0.01 degrees' }

  it('holds', () => {
    for (const c of HOLD) {
      expect(c.ok, c.name).toBe(true)
      expect(c.text).toBe(`${SPOKEN[c.label] ?? c.label}: holds`)
      expect(c.withheldText).toBe('')
    }
    expect(HOLD.map((c) => c.label)).toEqual([
      'SAV sum 337',
      '7 BAV totals',
      '1 × 96 kakṣyā',
      '27 nakṣatras · 108 pādas',
      '60 karaṇas · 8 Viṣṭi',
      'MD years 120',
      'weights sum to 20',
      'Ke = Ra + 180°',
      'Lagna within 0.01°',
      'Moon path within 0.01°',
    ])
  })

  it('fails, naming the numbers', () => {
    for (const c of FAIL) {
      expect(c.ok, c.name).toBe(false)
      expect(c.text).toBe(`${SPOKEN[c.label] ?? c.label}: fails`)
    }
    const words = FAIL.map((c) => c.withheldText)
    // Nodes: below
    expect([...words.slice(0, 7), ...words.slice(8)]).toEqual([
      'SAV sums to 335 over 12 signs, expected 337 over 12 with Bhinnāṣṭakavarga tables set to BPHS',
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

  it('a failed SAV names the BAV tables in force in the Settings catalogue’s words, never the setting’s code (review 2: `under bavVariant bphsLiteralText`)', () => {
    const low = [28, 30, 25, 31, 27, 26, 29, 33, 24, 30, 28, 24]
    expect(checkSav(low, 337, 'bphs').withheldText).toBe('SAV sums to 335 over 12 signs, expected 337 over 12 with Bhinnāṣṭakavarga tables set to BPHS')
    expect(checkSav(low, 337, 'varahamihira').withheldText).toBe('SAV sums to 335 over 12 signs, expected 337 over 12 with Bhinnāṣṭakavarga tables set to Varāhamihira')
    expect(checkSav([...low.slice(0, 11), 22], 335, 'bphsLiteralText').withheldText).toBe('SAV sums to 333 over 12 signs, expected 335 over 12 with Bhinnāṣṭakavarga tables set to BPHS literal text')
    // every option the setting takes has its words; an option the catalogue does not list is not named by its code
    for (const v of ['bphs', 'varahamihira', 'bphsLiteralText']) expect(checkSav(low, 337, v).withheldText).not.toMatch(/bavVariant|bphs\b|varahamihira|bphsLiteralText/)
    expect(checkSav(low, 337, 'someOtherTables').withheldText).toBe('SAV sums to 335 over 12 signs, expected 337 over 12 with the Bhinnāṣṭakavarga tables in force')
  })

  it('a label’s degrees are said in words where a screen reader hears it (DESIGN §6: never °′″), its glyphs kept on the rule line', () => {
    expect(checkNodes(1, 181)).toMatchObject({ label: 'Ke = Ra + 180°', text: 'Ketu = Rāhu + 180 degrees: holds' })
    expect(checkLagna(0, 0)).toMatchObject({ label: 'Lagna within 0.01°', text: 'Lagna within 0.01 degrees: holds' })
    expect(checkSeries('Sun–Moon series', null, 0)).toMatchObject({ label: 'Sun–Moon series within 0.01°', text: 'Sun–Moon series within 0.01 degrees: holds' })
    // an instrument's own check: its label's angles in words by default, or the words it gives
    expect(pass('Kakṣyā', 'Kakṣyā 8 × 3°45′').text).toBe('Kakṣyā 8 × 3 degrees 45 minutes: holds')
    expect(fail('Orb', 'orb 1°00′30″', 'why').text).toBe('orb 1 degree 0 minutes 30 seconds: fails')
    expect(pass('Nodes', 'Ke = Ra + 180°', 'Ketu opposite Rāhu').text).toBe('Ketu opposite Rāhu: holds')
    for (const c of [...HOLD, ...FAIL]) expect(c.text, c.label).not.toMatch(/[°′″]/)
    // the rule line's words for a label: its text without the verdict, held or failed
    expect(checkSaid(checkNodes(1, 181))).toBe('Ketu = Rāhu + 180 degrees')
    expect(checkSaid(fail('Orb', 'orb 1°00′30″', 'why'))).toBe('orb 1 degree 0 minutes 30 seconds')
    expect(checkSaid(pass('SAV', 'SAV sum 337'))).toBe('SAV sum 337')
    // a host's own text in another form: the label with its degrees in words
    expect(checkSaid({ name: 'X', ok: true, label: 'x within 1°', text: 'x within one degree', withheldText: '' })).toBe('x within 1 degree')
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
    expect(checkSav([337], 337, 'bphs').ok).toBe(false)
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

  it('a Lagna failure never prints the bound itself: as few figures as show it over 0.01° (review 1 of wave 3: 0.01004° was said as 0.0100°)', () => {
    expect(checkLagna(0, 0.01004).withheldText).toBe('the Lagna is drawn 0.01004° from its longitude')
    expect(checkLagna(0.0100003, 0).withheldText).toBe('the Lagna is drawn 0.0100003° from its longitude')
    expect(checkLagna(-90.5, -90).withheldText).toBe('the Lagna is drawn 0.500° from its longitude')
    // across the seam, and a miss too small for 9 figures
    expect(checkLagna(179.99, -179.9999).withheldText).toBe('the Lagna is drawn 0.0101° from its longitude')
    expect(checkLagna(0, 0.0100000000002).withheldText).toBe('the Lagna is drawn more than 0.01° from its longitude')
    // no failure's figure is the bound, at any miss from just over it to a degree
    for (let k = 1; k <= 1000; k++) {
      const w = checkLagna(0, 0.01 + k * 1e-6).withheldText
      expect(w).not.toMatch(/drawn 0\.010*° /)
    }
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
    // a companion that is not one table is named by the host's own sentence, never called a table (S12's request)
    expect(withheldSentence(first!, { sentence: "The three charts above are the engine's output." })).toBe(
      "Instrument withheld: 27 nakṣatra sectors and 107 pādas, expected 27 and 108. The three charts above are the engine's output.",
    )
    expect(firstFailure(HOLD)).toBeNull()
    expect(checksText([HOLD[0]!, FAIL[3]!])).toBe('SAV sum 337: holds · 27 nakṣatras · 108 pādas: fails')
  })

  it('pass and fail build the same shape', () => {
    expect(pass('X', 'x 1')).toEqual({ name: 'X', ok: true, label: 'x 1', text: 'x 1: holds', withheldText: '' })
    expect(fail('X', 'x 2', 'why')).toEqual({ name: 'X', ok: false, label: 'x 2', text: 'x 2: fails', withheldText: 'why' })
  })

  it('a pending check (SCOPE C76) carries its final label, is heard `computing`, and is no failure: nothing is withheld for it', () => {
    const p = pendingCheck('Lagna', 'Lagna within 0.01°')
    expect(p).toEqual({ name: 'Lagna', ok: true, pending: true, label: 'Lagna within 0.01°', text: 'Lagna within 0.01 degrees: computing', withheldText: '' })
    expect([checkState(p), checkState(HOLD[0]!), checkState(FAIL[0]!)]).toEqual(['computing', 'holds', 'fails'])
    expect(checkSaid(p)).toBe('Lagna within 0.01 degrees')
    expect(checkSaid(pendingCheck('Nodes', 'Ke = Ra + 180°', 'Ketu = Rāhu + 180 degrees'))).toBe('Ketu = Rāhu + 180 degrees')
    expect(firstFailure([p, HOLD[0]!])).toBeNull()
    expect(firstFailure([p, FAIL[0]!])).toBe(FAIL[0])
    expect(checksText([p, HOLD[0]!])).toBe('Lagna within 0.01 degrees: computing · SAV sum 337: holds')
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
      expect(outside(withheldSentence(c, 'beside')), c.name).toEqual([])
    }
  })
})
