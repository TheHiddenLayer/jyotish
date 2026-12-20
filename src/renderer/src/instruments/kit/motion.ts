/**
 * Motion verbs (INSTRUMENTS §1.6, A2; docs/spec/redesign/IK.md §8). SCRUB re-samples (no tween); SHIFT moves one
 * `<g>` (`shiftTween`); MORPH interpolates along exact paths (angles along the shorter arc, never a chord) and DERIVE
 * is one user-advanced step (`layerTween`); a label that changes value cross-fades (`crossFade`); REVEAL is CSS opacity
 * only (instruments.css `.inst-rv`). Durations and easing are read from the computed style when each tween starts, so
 * the reduced-motion setting and the OS preference are one source; a 0 ms tween commits its final frame at once. Every
 * tween can be retargeted from the frame on screen, and its last frame is the target itself, drawn as the frame at
 * p = 1 and committed as state at the next frame, so the DOM after motion is the cold render; a cancelled verb settles
 * with nothing committed, so no frame is left on screen. The verbs draw through the motion layer (`MotionLayer`), which
 * ui/MeasuredMount.tsx gives. The registry counts the tweens running and those at p = 1 (`recordMotion`).
 */
import { DURATION_MS, EASING } from '../../model/tokens'
import { recordMotion } from './audit'
import { wrap180 } from './frames'
import { PAGE, type StyleRoot } from './page'
import type { Mark, SceneText } from './scene'

/** A tween's duration token: the verbs' own, and `fast` for a cross-fade. */
export type Verb = 'shift' | 'morph' | 'explain' | 'fast'

/** A duration token in ms, read from the computed style (`--dur-<name>`); the token table's value without a DOM. */
export function tokenMs(name: keyof typeof DURATION_MS, el?: StyleRoot): number {
  const doc = PAGE.document
  if (doc === undefined || PAGE.getComputedStyle === undefined) return DURATION_MS[name]
  const v = PAGE.getComputedStyle(el ?? doc.documentElement)
    .getPropertyValue(`--dur-${name}`)
    .trim()
  if (!v) return DURATION_MS[name]
  return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0
}

/** A CSS cubic-bezier(x1, y1, x2, y2) as a function of progress (Newton on x, then bisection). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const bx = (t: number): number => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3
  const by = (t: number): number => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3
  const dx = (t: number): number => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t
  return (p) => {
    if (p <= 0) return 0
    if (p >= 1) return 1
    let t = p
    for (let i = 0; i < 8; i++) {
      const d = dx(t)
      if (Math.abs(d) < 1e-7) break
      t -= (bx(t) - p) / d
    }
    if (!(t >= 0 && t <= 1) || Math.abs(bx(t) - p) > 1e-6) {
      let lo = 0
      let hi = 1
      for (let i = 0; i < 40; i++) {
        t = (lo + hi) / 2
        if (bx(t) < p) lo = t
        else hi = t
      }
    }
    return by(t)
  }
}

/** An easing token (`--ease-<name>`), read from the computed style; the token table's value without a DOM. */
export function tokenEase(name: keyof typeof EASING, el?: StyleRoot): (p: number) => number {
  const doc = PAGE.document
  const v = doc === undefined || PAGE.getComputedStyle === undefined ? EASING[name] : PAGE.getComputedStyle(el ?? doc.documentElement).getPropertyValue(`--ease-${name}`).trim() || EASING[name]
  const m = /cubic-bezier\(([^)]+)\)/.exec(v)
  const [a, b, c, d] = (m ? m[1]! : '0.2, 0, 0, 1').split(',').map((s) => parseFloat(s))
  return cubicBezier(a!, b!, c!, d!)
}

// ---------------------------------------------------------------------------------------------- interpolation

/** A number, linearly. */
export const lerp = (a: number, b: number, p: number): number => a + (b - a) * p

/** An angle along the shorter arc (MORPH: never a chord), in degrees. */
export function lerpAngle(a: number, b: number, p: number): number {
  return a + wrap180(b - a) * p
}

/** A discontinuous value (a sign, a count, a rank, a mirror of direction): it snaps at the half-way point. */
export function snap<T>(a: T, b: T, p: number): T {
  return p < 0.5 ? a : b
}

// ---------------------------------------------------------------------------------------------- tweens

export interface Clock {
  now: () => number
  frame: (cb: () => void) => number
  cancel: (id: number) => void
}

/** The page's clock (Playwright's `page.clock` fakes both in the motion steps); its frames need a page. */
export const PAGE_CLOCK: Clock = {
  now: () => PAGE.performance.now(),
  frame: (cb) => PAGE.requestAnimationFrame!(cb),
  cancel: (id) => PAGE.cancelAnimationFrame!(id),
}

export interface TweenOptions<S> {
  verb: Verb
  from: S
  to: S
  /** The frame at eased progress p in [0, 1) (never called at 1: the target itself is the last frame). */
  interp: (a: S, b: S, p: number) => S
  /** Draws a frame, the target itself at p = 1 (through the motion layer: `layerTween`, `shiftTween`, `crossFade`). */
  draw: (s: S) => void
  /** Commits the final frame as state (equal to a cold render). */
  commit: (s: S) => void
  /** The element whose computed style holds the tokens (default: the document's root). */
  el?: StyleRoot
  clock?: Clock
  /** Called with each frame's script time (ms), for `frameMs`. */
  onFrame?: (ms: number) => void
  /** Called once when the tween is cancelled before its end (the verbs clear the motion layer here, IK.md §8). */
  onCancel?: () => void
}

export interface Tween<S> {
  /** The frame on screen now. */
  current(): S
  /** A new target: the tween starts again from the frame on screen. */
  retarget(to: S): void
  /** Stops the tween where it is, commits nothing, and (the verbs) settles the motion layer with nothing committed. */
  cancel(): void
  readonly done: boolean
}

/**
 * Runs a verb's tween. The duration and easing are read now (`--dur-<verb>`, `--ease-standard`); with 0 ms the final
 * frame is committed synchronously and nothing is drawn. Otherwise each frame draws the state at its eased progress;
 * the first frame at or past the duration draws the target itself (the frame at p = 1), and the next commits it.
 */
export function tween<S>(o: TweenOptions<S>): Tween<S> {
  const clock = o.clock ?? PAGE_CLOCK
  let from = o.from
  let to = o.to
  let cur = o.from
  let done = false
  let raf: number | null = null
  let start = 0
  let dur = 0
  let ease: (p: number) => number = (p) => p
  // whether the registry counts this tween as running, and as at p = 1
  let running = false
  let final = false
  const count = (on: boolean): void => {
    if (on !== running) recordMotion('running', on ? 1 : -1)
    running = on
  }
  const atEnd = (on: boolean): void => {
    if (on !== final) recordMotion('final', on ? 1 : -1)
    final = on
  }
  const finish = (): void => {
    done = true
    raf = null
    cur = to
    atEnd(false)
    count(false)
    o.commit(to)
  }
  const commitStep = (): void => {
    const t0 = clock.now()
    finish()
    o.onFrame?.(clock.now() - t0)
  }
  const step = (): void => {
    const t0 = clock.now()
    const p = Math.min(1, (t0 - start) / dur)
    cur = p >= 1 ? to : o.interp(from, to, ease(p))
    o.draw(cur)
    if (p >= 1) atEnd(true)
    raf = clock.frame(p >= 1 ? commitStep : step)
    o.onFrame?.(clock.now() - t0)
  }
  const begin = (): void => {
    dur = tokenMs(o.verb, o.el)
    ease = tokenEase('standard', o.el)
    if (dur <= 0) {
      finish()
      return
    }
    start = clock.now()
    done = false
    count(true)
    raf = clock.frame(step)
  }
  begin()
  return {
    current: () => cur,
    retarget(next: S) {
      if (raf !== null) clock.cancel(raf)
      raf = null
      atEnd(false)
      from = cur
      to = next
      begin()
    },
    cancel() {
      if (done) return
      if (raf !== null) clock.cancel(raf)
      raf = null
      done = true
      atEnd(false)
      count(false)
      o.onCancel?.()
    },
    get done() {
      return done
    },
  }
}

// ---------------------------------------------------------------------------------------------- the motion layer

/** A text of a motion frame; a cross-fade gives it an opacity. */
export type MotionText = SceneText & { opacity?: number }

/** A mark of a motion frame; a MORPH may fade it (a leaving column, a focus ring's cross-fade), opacity in [0, 1]. */
export type MotionMark = Mark & { opacity?: number }

/** A layer of the committed scene that a motion frame can stand in for. */
export type ReplacedLayer = 'static' | 'dynamic' | 'text'

/** An in-between frame, drawn into the motion `<g>` (IK.md §8). */
export interface MotionFrame {
  marks?: readonly MotionMark[]
  texts?: readonly MotionText[]
  /** The layers the frame stands in for, hidden while it is drawn (default: the dynamic layer). */
  replaces?: readonly ReplacedLayer[]
  /** Texts of the committed scene hidden while it is drawn, by id. */
  hideTexts?: readonly string[]
}

/** SHIFT's transform of the drawing's shift group: a translation, or a rotation about a centre (degrees, SVG's sense). */
export type Shift = { dx: number; dy: number } | { deg: number; cx: number; cy: number }

/** The handle MeasuredMount gives through its `motion` ref (IK.md §8). */
export interface MotionLayer {
  /** Draws an in-between frame (replacing the last one); ends with the frame's layout done. */
  draw(frame: MotionFrame): void
  /** Transforms the shift group, or removes the transform (null); ends with the frame's layout done. */
  shift(t: Shift | null): void
  /**
   * The end of a tween: calls `commit` (which sets the target state synchronously, outside a transition) and re-renders
   * the mount in the same batch; that render's layout effect empties the motion layer, shows every layer and removes
   * the shift transform, so the target's DOM and the cleared layer reach the screen in one frame. `commit` may write
   * React state or an external store (`useSyncExternalStore`): React renders the store's sync-lane update with the
   * mount's default-lane re-render in one pass, so it is the same one commit, no `flushSync` needed (IK.md §8;
   * mount.test.ts holds it outside `act`). A `commit` in a transition is not: its lane renders later, after the clear.
   */
  settle(commit: () => void): void
  /** One motion frame's time (ms), into the registry's `frameMs`. */
  frame(ms: number): void
}

/** MORPH and DERIVE through the motion layer: each frame `frame(state)` drawn, the target committed with `settle`, each frame timed. */
export function layerTween<S>(o: {
  verb: 'morph' | 'explain'
  from: S
  to: S
  interp: (a: S, b: S, p: number) => S
  frame: (s: S) => MotionFrame
  commit: (s: S) => void
  layer: MotionLayer
  el?: StyleRoot
  clock?: Clock
}): Tween<S> {
  return tween({
    verb: o.verb,
    from: o.from,
    to: o.to,
    interp: o.interp,
    draw: (s) => o.layer.draw(o.frame(s)),
    commit: (s) => o.layer.settle(() => o.commit(s)),
    onFrame: (ms) => o.layer.frame(ms),
    onCancel: () => o.layer.settle(() => undefined),
    ...(o.el ? { el: o.el } : {}),
    ...(o.clock ? { clock: o.clock } : {}),
  })
}

/** A shift at progress p from `a` to `b` (two of one kind; a change of kind snaps half-way). */
export function lerpShift(a: Shift, b: Shift, p: number): Shift {
  if ('dx' in a && 'dx' in b) return { dx: lerp(a.dx, b.dx, p), dy: lerp(a.dy, b.dy, p) }
  if ('deg' in a && 'deg' in b) return { deg: lerp(a.deg, b.deg, p), cx: b.cx, cy: b.cy }
  return snap(a, b, p)
}

/** No shift, of the kind of `t`. */
export function noShift(t: Shift): Shift {
  return 'dx' in t ? { dx: 0, dy: 0 } : { deg: 0, cx: t.cx, cy: t.cy }
}

/**
 * SHIFT (`--dur-shift`): the shift group's transform from `from` (none by default) to `to`, then `commit(to)` (the new
 * reference, which React lays out) with `settle`, so the transform is gone at rest. A rotation turns by the signed
 * degrees given (an instrument passes the shorter arc).
 */
export function shiftTween(o: { to: Shift; from?: Shift; commit: (to: Shift) => void; layer: MotionLayer; el?: StyleRoot; clock?: Clock }): Tween<Shift> {
  return tween<Shift>({
    verb: 'shift',
    from: o.from ?? noShift(o.to),
    to: o.to,
    interp: lerpShift,
    draw: (t) => o.layer.shift(t),
    commit: (t) => o.layer.settle(() => o.commit(t)),
    onFrame: (ms) => o.layer.frame(ms),
    onCancel: () => o.layer.settle(() => undefined),
    ...(o.el ? { el: o.el } : {}),
    ...(o.clock ? { clock: o.clock } : {}),
  })
}

/**
 * A label that changed value (`--dur-fast`): called after the commit that changed it (in a layout effect, so no frame
 * shows the new text before the fade), it draws the old text fading out and the new one fading in on the motion layer,
 * the new text's own node hidden meanwhile, then settles. Under reduced motion (0 ms) it draws nothing and returns null.
 */
export function crossFade(o: { old: SceneText; next: SceneText; layer: MotionLayer; el?: StyleRoot; clock?: Clock }): Tween<number> | null {
  if (tokenMs('fast', o.el) <= 0) return null
  const frame = (p: number): MotionFrame => ({
    texts: [
      { ...o.old, id: `${o.old.id}-out`, opacity: 1 - p },
      { ...o.next, id: `${o.next.id}-in`, opacity: p },
    ],
    replaces: [],
    hideTexts: [o.next.id],
  })
  o.layer.draw(frame(0))
  return tween({
    verb: 'fast',
    from: 0,
    to: 1,
    interp: lerp,
    draw: (p) => o.layer.draw(frame(p)),
    commit: () => o.layer.settle(() => undefined),
    onFrame: (ms) => o.layer.frame(ms),
    onCancel: () => o.layer.settle(() => undefined),
    ...(o.el ? { el: o.el } : {}),
    ...(o.clock ? { clock: o.clock } : {}),
  })
}
