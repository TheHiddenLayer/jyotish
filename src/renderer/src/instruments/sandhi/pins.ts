/**
 * The Sandhi Ladder's pins of each chart tab (docs/spec/redesign/IN-sandhi.md §2a, §4): at most three trial offsets, the
 * oldest going first. The card's `P` and the inspector's Pin write one list; it is kept while the tab's Sandhi state is
 * open (a view switch keeps it) and cleared when the state closes.
 */
import { useSyncExternalStore } from 'react'
import { offsetSec } from './model'

/** At most this many pins (T1-06): a fourth takes the first one's place. */
export const MAX_PINS = 3

const NONE: readonly number[] = Object.freeze([])
const byTab = new Map<string, readonly number[]>()
const listeners = new Set<() => void>()

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

function emit(): void {
  for (const l of [...listeners]) l()
}

/** A tab's pins, in the order they were set. */
export function pinsOf(tabId: string): readonly number[] {
  return byTab.get(tabId) ?? NONE
}

export function usePins(tabId: string): readonly number[] {
  return useSyncExternalStore(subscribe, () => pinsOf(tabId), () => pinsOf(tabId))
}

/**
 * Pins a trial offset (one already pinned stays where it is) and returns the words that say what was done, in Latin
 * digits (the caller writes them in the display's numerals): `Pin P2 +4:12`, `P1 +4:12 is pinned already`, a fourth
 * `Pin P3 +4:12 (at most 3 pins: the first one goes)`.
 */
export function pinAt(tabId: string, ms: number): string {
  const pins = pinsOf(tabId)
  const had = pins.includes(ms)
  const next = had ? pins : [...pins, ms].slice(-MAX_PINS)
  if (!had) {
    byTab.set(tabId, next)
    emit()
  }
  const tag = `P${next.indexOf(ms) + 1} ${offsetSec(ms)}`
  return had ? `${tag} is pinned already` : pins.length === MAX_PINS ? `Pin ${tag} (at most ${MAX_PINS} pins: the first one goes)` : `Pin ${tag}`
}

/** Clears a tab's pins (the Sandhi state's close). */
export function clearPins(tabId: string): void {
  if (byTab.delete(tabId)) emit()
}
