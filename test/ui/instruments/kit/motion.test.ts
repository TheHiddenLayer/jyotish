/**
 * Motion (INSTRUMENTS §1.6, A2; INSTRUMENTS-PORT §4.11 "motion"; IK.md §8): with the durations forced to 0 the final
 * frame is committed synchronously and nothing is drawn; a retarget mid-tween starts from the frame on screen; the last
 * frame is the target itself, drawn at p = 1 and committed at the next frame; the registry counts the tweens running and
 * at p = 1 (`window.__verify.motion`). Durations and easing are read from the computed style at each tween's
 * start (one source for reduced motion and the OS preference). MORPH moves angles along the shorter arc; a
 * discontinuous value snaps half-way. The verbs over the motion layer (`layerTween`, `shiftTween`, `crossFade`) draw,
 * time each frame and end in one `settle`; cancelled, they settle once with nothing committed, so no frame is left on
 * screen. (That the DOM after a settle is the cold render is mount.test.ts's, through MeasuredMount.)
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { DURATION_MS } from '../../../../src/renderer/src/model/tokens'
import type { Mark, SceneText } from '../../../../src/renderer/src/instruments/kit/scene'

// motion.ts reads the computed style and requestAnimationFrame (the DOM library, which this test project does not
// type), so it is imported at run time, as the shell tests import their views; its API is typed here by hand.
interface MotionFrame {
  marks?: readonly Mark[]
  texts?: readonly (SceneText & { opacity?: number })[]
  replaces?: readonly ('static' | 'dynamic' | 'text')[]
  hideTexts?: readonly string[]
}
type Shift = { dx: number; dy: number } | { deg: number; cx: number; cy: number }
interface Clock {
  now: () => number
  frame: (cb: () => void) => number
  cancel: (id: number) => void
}
interface Tween<S> {
  current(): S
  retarget(to: S): void
  cancel(): void
  readonly done: boolean
}
interface TweenOptions<S> {
  verb: 'shift' | 'morph' | 'explain' | 'fast'
  from: S
  to: S
  interp: (a: S, b: S, p: number) => S
  draw: (s: S) => void
  commit: (s: S) => void
  clock?: Clock
  onFrame?: (ms: number) => void
  onCancel?: () => void
}
interface MotionApi {
  tokenMs: (name: keyof typeof DURATION_MS) => number
  tokenEase: (name: 'standard' | 'enter' | 'exit') => (p: number) => number
  cubicBezier: (x1: number, y1: number, x2: number, y2: number) => (p: number) => number
  lerp: (a: number, b: number, p: number) => number
  lerpAngle: (a: number, b: number, p: number) => number
  snap: <T>(a: T, b: T, p: number) => T
  tween: <S>(o: TweenOptions<S>) => Tween<S>
  layerTween: <S>(o: { verb: 'morph' | 'explain'; from: S; to: S; interp: (a: S, b: S, p: number) => S; frame: (s: S) => MotionFrame; commit: (s: S) => void; layer: Layer; clock?: Clock }) => Tween<S>
  shiftTween: (o: { to: Shift; from?: Shift; commit: (to: Shift) => void; layer: Layer; clock?: Clock }) => Tween<Shift>
  crossFade: (o: { old: SceneText; next: SceneText; layer: Layer; clock?: Clock }) => Tween<number> | null
  lerpShift: (a: Shift, b: Shift, p: number) => Shift
  noShift: (t: Shift) => Shift
}
/** The motion layer's handle (kit/motion.ts `MotionLayer`). */
interface Layer {
  draw(frame: MotionFrame): void
  shift(t: Shift | null): void
  settle(commit: () => void): void
  frame(ms: number): void
}
let M: MotionApi
beforeAll(async () => {
  M = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/motion' + '.ts')) as MotionApi
})

/** A clock the test advances by hand: `tick(ms)` moves time and runs the frames queued before it. */
function fakeClock(): Clock & { tick: (ms: number) => void; queued: () => number } {
  let t = 1000
  let next = 1
  const q = new Map<number, () => void>()
  return {
    now: () => t,
    frame: (cb) => {
      const id = next++
      q.set(id, cb)
      return id
    },
    cancel: (id) => {
      q.delete(id)
    },
    tick(ms) {
      t += ms
      const run = [...q.values()]
      q.clear()
      for (const cb of run) cb()
    },
    queued: () => q.size,
  }
}

/** A computed style whose `--dur-*` and `--ease-*` the test sets. */
function stubStyle(vars: Record<string, string>): void {
  const g = globalThis as unknown as Record<string, unknown>
  g.document = { documentElement: {} }
  g.getComputedStyle = () => ({ getPropertyValue: (n: string) => vars[n] ?? '' })
}

afterEach(() => {
  const g = globalThis as unknown as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
})

/** A motion layer that records what the verbs ask of it; `settle` runs the commit at once. */
function recorder(): Layer & { log: (string | MotionFrame | Shift | null)[]; frames: number[]; settles: number } {
  const r = {
    log: [] as (string | MotionFrame | Shift | null)[],
    frames: [] as number[],
    settles: 0,
    draw: (f: MotionFrame) => void r.log.push(f),
    shift: (t: Shift | null) => void r.log.push(t),
    settle: (commit: () => void) => {
      r.settles += 1
      r.log.push('settle')
      commit()
    },
    frame: (ms: number) => void r.frames.push(ms),
  }
  return r
}

describe('tokens are read from the computed style at the start of each tween', () => {
  it('falls back to the token table without a DOM', () => {
    expect(M.tokenMs('morph')).toBe(DURATION_MS.morph)
    expect(M.tokenEase('standard')(0.5)).toBeCloseTo(M.cubicBezier(0.2, 0, 0, 1)(0.5), 12)
  })

  it('reads ms and s, and the reduced-motion zero', () => {
    stubStyle({ '--dur-morph': '480ms', '--dur-shift': '0.32s', '--dur-explain': '0ms' })
    expect(M.tokenMs('morph')).toBe(480)
    expect(M.tokenMs('shift')).toBeCloseTo(320, 9)
    expect(M.tokenMs('explain')).toBe(0)
  })
})

describe('tween', () => {
  it('with the duration forced to 0, commits the final frame synchronously and draws nothing in between', () => {
    stubStyle({ '--dur-morph': '0ms' })
    const clock = fakeClock()
    const drawn: number[] = []
    const committed: number[] = []
    const tw = M.tween({ verb: 'morph', from: 10, to: 350, interp: M.lerpAngle, draw: (s) => drawn.push(s), commit: (s) => committed.push(s), clock })
    expect(committed).toEqual([350])
    expect(drawn).toEqual([])
    expect(tw.done).toBe(true)
    expect(clock.queued()).toBe(0)
  })

  it('runs over its duration along the eased shorter arc; its last frame is the target itself', () => {
    stubStyle({ '--dur-morph': '400ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const drawn: number[] = []
    const committed: number[] = []
    const frames: number[] = []
    const tw = M.tween({ verb: 'morph', from: 350, to: 10, interp: M.lerpAngle, draw: (s) => drawn.push(s), commit: (s) => committed.push(s), clock, onFrame: (ms) => frames.push(ms) })
    expect(committed).toEqual([])
    clock.tick(100)
    clock.tick(100)
    // linear easing: a quarter and a half of the 20° arc through 0°, never back the long way
    expect(drawn[0]).toBeCloseTo(355, 9)
    expect(drawn[1]).toBeCloseTo(360, 9)
    // past the duration: the frame at p = 1 is the target itself (not an interpolated value), committed a frame later
    clock.tick(250)
    expect(drawn).toHaveLength(3)
    expect(drawn[2]).toBe(10)
    expect(committed).toEqual([])
    expect(tw.done).toBe(false)
    clock.tick(16)
    expect(committed).toEqual([10])
    expect(drawn).toHaveLength(3)
    expect(tw.done).toBe(true)
    expect(tw.current()).toBe(10)
    expect(frames).toHaveLength(4)
    expect(clock.queued()).toBe(0)
  })

  it('a retarget mid-tween starts from the frame on screen, re-reading the duration', () => {
    stubStyle({ '--dur-shift': '200ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const drawn: number[] = []
    const committed: number[] = []
    const tw = M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: (s) => drawn.push(s), commit: (s) => committed.push(s), clock })
    clock.tick(50)
    expect(tw.current()).toBeCloseTo(25, 9)
    // the token changes mid-tween: the retarget reads the new 400 ms and starts from the frame on screen
    stubStyle({ '--dur-shift': '400ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    tw.retarget(-100)
    expect(clock.queued()).toBe(1)
    clock.tick(100)
    // a quarter of the way from 25 (the frame on screen) to −100
    expect(tw.current()).toBeCloseTo(25 + (-100 - 25) * 0.25, 9)
    clock.tick(400)
    expect(drawn.at(-1)).toBe(-100)
    clock.tick(16)
    expect(committed).toEqual([-100])
    expect(drawn.every((v) => Number.isFinite(v))).toBe(true)
  })

  it('a retarget under reduced motion commits the new target at once', () => {
    stubStyle({ '--dur-shift': '200ms' })
    const clock = fakeClock()
    const committed: number[] = []
    const tw = M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: () => undefined, commit: (s) => committed.push(s), clock })
    clock.tick(50)
    stubStyle({ '--dur-shift': '0ms' })
    tw.retarget(40)
    expect(committed).toEqual([40])
    expect(clock.queued()).toBe(0)
  })

  it('cancel stops drawing and commits nothing', () => {
    stubStyle({ '--dur-shift': '200ms' })
    const clock = fakeClock()
    const committed: number[] = []
    const tw = M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: () => undefined, commit: (s) => committed.push(s), clock })
    tw.cancel()
    clock.tick(500)
    expect(committed).toEqual([])
    expect(tw.done).toBe(true)
  })

  it('cancel calls onCancel once, mid-tween only: a second cancel, or one after the end, does nothing', () => {
    stubStyle({ '--dur-shift': '200ms' })
    const clock = fakeClock()
    let cancels = 0
    const tw = M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: () => undefined, commit: () => undefined, onCancel: () => (cancels += 1), clock })
    clock.tick(50)
    tw.cancel()
    tw.cancel()
    expect(cancels).toBe(1)
    const ended = M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: () => undefined, commit: () => undefined, onCancel: () => (cancels += 1), clock })
    clock.tick(500)
    clock.tick(16)
    expect(ended.done).toBe(true)
    ended.cancel()
    expect(cancels).toBe(1)
  })

  it('the registry counts each tween running until its commit or cancel, and at p = 1 for the one frame before its commit', () => {
    stubStyle({ '--dur-shift': '200ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const g = globalThis as unknown as { window?: { __verify?: { motion?: { running: number; final: number } } } }
    g.window = {}
    try {
      const counts = (): { running: number; final: number } | undefined => g.window!.__verify?.motion
      const clock = fakeClock()
      const committed: number[] = []
      const make = (): Tween<number> => M.tween({ verb: 'shift', from: 0, to: 100, interp: M.lerp, draw: () => undefined, commit: (s) => committed.push(s), clock })
      const a = make()
      expect(counts()).toEqual({ running: 1, final: 0 })
      clock.tick(100)
      expect(counts()).toEqual({ running: 1, final: 0 })
      clock.tick(150)
      expect(counts()).toEqual({ running: 1, final: 1 })
      clock.tick(16)
      expect(committed).toEqual([100])
      expect(a.done).toBe(true)
      expect(counts()).toEqual({ running: 0, final: 0 })
      // cancelled at p = 1: nothing committed, counted out
      const b = make()
      clock.tick(250)
      expect(counts()).toEqual({ running: 1, final: 1 })
      b.cancel()
      clock.tick(16)
      expect(committed).toEqual([100])
      expect(counts()).toEqual({ running: 0, final: 0 })
      // retargeted at p = 1: running again from the target on screen, no longer at p = 1
      const c = make()
      clock.tick(250)
      c.retarget(50)
      expect(counts()).toEqual({ running: 1, final: 0 })
      clock.tick(250)
      clock.tick(16)
      expect(committed).toEqual([100, 50])
      expect(counts()).toEqual({ running: 0, final: 0 })
      // a 0 ms tween is counted in neither
      stubStyle({ '--dur-shift': '0ms' })
      make()
      expect(committed).toEqual([100, 50, 100])
      expect(counts()).toEqual({ running: 0, final: 0 })
    } finally {
      delete g.window
    }
  })
})

describe('the verbs over the motion layer', () => {
  const text = (id: string, t: string): SceneText => ({ id, x: 10, y: 20, text: t, size: 10, weight: 400, cls: 'inst-g', anchor: 'start', w: 6 * t.length, box: { x0: 10, y0: 10, x1: 10 + 6 * t.length, y1: 22 } })

  it('layerTween (MORPH): each frame drawn through the layer and timed, the target committed through one settle', () => {
    stubStyle({ '--dur-morph': '400ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const layer = recorder()
    const committed: number[] = []
    const states: number[] = []
    const drawn: MotionFrame = { texts: [text('a', 'Mo')] }
    const frame = (s: number): MotionFrame => {
      states.push(s)
      return drawn
    }
    M.layerTween({ verb: 'morph', from: 0, to: 40, interp: M.lerp, frame, commit: (s) => committed.push(s), layer, clock })
    clock.tick(100)
    clock.tick(100)
    expect(layer.log).toEqual([drawn, drawn])
    expect(states[0]).toBeCloseTo(10, 9)
    expect(states[1]).toBeCloseTo(20, 9)
    // the frame at p = 1 is the instrument's frame of the target, drawn before the settle
    clock.tick(300)
    expect(layer.log).toEqual([drawn, drawn, drawn])
    expect(states[2]).toBe(40)
    expect(layer.settles).toBe(0)
    clock.tick(16)
    expect(layer.log.at(-1)).toBe('settle')
    expect(layer.settles).toBe(1)
    expect(committed).toEqual([40])
    expect(layer.frames).toHaveLength(4)
  })

  it('a cancelled verb settles once with nothing committed, so its frame or shift is not left on screen', () => {
    stubStyle({ '--dur-morph': '400ms', '--dur-shift': '200ms', '--dur-fast': '120ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const committed: unknown[] = []
    // MORPH, mid-way: one frame drawn, then cancelled
    const morph = recorder()
    const tw = M.layerTween({ verb: 'morph', from: 0, to: 40, interp: M.lerp, frame: () => ({ texts: [text('a', 'Mo')] }), commit: (s) => committed.push(s), layer: morph, clock })
    clock.tick(100)
    tw.cancel()
    clock.tick(500)
    expect(morph.log.slice(1)).toEqual(['settle'])
    expect(morph.settles).toBe(1)
    // SHIFT, mid-way
    const shift = recorder()
    const st = M.shiftTween({ to: { dx: 100, dy: 0 }, commit: (t) => committed.push(t), layer: shift, clock })
    clock.tick(50)
    st.cancel()
    st.cancel()
    clock.tick(500)
    expect(shift.log.slice(1)).toEqual(['settle'])
    expect(shift.settles).toBe(1)
    // a cross-fade, mid-way
    const fade = recorder()
    const cf = M.crossFade({ old: text('lbl', '12°'), next: text('lbl', '13°'), layer: fade, clock })!
    clock.tick(30)
    cf.cancel()
    clock.tick(500)
    expect(fade.log.at(-1)).toBe('settle')
    expect(fade.settles).toBe(1)
    expect(committed).toEqual([])
  })

  it('layerTween under reduced motion: no frame drawn, the target committed through settle at once', () => {
    stubStyle({ '--dur-morph': '0ms' })
    const layer = recorder()
    const committed: number[] = []
    M.layerTween({ verb: 'morph', from: 0, to: 40, interp: M.lerp, frame: () => ({}), commit: (s) => committed.push(s), layer, clock: fakeClock() })
    expect(layer.log).toEqual(['settle'])
    expect(committed).toEqual([40])
  })

  it('shiftTween (SHIFT): the shift group moved from none to the target, then the new reference committed through settle', () => {
    stubStyle({ '--dur-shift': '200ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const layer = recorder()
    const committed: Shift[] = []
    M.shiftTween({ to: { deg: -30, cx: 300, cy: 300 }, commit: (t) => committed.push(t), layer, clock })
    clock.tick(50)
    clock.tick(50)
    const turns = layer.log as { deg: number; cx: number; cy: number }[]
    expect(turns.map((t) => [t.cx, t.cy])).toEqual([
      [300, 300],
      [300, 300],
    ])
    expect(turns[0]!.deg).toBeCloseTo(-7.5, 9)
    expect(turns[1]!.deg).toBeCloseTo(-15, 9)
    clock.tick(200)
    expect(layer.log.at(-1)).toEqual({ deg: -30, cx: 300, cy: 300 })
    expect(committed).toEqual([])
    clock.tick(16)
    expect(layer.log.at(-1)).toBe('settle')
    expect(committed).toEqual([{ deg: -30, cx: 300, cy: 300 }])
    // a translation, and a retarget from the frame on screen
    const l2 = recorder()
    const tw = M.shiftTween({ to: { dx: 100, dy: 0 }, commit: () => undefined, layer: l2, clock })
    clock.tick(100)
    tw.retarget({ dx: 0, dy: 40 })
    clock.tick(100)
    const moves = l2.log as { dx: number; dy: number }[]
    expect(moves).toHaveLength(2)
    expect([moves[0]!.dx, moves[0]!.dy, moves[1]!.dx, moves[1]!.dy].map((v) => Math.round(v * 1e9) / 1e9)).toEqual([50, 0, 25, 20])
  })

  it('lerpShift and noShift: one kind interpolates, a change of kind snaps half-way', () => {
    expect(M.lerpShift({ dx: 0, dy: 10 }, { dx: 10, dy: 0 }, 0.25)).toEqual({ dx: 2.5, dy: 7.5 })
    expect(M.lerpShift({ deg: 0, cx: 1, cy: 2 }, { deg: 90, cx: 1, cy: 2 }, 0.5)).toEqual({ deg: 45, cx: 1, cy: 2 })
    expect(M.lerpShift({ dx: 0, dy: 0 }, { deg: 90, cx: 1, cy: 2 }, 0.4)).toEqual({ dx: 0, dy: 0 })
    expect(M.noShift({ deg: 10, cx: 1, cy: 2 })).toEqual({ deg: 0, cx: 1, cy: 2 })
    expect(M.noShift({ dx: 5, dy: 6 })).toEqual({ dx: 0, dy: 0 })
  })

  it('crossFade: the first frame drawn at once (old shown, new at 0, its own node hidden), then out and in over --dur-fast, then settle', () => {
    stubStyle({ '--dur-fast': '120ms', '--ease-standard': 'cubic-bezier(0, 0, 1, 1)' })
    const clock = fakeClock()
    const layer = recorder()
    const tw = M.crossFade({ old: text('lbl', '12°'), next: text('lbl', '13°'), layer, clock })
    expect(tw).not.toBeNull()
    const first = layer.log[0] as MotionFrame
    expect(first.replaces).toEqual([])
    expect(first.hideTexts).toEqual(['lbl'])
    expect(first.texts!.map((t) => [t.id, t.text, t.opacity])).toEqual([
      ['lbl-out', '12°', 1],
      ['lbl-in', '13°', 0],
    ])
    clock.tick(60)
    const mid = layer.log[1] as MotionFrame
    for (const t of mid.texts!) expect(t.opacity).toBeCloseTo(0.5, 9)
    // the frame at p = 1: the old text gone, the new at full opacity, its own node still hidden; then the settle
    clock.tick(100)
    const end = layer.log.at(-1) as MotionFrame
    expect(end.texts!.map((t) => [t.id, t.opacity])).toEqual([
      ['lbl-out', 0],
      ['lbl-in', 1],
    ])
    expect(end.hideTexts).toEqual(['lbl'])
    clock.tick(16)
    expect(layer.log.at(-1)).toBe('settle')
    expect(layer.settles).toBe(1)
    expect(layer.frames).toHaveLength(3)
  })

  it('crossFade under reduced motion draws nothing and returns null', () => {
    stubStyle({ '--dur-fast': '0ms' })
    const layer = recorder()
    expect(M.crossFade({ old: text('lbl', '12°'), next: text('lbl', '13°'), layer, clock: fakeClock() })).toBeNull()
    expect(layer.log).toEqual([])
  })
})

describe('interpolation', () => {
  it('lerpAngle takes the shorter arc in both directions', () => {
    expect(M.lerpAngle(350, 10, 0.5)).toBeCloseTo(360, 12)
    expect(M.lerpAngle(10, 350, 0.5)).toBeCloseTo(0, 12)
    expect(M.lerpAngle(100, 260, 0.25)).toBeCloseTo(140, 12)
    expect(M.lerpAngle(260, 100, 0.25)).toBeCloseTo(220, 12)
  })

  it('a discontinuous value snaps at the half-way point', () => {
    expect(M.snap('Me', 'Ve', 0.49)).toBe('Me')
    expect(M.snap('Me', 'Ve', 0.5)).toBe('Ve')
  })

  it('cubicBezier matches its ends and the linear curve, and is monotone for the standard easing', () => {
    const lin = M.cubicBezier(0, 0, 1, 1)
    for (const p of [0, 0.1, 0.5, 0.9, 1]) expect(lin(p)).toBeCloseTo(p, 6)
    const std = M.cubicBezier(0.2, 0, 0, 1)
    let prev = -1
    for (let i = 0; i <= 100; i++) {
      const v = std(i / 100)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
    expect(std(0)).toBe(0)
    expect(std(1)).toBe(1)
  })
})
