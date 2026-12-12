/**
 * Production text measurement for the chart label layout (display §7), measured with the SAME features the chart
 * renders (DESIGN.md §4.3): an off-screen SVG <text> in the UI family (`var(--font-ui)`, so Inter and its Devanagari
 * fallback resolve exactly as in the chart), tabular figures, read by getComputedTextLength(). Canvas measureText
 * cannot apply `tnum`, so it under-measures degree strings such as "18°".
 *
 * Inter is an optical-size (opsz) face: glyph advances change with the size, so widths are measured at the size they
 * are drawn at, never scaled from another size. Results are cached per (fonts generation, weight, size, text).
 * Without a DOM (unit tests) it falls back to the 0.6·f·codepoints rule of model/layout.
 */
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { testMeasure } from './model/layout'

const SVG_NS = 'http://www.w3.org/2000/svg'
let probe: SVGTextElement | null = null
const cache = new Map<string, number>()
let generation = 0

function textProbe(): SVGTextElement | null {
  if (probe?.isConnected) return probe
  if (typeof document === 'undefined' || !document.body) return null
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('width', '1')
  svg.setAttribute('height', '1')
  svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none'
  const t = document.createElementNS(SVG_NS, 'text')
  t.style.fontFamily = 'var(--font-ui)'
  t.style.fontVariantNumeric = 'tabular-nums'
  t.style.letterSpacing = 'normal'
  svg.appendChild(t)
  document.body.appendChild(svg)
  probe = t
  return t
}

/** Advance width in px of `text` set at `f` px and `weight` in the UI family with tabular figures. */
export function measureText(text: string, f: number, weight: 400 | 500 | 600 = 400): number {
  const key = `${generation}|${weight}|${f}|${text}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const t = textProbe()
  let w: number
  if (t) {
    t.style.fontWeight = String(weight)
    t.style.fontSize = `${f}px`
    t.textContent = text
    w = t.getComputedTextLength()
  } else w = testMeasure(text, f)
  cache.set(key, w)
  return w
}

/** Samples that make the browser fetch every bundled face the chart can draw: Latin, IAST, Devanagari. */
const FONT_LOADS: readonly (readonly [string, string])[] = [
  ['400 13px Inter', 'AsSuMo°′″0123456789'],
  ['600 13px Inter', 'AsSuMo°′″0123456789'],
  ['400 13px Inter', 'āīūṛṝḷḹṅñṭḍṇśṣṃḥ'],
  ['600 13px Inter', 'āīūṛṝḷḹṅñṭḍṇśṣṃḥ'],
  ['400 13px "Noto Sans Devanagari"', 'सूचंमंबुगुशुशराकेल०१२३४५६७८९'],
  ['600 13px "Noto Sans Devanagari"', 'सूचंमंबुगुशुशराकेल०१२३४५६७८९'],
]

let loaded: Promise<void> | null = null

/** Loads the faces once per window; the cache is dropped exactly once, when they are in. */
function fontsLoaded(): Promise<void> {
  loaded ??= Promise.allSettled(FONT_LOADS.map(([font, sample]) => document.fonts.load(font, sample)))
    .then(() => document.fonts.ready)
    .then(() => {
      generation += 1
      cache.clear()
    })
  return loaded
}

/** Re-render once the bundled fonts are loaded, so every cached width is the width of the real face. */
export function useFontsReady(): number {
  const [gen, setGen] = useState(generation)
  useEffect(() => {
    let alive = true
    if (typeof document === 'undefined' || !('fonts' in document)) return
    void fontsLoaded().then(() => {
      if (alive) setGen(generation)
    })
    return () => {
      alive = false
    }
  }, [])
  return gen
}

/**
 * Whole-pixel widths for auto-sized boxes laid side by side (the header chips, the toolbar's chart tabs): a box as wide
 * as its text starts the next one on a fraction of a pixel, so its edges and hairline ring fall between device pixels.
 * Each box matching `selector` inside `ref` is given its own natural width rounded up to a whole pixel, before paint;
 * with whole-pixel gaps and a whole-pixel start, every edge in the row lands on a pixel.
 *
 * `mode`: `min` sets `min-width` (a box that never shrinks); `width` sets `width` on a flex item that may still shrink
 * when the row is crowded (`min-width: 0`; its natural width is measured with shrinking off, so a crowded row does not
 * freeze it). Not `flex-basis`: a flex container sizes itself from its items' natural widths, not their bases, so
 * whole-pixel bases in a container sized to the fractional sum would all shrink back to fractions. The widths are
 * taken again when `key` (the boxes' text) changes, when the bundled fonts arrive and on every window resize (zoom
 * changes text widths).
 */
export function useWholePixelWidths(ref: RefObject<HTMLElement | null>, selector: string, key: string, mode: 'min' | 'width' = 'min'): void {
  const fontsGen = useFontsReady()
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const snap = (): void => {
      const boxes = [...root.querySelectorAll<HTMLElement>(selector)]
      for (const el of boxes) {
        if (mode === 'min') el.style.minWidth = ''
        else {
          el.style.width = ''
          el.style.flexShrink = '0'
        }
      }
      const widths = boxes.map((el) => el.getBoundingClientRect().width)
      boxes.forEach((el, i) => {
        const w = widths[i]!
        const whole = Math.ceil(w - 0.005)
        if (mode === 'min') {
          if (w > 0 && whole !== w) el.style.minWidth = `${whole}px`
        } else {
          el.style.flexShrink = ''
          if (w > 0) el.style.width = `${whole}px`
        }
      })
    }
    snap()
    window.addEventListener('resize', snap)
    return () => window.removeEventListener('resize', snap)
  }, [ref, selector, key, mode, fontsGen])
}
