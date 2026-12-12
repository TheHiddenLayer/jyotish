/**
 * Design tokens ("Observatory", docs/plan/DESIGN.md §2): the single TypeScript mirror of `styles/tokens.css`.
 *
 * - CSS is the delivery: every colour token is one `--name: light-dark(<light>, <dark>)` declaration in tokens.css, so
 *   the scheme that `color-scheme` selects (theme.ts sets it from settings or the `?theme=` query) picks the value.
 * - This module holds the same values for the few places that need them outside CSS (canvas/SVG measurement, tests)
 *   and the colour maths the token tests use (WCAG 2.x contrast, sRGB compositing, OKLCH, ΔE76).
 * - test/ui/tokens.test.ts checks that tokens.css and this table agree, value for value, in both schemes.
 *
 * Values are copied from the reference prototype (docs/plan/design/prototype/jyotish.css), which wins over DESIGN.md
 * prose where they differ. The data-ink ramp and its `--ink-on-N` text tokens are plan-final D27.
 */

export type Scheme = 'light' | 'dark'
export const SCHEMES: readonly Scheme[] = ['light', 'dark']

/** A value per scheme. */
export interface Pair {
  readonly light: string
  readonly dark: string
}

/** DESIGN.md §2.1 colour tokens, in jyotish.css order. Keys are the CSS custom property names without `--`. */
export const COLOR: Readonly<Record<string, Pair>> = {
  'bg-void': { light: '#E8EBF1', dark: '#05070C' },
  'bg-canvas': { light: '#F2F4F8', dark: '#080B12' },
  'bg-surface': { light: '#FFFFFF', dark: '#0C1019' },
  'bg-raised': { light: '#F7F8FB', dark: '#121827' },
  'bg-sunken': { light: '#F3F5F8', dark: '#070910' },
  'bg-overlay': { light: '#FFFFFF', dark: '#141A28' },
  'bg-hover': { light: 'rgba(18, 23, 34, .045)', dark: 'rgba(230, 236, 248, .055)' },
  'bg-active': { light: 'rgba(18, 23, 34, .08)', dark: 'rgba(230, 236, 248, .09)' },
  'line-faint': { light: '#EEF0F4', dark: '#131926' },
  line: { light: '#E1E5EC', dark: '#1C2331' },
  'line-strong': { light: '#CBD1DC', dark: '#2A3346' },
  'line-control': { light: '#7D879C', dark: '#5B6884' },
  'text-1': { light: '#121722', dark: '#E6EAF2' },
  'text-2': { light: '#434D61', dark: '#A9B3C7' },
  'text-3': { light: '#5A6478', dark: '#8590A6' },
  'text-4': { light: '#A9B0BE', dark: '#4E586D' },
  accent: { light: '#0A64D8', dark: '#6CB6FF' },
  'accent-hi': { light: '#0956BB', dark: '#93C9FF' },
  'accent-ink': { light: '#FFFFFF', dark: '#03101F' },
  'accent-wash': { light: 'rgba(10, 100, 216, .09)', dark: 'rgba(108, 182, 255, .13)' },
  'accent-wash-2': { light: 'rgba(10, 100, 216, .045)', dark: 'rgba(108, 182, 255, .065)' },
  'accent-line': { light: 'rgba(10, 100, 216, .6)', dark: 'rgba(108, 182, 255, .6)' },
  lagna: { light: '#A84D0A', dark: '#F3A35C' },
  'lagna-wash': { light: 'rgba(168, 77, 10, .08)', dark: 'rgba(243, 163, 92, .12)' },
  positive: { light: '#13794F', dark: '#52D19C' },
  negative: { light: '#B42318', dark: '#FF8577' },
  caution: { light: '#6E6400', dark: '#E2CF63' },
  'caution-wash': { light: 'oklch(0.975 0.028 100)', dark: 'oklch(0.262 0.042 100)' },
  'night-band': { light: '#D3D9E3', dark: '#05070C' },
  'chart-fill': { light: '#FFFFFF', dark: '#0B0F18' },
  'chart-frame': { light: '#3B4558', dark: '#8D9AB5' },
  'chart-line': { light: '#848FA5', dark: '#56647F' },
  'chart-num': { light: '#5E687C', dark: '#8290A8' },
  hatch: { light: 'rgba(70, 82, 104, .40)', dark: 'rgba(164, 174, 195, .44)' },
  'seg-a': { light: '#EEF1F6', dark: '#111726' },
  'seg-b': { light: '#F7F8FB', dark: '#0D121D' },
  scrim: { light: 'rgba(214, 219, 230, .72)', dark: 'rgba(2, 4, 9, .72)' },
  'palette-bg': { light: 'rgba(255, 255, 255, .96)', dark: 'rgba(20, 26, 40, .94)' },
  'dial-fill': { light: '#E9EDF3', dark: '#0A0E17' },
  'moon-unlit': { light: '#C5CCD8', dark: '#0A0E17' },
  'moon-lit': { light: '#FFFFFF', dark: '#EEF1F6' },
  'moon-rim': { light: '#8590A6', dark: 'rgba(143, 163, 200, .28)' },
  // Instrument colour (INSTRUMENTS §1.13 A3–A5; docs/spec/redesign/IK.md §12)
  'link-solid': { light: '#434D61', dark: '#A9B3C7' },
  'link-tint': { light: '#B9C2D2', dark: '#3A4560' },
  'strata-fill': { light: '#DDE3EC', dark: '#1A2234' },
}

/** DESIGN.md §2.3 elevation (box-shadow lists; never animated). Light e1 is a hairline in `--line`. */
export const ELEVATION: Readonly<Record<'e1' | 'e2' | 'e3' | 'e4', Pair>> = {
  e1: { light: '0 0 0 1px var(--line)', dark: 'inset 0 1px 0 rgba(255, 255, 255, .03)' },
  e2: {
    light: '0 0 0 1px rgba(20, 24, 36, .08), 0 1px 2px rgba(20, 24, 36, .06), 0 2px 8px rgba(20, 24, 36, .06)',
    dark: 'inset 0 1px 0 rgba(255, 255, 255, .04), 0 0 0 1px rgba(255, 255, 255, .06), 0 2px 8px rgba(0, 0, 0, .4)',
  },
  e3: {
    light: '0 0 0 1px rgba(20, 24, 36, .08), 0 4px 12px rgba(20, 24, 36, .08), 0 12px 32px rgba(20, 24, 36, .10)',
    dark: 'inset 0 1px 0 rgba(255, 255, 255, .05), 0 0 0 1px rgba(255, 255, 255, .08), 0 12px 32px rgba(0, 0, 0, .5)',
  },
  e4: {
    light: '0 0 0 1px rgba(20, 24, 36, .08), 0 8px 24px rgba(20, 24, 36, .12), 0 24px 64px rgba(20, 24, 36, .16)',
    dark: 'inset 0 1px 0 rgba(255, 255, 255, .06), 0 0 0 1px rgba(255, 255, 255, .09), 0 12px 32px rgba(0, 0, 0, .5), 0 24px 64px rgba(0, 0, 0, .6)',
  },
}

/**
 * High contrast: `@media (prefers-contrast: more)` and the High contrast themes (`data-contrast='more'`) apply the same
 * overrides. DESIGN.md §2.1 (last paragraph) gives four: text-3 → text-2, chart-line → chart-frame, line → line-strong
 * and accent-wash → 12 % accent. DESIGN gives no other HC values, so plan-redesign §1.2's requirement still stands:
 * every text token reaches 7:1 on every background it can sit on (state washes composited over every opaque
 * background), checked in tokens.test.ts. The values below were found by lowering (light) or raising (dark) each
 * token's OKLCH lightness at its own hue until it reached 7.3:1 against the worst background (accent-wash over
 * `--bg-void` light, over `--bg-overlay` dark), so every hue keeps its meaning and the lagna stays far from the
 * accent (ΔE76 84.6 light, 87.3 dark). Backgrounds are unchanged: `--bg-canvas` is also the window background the
 * main process paints before the first frame (src/shared/theme/canvas.ts).
 */
/** HC overrides that point at another token (`--name: var(--target)`), applied after the values below. */
export const CONTRAST_MORE_REF: Readonly<Record<string, string>> = {
  'text-3': 'text-2',
  'chart-line': 'chart-frame',
  line: 'line-strong',
  'chart-num': 'text-2',
  'chart-frame': 'text-1',
  'accent-line': 'accent',
  // INSTRUMENTS §1.13 A4: the aspects tier's fill steps up to the solid tier's ink (IK.md §11)
  'link-tint': 'link-solid',
}
/** HC overrides with their own values, `light-dark()` pairs like every other colour token. */
export const CONTRAST_MORE_COLOR: Readonly<Record<string, Pair>> = {
  'text-1': { light: '#000000', dark: '#FFFFFF' },
  'text-2': { light: '#232C3F', dark: '#CDD8EC' },
  accent: { light: '#003A87', dark: '#87C3FF' },
  'accent-hi': { light: '#003071', dark: '#A4D2FF' },
  'accent-ink': { light: '#FFFFFF', dark: '#000000' },
  lagna: { light: '#682C00', dark: '#FCAC65' },
  positive: { light: '#00472C', dark: '#55D49E' },
  negative: { light: '#820200', dark: '#FFA79B' },
  caution: { light: '#453E00', dark: '#E2CF63' },
  'line-faint': { light: '#CBD1DC', dark: '#2A3346' },
  'line-strong': { light: '#6C727B', dark: '#737D93' },
  'line-control': { light: '#4F596C', dark: '#8C9AB8' },
}
/** HC `--accent-wash`: `color-mix(in srgb, var(--accent) 12%, transparent)`. */
export const CONTRAST_MORE_ACCENT_WASH = 0.12

/**
 * Tokens an instrument drawing sets for itself at every contrast (`.inst-svg`, styles/instruments.css; IK.md §12): the
 * 45° hatch is 1 px strokes, which DESIGN's --hatch (a 40 % ink, 1.95:1 light on --chart-fill) does not carry to 3:1,
 * so inside an instrument it is the figure ink, 3:1 or more on every ground the kit draws.
 */
export const INSTRUMENT_REF: Readonly<Record<string, string>> = {
  hatch: 'chart-num',
}

/**
 * Increase Contrast inside an instrument drawing (`.inst-svg`, styles/instruments.css; INSTRUMENTS §1.3 I6, IK.md §11):
 * the faint tokens an instrument strokes or bands with step up there only, so the charts and tables outside keep
 * DESIGN's overrides. (The hatch needs no step: INSTRUMENT_REF's ink is raised by DESIGN's own override.)
 */
export const INSTRUMENT_CONTRAST_MORE_REF: Readonly<Record<string, string>> = {
  'line-faint': 'chart-frame',
  'seg-b': 'seg-a',
}
/** The caution wash inside an instrument under Increase Contrast: `--caution` at this share over `--chart-fill`. */
export const INSTRUMENT_CONTRAST_MORE_CAUTION_WASH = 0.18

/** A colour token as an instrument drawing resolves it (its own tokens, `colorIn`, then the `.inst-svg` steps under Increase Contrast). */
export function instrumentColorIn(name: string, scheme: Scheme, more: boolean): string {
  const own = INSTRUMENT_REF[name]
  if (own) return colorIn(own, scheme, more)
  if (!more) return color(name, scheme)
  if (name === 'caution-wash') return blend(colorIn('caution', scheme, true), colorIn('chart-fill', scheme, true), INSTRUMENT_CONTRAST_MORE_CAUTION_WASH)
  const ref = INSTRUMENT_CONTRAST_MORE_REF[name]
  return ref ? colorIn(ref, scheme, true) : colorIn(name, scheme, true)
}

/**
 * HC text on ramp step n: pure black or pure white, whichever contrasts more with the (unchanged) ramp fill. 7:1 is
 * out of reach on the middle steps for any colour: a fill of relative luminance L caps text at
 * max(1.05 / (L + .05), (L + .05) / .05), which is under 7 for 0.1 < L < 0.3; D27's 4.5:1 is the floor there.
 */
export function inkOnMore(scheme: Scheme, n: number): '#000000' | '#FFFFFF' {
  const fill = inkStep(scheme, n)
  return contrastRatio('#000000', fill) >= contrastRatio('#FFFFFF', fill) ? '#000000' : '#FFFFFF'
}

/** Every HC override as tokens.css writes it: a `light-dark()` pair, or `var(--ref)` (accent-wash aside). */
export function contrastMoreTokens(): Record<string, Pair | { readonly ref: string }> {
  const out: Record<string, Pair | { readonly ref: string }> = { ...CONTRAST_MORE_COLOR }
  for (let n = 1; n <= INK_ALPHA.length; n++) out[`ink-on-${n}`] = { light: inkOnMore('light', n), dark: inkOnMore('dark', n) }
  for (const [k, ref] of Object.entries(CONTRAST_MORE_REF)) out[k] = { ref }
  return out
}

/** The value of a colour token in a scheme, normal or with the HC overrides; translucent values stay translucent. */
export function colorIn(name: string, scheme: Scheme, more: boolean): string {
  if (!more) return color(name, scheme)
  if (name === 'accent-wash') {
    const [r, g, b] = parseColor(colorIn('accent', scheme, true))
    return `rgba(${r}, ${g}, ${b}, ${CONTRAST_MORE_ACCENT_WASH})`
  }
  const o = contrastMoreTokens()[name]
  if (!o) return color(name, scheme)
  return 'ref' in o ? colorIn(o.ref, scheme, true) : o[scheme]
}

// ---------------------------------------------------------------------------------------------- data-ink ramp (D27)

/** Ramp steps 1–8: `--text-1` at these alphas over `--bg-surface`, stored as opaque composites. Steps 1–5 are fills. */
export const INK_ALPHA = [0.1, 0.18, 0.28, 0.4, 0.52, 0.64, 0.78, 0.9] as const

/** The opaque ramp colour of step n (1-based) in a scheme. */
export function inkStep(scheme: Scheme, n: number): string {
  const a = INK_ALPHA[n - 1]
  if (a === undefined) throw new RangeError(`ink step ${n}`)
  return blend(COLOR['text-1']![scheme], COLOR['bg-surface']![scheme], a)
}

/**
 * D27: the text colour for each ramp step. `--text-1` where it reaches 4.5:1, otherwise `--bg-canvas`, which reaches it
 * on every darker step (checked in tokens.test.ts). The token names the source token; tokens.css carries its value.
 */
export function inkOnSource(scheme: Scheme, n: number): 'text-1' | 'bg-canvas' {
  return contrastRatio(COLOR['text-1']![scheme], inkStep(scheme, n)) >= 4.5 ? 'text-1' : 'bg-canvas'
}

/** Every colour custom property tokens.css defines: §2.1 plus `ink-1`…`ink-8` and `ink-on-1`…`ink-on-8`. */
export function allColorTokens(): Record<string, Pair> {
  const out: Record<string, Pair> = { ...COLOR }
  for (let n = 1; n <= INK_ALPHA.length; n++) {
    out[`ink-${n}`] = { light: inkStep('light', n), dark: inkStep('dark', n) }
    out[`ink-on-${n}`] = { light: COLOR[inkOnSource('light', n)]!.light, dark: COLOR[inkOnSource('dark', n)]!.dark }
  }
  return out
}

/** The value of a colour token in a scheme (ramp tokens included). */
export function color(name: string, scheme: Scheme): string {
  const p = allColorTokens()[name]
  if (!p) throw new RangeError(`unknown colour token ${name}`)
  return p[scheme]
}

/** `var(--name)`, for inline SVG attributes that must follow the theme. */
export function cssVar(name: string): string {
  return `var(--${name})`
}

// ---------------------------------------------------------------------------------------------- type (§2.2)

/** The family stacks; measure.ts and canvas use FONT_UI so fallbacks match the render. */
export const FONT = {
  ui: "Inter, 'Noto Sans Devanagari', system-ui, sans-serif",
  display: "'Source Serif 4', Inter, 'Noto Sans Devanagari', serif",
  deva: "'Noto Sans Devanagari', Inter, sans-serif",
} as const

/** Type scale: font size / line height in px. Weights are 400, 500 and 600 only. */
export const TYPE_SCALE = {
  '2xs': [10, 12],
  xs: [11, 14],
  sm: [12, 16],
  md: [13, 18],
  lg: [15, 20],
  xl: [17, 22],
  '2xl': [20, 26],
  '3xl': [26, 32],
} as const satisfies Record<string, readonly [number, number]>
export const FONT_WEIGHTS = [400, 500, 600] as const

// ---------------------------------------------------------------------------------------------- space, shape, motion (§2.3)

export const SPACE = { 1: 2, 2: 4, 3: 6, 4: 8, 5: 12, 6: 16, 7: 20, 8: 24, 9: 32, 10: 40 } as const
export const RADIUS = { xs: 3, sm: 5, md: 8, lg: 12, xl: 14 } as const
/** DESIGN §2.3 durations, then the instrument verbs (INSTRUMENTS §1.13 A2): SHIFT, MORPH and one DERIVE step. */
export const DURATION_MS = { quick: 80, fast: 120, base: 180, slow: 240, shift: 320, morph: 480, explain: 480 } as const
export const EASING = {
  standard: 'cubic-bezier(.2, 0, 0, 1)',
  enter: 'cubic-bezier(.16, 1, .3, 1)',
  exit: 'cubic-bezier(.4, 0, 1, 1)',
} as const
export const LAYOUT = { 'h-toolbar': 44, 'h-id': 44, 'h-viewbar': 36, 'h-timebar': 48, 'h-status': 24, 'w-inspector': 320 } as const

/**
 * Legacy aliases kept for one release so the per-view sheets keep rendering until their owners restyle them
 * (plan-redesign §1.1; INT deletes them). Old name (without `--`) → the token it now resolves to.
 *
 * `--c-hl` was an opaque tan used for hover, aspect and active fills alike; it now means hover only (`--bg-hover`,
 * as plan-redesign §1.1 maps it), and the sheets that drew selection, aspects, the lagna or vargottama with an old
 * alias name the DESIGN token for that meaning directly (chart.css, views/*.css), so the accent marks only
 * interaction, selection and now (I3).
 */
export const LEGACY_ALIASES: Readonly<Record<string, string>> = {
  'c-bg': 'bg-canvas',
  'c-surface': 'bg-surface',
  'c-ink': 'text-1',
  'c-ink-muted': 'text-2',
  'c-line': 'chart-line',
  'c-accent': 'accent',
  'c-sign-num': 'chart-num',
  'c-exalt': 'positive',
  'c-debil': 'negative',
  'c-retro': 'text-2',
  'c-combust': 'caution',
  'c-select': 'accent',
  'c-transit': 'text-2',
  'c-hl': 'bg-hover',
  'c-lagna-fill': 'lagna-wash',
  'font-head': 'font-display',
  s1: 'sp-2',
  s2: 'sp-4',
  s3: 'sp-5',
  s4: 'sp-6',
  s5: 'sp-8',
  s6: 'sp-9',
}

// ---------------------------------------------------------------------------------------------- colour maths

/** Straight-alpha sRGB, channels 0–255, alpha 0–1. */
export type Rgba = readonly [number, number, number, number]

/** Parse `#RRGGBB`, `#RGB`, `rgb()/rgba()` (comma or space syntax) and `oklch(L C H)`. */
export function parseColor(input: string): Rgba {
  const s = input.trim()
  let m = /^#([0-9a-f]{6})$/i.exec(s)
  if (m) {
    const h = m[1]!
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]
  }
  m = /^#([0-9a-f]{3})$/i.exec(s)
  if (m) {
    const h = m[1]!
    return [parseInt(h[0]! + h[0]!, 16), parseInt(h[1]! + h[1]!, 16), parseInt(h[2]! + h[2]!, 16), 1]
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i.exec(s)
  if (m) {
    const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] === '%' ? 100 : 1)
    return [Number(m[1]), Number(m[2]), Number(m[3]), a]
  }
  m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/i.exec(s)
  if (m) return [...oklchToSrgb(Number(m[1]), Number(m[2]), Number(m[3])), 1]
  throw new RangeError(`unsupported colour ${input}`)
}

function toHex([r, g, b]: readonly number[]): string {
  const h = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0').toUpperCase()
  return `#${h(r!)}${h(g!)}${h(b!)}`
}

/** Composite `top` (which may carry its own alpha, times `alpha`) over an opaque `bottom`; returns `#RRGGBB`. */
export function blend(top: string, bottom: string, alpha = 1): string {
  const t = parseColor(top)
  const b = parseColor(bottom)
  const a = t[3] * alpha
  return toHex([t[0] * a + b[0] * (1 - a), t[1] * a + b[1] * (1 - a), t[2] * a + b[2] * (1 - a)])
}

/** An opaque `#RRGGBB` for any token value: translucent values are composited over `under`. */
export function opaque(value: string, under: string): string {
  return parseColor(value)[3] >= 1 ? toHex(parseColor(value)) : blend(value, under)
}

const lin = (c: number): number => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const gam = (v: number): number => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

/** OKLCH (L 0–1, C, H degrees) → sRGB 0–255 (Björn Ottosson's OKLab matrices), clamped to the gamut. */
export function oklchToSrgb(L: number, C: number, H: number): [number, number, number] {
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [r, g, bl].map((v) => Math.min(255, Math.max(0, gam(v)))) as [number, number, number]
}

/** WCAG 2.x relative luminance of an opaque colour. */
export function relativeLuminance(c: string): number {
  const [r, g, b] = parseColor(c)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG 2.x contrast ratio of two opaque colours. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** CIE L*a*b* (D65) of an opaque sRGB colour. */
export function toLab(c: string): [number, number, number] {
  const [r, g, b] = parseColor(c).slice(0, 3).map(lin) as [number, number, number]
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

/** CIE76 colour difference. */
export function deltaE76(a: string, b: string): number {
  const p = toLab(a)
  const q = toLab(b)
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}
