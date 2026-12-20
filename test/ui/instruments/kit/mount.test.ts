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
 *   a target committed through an external store is drawn in the commit that clears the motion layer;
 * - the noon scan is registered; the drawing is a named group whose details are its card's spoken list (never its
 *   description, which the browser cuts), the list kept in the tree; its marks and texts are hidden (the hit targets
 *   carry the facts).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Activity, Fragment, StrictMode, createElement, createRef, useLayoutEffect, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { InstrumentVerify } from '../../../../src/renderer/src/instruments/kit/audit'
import { SceneBuilder, sectorD, type HitTarget, type Mark, type Scene, type SceneText } from '../../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'
import { installDom, type Dom, type FakeElement, type Mutation } from './fixtures/fakeDom'
import { actNow, renderInto, type Rendered } from './fixtures/render'

// The .tsx modules and kit/motion.ts load at run time (this test project has no DOM or JSX library); their props and
// the motion layer's types are typed here.
type El = ReturnType<typeof createElement>
interface MotionFrame {
  marks?: readonly (Mark & { opacity?: number })[]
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
  roleDescription?: string
  grid?: boolean
}
let MeasuredMount: (p: MountProps) => El
let InstrumentCard: (p: Record<string, unknown>) => El
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
/** A card in the app's provider (its rule line reads the display's numerals). */
const inApp = (el: El): El => createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: el })
let AUDIT_QUIET_MS: number
let markKeys: (marks: readonly Mark[]) => string[]
let crossFade: (o: { old: SceneText; next: SceneText; layer: Layer }) => unknown
let layerTween: (o: { verb: 'morph'; from: number; to: number; interp: (a: number, b: number, p: number) => number; frame: (s: number) => MotionFrame; commit: (s: number) => void; layer: Layer }) => { cancel(): void }
let shiftTween: (o: { to: Shift; commit: (to: Shift) => void; layer: Layer }) => { cancel(): void }

beforeAll(async () => {
  ;({ MeasuredMount, AUDIT_QUIET_MS, markKeys } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as {
    MeasuredMount: typeof MeasuredMount
    AUDIT_QUIET_MS: number
    markKeys: typeof markKeys
  })
  ;({ InstrumentCard } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { InstrumentCard: typeof InstrumentCard })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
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

describe('a layer’s keys (IK.md §4; S18-layers-b2fix2/3)', () => {
  /** Periods as a host draws them: placed and classed by their own id, never by their place in the list. */
  const periodStates = new Map<string, (base: Scene) => Scene>()
  const periods = (ids: readonly number[]): ((base: Scene) => Scene) => {
    const k = ids.join(',')
    if (!periodStates.has(k))
      periodStates.set(k, (base) => {
        const sb = SceneBuilder.over(base, measure)
        for (const id of ids) sb.rect('dynamic', 20 + id * 30, 50, 20, 10, id % 2 ? 'inst-seg-b' : 'inst-seg-a', { data: { p: id }, title: `period ${id}` })
        return sb.build()
      })
    return periodStates.get(k)!
  }
  let setIds: (ids: readonly number[]) => void = () => undefined
  function Periods(): El {
    const [ids, set] = useState<readonly number[]>([1, 2, 3])
    setIds = set
    return createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout, state: periods(ids) })
  }

  it('a mark put first in a layer adds its own node; every later mark keeps its node, unwritten', () => {
    const r = renderInto(dom)
    r.render(createElement(Periods))
    const before = [...layerOf('dynamic').children]
    expect(before.map((e) => e.getAttribute('data-p'))).toEqual(['1', '2', '3'])
    dom.takeMutations()
    actNow(() => setIds([0, 1, 2, 3]))
    const ms = dom.takeMutations()
    const after = [...layerOf('dynamic').children]
    expect(after.map((e) => e.getAttribute('data-p'))).toEqual(['0', '1', '2', '3'])
    expect(after.slice(1)).toEqual(before)
    for (const e of before) expect(inside(e, ms)).toEqual([])
    // and one leaving: the rest stay as they were
    dom.takeMutations()
    actNow(() => setIds([0, 2, 3]))
    const gone = dom.takeMutations()
    expect([...layerOf('dynamic').children]).toEqual([after[0], after[2], after[3]])
    for (const e of [after[0]!, after[2]!, after[3]!]) expect(inside(e, gone)).toEqual([])
    r.unmount()
  })

  it('keys are what a mark is: its kind, class, data and frame value; a mark met again takes its occurrence', () => {
    const sb = new SceneBuilder(W, H, measure)
    sb.rect('static', 0, 0, 10, 10, 'inst-seg-a', { data: { p: 1 } })
    sb.rect('static', 40, 0, 10, 10, 'inst-seg-a', { data: { p: 1 } })
    sb.line('static', [0, 0], [0, 10], 'inst-fu', { frame: { name: 'time', v: 2460000.5 } })
    sb.line('static', [5, 0], [5, 10], 'inst-fu')
    sb.line('static', [9, 0], [9, 10], 'inst-fu')
    const keys = markKeys(sb.build().static)
    expect(keys).toEqual(['rect inst-seg-a p=1', '2 rect inst-seg-a p=1', 'line inst-fu @time=2460000.5', 'line inst-fu', '2 line inst-fu'])
    expect(new Set(keys).size).toBe(keys.length)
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
    expect(entry()!.firstPaintFrom).toBe('mount')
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
    expect(entry()!.firstPaintFrom).toBe('mount')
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
    expect(entry()!.firstPaintFrom).toBe('mount')
    const seq = entry()!.firstPaintSeq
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
    // from the showing to the paint after it (the base and state are kept: no layout), never from the first render;
    // registered as a showing, a newer first paint than the mount's (T-PERF times mounts only: review 2)
    expect(entry()!.firstPaintMs).toBe(5)
    expect(entry()!.firstPaintFrom).toBe('show')
    expect(entry()!.firstPaintSeq).toBeGreaterThan(seq)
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
    // the base and state (6 ms) and 3 ms before it was hidden, then 3 ms from the showing to the paint: still the mount's
    expect(entry()!.firstPaintMs).toBe(12)
    expect(entry()!.firstPaintFrom).toBe('mount')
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
    const card = (note: string): El => inApp(createElement(InstrumentCard, { id: 'c', surface: 'test', title: 'Test', note, spoken: ['x'], rule: { what: 'w', source: 's', checks: [] }, minW: 300, children: createElement(Host) }))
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
    const noon = { ends: ['Cn 16°28′'], values: [{ graha: 'Mo', format: 'D°MM′ in sign', text: '22°10′' }], instants: [] }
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

  it('a motion frame’s marks carry their titles, as the React render writes them, and an opacity where one is given', () => {
    const { r, motion } = mounted()
    const sb = new SceneBuilder(W, H, measure)
    sb.line('dynamic', [140, 12], [140, 108], 'inst-now', { title: 'x 140, between' })
    sb.line('dynamic', [150, 12], [150, 108], 'inst-now')
    const [titled, fading] = sb.build().dynamic
    actNow(() => motion.current!.draw({ marks: [titled!, { ...fading!, opacity: 0.25 }] }))
    const [mark, faded] = layerOf('motion').children
    expect(mark!.children.map((c) => [c.localName, c.textContent])).toEqual([['title', 'x 140, between']])
    expect(mark!.getAttribute('opacity')).toBeNull()
    expect(faded!.getAttribute('opacity')).toBe('0.25')
    r.unmount()
  })

  it('a target committed through an external store (its sync-lane update rendered with the mount’s own): one commit draws it and clears the motion layer, in act and from a frame outside it', async () => {
    const cold = coldAt(160)
    let x = 100
    const subs = new Set<() => void>()
    const sub = (l: () => void): (() => void) => {
      subs.add(l)
      return () => subs.delete(l)
    }
    const get = (): number => x
    const set = (v: number): void => {
      x = v
      for (const l of [...subs]) l()
    }
    // each commit of the store's render, read after the mount's own layout effects (a later sibling's run after them)
    const seen: { x1: string | null; motion: number; hidden: boolean }[] = []
    function Watch(): null {
      useSyncExternalStore(sub, get)
      useLayoutEffect(() => {
        seen.push({ x1: layerOf('dynamic').children[0]?.getAttribute('x1') ?? null, motion: layerOf('motion').children.length, hidden: layerOf('dynamic').getAttribute('visibility') === 'hidden' })
      })
      return null
    }
    const motion = createRef<Layer>()
    function StoreHost(): El {
      const v = useSyncExternalStore(sub, get)
      return createElement(Fragment, null, createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout, state: stateAt(v), motion }), createElement(Watch))
    }
    const r = renderInto(dom)
    r.render(createElement(StoreHost))
    const sb = new SceneBuilder(W, H, measure)
    sb.line('dynamic', [140, 12], [140, 108], 'inst-now')
    actNow(() => motion.current!.draw({ marks: sb.build().dynamic }))
    expect(layerOf('motion').children).toHaveLength(1)
    seen.length = 0
    actNow(() => motion.current!.settle(() => set(160)))
    // the commit that drew the target showed no motion frame over it, and no layer hidden
    expect(seen).toEqual([{ x1: '160', motion: 0, hidden: false }])
    expect(svgOf().outerHTML).toBe(cold)
    // outside act, as a tween's commit frame calls it: React's own scheduling, not act's batch, makes the passes; the
    // store's update (SyncLane) and the mount's (DefaultLane) still render in one, so no commit shows the motion frame
    // over the target (a flushSync in settle is not needed)
    actNow(() => motion.current!.draw({ marks: sb.build().dynamic }))
    seen.length = 0
    const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    g.IS_REACT_ACT_ENVIRONMENT = false
    try {
      motion.current!.settle(() => set(140))
      // React's scheduler runs its tasks on setImmediate here (this file fakes setTimeout): twenty turns let every pass run
      for (let k = 0; k < 20; k++) await new Promise((res) => setImmediate(res))
    } finally {
      g.IS_REACT_ACT_ENVIRONMENT = true
    }
    expect(seen).toEqual([{ x1: '140', motion: 0, hidden: false }])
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
    // the frame at p = 1: the old text gone, the new at full opacity over its own node, still hidden
    dom.advance(80)
    actNow(() => dom.frame())
    expect(layerOf('motion').children.map((c) => [c.textContent, c.getAttribute('opacity')])).toEqual([
      ['x 100', '0'],
      ['x 150', '1'],
    ])
    expect(readout.getAttribute('visibility')).toBe('hidden')
    // the next frame settles: the motion layer empty, the new text's own node shown
    dom.advance(16)
    actNow(() => dom.frame())
    expect(layerOf('motion').children).toEqual([])
    expect(readout.getAttribute('visibility')).toBeNull()
    r.unmount()
  })
})

describe('the card’s spoken list is the drawing’s details (IK.md §11)', () => {
  it('the card renders the lines it copies, always in the tree; the mount inside has them as its details, never as its description', () => {
    const lines = ['Moon: from Karka 16 degrees 28 minutes to Karka 28 degrees 23 minutes over the day', 'SAV sum 337: holds']
    const card = (children: ReactNode): El => inApp(createElement(InstrumentCard, { id: 'c', surface: 'test', title: 'Test', spoken: lines, rule: { what: 'w', source: 's', checks: [] }, minW: 300, children }))
    const r = renderInto(dom)
    r.render(card(createElement(Host)))
    const list = dom.container.querySelector('.inst-spoken')!
    expect(list.children.map((li) => li.textContent)).toEqual(lines)
    expect(list.getAttribute('class')).toContain('visually-hidden')
    expect(svgOf().getAttribute('aria-details')).toBe(list.getAttribute('id'))
    // a description is flattened and cut after about a hundred nodes (review 2): the list is no description, and it
    // stays content a screen reader reaches line by line
    expect(svgOf().getAttribute('aria-describedby')).toBeNull()
    expect(list.getAttribute('aria-hidden')).toBeNull()
    r.unmount()
  })

  it('the drawing is a named group with its role description; its marks and texts are hidden, its hit targets read', () => {
    const r = renderInto(dom)
    r.render(createElement(Host, { extra: { roleDescription: 'viṃśopaka strata' } }))
    expect(svgOf().getAttribute('role')).toBe('group')
    expect(svgOf().getAttribute('aria-label')).toBe('Mount test')
    expect(svgOf().getAttribute('aria-roledescription')).toBe('viṃśopaka strata')
    expect(layerOf('shift').getAttribute('aria-hidden')).toBe('true')
    expect(layerOf('hit').getAttribute('aria-hidden')).toBeNull()
    expect(layerOf('hit').children[0]!.getAttribute('aria-label')).toBe('Frame')
    r.render(createElement(Host))
    expect(svgOf().getAttribute('aria-roledescription')).toBeNull()
    r.unmount()
  })

  it('a target with an outline keeps its box as the hit area (grown to 24 × 24) and draws the outline as its ring', () => {
    const d = sectorD(150, 60, 20, 50, 0, 60)
    const outlined = (box: { w: number; h: number }): Scene => {
      const sb = new SceneBuilder(box.w, box.h, measure)
      sb.hit('box', { x0: 10, y0: 10, x1: 20, y1: 20 }, 'Box')
      sb.hitOutlined('sector', { x0: 150, y0: 50, x1: 160, y1: 60 }, d, 'Sector', { sign: 1 })
      return sb.build()
    }
    const r = renderInto(dom)
    r.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: outlined }))
    const [box, sector, ring] = layerOf('hit').children
    expect([box!.localName, box!.getAttribute('class')]).toEqual(['rect', 'inst-hit'])
    // the outlined target is a box target too: grown about its mark, labelled, keyed
    expect([sector!.localName, sector!.getAttribute('class'), sector!.getAttribute('data-hit'), sector!.getAttribute('aria-label')]).toEqual(['rect', 'inst-hit inst-hit-o', 'sector', 'Sector'])
    expect([sector!.getAttribute('x'), sector!.getAttribute('y'), sector!.getAttribute('width'), sector!.getAttribute('height')]).toEqual(['143', '43', '24', '24'])
    expect(sector!.getAttribute('data-sign')).toBe('1')
    // its ring follows it: the outline, hidden from assistive technology, no target of its own
    expect([ring!.localName, ring!.getAttribute('class'), ring!.getAttribute('d'), ring!.getAttribute('aria-hidden'), ring!.getAttribute('data-hit')]).toEqual(['path', 'inst-hit-ring', d, 'true', null])
    expect(layerOf('hit').children).toHaveLength(3)
    r.unmount()
  })

  it('a target given a title draws it as its rect’s <title> child (an SVG title attribute shows nothing); one without draws none (S15)', () => {
    const titled = (box: { w: number; h: number }): Scene => {
      const sb = new SceneBuilder(box.w, box.h, measure)
      sb.hit('cell', { x0: 10, y0: 10, x1: 40, y1: 34 }, 'Moon in Rohiṇī')
      sb.titleHit('cell', 'Rohiṇī, the 4th nakṣatra')
      sb.hit('bare', { x0: 50, y0: 10, x1: 80, y1: 34 }, 'Sun')
      expect(() => sb.titleHit('none', 'x')).toThrow('titleHit: no hit target none')
      return sb.build()
    }
    const r = renderInto(dom)
    r.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: titled }))
    const [cell, bare] = layerOf('hit').children
    expect(cell!.getAttribute('title')).toBeNull()
    expect(cell!.children.map((c) => [c.localName, c.textContent])).toEqual([['title', 'Rohiṇī, the 4th nakṣatra']])
    expect(cell!.getAttribute('aria-label')).toBe('Moon in Rohiṇī')
    // a title with words of its own is the target's description (SVG-AAM): no empty description stands in its way
    expect(cell!.getAttribute('aria-description')).toBeNull()
    expect(bare!.children).toHaveLength(0)
    r.unmount()
  })

  it('a host’s own <title> passed through hitProps is kept where the scene gives the target none; a target titled both ways throws, never dropping one (review 1 of wave 4: every kāraka change mark and strata cell lost its tooltip)', () => {
    const scene =
      (both: boolean) =>
      (box: { w: number; h: number }): Scene => {
        const sb = new SceneBuilder(box.w, box.h, measure)
        sb.hit('ev:1', { x0: 10, y0: 10, x1: 40, y1: 34 }, 'AmK, 2 changes')
        sb.hit('ev:2', { x0: 50, y0: 10, x1: 80, y1: 34 }, 'BK, 1 change')
        if (both) sb.titleHit('ev:2', 'BK, 1 change')
        return sb.build()
      }
    // the host titles each target itself, as the Kāraka ladder and the strata did before `titleHit`
    const hostTitled = (h: HitTarget): Record<string, unknown> => ({ tabIndex: -1, children: createElement('title', null, `${h.label}.`) })
    const r = renderInto(dom)
    r.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: scene(false), hitProps: hostTitled }))
    const titles = (): (string | null)[] => layerOf('hit').children.map((c) => c.children.find((t) => t.localName === 'title')?.textContent ?? null)
    expect(titles()).toEqual(['AmK, 2 changes.', 'BK, 1 change.'])
    expect(layerOf('hit').children.map((c) => c.getAttribute('tabindex'))).toEqual(['-1', '-1'])
    r.unmount()
    // the same host with a target the scene titles too: a host error, loud
    const bad = renderInto(dom)
    expect(() => bad.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: scene(true), hitProps: hostTitled }))).toThrow("SceneSvg: hit target ev:2 is titled twice (titleHit and its hitProps' children)")
    bad.unmount()
  })

  it('a title that repeats the label is no second description (an empty aria-description, IK.md §4); a host’s own description replaces it', () => {
    const scene = (box: { w: number; h: number }): Scene => {
      const sb = new SceneBuilder(box.w, box.h, measure)
      sb.hit('Su:D1', { x0: 10, y0: 10, x1: 40, y1: 34 }, 'Sun D1 Siṃha')
      sb.titleHit('Su:D1', 'Sun D1 Siṃha')
      sb.hit('Mo:D1', { x0: 50, y0: 10, x1: 80, y1: 34 }, 'Moon D1 Karka')
      sb.titleHit('Mo:D1', 'Moon D1 Karka')
      return sb.build()
    }
    const r = renderInto(dom)
    // the strata's row name as the description of the Moon's cell only
    const described = (h: HitTarget): Record<string, unknown> => (h.key === 'Mo:D1' ? { 'aria-description': 'Moon 12.5 of 20' } : {})
    r.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: scene, hitProps: described }))
    const [su, mo] = layerOf('hit').children
    expect([su!.getAttribute('aria-label'), su!.getAttribute('aria-description'), su!.children.map((c) => c.textContent)]).toEqual(['Sun D1 Siṃha', '', ['Sun D1 Siṃha']])
    expect([mo!.getAttribute('aria-label'), mo!.getAttribute('aria-description'), mo!.children.map((c) => c.textContent)]).toEqual(['Moon D1 Karka', 'Moon 12.5 of 20', ['Moon D1 Karka']])
    r.unmount()
  })

  it('a grid drawing: its targets grouped into rows in scene order, each a gridcell whatever hitProps give, a ring in its row; a target in no row is reported', () => {
    const d = sectorD(150, 60, 20, 50, 0, 60)
    const cell = (i: number, j: number): { x0: number; y0: number; x1: number; y1: number } => ({ x0: 30 * j, y0: 30 * i, x1: 30 * j + 24, y1: 30 * i + 24 })
    // Saturn's cells, then Jupiter's (the first outlined), then Saturn's second: it joins Saturn's row, after the first
    const cells =
      (loose: boolean) =>
      (box: { w: number; h: number }): Scene => {
        const sb = new SceneBuilder(box.w, box.h, measure)
        sb.hit('Sa:1', cell(0, 0), 'Saturn in Meṣa', undefined, 'Sa')
        sb.hitOutlined('Ju:1', cell(1, 0), d, 'Jupiter in Meṣa', { sign: 1 }, 'Ju')
        sb.hit('Ju:2', cell(1, 1), 'Jupiter in Vṛṣabha', undefined, 'Ju')
        sb.hit('Sa:2', cell(0, 1), 'Saturn in Vṛṣabha', undefined, 'Sa')
        if (loose) sb.hit('probe', cell(2, 0), 'Probe')
        return sb.build()
      }
    const mount = (loose: boolean): El =>
      createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: cells(loose), grid: true, hitProps: () => ({ role: 'button', tabIndex: -1 }) })
    const r = renderInto(dom)
    r.render(mount(false))
    expect(svgOf().getAttribute('role')).toBe('grid')
    expect(svgOf().getAttribute('aria-label')).toBe('Mount test')
    const rows = layerOf('hit').children
    expect(rows.map((g) => [g.localName, g.getAttribute('role'), g.getAttribute('data-row')])).toEqual([
      ['g', 'row', 'Sa'],
      ['g', 'row', 'Ju'],
    ])
    expect(rows.map((g) => g.children.map((c) => c.getAttribute('data-hit') ?? c.getAttribute('class')))).toEqual([
      ['Sa:1', 'Sa:2'],
      ['Ju:1', 'inst-hit-ring', 'Ju:2'],
    ])
    // each cell a gridcell (the instrument's role given way), the instrument's other props and the target's data kept
    const hits = layerOf('hit').querySelectorAll('[data-hit]')
    expect(hits.map((c) => [c.getAttribute('role'), c.getAttribute('tabindex')])).toEqual(Array(4).fill(['gridcell', '-1']))
    expect(rows[1]!.children[0]!.getAttribute('data-sign')).toBe('1')
    quietThenIdle()
    expect(entry()!.problems).toEqual([])
    r.unmount()
    // a target with no row is drawn after the rows, in none, keeps the instrument's role, and the page checks name it
    const bad = renderInto(dom)
    bad.render(mount(true))
    const last = layerOf('hit').children.at(-1)!
    expect([last.getAttribute('data-hit'), last.getAttribute('role')]).toEqual(['probe', 'button'])
    quietThenIdle()
    expect(entry()!.problems).toEqual(['grid: probe is in no row'])
    bad.unmount()
    // without grid the same scene is a group of flat targets, the instrument's role kept
    const flat = renderInto(dom)
    flat.render(createElement(MeasuredMount, { id: ID, label: 'Mount test', width: W, height: H, layout: cells(false), hitProps: () => ({ role: 'button' }) }))
    expect(svgOf().getAttribute('role')).toBe('group')
    expect(layerOf('hit').children.map((c) => c.getAttribute('data-hit') ?? c.getAttribute('class'))).toEqual(['Sa:1', 'Ju:1', 'inst-hit-ring', 'Ju:2', 'Sa:2'])
    expect(layerOf('hit').querySelectorAll('[data-hit]').map((c) => c.getAttribute('role'))).toEqual(Array(4).fill('button'))
    flat.unmount()
  })
})
