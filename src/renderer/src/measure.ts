/**
 * Production text measurement for the §7 layout: canvas `measureText` with the bundled Noto Sans faces
 * (display §7.1). Falls back to the 0.6·f·codepoints rule before a canvas is available.
 */
import { useEffect, useState } from 'react'
import { testMeasure } from './model/layout'

let ctx: CanvasRenderingContext2D | null = null
const cache = new Map<string, number>()
let generation = 0

function context(): CanvasRenderingContext2D | null {
  if (ctx) return ctx
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  ctx = c.getContext('2d')
  return ctx
}

export function measureText(text: string, f: number): number {
  const key = `${generation}|${f}|${text}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const c = context()
  let w: number
  if (c) {
    c.font = `${f}px "Noto Sans", sans-serif`
    w = c.measureText(text).width
  } else w = testMeasure(text, f)
  cache.set(key, w)
  return w
}

/** Re-render once the bundled fonts (Latin, Latin-ext, Devanagari subsets) are loaded so widths are exact. */
export function useFontsReady(): number {
  const [gen, setGen] = useState(generation)
  useEffect(() => {
    let alive = true
    if (typeof document === 'undefined' || !('fonts' in document)) return
    const loads = ['13px "Noto Sans"', '600 13px "Noto Sans"'].flatMap((f) => [
      document.fonts.load(f, 'AsSuMo°′″'),
      document.fonts.load(f, 'āśṛṣṇ'),
      document.fonts.load(f, 'सूचंमंबुगुशुशराकेल'),
    ])
    void Promise.allSettled(loads)
      .then(() => document.fonts.ready)
      .then(() => {
        if (!alive) return
        generation += 1
        cache.clear()
        setGen(generation)
      })
    return () => {
      alive = false
    }
  }, [])
  return gen
}
