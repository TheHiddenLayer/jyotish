/**
 * Ashtakavarga display helpers (display §8.4): invariants the display MUST assert, SAV bands (BPHS Ch.72 v.3-5),
 * column re-ordering by house, the grid's ramp steps and total checks, and the prastāra in kakṣyā order. Pure; values
 * come from the engine (D24: lookups and formatting only). Owner U6; ChartView and the grid's SAV row both band by
 * `savBand`, so the two forms of one view agree.
 */
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import type { AshtakavargaResult, AvContributor, ChartResult, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { pointName, signName, type LabelMode } from './names'

export const AV_CONTRIBUTORS: readonly AvContributor[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'As']

export type SavBand = 'A' | 'B' | 'C'

/** display §8.4(c): ≥ 31 → A, 25..30 → B, ≤ 24 → C. */
export function savBand(points: number): SavBand {
  if (points >= 31) return 'A'
  if (points >= 25) return 'B'
  return 'C'
}

/** display §8.4(c): the bands spelled out (U+2265/U+2264 are not in the bundled fonts). */
export const SAV_BAND_RANGE: Readonly<Record<SavBand, string>> = { A: '31 or more', B: '25 to 30', C: '24 or fewer' }

/** BPHS 72.3–5's own words for the three bands (display §8.4c quotes them). */
export const SAV_BAND_WORD: Readonly<Record<SavBand, string>> = { A: 'favourable', B: 'medium', C: 'adverse' }

export const SAV_BAND_LEGEND: Readonly<Record<SavBand, string>> = {
  A: `${SAV_BAND_RANGE.A} (${SAV_BAND_WORD.A})`,
  B: `${SAV_BAND_RANGE.B} (${SAV_BAND_WORD.B})`,
  C: `${SAV_BAND_RANGE.C} (${SAV_BAND_WORD.C})`,
}

export function sum(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0)
}

/** All invariant violations (empty = OK). The UI shows them in an error banner, never silently. */
export function avInvariantViolations(av: AshtakavargaResult): string[] {
  const out: string[] = []
  for (const p of SEVEN_PLANET_IDS) {
    const row = av.bav[p]
    const t = sum(row)
    if (row.length !== 12) out.push(`BAV ${p} has ${row.length} columns (expected 12)`)
    const want = av.expectedTotals.bav[p] // strength §A2.2: depends on the BAV table variant in force
    if (t !== want) out.push(`BAV ${p} total ${t} (expected ${want})`)
    const pr = av.prastara[p]
    for (let s = 0; s < 12; s++) {
      const col = AV_CONTRIBUTORS.reduce((a, c) => a + (pr[c][s] ?? 0), 0)
      if (col !== row[s]) out.push(`Prastara ${p} column ${s + 1} sums to ${col}, BAV shows ${row[s] ?? '?'}`)
    }
  }
  const savTotal = sum(av.sav)
  if (savTotal !== av.expectedTotals.sav) out.push(`SAV total ${savTotal} (expected ${av.expectedTotals.sav})`)
  if (sum(SEVEN_PLANET_IDS.map((p) => av.expectedTotals.bav[p])) !== av.expectedTotals.sav) out.push('Expected BAV totals do not add up to the expected SAV total')
  for (let s = 0; s < 12; s++) {
    const col = SEVEN_PLANET_IDS.reduce((a, p) => a + (av.bav[p][s] ?? 0), 0)
    if (col !== av.sav[s]) out.push(`SAV column ${s + 1} is ${av.sav[s] ?? '?'}, BAV columns sum to ${col}`)
  }
  return out
}

/**
 * The same checks as `avInvariantViolations`, in user copy for the view's integrity banner: grahas and signs named in
 * the label mode (primary form, "Guru"), sign columns by name rather than by number, IAST terms spelled out.
 */
export function avIntegrityMessages(av: AshtakavargaResult, mode: LabelMode, num: (x: number) => string = String): string[] {
  const out: string[] = []
  const g = (p: SevenPlanetId): string => pointName(p, mode).replace(/\s*\([^)]*\)$/, '')
  const sg = (s: number): string => signName(s, mode)
  for (const p of SEVEN_PLANET_IDS) {
    const row = av.bav[p]
    const t = sum(row)
    if (row.length !== 12) out.push(`The bhinnāṣṭakavarga of ${g(p)} has ${num(row.length)} signs, not 12.`)
    const want = av.expectedTotals.bav[p]
    if (t !== want) out.push(`The bhinnāṣṭakavarga of ${g(p)} totals ${num(t)}; its table expects ${num(want)}.`)
    const pr = av.prastara[p]
    for (let s = 0; s < 12; s++) {
      const col = AV_CONTRIBUTORS.reduce((a, c) => a + (pr[c][s] ?? 0), 0)
      const bav = row[s]
      if (col !== bav) out.push(`Prastāra of ${g(p)}: ${sg(s)} sums to ${num(col)}, but its bhinnāṣṭakavarga shows ${bav === undefined ? 'nothing' : num(bav)}.`)
    }
  }
  const savTotal = sum(av.sav)
  if (savTotal !== av.expectedTotals.sav) out.push(`The sarvāṣṭakavarga totals ${num(savTotal)}; the tables expect ${num(av.expectedTotals.sav)}.`)
  if (sum(SEVEN_PLANET_IDS.map((p) => av.expectedTotals.bav[p])) !== av.expectedTotals.sav) out.push('The expected bhinnāṣṭakavarga totals do not add up to the expected sarvāṣṭakavarga total.')
  for (let s = 0; s < 12; s++) {
    const col = SEVEN_PLANET_IDS.reduce((a, p) => a + (av.bav[p][s] ?? 0), 0)
    const sav = av.sav[s]
    if (col !== sav) out.push(`Sarvāṣṭakavarga in ${sg(s)}: ${sav === undefined ? 'nothing' : num(sav)}, but the seven rows sum to ${num(col)} there.`)
  }
  return out
}

/** Column order: by sign (0..11) or by house from lagna (sign of house h = lagna + h − 1). */
export function columnSigns(byHouse: boolean, lagnaSign0: number): number[] {
  return Array.from({ length: 12 }, (_, i) => (byHouse ? (lagnaSign0 + i) % 12 : i))
}

// ---------------------------------------------------------------------------------------------------
// Grid presentation (plan-redesign §3.6, plan-final D27). Formatting only: every value comes from the engine.
// ---------------------------------------------------------------------------------------------------

/** A step of the data-ink ramp used for a grid cell's background (1..5), or 0 for no fill. */
export type RampStep = 0 | 1 | 2 | 3 | 4 | 5

/**
 * Ramp step of a BAV value 0..8: linear in eighths over the five fill steps (`ceil(v × 5 / 8)`), so 0 has no fill,
 * 1 → 1, 4 → 3 and 8 → 5. Values outside 0..8 clamp.
 */
export function bavStep(v: number): RampStep {
  if (!(v > 0)) return 0
  return Math.min(5, Math.ceil((Math.min(v, 8) * 5) / 8)) as RampStep
}

/** A row or column total checked against the total the engine expects for it (display §8.4a). */
export interface TotalCheck {
  total: number
  expected: number
  ok: boolean
  /** Tooltip when the check fails: "Expected 48: data integrity error". */
  message: string | null
}

export function totalCheck(values: readonly number[], expected: number): TotalCheck {
  const total = sum(values)
  const ok = total === expected
  return { total, expected, ok, message: ok ? null : `Expected ${expected}: data integrity error` }
}

/**
 * Prastāra rows in kakṣyā order (Sa Ju Ma Su Ve Me Mo, then the Lagna; Phaladīpikā 23.16–19 via the shared
 * `KAKSHYA_ORDER`), each with its twelve 0/1 marks in the given column order.
 */
export function prastaraRows(av: Pick<AshtakavargaResult, 'prastara'>, p: SevenPlanetId, cols: readonly number[]): { contributor: AvContributor; marks: number[] }[] {
  const pr = av.prastara[p]
  return KAKSHYA_ORDER.map((c) => ({ contributor: c, marks: cols.map((s) => pr[c][s] ?? 0) }))
}

/** Column sums of a graha's prastāra, each checked against the graha's BAV value for that sign. */
export function prastaraSums(av: Pick<AshtakavargaResult, 'prastara' | 'bav'>, p: SevenPlanetId, cols: readonly number[]): { sign: number; sum: number; bav: number; ok: boolean }[] {
  const pr = av.prastara[p]
  return cols.map((s) => {
    const col = AV_CONTRIBUTORS.reduce((a, c) => a + (pr[c][s] ?? 0), 0)
    const bav = av.bav[p][s] ?? Number.NaN
    return { sign: s, sum: col, bav, ok: col === bav }
  })
}

// ---------------------------------------------------------------------------------------------------
// View layout (U6.md §3): the chart form steps with the grid's rows.
// ---------------------------------------------------------------------------------------------------

/** The grid's rows: the seven BAV rows and SAV. */
export const AV_GRID_ROWS = 8

/** The grid's cell height per density tier (ashtakavarga.css `.avg td`: 34 × 28 at 1440 and above, 30 × 26 below). */
export const AV_CELL_HEIGHT = { full: 28, compact: 26 } as const

/** The chart form's edge in the full tier. */
const AV_FORM_EDGE_FULL = 352

/**
 * The chart form's edge per density tier (DESIGN §4: the compact tier is below 1440): the chart steps down by what the
 * grid's eight rows do (8 × 2 = 16 px), as the view's density does. 352 and 336 are both size class M (DESIGN §4.1),
 * so the chart keeps its type in both tiers. test/ui/avgrid.test.ts reads the heights from the CSS.
 */
export function avFormEdge(tier: keyof typeof AV_CELL_HEIGHT): number {
  return AV_FORM_EDGE_FULL - AV_GRID_ROWS * (AV_CELL_HEIGHT.full - AV_CELL_HEIGHT[tier])
}

// ---------------------------------------------------------------------------------------------------
// Unknown birth time (W14): each shown value marked by its own engine key, never by the card.
// ---------------------------------------------------------------------------------------------------

/** The tables a cell of the grid can come from: the raw bhinnāṣṭakavarga and its two śodhana reductions. */
export type AvTable = 'bav' | 'trikona' | 'ekadhipatya'

/** A piṇḍa's three parts (BPHS 69), as the engine names them (`ashtakavarga.pinda[P]`). */
export type PindaPart = 'rasi' | 'graha' | 'shodhya'

/**
 * Which values of the Aṣṭakavarga the unknown birth time moves, by the engine's keys (`ChartResult.indeterminate`,
 * unknown-time §UT-7.2). Per value (requested of ENGINE; none listed yet): a grid cell `ashtakavarga.<table>.<P>.<s>`
 * (`table` bav, trikona or ekadhipatya; `s` the sign index 0–11, as `bav[P][s]`), a SAV cell `ashtakavarga.sav.<s>`,
 * a reduced row's total `ashtakavarga.<table>.<P>.total` (the raw totals are the tables' own and never move), a
 * contributor's prastāra row `ashtakavarga.prastara.<C>` (`C` a contributor, the Lagna `As`; INSTRUMENTS-PORT AV6's
 * shape: the row places C's points from C's own sign alone, strength §A3, so it moves in all seven prastāras or in none,
 * and one key per contributor marks it in whichever prastāra is shown), a prastāra cell
 * `ashtakavarga.prastara.<P>.<C>.<s>` (ruling C9, IR-AV §6.5: target P, contributor C, sign s, as `prastara[P][C][s]`,
 * listed exactly where that bindu differs over the day; the contributor's key is their union), and a piṇḍa
 * `ashtakavarga.pinda.<P>.<part>`. `whole`: the engine lists the record's key (`ashtakavarga`) and none of its values',
 * so it judges the record only for the day as a whole: the view marks the heads of what may change (the rows' and the
 * piṇḍa columns' heads, the chart form's note), never a value, and never a raw total (W14; Strength's
 * `WholeColumnHead`, Jaimini's `recordMarks`).
 */
export interface AvMarks {
  whole: boolean
  cell: (table: AvTable, p: SevenPlanetId, s: number) => boolean
  sav: (s: number) => boolean
  total: (table: Exclude<AvTable, 'bav'>, p: SevenPlanetId) => boolean
  /** A contributor's row, in every prastāra alike (`ashtakavarga.prastara.<C>`): the union of its cells. */
  prastara: (c: AvContributor) => boolean
  /** A prastāra cell: contributor C's bindu in sign s of P's prastāra (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9). */
  prastaraCell: (p: SevenPlanetId, c: AvContributor, s: number) => boolean
  pinda: (p: SevenPlanetId, part: PindaPart) => boolean
  /** Some value is marked by its own key. */
  any: boolean
}

export function avMarks(chart: Pick<ChartResult, 'indeterminate'>): AvMarks {
  const listed = chart.indeterminate ?? []
  const items = new Set(listed.filter((k) => k.startsWith('ashtakavarga.')).map((k) => k.slice('ashtakavarga.'.length)))
  const has = (k: string): boolean => items.has(k)
  return {
    whole: items.size === 0 && listed.includes('ashtakavarga'),
    cell: (table, p, s) => has(`${table}.${p}.${s}`),
    sav: (s) => has(`sav.${s}`),
    total: (table, p) => has(`${table}.${p}.total`),
    prastara: (c) => has(`prastara.${c}`),
    prastaraCell: (p, c, s) => has(`prastara.${p}.${c}.${s}`),
    pinda: (p, part) => has(`pinda.${p}.${part}`),
    any: items.size > 0,
  }
}

/** What a screen reader hears after a head or fact the engine judges only as part of the whole record. */
export const AV_WHOLE_SR = ', may change with the birth time'

/** The tooltip of a head or fact so marked: what may change, and why the view cannot say which values do. */
export const avWholeTitle = (subject: string, per: string): string => `${subject} may change within the birth day: the engine judges the aṣṭakavarga for the day as a whole, not ${per} by ${per}.`

