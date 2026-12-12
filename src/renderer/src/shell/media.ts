/**
 * The shell's window tiers that are not widths of the design (DESIGN §2.3 designs 1280 CSS px and up at 720 px and
 * more of height; these are the zoomed-in windows below them), as media queries read by the shell and by shell.css.
 */
import { useSyncExternalStore } from 'react'

/** Below 1280 CSS px (a zoomed-in window) the inspector is a drawer. */
export const NARROW_QUERY = '(max-width: 1279px)'

/**
 * A short window (under 600 CSS px high: the app zoomed in; 150 % of an 800 px window is 533): the chart header
 * (identity row, warning banner, view bar) is the first thing in the content region and scrolls with it, so only the
 * toolbar, the time bar and the status bar stay pinned and the content keeps at least half the window (at 200 % of a
 * 1280 × 800 window the pinned header had left the content 20 of 400 px, INT-R q1). The banner shows one line there,
 * the rest behind its disclosure. The minimum window (720 px) is never short at 100 %. shell.css repeats the figure in
 * `@media (max-height: 600px)`.
 */
export const SHORT_QUERY = '(max-height: 600px)'

/** Whether `query` matches now, re-rendering when that changes. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (fn) => {
      const m = matchMedia(query)
      m.addEventListener('change', fn)
      return () => m.removeEventListener('change', fn)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}
