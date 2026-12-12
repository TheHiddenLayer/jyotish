/**
 * Theme application (DESIGN.md §2.1, plan-final W0-U1a). The colour values live in styles/tokens.css as
 * `light-dark(<light>, <dark>)` pairs; a theme is therefore only three attributes on <html>:
 *
 * - `data-theme="light" | "dark"`: tokens.css sets `color-scheme` from it, which picks every pair, and base.css paints
 *   the canvas only once it is set. Before it (the frames Chromium may paint before this deferred module script runs)
 *   the page is transparent, so the window's own background shows: main sets it from the saved theme (D25).
 * - `data-contrast="more"` for the High contrast themes (the same overrides `@media (prefers-contrast: more)` applies).
 * - `data-reduced-motion="true" | "false"` when the a11y setting overrides the OS; absent means "follow the OS".
 *
 * Boot order: main.tsx calls `bootTheme()` synchronously, before React renders, from the `?theme=` query the main
 * process puts on the window URL (the saved `display.theme`; `system` resolves here through `prefers-color-scheme`).
 * Settings changes afterwards apply in a layout effect, before the browser paints the frame. Theme changes are instant
 * (no transition, plan §0). e2e steps/theme-boot.mjs records every frame of a reload and a cold start to hold this.
 *
 * The DOM-free half (query parsing, resolution, writing the attributes onto a dataset) is model/themeChoice.ts.
 */
import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { DisplaySettings } from '@shared/types'
import { resolveTheme, themeFromQuery, writeTheme, type AppliedTheme, type ThemeRoot } from './model/themeChoice'

/** Write a theme onto <html>. `reducedMotion` null follows the OS (`prefers-reduced-motion`). */
export function applyTheme(t: AppliedTheme, reducedMotion: boolean | null = null, root: ThemeRoot = document.documentElement): void {
  writeTheme(root, t, reducedMotion)
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.(DARK_QUERY).matches === true
}

/** Synchronous first application, called by main.tsx before the first React render. */
export function bootTheme(): AppliedTheme {
  const t = resolveTheme(themeFromQuery(window.location.search), systemPrefersDark())
  applyTheme(t)
  return t
}

function subscribeDark(onChange: () => void): () => void {
  const mq = window.matchMedia?.(DARK_QUERY)
  mq?.addEventListener('change', onChange)
  return () => mq?.removeEventListener('change', onChange)
}

/** Keep <html> in step with the display settings and, for `system`, with the OS appearance. */
export function useTheme(d: DisplaySettings): AppliedTheme {
  const systemDark = useSyncExternalStore(subscribeDark, systemPrefersDark, () => false)
  const t = resolveTheme(d.theme, systemDark)
  const reduced = d.a11y.reducedMotion === 'system' ? null : d.a11y.reducedMotion === 'on'
  const { scheme, contrast } = t
  useLayoutEffect(() => applyTheme({ scheme, contrast }, reduced), [scheme, contrast, reduced])
  return t
}
