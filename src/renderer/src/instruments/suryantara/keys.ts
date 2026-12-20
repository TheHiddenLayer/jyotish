/**
 * The Sūryāntara Dial's element keys (INSTRUMENTS T1-10 Interaction and keys; docs/spec/redesign/IN-suryantara.md §5):
 * one Tab stop over the dialled grahas whose series has landed, outer track to inner. ↑ / ↓ move the cursor (clamped),
 * Home / End to the outermost and innermost; Enter and Space set the focus object (the tab's selection); in Transit
 * mode only, ← / → move the time bar's instant one day and N returns it to now (a plain key, gated by D29; §9 delta
 * 32). Space acts on the focused graha only, so it is not gated; with no graha focused (the dial's host, §9 delta 65)
 * Enter and Space are not the dial's.
 */
import type { InstrumentKey } from '../kit/keys'
import type { Dialled } from './model'

export interface DialKeyContext {
  /** The landed grahas, outer to inner. */
  order: readonly Dialled[]
  at: Dialled | null
  move: (p: Dialled) => void
  /** Enter and Space: the focused graha's selection; null where no graha is focused (the host). */
  select: (() => void) | null
  /** Transit only: the instant ± days. */
  step: ((days: number) => void) | null
  /** Transit only: the instant back to now. */
  now: (() => void) | null
}

/** The graha a key moves the cursor to, or null (another key, or nothing landed). */
export function moveGraha(key: string, order: readonly Dialled[], at: Dialled | null): Dialled | null {
  if (order.length === 0) return null
  const i = at === null ? -1 : order.indexOf(at)
  switch (key) {
    case 'ArrowUp':
      return order[Math.max(0, i - 1)] ?? null
    case 'ArrowDown':
      return order[Math.min(order.length - 1, i + 1)] ?? null
    case 'Home':
      return order[0] ?? null
    case 'End':
      return order[order.length - 1] ?? null
    default:
      return null
  }
}

/**
 * The graha whose target focus comes back to after a change of instant (§9 deltas 51, 94): the tab's reference, while
 * its graha is drawn or pending (focus waits for it, resting on the host), else the cursor; a reference whose series
 * failed for good (`refFailed`) is passed over.
 */
export function focusOwn(ref: Dialled | null, cursor: Dialled | null, refFailed: boolean): Dialled | null {
  return ref !== null && !refFailed ? ref : cursor
}

export function dialKeys(c: DialKeyContext): InstrumentKey[] {
  const out: InstrumentKey[] = ['ArrowUp', 'ArrowDown', 'Home', 'End'].map((k) => ({
    keys: [k],
    run: () => {
      const to = moveGraha(k, c.order, c.at)
      if (to) c.move(to)
    },
  }))
  if (c.select) out.push({ keys: ['Enter'], run: c.select }, { keys: [' '], gated: false, run: c.select })
  if (c.step) {
    const step = c.step
    out.push({ keys: ['ArrowLeft'], run: () => step(-1) }, { keys: ['ArrowRight'], run: () => step(1) })
  }
  if (c.now) out.push({ keys: ['n', 'N'], run: c.now })
  return out
}
