/**
 * Named invariant checks (INSTRUMENTS §1.9; docs/spec/redesign/IK.md §7). Each runs on engine output before anything
 * is drawn and returns its rule-line label (`SAV sum 337`, drawn with a check or a cross icon: the bundled Inter has no
 * Σ, ✓ or ✗), its words for the spoken list and Copy as text (`SAV sum 337: holds`), and its withheld words with the
 * numbers when it fails. A failure fails closed: the drawing is replaced by `Withheld` and the companion stays as it
 * is. The checks compare engine numbers with each other or with a count the spec fixes; they derive no astrology (D24).
 * A check's figures are never a float's tail and never in exponent notation (`decimalText`, `sigText`).
 */
import { SEVEN_PLANET_IDS } from '@shared/types'
import { MAX_ERROR_DEG, maxErrorOk, refusalText, type SeriesRefusal } from './series'
import { wrap180 } from './frames'
import { decimalText, gridStep, sigText, type GridKind } from './format'

export interface CheckResult {
  /** The check's name (`SAV`, `Nodes`), as the rule line and `Withheld` name it. */
  name: string
  ok: boolean
  /** The rule line's label, in the bundled glyphs only: `SAV sum 337`. */
  label: string
  /** The label in words for the spoken list and Copy as text: `SAV sum 337: holds`, `SAV sum 335: fails`. */
  text: string
  /** The failure in words, with the numbers (empty when it holds). */
  withheldText: string
}

/** A check that holds. */
export const pass = (name: string, label: string): CheckResult => ({ name, ok: true, label, text: `${label}: holds`, withheldText: '' })
/** A check that fails, with its words and numbers. */
export const fail = (name: string, label: string, why: string): CheckResult => ({ name, ok: false, label, text: `${label}: fails`, withheldText: why })

/** The SAV sum = the engine's expected total (337, or 335 under `bphsLiteralText`). */
export function checkSav(sav: readonly number[], expected: number, variant: string): CheckResult {
  const sum = sav.reduce((a, b) => a + b, 0)
  return sum === expected && sav.length === 12 ? pass('SAV', `SAV sum ${sum}`) : fail('SAV', `SAV sum ${sum}`, `SAV sums to ${sum} over ${sav.length} signs, expected ${expected} over 12 under bavVariant ${variant}`)
}

/**
 * BAV: each of the seven rows (Su … Sa) is present in both the engine's `bav` and its `expectedTotals.bav`, has 12
 * signs, and sums to its expected total. A row missing on either side, or of the wrong length, fails: an empty or
 * partial table never holds.
 */
export function checkBav(bav: Readonly<Partial<Record<string, readonly number[]>>>, expected: Readonly<Partial<Record<string, number>>>): CheckResult {
  const label = `${SEVEN_PLANET_IDS.length} BAV totals`
  const bad: string[] = []
  for (const p of SEVEN_PLANET_IDS) {
    const row = bav[p]
    const want = expected[p]
    if (row === undefined) bad.push(`${p} missing`)
    else if (want === undefined) bad.push(`${p} has no expected total`)
    else if (row.length !== 12) bad.push(`${p} over ${row.length} signs (expected 12)`)
    else {
      const sum = row.reduce((a, b) => a + b, 0)
      if (sum !== want) bad.push(`${p} ${sum} (expected ${want})`)
    }
  }
  return bad.length === 0 ? pass('BAV', label) : fail('BAV', label, `BAV totals ${bad.join(', ')}`)
}

/** Kakṣyā: 96 slots per ring; marks per ring = that ring's BAV total. */
export function checkKakshya(rings: readonly { id: string; slots: number; marks: number; bav: number }[]): CheckResult {
  const bad = rings.filter((r) => r.slots !== 96 || r.marks !== r.bav)
  return bad.length === 0
    ? pass('Kakṣyā', `${rings.length} × 96 kakṣyā`)
    : fail('Kakṣyā', `${rings.length} × 96 kakṣyā`, `kakṣyā ring ${bad.map((r) => `${r.id} has ${r.slots} slots and ${r.marks} marks (expected 96 and ${r.bav})`).join('; ')}`)
}

/** Nakṣatra: 27 sectors, 108 pādas. */
export function checkNakshatra(sectors: number, padas: number): CheckResult {
  return sectors === 27 && padas === 108 ? pass('Nakṣatra', '27 nakṣatras · 108 pādas') : fail('Nakṣatra', '27 nakṣatras · 108 pādas', `${sectors} nakṣatra sectors and ${padas} pādas, expected 27 and 108`)
}

/** Karaṇa: 60 cells, 8 Viṣṭi. */
export function checkKarana(cells: number, vishti: number): CheckResult {
  return cells === 60 && vishti === 8 ? pass('Karaṇa', '60 karaṇas · 8 Viṣṭi') : fail('Karaṇa', '60 karaṇas · 8 Viṣṭi', `${cells} karaṇa cells with ${vishti} Viṣṭi, expected 60 with 8`)
}

/** Decimals of a failing sum: 10 show any miss over the 1e-9 the sum checks allow, and never write such a sum as the total. */
const SUM_DECIMALS = 10

/** Viṃśottarī: the mahādaśā years sum to 120 (within 1e-9). */
export function checkVimshottari(mdYears: readonly number[]): CheckResult {
  const sum = mdYears.reduce((a, b) => a + b, 0)
  const s = decimalText(sum, SUM_DECIMALS)
  return Math.abs(sum - 120) < 1e-9 ? pass('Viṃśottarī', 'MD years 120') : fail('Viṃśottarī', `MD years ${s}`, `the mahādaśā years sum to ${s}, expected 120`)
}

/** Viṃśopaka: the scheme's weights sum to 20 (within 1e-9). */
export function checkVimshopaka(weights: readonly number[], scheme: string): CheckResult {
  const sum = weights.reduce((a, b) => a + b, 0)
  const s = decimalText(sum, SUM_DECIMALS)
  return Math.abs(sum - 20) < 1e-9 ? pass('Viṃśopaka', 'weights 20') : fail('Viṃśopaka', `weights ${s}`, `the ${scheme} weights sum to ${s}, expected 20`)
}

/**
 * Nodes: Ketu = Rāhu + 180° within 1e-9°. A failure is written in arc-seconds to 3 significant figures
 * (`0.00000364″` just over 1e-9°, `2.84″`, `1230″`), never in exponent notation and never as the float's 17 digits.
 */
export function checkNodes(rahu: number, ketu: number): CheckResult {
  const off = Math.abs(wrap180(ketu - rahu - 180))
  return off <= 1e-9 ? pass('Nodes', 'Ke = Ra + 180°') : fail('Nodes', 'Ke = Ra + 180°', `Ketu stands ${sigText(off * 3600, 3)}″ from Rāhu + 180°`)
}

/** Lagna: the drawn angle within 0.01° of the frame's angle of the engine's Lagna. */
export function checkLagna(drawnTheta: number, frameTheta: number): CheckResult {
  const off = Math.abs(wrap180(drawnTheta - frameTheta))
  return off <= 0.01 ? pass('Lagna', 'Lagna within 0.01°') : fail('Lagna', 'Lagna within 0.01°', `the Lagna is drawn ${off.toFixed(4)}° from its longitude`)
}

/**
 * Series: the engine's series not refused (a step the unwrap can read, finite samples) and its declared maximum error a
 * size at most 0.01° (`maxErrorOk`, the rule the series itself refuses by: a negative or NaN figure fails here too).
 */
export function checkSeries(name: string, refusal: SeriesRefusal | null, maxErrorDeg: number): CheckResult {
  return refusal === null && maxErrorOk(maxErrorDeg) ? pass('Series', `${name} within ${MAX_ERROR_DEG}°`) : fail('Series', `${name} within ${MAX_ERROR_DEG}°`, `${name}: ${refusalText(refusal ?? { kind: 'maxError', maxErrorDeg })}`)
}

/**
 * The `Grid` check: every engine boundary given on a fixed grid lies within 1e-6″ of a whole division of it, whether
 * the instrument prints it or not (critic P3-6: a boundary one unit low was caught only when printed). A failure names
 * each boundary off its grid, its longitude to 9 decimals of a degree and how far off it is in arc-seconds to 3
 * significant figures.
 */
export function gridCheck(kind: GridKind, boundaries: readonly { name: string; lon: number }[]): CheckResult {
  const st = gridStep(kind)
  const off = boundaries
    .map((b) => {
      const x = b.lon * 3600
      return { ...b, off: Math.abs(x - Math.round(x / st) * st) }
    })
    .filter((b) => !(b.off <= 1e-6))
  const what = `${boundaries.length} boundaries on the ${typeof kind === 'number' ? `D${kind}` : kind} grid`
  return off.length === 0 ? pass('Grid', what) : fail('Grid', what, `boundary ${off.map((b) => `${b.name} at ${decimalText(b.lon, 9)}° is ${sigText(b.off, 3)}″ off`).join(', ')} its grid`)
}

/** The first failure among the checks, or null when all hold. */
export function firstFailure(checks: readonly CheckResult[]): CheckResult | null {
  return checks.find((c) => !c.ok) ?? null
}

/** The checks in words (the spoken list, Copy as text): `SAV sum 337: holds · 7 BAV totals: holds`. */
export function checksText(checks: readonly CheckResult[]): string {
  return checks.map((c) => c.text).join(' · ')
}

/** `Instrument withheld: <the check's words>. The table <where> is the engine's output.` (INSTRUMENTS §1.9). */
export function withheldSentence(c: CheckResult, companionWhere: string): string {
  return `Instrument withheld: ${c.withheldText}. The table ${companionWhere} is the engine's output.`
}
