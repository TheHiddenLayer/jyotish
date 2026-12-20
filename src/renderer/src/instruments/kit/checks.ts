/**
 * Named invariant checks (INSTRUMENTS §1.9; docs/spec/redesign/IK.md §7). Each runs on engine output before anything
 * is drawn and returns its rule-line label (`SAV sum 337`, drawn with a check or a cross icon: the bundled Inter has no
 * Σ, ✓ or ✗), its words for the spoken list and Copy as text (`SAV sum 337: holds`), and its withheld words with the
 * numbers when it fails. A check whose numbers are still computing is pending (`pendingCheck`, SCOPE C76): its label
 * with a neutral icon, heard `computing`. A failure fails closed: the drawing is replaced by `Withheld` and the
 * companion stays as it is. The checks compare engine numbers with each other or with a count the spec fixes; they derive no astrology (D24).
 * A check's figures are never a float's tail and never in exponent notation (`decimalText`, `sigText`). What a screen
 * reader hears of a check (`text`) says its degrees in words (DESIGN §6: spoken degrees never use °′″), and a setting it
 * names is named in the Settings catalogue's words, never by its code.
 */
import { SEVEN_PLANET_IDS } from '@shared/types'
import { CALC_SETTING_CATALOGUE } from '../../model/settingsMeta'
import { MAX_ERROR_DEG, maxErrorOk, refusalText, type SeriesRefusal } from './series'
import { wrap180 } from './frames'
import { decimalText, gridStep, sigText, spokenAngles, type GridKind } from './format'

export interface CheckResult {
  /** The check's name (`SAV`, `Nodes`), as the rule line and `Withheld` name it. */
  name: string
  ok: boolean
  /** The rule line's label, in the bundled glyphs only: `SAV sum 337`. */
  label: string
  /**
   * The label in words for the spoken list, Copy as text and the rule line's screen-reader words, its degrees said in
   * words (`spokenAngles`): `SAV sum 337: holds`, `Lagna within 0.01 degrees: holds`, `SAV sum 335: fails`.
   */
  text: string
  /** The failure in words, with the numbers (empty when it holds). */
  withheldText: string
  /**
   * True while the check's numbers are computing (SCOPE C76, `pendingCheck`): its final label is drawn with a neutral
   * icon and heard `computing`; it neither holds nor fails (`ok` is true, so nothing is withheld for it).
   */
  pending?: true
}

/**
 * A check that holds. `spoken` is its label as a screen reader hears it, where the words differ from the label's
 * glyphs (`Ketu = Rāhu + 180 degrees` for `Ke = Ra + 180°`); by default the label with its degrees in words.
 */
export const pass = (name: string, label: string, spoken: string = spokenAngles(label)): CheckResult => ({ name, ok: true, label, text: `${spoken}: holds`, withheldText: '' })
/** A check that fails, with its words and numbers; `spoken` as `pass`'s. */
export const fail = (name: string, label: string, why: string, spoken: string = spokenAngles(label)): CheckResult => ({ name, ok: false, label, text: `${spoken}: fails`, withheldText: why })
/**
 * A check whose numbers have not landed (SCOPE C76): its final label, so a rule line fitted with it keeps its rung when
 * it lands, drawn with a neutral icon and heard `computing` (`SAV sum 337: computing`); `spoken` as `pass`'s.
 */
export const pendingCheck = (name: string, label: string, spoken: string = spokenAngles(label)): CheckResult => ({ name, ok: true, pending: true, label, text: `${spoken}: computing`, withheldText: '' })

/** A check's state in words, as its `text` closes: `holds`, `fails` or `computing`. */
export const checkState = (c: CheckResult): 'holds' | 'fails' | 'computing' => (c.pending === true ? 'computing' : c.ok ? 'holds' : 'fails')

/**
 * A check's label as a screen reader hears it: its `text` without the closing `: holds`, `: fails` or `: computing`
 * (`Ketu = Rāhu + 180 degrees` for `Ke = Ra + 180°`); a text not in that form gives the label with its degrees in words.
 */
export function checkSaid(c: CheckResult): string {
  const end = `: ${checkState(c)}`
  return c.text.endsWith(end) ? c.text.slice(0, -end.length) : spokenAngles(c.label)
}

/** The setting that chooses the BAV tables. */
const BAV_VARIANT_KEY = 'strength.ashtakavarga.bavVariant'

/**
 * The BAV tables in force as the Settings catalogue words them (`Bhinnāṣṭakavarga tables set to BPHS literal text`),
 * never the setting's code; an option the catalogue does not list is not named by its code either.
 */
function bavTablesWords(variant: string): string {
  const item = CALC_SETTING_CATALOGUE.flatMap((g) => g.items).find((i) => i.technical.key === BAV_VARIANT_KEY)
  const option = item?.options?.find((o) => o.value === variant)?.label
  const tables = item?.label ?? 'Bhinnāṣṭakavarga tables'
  return option === undefined ? `the ${tables} in force` : `${tables} set to ${option}`
}

/** The SAV sum = the engine's expected total (337, or 335 under the BPHS literal text's tables). */
export function checkSav(sav: readonly number[], expected: number, variant: string): CheckResult {
  const sum = sav.reduce((a, b) => a + b, 0)
  return sum === expected && sav.length === 12 ? pass('SAV', `SAV sum ${sum}`) : fail('SAV', `SAV sum ${sum}`, `SAV sums to ${sum} over ${sav.length} signs, expected ${expected} over 12 with ${bavTablesWords(variant)}`)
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
  return Math.abs(sum - 20) < 1e-9 ? pass('Viṃśopaka', 'weights sum to 20') : fail('Viṃśopaka', `weights sum to ${s}`, `the ${scheme} weights sum to ${s}, expected 20`)
}

/**
 * Nodes: Ketu = Rāhu + 180° within 1e-9°. A failure is written in arc-seconds to 3 significant figures
 * (`0.00000364″` just over 1e-9°, `2.84″`, `1230″`), never in exponent notation and never as the float's 17 digits.
 */
export function checkNodes(rahu: number, ketu: number): CheckResult {
  const off = Math.abs(wrap180(ketu - rahu - 180))
  const spoken = 'Ketu = Rāhu + 180 degrees'
  return off <= 1e-9 ? pass('Nodes', 'Ke = Ra + 180°', spoken) : fail('Nodes', 'Ke = Ra + 180°', `Ketu stands ${sigText(off * 3600, 3)}″ from Rāhu + 180°`, spoken)
}

/** The Lagna check's bound, in degrees. */
const LAGNA_BOUND_DEG = 0.01

/**
 * A Lagna offset over the bound, to the fewest significant figures from 3 that print it over the bound (`0.0200`,
 * `0.01004`), so a failure never says the bound itself; within 1e-9° of the bound, `more than 0.01`.
 */
function overBound(off: number): string {
  for (let n = 3; n <= 9; n++) {
    const t = sigText(off, n)
    if (Number(t) > LAGNA_BOUND_DEG) return t
  }
  return `more than ${LAGNA_BOUND_DEG}`
}

/** Lagna: the drawn angle within 0.01° of the frame's angle of the engine's Lagna. */
export function checkLagna(drawnTheta: number, frameTheta: number): CheckResult {
  const off = Math.abs(wrap180(drawnTheta - frameTheta))
  const label = `Lagna within ${LAGNA_BOUND_DEG}°`
  return off <= LAGNA_BOUND_DEG ? pass('Lagna', label) : fail('Lagna', label, `the Lagna is drawn ${overBound(off)}° from its longitude`)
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

/** The checks in words (the spoken list, Copy as text): `SAV sum 337: holds · Lagna within 0.01 degrees: holds`. */
export function checksText(checks: readonly CheckResult[]): string {
  return checks.map((c) => c.text).join(' · ')
}

/**
 * Where the engine's output stands beside a withheld drawing (IK.md §7): one table's place (`below`, `beside`,
 * `above`), or the whole closing sentence for any other companion (`{ sentence: 'The three charts above are the
 * engine's output.' }`), so no companion is called a table that is not one.
 */
export type WithheldCompanion = 'below' | 'beside' | 'above' | { readonly sentence: string }

/**
 * `Instrument withheld: <the check's words>. The table <where> is the engine's output.` (INSTRUMENTS §1.9), or the
 * host's own closing sentence after the check's words.
 */
export function withheldSentence(c: CheckResult, companion: WithheldCompanion): string {
  const close = typeof companion === 'string' ? `The table ${companion} is the engine's output.` : companion.sentence
  return `Instrument withheld: ${c.withheldText}. ${close}`
}
