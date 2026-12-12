/**
 * Design tokens (DESIGN.md §2, plan-final W0-U1a and D27):
 * - styles/tokens.css and model/tokens.ts carry the same values, token for token, in both schemes;
 * - WCAG 2.x contrast for every text / background pair the design uses (text ≥ 4.5:1, non-text ≥ 3:1), under the
 *   normal and the high-contrast overrides, including the D27 `--ink-on-N` tokens and the chart tokens;
 * - the published contrast vectors of DESIGN.md §2.1 where they were measured on the shipped values;
 * - ΔE76(hover, selected) ≥ 5, so the two states never look alike;
 * - theme boot: the `?theme=` query and the settings enum resolve to the right scheme and contrast.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CONTRAST_MORE_ACCENT_WASH,
  CONTRAST_MORE_REF,
  DURATION_MS,
  INSTRUMENT_CONTRAST_MORE_CAUTION_WASH,
  INSTRUMENT_CONTRAST_MORE_REF,
  INSTRUMENT_REF,
  EASING,
  ELEVATION,
  FONT,
  INK_ALPHA,
  LAYOUT,
  LEGACY_ALIASES,
  RADIUS,
  SCHEMES,
  SPACE,
  TYPE_SCALE,
  allColorTokens,
  blend,
  colorIn,
  contrastMoreTokens,
  contrastRatio,
  deltaE76,
  inkOnMore,
  inkOnSource,
  instrumentColorIn,
  oklchToSrgb,
  opaque,
  parseColor,
  type Scheme,
} from '../../src/renderer/src/model/tokens'
import { resolveTheme, themeFromQuery, writeTheme, type ThemeRoot } from '../../src/renderer/src/model/themeChoice'

const STYLES = join(__dirname, '../../src/renderer/src/styles')

// ---------------------------------------------------------------------------------------------- a small CSS reader

interface Rule {
  readonly selector: string
  readonly media: string | null
  readonly decls: ReadonlyMap<string, string>
}

/** Split on a separator at parenthesis depth 0. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    else if (ch === ')') depth--
    if (ch === sep && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((x) => x.trim()).filter(Boolean)
}

/** Qualified rules (with their enclosing @media, if any) of a stylesheet. */
function readRules(css: string): Rule[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: Rule[] = []
  const walk = (text: string, media: string | null): void => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      const semi = text.indexOf(';', i)
      if (open < 0) break
      if (semi >= 0 && semi < open) {
        i = semi + 1 // @import …;
        continue
      }
      const head = text.slice(i, open).trim()
      let depth = 0
      let j = open
      for (; j < text.length; j++) {
        if (text[j] === '{') depth++
        else if (text[j] === '}' && --depth === 0) break
      }
      const body = text.slice(open + 1, j)
      if (head.startsWith('@media')) walk(body, head)
      else {
        const decls = new Map<string, string>()
        for (const d of splitTop(body, ';')) {
          const k = d.indexOf(':')
          decls.set(d.slice(0, k).trim(), d.slice(k + 1).trim().replace(/\s+/g, ' '))
        }
        out.push({ selector: head.replace(/\s+/g, ' '), media, decls })
      }
      i = j + 1
    }
  }
  walk(src, null)
  return out
}

const tokensCss = readRules(readFileSync(join(STYLES, 'tokens.css'), 'utf8'))
const rootRule = tokensCss.find((r) => r.selector === ':root' && r.media === null)
if (!rootRule) throw new Error('tokens.css has no top-level :root rule')
const ROOT = rootRule.decls

const sameColour = (a: string, b: string): boolean => parseColor(a).every((v, i) => Math.abs(v - parseColor(b)[i]!) < 1e-9)
const norm = (s: string): string => s.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim()

// ---------------------------------------------------------------------------------------------- CSS = TS

describe('tokens.css equals model/tokens.ts', () => {
  const ALL = allColorTokens()

  it('declares exactly the colour tokens of tokens.ts, each as light-dark(light, dark)', () => {
    const css = [...ROOT.entries()].filter(([, v]) => v.startsWith('light-dark(')).map(([k]) => k.slice(2))
    expect(css.sort()).toEqual(Object.keys(ALL).sort())
  })

  for (const [name, pair] of Object.entries(allColorTokens())) {
    it(`--${name}`, () => {
      const v = ROOT.get(`--${name}`)
      expect(v, `--${name} missing`).toBeDefined()
      const m = /^light-dark\((.*)\)$/.exec(v!)
      expect(m, `--${name} is not light-dark()`).not.toBeNull()
      const [light, dark] = splitTop(m![1]!, ',')
      expect(sameColour(light!, pair.light), `light ${light} ≠ ${pair.light}`).toBe(true)
      expect(sameColour(dark!, pair.dark), `dark ${dark} ≠ ${pair.dark}`).toBe(true)
    })
  }

  it('elevation: light on :root (no theme yet, and the light theme); dark on [data-theme=dark], and nowhere else', () => {
    const dark = tokensCss.filter((r) => r.decls.has('--e1') && r !== rootRule)
    expect(dark.map((r) => [r.selector, r.media])).toEqual([[":root[data-theme='dark']", null]])
    for (const [k, pair] of Object.entries(ELEVATION)) {
      expect(norm(ROOT.get(`--${k}`) ?? '')).toBe(norm(pair.light))
      expect(norm(dark[0]?.decls.get(`--${k}`) ?? '')).toBe(norm(pair.dark))
    }
  })

  it('data-theme sets color-scheme, which picks the light-dark() side; before it, the root is light (no OS-scheme frame)', () => {
    // `light dark` here would let Chromium paint the OS scheme's canvas before theme.ts runs (U1.md §5).
    expect(ROOT.get('color-scheme')).toBe('light')
    const schemeRules = tokensCss.filter((r) => r.decls.has('color-scheme') && r !== rootRule)
    expect(schemeRules.map((r) => [r.selector, r.media, r.decls.get('color-scheme')])).toEqual(SCHEMES.map((s) => [`:root[data-theme='${s}']`, null, s]))
  })

  it('base.css paints the canvas only once a theme is applied (the window background shows before boot)', () => {
    const base = readRules(readFileSync(join(STYLES, 'base.css'), 'utf8'))
    const painting = base.filter((r) => r.decls.has('background') || r.decls.has('background-color'))
    const ofRoot = painting.filter((r) => r.selector.split(',').some((sel) => /^(html|body|:root)\b/.test(sel.trim())))
    expect(ofRoot.map((r) => [r.selector, r.media, r.decls.get('background')])).toEqual([[':root[data-theme], :root[data-theme] body', null, 'var(--bg-canvas)']])
  })

  it('type, space, radius, motion and layout tokens', () => {
    expect(ROOT.get('--font-ui')).toBe(FONT.ui)
    expect(ROOT.get('--font-display')).toBe(FONT.display)
    expect(ROOT.get('--font-deva')).toBe(FONT.deva)
    for (const [k, [fs, lh]] of Object.entries(TYPE_SCALE)) {
      expect(ROOT.get(`--fs-${k}`)).toBe(`${fs}px`)
      expect(ROOT.get(`--lh-${k}`)).toBe(`${lh}px`)
    }
    for (const [k, v] of Object.entries(SPACE)) expect(ROOT.get(`--sp-${k}`)).toBe(`${v}px`)
    for (const [k, v] of Object.entries(RADIUS)) expect(ROOT.get(`--r-${k}`)).toBe(`${v}px`)
    for (const [k, v] of Object.entries(DURATION_MS)) expect(ROOT.get(`--dur-${k}`)).toBe(`${v}ms`)
    for (const [k, v] of Object.entries(EASING)) expect(ROOT.get(`--ease-${k}`)).toBe(v)
    for (const [k, v] of Object.entries(LAYOUT)) expect(ROOT.get(`--${k}`)).toBe(`${v}px`)
  })

  // SCOPE I4: data text is never under 10 px, no exceptions, and sizes sit on the scale (QA cohesion: the shell's view-bar
  // keycaps, daśā chain keys and time-bar ticks were 9.5 and 9 px, and 11.5 / 12.5 px strays sat between --fs-xs,
  // --fs-sm and --fs-md). The shell's sheets (shell.css, base.css) are held to it here; the time bar's drawn sizes in
  // shell.test.ts (RIBBON_FS, the year and caption faces).
  it('type floor: the shell sheets set no font size under 10 px and none between the scale steps 11, 12 and 13', () => {
    expect(Math.min(...Object.values(TYPE_SCALE).map(([fs]) => fs))).toBe(10)
    for (const file of ['shell.css', 'base.css']) {
      for (const r of readRules(readFileSync(join(STYLES, file), 'utf8'))) {
        const v = r.decls.get('font-size')
        const px = v?.match(/^(\d+(?:\.\d+)?)px$/)
        if (!px) continue
        const n = Number(px[1])
        expect(n >= 10 && n !== 11.5 && n !== 12.5, `${file} ${r.selector} { font-size: ${v} }`).toBe(true)
      }
    }
  })

  // Added (INT-R q1): the views' and the chart's sheets are their owners' to raise, and requests are filed for the
  // sizes below (`file selector px`, as on 2026-12-08). Until they land, no sheet may add another: a size under 10 px
  // or at 11.5 / 12.5 px that is not on this list fails. An entry whose rule is raised fails too, as stale, until it is
  // dropped (INT-R f4, QA coh-q3 item 5: fourteen U5/S5 entries outlived their fixes, and a stale entry would let the
  // same size come back unseen); the list only shrinks. Sizes set in `em` or from TypeScript (the chart packer,
  // the day strip, the timelines) are not in the sheets: the e2e `verifyTypeFloor` (test/e2e/lib/fonts.mjs) measures
  // every drawn text against the same floor, with its own owner-tagged list.
  it('type floor: no renderer sheet sets a font size under 10 px or at 11.5 / 12.5 px beyond the ones owners are asked to raise', () => {
    const PENDING = new Set<string>([
      // (the three chart.css entries, .ct-tok sup, .chart-legend .lg-mk and .lg-num, and overview.css .legend .lg-num were
      // dropped in INT-R w2a: U2 raised the chart's sheet to its 10 px floor, MIN_CHART_FONT at every DPR, and U3 the
      // Overview legend's numerals; the two other overview.css entries, .mk-r and .why-step .pr-t, in W2A: U3/S1 raised
      // them to 10 px and draws the pāda ruler 1:1 at its column's width)
      // (the three dashas.css entries were dropped in INT-R f3: U4/S4 raised .nowtag, .tl .seg-d and .tl .tick-t to 10 px;
      // the five transits.css and nine panchanga.css entries in INT-R f4: U5/S5 raised the wheel caption numerals, the
      // Saturn timeline, the day strip, the limb tags and the limb's Devanagari gloss; the library.css .lane-n entry in
      // W2A: U7b snapped the lane name to the scale's 12 px, --fs-sm; the two birthform.css entries in W2A: I/S7 set the
      // Live preview's .kv2 at 12 px, --fs-sm, and the strip's .s-t.sm / .s-ct.sm at the 10 px floor, --fs-2xs)
    ])
    const sheets = [...readdirSync(STYLES).filter((f) => f.endsWith('.css')), ...readdirSync(join(STYLES, 'views')).filter((f) => f.endsWith('.css')).map((f) => `views/${f}`)]
    expect(sheets.length).toBeGreaterThan(10)
    const stray: string[] = []
    const found = new Set<string>()
    for (const file of sheets) {
      for (const r of readRules(readFileSync(join(STYLES, file), 'utf8'))) {
        const px = r.decls.get('font-size')?.match(/^(\d+(?:\.\d+)?)px$/)
        if (!px) continue
        const n = Number(px[1])
        if (!(n < 10 || n === 11.5 || n === 12.5)) continue
        const key = `${file} ${r.selector} ${n}`
        if (PENDING.has(key)) found.add(key)
        else stray.push(`${file} ${r.selector} { font-size: ${n}px }`)
      }
    }
    expect(stray, 'sizes under the floor or off the scale that no request names').toEqual([])
    expect(
      [...PENDING].filter((k) => !found.has(k)),
      'PENDING entries whose rule is raised or gone (drop them, so the same size cannot come back unseen)',
    ).toEqual([])
  })

  it('legacy aliases resolve to the new tokens', () => {
    for (const [old, to] of Object.entries(LEGACY_ALIASES)) expect(ROOT.get(`--${old}`), `--${old}`).toBe(`var(--${to})`)
  })

  it('high contrast: prefers-contrast: more and data-contrast="more" apply the same overrides, equal to tokens.ts', () => {
    const want = new Map<string, string>()
    for (const [k, v] of Object.entries(contrastMoreTokens())) want.set(`--${k}`, 'ref' in v ? `var(--${v.ref})` : `light-dark(${v.light}, ${v.dark})`)
    want.set('--accent-wash', `color-mix(in srgb, var(--accent) ${CONTRAST_MORE_ACCENT_WASH * 100}%, transparent)`)
    const media = tokensCss.filter((r) => r.media === '@media (prefers-contrast: more)')
    const attr = tokensCss.filter((r) => r.selector === ":root[data-contrast='more']")
    expect(media.map((r) => r.selector)).toEqual([':root'])
    expect(attr).toHaveLength(1)
    expect(new Map(media[0]?.decls)).toEqual(want)
    expect(new Map(attr[0]?.decls)).toEqual(want)
  })

  it('high contrast keeps DESIGN.md §2.1 four overrides (text-3, chart-line, line, accent-wash) and changes no background', () => {
    expect(CONTRAST_MORE_REF).toMatchObject({ 'text-3': 'text-2', 'chart-line': 'chart-frame', line: 'line-strong' })
    expect(CONTRAST_MORE_ACCENT_WASH).toBe(0.12)
    const hc = Object.keys(contrastMoreTokens())
    for (const b of ['bg-void', 'bg-canvas', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-overlay', 'bg-hover', 'bg-active', 'chart-fill', 'seg-a', 'seg-b']) expect(hc, b).not.toContain(b)
  })

  it('reduced motion zeroes every duration (OS preference unless the setting says off, or the setting)', () => {
    const zero = new Map(Object.keys(DURATION_MS).map((k) => [`--dur-${k}`, '0ms']))
    expect(new Map(tokensCss.find((r) => r.media === '@media (prefers-reduced-motion: reduce)')?.decls)).toEqual(zero)
    expect(new Map(tokensCss.find((r) => r.selector === ":root[data-reduced-motion='true']")?.decls)).toEqual(zero)
  })
})

// ---------------------------------------------------------------------------------------------- contrast

/** Token values of a scheme, with the high-contrast overrides applied when `more` (translucent values stay translucent). */
function palette(scheme: Scheme, more: boolean): (name: string) => string {
  return (name) => colorIn(name, scheme, more)
}

/** The opaque backgrounds text sits on. */
const OPAQUE_BACKGROUNDS = ['bg-void', 'bg-canvas', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-overlay', 'seg-a', 'seg-b', 'chart-fill', 'caution-wash', 'dial-fill'] as const
/** The translucent state washes; each is composited over the opaque background it is drawn on. */
const WASHES = ['bg-hover', 'bg-active', 'accent-wash', 'accent-wash-2', 'lagna-wash'] as const
/** The page and panel backgrounds a wash can sit on: rows, menu items, buttons and tabs on any of them. */
const WASH_GROUNDS = ['bg-void', 'bg-canvas', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-overlay', 'chart-fill'] as const
/** Where content rows are washed (tables, panels, chart cells): every text token may sit on a wash over these. */
const CONTENT_GROUNDS = ['bg-surface', 'chart-fill'] as const
/** Every token that is drawn as text. */
const TEXT_TOKENS = ['text-1', 'text-2', 'text-3', 'accent', 'accent-hi', 'lagna', 'positive', 'negative', 'caution', 'chart-num'] as const

for (const scheme of SCHEMES) {
  for (const more of [false, true]) {
    describe(`contrast: ${scheme}${more ? ', high contrast' : ''}`, () => {
      const c = palette(scheme, more)
      const textMin = more ? 7 : 4.5
      const over = (wash: string, ground: string): string => opaque(c(wash), c(ground))

      it.each(TEXT_TOKENS)(`%s ≥ ${textMin}:1 on every opaque background`, (t) => {
        for (const b of OPAQUE_BACKGROUNDS) expect(contrastRatio(c(t), c(b)), `${t} on ${b}`).toBeGreaterThanOrEqual(textMin)
      })

      it.each(TEXT_TOKENS)(`%s ≥ ${textMin}:1 on every state wash over the content grounds (surface, chart-fill)`, (t) => {
        for (const w of WASHES) for (const g of CONTENT_GROUNDS) expect(contrastRatio(c(t), over(w, g)), `${t} on ${w} over ${g}`).toBeGreaterThanOrEqual(textMin)
      })

      // A washed row on the frame, a menu or a button (void, canvas, raised, sunken, overlay) carries text-1 and text-2
      // only; text-3 and the coloured tokens fall under 4.5:1 there in the normal palette (U1.md §1 "Washed states").
      // With high contrast every text token reaches 7:1 on every wash over every ground.
      it.each(more ? TEXT_TOKENS : (['text-1', 'text-2'] as const))(`%s ≥ ${textMin}:1 on every state wash over every ground`, (t) => {
        for (const w of WASHES) for (const g of WASH_GROUNDS) expect(contrastRatio(c(t), over(w, g)), `${t} on ${w} over ${g}`).toBeGreaterThanOrEqual(textMin)
      })

      it(`text on fills ≥ ${textMin}:1: accent-ink on accent and accent-hi; surface on negative (danger button)`, () => {
        expect(contrastRatio(c('accent-ink'), c('accent'))).toBeGreaterThanOrEqual(textMin)
        expect(contrastRatio(c('accent-ink'), c('accent-hi'))).toBeGreaterThanOrEqual(textMin)
        expect(contrastRatio(c('bg-surface'), c('negative'))).toBeGreaterThanOrEqual(textMin)
      })

      it('non-text ≥ 3:1: input borders on surface and canvas; chart lines and frame on the chart; focus ring', () => {
        expect(contrastRatio(c('line-control'), c('bg-surface'))).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(c('line-control'), c('bg-canvas'))).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(c('chart-line'), c('chart-fill'))).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(c('chart-frame'), c('chart-fill'))).toBeGreaterThanOrEqual(3)
        for (const b of ['bg-surface', 'bg-canvas', 'bg-void', 'bg-overlay']) expect(contrastRatio(c('accent'), c(b)), `focus ring on ${b}`).toBeGreaterThanOrEqual(3)
      })

      if (more) {
        it('high contrast lines: line-strong (and so line) ≥ 3:1 and line-control ≥ 4.5:1 on every ground and wash', () => {
          for (const g of WASH_GROUNDS) {
            for (const w of [null, ...WASHES]) {
              const b = w ? over(w, g) : c(g)
              expect(contrastRatio(c('line'), b), `line on ${w ?? ''} ${g}`).toBeGreaterThanOrEqual(3)
              expect(contrastRatio(c('line-control'), b), `line-control on ${w ?? ''} ${g}`).toBeGreaterThanOrEqual(4.5)
            }
          }
        })
      }

      it('ΔE76(hover, selected) ≥ 5 on every ground: hover and selection never share a look', () => {
        for (const g of WASH_GROUNDS) expect(deltaE76(over('bg-hover', g), over('accent-wash', g)), g).toBeGreaterThanOrEqual(5)
      })

      it('the lagna hue stays far from the accent (ΔE76 ≥ 80)', () => {
        expect(deltaE76(c('lagna'), c('accent'))).toBeGreaterThanOrEqual(80)
      })
    })
  }

  describe(`D27 data-ink ramp: ${scheme}`, () => {
    const all = allColorTokens()
    it.each(INK_ALPHA.map((a, i) => [i + 1, a] as const))('step %i (text-1 at %f over surface) carries ≥ 4.5:1 text', (n, a) => {
      expect(all[`ink-${n}`]![scheme]).toBe(blend(all['text-1']![scheme], all['bg-surface']![scheme], a))
      expect(contrastRatio(all[`ink-on-${n}`]![scheme], all[`ink-${n}`]![scheme])).toBeGreaterThanOrEqual(4.5)
      expect(all[`ink-on-${n}`]![scheme]).toBe(all[inkOnSource(scheme, n)]![scheme])
    })
    it.each(INK_ALPHA.map((_, i) => i + 1))('high contrast: step %i text is pure black or white, whichever contrasts more (≥ 4.5:1)', (n) => {
      const fill = all[`ink-${n}`]![scheme]
      const on = colorIn(`ink-on-${n}`, scheme, true)
      expect(on).toBe(inkOnMore(scheme, n))
      expect(contrastRatio(on, fill)).toBeGreaterThanOrEqual(Math.max(contrastRatio('#000000', fill), contrastRatio('#FFFFFF', fill)))
      expect(contrastRatio(on, fill)).toBeGreaterThanOrEqual(4.5)
      // The ramp fills are not overridden: a bar keeps its length-to-shade reading in every theme.
      expect(colorIn(`ink-${n}`, scheme, true)).toBe(fill)
    })
    it('the ramp darkens (light) or lightens (dark) monotonically, so bar lengths and fills read in order', () => {
      const lum = INK_ALPHA.map((_, i) => contrastRatio(all[`ink-${i + 1}`]![scheme], all['bg-surface']![scheme]))
      for (let i = 1; i < lum.length; i++) expect(lum[i]!).toBeGreaterThan(lum[i - 1]!)
    })
  })
}

// ---------------------------------------------------------------------------------------------- chart cell states

/**
 * The cell states the chart draws (DESIGN §4.2, U1.md §1.3), read from styles/chart.css so a change is measured as
 * shipped. In each cell ChartView stacks: the aṣṭakavarga band (`.fill-band-A` / `-B`), the focused bhāva or a lit sign
 * (`.h-rel` / `.h-lit`, --accent-wash-2), the dṛṣṭi hatch (`.hatch-l` lines of --hatch, masked off every glyph, chip and
 * rule), the lines, the hover (`.hvl`: the house's own lines in --chart-frame, no fill), the lagna marks (shape only),
 * the text, and under the focused graha's token its pill (`.pill-sel`: --accent-wash, 1 px --accent). Legacy aliases are
 * resolved, so a value drawn through an old alias is measured as what it now means.
 */
const chartCss = readRules(readFileSync(join(STYLES, 'chart.css'), 'utf8'))

/** The token a paint value names in a scheme: `var(--t)`, or `light-dark(var(--a), var(--b))`. */
function fillToken(value: string, scheme: Scheme): string {
  const ld = /^light-dark\((.*)\)$/.exec(value)
  const side = ld ? splitTop(ld[1]!, ',')[scheme === 'light' ? 0 : 1]! : value
  const m = /^var\(--([a-z0-9-]+)\)$/.exec(side)
  if (!m) throw new Error(`chart.css paint ${value} is not a token reference`)
  const name = m[1]!
  return LEGACY_ALIASES[name] ?? name
}

/** What the top-level chart.css rules give one selector (alone or in a selector list); a later rule wins, as in CSS. */
function chartRule(sel: string): ReadonlyMap<string, string> {
  const hits = chartCss.filter((r) => r.media === null && r.selector.split(',').some((s) => s.trim() === sel))
  if (hits.length === 0) throw new Error(`chart.css has no ${sel} rule`)
  return new Map(hits.flatMap((r) => [...r.decls]))
}

/** The token one property of a selector paints with. */
const paint = (sel: string, prop: 'fill' | 'stroke', scheme: Scheme = 'light'): string => {
  const v = chartRule(sel).get(prop)
  if (v === undefined) throw new Error(`chart.css ${sel} sets no ${prop}`)
  return fillToken(v, scheme)
}

/**
 * The selector that paints a piece of text: a more specific one (a state scope) when chart.css has it, else the
 * general one. Each scope out-specifies the general rule, so where it exists it is what the cell shows.
 */
type TextSel = string | readonly [scoped: string, general: string]
const textSel = (t: TextSel): string => (typeof t === 'string' ? t : chartCss.some((r) => r.media === null && r.selector.split(',').some((s) => s.trim() === t[0])) ? t[0] : t[1])

const SIGN_NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1)
const HOVER_POINTS = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const
const hoveredLabel = (p: string): string => `.chart-svg[data-hover-point='${p}'] .lbl[data-kind='natal'][data-point='${p}'] .tk`

/** Text drawn in a house (chart-fill, or the focused bhāva's / a lit sign's wash), by the selector that paints it. */
const CELL_TEXT: Readonly<Record<string, TextSel>> = {
  label: '.chart-svg .tk',
  'lagna label': '.chart-svg .tk.as',
  'transit label': '.chart-svg .tk.transit',
  'secondary label': '.chart-svg .tk.sec',
  'graha mark': '.chart-svg .mk',
  degree: '.chart-svg .dg',
  'dimmed label': '.chart-svg .tk.dim',
  'open label (unknown time)': '.chart-svg .tk.vy',
  'sign numeral': '.chart-svg .snum',
  'sign abbreviation': '.chart-svg .sabbr',
  'bhāva numeral': '.chart-svg .bnum',
  'hovered label': hoveredLabel('Su'),
}
/**
 * Text in the focused graha's pill: its own token only (natal, never dimmed; focusFlags puts the pill in its own bhāva).
 * An open (unknown-time) part may take its own colour inside the selected label (`.lbl.sel`): its dotted underline
 * already says "open".
 */
const PILL_TEXT: Readonly<Record<string, TextSel>> = {
  label: '.chart-svg .tk',
  'graha mark': '.chart-svg .mk',
  degree: '.chart-svg .dg',
  'open label (unknown time)': ['.chart-svg .lbl.sel .tk.vy', '.chart-svg .tk.vy'],
  'open mark (unknown time)': ['.chart-svg .lbl.sel .mk.vy', '.chart-svg .mk.vy'],
  'open degree (unknown time)': ['.chart-svg .lbl.sel .dg.vy', '.chart-svg .dg.vy'],
  'hovered label': hoveredLabel('Su'),
}
/**
 * Text over an aṣṭakavarga band (no graha tokens: the numbers replace them; display §8.4c). The aṣṭakavarga form may
 * colour its numerals and furniture on its own (`.chart-svg.chart-av`), since the bands are darker than any house state.
 */
const BAND_TEXT: Readonly<Record<string, TextSel>> = {
  'bindu number': '.chart-svg .av-num',
  'sign numeral': ['.chart-svg.chart-av .snum', '.chart-svg .snum'],
  'sign abbreviation': ['.chart-svg.chart-av .sabbr', '.chart-svg .sabbr'],
  'bhāva numeral': ['.chart-svg.chart-av .bnum', '.chart-svg .bnum'],
}
/** The South / East centre caption, which no state washes. */
const CENTRE_TEXT: Readonly<Record<string, TextSel>> = {
  'centre key': '.chart-svg .ctr-key',
  'centre name': '.chart-svg .ctr-name',
  'centre Devanagari': '.chart-svg .ctr-deva',
  'centre lagna': '.chart-svg .ctr-l',
  'open centre lagna': '.chart-svg .ctr-l.vy',
}

// Added (INT-R Wave 2A close, SCOPE I4): at one font size Noto Sans Devanagari's digits drew about 15 % shorter than
// Inter's figures (rising 62.1-63.2 units of 100 against 72.75-73.93), so a 10 px axis tick in Devanagari numerals read
// below the floor (Strength's Viṃśopaka axis). base.css sets the digits in a face of their own at size-adjust 117 %
// (the measurement is in its comment); the Devanagari letters keep 100 %.
describe('Devanagari digits (base.css @font-face): their own face at 117 %, the letters at 100 %', () => {
  const faces = readRules(readFileSync(join(STYLES, 'base.css'), 'utf8')).filter((r) => r.selector === '@font-face' && r.decls.get('font-family') === "'Noto Sans Devanagari'")
  const ranges = (v: string | undefined): [number, number][] =>
    (v ?? '').split(',').map((p) => {
      const [a, b] = p.trim().replace(/^U\+/i, '').split('-')
      return [parseInt(a!, 16), parseInt(b ?? a!, 16)]
    })
  const covers = (f: Rule, cp: number): boolean => ranges(f.decls.get('unicode-range')).some(([a, b]) => cp >= a && cp <= b)
  const src = (f: Rule): string => /url\('([^']+)'\)/.exec(f.decls.get('src') ?? '')?.[1] ?? ''

  it('in each weight, U+0966-096F is one face at size-adjust 117 %, from the same file as the letters', () => {
    const digits = faces.filter((f) => f.decls.get('unicode-range') === 'U+0966-096F')
    expect(digits.map((f) => [f.decls.get('font-weight'), f.decls.get('size-adjust')])).toEqual([
      ['400', '117%'],
      ['500', '117%'],
      ['600', '117%'],
    ])
    for (const d of digits) {
      const letters = faces.filter((f) => f !== d && f.decls.get('font-weight') === d.decls.get('font-weight'))
      expect(letters.map(src)).toEqual([src(d)])
    }
  })

  it('no other face draws a digit, none scales the letters, and every Devanagari code point keeps a face', () => {
    const letters = faces.filter((f) => f.decls.get('unicode-range') !== 'U+0966-096F')
    expect(letters.map((f) => f.decls.get('font-weight'))).toEqual(['400', '500', '600'])
    for (const f of letters) {
      expect(f.decls.has('size-adjust')).toBe(false)
      for (let cp = 0x966; cp <= 0x96f; cp++) expect(covers(f, cp), `U+0${cp.toString(16)}`).toBe(false)
    }
    for (const w of ['400', '500', '600']) {
      const of = faces.filter((f) => f.decls.get('font-weight') === w)
      for (let cp = 0x900; cp <= 0x97f; cp++) expect(of.filter((f) => covers(f, cp)), `${w} U+0${cp.toString(16)}`).toHaveLength(1)
    }
  })

  // Added (INT-R w2a close): one scale for the Devanagari digits app-wide. A view face (`'Noto Sans Devanagari Figures'`
  // at 115 %, ashtakavarga.css, put ahead of base.css in the Aṣṭakavarga, Strength, Jaimini, Yogas and Compare stacks)
  // drew the same numeral about 2 % smaller in Strength than in the status bar and the time bar. Only base.css's three
  // faces draw a digit, and no other face anywhere scales its glyphs.
  it('no stylesheet but base.css declares a face for a Devanagari digit, and none but those three sets size-adjust', () => {
    const sheets = [...readdirSync(STYLES).filter((f) => f.endsWith('.css')), ...readdirSync(join(STYLES, 'views')).filter((f) => f.endsWith('.css')).map((f) => `views/${f}`)]
    const others = sheets.flatMap((sheet) =>
      readRules(readFileSync(join(STYLES, sheet), 'utf8'))
        .filter((r) => r.selector === '@font-face' && (sheet !== 'base.css' || r.decls.get('font-family') !== "'Noto Sans Devanagari'"))
        .map((r) => ({ sheet, family: r.decls.get('font-family') ?? '', digits: Array.from({ length: 10 }, (_, i) => 0x966 + i).some((cp) => covers(r, cp)), scaled: r.decls.has('size-adjust') })),
    )
    expect(others.filter((f) => f.digits || f.scaled).map((f) => `${f.sheet} ${f.family}${f.scaled ? ' (size-adjust)' : ''}`)).toEqual([])
  })
})

// Added (INT-R residue, ruling W18): the varies mark's dotted rule over Devanagari. Each sheet set its own 3 px and only
// strength.css raised it (0.42em), so in the chart header `धनिष्ठा or शतभिषज्` the rule was cut at the halant and ran
// through the matras. One depth now: tokens.css's `--vy-offset` (3 px, Latin), raised once, in base.css, to 0.42em on the
// `.vy` marks of a parent that holds a Devanagari mark; every varies rule reads the variable. e2e steps/shell.mjs and
// strength.mjs measure the drawn rule.
describe('the varies mark’s depth (W18): one variable, raised for Devanagari in one place', () => {
  const sheets = [...readdirSync(STYLES).filter((f) => f.endsWith('.css')), ...readdirSync(join(STYLES, 'views')).filter((f) => f.endsWith('.css')).map((f) => `views/${f}`)]
  const all = sheets.flatMap((sheet) => readRules(readFileSync(join(STYLES, sheet), 'utf8')).map((r) => ({ sheet, ...r })))

  it('tokens.css sets --vy-offset to 3 px on :root', () => {
    expect(ROOT.get('--vy-offset')).toBe('3px')
  })

  it('0.42em for the varies offset is declared exactly once, in base.css, on the marks beside a Devanagari mark', () => {
    const at = all.flatMap((r) => [...r.decls].filter(([k, v]) => (k === '--vy-offset' || k === 'text-underline-offset') && /\b0?\.42em\b/.test(v)).map(([k, v]) => [r.sheet, r.selector, k, v]))
    expect(at.map(([sheet, selector]) => `${sheet} ${selector}`), 'sheets that declare the 0.42em depth').toEqual([expect.stringMatching(/^base\.css /)])
    const [sheet, selector, prop, value] = at[0]!
    expect([sheet, prop, value]).toEqual(['base.css', '--vy-offset', '0.42em'])
    for (const lang of [".deva", "[lang='hi']", "[lang='sa']", "[lang='sa-Deva']"]) expect(selector).toContain(lang)
    // Updated (INT-R residue, W18): the same declaration also serves a line whose marks are not siblings (`.vy-line`,
    // the Daśā inspector's Lords row). Still one declaration, in base.css; the two subjects are its selector list.
    // Updated again (INT-R residue, W18 at the line, QA w2r: the Lords row's 11 px houses owned drew 0.42 px above its
    // 12 px position, one device pixel at 2x, when each mark resolved 0.42em at its own size): the `.vy-line` branch's
    // subject is the LINE, so the depth is computed once at the line's size and its marks inherit it as px (the variable
    // is a registered length, below); the sibling branch's subject is the shared mark, `.vy`, under a parent that holds a
    // mark in a Devanagari face or tagged so, outside any `.vy-line`, so no mark of a line redeclares the depth at its
    // own size.
    const parts = splitTop(selector ?? '', ',')
    expect(parts).toHaveLength(2)
    expect(parts[0]).toMatch(/^\.vy-line:has\(.*\)$/)
    expect(parts[1]).toMatch(/^:has\(> \.vy.*\) > \.vy:not\(\.vy-line \.vy\)$/)
  })

  // Added (INT-R residue, W18 at the line): an unregistered custom property inherits its declared value as written, so
  // `0.42em` set on a line was resolved again on each mark at the mark's own size. Registered as an inheriting `<length>`,
  // it is computed to px where it is declared. Its initial value is the token's own 3 px; no other sheet registers it.
  it('--vy-offset is registered once, in tokens.css, as an inheriting <length> whose initial value is the token’s', () => {
    const reg = all.filter((r) => /^@property\s+--vy-offset$/.test(r.selector))
    expect(reg.map((r) => r.sheet)).toEqual(['tokens.css'])
    const d = reg[0]!.decls
    expect([d.get('syntax'), d.get('inherits'), d.get('initial-value')]).toEqual(["'<length>'", 'true', ROOT.get('--vy-offset')])
  })

  it('no sheet but tokens.css and base.css sets --vy-offset', () => {
    expect(all.filter((r) => r.decls.has('--vy-offset')).map((r) => r.sheet)).toEqual(['base.css', 'tokens.css'])
  })

  // Updated (INT-R residue, the shared `.tag.vy`): a marked state tag draws its rule inside its own 17 px frame, so its
  // depth is the frame's, not the text's: 3.5 px under its code (the shared 3 px fused with the g of `Vg`, whose tail
  // reaches 2.75 px; 0.42em of a Devanagari code would cross the frame, and the codes, वर्गो, व, अ, have no sign under the
  // baseline). It is the one dotted rule of these sheets with a depth of its own, and exactly that depth.
  // Updated again (INT-R residue, a Devanagari code on a state tag, QA reqU3-f3 289): the 1 px lift put the reph and the
  // ो of वर्गो on the frame's top ring, and a Devanagari code has no ink under its baseline to lift clear of. It stays on
  // its baseline and takes its rule 2.5 px under it (where a lifted Latin code's rule is in the same frame), declared by
  // one more base.css rule on the same code, which sets the depth only (the dotted rule is the tag's). So the state
  // tag's code has exactly two depths of its own, 3.5 px and, in Devanagari, 2.5 px; every other varies rule reads the
  // variable.
  // Updated (INT-R residue, the Chromium dot-pattern restart; QA final 812 and 225): a dotted text decoration restarts
  // its pattern at each text fragment, so two dots ran into a dash wherever a mark's fragments met. base.css now draws
  // the varies rule of every text-level mark as one background on the mark's box (a 2 × 1 px tile of its ink at the foot
  // of a padding of `var(--vy-offset)` + 0.75 px under the trimmed baseline, so the rule lies on the device rows the
  // decoration's offset put it on: the underline from the row its offset falls in, the box's foot on the nearest row), and takes the place of the views' decorations (drawn in no ink). The shell sheets' own
  // dotted copies (the header's and Home row's, the palette's) are gone (W18: one shared rule), so the one dotted
  // decoration left in them is the state tag's, which draws inside its frame.
  const TILE = 'max(calc(2 * var(--dpx)), round(nearest, 2px, calc(2 * var(--dpx)))) max(var(--dpx), round(nearest, 1px, var(--dpx)))'

  // Added (INT-R residue f2): one device pixel in CSS px, the unit the dotted tile snaps to. tokens.css declares it on
  // :root (a 2x display's 0.5 px until shell/devicePixel.ts `trackDevicePixel` writes 1 / devicePixelRatio inline on the root)
  // and leaves it unregistered: a registered length is kept in single precision, and at 109.5 % the tile it snapped fell
  // a hair short of 4 device pixels and its dots crept across the device grid (w2r finINT-R-f2-probe). No other sheet sets it.
  it('--dpx is declared once, on :root in tokens.css, as 0.5 px, and is not a registered property', () => {
    expect(ROOT.get('--dpx')).toBe('0.5px')
    expect(all.filter((r) => r.decls.has('--dpx')).map((r) => `${r.sheet} ${r.selector}`)).toEqual(['tokens.css :root'])
    expect(all.filter((r) => /^@property\s+--dpx$/.test(r.selector))).toEqual([])
    expect(all.filter((r) => [...r.decls.values()].some((v) => v.includes('var(--dpx)'))).map((r) => `${r.sheet} ${r.decls.get('background-size')}`)).toEqual([`base.css ${TILE}`])
  })

  it('the varies rule of the shell sheets is base.css’s one background at var(--vy-offset); a state tag’s own 3.5 px (2.5 px in Devanagari) in its frame apart', () => {
    const shared = all.filter((r) => r.sheet === 'shell.css' || r.sheet === 'base.css')
    const dotted = shared.filter((r) => r.decls.get('text-decoration-style') === 'dotted')
    expect(dotted.map((r) => `${r.sheet} ${r.selector}`)).toEqual(["base.css :is(.tag, .badge).vy > [aria-hidden='true']"])
    expect(shared.filter((r) => /\.vy\b/.test(r.selector) && r.sheet === 'shell.css' && [...r.decls.keys()].some((k) => k.startsWith('text-decoration') || k === 'text-underline-offset')).map((r) => r.selector)).toEqual([])
    // Updated (INT-R residue f2, the View menu's zoom): the 2 × 1 px tile was a fraction of device pixels at 109.5 % and
    // 120 % (⌘+ steps the zoom level by 0.5), and its dots came out 1 to 3 device px wide. The tile is now snapped to
    // whole device pixels through `--dpx` (one device pixel in CSS px), the 2 × 1 px it was at 100 % of a 1x or 2x
    // display; never under one device pixel.
    const comb = shared.filter((r) => r.decls.get('background-size') === TILE)
    expect(comb.map((r) => r.sheet)).toEqual(['base.css'])
    const d = comb[0]!.decls
    expect([d.get('text-box-trim'), d.get('text-box-edge'), d.get('padding-bottom'), d.get('background-image'), d.get('background-repeat'), d.get('background-position'), d.get('text-decoration-color')]).toEqual([
      'trim-end',
      'text alphabetic',
      'calc(var(--vy-offset) + 0.75px)',
      'linear-gradient(to right, currentColor 50%, transparent 50%)',
      'repeat-x',
      '0 100%',
      'transparent',
    ])
    // text-level marks only, never a tag or a badge (they draw their rule inside their frames, below)
    expect(comb[0]!.selector).toMatch(/^:where\(span, b, [^)]*\)\.vy:not\(\.tag, \.badge, :where\(.*\)\)$/)
    const own = shared.filter((r) => (dotted.includes(r) || /\.vy > \[aria-hidden='true'\]/.test(r.selector)) && r.decls.has('text-underline-offset') && r.decls.get('text-underline-offset') !== 'var(--vy-offset)')
    expect(own.map((r) => `${r.sheet} ${r.selector} ${r.decls.get('text-underline-offset')}`)).toEqual([
      "base.css :is(.tag, .badge).vy > [aria-hidden='true'] 3.5px",
      // Updated (S3 request, QA finS3-q1): a figure (`.num`) shares the Devanagari code's no-lift rule and depth.
      "base.css :is(.tag, .badge).vy > [aria-hidden='true']:is(.deva, [lang='hi'], [lang='sa'], [lang='sa-Deva'], .num) 2.5px",
    ])
  })
})

describe('chart cell states (chart.css): hover by line, focus by wash and pill, dṛṣṭi by hatch, lagna by shape', () => {
  it('hover paints no fill: .hvl is unpainted until a generated rule strokes the hovered house in --chart-frame', () => {
    expect(chartRule('.chart-svg .hvl').get('fill')).toBe('none')
    expect(chartRule('.chart-svg .hvl').get('stroke')).toBe('none')
    for (const n of SIGN_NUMBERS) {
      const sel = `.chart-svg[data-hover-sign='${n}'] .hvl[data-sign='${n}']`
      expect(paint(sel, 'stroke'), sel).toBe('chart-frame')
      expect(chartRule(sel).has('fill'), `${sel} fills`).toBe(false)
    }
    // no other rule gives the hover outline a fill
    const fills = chartCss.filter((r) => r.selector.includes('.hvl') && r.decls.has('fill')).map((r) => r.decls.get('fill'))
    expect(fills).toEqual(['none'])
  })

  it('the focused bhāva and lit signs wash with --accent-wash-2; the focused graha pill is --accent-wash with a 1 px --accent border', () => {
    for (const sel of ['.chart-svg .h-rel', '.chart-svg .h-lit']) {
      for (const scheme of SCHEMES) expect(paint(sel, 'fill', scheme), `${sel} ${scheme}`).toBe('accent-wash-2')
      expect(chartRule(sel).has('opacity'), `${sel} opacity`).toBe(false)
      expect(chartRule(sel).has('fill-opacity'), `${sel} fill-opacity`).toBe(false)
    }
    for (const scheme of SCHEMES) {
      expect(paint('.chart-svg .pill-sel', 'fill', scheme)).toBe('accent-wash')
      expect(paint('.chart-svg .pill-sel', 'stroke', scheme)).toBe('accent')
    }
    expect(chartRule('.chart-svg .pill-sel').get('stroke-width')).toBe('1')
    expect(chartRule('.chart-svg .pill-sel').has('opacity')).toBe(false)
  })

  it('dṛṣṭi is a hatch, never a fill: .hatch-l strokes --hatch, and the hover hatch .hh shows only for the hovered graha', () => {
    expect(paint('.chart-svg .hatch-l', 'stroke')).toBe('hatch')
    expect(chartRule('.chart-svg .hh').get('display')).toBe('none')
    for (const p of HOVER_POINTS.filter((x) => x !== 'As')) {
      const sel = `.chart-svg[data-hover-point='${p}'] .hh[data-from~='${p}']`
      expect(chartRule(sel).get('display'), sel).toBe('inline')
    }
  })

  it('lagna is drawn by shape: its bars, edge and lord rule stroke --lagna, and no rule fills with a lagna wash', () => {
    expect(paint('.chart-svg .lagna-mark', 'stroke')).toBe('lagna')
    expect(paint('.chart-svg .lagna-edge', 'stroke')).toBe('lagna')
    expect(chartRule('.chart-svg .lagna-edge').get('fill')).toBe('none')
    expect(paint('.chart-svg .ll', 'stroke')).toBe('lagna')
    const lagnaWash = chartCss.filter((r) => [...r.decls.values()].some((v) => v.includes('--lagna-wash')))
    expect(lagnaWash.map((r) => r.selector)).toEqual([])
  })

  it('only the focus (wash, pill, keyboard and token rings) uses the accent family; hover, hatch and bands never do', () => {
    for (const scheme of SCHEMES) {
      for (const [sel, prop] of [
        [`.chart-svg[data-hover-sign='1'] .hvl[data-sign='1']`, 'stroke'],
        ['.chart-svg .hatch-l', 'stroke'],
        ['.fill-band-A', 'fill'],
        ['.fill-band-B', 'fill'],
      ] as const) {
        expect(paint(sel, prop, scheme), `${sel} ${scheme}`).not.toMatch(/^accent/)
      }
    }
  })

  it('aṣṭakavarga bands: A fills --ink-2, B --ink-1, C nothing (its dots carry it); each one opaque step of the D27 ramp', () => {
    expect(paint('.fill-band-A', 'fill')).toBe('ink-2')
    expect(paint('.fill-band-B', 'fill')).toBe('ink-1')
    expect(chartRule('.fill-band-C').get('fill')).toBe('none')
    for (const sel of ['.fill-band-A', '.fill-band-B']) {
      expect(chartRule(sel).has('opacity'), sel).toBe(false)
      for (const scheme of SCHEMES) expect(parseColor(colorIn(paint(sel, 'fill', scheme), scheme, false))[3], `${sel} ${scheme}`).toBe(1)
    }
  })

  for (const scheme of SCHEMES) {
    for (const more of [false, true]) {
      const c = palette(scheme, more)
      const label = `${scheme}${more ? ', high contrast' : ''}`
      const textMin = more ? 7 : 4.5
      const ground = c('chart-fill')
      const focus = opaque(c(paint('.chart-svg .h-rel', 'fill', scheme)), ground)
      const pill = opaque(c(paint('.chart-svg .pill-sel', 'fill', scheme)), focus)
      const bandA = opaque(c(paint('.fill-band-A', 'fill', scheme)), ground)
      const bandB = opaque(c(paint('.fill-band-B', 'fill', scheme)), ground)
      /** Every ground a house can show, washes composited as drawn. */
      const GROUNDS: Readonly<Record<string, string>> = {
        'chart-fill': ground,
        'focus wash (--accent-wash-2)': focus,
        'band A (--ink-2)': bandA,
        'band B (--ink-1)': bandB,
        'focus wash over band A': opaque(c('accent-wash-2'), bandA),
        'focus wash over band B': opaque(c('accent-wash-2'), bandB),
      }
      /** The pairs under `min`, as readable lines (an empty list passes). */
      const under = (text: Readonly<Record<string, TextSel>>, grounds: Readonly<Record<string, string>>, min: number): string[] =>
        Object.entries(text).flatMap(([what, ts]) => {
          const sel = textSel(ts)
          const t = paint(sel, 'fill', scheme)
          return Object.entries(grounds).flatMap(([g, bg]) => {
            const r = contrastRatio(c(t), bg)
            return r < min ? [`${what} (${sel} → --${t}) on ${g}: ${r.toFixed(2)}`] : []
          })
        })

      it(`${label}: ΔE76(focus wash, pill) ≥ 5, so the focused graha's pill stands out of its bhāva's wash`, () => {
        expect(deltaE76(focus, pill)).toBeGreaterThanOrEqual(5)
      })

      it(`${label}: non-text ≥ 3:1: the pill border on the wash; the hover lines and the lagna marks on every ground`, () => {
        expect(contrastRatio(c(paint('.chart-svg .pill-sel', 'stroke', scheme)), focus), 'pill border on the focus wash').toBeGreaterThanOrEqual(3)
        const hover = c(paint(`.chart-svg[data-hover-sign='1'] .hvl[data-sign='1']`, 'stroke', scheme))
        const lagna = c(paint('.chart-svg .lagna-mark', 'stroke', scheme))
        for (const [g, bg] of Object.entries(GROUNDS)) {
          expect(contrastRatio(hover, bg), `hover lines on ${g}`).toBeGreaterThanOrEqual(3)
          expect(contrastRatio(lagna, bg), `lagna mark on ${g}`).toBeGreaterThanOrEqual(3)
        }
      })

      it(`${label}: house text ≥ ${textMin}:1 on chart-fill and on the focus wash`, () => {
        expect(under(CELL_TEXT, { 'chart-fill': ground, 'focus wash (--accent-wash-2)': focus }, textMin)).toEqual([])
      })

      it(`${label}: the focused graha's token ≥ ${textMin}:1 on its pill (--accent-wash over the focus wash)`, () => {
        expect(under(PILL_TEXT, { pill }, textMin)).toEqual([])
      })

      it(`${label}: aṣṭakavarga text ≥ ${textMin}:1 on every band, focused or not`, () => {
        const bands = Object.fromEntries(Object.entries(GROUNDS).filter(([g]) => g.includes('band')))
        expect(under(BAND_TEXT, bands, textMin)).toEqual([])
      })

      it(`${label}: the centre caption ≥ ${textMin}:1 on chart-fill; the overflow chip's text on its fill`, () => {
        expect(under(CENTRE_TEXT, { 'chart-fill': ground }, textMin)).toEqual([])
        expect(contrastRatio(c(paint('.chart-svg .more-t', 'fill', scheme)), c(paint('.chart-svg .more', 'fill', scheme)))).toBeGreaterThanOrEqual(textMin)
      })

      it(`${label}: every hovered label (As and the nine grahas) is one token, the same on every ground as Su's`, () => {
        for (const p of HOVER_POINTS) expect(paint(hoveredLabel(p), 'fill', scheme), p).toBe(paint(hoveredLabel('Su'), 'fill', scheme))
      })
    }
  }
})

describe('published vectors (DESIGN.md §2.1 "Measured WCAG contrast", contrast.mjs)', () => {
  // Pairs measured on the values the prototype ships. DESIGN.md's "selected" column and its dark chart-line / chart-frame
  // figures were measured on earlier values (an accent wash of about .115 dark / .10 light, and the chart pairs against
  // the surface rather than --chart-fill); docs/spec/redesign/U1.md lists the shipped figures.
  const PUBLISHED: readonly [string, string, Scheme, number][] = [
    ['text-1', 'bg-surface', 'dark', 15.78],
    ['text-1', 'bg-surface', 'light', 17.93],
    ['text-2', 'bg-surface', 'dark', 9.02],
    ['text-2', 'bg-surface', 'light', 8.49],
    ['text-3', 'bg-surface', 'dark', 5.92],
    ['text-3', 'bg-canvas', 'dark', 6.13],
    ['text-3', 'bg-sunken', 'dark', 6.19],
    ['text-3', 'bg-surface', 'light', 5.95],
    ['text-3', 'bg-canvas', 'light', 5.4],
    ['text-3', 'bg-sunken', 'light', 5.45],
    ['accent', 'bg-surface', 'dark', 8.85],
    ['accent', 'bg-surface', 'light', 5.49],
    ['accent-ink', 'accent', 'dark', 8.9],
    ['accent-ink', 'accent', 'light', 5.49],
    ['lagna', 'bg-surface', 'dark', 9.24],
    ['lagna', 'bg-surface', 'light', 5.63],
    ['caution', 'bg-surface', 'dark', 12.08],
    ['caution', 'bg-surface', 'light', 6.02],
    ['line-control', 'bg-surface', 'dark', 3.4],
    ['line-control', 'bg-canvas', 'dark', 3.52],
    ['line-control', 'bg-surface', 'light', 3.61],
    ['line-control', 'bg-canvas', 'light', 3.28],
    ['chart-line', 'chart-fill', 'light', 3.25],
    ['chart-frame', 'chart-fill', 'light', 9.64],
  ]
  it.each(PUBLISHED)('%s on %s (%s) = %f', (fg, back, scheme, v) => {
    const all = allColorTokens()
    // The published figures are rounded to two decimals.
    expect(Math.abs(contrastRatio(all[fg]![scheme], all[back]![scheme]) - v)).toBeLessThanOrEqual(0.005)
  })
  it('ΔE76 between lagna and accent: 94.7 dark as published; light ≥ 90 too (the two hues cannot be confused)', () => {
    // DESIGN.md publishes 120.3 for light, measured on earlier values; the shipped pair measures 117.3 (U1.md).
    const all = allColorTokens()
    expect(deltaE76(all['lagna']!.dark, all['accent']!.dark)).toBeCloseTo(94.7, 1)
    expect(deltaE76(all['lagna']!.light, all['accent']!.light)).toBeGreaterThanOrEqual(90)
  })
})

// Added (IK, Wave 2A): the instrument tokens (INSTRUMENTS §1.13 A2–A5, docs/spec/redesign/IK.md §8, §11, §12).
describe('instrument tokens (INSTRUMENTS §1.13 A2–A5)', () => {
  const all = allColorTokens()
  const cr = (a: string, b: string, scheme: Scheme): number => contrastRatio(all[a]![scheme], all[b]![scheme])
  const two = (x: number): number => Math.round(x * 100) / 100

  it('A2: the three verb durations, beside the four of DESIGN §2.3', () => {
    expect(DURATION_MS).toEqual({ quick: 80, fast: 120, base: 180, slow: 240, shift: 320, morph: 480, explain: 480 })
    for (const k of ['shift', 'morph', 'explain']) expect(ROOT.get(`--dur-${k}`)).toBe(`${DURATION_MS[k as keyof typeof DURATION_MS]}ms`)
  })

  it('A3 --link-solid: 7.50 / 8.00:1 light on --seg-a / --seg-b, 8.48 / 8.88:1 dark', () => {
    expect(all['link-solid']).toEqual({ light: '#434D61', dark: '#A9B3C7' })
    expect([two(cr('link-solid', 'seg-a', 'light')), two(cr('link-solid', 'seg-b', 'light'))]).toEqual([7.5, 8])
    expect([two(cr('link-solid', 'seg-a', 'dark')), two(cr('link-solid', 'seg-b', 'dark'))]).toEqual([8.48, 8.88])
  })

  it('A4 --link-tint: its fill is only 1.58–1.96:1 against the lane, so a 1 px --link-solid rule (≥ 7.5:1) carries the tier', () => {
    expect(all['link-tint']).toEqual({ light: '#B9C2D2', dark: '#3A4560' })
    const lanes = SCHEMES.flatMap((s) => ['seg-a', 'seg-b'].map((b) => two(cr('link-tint', b, s))))
    expect(Math.min(...lanes)).toBe(1.58)
    expect(Math.max(...lanes)).toBe(1.96)
    for (const s of SCHEMES) for (const b of ['seg-a', 'seg-b']) expect(cr('link-solid', b, s)).toBeGreaterThanOrEqual(7.5)
  })

  it('A5 --strata-fill: text-1 13.89 / 13.17:1, text-3 4.61 / 4.94:1; the step edge is --chart-frame (7.47 / 5.61:1), not --chart-line (2.52 / 2.67:1)', () => {
    expect(all['strata-fill']).toEqual({ light: '#DDE3EC', dark: '#1A2234' })
    const at = (t: string): number[] => SCHEMES.map((s) => two(cr(t, 'strata-fill', s)))
    expect(at('text-1')).toEqual([13.89, 13.17])
    expect(at('text-3')).toEqual([4.61, 4.94])
    expect(at('chart-frame')).toEqual([7.47, 5.61])
    expect(at('chart-line')).toEqual([2.52, 2.67])
    for (const v of at('chart-line')) expect(v).toBeLessThan(3)
  })

  it('Increase Contrast: --link-tint steps to --link-solid (A4), in both blocks of tokens.css (checked above with every override)', () => {
    expect(CONTRAST_MORE_REF['link-tint']).toBe('link-solid')
    for (const s of SCHEMES) expect(colorIn('link-tint', s, true)).toBe(colorIn('link-solid', s, true))
  })

  // The prototype's #k-hatch stayed under 3:1 (critic, INSTRUMENTS-PORT §4.11 contrast): the hatch is 1 px strokes of
  // --hatch, so it is measured as a stroke against each ground the kit draws (alpha composited), at default contrast.
  it('the 45° hatch, as a 1 px stroke: DESIGN’s --hatch is under 3:1; inside an instrument it is --chart-num, ≥ 3:1 on every kit ground at every contrast', () => {
    const on = (ink: string, ground: string, s: Scheme, more: boolean): number => {
      const g = instrumentColorIn(ground, s, more)
      return contrastRatio(opaque(ink, g), g)
    }
    // DESIGN's own, as the charts outside instruments use it
    expect(SCHEMES.map((s) => two(on(colorIn('hatch', s, false), 'chart-fill', s, false)))).toEqual([1.95, 2.56])
    // the instrument's ink at default contrast, on --chart-fill, --seg-a and --seg-b
    expect(INSTRUMENT_REF).toEqual({ hatch: 'chart-num' })
    const grounds = ['chart-fill', 'seg-a', 'seg-b']
    expect(SCHEMES.map((s) => grounds.map((g) => two(on(instrumentColorIn('hatch', s, false), g, s, false))))).toEqual([
      [5.6, 4.95, 5.28],
      [5.94, 5.54, 5.8],
    ])
    // under Increase Contrast (--chart-num raised by DESIGN, --seg-b stepped to --seg-a)
    expect(SCHEMES.map((s) => grounds.map((g) => two(on(instrumentColorIn('hatch', s, true), g, s, true))))).toEqual([
      [13.97, 12.34, 12.34],
      [13.35, 12.46, 12.46],
    ])
    for (const s of SCHEMES)
      for (const t of ['line-faint', 'chart-line']) {
        const fill = instrumentColorIn('chart-fill', s, true)
        expect(contrastRatio(instrumentColorIn(t, s, true), fill), `${t} ${s}`).toBeGreaterThanOrEqual(3)
      }
  })

  it('instruments.css sets the instrument’s hatch ink on .inst-svg at every contrast, as INSTRUMENT_REF', () => {
    const css = readRules(readFileSync(join(STYLES, 'instruments.css'), 'utf8'))
    const own = css.filter((r) => r.media === null && r.selector === '.inst-svg')
    expect(own).toHaveLength(1)
    const custom = [...own[0]!.decls].filter(([k]) => k.startsWith('--'))
    expect(new Map(custom)).toEqual(new Map(Object.entries(INSTRUMENT_REF).map(([k, v]) => [`--${k}`, `var(--${v})`])))
    // and the hatch is stroked in it
    expect(css.find((r) => r.selector === '.inst-svg .inst-hatch')?.decls.get('stroke')).toBe('var(--hatch)')
  })

  it('instruments.css applies exactly those steps inside .inst-svg, for the OS preference and the High contrast themes', () => {
    const css = readRules(readFileSync(join(STYLES, 'instruments.css'), 'utf8'))
    const want = new Map<string, string>(Object.entries(INSTRUMENT_CONTRAST_MORE_REF).map(([k, v]) => [`--${k}`, `var(--${v})`]))
    want.set('--caution-wash', `color-mix(in srgb, var(--caution) ${INSTRUMENT_CONTRAST_MORE_CAUTION_WASH * 100}%, var(--chart-fill))`)
    const media = css.filter((r) => r.media === '@media (prefers-contrast: more)' && r.selector === '.inst-svg')
    const attr = css.filter((r) => r.media === null && r.selector === ":root[data-contrast='more'] .inst-svg")
    expect(media).toHaveLength(1)
    expect(attr).toHaveLength(1)
    expect(new Map(media[0]?.decls)).toEqual(want)
    expect(new Map(attr[0]?.decls)).toEqual(want)
  })
})

describe('colour maths', () => {
  it('WCAG contrast reference values (black/white 21, equal colours 1, #777 on white 4.48)', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 6)
    expect(contrastRatio('#123456', '#123456')).toBe(1)
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2)
  })
  it('parses hex, rgb()/rgba() in both syntaxes, and oklch()', () => {
    expect(parseColor('#0A64D8')).toEqual([10, 100, 216, 1])
    expect(parseColor('#fff')).toEqual([255, 255, 255, 1])
    expect(parseColor('rgba(10, 100, 216, .09)')).toEqual([10, 100, 216, 0.09])
    expect(parseColor('rgb(10 100 216 / 9%)')).toEqual([10, 100, 216, 0.09])
    expect(() => parseColor('tomato')).toThrow(RangeError)
  })
  it('OKLCH: white and black, and a CSS Color 4 reference (oklch(0.628 0.2577 29.23) is sRGB red)', () => {
    expect(oklchToSrgb(1, 0, 0).map(Math.round)).toEqual([255, 255, 255])
    expect(oklchToSrgb(0, 0, 0).map(Math.round)).toEqual([0, 0, 0])
    expect(oklchToSrgb(0.62796, 0.25768, 29.2339).map(Math.round)).toEqual([255, 0, 0])
  })
  it('ΔE76 of white and black is 100', () => {
    expect(deltaE76('#FFFFFF', '#000000')).toBeCloseTo(100, 3)
  })
})

// ---------------------------------------------------------------------------------------------- theme boot

describe('theme boot (?theme= query, settings enum)', () => {
  it('reads the query: the settings enum and the resolved light / dark; anything else is system', () => {
    expect(themeFromQuery('?theme=dark')).toBe('parchment-dark')
    expect(themeFromQuery('?theme=light')).toBe('parchment-light')
    expect(themeFromQuery('?theme=hc-dark')).toBe('hc-dark')
    expect(themeFromQuery('?theme=parchment-light&x=1')).toBe('parchment-light')
    expect(themeFromQuery('?theme=system')).toBe('system')
    expect(themeFromQuery('')).toBe('system')
    expect(themeFromQuery('?theme=toString')).toBe('system')
    expect(themeFromQuery('?theme=%3Cscript%3E')).toBe('system')
  })
  it('resolves every theme choice; system follows the OS appearance', () => {
    expect(resolveTheme('system', true)).toEqual({ scheme: 'dark', contrast: 'system' })
    expect(resolveTheme('system', false)).toEqual({ scheme: 'light', contrast: 'system' })
    expect(resolveTheme('parchment-dark', false)).toEqual({ scheme: 'dark', contrast: 'system' })
    expect(resolveTheme('parchment-light', true)).toEqual({ scheme: 'light', contrast: 'system' })
    expect(resolveTheme('hc-light', true)).toEqual({ scheme: 'light', contrast: 'more' })
    expect(resolveTheme('hc-dark', false)).toEqual({ scheme: 'dark', contrast: 'more' })
  })
  it('writes data-theme, data-contrast and data-reduced-motion, and clears what no longer applies', () => {
    const root: ThemeRoot = { dataset: {} }
    writeTheme(root, { scheme: 'dark', contrast: 'more' }, true)
    expect({ ...root.dataset }).toEqual({ theme: 'dark', contrast: 'more', reducedMotion: 'true' })
    writeTheme(root, { scheme: 'light', contrast: 'system' }, null)
    expect({ ...root.dataset }).toEqual({ theme: 'light' })
    writeTheme(root, { scheme: 'light', contrast: 'system' }, false)
    expect({ ...root.dataset }).toEqual({ theme: 'light', reducedMotion: 'false' })
  })
})
