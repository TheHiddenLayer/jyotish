/**
 * The intake sheet's Sensitivity strip (DESIGN §5 Intake sheet; port of prototype screens.js `renderSens`): the D1
 * Lagna, D9 Lagna and Moon lanes across the birth-time uncertainty window, one row of change ticks per lagna that
 * changes inside it (`04:40:14`, `04:54:33`), and the window row (`04:37 04:52 05:07`). Every edge and value is the
 * engine's (`ChartResult.sensitivity`, astro-core §1.4, D24); the strip only places them on a line.
 *
 * Layout follows the lanes audit (DESIGN §4.7), measured with the faces it draws in (measure.ts; text boxes as getBBox
 * gives them, the font's ascent and descent around the baseline):
 * - the lanes and the axis span the whole column, flush with the panel's other rows at both ends (a gutter for a label
 *   once shortened them all), on one scale;
 * - a lane label is drawn at 10.5 px where it fits its stretch with 3 px of air either side (never in a stretch under
 *   22 px, the prototype's rule), else at 10 px with 2 px of air, clear of the birth line (the current stretch's label
 *   sits in the wider half beside it). A stretch too narrow even for that (a sign entered a minute before the window
 *   ends) is named at 10 px just under its own lane, centred under it or, at an end of the window, ending at that end, so
 *   it reads as the lane's and never as a row name's value (it once sat in the row-name column, `D9 Lagna  Le`); the
 *   lane's row grows by that line. The birth's own stretch is always named: when the birth line leaves neither half
 *   room for its label, the label sits under the lane beside the line, in the wider half, 3 px from the line's foot. Side-by-side slivers whose labels do not all fit are named once, as a run (`Le–Aq`).
 *   Every stretch names its value and its span in its title (`D9 Lagna Li from 06:49:28`). Only a stretch with the
 *   birth's own value wears the accent: a lane that changes too often to list is drawn neutral (`birthValue`);
 * - the change rows come first under the lanes, then the window row, so a change tick runs from just under the lanes
 *   down to 2 px above its own label and no tick ever reaches the window row: both ends of the window and the birth's
 *   reading are always drawn (a window row under the lanes had to drop an end whenever a tick passed through it). No
 *   stroke enters a text box and nothing is knocked out (DESIGN keeps the knock-out for the now pin). A band of
 *   `TICK_BAND` px between the lanes and the first change line keeps every tick long enough to read as one (model/
 *   intakeView `layoutAxis`, `windowLine`). An end the clock may not have shown (a clock change inside the window;
 *   Requests: E12) is said as its distance from the birth (`−60 min`);
 * - a D1 change is always a D9 change too (a sign boundary is a navāṃśa boundary): each row draws its own (the D9 row
 *   once left it to the D1 row and read as if the D9 lagna held through it; QA W2A item 5). The D9 one's label stands
 *   right under the D1 one's, in the same box, so the two read as a column with no tick between them, or, crowded,
 *   two lines down at least, its tick from under the D1 label (model/intakeView `AxisMark.twin`);
 * - each change row lays its labels out on one line, or two when they crowd (model/intakeView `layoutAxis`: first the
 *   changes that begin and end the birth's own stretch, then the most labels that fit, those nearest the birth first;
 *   a label is centred on its tick, or starts or ends at it where
 *   centring would leave the strip or crowd it). Axis lines are 18 px apart (the prototype's row), and a row's name is
 *   centred on its lines, so its second line is plainly its own, never an unnamed row of its own. No tick ever runs
 *   through a change label. A change that still cannot be labelled keeps a short stub under the lanes, its time in its
 *   title, and the row says `+n more` under its name; the sentence below gives the count and the span. A change after a
 *   clock change carries its new offset (types/sensitivity `birthWallMs`).
 *
 * The strip is a picture of the sentence the sheet prints under it (model/intakeView `sensitivitySentence`), which
 * says the same in words: it is hidden from assistive technology.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import type { SensitivityChange, SensitivityFact, SensitivityResult } from '@shared/types'
import { measureText, useFontsReady } from '../measure'
import {
  birthBounds,
  birthValue,
  changedOffsetMinutes,
  changeRanks,
  factOf,
  fromRecordedTimeText,
  laneSegments,
  layoutAxis,
  placeRowLabels,
  sliverLabels,
  wallClockText,
  windowChanges,
  windowEndText,
  windowLabels,
  windowLine,
  type AxisGeometry,
  type AxisMark,
  type ClockFormat,
  type LaneSegment,
  type PlacedLabel,
} from '../model/intakeView'

/** The label column (74) and its gap (10): the prototype's `W = clientWidth − 84`. */
const LABEL_W = 84
const LANE_H = 18
/**
 * A lane label's rungs (prototype `.s-t`, `.s-ct` at 10.5 px): the size, the air kept inside the stretch's ring each
 * side, and the narrowest stretch the rung labels at all. The second rung is the data-text floor, 10 px (SCOPE I4: it
 * was 9 px), with less air (birthform.css `.s-t.sm`).
 */
const LANE_RUNGS: readonly { f: number; air: number; min: number; cls: string }[] = [
  { f: 10.5, air: 3, min: 22, cls: '' },
  { f: 10, air: 2, min: 0, cls: ' sm' },
]
/** A label under its lane (a stretch too narrow for one inside): 10 px (the floor), 2 px under the ring, its line 13
 *  high, so the label's box (getBBox: 9.7 up, 2.4 down) lies 2 px from its own lane and 5 px from the next one (the
 *  lane's row grows from 24 to 37). */
const UNDER_F = 10
const UNDER_AIR = 2
const UNDER_H = 13
/** The axis lines (each change row's one or two, then the window row): 18 apart (the prototype's `.sens-row` 18 high),
 *  the text baseline 13 down, so a 10 px label's box (getBBox: 9.7 up, 2.4 down) sits mid-line with 3 px to spare each
 *  side, on the row name's own baseline (11 px at line-height 1, centred in the same 18). */
const AX_ROW = 18
const AX_BASE = 13
const AX_F = 10
/** The room between the lanes and the first change line: every tick crosses it, so none is shorter than 9 px. */
const TICK_BAND = 8
/** A change tick starts just under the Moon lane (the axis starts 3 px under it, then the band)… */
const TICK_TOP = -2
/** …and ends this far above its own label's box (the prototype's 2 px); a stub (a change with no label) is
 *  STUB_LEN long, inside the band. */
const TICK_TAIL = 2
const STUB_LEN = 5
/** Space kept between two labels of a line, and between a tick and a label it runs beside (DESIGN §4.7: labels keep
 *  3 px clear of a mark). */
const LABEL_GAP = 6
const EDGE_CLEAR = 3
/** The tick's half width (1.5 px stroke). */
const TICK_HALF = 0.75
const r1 = (x: number): number => Math.round(x * 10) / 10

const SVG_NS = 'http://www.w3.org/2000/svg'
let boxProbe: SVGTextElement | null = null
const boxCache = new Map<string, { up: number; down: number }>()

/**
 * The text box of `text` at `f` px and `weight` in the UI family, as getBBox gives it (and the lanes audit tests it):
 * how far it reaches above and below the baseline. It is the font's ascent and descent, not the glyphs' ink, so a stroke
 * kept out of it is clear of any glyph. Without a DOM (unit tests), Inter's rounded metrics.
 */
function textBox(text: string, f: number, weight: number, gen: number): { up: number; down: number } {
  const key = `${gen}|${f}|${weight}|${text}`
  const hit = boxCache.get(key)
  if (hit) return hit
  let box = { up: Math.round(0.97 * f), down: Math.round(0.25 * f) }
  if (typeof document !== 'undefined' && document.body) {
    if (!boxProbe?.isConnected) {
      const svg = document.createElementNS(SVG_NS, 'svg')
      svg.setAttribute('aria-hidden', 'true')
      svg.setAttribute('width', '1')
      svg.setAttribute('height', '1')
      svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none'
      boxProbe = document.createElementNS(SVG_NS, 'text')
      boxProbe.style.fontFamily = 'var(--font-ui)'
      boxProbe.style.fontVariantNumeric = 'tabular-nums'
      svg.appendChild(boxProbe)
      document.body.appendChild(svg)
    }
    boxProbe.style.fontSize = `${f}px`
    boxProbe.style.fontWeight = String(weight)
    boxProbe.setAttribute('y', '0')
    boxProbe.textContent = text
    const b = boxProbe.getBBox()
    if (b.height > 0) box = { up: -b.y, down: b.y + b.height }
  }
  boxCache.set(key, box)
  return box
}

export interface SensitivityLanes {
  /** A lagna sign's lane label: `Cn`. */
  sign: (sign: number) => string
  /** A Moon pada's lane label: `Āśleṣā 1`. */
  pada: (padaIndex: number) => string
  /** The display's clock and numerals for every reading. */
  clock: ClockFormat
  /** A UTC offset after a clock change: `UTC−04:00`. */
  offset: (minutes: number) => string
  /** The birth's UTC offset, minutes east (`ChartResult.time.offsetMinutes`). */
  birthOffsetMinutes: number | null
}

interface AxisText {
  key: string
  text: string
  cls: string
  line: number
  box: PlacedLabel
  title?: string
  /** The window row's readings: `from`, `at` (the birth) and `to`. */
  end?: 'from' | 'at' | 'to'
  /** A change's row: `D1`, `D9`. */
  row?: string
}

interface Tick {
  key: string
  x: number
  y0: number
  y1: number
  title: string
  stub: boolean
  /** Its change's row: `D1`, `D9`. */
  row: string
}

/** One change on the axis, in its own lagna's row. */
interface Change {
  c: SensitivityChange
  x: number
  /** The index, in the D1 row, of the D1 change at this D9 change's instant (null: none). */
  twin: number | null
}

/** A lane: its row name, the engine's fact, and how its values are named. */
interface LaneDef {
  key: string
  label: string
  f: SensitivityFact
  name: (v: number) => string
}

/** A stretch's label as drawn: inside its ring (centred), or under the lane (`under`; anchored at an end of the window). */
interface LaneLabel {
  x: number
  anchor: 'middle' | 'start' | 'end'
  cls: string
  under: boolean
  /** The text drawn when it is not the stretch's own value: a run of slivers named once, `Le–Aq`. */
  text?: string
}

interface LaidStretch {
  g: LaneSegment
  a: number
  b: number
  text: string
  label: LaneLabel | null
}

/**
 * The strip, and under it `Expand` where the host passes `onExpand` (IN-sandhi §2): the intake's entry to the Overview's
 * Sandhi state (the host submits the sheet and calls `openSandhiState`, instruments/sandhi/open.ts). `expandWait`: why
 * Expand cannot act now (the strip is not the data as entered; SCOPE C134, U3 §1 The opening tab): it is drawn
 * `aria-disabled` and stays operable, titled with why, and the host's `onExpand` says why. The drawing is hidden from
 * assistive technology (the sentence under it says it); the button is not.
 */
export function SensitivityStrip({ s, names, onExpand, expandWait = null }: { s: SensitivityResult; names: SensitivityLanes; onExpand?: () => void; expandWait?: string | null }): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(400)
  const fontsGen = useFontsReady()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const uMs = s.uncertaintySec * 1000
  // One scale for every row: the whole column after the row names.
  const W = Math.max(120, width - LABEL_W)
  const X = (ms: number): number => ((ms + uMs) / (2 * uMs)) * (W - 1) + 0.5
  const birthX = Math.round(X(0)) + 0.5
  const snap = (ms: number): number => Math.round(X(ms)) + 0.5

  /** A change's time as the strip writes it: the wall reading (with its new offset after a clock change), or its distance. */
  const timeOf = (c: { atMs: number; wallMs: number | null }): string => {
    if (c.wallMs === null) return ''
    const o = changedOffsetMinutes(s, names.birthOffsetMinutes, c.atMs, c.wallMs)
    return `${wallClockText(c.wallMs, names.clock)}${o !== null ? ` ${names.offset(o)}` : ''}`
  }
  const spokenTime = (c: { atMs: number; wallMs: number | null }): string => timeOf(c) || fromRecordedTimeText(c.atMs, names.clock.numerals)

  // ----- lanes -----
  const d1f = factOf(s, 'lagna', 'D1')
  const d9f = factOf(s, 'lagna', 'D9')
  const moonF = factOf(s, 'moonPada')
  const lanes: LaneDef[] = [
    d1f && { key: 'd1', label: 'D1 Lagna', f: d1f, name: names.sign },
    d9f && { key: 'd9', label: 'D9 Lagna', f: d9f, name: names.sign },
    moonF && { key: 'moon', label: 'Moon', f: moonF, name: names.pada },
  ].filter((l): l is LaneDef => !!l)

  /**
   * A lane's stretches, each with its label: inside its ring at the first rung that fits; else under the lane, at 10 px
   * (model/intakeView `sliverLabels`): the birth's own stretch always, beside the birth line in its wider half, 3 px from
   * the line's foot (centred, it stood on the foot whenever the line split the stretch into halves too narrow for it, and
   * the birth's own value went unnamed); any other centred under the stretch where that keeps it in the strip and clear of
   * the birth line and the lane's other labels under it, or ending at the window's end it touches. Side-by-side slivers whose
   * labels do not all fit are named once, as a run (`Le–Aq`, centred under it): every other one named alone read as a
   * run of consecutive signs (`Le Li Sg Aq`) and left the others unnamed. A label that finds no room even so is in its
   * stretch's title only, as every stretch's value and span are.
   */
  const layLane = (l: LaneDef): LaidStretch[] => {
    const segs: LaneSegment[] = laneSegments(l.f, uMs) ?? [{ from: -uMs, to: uMs, value: null, current: true }]
    const stretches = segs.map((g): LaidStretch => {
      const a = X(g.from)
      const b = X(g.to)
      const text = g.value === null ? 'changes often' : l.name(g.value)
      const weight = birthValue(g) ? 600 : 500
      // Where the label may sit: the stretch, or for the birth's own stretch the wider half beside the birth line.
      const left: [number, number] = [a, birthX - TICK_HALF]
      const rightHalf: [number, number] = [birthX + TICK_HALF, b]
      const rooms: [number, number][] = !g.current ? [[a, b]] : left[1] - left[0] >= rightHalf[1] - rightHalf[0] ? [left, rightHalf] : [rightHalf, left]
      // The first rung whose label fits a room with its air (inside the ring, 1 px in from each end).
      for (const rung of LANE_RUNGS) {
        const need = Math.max(rung.min, measureText(text, rung.f, weight) + 2 * (rung.air + 1))
        const room = rooms.find(([p, q]) => q - p >= need)
        if (room) return { g, a, b, text, label: { x: r1((room[0] + room[1]) / 2), anchor: 'middle', cls: rung.cls, under: false } }
      }
      return { g, a, b, text, label: null }
    })
    // The slivers' labels under the lane (model/intakeView `sliverLabels`): the birth's own stretch first, always, beside
    // the birth line and 3 px clear of its foot; the others nearest the birth first, never across the line's foot, and a
    // run of side-by-side slivers named once when their labels do not all fit.
    const slivers = stretches.filter((x) => x.label === null)
    const under = sliverLabels(
      slivers.map((x) => ({ a: x.a, b: x.b, text: x.text, current: x.g.current, own: birthValue(x.g), index: stretches.indexOf(x) })),
      { width: W, gap: LABEL_GAP, clear: EDGE_CLEAR, birthX, tickHalf: TICK_HALF },
      (text, own) => measureText(text, UNDER_F, own ? 600 : 500),
    )
    slivers.forEach((x, k) => {
      const u = under[k]
      if (u) x.label = { x: r1(u.box.tx), anchor: u.box.anchor, cls: ' sm', under: true, ...(u.text !== x.text ? { text: u.text } : {}) }
    })
    return stretches
  }
  const laid = lanes.map(layLane)

  const laneRow = (l: LaneDef, k: number): React.JSX.Element => {
    /** A stretch's end inside the window, as the strip writes the change there. */
    const at = (ms: number): string => {
      const c = l.f.changes?.find((x) => x.atMs === ms)
      return c ? spokenTime(c) : spokenTime({ atMs: ms, wallMs: null })
    }
    const stretches = laid[k] ?? []
    // A label under the lane: its box's top UNDER_AIR under the ring (getBBox's ascent at 10 px), and the row a line taller.
    const under = stretches.some((x) => x.label?.under)
    const underY = r1(LANE_H + UNDER_AIR + textBox('Ag', UNDER_F, 600, fontsGen).up)
    const h = LANE_H + (under ? UNDER_H : 0)
    return (
      <div className="sens-row" key={l.key}>
        <span>{l.label}</span>
        <svg width={W} height={h} viewBox={`0 0 ${W} ${h}`}>
          {stretches.map(({ g, a, b, text, label }, i) => {
            // Every stretch names its value and span, so one too narrow for its label is still one hover away.
            const span =
              g.value === null
                ? 'changes more than 16 times in the window'
                : `${text}${g.current ? ' at the birth' : ''}${g.from > -uMs ? ` from ${at(g.from)}` : ''}${g.to < uMs ? ` until ${at(g.to)}` : ''}${g.from <= -uMs && g.to >= uMs ? ' throughout the window' : ''}`
            const own = birthValue(g)
            return (
              <g key={i}>
                <title>{`${l.label} ${span}`}</title>
                <rect className={own ? 's-c' : 's-a'} x={r1(a) + 0.5} y={0.5} width={Math.max(0, r1(b - a - 1))} height={LANE_H - 1} rx={2} />
                {label && (
                  <text className={`${own ? 's-ct' : 's-t'}${label.cls}`} x={label.x} y={label.under ? underY : 12.5} textAnchor={label.anchor}>
                    {label.text ?? text}
                  </text>
                )}
              </g>
            )
          })}
          <line className="birth" x1={birthX} x2={birthX} y1={-2} y2={LANE_H + 2} />
        </svg>
      </div>
    )
  }

  // ----- the axis: a row per lagna that changes (one or two lines each), then the window row -----
  /** The baseline of axis line `line`. */
  const baseOf = (line: number): number => AX_ROW * line + AX_BASE

  const d1cs = (d1f && windowChanges(d1f, uMs)) ?? []
  const d9cs = (d9f && windowChanges(d9f, uMs)) ?? []
  // A D9 change at a D1 change's instant (the same pixel, or within a second) is drawn in each row: the D9 one is the
  // D1 one's twin, its label under the D1 label.
  const same = (a: SensitivityChange, b: SensitivityChange): boolean => Math.abs(a.atMs - b.atMs) < 1000 || snap(a.atMs) === snap(b.atMs)
  const d1Row: Change[] = d1cs.map((c) => ({ c, x: snap(c.atMs), twin: null }))
  const d9Row: Change[] = d9cs.map((c) => {
    const twin = d1cs.findIndex((d) => same(c, d))
    return { c, x: snap(c.atMs), twin: twin >= 0 ? twin : null }
  })
  const rows = [
    { key: 'D1', label: 'D1 changes', cs: d1Row },
    { key: 'D9', label: 'D9 changes', cs: d9Row },
  ].filter((r) => r.cs.length > 0)
  // The band the ticks cross: only when there are ticks.
  const band = rows.length > 0 ? TICK_BAND : 0

  const geo: AxisGeometry = { width: W, gap: LABEL_GAP, clear: EDGE_CLEAR, tickHalf: TICK_HALF }
  // The changes that begin and end the birth's own D1 and D9 stretches, each from its own row's changes. A twin points
  // into the row above (the D1 row is drawn whenever a D9 change has a twin).
  const marks = rows.map((r): AxisMark[] => {
    const ranks = changeRanks(r.cs.map((x) => x.c.atMs))
    const bounds = birthBounds(r.cs.map((x) => x.c.atMs))
    return r.cs.map((x, i) => {
      const t = timeOf(x.c)
      return { x: x.x, w: t === '' ? Infinity : measureText(t, AX_F, 600), rank: ranks[i] ?? i, bound: bounds[i] === true, ...(x.twin !== null ? { twin: x.twin } : {}) }
    })
  })
  const layout = layoutAxis(marks, geo)
  const wLine = windowLine(layout)

  const texts: AxisText[] = []
  const ticks: Tick[] = []
  /** A row's name, centred on the row's lines (`first`, `lines`), with `+n more` under it when some changes have no label. */
  const rowNames: { key: string; text: string; first: number; lines: number; title?: string; more?: { text: string; title: string } }[] = []
  rows.forEach((row, k) => {
    const lay = layout[k]
    if (!lay) return
    const name: (typeof rowNames)[number] = { key: row.label, text: row.label, first: lay.first, lines: lay.lines }
    rowNames.push(name)
    const unlabelled: string[] = []
    row.cs.forEach((x, i) => {
      const l = lay.labels[i] ?? null
      const t = timeOf(x.c)
      const when = spokenTime(x.c)
      const to = x.c.to === null ? null : names.sign(x.c.to)
      const title = `${row.key} Lagna ${to ? `becomes ${to}` : 'changes'} at ${when}${x.twin !== null ? ', with the D1 Lagna' : ''}`
      const key = `${row.key}-${x.c.atMs}`
      if (l && t) {
        texts.push({ key, text: t, cls: 'tt c', line: l.line, box: l, title, row: row.key })
        // From under the lanes, or from under its twin's label, to 2 px above its own label; none when the label stands
        // right under its twin's (the two are a column).
        const under = lay.under[i] ?? null
        const twin = under !== null && x.twin !== null ? rows[k - 1]?.cs[x.twin] : undefined
        if (under !== null && l.line === under + 1) return
        const y0 = twin ? baseOf(under ?? 0) + textBox(timeOf(twin.c), AX_F, 600, fontsGen).down + TICK_TAIL : TICK_TOP - band
        const y1 = baseOf(l.line) - textBox(t, AX_F, 600, fontsGen).up - TICK_TAIL
        ticks.push({ key, x: x.x, y0, y1, title, stub: false, row: row.key })
      } else {
        const y0 = TICK_TOP - band
        ticks.push({ key, x: x.x, y0, y1: y0 + STUB_LEN, title: `${title} (not labelled: no room)`, stub: true, row: row.key })
        unlabelled.push(when)
      }
    })
    if (lay.hidden > 0) name.more = { text: `+${lay.hidden} more`, title: `Not labelled for want of room: ${unlabelled.join(', ')}` }
  })

  // The window row, under the change rows: both ends and the birth's reading, always (no tick reaches this line).
  const win = windowLabels(s, names.clock)
  if (win) {
    const atW = measureText(win.at, AX_F, 600)
    const atX0 = r1(X(0)) - atW / 2
    const at: PlacedLabel = { x0: atX0, x1: atX0 + atW, anchor: 'middle', tx: r1(X(0)) }
    // Both ends are the strip's scale; an end the clock may not have shown is said as its distance from the birth.
    const ends = [win.from ?? windowEndText(s.uncertaintySec, -1, names.clock.numerals), win.to ?? windowEndText(s.uncertaintySec, 1, names.clock.numerals)] as const
    const windowTitle = `Window ${ends[0]} to ${ends[1]}`
    rowNames.push({ key: 'window', text: 'window', first: wLine, lines: 1, title: windowTitle })
    texts.push({ key: 'at', text: win.at, cls: 'tt b', line: wLine, box: at, end: 'at' })
    placeRowLabels(
      ends.map((t, i) => ({ x: i === 0 ? 0 : W, w: measureText(t, AX_F, 400), rank: i })),
      W,
      LABEL_GAP,
      [[at.x0, at.x1]],
    ).forEach((box, i) => {
      if (box) texts.push({ key: i === 0 ? 'from' : 'to', text: ends[i]!, cls: 'tt', line: wLine, box, title: i === 0 ? 'Window start' : 'Window end', end: i === 0 ? 'from' : 'to' })
    })
  }
  const nLines = win ? wLine + 1 : wLine

  // The labels are written line by line, left to right, as they read.
  texts.sort((a, b) => a.line - b.line || a.box.x0 - b.box.x0)

  return (
    <>
      <div className="sens" ref={ref} aria-hidden="true">
        {lanes.map(laneRow)}
        {nLines > 0 && (
          <div className="sens-axis" style={band > 0 ? { paddingTop: band } : undefined}>
            {rowNames.map((r) => (
              <span key={r.key} title={r.title} style={{ gridRow: r.lines > 1 ? `${r.first + 1} / span ${r.lines}` : `${r.first + 1}` }}>
                {r.text}
                {r.more && (
                  <span className="more" title={r.more.title}>
                    {r.more.text}
                  </span>
                )}
              </span>
            ))}
            <svg width={W} height={AX_ROW * nLines} viewBox={`0 0 ${W} ${AX_ROW * nLines}`} style={{ gridRow: `1 / span ${nLines}` }}>
              {ticks.map((t) => (
                <g key={t.key} className={t.stub ? 'tick stub' : 'tick'} data-row={t.row}>
                  <title>{t.title}</title>
                  <line className="chg" x1={t.x} x2={t.x} y1={r1(t.y0)} y2={r1(t.y1)} />
                </g>
              ))}
              {texts.map((t) => (
                <g key={t.key} data-row={t.row}>
                  {t.title && <title>{t.title}</title>}
                  <text className={t.cls} x={r1(t.box.tx)} y={baseOf(t.line)} textAnchor={t.box.anchor} data-w={t.end}>
                    {t.text}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>
      {onExpand && (
        <button type="button" className="btn small" aria-label="Expand to the Sandhi Ladder" aria-disabled={expandWait !== null || undefined} title={expandWait ?? 'Open the Sandhi Ladder on the Overview'} onClick={onExpand}>
          Expand
        </button>
      )}
    </>
  )
}

