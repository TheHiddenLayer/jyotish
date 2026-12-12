/**
 * Opening the Overview's Sandhi state (docs/spec/redesign/IN-sandhi.md §2): the one opener of its entries (⌘K
 * `Birth-time sensitivity`, the intake Sensitivity strip's `Expand`). It sets the tab's bus key and asks the card to
 * take the focus: the card takes the request once it is drawn (`useFocusRequest`), whether the opener mounted it or
 * found it open, and a remount (a view switch back) asks nothing.
 */
import { useLayoutEffect, useSyncExternalStore } from 'react'
import { setOpen } from '../kit/bus'

/** The bus key of the Overview's Sandhi state (IK §10 `open`). */
export const SANDHI_OPEN = 'sandhi'

const focusWanted = new Set<string>()
let asked = 0
const listeners = new Set<() => void>()

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Opens the Sandhi state of a chart tab and asks its card for the focus. */
export function openSandhiState(tabId: string): void {
  focusWanted.add(tabId)
  asked += 1
  for (const l of [...listeners]) l()
  setOpen(tabId, SANDHI_OPEN, true)
}

/**
 * The card's side of a focus request: after each render while the tab's request stands, `focus` is tried (it says
 * whether it took the focus), and the request is taken once it has. A request made while the card is drawn renders it
 * again, so an opener that finds the card open still moves the focus into it.
 */
export function useFocusRequest(tabId: string, focus: () => boolean): void {
  useSyncExternalStore(subscribe, () => asked)
  useLayoutEffect(() => {
    if (focusWanted.has(tabId) && focus()) focusWanted.delete(tabId)
  })
}
