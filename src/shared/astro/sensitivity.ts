/**
 * Birth-time sensitivity wording and margins (astro-core §1.4.3 "Margins", §1.4.8 "Messages"): the one implementation,
 * imported by the engine's warnings (src/engine/sensitivity.ts) and by the screens that say the same distances (the
 * intake's stability sheet), so a banner and a sheet never write one span two ways (D24). Pure and DOM-safe.
 */
import type { SensitivityFact } from '../types'

/** §1.4.8 the no-break space (U+00A0) between each figure and its unit, so that "4 min" never breaks across lines. */
const NBSP = ' '

/**
 * §1.4.8 `span(ms)`: whole seconds (truncated) as "{h} h {m} min {r} s", zero parts omitted, or "under 1 s"; each
 * figure is joined to its unit by a no-break space, the parts by an ordinary space. A distance: the sign is dropped.
 */
export function spanText(ms: number): string {
  const s = Math.floor(Math.abs(ms) / 1000)
  if (s === 0) return `under 1${NBSP}s`
  const h = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  const r = s % 60
  return [h > 0 ? `${h}${NBSP}h` : '', m > 0 ? `${m}${NBSP}min` : '', r > 0 ? `${r}${NBSP}s` : ''].filter((p) => p !== '').join(' ')
}

/**
 * §1.4.8 `U`: the birth-time uncertainty as the intake's accuracy chips say it, in whole minutes ("60 min", never
 * "1 h"); a setting that is not a whole number of minutes is written as a span ("1 min 30 s", "45 s"). No sign: the
 * caller writes "±".
 */
export function uncertaintySpanText(uSec: number): string {
  return uSec > 0 && uSec % 60 === 0 ? `${uSec / 60}${NBSP}min` : spanText(1000 * uSec)
}

/**
 * §1.4.3 "Margins": a fact's nearest edge inside the window `[−U, +U]` (the before-edge counts when `prevMs > −U`, the
 * after-edge when `nextMs ≤ U`; a tie goes to the before-edge), or null when neither is in the window. `marginMs` is
 * the distance, `0 − prevMs` before (never −0).
 */
export function nearestEdge(fact: Pick<SensitivityFact, 'prevMs' | 'nextMs'>, uMs: number): { marginMs: number; side: 'before' | 'after' } | null {
  const before = fact.prevMs !== null && fact.prevMs > -uMs ? 0 - fact.prevMs : null
  const after = fact.nextMs !== null && fact.nextMs <= uMs ? fact.nextMs : null
  if (before !== null && (after === null || before <= after)) return { marginMs: before, side: 'before' }
  if (after !== null) return { marginMs: after, side: 'after' }
  return null
}
