/**
 * T-AUDIT on a kit demo mount (INSTRUMENTS-PORT §7.1 2A-0 exit: "kit tests + T-AUDIT on a kit demo mount in vitest").
 *
 * The demo is an instrument built only from the kit: an F1 sky wheel with the zodiac bezel, nine graha ticks (the
 * Moon's day as a range, R-K) and their spread ring labels with elbow leaders; a Viṃśottarī-shaped lane of mahādaśās
 * over 120 years and one of the antardaśās of the running one, each with the now pin and its knock-out chips; and an F6
 * in-sign ruler with the grahas of one sign packed above it (pack1d) with their leaders. Its data are format-only
 * fixtures (ruling I3; IK.md §15): hand-set longitudes, a day arc, daśā lords, years and instants that exercise the
 * kit's layout, frames and audits, never an engine value, a golden or a spec example; the kit derives nothing (D24).
 *
 * - The layout passes the scene audits (no overlap, clip, crossing or small text; every frame-tagged mark read back
 *   through its own frame, none unread) at every width a card can take at 1440 and 1280, fractional widths included,
 *   and with its mahādaśā lane zoomed to a window that cuts periods at both ends (nothing drawn outside the window).
 * - Mounted in MeasuredMount at the 1440 and 1280 card widths and rendered, the markup is the scene at that size: every
 *   text carries its measured advance (`data-w`) and font longhands, every `data-frame` element reads back to its
 *   engine value through the e2e helpers' own inverse (`valueOf`, written from INSTRUMENTS §1.2, not the kit's), every
 *   hit target is 24 px or more, and nothing is written with an ellipsis.
 * - In its card: the title row stands in INSTRUMENTS §1.3's order (title, note, controls, Copy as text, Collapse at
 *   the far end; collapsed: name, Copy as text, Expand), its Devanagari name in the bundled Devanagari face (every
 *   text rule of instruments.css spells its four font longhands); the rule line names its checks with icons; the card renders
 *   the spoken list Copy as text copies, the drawing's details (never its description); a failing check withholds the drawing (T-FAIL), naming the check and its numbers; a
 *   pending series holds its area at its final size, empty, and is spoken as computing (R-R).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { mergeCalcSettings } from '@engine/index'
import { auditPasses, auditScene } from '../../../../src/renderer/src/instruments/kit/audit'
import { checkNakshatra, checkNodes, firstFailure, type CheckResult } from '../../../../src/renderer/src/instruments/kit/checks'
import { rulerX, timeX, wrap180, type CircleFrame, type RulerFrame, type TimeFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import { drawLane, NO_MEMORY, type LaneSegment } from '../../../../src/renderer/src/instruments/kit/lanes'
import { leader1d, pack1d } from '../../../../src/renderer/src/instruments/kit/pack1d'
import { BEZEL, RING_TEXT_PX, bezel, grahaTick, placeRingLabels, type DayArc } from '../../../../src/renderer/src/instruments/kit/ring'
import { ruler, rulerMark } from '../../../../src/renderer/src/instruments/kit/ruler'
import { ASCENT, DESCENT, KIT_CLASS, SceneBuilder, num, type Box, type Mark, type Scene, type SceneFrame } from '../../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'

// ---------------------------------------------------------------------------------------------- fixtures (format-only, I3)

const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const NAKS = ['Aśv', 'Bha', 'Kṛt', 'Roh', 'Mṛg', 'Ārd', 'Pun', 'Puṣ', 'Āśl', 'Mag', 'PPh', 'UPh', 'Has', 'Cit', 'Svā', 'Viś', 'Anu', 'Jye', 'Mūl', 'PĀṣ', 'UĀṣ', 'Śra', 'Dha', 'Śat', 'PBh', 'UBh', 'Rev']

/** The one value a mark's frame tag names (undefined for a strand's per-vertex path, or no tag). */
const vOf = (m: Mark): number | undefined => (m.frame && 'v' in m.frame ? m.frame.v : undefined)

interface Graha {
  id: string
  lon: number
  /** The day's arc under an unknown birth time (the engine's `unknownTime.arcs`); null at a known time. */
  arc: DayArc | null
}
/** A dense Cancer–Leo stellium, the Moon as a range over the day (R-K). */
const GRAHAS: readonly Graha[] = [
  { id: 'Su', lon: 126.4, arc: null },
  { id: 'Mo', lon: 101.2, arc: { lo: 95.5, hi: 108.9 } },
  { id: 'Ma', lon: 98.0, arc: null },
  { id: 'Me', lon: 140.75, arc: null },
  { id: 'Ju', lon: 112.3, arc: null },
  { id: 'Ve', lon: 128.0, arc: null },
  { id: 'Sa', lon: 228.6, arc: null },
  { id: 'Ra', lon: 151.1, arc: null },
  { id: 'Ke', lon: 331.1, arc: null },
]
/** The ruler's sign (Karka): Ma, the Moon's range and Ju stand in it. */
const RULER_SIGN = 3

const YEAR = 365.25
const ymOf = (jd: number): string => new Date((jd - 2440587.5) * 86_400_000).toISOString().slice(0, 7)
const LORDS = ['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me']
const YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17]
const T0 = 2446000.5

/** Segments in the lords' order from `first`, each `years` long (the first cut to `firstYears`). */
function periods(prefix: string, start: number, first: number, scale: number, firstYears?: number): LaneSegment[] {
  let t = start
  return LORDS.map((_, i) => {
    const k = (first + i) % 9
    const years = i === 0 && firstYears !== undefined ? firstYears : YEARS[k]! * scale
    const s: LaneSegment = { id: `${prefix}${i}`, start: t, end: t + years * YEAR, key: LORDS[k]!, date: ymOf(t), title: `${LORDS[k]} ${prefix === 'md' ? 'MD' : 'AD'} · from ${ymOf(t)}`, alt: i % 2 === 1 }
    t = s.end
    return s
  })
}
/** Mahādaśās from a Ketu balance of 3.2 years; the antardaśās of the one running at NOW. */
const MD = periods('md', T0, 0, 1, 3.2)
const NOW = 2461020.5
const RUNNING = MD.find((s) => s.start <= NOW && NOW < s.end)!
const RUNNING_K = LORDS.indexOf(RUNNING.key)
const AD = periods('ad', RUNNING.start, RUNNING_K, YEARS[RUNNING_K]! / 120)

interface DemoData {
  grahas: readonly Graha[]
  md: readonly LaneSegment[]
  ad: readonly LaneSegment[] | 'pending'
  now: number
  /** The mahādaśā lane's window when zoomed (JD UT); its whole span otherwise. */
  mdWindow?: { t0: number; t1: number }
}
const DATA: DemoData = { grahas: GRAHAS, md: MD, ad: AD, now: NOW }

// ---------------------------------------------------------------------------------------------- the demo layout

/** The least width of the demo's drawing (its card's `data-min-w`). */
const MIN_W = 640
const H = 460
const PAD = 10
const LANE_Y = { md: 24, ad: 72 } as const
const LANE_H = 34

interface DemoLayout {
  scene: Scene
  /** The antardaśā lane's box: drawn there, or held empty while its series is pending. */
  adBox: Box
}

function demoLayout(box: { w: number; h: number }, d: DemoData, measure = testTextWidth): DemoLayout {
  const { w, h } = box
  const sb = new SceneBuilder(w, h, measure)
  // the wheel: a square on the left, never so small that the bezel's bands cannot hold their labels (R_b ≥ 151 here)
  const S = Math.min(h - 2 * PAD, Math.max(310, w * 0.42))
  const f: Extract<CircleFrame, { kind: 'sky' }> = { kind: 'sky', cx: PAD + S / 2, cy: PAD + S / 2, orientation: 'lagna-left', direction: 'anticlockwise', asc: 117.5 }
  const Rb = S / 2 - 2
  sb.frame('sky', { kind: 'circle', f })
  bezel(sb, 'sky', { f, Rb, signs: SIGNS, lagnaSign: 3, naks: NAKS, lang: 'sa-Latn' })
  const rN0 = BEZEL.nakIn * Rb
  const rOut = rN0 - 4
  const rIn = rN0 - 16
  for (const g of d.grahas) grahaTick(sb, 'sky', f, g.lon, g.arc, rIn, rOut, g.id)
  const placed = placeRingLabels(
    f,
    d.grahas.map((g) => ({ item: g.id, v: g.arc ? (g.arc.lo + g.arc.hi) / 2 : g.lon, text: g.id, weight: 600 as const })),
    rIn - 14,
    rIn,
    measure,
  )
  for (const p of placed) {
    sb.text({ id: `g-${p.item}`, x: p.x, y: p.y + ((ASCENT - DESCENT) / 2) * RING_TEXT_PX, text: p.item, size: RING_TEXT_PX, weight: 600, cls: KIT_CLASS.graha, anchor: 'middle', data: { id: p.item } })
    if (p.leader) sb.leader('static', p.leader)
    sb.hit(`g-${p.item}`, p.box, `${p.item} on the wheel`, { id: p.item })
  }
  // the lanes: on the right, over 120 years and over the running mahādaśā
  const xR = PAD + S + 24
  const xE = w - PAD
  const W = xE - xR
  const tfMd: TimeFrame = { x0: xR, W, t0: d.mdWindow?.t0 ?? d.md[0]!.start, t1: d.mdWindow?.t1 ?? d.md[d.md.length - 1]!.end }
  sb.frame('md', { kind: 'time', f: tfMd })
  const pinX = (tf: TimeFrame): number | null => (d.now >= tf.t0 && d.now < tf.t1 ? Math.floor(timeX(tf, d.now)) : null)
  drawLane(sb, d.md, { id: 'md', tf: tfMd, frameName: 'md', y: LANE_Y.md, h: LANE_H, nowX: pinX(tfMd), memory: NO_MEMORY })
  const adBox: Box = { x0: xR, y0: LANE_Y.ad, x1: xE, y1: LANE_Y.ad + LANE_H }
  if (d.ad !== 'pending') {
    const tfAd: TimeFrame = { x0: xR, W, t0: d.ad[0]!.start, t1: d.ad[d.ad.length - 1]!.end }
    sb.frame('ad', { kind: 'time', f: tfAd })
    drawLane(sb, d.ad, { id: 'ad', tf: tfAd, frameName: 'ad', y: LANE_Y.ad, h: LANE_H, nowX: pinX(tfAd), memory: NO_MEMORY })
  }
  // the in-sign ruler, its grahas packed above it
  const rf: RulerFrame = { x0: xR + 8, P: W - 16 }
  const yAxis = 200
  sb.frame('ruler', { kind: 'ruler', f: rf })
  ruler(sb, 'ruler', rf, yAxis)
  const inSign = d.grahas.filter((g) => Math.floor((g.arc ? g.arc.lo : g.lon) / 30) === RULER_SIGN)
  const base = RULER_SIGN * 30
  for (const g of inSign) rulerMark(sb, 'ruler', rf, g.lon - base, g.arc ? { lo: g.arc.lo - base, hi: g.arc.hi - base } : null, yAxis - 14, yAxis, g.id)
  const yLabel = yAxis - 24
  const packed = pack1d(
    inSign.map((g) => ({ item: g.id, anchor: rulerX(rf, (g.arc ? (g.arc.lo + g.arc.hi) / 2 : g.lon) - base), size: measure(g.id, 10, 600) })),
    xR,
    xE,
    4,
  )
  for (const p of packed.placed) {
    const t = sb.text({ id: `r-${p.item}`, x: p.at, y: yLabel, text: p.item, size: 10, weight: 600, cls: KIT_CLASS.graha, anchor: 'middle', data: { id: p.item } })
    if (p.moved) sb.leader('static', leader1d(p.anchor, yAxis - 14, t.box))
  }
  return { scene: sb.build(), adBox }
}

// ---------------------------------------------------------------------------------------------- the layout's audits

/** Every width a card can take at 1440 and 1280 (with and without the inspector), in 4 px steps, and fractional ones. */
const WIDTHS = [...Array.from({ length: (1400 - MIN_W) / 4 + 1 }, (_, i) => MIN_W + 4 * i), 640.5, 911.25, 1071.75, 1231.5]
/** The card's drawing width at 1440 and 1280 with the inspector open (window − inspector − card padding). */
const CARD_W = { 1440: 1440 - 320 - 48, 1280: 1280 - 320 - 48 } as const

describe('the demo layout passes the scene audits at every card width (T-AUDIT)', () => {
  it.each(WIDTHS)('%s px', (w) => {
    const { scene } = demoLayout({ w, h: H }, DATA)
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings, a.small], a.problems.join('\n')).toEqual([0, 0, 0, 0])
    expect(Object.fromEntries(Object.entries(a.frames).map(([k, r]) => [k, r.unread]))).toEqual({ sky: 0, md: 0, ad: 0, ruler: 0 })
    for (const k of ['sky', 'md', 'ad', 'ruler']) expect(a.frames[k]!.marks, k).toBeGreaterThan(0)
    expect(a.angleErrMax).toBeLessThan(1e-9)
    expect(a.timeErrMax).toBeLessThan(0.001)
    // the ring's 8 ticks and the Moon's range, and on the ruler Ma's and Ju's ticks and the Moon's range
    expect(a.counts).toMatchObject({ signs: 12, naks: 27, padas: 108, grahaTicks: 10, grahaRanges: 2, laneSegments: 18, nowMarks: 2 })
    expect(a.counts['ringLabelsDropped']).toBeUndefined()
    expect(auditPasses(a)).toBe(true)
  })
})

describe('the demo with its mahādaśā lane zoomed to a window that cuts periods at both ends', () => {
  // from 2 years into the third mahādaśā to 3 years into the sixth
  const ZOOM: DemoData = { ...DATA, mdWindow: { t0: MD[2]!.start + 2 * YEAR, t1: MD[5]!.start + 3 * YEAR } }

  it.each([MIN_W, 911.25, CARD_W[1280], CARD_W[1440], 1400])('%s px: the audits pass, and nothing of the lane lies outside its window', (w) => {
    const { scene } = demoLayout({ w, h: H }, ZOOM)
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings, a.small], a.problems.join('\n')).toEqual([0, 0, 0, 0])
    expect(auditPasses(a)).toBe(true)
    const tf = scene.frames['md']!
    if (tf.kind !== 'time') throw new Error('md is not a time frame')
    const xa = timeX(tf.f, tf.f.t0)
    const xb = timeX(tf.f, tf.f.t1)
    const lane = (m: Mark): boolean => m.t === 'rect' && m.y === LANE_Y.md && m.cls.startsWith('inst-seg-')
    const fills = scene.static.filter(lane)
    // the third to the sixth periods, the first and last cut to the window
    expect(fills.map((m) => m.data?.id)).toEqual(['md2', 'md3', 'md4', 'md5'])
    for (const m of fills) if (m.t === 'rect') expect(m.x >= xa - 1e-9 && m.x + m.w <= xb + 1e-9, String(m.data?.id)).toBe(true)
    for (const t of scene.text.filter((x) => x.id.startsWith('md-'))) expect(t.box.x0 >= xa - 1e-9 && t.box.x1 <= xb + 1e-9, t.text).toBe(true)
    // boundaries only inside the window, each read back through the zoomed frame
    expect(scene.static.filter((m) => m.frame?.name === 'md').map((m) => vOf(m))).toEqual([MD[3]!.start, MD[4]!.start, MD[5]!.start])
    expect(a.frames['md']).toMatchObject({ marks: 3, unread: 0 })
  })
})

// ---------------------------------------------------------------------------------------------- the mount, rendered

type El = ReactElement
interface MountProps {
  id: string
  label: string
  width?: number
  height?: number
  layout: (box: { w: number; h: number }, fonts: number) => Scene
  overlay?: (scene: Scene) => ReactNode
}
let MeasuredMount: (p: MountProps) => El
let InstrumentCard: (p: Record<string, unknown>) => El
let Withheld: (p: { check: CheckResult; companionWhere: 'below' }) => El
let PendingSeries: (p: { label: string; box: Box }) => El
let pendingText: (label: string) => string
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let valueOf: (def: SceneFrame, p: readonly [number, number]) => number

beforeAll(async () => {
  // the .tsx components and the e2e helpers load at run time (the shell tests' pattern: this test project has no DOM or
  // JSX library, and instruments.mjs has no types)
  ;({ MeasuredMount } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { MeasuredMount: typeof MeasuredMount })
  ;({ InstrumentCard } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { InstrumentCard: typeof InstrumentCard })
  ;({ Withheld } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/Withheld' + '.tsx')) as { Withheld: typeof Withheld })
  ;({ PendingSeries, pendingText } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/PendingSeries' + '.tsx')) as { PendingSeries: typeof PendingSeries; pendingText: typeof pendingText })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ valueOf } = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as { valueOf: typeof valueOf })
}, 60_000)

const SETTINGS = { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }
const html = (el: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: SETTINGS, children: el }))

interface Tag {
  tag: string
  attrs: Record<string, string>
}
/** The elements of a markup with their attributes (entities decoded). */
function tags(markup: string, names: string): Tag[] {
  const out: Tag[] = []
  for (const m of markup.matchAll(new RegExp(`<(${names})\\b([^>]*?)/?>`, 'g'))) {
    const attrs: Record<string, string> = {}
    for (const a of m[2]!.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
    out.push({ tag: m[1]!, attrs })
  }
  return out
}

/** The point the e2e's `readMarks` reads of a drawn element (a line's end farther from a circular frame's centre). */
function readPoint(t: Tag, def: SceneFrame): [number, number] {
  const n = (a: string): number => Number(t.attrs[a])
  if (t.tag === 'line') {
    const p0: [number, number] = [n('x1'), n('y1')]
    const p1: [number, number] = [n('x2'), n('y2')]
    const c = def.kind === 'circle' ? [def.f.cx, def.f.cy] : def.kind === 'radial' ? [def.cx, def.cy] : null
    if (!c) return p0
    return Math.hypot(p1[0] - c[0]!, p1[1] - c[1]!) >= Math.hypot(p0[0] - c[0]!, p0[1] - c[1]!) ? p1 : p0
  }
  if (t.tag === 'circle') return [n('cx'), n('cy')]
  if (t.tag === 'rect') return [n('x'), n('y')]
  const m = /^M\s*(-?[\d.e+-]+)[ ,](-?[\d.e+-]+)/.exec(t.attrs.d ?? '')
  if (!m) throw new Error(`no point in ${t.attrs.d}`)
  return [Number(m[1]), Number(m[2])]
}

function mount(w: number, d: DemoData = DATA): { markup: string; scene: Scene; adBox: Box } {
  const lay = demoLayout({ w, h: H }, d)
  const markup = html(
    createElement(MeasuredMount, {
      id: 'kit-demo',
      label: 'Kit demo',
      width: w,
      height: H,
      layout: (box) => demoLayout(box, d).scene,
      overlay: () => (d.ad === 'pending' ? createElement(PendingSeries, { label: 'Antardaśā lane', box: lay.adBox }) : null),
    }),
  )
  return { markup, scene: lay.scene, adBox: lay.adBox }
}

describe('the demo mounted in MeasuredMount at the 1440 and 1280 card widths (T-AUDIT)', () => {
  it.each(Object.entries(CARD_W))('%s: the SVG is the scene at its size, layers in order, the motion layer empty at rest', (_, w) => {
    const { markup, scene } = mount(w)
    expect(markup).toContain(`<svg class="inst-svg" width="${num(w)}" height="${H}" viewBox="0 0 ${num(w)} ${H}" role="group" aria-label="Kit demo">`)
    expect([...markup.matchAll(/data-layer="(\w+)"/g)].map((m) => m[1])).toEqual(['shift', 'static', 'dynamic', 'motion', 'text', 'hit'])
    expect(markup).toContain('<g data-layer="motion"></g>')
    expect(tags(markup, 'text')).toHaveLength(scene.text.length)
  })

  it.each(Object.entries(CARD_W))('%s: every text carries its measured advance and font longhands, never a shorthand or an ellipsis', (_, w) => {
    const { markup, scene } = mount(w)
    const texts = tags(markup, 'text')
    texts.forEach((t, i) => {
      const s = scene.text[i]!
      expect(t.attrs['data-w']).toBe(num(s.w))
      expect(t.attrs.style).toBe(`font-size:${s.size}px;font-weight:${s.weight}`)
      expect(s.size).toBeGreaterThanOrEqual(10)
    })
    expect(markup).not.toMatch(/font\s*:/)
    expect(markup).not.toContain('…')
  })

  it.each(Object.entries(CARD_W))('%s: every data-frame element reads back to its engine value through the e2e inverse', (_, w) => {
    const { markup, scene } = mount(w)
    const drawn = tags(markup, 'line|circle|rect|path').filter((t) => t.attrs['data-frame'] !== undefined)
    const marks = [...scene.static, ...scene.dynamic].filter((m): m is Mark & { frame: NonNullable<Mark['frame']> } => m.frame !== undefined)
    expect(drawn.map((t) => t.attrs['data-frame'])).toEqual(marks.map((m) => m.frame.name))
    const err: Record<string, number> = {}
    drawn.forEach((t, i) => {
      const def = scene.frames[t.attrs['data-frame']!]!
      const v = valueOf(def, readPoint(t, def))
      const tag = marks[i]!.frame
      // the demo tags points only (a strand's path is read in audit.test.ts)
      expect('v' in tag).toBe(true)
      const want = 'v' in tag ? tag.v : Number.NaN
      const e = def.kind === 'time' || def.kind === 'radial' ? Math.abs(v - want) * 86400 : Math.abs(wrap180(v - want))
      err[def.kind] = Math.max(err[def.kind] ?? 0, e)
    })
    // degrees for the wheel and the ruler (the markup's 10 decimals), seconds for the lanes (120 years over ~700 px)
    expect(err['circle']).toBeLessThan(1e-6)
    expect(err['ruler']).toBeLessThan(1e-6)
    expect(err['time']).toBeLessThan(0.001)
  })

  it.each(Object.entries(CARD_W))('%s: every hit target is 24 px or more', (_, w) => {
    const hits = tags(mount(w).markup, 'rect').filter((t) => t.attrs['data-hit'] !== undefined)
    expect(hits.length).toBe(GRAHAS.length)
    for (const h of hits) {
      expect(Number(h.attrs.width)).toBeGreaterThanOrEqual(24)
      expect(Number(h.attrs.height)).toBeGreaterThanOrEqual(24)
    }
  })
})

// ---------------------------------------------------------------------------------------------- in its card

const RULE = { what: 'Kit primitives on the reference frames', whatShort: 'Kit primitives', source: 'INSTRUMENTS §1.3', tags: [{ text: 'frames by sign', kind: 'convention' as const }] }
const SPOKEN = ['Wheel: 9 grahas, the Moon over the day from Cn 5°30′ to Cn 18°54′', `Mahādaśā lane: ${MD.length} periods`, `Antardaśā lane: ${AD.length} periods`]

/** The demo instrument as a host view would write it: checks first, then the drawing or Withheld. */
function DemoInstrument(p: { checks: CheckResult[]; data: DemoData; w: number }): El {
  const failed = firstFailure(p.checks)
  const spoken = p.data.ad === 'pending' ? [SPOKEN[0]!, SPOKEN[1]!, pendingText('Antardaśā lane')] : SPOKEN
  const lay = demoLayout({ w: p.w, h: H }, p.data)
  return createElement(InstrumentCard, {
    id: 'kit-demo',
    surface: 'demo',
    title: 'Kit demo',
    spoken,
    rule: { ...RULE, checks: p.checks },
    minW: MIN_W,
    children: failed
      ? createElement(Withheld, { check: failed, companionWhere: 'below' })
      : createElement(MeasuredMount, {
          id: 'kit-demo',
          label: 'Kit demo',
          width: p.w,
          height: H,
          layout: (box) => demoLayout(box, p.data).scene,
          overlay: () => (p.data.ad === 'pending' ? createElement(PendingSeries, { label: 'Antardaśā lane', box: lay.adBox }) : null),
        }),
  })
}

const HOLDING = [checkNakshatra(27, 108), checkNodes(151.1, 331.1)]

describe('the demo in its card', () => {
  it('the card: its title row, Copy as text, the drawing and the rule line with its checks (icons, never ✓)', () => {
    const m = html(createElement(DemoInstrument, { checks: HOLDING, data: DATA, w: CARD_W[1440] }))
    expect(m).toMatch(/^<section class="inst-card" data-inst="kit-demo" data-min-w="640" aria-labelledby="[^"]+">/)
    expect(m).toContain('aria-label="Collapse Kit demo"')
    expect(m).toContain('aria-label="Copy Kit demo as text"')
    expect(m).toContain('<svg class="inst-svg"')
    // the spoken list the card renders (Copy as text copies these lines), the drawing's details
    const list = /<ul id="([^"]+)" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(m)
    expect(list).not.toBeNull()
    const items = [...list![2]!.matchAll(/<li>(.*?)<\/li>/g)].map((x) => x[1]!)
    expect(items.map((x) => x.replace(/<[^>]+>/g, ''))).toEqual(SPOKEN)
    // each line's IAST words tagged, as chrome text is (Txt; WCAG 3.1.2)
    expect(items[1]).toBe('<span lang="sa-Latn">Mahādaśā</span> lane: 9 periods')
    // the drawing's details, never its description (a description is cut after a few lines: IK.md §11)
    expect(m).toContain(`aria-details="${list![1]}"`)
    expect(m).not.toContain('aria-describedby')
    expect(m).toContain('<b class="inst-rl-k">Rule</b>')
    expect(m).toContain('Rule · Kit primitives on the reference frames · INSTRUMENTS §1.3')
    // a tag's words one inline element inside its chip (a flex box keeps the spaces of an element, not of its runs),
    // no bracket in them (the chip is the bracket), its kind said in words just before it after a `;` (IK.md §11),
    // out of a mouse selection (`sr-text`)
    expect(m).toContain('<span class="visually-hidden sr-text">; convention:</span><span class="inst-tag inst-tag-convention"><span>frames by sign</span></span>')
    // each check: its label, the check icon's path, and `: holds` for a screen reader, a `;` after all but the last;
    // its words in its title
    for (const c of HOLDING) expect(m).toContain(`title="${c.text}"`)
    const chk = [...m.matchAll(/<span class="inst-rl-chk" title="[^"]*">(.*?)<span class="visually-hidden sr-text">(: \w+;?)<\/span><\/span>/g)]
    expect(chk.map((c) => [c[1]!.replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]+>/g, ''), c[2]])).toEqual([
      [HOLDING[0]!.label, ': holds;'],
      [`${HOLDING[1]!.label}Ketu = Rāhu + 180 degrees`, ': holds'],
    ])
    // a label a screen reader hears in other words: its glyphs hidden from it, its words beside them (DESIGN §6)
    expect(m).toContain('<span aria-hidden="true">Ke = Ra + 180°</span><span class="visually-hidden sr-text">Ketu = <span lang="sa-Latn">Rāhu</span> + 180 degrees</span>')
    for (const c of chk) expect(c[1]).toContain('<path d="M3.5 8.5l3 3 6-6.75"')
    expect((m.match(/<span class="visually-hidden sr-text">: holds;?<\/span>/g) ?? []).length).toBe(2)
    // every word of the rule line a screen reader alone hears is out of a mouse selection
    const rule = m.slice(m.indexOf('<div class="inst-rule">'), m.indexOf('</section>'))
    expect(rule.match(/class="visually-hidden[^"]*"/g)?.filter((c) => c !== 'class="visually-hidden sr-text"')).toEqual([])
    expect(m).not.toMatch(/[✓✗Σ→≤…]/)
  })

  describe('the title row in INSTRUMENTS §1.3’s order', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })
    /** The card's title row: the markup of each of its children, in order, named by what it is. */
    function titleRow(stored: Record<string, true>): string[] {
      vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(stored), setItem: () => undefined })
      const m = html(
        createElement(InstrumentCard, {
          id: 'order',
          surface: 'demo',
          title: 'Kit demo',
          deva: 'यन्त्र',
          note: 'a note',
          controls: createElement('span', { className: 'demo-seg' }, 'Seg'),
          spoken: SPOKEN,
          rule: { ...RULE, checks: HOLDING },
          minW: MIN_W,
          children: null,
        }),
      )
      const row = /<div class="inst-h">([\s\S]*?)<\/div><div id="/.exec(m)![1]!
      // the row's children: an h2, spans and buttons, none nested in another of the same tag
      const kids = [...row.matchAll(/<(h2|span|button)\b[^>]*>[\s\S]*?<\/\1>/g)].map((k) => k[0])
      expect(kids.join('')).toBe(row)
      return kids.map((k) =>
        k.startsWith('<h2') ? `title${k.includes('lang="sa-Deva"') ? '+deva' : ''}` : /aria-label="(\w+) Kit demo( as text)?"/.exec(k)?.[1] ?? /class="([\w-]+)"/.exec(k)![1]!,
      )
    }

    it('expanded: title (with its Devanagari), note, the controls, Copy as text, and Collapse at the far end', () => {
      expect(titleRow({})).toEqual(['title+deva', 'inst-note', 'inst-grow', 'demo-seg', 'Copy', 'Collapse'])
    })

    it('collapsed to its rail: the name, Copy as text, then Expand', () => {
      expect(titleRow({ 'demo/order': true })).toEqual(['title+deva', 'Copy', 'Expand'])
    })
  })

  it('instruments.css: every rule that sets a size spells weight, size, line height and family; the Devanagari name is in --font-deva', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim().replace(/\s+/g, ' '), body: m[2]! }))
    const has = (body: string, prop: string): boolean => new RegExp(`(^|[;\\s])${prop}\\s*:`).test(body)
    const sized = rules.filter((r) => has(r.body, 'font-size'))
    expect(sized.length).toBeGreaterThan(5)
    expect(sized.filter((r) => !['font-weight', 'line-height', 'font-family'].every((p) => has(r.body, p))).map((r) => r.sel)).toEqual([])
    // and no `font` shorthand anywhere (I1)
    expect(rules.filter((r) => has(r.body, 'font')).map((r) => r.sel)).toEqual([])
    expect(rules.find((r) => r.sel === '.inst-deva')!.body).toMatch(/font-family:\s*var\(--font-deva\)/)
  })

  it('instruments.css: a select in the head is 24 high, 1 + 22 + 1, never the app field’s 28 (IK.md §11; review 1 of wave 3: the River’s bhāva X stood 2 px proud)', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const rule = /\n\.inst-h select \{([^}]*)\}/.exec(css)?.[1] ?? ''
    for (const d of ['min-height: 24px;', 'padding-block: 0;', 'line-height: 22px;']) expect(rule).toContain(d)
    // the app's field it overrides: a 1 px border, a 28 px floor, border-box sizing (base.css `*`)
    const controls = readFileSync(resolve('src/renderer/src/styles/controls.css'), 'utf8')
    const field = /\ninput,\nselect,\ntextarea \{([^}]*)\}/.exec(controls)?.[1] ?? ''
    for (const d of ['border: 1px solid var(--line-control);', 'min-height: 28px;']) expect(field).toContain(d)
    expect(readFileSync(resolve('src/renderer/src/styles/base.css'), 'utf8')).toMatch(/\n\* \{\n {2}box-sizing: border-box;/)
  })

  it('T-FAIL: a failing check withholds the drawing, naming the check and its numbers; the rule line marks it failed', () => {
    const failing = [checkNakshatra(27, 107), checkNodes(151.1, 331.1)]
    const m = html(createElement(DemoInstrument, { checks: failing, data: DATA, w: CARD_W[1280] }))
    expect(m).not.toContain('inst-svg')
    expect(m).toContain('<div class="empty-well inst-withheld" role="status" data-withheld="Nakṣatra">')
    const sentence = m.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'")
    expect(sentence).toContain("Instrument withheld: 27 nakṣatra sectors and 107 pādas, expected 27 and 108. The table below is the engine's output.")
    expect(m).toContain('class="inst-rl-chk fail" title="27 nakṣatra sectors and 107 pādas, expected 27 and 108"')
    expect(m).toContain('<span class="visually-hidden sr-text">: fails;</span>')
  })

  it('R-R: a pending series holds its area at its final size, draws nothing inside it and no spinner, and is spoken as computing', () => {
    const pending: DemoData = { ...DATA, ad: 'pending' }
    const landed = demoLayout({ w: CARD_W[1440], h: H }, DATA)
    const held = demoLayout({ w: CARD_W[1440], h: H }, pending)
    expect(held.adBox).toEqual(landed.adBox)
    const b = landed.adBox
    // everything of the antardaśā lane lies in its box (the now pin's 3 px overhang included)
    const inBox = (x0: number, y0: number, x1: number, y1: number): boolean => x0 >= b.x0 - 3 && x1 <= b.x1 + 3 && y0 >= b.y0 - 3 && y1 <= b.y1 + 3
    const markIn = (m: Mark): boolean => {
      if (m.t === 'line') return inBox(Math.min(m.p0[0], m.p1[0]), Math.min(m.p0[1], m.p1[1]), Math.max(m.p0[0], m.p1[0]), Math.max(m.p0[1], m.p1[1]))
      if (m.t === 'rect') return inBox(m.x, m.y, m.x + m.w, m.y + m.h)
      if (m.t === 'pin') return inBox(Math.min(m.head.x0, m.stem.x0), m.head.y0, Math.max(m.head.x1, m.stem.x1), m.stem.y1)
      return false
    }
    // every other mark and text is the same before and after the series lands
    expect(held.scene.static).toEqual(landed.scene.static.filter((m) => !markIn(m)))
    expect(held.scene.dynamic).toEqual(landed.scene.dynamic.filter((m) => !markIn(m)))
    expect(held.scene.text).toEqual(landed.scene.text.filter((t) => !inBox(t.box.x0, t.box.y0, t.box.x1, t.box.y1)))
    expect(landed.scene.text.filter((t) => inBox(t.box.x0, t.box.y0, t.box.x1, t.box.y1)).every((t) => t.id.startsWith('ad-'))).toBe(true)
    // nothing drawn inside the held box
    expect([...held.scene.static, ...held.scene.dynamic].filter(markIn)).toEqual([])
    expect(auditPasses(auditScene(held.scene))).toBe(true)
    // the markup: the held box, empty, marked for the page checks; no spinner; the spoken words
    const m = html(createElement(DemoInstrument, { checks: HOLDING, data: pending, w: CARD_W[1440] }))
    expect(m).toContain(`<rect class="inst-pending" data-pending="Antardaśā lane" aria-hidden="true" x="${num(b.x0)}" y="${num(b.y0)}" width="${num(b.x1 - b.x0)}" height="${num(b.y1 - b.y0)}"></rect>`)
    expect(m).not.toMatch(/spinner|<animate|progress/i)
    expect(pendingText('Antardaśā lane')).toBe('Antardaśā lane: computing')
  })
})
