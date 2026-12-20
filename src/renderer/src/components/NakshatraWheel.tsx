/**
 * Nakṣatra wheel (display §9.5, plan-redesign §3.5; docs/spec/redesign/U5.md §5): the sign ring, the 27 nakṣatra
 * sectors with pada ticks and their short names in the label mode (IAST, English or Devanagari), the natal ring (Lagna
 * and the nine grahas), the transit ring inside a dashed separator (D26: `t`-prefixed, upright 500 in text-2, as the
 * chart draws transits) and the Lagna line in its own hue (`--lagna`, saffron; never the accent). The Lagna is marked
 * by that line and its `As` label only.
 *
 * Layout (U5 QA2 #12, #13, QA3 #11, cf2 #12, #13, w2r #2–#4, q1 #2, #6, q2 #2, q3 #1, #2; `placeRing`, `ringStrokes`):
 * each ring is a band (natal r 89–127, transit r 12–79, the dashed separator at 87; only a natal sky the 38 px band cannot
 * hold takes it 6 or 12 px deeper, the separator and the transit band moving in with it, `placeNatalRing`: neither e2e
 * sample does), and every label's whole box stands inside its graha's sign there, 1 px clear of both boundaries, 4 px
 * (6 where it can) from its neighbours side by side or 1 px one above another, and 3 px off the Lagna line on its graha's
 * side of it (the line is an obstacle: the `As` stands beside it, a sign name it would pass moves along its sector, and
 * the line skips the nakṣatra band where it would pass that band's name). Each tick (grahas of one sign closer than 2°
 * or 4 px share one at their mean, their labels one shape: a row, a column or a block two wide; grahas of two signs never
 * do) has one pointer: one straight line from the exact point on the ring's outer circle to its label,
 * the tick its first 4 px and the leader the rest, radial wherever the label can stand on that radius (deeper in the band
 * rather than off it), short where it cannot (a transit label within 9° of its tick on a leader of at most 25 px, two
 * leaders side by side, within 6 px and 20° of parallel, for at most 8 px, `railOf`: rules a sign gives up only where no
 * layout keeps them with every centre 2 px inside, `layBest`), so a tick and its leader never bend or fork. Only where a
 * sign cannot hold its labels, a transit's within its caps (`data-over`: none, a graha in the sliver between the Lagna
 * line and the sign's boundary; crowded, more labels than its sector holds), does a box stand over the boundary, as
 * little as the rest allows, and even then its centre stays 4 px inside its own sign, or, where five grahas crowd one
 * sector (an eclipse season's), as far inside as the sector allows. Ring text is 10
 * units in a 400-unit box drawn at 400 CSS px (≥ 10 px); the retrograde marker is the chart's, in the grammar of the
 * chart beside the wheel (`wheelMarker`: 600 at the chart's marker size, never under the 10 px floor, SCOPE I4; a
 * superscript after a 1 px lead where that chart is M or larger, a suffix raised to the cap line where it is S: DESIGN
 * §4.1, D26). No stroke crosses text.
 *
 * Accessibility: the rings' sign and nakṣatra names are decoration (aria-hidden; their names are in `<title>`). The
 * natal labels are one tab stop with roving focus (arrows, Home, End; Enter or Space selects the graha); each transit
 * is an image named in words ("transit Saturn in Aries, retrograde").
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { NAKSHATRA_NAMES } from '@shared/constants'
import type { ChartResult, DisplaySettings, PlanetId, PointId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { dayArc } from '../instruments/kit/format'
import { resolveDirection } from '../instruments/kit/frames'
import { measureText, useFontsReady } from '../measure'
import { retroShown } from '../model/gochara'
import { MK_LS } from '../model/layout'
import { pointAbbr, pointEnglish, signAbbr, signEnglish } from '../model/names'
import { termLang } from '../model/panchangaDay'
import {
  LABEL_HALF_H,
  WHEEL_C,
  arcPath,
  WHEEL_R,
  breakSegment,
  labelBox,
  lagnaIntervals,
  lagnaStart,
  nakRingLabel,
  RING_PX,
  natalRing,
  placeNatalRing,
  placeRing,
  ringStrokes,
  rovingIndex,
  sectorPath,
  signLabelLon,
  transitRing,
  wheelMarker,
  wheelPoint,
  wheelTheta,
  type Box,
  type PlacedLabel,
  type RingItem,
  type WheelDirection,
  type WheelMarker,
  type WheelOrientation,
} from '../model/wheel'
import { useApp, useSelectionOnly } from '../state'

const NAK_ARC = 360 / 27
const PX = RING_PX
/**
 * The retrograde marker: the chart's, in the grammar of the chart drawn beside the wheel (`wheelMarker`; U5 cohesion
 * #7, q1 #7). U5 cohesion #7 gave it the D1's size (9 px, 10 at DPR 1) but always as a suffix raised 1 px, while the
 * D1 beside it, at M on the Transit view, writes a superscript: `MeR` read as one word beside the D1's `Me` with its
 * raised R. The marker now follows that chart's size class (its drawn edge, `chartEdge`); its tracking is the chart's;
 * its size the chart's at the 10 px floor at least (SCOPE I4, U5 cohesion f3: the 9 px R was the wheel's one text under
 * it).
 */
const MK_TRACK = MK_LS
/** The edge the Transit D1 is designed around (DESIGN §4.1 M): the wheel's grammar until the D1 has drawn. */
export const WHEEL_CHART_EDGE = 400

/** The device pixel ratio, followed as the window moves between screens (as ChartView follows it): the marker's floor. */
function useDpr(): number {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const on = (): void => setDpr(window.devicePixelRatio || 1)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [dpr])
  return dpr
}

/** The sign (0 = Meṣa) a longitude falls in: a lookup for the audits' data attributes, not a reckoning (D24). */
const signOfLon = (lon: number): number => Math.floor((((lon % 360) + 360) % 360) / 30) % 12

/** The middle of an engine day arc (unwrapped lo ≤ hi), where its graha's natal label is placed; null for none. */
const arcMid = (a: { lo: number; hi: number } | null): number | null => (a ? (((a.lo + a.hi) / 2) % 360 + 360) % 360 : null)

type Placed = PlacedLabel<PointId> & {
  abbr: string
  /** The retrograde marker letter (`R`, `व`), or '' when none, and its grammar (`wheelMarker`). */
  mk: string
  marker: WheelMarker
  name: string
}

/** How far a label's box rises above its centre: the 10 px line, or its marker's (`WheelMarker.top`). */
const labelTop = (mk: string, m: WheelMarker): number => (mk ? m.top : LABEL_HALF_H)

/** Width of an abbreviation and its marker after its lead, as drawn (Chromium tracks after the last glyph too). */
function labelWidth(abbr: string, mk: string, weight: 500 | 600, m: WheelMarker): number {
  return measureText(abbr, PX, weight) + (mk ? m.lead + measureText(mk, m.px, 600) + MK_TRACK * [...mk].length : 0)
}

/**
 * A ring's layout found before from the same input (`key`), else `lay()` kept under it (the oldest of 24 goes first). A
 * layout is a pure function of its items, its band and the wheel's turn, so a wheel mounted again (a view switched,
 * Traditional ⇄ Strands) reuses it.
 */
function laidOut<V>(cache: Map<string, V>, key: string, lay: () => V): V {
  const hit = cache.get(key)
  if (hit) return hit
  const r = lay()
  const oldest = cache.keys().next()
  if (cache.size >= 24 && !oldest.done) cache.delete(oldest.value)
  cache.set(key, r)
  return r
}

/** What a ring's layout is found from: the wheel's turn and each label's longitude, widths and rise. */
const ringKey = (items: readonly RingItem<PointId>[], o: WheelOrientation, d: WheelDirection, asc: number): string => `${o} ${d} ${asc} ${items.map((it) => `${it.item}:${it.lon}:${it.w}:${it.bare}:${it.top}`).join(' ')}`

/** The natal layouts already found (`placeNatalRing` searches up to three bands), by what they were laid out from. */
const natalCache = new Map<string, { labels: PlacedLabel<PointId>[]; sep: number }>()

/** The natal ring and its separator (`placeNatalRing`), from the cache when the same labels were laid out before. */
function natalPlaced(items: readonly RingItem<PointId>[], o: WheelOrientation, d: WheelDirection, asc: number): { labels: PlacedLabel<PointId>[]; sep: number } {
  return laidOut(natalCache, ringKey(items, o, d, asc), () => placeNatalRing(items, o, d, asc, asc))
}

/**
 * The transit layouts already found (`placeRing`), by what they were laid out from (review 2 of the close-out wave: laid
 * out afresh on every mount, the reference chart's transit ring took about 80 ms of each Strands first paint, IN-strands
 * §11).
 */
const transitCache = new Map<string, PlacedLabel<PointId>[]>()

/** The transit ring's labels in the band inside the separator `sep` (`placeRing`), from the cache when laid out before. */
function transitPlaced(items: readonly RingItem<PointId>[], sep: number, o: WheelOrientation, d: WheelDirection, asc: number): PlacedLabel<PointId>[] {
  return laidOut(transitCache, `${sep} ${ringKey(items, o, d, asc)}`, () => placeRing(items, transitRing(sep), o, d, asc, asc))
}

/**
 * One ring's labels, measured (`items`, to place) and named (`named`, once placed): natal 600 with the Lagna; transits
 * 500 with the chart's `t` prefix (D26, display §9.4), so the wheel names a transit as the D1 beside it does. Under an
 * unknown birth time the natal ring has no Lagna, and a natal graha with a day arc is placed about the arc's middle and
 * named by its arc's signs where they differ (R-K; IN-strands §9): never at, or by, the working chart's noon value.
 */
function ringItems(chart: ChartResult, isTransit: boolean, display: DisplaySettings, marker: WheelMarker): { items: RingItem<PointId>[]; named: (placed: readonly PlacedLabel<PointId>[]) => Placed[] } {
  const weight = isTransit ? 500 : 600
  const arcOf = (code: PointId): ReturnType<typeof dayArc> => (isTransit || code === 'As' ? null : dayArc(chart, code))
  const codes: PointId[] = [...(isTransit || chart.unknownTime ? [] : (['As'] as PointId[])), ...PLANET_IDS]
  const retroOf = (code: PointId): boolean => code !== 'As' && retroShown(chart, code as PlanetId, display)
  const mkOf = (code: PointId): string => (retroOf(code) ? (display.labels.script === 'hi' ? 'व' : 'R') : '')
  const abbrOf = (code: PointId): string => `${isTransit ? 't' : ''}${pointAbbr(code, display)}`
  // A transit's width without its `t` too (`RingItem.bare`): a sign too crowded for its labels sets them so (`LADDER`).
  const items = codes.map((code) => ({
    item: code,
    lon: code === 'As' ? chart.lagna.lon : arcMid(arcOf(code)) ?? chart.bodies[code as PlanetId].lon,
    w: labelWidth(abbrOf(code), mkOf(code), weight, marker),
    ...(isTransit ? { bare: labelWidth(pointAbbr(code, display), mkOf(code), weight, marker) } : {}),
    top: labelTop(mkOf(code), marker),
  }))
  const named = (placed: readonly PlacedLabel<PointId>[]): Placed[] =>
    placed.map((l) => {
      const code = l.item
      const mk = mkOf(code)
      const who = code === 'As' ? 'Lagna' : pointEnglish(code)
      const arc = arcOf(code)
      const lo = arc ? signOfLon(arc.lo) : null
      const hi = arc ? signOfLon(arc.hi) : null
      const where = lo !== null && hi !== null && lo !== hi ? `in ${signEnglish(lo)} to ${signEnglish(hi)} over the birth date` : `in ${signEnglish(code === 'As' ? chart.lagna.sign : chart.bodies[code as PlanetId].sign)}`
      return { ...l, abbr: l.bare ? pointAbbr(code, display) : abbrOf(code), mk, marker, name: `${isTransit ? 'transit ' : ''}${who} ${where}${mk ? ', retrograde' : ''}` }
    })
  return { items, named }
}

/** The rotation of a nakṣatra label: tangential, turned so it never reads upside down. */
function nakRotation(mid: number, o: WheelOrientation, d: WheelDirection, asc: number): number {
  let rot = wheelTheta(mid, o, d, asc) + 90
  rot = ((rot % 360) + 360) % 360
  return rot > 90 && rot < 270 ? rot - 180 : rot
}

/** The sign labels' longitudes: each sector's middle, or moved along its sector off the Lagna line (`signLabelLon`). */
function signLabelLons(script: DisplaySettings['labels']['script'], o: WheelOrientation, d: WheelDirection, asc: number): number[] {
  return Array.from({ length: 12 }, (_, s) => signLabelLon(s, measureText(signAbbr(s, script), PX, 500), asc, o, d, asc))
}

/** Text boxes of the sign labels, for the Lagna line's breaks (a guard: the labels already stand off the line). */
function signTextBoxes(lons: readonly number[], script: DisplaySettings['labels']['script'], o: WheelOrientation, d: WheelDirection, asc: number): Box[] {
  return lons.map((lon, s) => {
    const [x, y] = wheelPoint(lon, WHEEL_R.signLabel, o, d, asc)
    const w = measureText(signAbbr(s, script), PX, 500)
    return { x0: x - w / 2 - 1, y0: y - 7, x1: x + w / 2 + 1, y1: y + 7 }
  })
}

/** A ring label: the abbreviation and, when retrograde, its marker (a `mk` tspan in the chart's grammar, `wheelMarker`). */
function LabelText({ l, className }: { l: Placed; className: string }): React.JSX.Element {
  return (
    // data-bare: a transit label set without its `t` on the ladder's last rung (`LADDER`), for the D26 audit.
    <text x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central" className={className} data-bare={l.bare ? '1' : undefined}>
      {l.abbr}
      {l.mk && (
        <tspan className="mk" dx={l.marker.lead} dy={-l.marker.rise} style={{ fontSize: `${l.marker.px}px`, letterSpacing: `${MK_TRACK}px` }} data-sup={l.marker.sup ? '1' : '0'}>
          {l.mk}
        </tspan>
      )}
      <title>{l.name}</title>
    </text>
  )
}

/**
 * One legend key in the Overview legend's grammar (DESIGN §5 Legend; cohesion review 5): a drawn sample of the mark,
 * 14 px high, then its words, 6 px apart. `text` is the key's plain text (the sample's letters, then the words), for
 * layout and for the e2e.
 */
export interface CaptionKey {
  text: string
  swatch: React.ReactNode
  words: React.ReactNode
}

/** The paper between two keys of a legend line (DESIGN §5 Legend: 16 px, no separator glyph). */
export const KEY_GAP_PX = 16

/** A legend sample: an svg `width` wide and 14 high, painting outside its box where a mark reaches past it. */
export function swatch(width: number, inner: React.ReactNode): React.JSX.Element {
  const w = Math.ceil(width)
  return (
    <svg className="lg-sw" width={w} height="14" viewBox={`0 0 ${w} 14`} aria-hidden="true">
      {inner}
    </svg>
  )
}

/**
 * The wheel's legend (U5 QA2 #4, QA3 #4, cf2 #4; cohesion review 5: drawn samples, not words naming colours): the
 * Lagna's saffron line, then the dashed ring the transits stand inside (or, before the transit chart arrives, the three
 * rings); with an unknown birth time the Lagna is the working chart's.
 */
export function wheelCaption(withTransits: boolean, lagnaVaries: boolean): CaptionKey[] {
  // under an unknown birth time the wheel draws no Lagna (R-K; IN-strands §9), so the caption keys none
  return [
    ...(lagnaVaries ? [] : [{ text: 'Lagna', swatch: swatch(16, <line className="lg-lagna" x1="4" y1="13" x2="12" y2="1" />), words: 'Lagna' }]),
    withTransits
      ? { text: 'transits inside', swatch: swatch(16, <path className="lg-sep" d="M1 12.5A16 16 0 0 1 15 2.5" />), words: 'transits inside' }
      : {
          text: 'signs, nakṣatras, grahas',
          swatch: swatch(
            16,
            <>
              <path className="lg-ring3" d="M1 3.5A15 15 0 0 1 15 1.5" />
              <path className="lg-ring3" d="M1 8A15 15 0 0 1 15 6" />
              <path className="lg-ring3" d="M1 12.5A15 15 0 0 1 15 10.5" />
            </>,
          ),
          words: (
            <>
              signs, <span lang="sa-Latn">nakṣatras</span>, grahas
            </>
          ),
        },
  ]
}

/**
 * Lines for one legend (U5 cf2 #4): the keys' measured widths and the gap between keys, in the fewest lines the width
 * allows, balanced (the partition whose longest line is shortest). A key never breaks.
 */
export function captionLines(widths: readonly number[], sep: number, avail: number): number[][] {
  const n = widths.length
  if (n === 0) return []
  const lineW = (a: number, b: number): number => widths.slice(a, b).reduce((x, y) => x + y, 0) + sep * (b - a - 1)
  let best: { lines: number[][]; count: number; max: number } | null = null
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const lines: number[][] = [[0]]
    for (let k = 1; k < n; k++) {
      if (mask & (1 << (k - 1))) lines.push([k])
      else lines[lines.length - 1]!.push(k)
    }
    const ws = lines.map((l) => lineW(l[0]!, l[l.length - 1]! + 1))
    // A line of one key that is wider than the room still counts as fitting: nothing narrower can be made of it.
    const fits = lines.every((l, i) => ws[i]! <= avail + 0.5 || l.length === 1)
    if (!fits) continue
    const max = Math.max(...ws)
    if (!best || lines.length < best.count || (lines.length === best.count && max < best.max - 1e-6)) best = { lines, count: lines.length, max }
  }
  return best?.lines ?? widths.map((_, k) => [k])
}

/**
 * A chart's legend (U5 QA3 #4, #10, cf2 #4; cohesion review 5): the Overview legend's keys (a drawn sample, its words)
 * on one line, KEY_GAP_PX apart; a legend wider than the caption breaks into balanced lines at key boundaries, chosen
 * from the keys' measured widths before paint (`captionLines`).
 *
 * Only a legend in sight is measured (U5 q2 #1: a legend whose keys changed while its view was hidden, in a hidden
 * `<Activity>` or a chart tab detached from the document, read every key as 0 px wide and set all seven on one 665 px
 * line in a 400 px caption; shown again at the same width, nothing measured it again). A measure is refused while the
 * legend has no box or any key reads 0 px, and the legend is measured again each time it comes into sight (`shown`).
 */
export function CaptionKeys({ keys }: { keys: readonly CaptionKey[] }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const fonts = useFontsReady()
  // The caption's width, and how many times it has come into sight (a box after none) since this legend mounted.
  const [room, setRoom] = useState({ w: 0, shown: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let last = 0
    const read = (): void => {
      const w = el.getClientRects().length > 0 ? el.getBoundingClientRect().width : 0
      if (w === last) return
      const appeared = last === 0
      last = w
      if (w > 0) setRoom((r) => ({ w, shown: appeared ? r.shown + 1 : r.shown }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const sig = `${room.shown}|${room.w}|${fonts}|${keys.map((k) => k.text).join('\u0001')}`
  const [lay, setLay] = useState<{ sig: string; n: number; lines: number[][] } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !room.w || lay?.sig === sig || el.getClientRects().length === 0) return
    const widths = keys.map((_, k) => el.querySelector<HTMLElement>(`.cap-k[data-k="${k}"]`)?.getBoundingClientRect().width ?? 0)
    if (widths.some((w) => !(w > 0))) return
    // `captionLines` lets a line run 0.5 px over the room it is given; the caption's own width is the limit (a line
    // over it would wrap, `.cap-line`).
    setLay({ sig, n: keys.length, lines: captionLines(widths, KEY_GAP_PX, room.w - 0.5) })
  }, [sig, room.w, keys, lay])
  // Until measured, the lines last measured for as many keys (the legend coming back into sight keeps its lines while
  // it is measured again); before any, one line.
  const lines = lay && (lay.sig === sig || lay.n === keys.length) ? lay.lines : [keys.map((_, k) => k)]
  return (
    <span ref={ref} className="cap-rows">
      {lines.map((line, i) => (
        <span key={i} className="cap-line">
          {line.map((k) => (
            <span key={k} className="cap-k lk" data-k={k}>
              {keys[k]!.swatch}
              <span>{keys[k]!.words}</span>
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

/**
 * `chartEdge`: the drawn edge of the chart beside the wheel (the Transit D1's), whose size class sets the retrograde
 * marker's grammar (`wheelMarker`); WHEEL_CHART_EDGE until that chart has drawn.
 */
export function NakshatraWheel({ natal, transit, title, caption, chartEdge = WHEEL_CHART_EDGE }: { natal: ChartResult; transit: ChartResult | null; title: string; caption?: readonly CaptionKey[]; chartEdge?: number }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select } = useSelectionOnly()
  const fonts = useFontsReady()
  // under an unknown time the Lagna varies over the date: no Lagna turns the wheel, Meṣa stands at the top (IN-strands §9)
  const lagnaTurn = display.wheel.orientation === 'lagna-left' && !!natal.unknownTime
  const o = lagnaTurn ? 'aries-top' : display.wheel.orientation
  // ruling I2 (docs/spec/redesign/IC.md §15.2): 'auto' turns the wheel the way the chart style reads
  const d = useMemo(() => resolveDirection(display.chartStyle, display.wheel.direction), [display.chartStyle, display.wheel.direction])
  const asc = natal.lagna.lon
  const script = display.labels.script
  const pt = (lon: number, r: number): readonly [number, number] => wheelPoint(lon, r, o, d, asc)
  const dpr = useDpr()
  // A Devanagari label's mark (व) in the chart's Devanagari grammar: a superscript, its headline 2 px over its name's.
  const marker = useMemo(() => wheelMarker(chartEdge, dpr, script === 'hi'), [chartEdge, dpr, script])

  // The natal ring first: its band is as deep as its labels need (`placeNatalRing`, U5 q2 #2), and the separator and the
  // transit ring stand inside it. It depends on the natal chart alone, so a new transit date never moves a natal label.
  const natalLay = useMemo(() => {
    void fonts
    const ring = ringItems(natal, false, display, marker)
    const placed = natalPlaced(ring.items, o, d, asc)
    return { labels: ring.named(placed.labels).sort((a, b) => a.shownLon - b.shownLon), sep: placed.sep }
  }, [natal, fonts, display, marker, o, d, asc])
  const natalLabels = natalLay.labels
  const sep = natalLay.sep
  const transitG = useMemo(() => transitRing(sep), [sep])
  const transitLabels = useMemo(() => {
    void fonts
    if (!transit) return []
    const ring = ringItems(transit, true, display, marker)
    return ring.named(transitPlaced(ring.items, sep, o, d, asc))
  }, [transit, fonts, display, marker, sep, o, d, asc])

  // Roving focus over the natal labels in angular order.
  const [active, setActive] = useState(0)
  const [focused, setFocused] = useState<number | null>(null)
  const refs = useRef<(SVGGElement | null)[]>([])
  const onKey = (e: KeyboardEvent<SVGGElement>, i: number, code: PointId): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const sel = selection?.kind === 'graha' && selection.code === code
      select(sel ? null : { kind: 'graha', code })
      return
    }
    const j = rovingIndex(e.key, i, natalLabels.length)
    if (j === null) return
    e.preventDefault()
    setActive(j)
    refs.current[j]?.focus()
  }

  const signLons = useMemo(() => {
    void fonts
    return signLabelLons(script, o, d, asc)
  }, [fonts, script, o, d, asc])
  // The Lagna line: from the transit ring's inside (or its separator, where the line withdrew from a transit sign too
  // crowded for it, `lagnaStart`) to the sign ring's rim, skipping the nakṣatra band where it would pass that band's
  // name; the labels already stand 3 px off it, and it breaks around any it would still meet (1 px).
  const lagnaSegs = useMemo(() => {
    void fonts
    // no Lagna under an unknown birth time (R-K; T1-03, T1-05 States: no Lagna radial)
    if (natal.unknownTime) return []
    const boxes: Box[] = [...natalLabels, ...transitLabels].map((l) => labelBox(l, 1)).concat(signTextBoxes(signLons, script, o, d, asc))
    return lagnaIntervals(asc, (i) => measureText(nakRingLabel(i, mode), PX, 400), lagnaStart(transitLabels)).flatMap(([r0, r1]) => {
      const a = wheelPoint(asc, r0, o, d, asc)
      const b = wheelPoint(asc, r1, o, d, asc)
      return breakSegment(a, b, boxes).map(([t0, t1]) => [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1] as const)
    })
  }, [fonts, natal.unknownTime, natalLabels, transitLabels, signLons, script, mode, o, d, asc])
  // One tick per group of close grahas (none for the Lagna, its line is its mark), each with one pointer: the tick, then
  // its leader on the same line.
  const natalStrokes = useMemo(() => ringStrokes(natalLabels, natalRing(sep), o, d, asc, asc, (l) => l.item === 'As'), [natalLabels, sep, o, d, asc])
  const transitStrokes = useMemo(() => ringStrokes(transitLabels, transitG, o, d, asc, asc), [transitLabels, transitG, o, d, asc])
  // A sign's group (`LADDER`): its ticks each at its graha's own longitude, and the bracket on their inner ends that its
  // one pointer starts from.
  // Under an unknown birth time a natal graha with a day arc has no tick: the arc is its mark (R-K; IN-strands §9).
  const ranged = (item: PointId): boolean => item !== 'As' && dayArc(natal, item) !== null
  const ticks = (s: typeof natalStrokes, cls: string, skip: (item: PointId) => boolean = () => false): React.JSX.Element[] =>
    s.ticks.flatMap((t) => (t.members.every((m) => skip(m.item)) ? [] : [t])).flatMap((t) => [
      ...t.pieces.map(([[x1, y1], [x2, y2]], k) => (
        // The signs of the tick's grahas (one: a tick never holds two signs, U5 cf2 #12) and the grahas, for the audits.
        <line key={`${t.lon}-${k}`} x1={x1} y1={y1} x2={x2} y2={y2} className={`wheel-tick ${cls}`} data-signs={[...new Set(t.members.map((m) => signOfLon(m.lon)))].join(' ')} data-bodies={t.members.map((m) => m.item).join(' ')} />
      )),
      ...(t.bracket ? [<path key={`${t.lon}-b`} d={t.bracket.d} className={`wheel-bracket ${cls}`} data-r={t.bracket.r} data-signs={[...new Set(t.members.map((m) => signOfLon(m.lon)))].join(' ')} data-span={t.span?.map((x) => x.toFixed(4)).join(' ')} />] : []),
    ])
  const leader = (s: typeof natalStrokes, l: Placed, cls: string): React.JSX.Element | null => {
    const ld = s.leaders.get(l)
    return ld ? <path d={ld.d} className={`wheel-leader ${cls}`} data-kind={ld.kind} /> : null
  }
  // A natal graha drawn as its day arc: its label leads to the arc's middle, one leader line from the arc (where its tick
  // would start) to the label, in the leader's ink; a sign's group from its bracket's anchor (IN-strands §9).
  const rangeLeader = (l: Placed): React.JSX.Element | null => {
    const t = natalStrokes.ticks.find((x) => x.members.includes(l))
    if (!t?.pointer || t.members[0] !== l) return null
    const g = 'bracket' in t
    const a = g ? wheelPoint(t.lon, WHEEL_R.nakInner, o, d, asc) : t.pieces[0]![0]
    const pts = g ? [a, t.pointer.t, t.pointer.e] : [a, t.pointer.e]
    return <path d={pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('')} className="wheel-leader natal" data-kind="range" data-body={l.item} />
  }
  // Under an unknown birth time a natal graha that moves 1′ or more over the birth date is drawn as its day range on the
  // natal ring's rim in the caution ink (R-K; INSTRUMENTS-PORT §6.6 States), its tick and label where the working chart
  // has it; the range ends are the engine's (`unknownTime.arcs`), never a noon value.
  const ranges = natal.unknownTime
    ? PLANET_IDS.flatMap((p) => {
        const a = dayArc(natal, p)
        return a ? [{ p, a }] : []
      })
    : []
  const hintId = `${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-hint`
  const activeIdx = Math.min(active, Math.max(0, natalLabels.length - 1))
  const nakLang = termLang(mode)

  return (
    <figure className="wheel">
      <svg viewBox="0 0 400 400" role="group" aria-label={title} className="wheel-svg">
        <title>{lagnaTurn ? `${title}; Meṣa at the top: the Lagna that would turn the wheel varies over the birth date` : title}</title>
        <circle cx={WHEEL_C} cy={WHEEL_C} r={WHEEL_R.signOuter} className="wheel-bg" />
        {Array.from({ length: 12 }, (_, s) => {
          const [x, y] = pt(signLons[s] ?? s * 30 + 15, WHEEL_R.signLabel)
          return (
            <g key={s}>
              <path d={sectorPath(s * 30, s * 30 + 30, WHEEL_R.signInner, WHEEL_R.signOuter, o, d, asc)} className="wheel-sign" />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="wheel-sign-label" aria-hidden="true">
                {signAbbr(s, script)}
                <title>{signEnglish(s)}</title>
              </text>
            </g>
          )
        })}
        {NAKSHATRA_NAMES.map((n, i) => {
          const mid = i * NAK_ARC + NAK_ARC / 2
          const [x, y] = pt(mid, WHEEL_R.nakLabel)
          const rot = nakRotation(mid, o, d, asc)
          return (
            <g key={i}>
              <path d={sectorPath(i * NAK_ARC, (i + 1) * NAK_ARC, WHEEL_R.nakInner, WHEEL_R.nakOuter, o, d, asc)} className="wheel-nak" />
              {[1, 2, 3].map((q) => {
                const lon = i * NAK_ARC + (q * NAK_ARC) / 4
                const [a, b] = pt(lon, WHEEL_R.padaTickInner)
                const [c, e] = pt(lon, WHEEL_R.padaTickOuter)
                return <line key={q} x1={a} y1={b} x2={c} y2={e} className="wheel-pada" />
              })}
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" transform={`rotate(${rot.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`} className="wheel-nak-label" lang={nakLang} aria-hidden="true">
                {nakRingLabel(i, mode)}
                <title>{n.iast}</title>
              </text>
            </g>
          )
        })}
        <circle cx={WHEEL_C} cy={WHEEL_C} r={WHEEL_R.nakInner} className="wheel-inner" />
        {transit && <circle cx={WHEEL_C} cy={WHEEL_C} r={sep} className="wheel-sep" data-r={sep} />}
        {lagnaSegs.map(([x1, y1, x2, y2], k) => (
          <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} className="wheel-lagna" />
        ))}
        <g className="wheel-natal">
          {ranges.map(({ p, a }) => (
            <path key={`range-${p}`} d={arcPath(a.lo, a.hi, WHEEL_R.nakInner - 1, o, d, asc)} className="wheel-range" data-body={p}>
              <title>{`Natal ${pointEnglish(p)}: its range over the birth date`}</title>
            </path>
          ))}
          {ticks(natalStrokes, 'natal', ranged)}
          {natalLabels.map((l, i) => {
            const code = l.item
            const sel = selection?.kind === 'graha' && selection.code === code
            return (
              <g key={code} className={`wheel-body${sel ? ' sel' : ''}`} data-sign={signOfLon(l.lon)} data-shown-sign={signOfLon(l.shownLon)} data-over={l.over}>
                {ranged(code) ? rangeLeader(l) : leader(natalStrokes, l, 'natal')}
                {/* The focus ring: 3 px round the whole label, its raised marker included. */}
                {focused === i && <rect className="wheel-focus" x={l.x - l.w / 2 - 3} y={l.y - l.top - 3} width={l.w + 6} height={l.top + LABEL_HALF_H + 6} rx="3" />}
                <g
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  role="button"
                  tabIndex={i === activeIdx ? 0 : -1}
                  aria-label={l.name}
                  aria-describedby={hintId}
                  aria-pressed={sel}
                  className="wheel-hit"
                  onClick={() => {
                    setActive(i)
                    select(sel ? null : { kind: 'graha', code })
                  }}
                  onKeyDown={(e) => onKey(e, i, code)}
                  onFocus={() => {
                    setActive(i)
                    setFocused(i)
                  }}
                  onBlur={() => setFocused(null)}
                >
                  <LabelText l={l} className={`wheel-label${code === 'As' ? ' as' : ''}`} />
                </g>
              </g>
            )
          })}
        </g>
        {transit && (
          <g className="wheel-transit" role="group" aria-label="Transits">
            {ticks(transitStrokes, 'transit')}
            {transitLabels.map((l) => (
              // data-unit: the labels of one shared tick, one shape (a row, a column or a block two wide).
              <g key={l.item} className="wheel-body" role="img" aria-label={l.name} data-sign={signOfLon(l.lon)} data-shown-sign={signOfLon(l.shownLon)} data-over={l.over} data-unit={l.row ? `${l.row.x.toFixed(2)} ${l.row.y.toFixed(2)}` : undefined}>
                {leader(transitStrokes, l, 'transit')}
                <LabelText l={l} className="wheel-label transit" />
              </g>
            ))}
          </g>
        )}
      </svg>
      <figcaption className="wheel-cap">
        <CaptionKeys keys={caption ?? wheelCaption(!!transit, false)} />
      </figcaption>
      {/* The keyboard hint is for the natal labels' description, not the visible caption. */}
      <span id={hintId} className="visually-hidden">
        Arrow keys move between the natal grahas; Enter selects one.
      </span>
    </figure>
  )
}
