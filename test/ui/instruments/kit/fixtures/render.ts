/**
 * React's client renderer on the fake document (./fakeDom.ts), for the kit's unit tests that mount components and
 * read what a render wrote: every render, update and unmount inside `act`, so effects and layout effects have run when
 * it returns.
 */
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Dom } from './fakeDom'

export interface Rendered {
  render: (node: ReactNode) => void
  unmount: () => void
}

export function renderInto(dom: Dom): Rendered {
  const root = createRoot(dom.container)
  return {
    render: (node) => {
      act(() => root.render(node))
    },
    unmount: () => {
      act(() => root.unmount())
    },
  }
}

/** Runs `fn` inside `act` and flushes what it set (a state update, a timer, a frame), synchronously. */
export function actNow(fn: () => unknown): void {
  act(() => {
    fn()
  })
}

/** Runs `fn` inside an async `act` (a promise's settling), so what it sets is rendered. */
export async function acted(fn: () => unknown): Promise<void> {
  await act(async () => {
    await fn()
  })
}
