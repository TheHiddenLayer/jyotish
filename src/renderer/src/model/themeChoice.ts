/**
 * Theme choice to applied theme, without the DOM (plan-final W0-U1a, docs/spec/redesign/U1.md §5). theme.ts adds the
 * document, the OS appearance query and the React hook; this half is what the main process query, the settings enum
 * and the tests share (tsconfig.node.json, which type-checks test/**, has no DOM library).
 */
import type { DisplaySettings } from '@shared/types'
import type { Scheme } from './tokens'

export type ThemeChoice = DisplaySettings['theme']

/** What a theme choice resolves to on this machine right now. */
export interface AppliedTheme {
  readonly scheme: Scheme
  /** `more` forces the high-contrast overrides; `system` leaves them to `prefers-contrast`. */
  readonly contrast: 'more' | 'system'
}

/** Accepted `?theme=` values: the settings enum, plus the resolved `light` / `dark` the main process may pass. */
const QUERY_THEMES: Readonly<Record<string, ThemeChoice>> = {
  system: 'system',
  light: 'parchment-light',
  dark: 'parchment-dark',
  'parchment-light': 'parchment-light',
  'parchment-dark': 'parchment-dark',
  'hc-light': 'hc-light',
  'hc-dark': 'hc-dark',
}

/** The theme named by a `?theme=` query string; anything missing or unknown is `system`. */
export function themeFromQuery(search: string): ThemeChoice {
  const v = new URLSearchParams(search).get('theme')
  return (v !== null && Object.hasOwn(QUERY_THEMES, v) ? QUERY_THEMES[v] : undefined) ?? 'system'
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): AppliedTheme {
  switch (choice) {
    case 'parchment-light':
      return { scheme: 'light', contrast: 'system' }
    case 'parchment-dark':
      return { scheme: 'dark', contrast: 'system' }
    case 'hc-light':
      return { scheme: 'light', contrast: 'more' }
    case 'hc-dark':
      return { scheme: 'dark', contrast: 'more' }
    case 'system':
      return { scheme: systemDark ? 'dark' : 'light', contrast: 'system' }
  }
}

/** The part of <html> a theme writes: its dataset (an HTMLElement is one). */
export interface ThemeRoot {
  readonly dataset: Record<string, string | undefined>
}

/**
 * Write a theme onto a root: `data-theme`, `data-contrast="more"` only for the High contrast themes, and
 * `data-reduced-motion` only when the a11y setting overrides the OS (`reducedMotion` null follows the OS).
 */
export function writeTheme(root: ThemeRoot, t: AppliedTheme, reducedMotion: boolean | null): void {
  root.dataset['theme'] = t.scheme
  if (t.contrast === 'more') root.dataset['contrast'] = 'more'
  else delete root.dataset['contrast']
  if (reducedMotion === null) delete root.dataset['reducedMotion']
  else root.dataset['reducedMotion'] = reducedMotion ? 'true' : 'false'
}
