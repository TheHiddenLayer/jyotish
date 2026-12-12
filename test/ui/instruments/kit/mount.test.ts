/**
 * MeasuredMount mounted with React's client renderer on the fake document (INSTRUMENTS-PORT §4.2, §4.11; IK.md §4, §7,
 * §8, §11), what a render writes and when:
 *
 * - base and state: a change of state lays out and writes the dynamic part only (the static `<g>`, the base's texts
 *   and hit targets are not written); the base is laid out once per data, box and fonts generation;
 * - timing and audits: each scene after the first records its script and layout in `frameMs`; the first records its
 *   first paint when a message posted from the frame after its commit arrives (after that frame's paint), before any
 *   audit; the audits wait for 150 ms of quiet and an idle callback (a scrub is audited once), and the entry is
 *   pending, never passing, until they run;
 * - motion: a frame drawn hides the layers it stands in for, its marks with their titles; SHIFT moves the one shift
 *   group; `settle` commits the target and, in that same commit, empties the motion layer and puts every layer back,
 *   so the DOM at rest is a fresh mount's at the target (T-MOTION); a verb cancelled mid-way leaves the DOM as the cold
 *   render of the state it started from, and the audits run; a cross-fade hides the new text's node until it settles;
 * - the noon scan is registered, and the drawing is described by its card's spoken list.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Activity, StrictMode, createElement, createRef, useState, type ReactNode, type RefObject } from 'react'
import type { InstrumentVerify } from '../../../../src/renderer/src/instruments/kit/audit'
import { SceneBuilder, type HitTarget, type Mark, type Scene, type SceneText } from '../../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'
import { installDom, type Dom, type FakeElement, type Mutation } from './fixtures/fakeDom'
import { actNow, renderInto, type Rendered } from './fixtures/render'

// The .tsx modules and kit/motion.ts load at run time (this test project has no DOM or JSX library); their props and
// the motion layer's types are typed here.
type El = ReturnType<typeof createElement>
interface MotionFrame {
  marks?: readonly Mark[]
  texts?: readonly (SceneText & { opacity?: number })[]
  replaces?: readonly ('static' | 'dynamic' | 'text')[]
  hideTexts?: readonly string[]
}
type Shift = { dx: number; dy: number } | { deg: number; cx: number; cy: number }
interface Layer {
  draw(frame: MotionFrame): void
  shift(t: Shift | null): void
  settle(commit: () => void): void
  frame(ms: number): void
}
interface MountProps {
  id: string
  label: string
  width?: number
  height?: number
  layout: (box: { w: number; h: number }, fonts: number) => Scene
  state?: (base: Scene) => Scene
  motion?: RefObject<Layer | null>
  onPaint?: (svg: unknown, scene: Scene) => void
  noon?: unknown
  hitProps?: (h: HitTarget) => Record<string, unknown>
}
let MeasuredMount: (p: MountProps) => El
let InstrumentCard: (p: Record<string, unknown>) => El
let AUDIT_QUIET_MS: number
let crossFade: (o: { old: SceneText; next: SceneText; layer: Layer }) => unknown
let layerTween: (o: { verb: 'morph'; from: number; to: number; interp: (a: number, b: number, p: number) => number; frame: (s: number) => MotionFrame; commit: (s: number) => void; layer: Layer }) => { cancel(): void }
let shiftTween: (o: { to: Shift; commit: (to: Shift) => void; layer: Layer }) => { cancel(): void }

beforeAll(async () => {
  ;({ MeasuredMount, AUDIT_QUIET_MS } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { MeasuredMount: typeof MeasuredMount; AUDIT_QUIET_MS: number })
  ;({ InstrumentCard } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { InstrumentCard: typeof InstrumentCard })
  ;({ crossFade, layerTween, shiftTween } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/motion' + '.ts')) as {
    crossFade: typeof crossFade
    layerTween: typeof layerTween
    shiftTween: typeof shiftTween
  })
}, 60_000)

const measure = (t: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(t, size, weight)
const W = 300
const H = 120
const ID = 'mount-test'

let dom: Dom
let layouts = 0
beforeEach(() => {
  dom = installDom()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  layouts = 0
})
afterEach(() => {
  vi.useRealTimers()
  dom.uninstall()
})

/** The base: a static frame and ticks, a label and a hit target; each layout costs 4 ms of the page clock. */
function layout(box: { w: number; h: number }): Scene {
  layouts += 1
  dom.advance(4)
  const sb = new SceneBuilder(box.w, box.h, measure)
  sb.rect('static', 10, 10, box.w - 20, box.h - 20, 'inst-fr', { stroked: true })
  for (let i = 0; i < 5; i++) sb.line('static', [20 + i * 40, 20], [20 + i * 40, 30], 'inst-fu')
  sb.text({ id: 'title', x: 20, y: 60, text: 'Base', size: 10, weight: 400, cls: 'inst-lane-key' })
  sb.hit('frame', { x0: 10, y0: 10, x1: 60, y1: 40 }, 'Frame')
  return sb.build()
}

/** The state over the base: a needle at x and its readout; each costs 2 ms of the page clock. */
const states = new Map<number, (base: Scene) => Scene>()
function stateAt(x: number): (base: Scene) => Scene {
  if (!states.has(x))
    states.set(x, (base) => {
      dom.advance(2)
      const sb = SceneBuilder.over(base, measure)
      sb.line('dynamic', [x, 12], [x, 108], 'inst-now')
      sb.text({ id: 'readout', x: 200, y: 100, text: `x ${x}`, size: 10, weight: 400, cls: 'inst-g' })
      return sb.build()
    })
  return states.get(x)!
}

const svgOf = (): FakeElement => dom.container.querySelector('svg.inst-svg')!
const layerOf = (name: string): FakeElement => svgOf().querySelector(`[data-layer="${name}"]`)!
const entry = (): InstrumentVerify | undefined => (globalThis as unknown as { window: { __verify?: { instruments: Record<string, InstrumentVerify> } } }).window.__verify?.instruments[ID]
/** Whether a write touched a node inside (or at) `root`. */
const inside = (root: FakeElement, ms: Mutation[]): Mutation[] => ms.filter((m) => root.contains(m.node))

/**
 * Turns of the event loop until `done` holds, at most 50: the first paint's message, posted from an animation frame
 * through a MessageChannel, arrives within a few.
 */
async function turns(done: () => boolean = () => false): Promise<void> {
  for (let i = 0; i < 50 && !done(); i++) await new Promise((r) => setImmediate(r))
}
const painted = (): boolean => (entry()?.firstPaintMs ?? null) !== null

/** The audits' turn: the quiet period, then the idle callback. */
function quietThenIdle(): void {
  actNow(() => vi.advanceTimersByTime(AUDIT_QUIET_MS))
  dom.idle()
}

let setX: (x: number) => void = () => undefined
function Host({ x0 = 100, motion, extra }: { x0?: number; motion?: RefObject<Layer | null>; extra?: Partial<MountProps> }): El {
  const [x, set] = useState(x0)
  setX = set
  return createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout, state: stateAt(x), ...(motion ? { motion } : {}), ...extra })
}

describe('base and state', () => {
  it('a change of state writes the dynamic layer and its own text only; the base is laid out once', () => {
    const r = renderInto(dom)
    r.render(createElement(Host))
    expect(layouts).toBe(1)
    const stat = layerOf('static')
    const hit = layerOf('hit')
    const baseText = layerOf('text').children[0]!
    expect(baseText.textContent).toBe('Base')
    dom.takeMutations()
    actNow(() => setX(130))
    const ms = dom.takeMutations()
    expect(layouts).toBe(1)
    expect(inside(layerOf('dynamic'), ms).length).toBeGreaterThan(0)
    expect(inside(stat, ms)).toEqual([])
    expect(inside(hit, ms)).toEqual([])
    expect(inside(baseText, ms)).toEqual([])
    expect(layerOf('static')).toBe(stat)
    expect(layerOf('dynamic').children[0]!.getAttribute('x1')).toBe('130')
    expect(layerOf('text').children[1]!.textContent).toBe('x 130')
    r.unmount()
  })

  it('a static mark added over a base throws (the base is the static layer)', () => {
    const base = layout({ w: W, h: H })
    const sb = SceneBuilder.over(base, measure)
    expect(() => sb.line('static', [0, 0], [1, 1], 'inst-fu')).toThrow('a scene over a base adds no static mark')
    sb.line('dynamic', [0, 0], [1, 1], 'inst-fu')
    const s = sb.build()
    expect(s.static).toBe(base.static)
    expect(s.text).toBe(base.text)
    expect(s.hit).toBe(base.hit)
    expect(s.dynamic).toHaveLength(1)
  })
})

describe('timing and audits', () => {
  it('the first scene records its first paint once the frame after its commit has painted, before any audit; pending until the audits run', async () => {
    const r = renderInto(dom)
    let audited = 0
    r.render(createElement(Host, { extra: { onPaint: () => (audited += 1) } }))
    // committed: the entry is made, pending and not passing; no first paint until the frame
    expect(entry()).toMatchObject({ pending: true, problems: ['not audited yet'], firstPaintMs: null, frameMs: [] })
    expect(dom.framesQueued()).toBe(1)
    dom.advance(3)
    dom.frame()
    // the frame's callback runs before its paint: the first paint is the message it posts, delivered after the paint
    expect(entry()!.firstPaintMs).toBeNull()
    dom.advance(2)
    await turns(painted)
    // the mount's first render to the message: the base (4 ms), the state (2 ms), 3 ms to the frame, 2 ms of paint
    expect(entry()!.firstPaintMs).toBe(11)
    expect(entry()!.pending).toBe(true)
    expect(audited).toBe(0)
    // not inside the quiet period
    actNow(() => vi.advanceTimersByTime(AUDIT_QUIET_MS - 1))
    expect(dom.idleQueued()).toBe(0)
    actNow(() => vi.advanceTimersByTime(1))
    expect(dom.idleQueued()).toBe(1)
    expect(entry()!.pending).toBe(true)
    dom.idle()
    expect(audited).toBe(1)
    expect(entry()).toMatchObject({ pending: false, problems: [], overlaps: 0, clipped: 0, crossings: 0, texts: 2 })
    expect(entry()!.frameMs).toEqual([])
    r.unmount()
    expect(entry()).toBeUndefined()
  })

  it('each later scene records its script and layout in frameMs; a scrub is audited once, after it stops', () => {
    const r = renderInto(dom)
    let audited = 0
    r.render(createElement(Host, { extra: { onPaint: () => (audited += 1) } }))
    dom.frame()
    for (const x of [110, 120, 130, 140]) {
      actNow(() => setX(x))
      actNow(() => vi.advanceTimersByTime(40))
      expect(dom.idleQueued()).toBe(0)
    }
    // a state change lays out the state only: 2 ms each
    expect(entry()!.frameMs).toEqual([2, 2, 2, 2])
    expect(entry()!.pending).toBe(true)
    quietThenIdle()
    expect(audited).toBe(1)
    expect(entry()!.pending).toBe(false)
    // a new size lays out the base and the state: timed from the base's start
    r.render(createElement(Host, { extra: { onPaint: () => (audited += 1), width: 280 } }))
    expect(entry()!.frameMs.at(-1)).toBe(6)
    r.unmount()
  })

  it('under StrictMode (the app’s root) the first paint is still recorded, from the first render', async () => {
    const r = renderInto(dom)
    const t = performance.now()
    r.render(createElement(StrictMode, null, createElement(Host)))
    // StrictMode renders twice and lays out twice in its rehearsal: the clock moved by every layout and state of it
    const rendered = performance.now() - t
    expect(rendered).toBeGreaterThanOrEqual(6)
    dom.advance(3)
    dom.frame()
    dom.advance(2)
    await turns(painted)
    // its rehearsal tore the effects down before any paint: the first paint still counts from the first render
    expect(entry()!.firstPaintMs).toBe(rendered + 5)
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    r.unmount()
  })

  it('a mount an <Activity> hides and shows again (a view switched away and back) times its first paint from the showing', async () => {
    const r = renderInto(dom)
    const at = (mode: 'visible' | 'hidden'): El => createElement(Activity, { mode, children: createElement(Host) })
    r.render(at('visible'))
    dom.advance(3)
    dom.frame()
    dom.advance(2)
    await turns(painted)
    expect(entry()!.firstPaintMs).toBe(11)
    quietThenIdle()
    // 30 s on the view, then away for 5 s: hidden, its effects torn down and its entry gone; its state kept
    dom.advance(30_000)
    r.render(at('hidden'))
    expect(entry()).toBeUndefined()
    dom.advance(5_000)
    r.render(at('visible'))
    expect(layouts).toBe(1)
    expect(entry()).toMatchObject({ pending: true, firstPaintMs: null })
    dom.advance(3)
    dom.frame()
    dom.advance(2)
    await turns(painted)
    // from the showing to the paint after it (the base and state are kept: no layout), never from the first render
    expect(entry()!.firstPaintMs).toBe(5)
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    r.unmount()
  })

  it('a mount hidden before its first paint leaves the time it was hidden out of that first paint', async () => {
    const r = renderInto(dom)
    const at = (mode: 'visible' | 'hidden'): El => createElement(Activity, { mode, children: createElement(Host) })
    r.render(at('visible'))
    dom.advance(3)
    r.render(at('hidden'))
    // the frame's callback was cancelled with the effects: nothing is recorded while hidden
    expect(dom.frame()).toBe(0)
    await turns()
    expect(entry()).toBeUndefined()
    dom.advance(5_000)
    r.render(at('visible'))
    dom.advance(2)
    dom.frame()
    dom.advance(1)
    await turns(painted)
    // the base and state (6 ms) and 3 ms before it was hidden, then 3 ms from the showing to the paint
    expect(entry()!.firstPaintMs).toBe(12)
    r.unmount()
  })

  it('a mount gone before its first paint arrives records nothing and leaves no message pending', async () => {
    const r = renderInto(dom)
    r.render(createElement(Host))
    dom.frame()
    r.unmount()
    await turns()
    expect(entry()).toBeUndefined()
    // mounted again: its own first paint, from its own first render
    const again = renderInto(dom)
    again.render(createElement(Host))
    dom.frame()
    await turns(painted)
    expect(entry()!.firstPaintMs).not.toBeNull()
    again.unmount()
  })

  it('the page checks read the card the drawing is in: an ellipsis in its note is a problem', () => {
    const card = (note: string): El => createElement(InstrumentCard, { id: 'c', surface: 'test', title: 'Test', note, spoken: ['x'], rule: { what: 'w', source: 's', checks: [] }, minW: 300, children: createElement(Host) })
    const r = renderInto(dom)
    r.render(card('Moon over the day'))
    quietThenIdle()
    expect(entry()!.problems).toEqual([])
    r.unmount()
    const cut = renderInto(dom)
    cut.render(card('Moon over the d…'))
    quietThenIdle()
    expect(entry()!.problems).toEqual(['ellipsis: “Moon over the d…” is written with an ellipsis'])
    cut.unmount()
  })

  it('registers the noon scan the instrument passes', () => {
    const noon = { ends: ['Cn 16°28′'], values: [{ graha: 'Mo', format: 'D°MM′ in sign', text: '22°10′' }] }
    const r = renderInto(dom)
    r.render(createElement(Host, { extra: { noon } }))
    quietThenIdle()
    expect(entry()!.noon).toEqual(noon)
    r.unmount()
  })
})

describe('the motion layer', () => {
  /** The drawing of a fresh mount at state x (what the DOM at rest after motion must be). */
  function coldAt(x: number): string {
    const r = renderInto(dom)
    r.render(createElement(Host, { x0: x }))
    const out = svgOf().outerHTML
    r.unmount()
    return out
  }

  function mounted(): { r: Rendered; motion: RefObject<Layer | null> } {
    const motion = createRef<Layer>()
    const r = renderInto(dom)
    r.render(createElement(Host, { motion }))
    return { r, motion }
  }

  it('a frame hides the layers it stands in for; settle commits the target and puts every layer back in that commit', () => {
    const cold = coldAt(160)
    const { r, motion } = mounted()
    const m = motion.current!
    const sb = new SceneBuilder(W, H, measure)
    sb.line('dynamic', [140, 12], [140, 108], 'inst-now')
    const between = sb.build()
    actNow(() => m.draw({ marks: between.dynamic, texts: [{ id: 'r', x: 200, y: 100, text: 'x 140', size: 10, weight: 400, cls: 'inst-g', anchor: 'start', w: 30, box: { x0: 200, y0: 90, x1: 230, y1: 103 }, opacity: 0.5 }], hideTexts: ['readout'] }))
    expect(layerOf('motion').children.map((c) => c.localName)).toEqual(['line', 'text'])
    expect(layerOf('motion').children[1]!.getAttribute('opacity')).toBe('0.5')
    expect(layerOf('dynamic').getAttribute('visibility')).toBe('hidden')
    expect(layerOf('static').getAttribute('visibility')).toBeNull()
    expect(layerOf('text').children[1]!.getAttribute('visibility')).toBe('hidden')
    m.frame(3.5)
    expect(entry()!.frameMs).toEqual([3.5])
    // the audits wait for rest
    quietThenIdle()
    expect(entry()!.pending).toBe(true)
    // the end: the target committed, and in the same commit the motion layer emptied and every layer shown
    dom.takeMutations()
    actNow(() => m.settle(() => setX(160)))
    expect(layerOf('motion').children).toEqual([])
    expect(svgOf().querySelectorAll('[visibility]')).toEqual([])
    expect(svgOf().outerHTML).toBe(cold)
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    r.unmount()
  })

  it('a motion frame’s marks carry their titles, as the React render writes them', () => {
    const { r, motion } = mounted()
    const sb = new SceneBuilder(W, H, measure)
    sb.line('dynamic', [140, 12], [140, 108], 'inst-now', { title: 'x 140, between' })
    actNow(() => motion.current!.draw({ marks: sb.build().dynamic }))
    const mark = layerOf('motion').children[0]!
    expect(mark.children.map((c) => [c.localName, c.textContent])).toEqual([['title', 'x 140, between']])
    r.unmount()
  })

  it('a MORPH or SHIFT cancelled mid-way leaves the cold render of the state it started from, and the audits run', () => {
    const g = globalThis as unknown as Record<string, unknown>
    const style = g.getComputedStyle as (e: unknown) => Record<string, unknown>
    g.getComputedStyle = (e: unknown) => ({ ...style(e), getPropertyValue: (n: string) => ({ '--dur-morph': '400ms', '--dur-shift': '200ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })[n] ?? '' })
    const cold = coldAt(100)
    const { r, motion } = mounted()
    const m = motion.current!
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    const frame = (x: number): MotionFrame => {
      const sb = new SceneBuilder(W, H, measure)
      sb.line('dynamic', [x, 12], [x, 108], 'inst-now')
      return { marks: sb.build().dynamic, hideTexts: ['readout'] }
    }
    const tw = layerTween({ verb: 'morph', from: 100, to: 200, interp: (a, b, p) => a + (b - a) * p, frame, commit: (x) => setX(x), layer: m })
    dom.advance(100)
    actNow(() => dom.frame())
    expect(layerOf('motion').children).toHaveLength(1)
    expect(layerOf('dynamic').getAttribute('visibility')).toBe('hidden')
    // motion on screen: the entry is pending (its last audit was of the drawing at rest)
    expect(entry()!.pending).toBe(true)
    actNow(() => tw.cancel())
    expect(svgOf().outerHTML).toBe(cold)
    // the audits were waiting for rest: the cancel's settle schedules them
    expect(entry()!.pending).toBe(true)
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    const sh = shiftTween({ to: { deg: -30, cx: 150, cy: 60 }, commit: () => undefined, layer: m })
    dom.advance(50)
    actNow(() => dom.frame())
    expect(svgOf().querySelector('[data-layer="shift"]')!.getAttribute('transform')).not.toBeNull()
    expect(entry()!.pending).toBe(true)
    actNow(() => sh.cancel())
    expect(svgOf().outerHTML).toBe(cold)
    quietThenIdle()
    expect(entry()!.pending).toBe(false)
    r.unmount()
  })

  it('SHIFT moves the one shift group (the hit targets stay); settled, the transform is gone and the DOM is the cold render', () => {
    const cold = coldAt(100)
    const { r, motion } = mounted()
    const m = motion.current!
    actNow(() => m.shift({ deg: -12, cx: 150, cy: 60 }))
    const shiftG = svgOf().querySelector('[data-layer="shift"]')!
    expect(shiftG.getAttribute('transform')).toBe('rotate(-12 150 60)')
    expect(shiftG.contains(layerOf('static'))).toBe(true)
    expect(shiftG.contains(layerOf('hit'))).toBe(false)
    actNow(() => m.shift({ dx: 5, dy: -2 }))
    expect(shiftG.getAttribute('transform')).toBe('translate(5 -2)')
    // a settle whose state is already the target still puts the drawing back (the mount re-renders itself)
    actNow(() => m.settle(() => setX(100)))
    expect(shiftG.getAttribute('transform')).toBeNull()
    expect(svgOf().outerHTML).toBe(cold)
    r.unmount()
  })

  it('a cross-fade hides the new text’s own node while the old fades out and the new in, and shows it when it settles', () => {
    const g = globalThis as unknown as Record<string, unknown>
    const style = g.getComputedStyle as (e: unknown) => Record<string, unknown>
    g.getComputedStyle = (e: unknown) => ({ ...style(e), getPropertyValue: (n: string) => ({ '--dur-fast': '120ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })[n] ?? '' })
    const { r, motion } = mounted()
    const m = motion.current!
    const old = stateAt(100)(layout({ w: W, h: H })).text[1]!
    actNow(() => setX(150))
    const next = stateAt(150)(layout({ w: W, h: H })).text[1]!
    actNow(() => crossFade({ old, next, layer: m }))
    const readout = layerOf('text').children[1]!
    expect(readout.textContent).toBe('x 150')
    expect(readout.getAttribute('visibility')).toBe('hidden')
    expect(layerOf('motion').children.map((c) => [c.textContent, c.getAttribute('opacity')])).toEqual([
      ['x 100', '1'],
      ['x 150', '0'],
    ])
    // the dynamic layer is not replaced by a cross-fade
    expect(layerOf('dynamic').getAttribute('visibility')).toBeNull()
    dom.advance(60)
    actNow(() => dom.frame())
    expect(layerOf('motion').children.map((c) => c.getAttribute('opacity'))).toEqual(['0.5', '0.5'])
    dom.advance(80)
    actNow(() => dom.frame())
    expect(layerOf('motion').children).toEqual([])
    expect(readout.getAttribute('visibility')).toBeNull()
    r.unmount()
  })
})

describe('the card’s spoken list describes the drawing (IK.md §11)', () => {
  it('the card renders the lines it copies, and the mount inside is described by them', () => {
    const lines = ['Moon: from Karka 16 degrees 28 minutes to Karka 28 degrees 23 minutes over the day', 'SAV sum 337: holds']
    const card = (children: ReactNode): El => createElement(InstrumentCard, { id: 'c', surface: 'test', title: 'Test', spoken: lines, rule: { what: 'w', source: 's', checks: [] }, minW: 300, children })
    const r = renderInto(dom)
    r.render(card(createElement(Host)))
    const list = dom.container.querySelector('.inst-spoken')!
    expect(list.children.map((li) => li.textContent)).toEqual(lines)
    expect(list.getAttribute('class')).toContain('visually-hidden')
    expect(svgOf().getAttribute('aria-describedby')).toBe(list.getAttribute('id'))
    r.unmount()
  })
})
