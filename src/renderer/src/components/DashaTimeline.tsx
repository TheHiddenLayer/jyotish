/**
 * Daśā lanes (DESIGN §5 Daśā explorer, §4.7 lanes audit; the prototype's `renderLanes`): the life lane of
 * Mahādaśās, then a funnel into the zoomed MD's Antardaśās and the zoomed AD's Pratyantardaśās, each lane with its
 * axis, the current segment outlined and the now pin. The geometry and its audit are `layoutLanes` (model/dasha.ts);
 * this component measures the panel, measures text with the bundled face and draws. A drawing is `role="img"` with a
 * summary; the tree grid is its accessible alternative.
 *
 * The audit's result is on the SVG (`data-lanes`, JSON: errors, key-only rungs, `+n` run marks, unlabelled runs,
 * chips, pins, the periods drawn selected and each lane's gutter), so the e2e fails on a stroke through text, overlapping text, a pin on a label or a segment with
 * neither its key nor a run mark, without re-deriving the geometry. Every segment's fill carries a `<title>` (labelled
 * or not), and a run mark's title names every member, so each period is one hover away.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { measureText, useFontsReady } from '../measure'
import { LANE_FONT, RUN_DOT, layoutLanes, type Ink, type LaneSpec, type LanesInput } from '../model/dasha'
import type { Numerals, WallParts } from '@shared/format'
import type { DashaPeriod } from '@shared/types'
import type { ZoneSpec } from '../model/time'

const measure = (t: string, px: number, w: 400 | 500 | 600): number => measureText(t, px, w)

let inkCtx: CanvasRenderingContext2D | null = null
const inkCache = new Map<string, readonly [number, number]>()
/**
 * A text's ink above and below its baseline in the drawing's face (canvas TextMetrics `actualBoundingBox*`), so the
 * lanes' text boxes and chips hold every glyph whole, a Devanagari vowel sign included (model/dasha.ts textExtent).
 * Canvas cannot set `tnum`, so the advance stays with measureText; tabular figures change no glyph's height. Cached per
 * fonts generation (useFontsReady), face, weight, size and text; [0, 0] without a canvas (the em box then stands).
 */
function inkIn(family: string, gen: number): Ink {
  return (s, px, w) => {
    const k = `${gen}|${family}|${w}|${px}|${s}`
    const hit = inkCache.get(k)
    if (hit) return hit
    inkCtx ??= document.createElement('canvas').getContext('2d')
    if (!inkCtx) return [0, 0]
    inkCtx.font = `${w} ${px}px ${family}`
    const m = inkCtx.measureText(s)
    const v = [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent] as const
    // The now label changes every minute: the cache is let go now and then rather than grow for the session.
    if (inkCache.size > 4000) inkCache.clear()
    inkCache.set(k, v)
    return v
  }
}

/**
 * The run mark's ink box about its origin, [left, top, right, bottom] (canvas TextMetrics `actualBoundingBox*`: up is
 * negative), `•` in the key's face as the drawing sets it (model/dasha.ts `LanesInput.dotInk`); undefined without a
 * canvas (its advance over the em box then stands).
 */
function dotInkIn(family: string): readonly [number, number, number, number] | undefined {
  inkCtx ??= document.createElement('canvas').getContext('2d')
  if (!inkCtx) return undefined
  inkCtx.font = `${LANE_FONT.key.w} ${LANE_FONT.key.px}px ${family}`
  const m = inkCtx.measureText(RUN_DOT)
  return [-m.actualBoundingBoxLeft, -m.actualBoundingBoxAscent, m.actualBoundingBoxRight, m.actualBoundingBoxDescent]
}

/** Width of the drawing: the element's content box, re-read on resize (DESIGN §2.3 measured drawings). */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const read = (): void => setW(Math.max(0, Math.floor(el.clientWidth)))
    read()
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(read)
    })
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])
  return [ref, w]
}

export function DashaLanes(props: {
  lanes: readonly LaneSpec[]
  now: number
  jdBirth: number
  /** The birth's wall time in `zone` from the entered civil time (model/dasha.ts `LanesInput.birthWall`). */
  birthWall?: WallParts
  zone: ZoneSpec
  forms: (p: DashaPeriod) => readonly string[]
  title: (p: DashaPeriod) => string
  preTitle: (p: DashaPeriod) => string
  nowText: string
  nowYear: string
  /** The display's numerals for the dates, ticks and birth year the drawing writes. */
  numerals: Numerals
  /** A picked seed's shift of every boundary (model/dasha.ts `LanesInput.shift`), null otherwise. */
  shift: readonly [number, number] | null
  /** The drawing's accessible name. */
  label: string
}): React.JSX.Element {
  const [ref, W] = useWidth()
  const fonts = useFontsReady()
  // The face the drawing's texts are set in (dashas.css: `var(--font-ui)`), read where the drawing is.
  const [family, setFamily] = useState('')
  useLayoutEffect(() => {
    const el = ref.current
    if (el) setFamily(getComputedStyle(el).getPropertyValue('--font-ui').trim() || getComputedStyle(el).fontFamily)
  }, [ref, fonts])
  const ink = useMemo(() => (family ? inkIn(family, fonts) : undefined), [family, fonts])
  // Read once the fonts have loaded (`fonts` changes then), so the dot is the bundled face's, not a fallback's.
  const dotInk = useMemo(() => {
    void fonts
    return family ? dotInkIn(family) : undefined
  }, [family, fonts])
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const { lanes, now, jdBirth, birthWall, zone, forms, title, preTitle, nowText, nowYear, numerals, shift } = props
  const layout = useMemo(() => {
    void fonts
    if (W < 200 || !lanes.length) return null
    const inp: LanesInput = { W, now, jdBirth, birthWall, zone, lanes, forms, title, preTitle, nowText, nowYear, numerals, measure, ink, dotInk, shift }
    return layoutLanes(inp)
  }, [W, now, jdBirth, birthWall, zone, lanes, forms, title, preTitle, nowText, nowYear, numerals, fonts, ink, dotInk, shift])
  const audit = layout ? JSON.stringify({ errors: layout.errors, keyOnly: layout.keyOnly, yearOnly: layout.yearOnly, marks: layout.marks, unlabeled: layout.unlabeled, chips: layout.chips, pins: layout.pins, selected: layout.selected, gutters: layout.gutters }) : undefined
  const hatch = `pre-${uid}`
  return (
    <div ref={ref} className="lanes-draw">
      {layout && (
        <svg className="tl" width={layout.W} height={layout.H} viewBox={`0 0 ${layout.W} ${layout.H}`} role="img" aria-label={props.label} data-lanes={audit}>
          <defs>
            <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line className="hatch" x1="0" y1="0" x2="0" y2="5" />
            </pattern>
          </defs>
          {layout.prims.map((q, i) => {
            switch (q.k) {
              case 'rect':
                return (
                  <rect key={i} className={q.cls} x={q.x} y={q.y} width={q.w} height={q.h} rx={q.rx} style={q.hatch ? { fill: `url(#${hatch})` } : undefined}>
                    {q.title && <title>{q.title}</title>}
                  </rect>
                )
              case 'line':
                return <line key={i} className={q.cls} x1={q.x1} y1={q.y1} x2={q.x2} y2={q.y2} />
              case 'path':
                return <path key={i} className={q.cls} d={q.d} />
              case 'text':
                return (
                  <text key={i} className={q.t.cls} x={q.t.x} y={q.t.y} textAnchor={q.t.anchor}>
                    {q.t.text}
                  </text>
                )
              case 'label':
                return (
                  <g key={i}>
                    <title>{q.title}</title>
                    {q.rows.map((t, k) => (
                      <text key={k} className={t.cls} x={t.x} y={t.y}>
                        {t.text}
                      </text>
                    ))}
                  </g>
                )
            }
          })}
        </svg>
      )}
    </div>
  )
}
