/**
 * display §11.4: every text token ≥ 4.5:1 against bg, surface, hl and lagnaFill (all palettes), and ≥ 7:1 against
 * bg and surface for the high-contrast palettes. Plus the published ratio vectors.
 */
import { describe, expect, it } from 'vitest'
import { PALETTE_NAMES, TEXT_TOKENS, contrastRatio, cssVarName, palette } from '../../src/renderer/src/model/tokens'

describe('contrast (display §11.4)', () => {
  for (const name of PALETTE_NAMES) {
    const p = palette(name)
    for (const t of TEXT_TOKENS) {
      it(`${name} ${t} ≥ 4.5 vs bg/surface/hl/lagnaFill`, () => {
        for (const bg of [p.bg, p.surface, p.hl, p.lagnaFill]) expect(contrastRatio(p[t], bg)).toBeGreaterThanOrEqual(4.5)
      })
      if (name.startsWith('hc')) {
        it(`${name} ${t} ≥ 7 vs bg/surface`, () => {
          expect(contrastRatio(p[t], p.bg)).toBeGreaterThanOrEqual(7)
          expect(contrastRatio(p[t], p.surface)).toBeGreaterThanOrEqual(7)
        })
      }
    }
  }
  it.each([
    ['parchment-light', 'ink', 14.05, 15.47, 12.83],
    ['parchment-light', 'transit', 5.51, 6.06, 5.03],
    ['parchment-dark', 'debil', 8.1, 7.39, 5.79],
    ['hc-dark', 'debil', 10.44, 10.44, 6.44],
  ] as const)('%s %s = %f / %f / %f', (name, t, vBg, vSurf, vHl) => {
    const p = palette(name)
    expect(contrastRatio(p[t], p.bg)).toBeCloseTo(vBg, 1)
    expect(contrastRatio(p[t], p.surface)).toBeCloseTo(vSurf, 1)
    expect(contrastRatio(p[t], p.hl)).toBeCloseTo(vHl, 1)
  })
  it('parchment-light lagnaFill minimum (transit) is 5.29', () => {
    const p = palette('parchment-light')
    expect(contrastRatio(p.transit, p.lagnaFill)).toBeCloseTo(5.29, 1)
  })
  it('CSS variable names', () => {
    expect(cssVarName('inkMuted')).toBe('--c-ink-muted')
    expect(cssVarName('lagnaFill')).toBe('--c-lagna-fill')
  })
})
