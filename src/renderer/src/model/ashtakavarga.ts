/**
 * Ashtakavarga display helpers (display §8.4): invariants the display MUST assert, SAV bands (BPHS Ch.72 v.3-5),
 * and column re-ordering by house. Pure; values come from the engine.
 */
import type { AshtakavargaResult, AvContributor, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'

/** display §8.4(a): BPHS BAV row totals and SAV total (default table; the chart's own are in av.expectedTotals). */
export const BAV_TOTALS: Readonly<Record<SevenPlanetId, number>> = { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }
export const SAV_TOTAL = 337

export const AV_CONTRIBUTORS: readonly AvContributor[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'As']

export type SavBand = 'A' | 'B' | 'C'

/** display §8.4(c): ≥ 31 → A, 25..30 → B, ≤ 24 → C. */
export function savBand(points: number): SavBand {
  if (points >= 31) return 'A'
  if (points >= 25) return 'B'
  return 'C'
}

export const SAV_BAND_LEGEND: Readonly<Record<SavBand, string>> = {
  A: '31 or more (favourable)',
  B: '25 to 30 (medium)',
  C: '24 or fewer (adverse)',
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

/** Column order: by sign (0..11) or by house from lagna (sign of house h = lagna + h − 1). */
export function columnSigns(byHouse: boolean, lagnaSign0: number): number[] {
  return Array.from({ length: 12 }, (_, i) => (byHouse ? (lagnaSign0 + i) % 12 : i))
}
