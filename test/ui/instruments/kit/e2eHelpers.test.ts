/**
 * The e2e helpers (test/e2e/lib/instruments.mjs; INSTRUMENTS-PORT §4.12; IK.md §16) driven through a fake `ctx`: the
 * harness's own surface (`check`, `pass`, `log.failures`, `setWindow`, `setTheme`, `setStyle`, `app.evaluate`) and a
 * page whose `evaluate` and `waitForFunction` run the helper's page functions here, on a small window and document of
 * this file's own. The fake `setTheme` takes only the theme ids the harness's does (read from harness.mjs) and throws on
 * any other, as the harness does.
 *
 * - T-AUDIT (`auditInstrument`): both widths in both themes by the harness's ids; the switch away and back, the T-A11Y
 *   walk and a probe drag at each reduced height, each required (a step that leaves one out fails a check naming it;
 *   an instrument with no probe names why); the theme the step began in put back.
 * - T-PERF: `perf` reads every value from the page the cold mount returns (a new window's), never a stale one, and
 *   checks INSTRUMENTS §1.11's budgets; `viewSwitch` requires the run with host B busy.
 * - T-STATE (`stateCoverage`): the four covered states required; each mode × state audited, measured and, under the
 *   unknown time, scanned for noon values, with a check each.
 * - T-DIR (`signTurn`, `tDir`): the turn read from the drawn angles of the kit's own bezel's sign labels, whatever the
 *   frame registers; under the three styles and both overrides an instrument that ignores the override fails.
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FRAME_WINDOW, recordFrame } from '../../../../src/renderer/src/instruments/kit/audit'
import { circlePoint, resolveDirection, type CircleFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import { bezel } from '../../../../src/renderer/src/instruments/kit/ring'
import { SceneBuilder, type SceneText } from '../../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'

type Dir = 'clockwise' | 'anticlockwise'
interface Theme {
  id: string
  label: string
}
interface Case {
  style: 'North' | 'South' | 'East'
  direction: 'auto' | Dir
  turn: Dir
}
interface Label {
  sign: number
  x: number
  y: number
}
let H: {
  THEMES: readonly Theme[]
  REDUCED_HEIGHTS: readonly (readonly [number, number])[]
  COVERED_STATES: readonly string[]
  DIR_CASES: readonly Case[]
  PERF_BUDGET: { firstPaintMs: number; frameMs: number; nodes: number }
  auditInstrument: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<void>
  perf: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<Record<number, { firstPaintMs: number; scrubMs: number | null; nodes: number }> | null>
  viewSwitch: (ctx: Ctx, id: string, opts: Record<string, unknown>) => Promise<Record<number, Record<string, unknown>>>
  stateCoverage: (ctx: Ctx, id: string, o: Record<string, unknown>) => Promise<void>
  signTurn: (cx: number, cy: number, labels: readonly Label[]) => { turn: Dir | null; pairs: number; why?: string }
  tDir: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<void>
  idle: (ctx: Ctx, id: string) => Promise<void>
  framesSince: (e: { frameMs: number[]; frameCount?: number }, count0: number) => { n: number; sample: number[] | null }
  FRAME_WINDOW: number
  ANGLE_TOLERANCE_DEG: number
  TIME_TOLERANCE_SEC: number
}
beforeAll(async () => {
  H = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as typeof H
})

/** The theme ids the harness's `setTheme` takes: the keys of its `THEME_NAME` (test/e2e/lib/harness.mjs). */
const HARNESS_THEMES = ((): string[] => {
  const src = readFileSync('test/e2e/lib/harness.mjs', 'utf8')
  const body = /const THEME_NAME = \{([^}]*)\}/.exec(src)?.[1] ?? ''
  return [...body.matchAll(/(?:'([\w-]+)'|(\w+))\s*:/g)].map((m) => m[1] ?? m[2]!)
})()

const ID = 'demo'

// ---------------------------------------------------------------------------------------------- the fake app and ctx

interface Entry {
  texts: number
  strokes: number
  overlaps: number
  clipped: number
  crossings: number
  small: number
  angleErrMax: number
  timeErrMax: number
  frames: Record<string, { marks: number; unread: number }>
  problems: string[]
  pending: boolean
  firstPaintMs: number | null
  frameMs: number[]
  frameCount: number
  nodes: number
  frameDefs: Record<string, { kind: string; f: CircleFrame }>
  noon: { ends: string[]; values: { graha: string; format: string; text: string }[] } | null
}
const entry = (o: Partial<Entry> = {}): Entry => ({
  texts: 40,
  strokes: 200,
  overlaps: 0,
  clipped: 0,
  crossings: 0,
  small: 0,
  angleErrMax: 0,
  timeErrMax: 0,
  frames: {},
  problems: [],
  pending: false,
  firstPaintMs: 12,
  frameMs: [],
  frameCount: 0,
  nodes: 900,
  frameDefs: {},
  noon: { ends: ['Cn 16°28′ to Cn 28°23′'], values: [{ graha: 'Mo', format: 'D°MM′ in sign', text: '22°10′' }] },
  ...o,
})

interface Page {
  evaluate: (fn: (arg: never) => unknown, arg?: unknown) => Promise<unknown>
  waitForFunction: (fn: (arg: never) => unknown, arg?: unknown, opts?: unknown) => Promise<void>
  waitForTimeout: (ms: number) => Promise<void>
  locator: (sel: string) => Record<string, unknown>
  keyboard: { press: (k: string) => Promise<void> }
}
interface Ctx {
  page: Page
  app: { evaluate: (fn: (a: never) => unknown) => Promise<unknown> }
  log: { failures: string[] }
  check: (cond: boolean, msg: string) => boolean
  pass: (msg: string) => void
  setWindow: (w: number, h: number) => Promise<void>
  setTheme: (v: string) => Promise<void>
  setStyle: (v: string) => Promise<void>
}

/** A page function's environment: the window (the registry, the app's settings API) and a document of this file's own. */
interface World {
  entry: Entry
  settings: { calc: Record<string, never>; display: { theme: string; chartStyle: string; wheel: { direction: string } } }
  /** The sign labels the drawing shows now. */
  labels: { circle: string; sign: number; box: { x: number; y: number; width: number; height: number } }[]
  clipboard: string
}

/** A page whose functions run here, against `world` (a page function is self-contained: it reads only its globals). */
function fakePage(world: World, calls: string[], name = 'page'): Page {
  const page: Page = {
    evaluate: async (fn, arg) => fn(arg as never),
    waitForFunction: async (fn, arg) => {
      for (let i = 0; i < 3; i++) if (await fn(arg as never)) return
      throw new Error(`${name}: waitForFunction never held`)
    },
    waitForTimeout: async () => undefined,
    locator: (sel) => {
      const l: Record<string, unknown> = {
        count: async () => 1,
        first: () => l,
        focus: async () => calls.push(`focus ${sel}`),
        click: async () => calls.push(`click ${sel}`),
        getAttribute: async () => 'copied',
        allTextContents: async () => [],
      }
      return l
    },
    keyboard: {
      press: async (k) => {
        calls.push(`${name} key ${k}`)
        // the kit's own registry writes the frame (the page's window is `world`'s: install)
        recordFrame(ID, 3)
      },
    },
  }
  return page
}

function fakeCtx(world: World, calls: string[]): Ctx & { checks: [boolean, string][] } {
  const checks: [boolean, string][] = []
  const failures: string[] = []
  return {
    checks,
    page: fakePage(world, calls),
    app: { evaluate: async (fn) => fn({ app: { getAppMetrics: () => [1, 2, 3] }, clipboard: { readText: () => world.clipboard } } as never) },
    log: { failures },
    check: (cond, msg) => {
      checks.push([cond, msg])
      if (!cond) failures.push(msg)
      return cond
    },
    pass: (msg) => {
      checks.push([true, msg])
    },
    setWindow: async (w, h) => {
      calls.push(`window ${w}×${h}`)
    },
    setTheme: async (v) => {
      if (!HARNESS_THEMES.includes(v)) throw new Error(`setTheme: unknown theme ${v}`)
      world.settings.display.theme = v
      calls.push(`theme ${v}`)
    },
    setStyle: async (v) => {
      world.settings.display.chartStyle = v.toLowerCase()
    },
  }
}

const G = globalThis as unknown as Record<string, unknown>
const SAVED = ['window', 'document', 'requestAnimationFrame', 'getComputedStyle', 'MutationObserver'].map((k) => [k, Object.getOwnPropertyDescriptor(G, k)] as const)
let world: World
let calls: string[]

/** Installs `world` as the page's globals. */
function install(w: World): void {
  const def = (k: string, v: unknown): void => {
    Object.defineProperty(G, k, { value: v, configurable: true, writable: true })
  }
  def('window', { __verify: { instruments: { [ID]: w.entry } }, jyotish: { getSettings: async () => ({ ok: true, value: structuredClone(w.settings) }) } })
  const ring = { outlineStyle: 'solid', outlineWidth: '2px', stroke: 'none', strokeWidth: '0' }
  const active = { getAttribute: () => 'Su', tagName: 'rect' }
  const svg = {
    querySelectorAll: () =>
      w.labels.map((l) => ({ getAttribute: (n: string) => (n === 'data-circle' ? l.circle : n === 'data-sign' ? String(l.sign) : null), getBBox: () => l.box })),
  }
  def('document', {
    fonts: { ready: Promise.resolve() },
    activeElement: active,
    querySelector: (sel: string) => (sel.endsWith('svg.inst-svg') ? svg : sel.includes('button') ? { getAttribute: () => 'copied' } : { contains: () => true }),
    querySelectorAll: () => [],
  })
  def('requestAnimationFrame', (cb: (t: number) => void) => setImmediate(() => cb(0)))
  def('getComputedStyle', () => ({ ...ring, fontSize: '12px', overflowX: 'visible', textOverflow: 'clip' }))
}

beforeEach(() => {
  calls = []
  world = { entry: entry(), settings: { calc: {}, display: { theme: 'system', chartStyle: 'south', wheel: { direction: 'auto' } } }, labels: [], clipboard: 'Wheel: 9 grahas' }
  install(world)
})
afterEach(() => {
  for (const [k, d] of SAVED) {
    if (d) Object.defineProperty(G, k, d)
    else delete G[k]
  }
})

const failed = (c: { checks: [boolean, string][] }): string[] => c.checks.filter(([ok]) => !ok).map(([, m]) => m)

// ---------------------------------------------------------------------------------------------- T-AUDIT

describe('auditInstrument (T-AUDIT)', () => {
  const full = (): Record<string, unknown> => ({
    away: async () => calls.push('away'),
    back: async () => calls.push('back'),
    keys: ['ArrowRight', 'ArrowRight', 'Home'],
    drag: async () => calls.push('drag'),
  })

  it('its themes are ids the harness’s setTheme takes, worded light and dark', () => {
    expect(HARNESS_THEMES).toEqual(['system', 'parchment-light', 'parchment-dark', 'hc-light', 'hc-dark'])
    expect(H.THEMES).toEqual([
      { id: 'parchment-light', label: 'light' },
      { id: 'parchment-dark', label: 'dark' },
    ])
    for (const t of H.THEMES) expect(HARNESS_THEMES).toContain(t.id)
  })

  it('the fake setTheme refuses a name the harness refuses (the names the helper once passed)', async () => {
    const ctx = fakeCtx(world, calls)
    await expect(ctx.setTheme('light')).rejects.toThrow('setTheme: unknown theme light')
    await expect(ctx.setTheme('dark')).rejects.toThrow('setTheme: unknown theme dark')
  })

  it('runs both widths in both themes, the switch away and back, then at each reduced height the audit, the T-A11Y walk and a probe drag; the theme put back', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)).toEqual([])
    expect(calls.filter((c) => c.startsWith('theme '))).toEqual(['theme parchment-light', 'theme parchment-dark', 'theme parchment-light', 'theme parchment-dark', 'theme system'])
    const audits = ctx.checks.map(([, m]) => m).filter((m) => m.startsWith(`${ID} at `) || m.startsWith(`${ID} after`))
    expect(audits.map((m) => m.split(':')[0])).toEqual([
      'demo at 1440 light',
      'demo at 1440 dark',
      'demo at 1280 light',
      'demo at 1280 dark',
      'demo after a switch away and back',
      ...H.REDUCED_HEIGHTS.flatMap(([w, h]) => [`demo at ${w} × ${h}`, `demo at ${w} × ${h}`, `demo at ${w} × ${h}`, `demo at ${w} × ${h} after a probe drag`]),
    ])
    // at each reduced height: one Tab stop, the ring at each key, then the drag
    for (const [w, h] of H.REDUCED_HEIGHTS) {
      expect(ctx.checks.some(([ok, m]) => ok && m === `${ID} at ${w} × ${h}: one Tab stop inside the drawing (1)`)).toBe(true)
      expect(ctx.checks.some(([ok, m]) => ok && m === `${ID} at ${w} × ${h}: a visible focus ring at each of 3 keys`)).toBe(true)
    }
    expect(calls.filter((c) => c === 'drag')).toHaveLength(H.REDUCED_HEIGHTS.length)
    expect(calls.filter((c) => c === 'away' || c === 'back')).toEqual(['away', 'back'])
  })

  it('a step that leaves out the switch away and back, the keys or the probe fails a check that names it', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, {})
    expect(failed(ctx)).toEqual([
      `${ID}: T-AUDIT after a switch to another view and back: the step gives no away and back (INSTRUMENTS-PORT §4.12)`,
      `${ID}: T-A11Y at the reduced heights: the step gives no keys to sweep (INSTRUMENTS-PORT §4.12)`,
      `${ID}: a probe drag at the reduced heights: the step gives no drag and no reason it has no probe (INSTRUMENTS-PORT §4.12)`,
    ])
    const one = fakeCtx(world, calls)
    await H.auditInstrument(one, ID, { ...full(), back: undefined })
    expect(failed(one)).toHaveLength(1)
    expect(calls).not.toContain('back')
  })

  it('an instrument with no probe names why: a named waiver, never a silent skip; a drag and a waiver together fail', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, { ...full(), drag: undefined, noProbe: 'the figures have no instant to move' })
    expect(failed(ctx)).toEqual([])
    expect(ctx.checks).toContainEqual([true, `${ID}: no probe to drag at the reduced heights (the figures have no instant to move)`])
    const both = fakeCtx(world, calls)
    await H.auditInstrument(both, ID, { ...full(), noProbe: 'none' })
    expect(failed(both)).toEqual([`${ID}: the step gives both a probe drag and a reason it has no probe (none)`])
  })

  it('T-ANG and T-TIME are read from the registry at every audit: a mark off its value fails though no step lists it; the bounds pass; a figure that is not a number fails', async () => {
    expect([H.ANGLE_TOLERANCE_DEG, H.TIME_TOLERANCE_SEC]).toEqual([0.01, 1])
    // at the bounds (the kit's own: ANGLE_TOLERANCE_DEG, TIME_TOLERANCE_SEC)
    world.entry.angleErrMax = 0.01
    world.entry.timeErrMax = 1
    const ok = fakeCtx(world, calls)
    await H.auditInstrument(ok, ID, full())
    expect(failed(ok)).toEqual([])
    // the review's probe: a tick 5° off and a boundary a day off, which the kit's audit registered and passed
    world.entry.angleErrMax = 5
    world.entry.timeErrMax = 86400
    const off = fakeCtx(world, calls)
    await H.auditInstrument(off, ID, full())
    const audits = 4 + 1 + 2 * H.REDUCED_HEIGHTS.length
    expect(failed(off)).toHaveLength(audits)
    expect(failed(off)[0]).toBe(
      `${ID} at 1440 light: 40 texts, 200 strokes, 0 overlaps / clipped / crossings / small, frames none within 0.01° and 1 s, the kit's chrome clean (T-ANG: a mark 5° from its value (> 0.01°); T-TIME: a mark 86400 s from its instant (> 1 s))`,
    )
    // each alone, just over its bound
    for (const [a, t, word] of [
      [0.0101, 0, 'T-ANG'],
      [0, 1.001, 'T-TIME'],
    ] as const) {
      world.entry.angleErrMax = a
      world.entry.timeErrMax = t
      const one = fakeCtx(world, calls)
      await H.auditInstrument(one, ID, full())
      expect(failed(one)).toHaveLength(audits)
      expect(failed(one).every((m) => m.includes(`(${word}: a mark `))).toBe(true)
    }
    // NaN goes through the registry's JSON as null, and an absent figure is undefined: neither is a reading
    for (const bad of [Number.NaN, undefined]) {
      world.entry.angleErrMax = bad as unknown as number
      world.entry.timeErrMax = 0
      const none = fakeCtx(world, calls)
      await H.auditInstrument(none, ID, full())
      expect(failed(none)).toHaveLength(audits)
    }
  })

  it('a problem in the registry fails the audit at the size it was read', async () => {
    world.entry.problems = ['clipped: “Rule · x” is cut by its box (120 px of text in 100 px)']
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)[0]).toContain(`${ID} at 1440 light:`)
    expect(failed(ctx)[0]).toContain('clipped: “Rule · x” is cut by its box')
  })
})

// ---------------------------------------------------------------------------------------------- T-PERF

describe('perf and viewSwitch (T-PERF)', () => {
  it('reads every value from the page each cold mount returns (a new window), never the page it had', async () => {
    const ctx = fakeCtx(world, calls)
    // the step's first window: once a cold mount has opened another, nothing may wait on or read it
    let stale = false
    const first = ctx.page
    ctx.page = { ...first, waitForFunction: async (...a) => (stale ? Promise.reject(new Error('read the stale page')) : first.waitForFunction(...a)) }
    let n = 0
    const out = await H.perf(ctx, ID, {
      cold: async () => {
        stale = true
        n += 1
        world.entry = entry({ firstPaintMs: 10 + (n % 20) })
        install(world)
        return fakePage(world, calls, `window ${n}`)
      },
      scrubKey: 'ArrowRight',
      focus: async (page: Page) => calls.push(`focus ${page === ctx.page ? 'stale' : 'new'}`),
    })
    expect(failed(ctx)).toEqual([])
    expect(n).toBe(2 * 3 * 20)
    // the scrub ran on the last cold mount's window
    expect(calls.filter((c) => c.endsWith('key ArrowRight')).every((c) => c.startsWith('window '))).toBe(true)
    expect(calls).not.toContain('focus stale')
    // each run's 20 first paints are 10 to 29 ms: their p95 (nearest rank) is 28
    expect(out![1440]!.firstPaintMs).toBe(28)
    expect(out![1440]!.scrubMs).toBe(3)
  })

  it('a scrub’s or a MORPH’s frames are read by the registry’s frameCount past a full window, the page’s list never emptied; a span over the window fails', async () => {
    expect(H.FRAME_WINDOW).toBe(FRAME_WINDOW)
    // 600 slow frames already in the window: the list's length can no longer grow
    for (let i = 0; i < FRAME_WINDOW; i++) recordFrame(ID, 100)
    const ctx = fakeCtx(world, calls)
    const out = await H.perf(ctx, ID, {
      cold: async () => undefined,
      scrubKey: 'ArrowRight',
      focus: async () => undefined,
      // a MORPH of 30 frames of 2 ms
      morph: async () => {
        for (let i = 0; i < 30; i++) recordFrame(ID, 2)
      },
    })
    expect(failed(ctx)).toEqual([])
    // the 120 presses' 3 ms frames, never the 100 ms ones the window held before them
    expect(out![1440]!.scrubMs).toBe(3)
    expect((out![1440] as unknown as { morphMs: number }).morphMs).toBe(2)
    expect(ctx.checks.filter(([, m]) => m.includes('120 scrub presses recorded')).map(([, m]) => m.split(' recorded ')[1])).toEqual(Array(6).fill('120 frame times'))
    // read, not emptied
    expect(world.entry.frameMs).toHaveLength(FRAME_WINDOW)
    // a MORPH that records more frames than the window keeps cannot be read whole: its check fails
    const long = fakeCtx(world, calls)
    await H.perf(long, ID, {
      cold: async () => undefined,
      morph: async () => {
        for (let i = 0; i < FRAME_WINDOW + 1; i++) recordFrame(ID, 2)
      },
    })
    expect(failed(long)).toEqual(Array(6).fill(expect.stringMatching(/^demo: at (1440|1280), a MORPH recorded 601 frame times \(over the 600 the registry keeps: not read whole\)$/)))
  })

  it('framesSince: the last (count − count before) of the window; none for no frame; null past the window or with no count', () => {
    const e = { frameMs: [1, 2, 3, 4], frameCount: 704 }
    expect(H.framesSince(e, 704)).toEqual({ n: 0, sample: [] })
    expect(H.framesSince(e, 702)).toEqual({ n: 2, sample: [3, 4] })
    expect(H.framesSince(e, 700)).toEqual({ n: 4, sample: [1, 2, 3, 4] })
    expect(H.framesSince(e, 699)).toEqual({ n: 5, sample: null })
    expect(H.framesSince({ frameMs: [1] }, 0).sample).toBeNull()
  })

  it('checks INSTRUMENTS §1.11’s budgets: a first paint over 50 ms and over 2,500 nodes fail', async () => {
    const ctx = fakeCtx(world, calls)
    await H.perf(ctx, ID, {
      cold: async () => {
        world.entry = entry({ firstPaintMs: 51, nodes: 2501 })
        install(world)
        return undefined
      },
    })
    expect(H.PERF_BUDGET).toEqual({ firstPaintMs: 50, frameMs: 8, nodes: 2500 })
    // the machine's figures beside each timing vary: left out of the comparison
    expect(failed(ctx).map((m) => m.replace(/; load [\d.]+, \d+ processes\)$/, ')'))).toEqual([
      `${ID}: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) 51.0 ms (≤ 50)`,
      `${ID}: the drawing at 1440 has 2501 nodes (≤ 2500)`,
      `${ID}: first paint at 1280, the p95 of 20 cold mounts (the median of 3 runs) 51.0 ms (≤ 50)`,
      `${ID}: the drawing at 1280 has 2501 nodes (≤ 2500)`,
    ])
  })

  it('a step that gives no cold mount fails a check and measures nothing', async () => {
    const ctx = fakeCtx(world, calls)
    expect(await H.perf(ctx, ID, {})).toBeNull()
    expect(failed(ctx)).toEqual([`${ID}: T-PERF: the step gives no cold mount (INSTRUMENTS-PORT §4.12)`])
  })

  it('the view switch with host B busy is required: without it a check fails, with it both runs are timed at both sizes', async () => {
    const run = { paintMs: 40, pending: [], landed: {}, firstRequestAt: null, shifts: 0, before: [], after: [] }
    const go = async (busy: boolean): Promise<{ ctx: ReturnType<typeof fakeCtx>; busyRuns: number; out: Record<number, Record<string, unknown>> }> => {
      const ctx = fakeCtx(world, calls)
      const ev = ctx.page.evaluate
      // `switchRun` (a named page function) answers as the page would; every other page function runs here
      ctx.page.evaluate = async (fn, arg) => (fn.name === 'switchRun' ? run : ev(fn, arg))
      let busyRuns = 0
      const out = await H.viewSwitch(ctx, ID, { cold: async () => undefined, press: async () => undefined, ...(busy ? { busyHostB: async () => (busyRuns += 1) } : {}) })
      return { ctx, busyRuns, out }
    }
    const without = await go(false)
    expect(failed(without.ctx)).toEqual([`${ID}: the view switch with another view's prefetch running on engine host B: the step gives no busyHostB (INSTRUMENTS-PORT §4.12)`])
    const withB = await go(true)
    expect(failed(withB.ctx)).toEqual([])
    expect(withB.busyRuns).toBe(2 * 20)
    expect(Object.keys(withB.out[1440]!)).toEqual(['cold', 'busy host B'])
    expect(Object.keys(withB.out[1280]!)).toEqual(['cold', 'busy host B'])
  })
})

// ---------------------------------------------------------------------------------------------- T-IDLE

describe('idle (T-IDLE)', () => {
  /**
   * `idle` on this file's page, under fake timers (its 3 s watch runs at once): the card found, no pending series, no
   * mutation and no animation; `during` runs once the watch has begun (at the first wait), as the instrument would
   * draw meanwhile. Two screenshots of the card, equal.
   */
  async function runIdle(during: () => void): Promise<ReturnType<typeof fakeCtx>> {
    const ctx = fakeCtx(world, calls)
    const doc = G['document'] as Record<string, unknown>
    doc['querySelector'] = (sel: string): unknown => (sel.endsWith('[data-pending]') ? null : {})
    doc['getAnimations'] = (): unknown[] => []
    Object.defineProperty(G, 'MutationObserver', {
      configurable: true,
      writable: true,
      value: class {
        observe(): void {}
        disconnect(): void {}
      },
    })
    const page = ctx.page as Page & { mouse: { move: () => Promise<void> } }
    page.mouse = { move: async () => undefined }
    const locate = page.locator
    page.locator = (sel) => ({ ...locate(sel), screenshot: async () => Buffer.from('the card') })
    let watching = false
    page.waitForTimeout = async () => {
      if (!watching) during()
      watching = true
    }
    vi.useFakeTimers()
    try {
      const done = H.idle(ctx, ID)
      await vi.runAllTimersAsync()
      await done
    } finally {
      vi.useRealTimers()
    }
    return ctx
  }

  it('an instrument whose frame window is full (600) and draws on fails: its frames are counted, never read from the list’s length', async () => {
    for (let i = 0; i < FRAME_WINDOW; i++) recordFrame(ID, 2)
    const ctx = await runIdle(() => {
      for (let i = 0; i < 5; i++) recordFrame(ID, 2)
    })
    expect(world.entry.frameMs).toHaveLength(FRAME_WINDOW)
    expect(failed(ctx)).toEqual([`${ID}: idle for 3 s (0 mutations, 5 frames)`])
  })

  it('an instrument at rest, its window full, passes', async () => {
    for (let i = 0; i < FRAME_WINDOW; i++) recordFrame(ID, 2)
    const ctx = await runIdle(() => undefined)
    expect(failed(ctx)).toEqual([])
    expect(ctx.checks.map(([, m]) => m)).toContain(`${ID}: idle for 3 s (0 mutations, 0 frames)`)
  })
})

// ---------------------------------------------------------------------------------------------- T-STATE

describe('stateCoverage (T-STATE)', () => {
  const audit = { away: async () => undefined, back: async () => undefined, keys: ['ArrowRight'], drag: async () => undefined }
  const perf = { cold: async () => undefined }
  const setter = (name: string, log: string[]) => async () => {
    log.push(`set ${name}`)
    return async () => {
      log.push(`restore ${name}`)
    }
  }

  it('requires the four covered states, a declared mode and the scopes of the noon scan', async () => {
    expect(H.COVERED_STATES).toEqual(['labels=hi', 'unknown time', 'polar place', 'reduced motion'])
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    await H.stateCoverage(ctx, ID, { modes: {}, states: { 'labels=hi': setter('hi', log) }, audit, perf })
    expect(failed(ctx)).toEqual([`${ID}: state coverage of 0 declared views, segments and modes under labels=hi, unknown time, polar place, reduced motion (none declared) (no setter for unknown time, polar place, reduced motion) (no scopes for the noon scan)`])
  })

  it('audits, measures and (under the unknown time) scans each mode in each state, a check each, the state restored', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    const modes = { Wheel: async () => log.push('enter Wheel'), Year: async () => log.push('enter Year') }
    await H.stateCoverage(ctx, ID, { modes, states, audit, perf, noonScopes: ['[data-inst="demo"]'] })
    expect(failed(ctx)).toEqual([])
    const summaries = ctx.checks.map(([, m]) => m).filter((m) => /^demo: (Wheel|Year) · /.test(m))
    expect(summaries).toHaveLength(8)
    expect(summaries[1]).toBe(`${ID}: Wheel · unknown time: audited, measured (first paint 12.0 ms at 1440, 12.0 ms at 1280), scanned for noon values, 0 failures`)
    expect(summaries[0]).toBe(`${ID}: Wheel · labels=hi: audited, measured (first paint 12.0 ms at 1440, 12.0 ms at 1280), 0 failures`)
    // the noon scan ran under the unknown time only: once per mode
    expect(ctx.checks.filter(([, m]) => m.startsWith(`${ID}: no single noon value`))).toHaveLength(2)
    expect(log.slice(0, 3)).toEqual(['set labels=hi', 'enter Wheel', 'restore labels=hi'])
  })

  it('a failure under one mode and state fails that one’s check; the state is restored when a helper throws', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    world.clipboard = 'Mo 22°10′'
    await H.stateCoverage(ctx, ID, { modes: { Wheel: async () => undefined }, states, audit, perf, noonScopes: ['x'] })
    expect(failed(ctx).filter((m) => m.startsWith(`${ID}: Wheel · `))).toEqual([`${ID}: Wheel · unknown time: audited, measured (first paint 12.0 ms at 1440, 12.0 ms at 1280), scanned for noon values, 1 failures`])
    const thrown = fakeCtx(world, calls)
    const log2: string[] = []
    const st2 = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log2)]))
    const enter = async (): Promise<void> => {
      throw new Error('the mode would not open')
    }
    await expect(H.stateCoverage(thrown, ID, { modes: { Wheel: enter }, states: st2, audit, perf, noonScopes: ['x'] })).rejects.toThrow('the mode would not open')
    expect(log2).toEqual(['set labels=hi', 'restore labels=hi'])
  })
})

// ---------------------------------------------------------------------------------------------- T-DIR

type SkyFrame = Extract<CircleFrame, { kind: 'sky' }>
/** The kit's bezel on an F1 frame: its sign labels as the e2e reads them (each at the centre of its em box). */
function bezelLabels(f: SkyFrame, name = 'sky'): { circle: string; sign: number; box: { x: number; y: number; width: number; height: number } }[] {
  const sb = new SceneBuilder(400, 400, testTextWidth)
  sb.frame(name, { kind: 'circle', f })
  bezel(sb, name, { f, Rb: 180, signs: ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'], lagnaSign: 3, naks: Array.from({ length: 27 }, () => 'Aś'), lang: 'sa-Latn' })
  const signs = sb.build().text.filter((t: SceneText) => t.data?.sign !== undefined)
  return signs.map((t) => ({ circle: String(t.data!.circle), sign: Number(t.data!.sign), box: { x: t.box.x0, y: t.box.y0, width: t.box.x1 - t.box.x0, height: t.box.y1 - t.box.y0 } }))
}
const centres = (ls: ReturnType<typeof bezelLabels>): Label[] => ls.map((l) => ({ sign: l.sign, x: l.box.x + l.box.width / 2, y: l.box.y + l.box.height / 2 }))
const sky = (direction: Dir, orientation: 'aries-top' | 'lagna-left' = 'aries-top'): SkyFrame => ({ kind: 'sky', cx: 200, cy: 200, orientation, direction, asc: 117.5 })

describe('signTurn and tDir (T-DIR)', () => {
  it('the bezel names each sign label’s sign and frame; the turn read from their drawn angles is the F1 frame’s', () => {
    for (const direction of ['clockwise', 'anticlockwise'] as const)
      for (const f of [sky(direction), sky(direction, 'lagna-left')]) {
        const ls = bezelLabels(f)
        expect(ls.map((l) => l.sign)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
        expect(new Set(ls.map((l) => l.circle))).toEqual(new Set(['sky']))
        expect(H.signTurn(200, 200, centres(ls))).toEqual({ turn: direction, pairs: 12 })
        // two signs are enough
        expect(H.signTurn(200, 200, centres(ls).filter((l) => l.sign === 4 || l.sign === 5))).toEqual({ turn: direction, pairs: 1 })
      }
  })

  it('an F2 or F3 frame’s sign labels, placed where the frame places their sign, read as the frame turns', () => {
    for (const direction of ['clockwise', 'anticlockwise'] as const) {
      // F2: each sign's middle by its elongation from the Sun (the anti-Sun seam falls between two signs)
      const sun: CircleFrame = { kind: 'sun', cx: 200, cy: 200, direction, sun: 126.4 }
      const f2 = Array.from({ length: 12 }, (_, s) => {
        const [x, y] = circlePoint(sun, s * 30 + 15, 150)
        return { sign: s, x, y }
      })
      expect(H.signTurn(200, 200, f2)).toEqual({ turn: direction, pairs: 12 })
      // F3 from a Lagna in Karka: sign s stands at the count of its house, (s − 3 mod 12) + 1
      const count: CircleFrame = { kind: 'count', cx: 200, cy: 200, direction, reference: 'Lagna' }
      const f3 = Array.from({ length: 12 }, (_, s) => {
        const [x, y] = circlePoint(count, ((s - 3 + 12) % 12) + 1, 150)
        return { sign: s, x, y }
      })
      expect(H.signTurn(200, 200, f3)).toEqual({ turn: direction, pairs: 12 })
    }
  })

  it('reads nothing from one label, from opposite signs alone, from two at one angle, or from labels that disagree', () => {
    const ls = centres(bezelLabels(sky('clockwise')))
    expect(H.signTurn(200, 200, ls.slice(0, 1))).toMatchObject({ turn: null, why: '1 sign labels drawn, two needed' })
    expect(H.signTurn(200, 200, [ls[0]!, ls[6]!])).toMatchObject({ turn: null, why: 'no two sign labels that are not opposite' })
    expect(H.signTurn(200, 200, [ls[0]!, { ...ls[0]!, sign: 1 }])).toMatchObject({ turn: null })
    // Ge drawn where Ta stands and Ta where Ge stands: one pair each way of the rest
    const swapped = ls.map((l) => (l.sign === 1 ? { ...ls[2]!, sign: 1 } : l.sign === 2 ? { ...ls[1]!, sign: 2 } : l))
    expect(H.signTurn(200, 200, swapped).turn).toBeNull()
    expect(H.signTurn(200, 200, swapped).why).toContain('disagree')
  })

  /**
   * A fake instrument drawn from the stored settings: `right` turns as I2 says; `ignoresOverride` always follows the
   * style; `drawnAgainst` registers the right direction and draws its labels the other way round.
   */
  type Fault = 'right' | 'ignoresOverride' | 'drawnAgainst'
  const flip = (d: Dir): Dir => (d === 'clockwise' ? 'anticlockwise' : 'clockwise')
  function drawFrom(w: World, fault: Fault): void {
    const style = w.settings.display.chartStyle as 'north' | 'south' | 'east'
    const setting = w.settings.display.wheel.direction as 'auto' | Dir
    const direction = resolveDirection(style, fault === 'ignoresOverride' ? 'auto' : setting)
    w.entry.frameDefs = { sky: { kind: 'circle', f: sky(direction) } }
    w.labels = bezelLabels(sky(fault === 'drawnAgainst' ? flip(direction) : direction))
  }

  async function run(fault: Fault): Promise<ReturnType<typeof fakeCtx>> {
    const ctx = fakeCtx(world, calls)
    const style = ctx.setStyle
    ctx.setStyle = async (v) => {
      await style(v)
      drawFrom(world, fault)
    }
    drawFrom(world, fault)
    await H.tDir(ctx, ID, {
      setDirection: async (v: string) => {
        world.settings.display.wheel.direction = v
        drawFrom(world, fault)
      },
    })
    return ctx
  }

  it('under the three styles and both overrides an instrument that turns with them passes; the style and direction are put back', async () => {
    expect(H.DIR_CASES).toEqual([
      { style: 'North', direction: 'auto', turn: 'anticlockwise' },
      { style: 'South', direction: 'auto', turn: 'clockwise' },
      { style: 'East', direction: 'auto', turn: 'anticlockwise' },
      { style: 'North', direction: 'clockwise', turn: 'clockwise' },
      { style: 'South', direction: 'anticlockwise', turn: 'anticlockwise' },
    ])
    // each case turns the other way from the one before it
    for (let i = 1; i < H.DIR_CASES.length; i++) expect(H.DIR_CASES[i]!.turn).not.toBe(H.DIR_CASES[i - 1]!.turn)
    const ctx = await run('right')
    expect(failed(ctx)).toEqual([])
    expect(ctx.checks.map(([, m]) => m)).toContain(`${ID}: T-DIR, chart style East Indian, wheel direction auto: sky turns anticlockwise on screen (12 sign pairs), anticlockwise expected`)
    expect(world.settings.display).toMatchObject({ chartStyle: 'south', wheel: { direction: 'auto' } })
  })

  it('an instrument that ignores the override fails both override cases', async () => {
    const ctx = await run('ignoresOverride')
    expect(failed(ctx).map((m) => m.split(':')[1]!.trim())).toEqual(['T-DIR, chart style North Indian, wheel direction clockwise', 'T-DIR, chart style South Indian, wheel direction anticlockwise'])
  })

  it('a frame that registers the case’s direction but is drawn the other way fails every case: the turn is read from the drawing', async () => {
    const ctx = await run('drawnAgainst')
    const bad = failed(ctx)
    expect(bad).toHaveLength(H.DIR_CASES.length)
    expect(bad[0]).toBe(`${ID}: T-DIR, chart style North Indian, wheel direction auto: sky turns clockwise on screen (12 sign pairs), anticlockwise expected (sky: clockwise)`)
  })
})
