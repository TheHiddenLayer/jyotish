/**
 * Theme application (display §11): writes the token table of model/tokens.ts into CSS custom properties on <html>.
 * `system` follows prefers-color-scheme (parchment-light / parchment-dark).
 */
import { useEffect, useState } from 'react'
import type { DisplaySettings } from '@shared/types'
import { TOKEN_NAMES, cssVarName, palette, type PaletteName } from './model/tokens'

function prefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

export function resolvePalette(theme: DisplaySettings['theme'], systemDark: boolean): PaletteName {
  if (theme === 'system') return systemDark ? 'parchment-dark' : 'parchment-light'
  return theme
}

export function useTheme(d: DisplaySettings): PaletteName {
  const [dark, setDark] = useState(prefersDark)
  const [sysReduced, setSysReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const mr = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const a = (): void => setDark(mq?.matches === true)
    const b = (): void => setSysReduced(mr?.matches === true)
    mq?.addEventListener('change', a)
    mr?.addEventListener('change', b)
    return () => {
      mq?.removeEventListener('change', a)
      mr?.removeEventListener('change', b)
    }
  }, [])
  const name = resolvePalette(d.theme, dark)
  const reduced = d.a11y.reducedMotion === 'on' || (d.a11y.reducedMotion === 'system' && sysReduced)
  useEffect(() => {
    const root = document.documentElement
    const p = palette(name)
    for (const t of TOKEN_NAMES) root.style.setProperty(cssVarName(t), p[t])
    root.dataset['theme'] = name
    root.dataset['dark'] = name.endsWith('dark') ? 'true' : 'false'
    root.dataset['reducedMotion'] = reduced ? 'true' : 'false'
    root.style.colorScheme = name.endsWith('dark') ? 'dark' : 'light'
  }, [name, reduced])
  return name
}
