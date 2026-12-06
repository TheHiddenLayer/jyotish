/**
 * Visual tokens (display §11.1) and the WCAG 2.x contrast formula (§11.4). The CSS custom properties in
 * styles.css are generated from this table at runtime (theme.ts), so the tested values are the rendered values.
 */

export type PaletteName = 'parchment-light' | 'parchment-dark' | 'hc-light' | 'hc-dark'

export const TOKEN_NAMES = [
  'bg', 'surface', 'ink', 'inkMuted', 'line', 'accent', 'signNum', 'exalt', 'debil', 'retro', 'combust', 'select', 'transit', 'hl', 'lagnaFill',
] as const
export type TokenName = (typeof TOKEN_NAMES)[number]

/** Tokens rendered as text (checked at 4.5:1; hc palettes at 7:1 against bg and surface). */
export const TEXT_TOKENS: readonly TokenName[] = ['ink', 'inkMuted', 'line', 'accent', 'signNum', 'exalt', 'debil', 'retro', 'combust', 'select', 'transit']

/** display §11.1. `lagnaFill` for parchment palettes is `hl` at 50% (blended over bg here, as in the §11.4 review). */
const RAW: Record<PaletteName, Record<Exclude<TokenName, 'lagnaFill'>, string> & { lagnaFill: string | null }> = {
  'parchment-light': {
    bg: '#F6EFDF', surface: '#FFFAF0', ink: '#2A1F14', inkMuted: '#5A4632', line: '#6E5638', accent: '#8C2F0E', signNum: '#7A4A12',
    exalt: '#1A5F28', debil: '#A3201B', retro: '#6A2C91', combust: '#754B00', select: '#1B4F9C', transit: '#0F6A73', hl: '#F5E4C0', lagnaFill: null,
  },
  'parchment-dark': {
    bg: '#17130E', surface: '#221C15', ink: '#F2E8D5', inkMuted: '#CDBB9C', line: '#B39C78', accent: '#F3A15F', signNum: '#E7B970',
    exalt: '#7FD08F', debil: '#FF8A80', retro: '#D3A6F5', combust: '#F2C14E', select: '#8DB8FF', transit: '#6FD3DC', hl: '#3A2E1C', lagnaFill: null,
  },
  'hc-light': {
    bg: '#FFFFFF', surface: '#FFFFFF', ink: '#000000', inkMuted: '#1A1A1A', line: '#000000', accent: '#7A0000', signNum: '#000000',
    exalt: '#004D00', debil: '#8B0000', retro: '#3D0066', combust: '#4D3300', select: '#0033A0', transit: '#00494F', hl: '#FFE9A8', lagnaFill: '#FFF4CC',
  },
  'hc-dark': {
    bg: '#000000', surface: '#000000', ink: '#FFFFFF', inkMuted: '#E6E6E6', line: '#FFFFFF', accent: '#FFB070', signNum: '#FFFFFF',
    exalt: '#8CFF9E', debil: '#FF9C94', retro: '#E2C2FF', combust: '#FFD966', select: '#A8CCFF', transit: '#8CF2FA', hl: '#3D3000', lagnaFill: '#262000',
  },
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) throw new RangeError(`bad colour ${hex}`)
  return [parseInt(m[1] as string, 16), parseInt(m[2] as string, 16), parseInt(m[3] as string, 16)]
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const h = (n: number): string => Math.round(n).toString(16).padStart(2, '0').toUpperCase()
  return `#${h(r)}${h(g)}${h(b)}`
}

/** Blend `top` at `alpha` over `bottom` (sRGB, straight alpha). */
export function blend(top: string, bottom: string, alpha: number): string {
  const t = hexToRgb(top)
  const b = hexToRgb(bottom)
  return rgbToHex([t[0] * alpha + b[0] * (1 - alpha), t[1] * alpha + b[1] * (1 - alpha), t[2] * alpha + b[2] * (1 - alpha)])
}

export function palette(name: PaletteName): Record<TokenName, string> {
  const r = RAW[name]
  return { ...r, lagnaFill: r.lagnaFill ?? blend(r.hl, r.bg, 0.5) }
}

export const PALETTE_NAMES: readonly PaletteName[] = ['parchment-light', 'parchment-dark', 'hc-light', 'hc-dark']

/** WCAG 2.x relative luminance (display §11.4 formula). */
export function relativeLuminance(hex: string): number {
  const lin = (c: number): number => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

/** Kebab-case CSS custom property name, e.g. `--c-sign-num`. */
export function cssVarName(t: TokenName): string {
  return `--c-${t.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`
}
