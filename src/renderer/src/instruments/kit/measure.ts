/**
 * Text widths for instrument layouts (INSTRUMENTS-PORT §4.1, §4.11 "measure"; docs/spec/redesign/IK.md §5).
 *
 * Widths are measured as measure.ts measures them (an off-screen SVG `<text>` in the UI family with tabular figures,
 * read by getComputedTextLength; without a DOM, measure.ts's fallback, model/layout's `testMeasure`), but the kit
 * keeps its own cache, keyed by its own fonts generation: that generation turns when `document.fonts.ready` resolves
 * and again on every `loadingdone`, so a face that arrives after the bundled set (Noto Sans Devanagari 500, not in
 * measure.ts's preload) is measured again instead of being read from a width taken with the fallback face. The kit
 * watches from its first measure, not from its first subscriber, which subscribes only after the render that measured:
 * a face that finished loading in between would otherwise be missed (IK.md §5). Every Latin
 * digit is read as `0` first (tabular digits share one advance), so a time or an angle that changes each frame hits
 * the cache. Widths are fractional pixels and every fit compares them with fractional room, the figures the `clipped`
 * audit reads, so a text a fit accepts never clips. A text is measured in the UI family, or in the Devanagari family
 * (`deva`: an SVG text keeps its size; an HTML run under `[lang='sa-Deva']` is set at `DEVA_EM` times it, base.css). The
 * probe is an SVG text, which drops a lone space and a space at either end of a text: `wordGap` gives a word space's
 * advance. This module needs the DOM library (the fit ladder's rule and `DEVA_EM`, which do not, are kit/fit.ts'); the kit's unit tests
 * lay out with model/layout's `testTextWidth`, the same rule as the fallback.
 */
import { useSyncExternalStore } from 'react'
import { testMeasure } from '../../model/layout'

export { DEVA_EM, fitLadder } from './fit'

/** The face a text is measured in: the UI family (Inter) or the Devanagari family (`--font-deva`). */
export type KitFamily = 'ui' | 'deva'

const FAMILY_VAR: Readonly<Record<KitFamily, string>> = { ui: 'var(--font-ui)', deva: 'var(--font-deva)' }

/** A text with every Latin digit read as `0` (tabular figures: one advance for all ten). */
export function digitNormal(text: string): string {
  return text.replace(/[0-9]/g, '0')
}

const SVG_NS = 'http://www.w3.org/2000/svg'
let probe: SVGTextElement | null = null
const cache = new Map<string, number>()
let generation = 0
const listeners = new Set<() => void>()
let watching = false

function textProbe(): SVGTextElement | null {
  if (probe?.isConnected) return probe
  if (typeof document === 'undefined' || !document.body) return null
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('width', '1')
  svg.setAttribute('height', '1')
  svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none'
  const t = document.createElementNS(SVG_NS, 'text')
  t.style.fontVariantNumeric = 'tabular-nums'
  t.style.letterSpacing = 'normal'
  svg.appendChild(t)
  document.body.appendChild(svg)
  probe = t
  return t
}

/**
 * The advance of `text` at `size` px and `weight` in `family` (the UI family by default), in fractional px (digits
 * normalised; cached per kit generation). A lone space, and a space at either end of `text`, measure nothing.
 */
export function kitMeasure(text: string, size: number, weight: 400 | 500 | 600, family: KitFamily = 'ui'): number {
  // watch before the first width is read: a face that finishes loading after it turns the generation (IK.md §5)
  watch()
  const s = digitNormal(text)
  const key = `${generation}|${family}|${weight}|${size}|${s}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const t = textProbe()
  let w: number
  if (t) {
    t.style.fontFamily = FAMILY_VAR[family]
    t.style.fontWeight = String(weight)
    t.style.fontSize = `${size}px`
    t.textContent = s
    w = t.getComputedTextLength()
  } else w = testMeasure(s, size)
  cache.set(key, w)
  return w
}

/** The advance of one word space at `size` px and `weight` in `family`: read between two figures, as the probe drops a lone space. */
export function wordGap(size: number, weight: 400 | 500 | 600 = 400, family: KitFamily = 'ui'): number {
  return kitMeasure('0 0', size, weight, family) - kitMeasure('00', size, weight, family)
}

function bump(): void {
  generation += 1
  cache.clear()
  for (const l of [...listeners]) l()
}

/**
 * Starts watching the page's faces, once (from the first measure or the first subscriber, whichever comes first): every
 * `loadingdone` turns the generation, and so does `ready` if the faces were still loading.
 */
function watch(): void {
  if (watching || typeof document === 'undefined' || !('fonts' in document)) return
  watching = true
  document.fonts.addEventListener('loadingdone', bump)
  // `ready` settles at once when nothing is loading: a turn then would measure again for nothing (IK.md §5)
  if (document.fonts.status === 'loading') void document.fonts.ready.then(bump)
}

function subscribe(cb: () => void): () => void {
  watch()
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** The kit's fonts generation: a layout keyed by it is measured again when a face arrives. */
export function useKitFonts(): number {
  return useSyncExternalStore(
    subscribe,
    () => generation,
    () => 0,
  )
}
