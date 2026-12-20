/**
 * The e2e helpers (test/e2e/lib/instruments.mjs; INSTRUMENTS-PORT §4.12; IK.md §16) driven through a fake `ctx`: the
 * harness's own surface (`check`, `pass`, `log.failures`, `setWindow`, `setTheme`, `setStyle`, `app.evaluate`) and a
 * page whose `evaluate` and `waitForFunction` run the helper's page functions here, on a small window and document of
 * this file's own. The fake `setTheme` takes only the theme ids the harness's does (read from harness.mjs) and throws on
 * any other, as the harness does.
 *
 * - T-AUDIT (`auditInstrument`): DESIGN's six widths at 2x and 1x (a CDP device-metrics override, cleared after it
 *   even when a reading throws) in both themes by the harness's ids, the first reading at each ratio of a scene laid
 *   out there; the rule line drawn and set alike in every theme and ratio at each width (its checks each an item,
 *   parted by ` · ` as drawn; a line not drawn fails); the switch away and back, the T-A11Y walk and a probe drag at
 *   each reduced height, each required (a step that leaves one out fails a check naming it; an instrument with no
 *   probe names why); the theme the step began in put back. No Badge on the rule line stands for the rule's statement
 *   (SCOPE C118), read at every reading of the line on lines the kit's own RuleLine draws: the old placements (the
 *   Strands' split, the Strata's three Viṃśopaka settings, the Kakṣyā's nodes, the River's double transit) fail, each
 *   Badge named by its title, its words as heard and its drawn neighbour; a wordless Badge after the what box fails;
 *   the Kāraka scheme's wordless Badge after its tag passes; a line with no Badge records no such check.
 * - T-PERF: `perf` reads every value from the page the cold mount returns (a new window's), never a stale one, times
 *   mounts only (a drawing shown again, or no new first paint, fails and is left out), presses the scrub keys in turn,
 *   and checks INSTRUMENTS §1.11's budgets; `viewSwitch` holds the prefetcher and empties the cache before each press
 *   and presets the instrument's state and the tab's open keys (`prepare`, `open`)
 *   (a run read from an entry asked before it fails as not cold, and times nothing: no warm paint in the p95, no warm
 *   landing counted), requires each named exception pending in a cold run (no waiver: SCOPE C59), holding its series
 *   until the paint where none was, and requires the run with host B busy; a run whose moving clock crosses a minute is
 *   made again once the clock stands the slack past the turn, at most twice, each attempt a note and counted in its p95
 *   check (a clock that stands still crosses none; a run crossed at every attempt fails); `freshTab` opens a chart afresh, on a view
 *   of its own with the section option (SCOPE C81), on a sub-view of it with the sub option, with other views'
 *   sub-views preset with the subs option, the app's hook checked before any tab is closed; `prefetchLanded` waits for
 *   the kit's prefetch count to stand at 0.
 * - Nothing moves as a series lands (`standsWhereItStood`, SCOPE C61, C76): straight strokes compared by their line,
 *   a stretch no longer inked a knock-out only within the boxes of the texts that landed (a text that stood throughout
 *   forgives nothing), a stretch inked anew only within a series' area (to 0.01 px) or a knock-out of the scene's own
 *   pending words.
 * - T-AUDIT's notes for an instrument with no probe, and for a rule line with no tag or no Unverified Badge, are log
 *   lines, counted among no checks (SCOPE C83), as T-ANG's frame given no engine value and a focus sweep of no key
 *   fail; a tag whose drawn words hold a bracket anywhere fails, and an Unverified Badge that draws other words than
 *   `Unverified`; every control in the card's head is 24 px high (`headControlProblems`).
 * - The harness's ASCII names hold every pair of the varga, D60 and saṃvatsara tables written in IAST in every mode
 *   whose ASCII IAST never writes, read from vargaNames.ts and names.ts; its label languages are the Settings' modes.
 * - T-MOTION compares the DOM as a canonical serialisation (attributes and style declarations sorted), writing both
 *   where they differ.
 * - T-A11Y: the spoken list as the accessibility tree holds it (`axLines`, from nodes shaped as Chromium gives them),
 *   every line reached and no description cut short (`cutDescription`); Copy as text waits for the drawing's registry
 *   entry only where the card on screen holds a drawing (`cardHoldsDrawing`: a banner card makes none; S17), for the button at rest,
 *   is announced (the state read from the press's own change), is the list, and comes back to rest; T-IDLE waits for
 *   it at rest; `focusSweep`'s focused target is the drawing's one Tab stop and has an accessible name, its ring on it
 *   alone, a masked ring read where its mask draws it, and each key is seen to act (the focus moved or the drawing drawn
 *   anew; a key listed to stay keeps the focus).
 * - T-MOTION (`frameStrip`): the shots at 0 to 100 %, the tween's frame at p = 1 before its commit and two frames past
 *   it; the last frame and the frame at p = 1 each compared with the cold render, a difference written.
 * - T-STATE (`stateCoverage`): the five covered states required (the fixture's second chart among them, read at its
 *   instant and place), each checked to hold once entered (`stateHolds`), a state of the package's own only by its
 *   reading (`holds`); each mode × state audited, held to the step's T-EQ (which must record a check) and to Copy as
 *   text = the spoken list, measured and, under the unknown time, scanned for noon values and for the dates the birth
 *   time moves over its scopes, the companion and the inspector at the step's focus (each scope must find a shown
 *   element, the inspector a focus with rows), with a check each worded by what ran; a host that prints such dates
 *   fails a scan that registers none; the Devanagari pass runs only once the stored numerals say Devanagari (a switch
 *   that failed fails a check and runs no Latin pass under that name); a view's own reading of a state (`holds`)
 *   stands in for the kit's. The noon checks name the scopes scanned, and Copy as text only where the press wrote one.
 * - T-TRAD: an element stands in the viewport where its visible box (`visibleBox`: clipped by the viewport and every
 *   ancestor that clips, the main area's foot above the time bar) is at least 24 px each way, and the companion's first
 *   content lies whole in it; a fold given up under a ruling is noted at rest and checked once scrolled to. A shot of
 *   several elements is cut to what the window shows of them (`shownUnion`).
 * - The harness reads the settings a step begins on after the app's display save is flushed, where the app gives the
 *   hook and it does not say it stored nothing, else once two reads 350 ms apart agree (`savedSettings`,
 *   `settledRead`, `flushDisplayHook`).
 * - T-MOTION's failures name the tab's shared selection and hover at each capture.
 * - T-DIR (`signTurn`, `tDir`): the turn read from the drawn angles of the kit's own bezel's sign labels, whatever the
 *   frame registers; under the three styles and both overrides an instrument that ignores the override fails.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { FRAME_WINDOW, recordFrame } from '../../../../src/renderer/src/instruments/kit/audit'
import { pass, type CheckResult } from '../../../../src/renderer/src/instruments/kit/checks'
import type { RuleTag } from '../../../../src/renderer/src/instruments/kit/rule'
import { circlePoint, resolveDirection, type CircleFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import { bezel } from '../../../../src/renderer/src/instruments/kit/ring'
import { SceneBuilder, type SceneText } from '../../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'
import { angleSpoken, angleText, samvatsaraName, TRUNCATED, VARIES_SR, type AngleFmt } from '../../../../src/renderer/src/components/planetFacts'
import { deityIast } from '../../../../src/renderer/src/model/vargaNames'
import { labelModePatch, SAMVATSARA_NAMES } from '../../../../src/renderer/src/model/names'
import { SHODASHAVARGA_KEYS } from '../../../../src/shared/types/vargas'
import { installDom, SVG_NS } from './fixtures/fakeDom'
import { renderInto } from './fixtures/render'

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
/** C25's layer watch (`layerWatch`): its CDP session, the last layer tree it saw, and its end. */
interface Watch {
  cdp: { send: (method: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>> } | null
  last: Record<string, unknown>[] | null
  stop: () => Promise<void>
}
/** A press of Copy as text as `pressCopy` reads it: the button's answer, the page's own write, the words heard. */
interface Pressed {
  state: string
  text: string | null
  name: string
  heard: string
  rest: boolean
  quiet: boolean
}
let H: {
  THEMES: readonly Theme[]
  AUDIT_WIDTHS: readonly number[]
  AUDIT_DPRS: readonly number[]
  PERF_WIDTHS: readonly number[]
  REDUCED_HEIGHTS: readonly (readonly [number, number])[]
  COVERED_STATES: readonly string[]
  DIR_CASES: readonly Case[]
  PERF_BUDGET: { firstPaintMs: number; frameMs: number; nodes: number }
  auditInstrument: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<void>
  perf: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<Record<number, { firstPaintMs: number; scrubMs: number | null; nodes: number }> | null>
  viewSwitch: (ctx: Ctx, id: string, opts: Record<string, unknown>) => Promise<Record<number, Record<string, unknown>>>
  switchRun: (a: { id: string; landMs: number; drawing: string; companion: string | null; release: boolean; held?: string[]; slackMs?: number }) => Promise<Record<string, unknown>>
  standsWhereItStood: (before: Standing, after: Standing) => string[]
  inked: (spans: readonly (readonly [number, number])[]) => [number, number][]
  inkedOnlyIn: (a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]) => [number, number][]
  pairWithin: (before: readonly string[], after: readonly string[]) => { gone: string[]; left: string[] }
  LINE_DIR_TOL: number
  MINUTE_SLACK_MS: number
  MINUTE_RERUNS: number
  SWITCH_SIZES: readonly (readonly [number, number])[]
  STAND_TOL_PX: number
  COPY_REST_MS: number
  lineThroughBox: (s: { ux: number; uy: number; c: number }, box: readonly number[], grow?: number) => [number, number] | null
  KNOCKOUT_PX: number
  PIECE_MIN_PX: number
  LEADER_CLEAR_PX: number
  MARK_CLEAR_PX: number
  warmWhy: (r: Record<string, unknown>, kept: readonly string[], asks?: boolean) => string[]
  freshTab: (ctx: Ctx, name: string, opts?: { section?: string; sub?: string; subs?: unknown }) => Promise<unknown>
  HELD_RUNS: number
  prefetchLanded: (ctx: Ctx, label: string) => Promise<boolean>
  PREFETCH_QUIET_MS: number
  PREFETCH_LAND_MS: number
  PREFETCH_POLL_MS: number
  stateCoverage: (ctx: Ctx, id: string, o: Record<string, unknown>) => Promise<void>
  stateHolds: (ctx: Ctx, id: string, state: string) => Promise<{ ok: boolean; read: string } | null>
  secondChart: () => { name: string; jdUt: number; lat: number; lon: number }
  signTurn: (cx: number, cy: number, labels: readonly Label[]) => { turn: Dir | null; pairs: number; why?: string }
  tDir: (ctx: Ctx, id: string, opts?: Record<string, unknown>) => Promise<void>
  checkFrames: (ctx: Ctx, id: string, expected: Record<string, { values?: Record<string, number>; tol: number }>) => Promise<void>
  idle: (ctx: Ctx, id: string) => Promise<void>
  IDLE_IN_MINUTE_MS: readonly [number, number]
  framesSince: (e: { frameMs: number[]; frameCount?: number }, count0: number) => { n: number; sample: number[] | null }
  FRAME_WINDOW: number
  ANGLE_TOLERANCE_DEG: number
  TIME_TOLERANCE_SEC: number
  VARIES_WORDS: string
  noonTexts: (a: [readonly string[], string]) => { where: string; text: string; parts: { path: string; text: string }[] }[]
  IN_VIEW_MIN_PX: number
  TRAD_SIZES: readonly (readonly [number, number])[]
  traditionManifest: (ctx: Ctx, mode: 'capture' | 'assert', sel: Record<string, unknown>, record?: Record<string, unknown> | null) => Promise<Record<string, unknown>>
  noNoonValues: (ctx: Ctx, id: string, scopes: readonly string[], o?: { instants?: boolean; where?: string; focus?: () => Promise<unknown> }) => Promise<void>
  INSPECTOR: string
  firstDifference: (a: string | null, b: string | null) => string
  canonicalMarkup: (sel: string) => string | null
  settledShot: (target: Capturable, tries?: number) => Promise<{ png: Buffer; before?: Buffer; settled: boolean }>
  viewportShot: (target: Capturable) => Promise<Buffer>
  layerWatch: (page: unknown) => Promise<Watch>
  captureFacts: (page: Page, id: string, sel: string, watch: Watch) => Promise<string>
  frameStrip: (ctx: Ctx, id: string, label: string, action: () => Promise<void>, durationMs: number, cold: () => Promise<void>) => Promise<void>
  scrubKeys: (opts: Record<string, unknown>) => string[]
  focusSweep: (ctx: Ctx, id: string, keys: readonly (string | { key: string; stay?: boolean })[], where?: string, o?: Record<string, unknown>) => Promise<void>
  ruleRoom: (sel: string) => { w: number; room: number; shown: number; spare: number } | null
  ruleBadgeProblems: (k: string) => { badges: number; problems: string[] } | null
  revealProblems: (r: { anims: { target: string; props: string[]; ms: number; from: number | null; to: number | null }[]; fast: number; quick: number }) => string[]
  cardHoldsDrawing: (k: string) => boolean | null
  axLines: (nodes: readonly AxNode[], backendNodeId: number) => string[] | null
  cutDescription: (got: string, want: string) => boolean
  copyEqualsSpoken: (ctx: Ctx, id: string) => Promise<Pressed>
  pressCopy: (ctx: Ctx, id: string) => Promise<Pressed>
  instantTexts: (points: readonly { what: string; lon: number }[], f: AngleFmt) => Map<string, string[]>
  keysSaid: (keys: readonly string[]) => string
  firstLineDiffering: (spoken: readonly string[], text: string | null) => string
  ANNOUNCE_QUIET_MS: number
  axTree: (ctx: Ctx, id: string) => Promise<string>
  sharedAt: (page: Page, id: string) => Promise<string>
}
/**
 * The drawing as `switchRun` reads it before and after a landing: marks by signature, straight strokes by their line and
 * the stretches each piece inks, each text's signature and box, and the boxes of what stands under `[data-pending]`:
 * the series' areas (`pending`) and the scene's own pending words (`pendingTexts`).
 */
interface Standing {
  marks: string[]
  strokes: { id: string; key: string; ux: number; uy: number; c: number; spans: [number, number][]; half?: number }[]
  texts: { sig: string; box: number[] }[]
  inks?: { kind: string; sig: string; boxes: number[][] }[]
  pending?: number[][]
  pendingTexts?: number[][]
}
/** A node of CDP's `Accessibility.getFullAXTree` as the helpers read it. */
interface AxNode {
  nodeId: string
  backendDOMNodeId?: number
  ignored?: boolean
  role?: { value: string }
  name?: { value: string }
  childIds?: string[]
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
  firstPaintFrom: 'mount' | 'show' | null
  firstPaintSeq: number
  frameMs: number[]
  frameCount: number
  nodes: number
  frameDefs: Record<string, { kind: string; f: CircleFrame }>
  noon: { ends: string[]; values: { graha: string; format: string; text: string }[]; instants: { what: string; text: string; range: string; rangeSaid: string }[] } | null
}
/** The page's count of first paints (`firstPaintSeq`): each entry made is a newer first paint. */
let paints = 0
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
  firstPaintFrom: 'mount',
  firstPaintSeq: ++paints,
  frameMs: [],
  frameCount: 0,
  nodes: 900,
  frameDefs: {},
  noon: {
    ends: ['Cn 16°28′ to Cn 28°23′'],
    values: [
      { graha: 'Mo', format: 'D°MM′ in sign', text: '22°10′' },
      { graha: 'Mo', format: 'D°MM′ in sign', text: '२२°१०′' },
    ],
    instants: [],
  },
  ...o,
})

/** A locator as `viewportShot` captures it: scrolled into view, its box read, its page's viewport captured. */
interface Capturable {
  scrollIntoViewIfNeeded: () => Promise<void>
  boundingBox: () => Promise<{ x: number; y: number; width: number; height: number } | null>
  page: () => { screenshot: (o: { caret: string }) => Promise<Buffer>; evaluate: (fn: (arg: never) => unknown, arg?: unknown) => Promise<unknown> }
}

/**
 * Gives `page`'s locators the viewport capture `viewportShot` takes: each capture of the viewport is `shoot()` (its
 * caret option logged in `carets`), and the page's crop (`cropCapture`, which decodes in a browser) gives the capture
 * back as it is, the box it was cut to logged in `boxes`.
 */
function viewport(page: Page, shoot: () => Buffer, box = { x: 10, y: 20, width: 300, height: 200 }): { carets: string[]; boxes: object[] } {
  const carets: string[] = []
  const boxes: object[] = []
  const evaluate = page.evaluate
  const p = page as Page & { screenshot: (o: { caret: string }) => Promise<Buffer> }
  p.screenshot = async (o) => {
    carets.push(o.caret)
    return shoot()
  }
  page.evaluate = async (fn, arg) => {
    if (fn.name !== 'cropCapture') return evaluate(fn, arg)
    const [b64, b] = arg as [string, object]
    boxes.push(b)
    return b64
  }
  const locate = page.locator
  page.locator = (sel) => ({ ...locate(sel), scrollIntoViewIfNeeded: async () => undefined, boundingBox: async () => box, page: () => p })
  return { carets, boxes }
}

interface Page {
  context?: () => { newCDPSession?: (page: unknown) => Promise<unknown> }
  evaluate: (fn: (arg: never) => unknown, arg?: unknown) => Promise<unknown>
  waitForFunction: (fn: (arg: never) => unknown, arg?: unknown, opts?: unknown) => Promise<unknown>
  waitForTimeout: (ms: number) => Promise<void>
  locator: (sel: string) => Record<string, unknown>
  keyboard: { press: (k: string) => Promise<void> }
}
interface Ctx {
  page: Page
  app: { evaluate: (fn: (a: never) => unknown) => Promise<unknown> }
  log: { failures: string[]; checks: string[] }
  check: (cond: boolean, msg: string) => boolean
  pass: (msg: string) => void
  setWindow: (w: number, h: number) => Promise<void>
  setTheme: (v: string) => Promise<void>
  setStyle: (v: string) => Promise<void>
  setNumerals: (v: string) => Promise<void>
}

/** A page function's environment: the window (the registry, the app's settings API) and a document of this file's own. */
interface World {
  entry: Entry
  settings: { calc: Record<string, never>; display: { theme: string; chartStyle: string; wheel: { direction: string }; format: { numerals: string }; labels: { script: string } } }
  /** The words the card's body draws (one text node; T-STATE reads its Devanagari letters under labels=hi). */
  drawn: string
  /** What `window.__verify.activeChart()` reads of the active tab's chart (null: no chart tab); its instant and place where given. */
  chart: { unknownTime: boolean; polar: boolean; jdUt?: number; place?: { lat: number; lon: number } } | null
  /** Whether the time bar draws the instant chip (`.inst-instant`: the tab's instant is set, not now). */
  instantSet: boolean
  /** The engine's longitude of each graha at any instant the bridge's `computeChart` is asked (null: it refuses). */
  nowBodies: Record<string, number> | null
  /** Whether the page matches `(prefers-reduced-motion: reduce)`. */
  reduced: boolean
  /** The sign labels the drawing shows now. */
  labels: { circle: string; sign: number; box: { x: number; y: number; width: number; height: number } }[]
  /** What the card's Copy as text writes when pressed. */
  clipboard: string
  /** The system pasteboard: the last text any page wrote, this run's or another's. */
  pasteboard: string
  /** The rule line's `what` as drawn, by theme id (`*` for any other). */
  rule: Record<string, string>
  /** The rule line's checks as drawn: each its label and its state in words. */
  checks: [string, string][]
  /** Copy as text's `data-state`: `copied` from a press until its 1.2 s pass (`rest`), else `idle`. */
  copy: string
  /** The reads of the button left before a `copied` rests (`idle`), its 1.2 s passed; null for a button at rest. */
  rest: number | null
  /** What a press of Copy as text has the live region say (empty: the copy is not announced). */
  announce: string
  /** What the live region says now. */
  live: string
  /** The page's mutation observers on the live region (each told of each change of its words). */
  hearing: (() => void)[]
  /** The page's mutation observers on Copy as text's `data-state` (each told when a press changes it). */
  pressed: (() => void)[]
  /** The card's spoken list. */
  spoken: string[]
  /** The series the cache's cold-start hook keeps when cleared (read by a series on screen). */
  kept: string[]
  /** The chart tab the kit's `prepare` writes to (null: none active). */
  activeTab: string | null
  /** Whether the drawing is laid out again (a scene committed, `frameCount` + 1) when the page's size or ratio changes. */
  relayout: boolean
  /** The drawing's elements at `[tabindex="0"]` (null: the focused target alone, the roving index kept). */
  stops: object[] | null
  /** The CDP device-metrics overrides the page took, as `W×H Nx`, and `clear` for each cleared. */
  metrics: string[]
  /** Whether the page gives a CDP session (`fakeCdp`); none by default, as C25's layer watch reads it (nothing read). */
  cdp: boolean
  /** The session's answer to any other method than the device-metrics override (the DOM and accessibility tree; null: `{}`). */
  ax: ((m: string, p: { selector?: string }) => unknown) | null
  /** What a key press does beyond what the test sets up (the focus moved, say); whether the drawing draws anew (a scene committed). */
  key: (k: string) => boolean
}

/**
 * The page's CDP session as T-AUDIT uses it: a device-metrics override sets the viewport's size and ratio (the page's
 * `innerWidth`, `innerHeight`, `devicePixelRatio`), and the drawing is laid out again there where `world.relayout`
 * (`frameCount` + 1, as the kit records each scene's commit); a clear puts the window's own 1440 × 900 at 2x back.
 * Any other method is answered by `world.ax` (T-A11Y's DOM and accessibility tree).
 */
function fakeCdp(world: World): { send: (m: string, p?: Record<string, unknown>) => Promise<unknown>; detach: () => Promise<void> } {
  const size = (w: number, h: number, r: number): void => {
    const changed = G['innerWidth'] !== w || G['innerHeight'] !== h || G['devicePixelRatio'] !== r
    Object.assign(G, { innerWidth: w, innerHeight: h, devicePixelRatio: r })
    if (changed && world.relayout) world.entry.frameCount += 1
  }
  return {
    send: async (m, p = {}) => {
      if (m === 'Emulation.setDeviceMetricsOverride') {
        world.metrics.push(`${String(p['width'])}×${String(p['height'])} ${String(p['deviceScaleFactor'])}x`)
        size(p['width'] as number, p['height'] as number, p['deviceScaleFactor'] as number)
      } else if (m === 'Emulation.clearDeviceMetricsOverride') {
        world.metrics.push('clear')
        size(1440, 900, 2)
      } else if (world.ax) return world.ax(m, p)
      return {}
    },
    detach: async () => undefined,
  }
}

/** A page whose functions run here, against `world` (a page function is self-contained: it reads only its globals). */
function fakePage(world: World, calls: string[], name = 'page'): Page {
  const page: Page = {
    context: () => (world.cdp ? { newCDPSession: async () => fakeCdp(world) } : {}),
    evaluate: async (fn, arg) => fn(arg as never),
    // as Playwright's: the value that held, behind a handle
    waitForFunction: async (fn, arg) => {
      for (let i = 0; i < 3; i++) {
        const held = await fn(arg as never)
        if (held) return { jsonValue: async () => held }
      }
      throw new Error(`${name}: waitForFunction never held`)
    },
    waitForTimeout: async () => undefined,
    locator: (sel) => {
      const copyButton = sel.endsWith(' as text"]')
      const l: Record<string, unknown> = {
        count: async () => 1,
        first: () => l,
        focus: async () => calls.push(`focus ${sel}`),
        click: async () => {
          calls.push(`click ${sel}`)
          if (copyButton) {
            // CopyAsText: its list written through the page's clipboard
            void (G['navigator'] as { clipboard: { writeText: (t: string) => Promise<void> } }).clipboard.writeText(world.clipboard)
            world.copy = 'copied'
            world.rest = 2
            for (const tell of world.pressed) tell()
            // state.tsx's announce: the region cleared, then set (each change seen by the page's observers)
            if (world.announce)
              for (const said of ['', world.announce]) {
                world.live = said
                for (const tell of world.hearing) tell()
              }
          }
        },
        getAttribute: async (n: string) => (n === 'aria-label' ? 'Copy Kit demo as text' : world.copy),
        allTextContents: async () => (sel.endsWith('.inst-spoken li') ? world.spoken : []),
        ariaSnapshot: async () => '- group "Kit demo"',
      }
      return l
    },
    keyboard: {
      press: async (k) => {
        calls.push(`${name} key ${k}`)
        // the kit's own registry writes the frame where the key draws anew (the page's window is `world`'s: install)
        if (world.key(k)) recordFrame(ID, 3)
      },
    },
  }
  return page
}

function fakeCtx(world: World, calls: string[]): Ctx & { checks: [boolean, string][] } {
  const checks: [boolean, string][] = []
  // the harness's log: the checks passed and the failures, apart
  const log = { failures: [] as string[], checks: [] as string[] }
  return {
    checks,
    page: fakePage(world, calls),
    app: { evaluate: async (fn) => fn({ app: { getAppMetrics: () => [1, 2, 3] }, clipboard: { readText: () => world.pasteboard } } as never) },
    log,
    check: (cond, msg) => {
      checks.push([cond, msg])
      if (cond) log.checks.push(msg)
      else log.failures.push(msg)
      return cond
    },
    pass: (msg) => {
      checks.push([true, msg])
      log.checks.push(msg)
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
    setNumerals: async (v) => {
      world.settings.display.format.numerals = v
      calls.push(`numerals ${v}`)
    },
  }
}

const G = globalThis as unknown as Record<string, unknown>
const SAVED = ['window', 'document', 'navigator', 'requestAnimationFrame', 'getComputedStyle', 'MutationObserver', 'matchMedia', 'innerWidth', 'innerHeight', 'devicePixelRatio'].map(
  (k) => [k, Object.getOwnPropertyDescriptor(G, k)] as const,
)
let world: World
let calls: string[]

/** A page element of `localName` holding `kids` (text runs or elements), of the classes `cls`. */
const pageEl = (localName: string, cls: string, kids: (string | object)[]): object => ({
  nodeType: 1,
  localName,
  classList: { contains: (c: string) => cls.split(' ').includes(c) },
  childNodes: kids.map((k) => (typeof k === 'string' ? { nodeType: 3, textContent: k } : k)),
  children: kids.filter((k) => typeof k !== 'string'),
})
/**
 * The card's rule line under the theme in force: the what box (its words, then the screen reader's), a tag after its
 * kind in words and two checks after `checks:` (each a visually hidden item of the line, out of its flow: IK.md §11),
 * each check its label, its icon and its state in words.
 */
function ruleLine(w: World): object {
  const what = w.rule[w.settings.display.theme] ?? w.rule['*']!
  const chk = (label: string, said: string): object => pageEl('span', 'inst-rl-chk', [pageEl('span', '', [label]), pageEl('svg', 'ico', []), pageEl('span', 'visually-hidden sr-text', [said])])
  return pageEl('div', 'inst-rule', [
    pageEl('span', 'inst-rl-what', [pageEl('span', '', [what]), pageEl('span', 'visually-hidden sr-text', ['Rule · Kit primitives · INSTRUMENTS §1.3'])]),
    pageEl('span', 'visually-hidden sr-text', ['; in force:']),
    pageEl('span', 'inst-tag inst-tag-variant', [pageEl('span', '', ['set demo'])]),
    pageEl('span', 'visually-hidden sr-text', ['; checks:']),
    pageEl('span', 'inst-rl-checks', w.checks.map(([label, said]) => chk(label, said))),
  ])
}

/** Installs `world` as the page's globals. */
function install(w: World): void {
  const def = (k: string, v: unknown): void => {
    Object.defineProperty(G, k, { value: v, configurable: true, writable: true })
  }
  // the kit's cold-start hook (kit/cache.ts), its calls logged
  const cache = {
    clear: () => {
      calls.push('cache clear')
      return w.kept
    },
    pausePrefetch: (on: boolean) => calls.push(`prefetch ${on ? 'held' : 'let go'}`),
    hold: (key: string | null) => calls.push(key === null ? 'hold let go' : `hold ${key}`),
  }
  // the preset of an instrument's state in the active tab (kit/cache.ts `prepareView`)
  const prepare = (k: string, v: Record<string, unknown>, open?: Record<string, boolean>, trialOffsetMs?: number): string | null => {
    calls.push(`prepare ${k} ${JSON.stringify(v)}${open && Object.keys(open).length ? ` open ${JSON.stringify(open)}` : ''}${trialOffsetMs === undefined ? '' : ` trial ${trialOffsetMs}`}`)
    return w.activeTab
  }
  // the bridge: the settings, and a chart whose bodies are `w.nowBodies` (each request logged by its clock reading)
  const computeChart = async (req: { input: { dateTime: Record<string, number>; timeMode: string; fixedOffsetMinutes: number; place: { lat: number; lon: number; tz: string } }; settings: unknown }): Promise<unknown> => {
    const { dateTime: d, timeMode, fixedOffsetMinutes, place } = req.input
    calls.push(`computeChart ${d['year']}-${d['month']}-${d['day']} ${d['hour']}:${d['minute']}:${d['second']} ${timeMode} ${fixedOffsetMinutes} at ${place.lat},${place.lon} ${place.tz}${req.settings === undefined ? ' no settings' : ''}`)
    return w.nowBodies ? { ok: true, value: { bodies: Object.fromEntries(Object.entries(w.nowBodies).map(([g, lon]) => [g, { lon }])) } } : { ok: false, error: { message: 'the engine refused' } }
  }
  def('window', { devicePixelRatio: 2, __verify: { instruments: { [ID]: w.entry }, cache, prepare, activeChart: () => w.chart }, jyotish: { getSettings: async () => ({ ok: true, value: structuredClone(w.settings) }), computeChart } })
  def('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' && w.reduced }))
  def('innerWidth', 1440)
  def('innerHeight', 900)
  def('devicePixelRatio', 2)
  const ring = { outlineStyle: 'solid', outlineWidth: '2px', stroke: 'none', strokeWidth: '0' }
  const active = {
    getAttribute: (n: string) => (n === 'data-hit' ? 'Su' : n === 'aria-label' ? 'Sūrya, in Leo' : null),
    tagName: 'rect',
    classList: { contains: (c: string) => c === 'inst-hit' },
    nextElementSibling: null,
    getBoundingClientRect: () => ({ left: 10, top: 10, right: 34, bottom: 34, width: 24, height: 24 }),
  }
  const svg = {
    querySelectorAll: () =>
      w.labels.map((l) => ({ getAttribute: (n: string) => (n === 'data-circle' ? l.circle : n === 'data-sign' ? String(l.sign) : null), getBBox: () => l.box })),
  }
  // Copy as text: one element, as the page's; each read a moment later, `copied` resting once its reads run out
  const button = {
    getAttribute: () => {
      if (w.copy === 'copied' && w.rest !== null && w.rest-- <= 0) {
        w.copy = 'idle'
        w.rest = null
        calls.push('copy at rest')
      }
      return w.copy
    },
  }
  def('document', {
    fonts: { ready: Promise.resolve() },
    activeElement: active,
    querySelector: (sel: string) => {
      if (sel === '.inst-instant') return w.instantSet ? { textContent: 'at 2027-03-16 07:35 · Now' } : null
      if (sel.endsWith('svg.inst-svg')) return svg
      // the card's body: its drawn words, and a title in Devanagari, which T-STATE does not count as drawn
      if (sel === `[data-inst="${ID}"] .inst-b`)
        return { contains: () => true, querySelectorAll: () => [], childNodes: [{ nodeType: 3, nodeValue: w.drawn }, { nodeType: 1, localName: 'title', childNodes: [{ nodeType: 3, nodeValue: 'सूर्य' }] }] }
      if (sel.endsWith('.inst-rule')) return ruleLine(w)
      if (sel.includes('button')) return button
      if (sel.includes('[aria-live="polite"]'))
        return {
          get textContent() {
            return w.live
          },
        }
      // the card: its drawing's Tab stops, the focused target alone where the roving index holds
      return { contains: () => true, querySelectorAll: () => [], querySelector: () => ({ querySelectorAll: (q: string) => (q === '[tabindex="0"]' ? (w.stops ?? [active]) : []) }) }
    },
    querySelectorAll: () => [],
  })
  // the page's clipboard: what CopyAsText writes reaches the system pasteboard (`w.pasteboard`)
  def('navigator', { clipboard: { writeText: async (t: string) => void (w.pasteboard = t) } })
  def('requestAnimationFrame', (cb: (t: number) => void) => setImmediate(() => cb(0)))
  // a mutation observer of the live region, told of each change of its words (the click's announce), or of Copy as
  // text, told when a press changes its state
  def(
    'MutationObserver',
    class {
      constructor(private readonly tell: () => void) {}
      observe(target: unknown): void {
        if (target === button) w.pressed.push(this.tell)
        else w.hearing.push(this.tell)
      }
      disconnect(): void {
        w.hearing = w.hearing.filter((t) => t !== this.tell)
        w.pressed = w.pressed.filter((t) => t !== this.tell)
      }
    },
  )
  def('getComputedStyle', () => ({ ...ring, fontSize: '12px', overflowX: 'visible', textOverflow: 'clip' }))
}

beforeEach(() => {
  calls = []
  world = {
    entry: entry(),
    settings: { calc: {}, display: { theme: 'system', chartStyle: 'south', wheel: { direction: 'auto' }, format: { numerals: 'latin' }, labels: { script: 'en' } } },
    drawn: 'Su Mo Ma',
    chart: { unknownTime: false, polar: false },
    instantSet: false,
    nowBodies: null,
    reduced: false,
    labels: [],
    clipboard: 'Wheel: 9 grahas',
    pasteboard: '',
    rule: { '*': 'Rule · Kit primitives · INSTRUMENTS §1.3' },
    checks: [
      ['sum 20', ': holds;'],
      ['ties 0', ': holds'],
    ],
    copy: 'idle',
    rest: null,
    announce: 'Copied Kit demo as text',
    live: '',
    hearing: [],
    pressed: [],
    spoken: ['Wheel: 9 grahas'],
    kept: [],
    activeTab: 'tab-1',
    relayout: true,
    stops: null,
    metrics: [],
    cdp: false,
    ax: null,
    key: () => true,
  }
  install(world)
})
afterEach(() => {
  for (const [k, d] of SAVED) {
    if (d) Object.defineProperty(G, k, d)
    else delete G[k]
  }
})

const failed = (c: { checks: [boolean, string][] }): string[] => c.checks.filter(([ok]) => !ok).map(([, m]) => m)

/** A cold mount that remounts the drawing in place: a newer first paint, a mount's. */
const remount = async (): Promise<undefined> => {
  world.entry.firstPaintSeq = ++paints
  world.entry.firstPaintFrom = 'mount'
  return undefined
}

// ---------------------------------------------------------------------------------------------- T-AUDIT

describe('auditInstrument (T-AUDIT)', () => {
  // the page gives the CDP session the device-metrics override is set through
  beforeEach(() => {
    world.cdp = true
  })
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

  it('its widths are the six of DESIGN, each at 2x and 1x (I7, INSTRUMENTS §1.14 T-AUDIT); T-PERF keeps its two', () => {
    const design = readFileSync('docs/plan/DESIGN.md', 'utf8')
    // the width coverage DESIGN requires (its acceptance line), not the shorter run its tool table shows
    const six = /^Width coverage: `tools\/widthcheck\.cjs final all ([\d,]+) light,dark` must print/m.exec(design)?.[1]?.split(',').map(Number)
    expect(six).toEqual([1280, 1366, 1440, 1512, 1600, 1728])
    expect(H.AUDIT_WIDTHS).toEqual(six)
    expect(H.AUDIT_DPRS).toEqual([2, 1])
    expect(H.PERF_WIDTHS).toEqual([1440, 1280])
  })

  it('runs the six widths at 2x and 1x in both themes, the switch away and back, then at each reduced height the audit, the T-A11Y walk and a probe drag; the theme put back', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)).toEqual([])
    expect(calls.filter((c) => c.startsWith('theme '))).toEqual(['theme parchment-light', 'theme parchment-dark', 'theme system'])
    // each theme set on the window at its own size, then each width at 2x and at 1x through the override, cleared after
    const pass = ['clear', ...[2, 1].flatMap((r) => H.AUDIT_WIDTHS.map((w) => `${w}×900 ${r}x`))]
    expect(world.metrics).toEqual([...pass, ...pass, 'clear'])
    expect([G['innerWidth'], G['devicePixelRatio']]).toEqual([1440, 2])
    const audits = ctx.checks.map(([, m]) => m).filter((m) => m.startsWith(`${ID} at `) || m.startsWith(`${ID} after`))
    const at = (label: string, r: number): string[] => H.AUDIT_WIDTHS.map((w) => `demo at ${w} ${label} ${r}x`)
    expect(audits.map((m) => m.split(':')[0])).toEqual([
      // the line has no tag or Badge here (a note each, no check: the bracket and badge tests have their own)
      ...at('light', 2),
      ...at('light', 1),
      ...at('dark', 2),
      ...at('dark', 1),
      ...H.AUDIT_WIDTHS.map((w) => `demo at ${w}`),
      'demo after a switch away and back',
      'demo at 1280',
      ...H.REDUCED_HEIGHTS.flatMap(([w, h]) => [`demo at ${w} × ${h}`, `demo at ${w} × ${h}`, `demo at ${w} × ${h}`, `demo at ${w} × ${h} after a probe drag`]),
    ])
    // at each reduced height: one Tab stop, the ring at each key, then the drag
    for (const [w, h] of H.REDUCED_HEIGHTS) {
      expect(ctx.checks.some(([ok, m]) => ok && m === `${ID} at ${w} × ${h}: one Tab stop inside the drawing (1)`)).toBe(true)
      expect(ctx.checks.some(([ok, m]) => ok && m === `${ID} at ${w} × ${h}: at each of 3 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept)`)).toBe(true)
    }
    expect(calls.filter((c) => c === 'drag')).toHaveLength(H.REDUCED_HEIGHTS.length)
    expect(calls.filter((c) => c === 'away' || c === 'back')).toEqual(['away', 'back'])
    expect(ctx.checks).toContainEqual([true, `${ID}: each of the 24 T-AUDIT readings at its width and ratio, the first at each ratio after a scene laid out there`])
  })

  it('a reading at 1x is of a drawing laid out at 1x: one never laid out again after the change of ratio fails, naming the pass (a 2x audit read under the 1x name cannot pass)', async () => {
    world.relayout = false
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)).toEqual([
      `${ID}: each of the 24 T-AUDIT readings at its width and ratio, the first at each ratio after a scene laid out there (light at 1280 2x: no scene laid out at 1280 × 900 2x, so its audits are of another size or ratio; light at 1280 1x: no scene laid out at 1280 × 900 1x, so its audits are of another size or ratio; dark at 1280 2x: no scene laid out at 1280 × 900 2x, so its audits are of another size or ratio; dark at 1280 1x: no scene laid out at 1280 × 900 1x, so its audits are of another size or ratio)`,
    ])
    // the override cleared even when a reading throws under it
    world.relayout = true
    world.metrics = []
    const thrown = fakeCtx(world, calls)
    const evaluate = thrown.page.evaluate
    thrown.page.evaluate = async (fn, arg) => {
      if (fn.name === 'ruleTagWords') throw new Error('the window is gone')
      return evaluate(fn, arg)
    }
    await expect(H.auditInstrument(thrown, ID, full())).rejects.toThrow('the window is gone')
    expect(world.metrics).toEqual(['clear', '1280×900 2x', 'clear'])
  })

  it('at each width the rule line is set alike in light and dark: a rung picked otherwise in one theme fails, naming both', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    const LINE = 'Rule · Kit primitives · INSTRUMENTS §1.3 | set demo | sum 20 · ties 0'
    expect(ctx.checks.filter(([, m]) => m.includes('the rule line is drawn and set alike'))).toEqual(
      H.AUDIT_WIDTHS.map((w) => [true, `${ID} at ${w}: the rule line is drawn and set alike in light 2x, light 1x, dark 2x, dark 1x (“${LINE}”)`]),
    )
    // the dark theme's line dropped the source (a rung measured for another layout)
    world.rule['parchment-dark'] = 'Rule · Kit primitives'
    const dark = fakeCtx(world, calls)
    await H.auditInstrument(dark, ID, full())
    const DARK = 'Rule · Kit primitives | set demo | sum 20 · ties 0'
    expect(failed(dark)).toEqual(H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: the rule line is drawn and set alike in light 2x, light 1x, dark 2x, dark 1x (light 2x “${LINE}”, light 1x “${LINE}”, dark 2x “${DARK}”, dark 1x “${DARK}”)`))
  })

  it('a rule line not drawn fails at each width, never read as set alike (null twice is no reading; review 1), and after the switch away and back', async () => {
    const doc = G['document'] as Record<string, unknown>
    const query = doc['querySelector'] as (sel: string) => unknown
    doc['querySelector'] = (sel: string): unknown => (sel.endsWith('.inst-rule') ? null : query(sel))
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)).toEqual([
      ...H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: the rule line is drawn and set alike in light 2x, light 1x, dark 2x, dark 1x (light 2x no rule line drawn, light 1x no rule line drawn, dark 2x no rule line drawn, dark 1x no rule line drawn)`),
      `${ID} at 1280: after a switch away and back the rule line is set as before it (no rule line drawn)`,
    ])
  })

  it('after the switch away and back the rule line is set as before it at the same size: a rung kept from another layout fails (review 1)', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(ctx.checks).toContainEqual([true, `${ID} at 1280: after a switch away and back the rule line is set as before it (“Rule · Kit primitives · INSTRUMENTS §1.3 | set demo | sum 20 · ties 0”)`])
    // the line comes back from the switch at a rung picked elsewhere: the source dropped though nothing else changed
    const kept = fakeCtx(world, calls)
    await H.auditInstrument(kept, ID, { ...full(), back: async () => void (world.rule['*'] = 'Rule · Kit primitives') })
    expect(failed(kept)).toEqual([
      `${ID} at 1280: after a switch away and back the rule line is set as before it (“Rule · Kit primitives | set demo | sum 20 · ties 0”, before “Rule · Kit primitives · INSTRUMENTS §1.3 | set demo | sum 20 · ties 0”)`,
    ])
  })

  it('a rule-line tag whose words hold a bracket anywhere fails at each width, naming it (the chip is the bracket; review 1: `Cara [convention]` passed a test of the first letter)', async () => {
    // a line with no tag has nothing to check: a note in the log, no check (SCOPE C83)
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(ctx.checks.filter(([, m]) => m.includes('bracket'))).toEqual([])
    expect(log.mock.calls.map(([m]) => m)).toContain(`  note ${ID} at 1440: no tag on the rule line, so none holds a bracket`)
    log.mockRestore()
    const doc = G['document'] as Record<string, unknown>
    const chip = (kind: string, words: string): object => pageEl('span', `inst-tag inst-tag-${kind}`, [pageEl('span', '', [words])])
    for (const [words, n] of [
      [['geocentric', '[orb longitude]'], 1],
      [['ref Lagna', 'Cara [convention]'], 1],
      [['gocara aspects [modern: K. N. Rao]', 'nodes]'], 2],
    ] as const) {
      const tags = words.map((w, k) => chip(k ? 'convention' : 'variant', w))
      doc['querySelectorAll'] = (sel: string): object[] => (sel.endsWith(':is(.inst-tag, .inst-rl-badge)') ? tags : [])
      const bracketed = fakeCtx(world, calls)
      await H.auditInstrument(bracketed, ID, full())
      expect(failed(bracketed)).toEqual(H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: no rule-line tag's words hold a bracket, “[” or “]” (${words.map((x) => `“${x}”`).join(', ')}): ${n} do`))
    }
    // a tag's kind in words is a visually hidden sibling, never part of its drawn words
    const kinded = [pageEl('span', 'inst-tag inst-tag-convention', [pageEl('span', 'visually-hidden', ['[x]']), pageEl('span', '', ['Cara by lord and occupants'])])]
    doc['querySelectorAll'] = (sel: string): object[] => (sel.endsWith(':is(.inst-tag, .inst-rl-badge)') ? kinded : [])
    const clean = fakeCtx(world, calls)
    await H.auditInstrument(clean, ID, full())
    expect(failed(clean)).toEqual([])
  })

  it('an Unverified Badge on the rule line that draws the component’s words, not `Unverified`, fails at each width, naming it (W6; review 2 of wave 3: `nodes` in caution ink)', async () => {
    // a line with no Badge has nothing to check: a note in the log, no check (SCOPE C83)
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(ctx.checks.filter(([, m]) => m.includes('Unverified Badge'))).toEqual([])
    expect(log.mock.calls.map(([m]) => m)).toContain(`  note ${ID} at 1440: no Unverified Badge on the rule line`)
    log.mockRestore()
    const doc = G['document'] as Record<string, unknown>
    const badge = (words: string): object => pageEl('span', 'badge badge-unverified', [pageEl('span', '', [words])])
    for (const [words, n] of [
      [['Unverified'], 0],
      [['Unverified', 'nodes'], 1],
      [['nodes occupy', 'special horā'], 2],
    ] as const) {
      const badges = words.map(badge)
      doc['querySelectorAll'] = (sel: string): object[] => (sel.endsWith('.inst-rule .badge-unverified') ? badges : [])
      const c = fakeCtx(world, calls)
      await H.auditInstrument(c, ID, full())
      const said = `(${words.map((x) => `“${x}”`).join(', ')})`
      if (n === 0) expect(c.checks).toContainEqual([true, `${ID} at 1280: each Unverified Badge on the rule line draws the word “Unverified” ${said}`])
      expect(failed(c)).toEqual(n === 0 ? [] : H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: each Unverified Badge on the rule line draws the word “Unverified” ${said}: ${n} do not`))
    }
  })

  it('the rule line’s checks are each an item of its reading, parted by ` · ` as drawn: two splits of the same letters read apart (review 2 of wave 3: `ranks follow advancementties flagged`)', async () => {
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(ctx.checks).toContainEqual([true, `${ID} at 1440: the rule line is drawn and set alike in light 2x, light 1x, dark 2x, dark 1x (“Rule · Kit primitives · INSTRUMENTS §1.3 | set demo | sum 20 · ties 0”)`])
    // the dark line folds its checks otherwise, the same letters in two items: read apart, so the themes differ
    const light = world.checks
    const dark: [string, string][] = [
      ['sum 2', ': holds;'],
      ['0ties 0', ': holds'],
    ]
    const doc = G['document'] as Record<string, unknown>
    const query = doc['querySelector'] as (sel: string) => unknown
    doc['querySelector'] = (sel: string): unknown => {
      world.checks = world.settings.display.theme === 'parchment-dark' ? dark : light
      return query(sel)
    }
    const split = fakeCtx(world, calls)
    await H.auditInstrument(split, ID, full())
    world.checks = light
    const [l, d] = ['sum 20 · ties 0', 'sum 2 · 0ties 0'].map((c) => `“Rule · Kit primitives · INSTRUMENTS §1.3 | set demo | ${c}”`)
    expect(failed(split).filter((m) => m.includes('set alike'))).toEqual(
      H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: the rule line is drawn and set alike in light 2x, light 1x, dark 2x, dark 1x (light 2x ${l}, light 1x ${l}, dark 2x ${d}, dark 1x ${d})`),
    )
  })

  it('ruleRoom reads the room as the kit’s fit does: a `what` box as wide as its words still leaves the free space before the checks as room (review 1: karaka read 0 px)', () => {
    // a 600 px line, 6 px gaps: `Rule · <what>` drawn 100 px wide in a box as wide as its words, one 50 px tag, the
    // checks 120 px wide after their auto margin (the line's free space, 318 px)
    const box = (width: number) => ({ width, right: width })
    const el = (cls: string, width: number, style: Record<string, string> = {}, inner?: object) => ({
      classList: { contains: (c: string) => cls.split(' ').includes(c) },
      getBoundingClientRect: () => box(width),
      style,
      querySelector: () => inner ?? null,
    })
    const what = el('inst-rl-what', 100, {}, { getBoundingClientRect: () => box(100) })
    const tag = el('inst-tag', 50)
    const checks = el('inst-rl-checks', 120, { marginLeft: '318px' })
    // a tag's kind and the checks' lead in words, visually hidden (1 px, position absolute): out of the flow, no item
    const said = el('visually-hidden', 1, { marginLeft: '-1px', marginRight: '-1px' })
    const line = { isConnected: true, getClientRects: () => [box(600)], getBoundingClientRect: () => box(600), children: [what, said, tag, said, checks], style: { columnGap: '6px' } }
    const doc = G['document'] as Record<string, unknown>
    doc['querySelector'] = (sel: string) => (sel === '[data-inst="demo"] .inst-rule' ? line : null)
    Object.defineProperty(G, 'getComputedStyle', { configurable: true, writable: true, value: (e: { style: Record<string, string> }) => e.style })
    expect(H.ruleRoom('[data-inst="demo"]')).toEqual({ w: 600, room: 418, shown: 100, spare: 318 })
    // the reading karaka.mjs made before (the what box's right edge less the words' right edge) is 0 here
    expect(what.getBoundingClientRect().right - 100).toBe(0)
    doc['querySelector'] = () => null
    expect(H.ruleRoom('[data-inst="demo"]')).toBeNull()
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

  it('an instrument with no probe names why: a note in the log, never a check (SCOPE C83) and never a silent skip; a drag and a waiver together fail', async () => {
    const ctx = fakeCtx(world, calls)
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    try {
      await H.auditInstrument(ctx, ID, { ...full(), drag: undefined, noProbe: 'the figures have no instant to move' })
      expect(log).toHaveBeenCalledWith(`  note ${ID}: no probe to drag at the reduced heights (the figures have no instant to move)`)
    } finally {
      log.mockRestore()
    }
    expect(failed(ctx)).toEqual([])
    // the reason is counted among no checks: no entry names it, and the step's checks are those of a step with a drag
    expect(ctx.checks.filter(([, m]) => m.includes('no probe'))).toEqual([])
    const dragged = fakeCtx(world, calls)
    await H.auditInstrument(dragged, ID, full())
    expect(ctx.checks).toHaveLength(dragged.checks.length - H.REDUCED_HEIGHTS.length)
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
    const audits = H.THEMES.length * H.AUDIT_DPRS.length * H.AUDIT_WIDTHS.length + 1 + 2 * H.REDUCED_HEIGHTS.length
    expect(failed(off)).toHaveLength(audits)
    expect(failed(off)[0]).toBe(
      `${ID} at 1280 light 2x: 40 texts, 200 strokes, 0 overlaps / clipped / crossings / small, frames none within 0.01° and 1 s, every head control 24 high, no head note drawn, the kit's chrome clean (T-ANG: a mark 5° from its value (> 0.01°); T-TIME: a mark 86400 s from its instant (> 1 s))`,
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

  it('every control in the card’s head is 24 px high within half a pixel: a select at the app field’s 28 fails each audit, naming it (review 1 of wave 3: the River’s bhāva X stood 2 px proud)', async () => {
    // the head as the River draws it: a segmented track and its two options, the select, Copy as text and Collapse,
    // and a control not drawn (no box), which is left out
    const control = (localName: string, cls: string, height: number, label: string | null, text = '') => ({
      localName,
      classList: { contains: (c: string) => cls.split(' ').includes(c) },
      textContent: text,
      getAttribute: (n: string) => (n === 'aria-label' ? label : null),
      getBoundingClientRect: () => ({ width: height ? 40 : 0, height }),
    })
    let select = 28
    const head = {
      querySelectorAll: (sel: string) =>
        sel.includes('select') && sel.includes('.segmented label')
          ? [
              control('span', 'segmented small', 24, 'Reference'),
              control('label', 'on', 24, null, 'Lagna'),
              control('label', '', 24.4, null, 'Candra'),
              control('select', '', select, 'Bhāva X', '10 Karma'),
              control('button', 'inst-btn', 24, 'Copy Kit demo as text'),
              control('button', 'inst-btn inst-col', 24, 'Collapse Kit demo'),
              control('button', 'inst-btn', 0, 'Next event'),
            ]
          : [],
    }
    const doc = G['document'] as Record<string, unknown>
    doc['querySelectorAll'] = (sel: string): object[] => (sel === `[data-inst="${ID}"] .inst-h` ? [head] : [])
    const proud = fakeCtx(world, calls)
    await H.auditInstrument(proud, ID, full())
    const audits = H.THEMES.length * H.AUDIT_DPRS.length * H.AUDIT_WIDTHS.length + 1 + 2 * H.REDUCED_HEIGHTS.length
    expect(failed(proud)).toHaveLength(audits)
    expect(failed(proud).every((m) => m.endsWith('(head: the select “Bhāva X” is 28 px high, not 24)'))).toBe(true)
    // the kit's head rule: 1 + 22 + 1
    select = 24
    const level = fakeCtx(world, calls)
    await H.auditInstrument(level, ID, full())
    expect(failed(level)).toEqual([])
    // a segmented track standing at the app's 28 (its block padding kept) is named as the control it is
    head.querySelectorAll = (sel: string) => (sel.includes('.segmented label') ? [control('span', 'segmented small', 28, 'Reference'), control('label', '', 24, null, 'Lagna')] : [])
    const track = fakeCtx(world, calls)
    await H.auditInstrument(track, ID, full())
    expect(failed(track)[0]).toContain('(head: the segmented control “Reference” is 28 px high, not 24)')
  })

  it('the head’s note stands on the title’s baseline within half a pixel, read at the first text each draws: a note 1 px low fails each audit, naming it (IK.md §11, SCOPE C58; S10, S12: the `+1` stood 1 px below the title at 1280)', async () => {
    // a page element whose runs sit on the baseline `base` (CSS px from the top), holding text runs and elements; a
    // marker put before one of its runs reads that baseline
    let put = 0
    let removed = 0
    type Node = Record<string, unknown>
    const element = (cls: string, base: number, kids: (string | Node)[], o: { hidden?: boolean } = {}): Node => {
      const e: Node = {
        nodeType: 1,
        classList: { contains: (c: string) => cls.split(' ').includes(c) },
        hasAttribute: (n: string) => n === 'hidden' && o.hidden === true,
        getClientRects: () => [{}],
        insertBefore: (m: Node) => {
          put += 1
          m['base'] = base
        },
      }
      e['childNodes'] = kids.map((k) => (typeof k === 'string' ? { nodeType: 3, nodeValue: k, parentNode: e } : k))
      return e
    }
    let noteBase = 58
    const head = (): Node => {
      // the title's words and its gloss; the note's live words for a screen reader first (never drawn), then its `+1`
      const title = element('inst-t', 57, [element('', 57, ['Kakṣyā Field']), element('inst-deva', 57, ['कक्ष्या'])])
      const note = element('inst-note', noteBase, [element('visually-hidden sr-text', 99, ['Saturn ring selected']), element('kl-fit', noteBase, [' ', '+1'])])
      return { querySelector: (sel: string) => (sel === ':scope > .inst-note' ? note : sel === ':scope > .inst-t' ? title : null) }
    }
    const doc = G['document'] as Record<string, unknown>
    doc['querySelectorAll'] = (sel: string): object[] => (sel === `[data-inst="${ID}"]:not(.inst-collapsed) > .inst-h` ? [head()] : [])
    doc['createElement'] = (): Node => {
      const m: Node = { style: {}, getBoundingClientRect: () => ({ bottom: m['base'] }), remove: () => void (removed += 1) }
      return m
    }
    const audits = H.THEMES.length * H.AUDIT_DPRS.length * H.AUDIT_WIDTHS.length + 1 + 2 * H.REDUCED_HEIGHTS.length
    const low = fakeCtx(world, calls)
    await H.auditInstrument(low, ID, full())
    expect(failed(low)).toHaveLength(audits)
    expect(failed(low).every((m) => m.endsWith(`(head: the note “+1” stands 1 px below the title's baseline)`))).toBe(true)
    // each marker taken away as soon as it is read
    expect(put).toBe(2 * audits)
    expect(removed).toBe(put)
    // half a pixel off is level; more, above it, fails too
    noteBase = 57.5
    const level = fakeCtx(world, calls)
    await H.auditInstrument(level, ID, full())
    expect(failed(level)).toEqual([])
    noteBase = 56.25
    const high = fakeCtx(world, calls)
    await H.auditInstrument(high, ID, full())
    expect(failed(high)[0]).toContain(`(head: the note “+1” stands 0.75 px above the title's baseline)`)
  })

  it('a head that draws no note is said to draw none: the audit claims a baseline only where it measured a note (detail-QA round 1, residue-76: the Kakṣyā head, which draws no note, read `the head’s note on the title’s baseline`)', async () => {
    type Node = Record<string, unknown>
    const element = (cls: string, base: number, kids: string[]): Node => {
      const e: Node = {
        nodeType: 1,
        classList: { contains: (c: string) => cls.split(' ').includes(c) },
        hasAttribute: () => false,
        getClientRects: () => [{}],
        insertBefore: (m: Node) => void (m['base'] = base),
      }
      e['childNodes'] = kids.map((k) => ({ nodeType: 3, nodeValue: k, parentNode: e }))
      return e
    }
    let note: Node | null = null
    const title = element('inst-t', 57, ['Kakṣyā Field'])
    const doc = G['document'] as Record<string, unknown>
    doc['querySelectorAll'] = (sel: string): object[] =>
      sel === `[data-inst="${ID}"]:not(.inst-collapsed) > .inst-h` ? [{ querySelector: (q: string) => (q === ':scope > .inst-note' ? note : q === ':scope > .inst-t' ? title : null) }] : []
    doc['createElement'] = (): Node => {
      const m: Node = { style: {}, getBoundingClientRect: () => ({ bottom: m['base'] }), remove: () => undefined }
      return m
    }
    const audits = (c: Ctx & { checks: [boolean, string][] }): string[] => c.checks.map(([, m]) => m).filter((m) => m.includes('every head control 24 high'))
    const n = H.THEMES.length * H.AUDIT_DPRS.length * H.AUDIT_WIDTHS.length + 1 + 2 * H.REDUCED_HEIGHTS.length
    // no note: each reading says so, and none claims a baseline
    const bare = fakeCtx(world, calls)
    await H.auditInstrument(bare, ID, full())
    expect(failed(bare)).toEqual([])
    expect(audits(bare)).toHaveLength(n)
    expect(audits(bare).every((m) => m.includes(', no head note drawn, ') && !m.includes("the head's note"))).toBe(true)
    // a note on the title's baseline: measured, and said so
    note = element('inst-note', 57, ['+1'])
    const level = fakeCtx(world, calls)
    await H.auditInstrument(level, ID, full())
    expect(failed(level)).toEqual([])
    expect(audits(level).every((m) => m.includes(", the head's note on the title's baseline, ") && !m.includes('no head note'))).toBe(true)
    // a note drawn beside a title with no text has no baseline to stand on: said, and no baseline claimed
    title['childNodes'] = []
    const untitled = fakeCtx(world, calls)
    await H.auditInstrument(untitled, ID, full())
    expect(audits(untitled).every((m) => m.includes(", the head's note drawn but no baseline read, ") && !m.includes('on the title'))).toBe(true)
  })

  it('the audit reads the entry its wait saw audited: a scene committed just after the wait (`not audited yet` back in the registry) never fails a sound reading (detail-QA round 1, residue-78, dashas-36: IKe-w5-v1-r1 failed the River at 1728 so)', async () => {
    const ctx = fakeCtx(world, calls)
    const wait = ctx.page.waitForFunction
    let commits = 0
    ctx.page.waitForFunction = async (fn, arg, opts) => {
      // the audits run before the next wait looks (an idle callback 150 ms after the scene stood)
      if (world.entry.pending) Object.assign(world.entry, { pending: false, problems: [] })
      const held = await wait(fn, arg, opts)
      // then a scene commits at once (`markPending`: `not audited yet` put first, the entry pending)
      Object.assign(world.entry, { pending: true, problems: ['not audited yet'] })
      commits += 1
      return held
    }
    await H.auditInstrument(ctx, ID, full())
    expect(commits).toBeGreaterThan(0)
    expect(failed(ctx)).toEqual([])
  })

  it('revealProblems holds each REVEAL to INSTRUMENTS §1.6: opacity alone, in over --dur-fast, out over --dur-quick (detail-QA round 1, overview-15: the Bhāveśa check counted animations and never read them)', () => {
    const tokens = { fast: 120, quick: 80 }
    const fadeIn = { target: 'path.bw-th.bw-fo.bw-rv', props: ['opacity'], ms: 120, from: 0, to: 1 }
    const fadeOut = { target: 'path.bw-th.bw-hv.bw-rv', props: ['opacity'], ms: 80, from: 1, to: 0 }
    // the Bhāveśa click's REVEAL as the run read it: nine in, two out
    expect(H.revealProblems({ ...tokens, anims: [...Array.from({ length: 9 }, () => fadeIn), fadeOut, fadeOut] })).toEqual([])
    // the kit's CSS REVEAL: the dimmed marks rise from 0.38 and fall to it
    expect(H.revealProblems({ ...tokens, anims: [{ ...fadeIn, from: 0.38 }, { ...fadeOut, to: 0.38 }] })).toEqual([])
    expect(
      H.revealProblems({
        ...tokens,
        anims: [
          { ...fadeIn, props: ['opacity', 'transform'] },
          { ...fadeIn, props: [] },
          { ...fadeIn, ms: 80 },
          { ...fadeOut, ms: 120 },
          { ...fadeIn, from: 1, to: 1 },
        ],
      }),
    ).toEqual([
      'path.bw-th.bw-fo.bw-rv animates opacity, transform, not opacity alone',
      'path.bw-th.bw-fo.bw-rv animates nothing, not opacity alone',
      "path.bw-th.bw-fo.bw-rv fades in over 80 ms, not --dur-fast's 120 ms",
      "path.bw-th.bw-hv.bw-rv fades out over 120 ms, not --dur-quick's 80 ms",
      'path.bw-th.bw-fo.bw-rv holds opacity 1: neither a fade in nor out',
    ])
    // within half a millisecond of the token
    expect(H.revealProblems({ ...tokens, anims: [{ ...fadeIn, ms: 120.4 }] })).toEqual([])
  })

  it('a problem in the registry fails the audit at the size it was read', async () => {
    world.entry.problems = ['clipped: “Rule · x” is cut by its box (120 px of text in 100 px)']
    const ctx = fakeCtx(world, calls)
    await H.auditInstrument(ctx, ID, full())
    expect(failed(ctx)[0]).toContain(`${ID} at 1280 light 2x:`)
    expect(failed(ctx)[0]).toContain('clipped: “Rule · x” is cut by its box')
  })

  describe('no rule-line Badge stands for the rule’s statement (SCOPE C118; IK.md §11, §14), read on the kit’s own line', () => {
    // ui/RuleLine and the app's provider (JSX modules): imported at run time, typed here
    type Rule = { what: string; source: string; tags: readonly RuleTag[]; checks: readonly CheckResult[] }
    let RuleLine: (p: Rule) => ReactElement
    let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => ReactElement
    beforeAll(async () => {
      ;({ RuleLine } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/RuleLine' + '.tsx')) as { RuleLine: typeof RuleLine })
      ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
    }, 60_000)

    /**
     * The rule line the kit draws for `p` (ui/RuleLine in the app's provider, on the fake document), its elements kept
     * after the unmount: never laid out, so it stands at its full line (no rung is picked while a line is not rendered,
     * IK.md §11), each tag in its words and each Badge where its host put it.
     */
    const kitLine = (p: Rule): object => {
      const dom = installDom()
      try {
        const r = renderInto(dom)
        r.render(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(RuleLine, p) }))
        const line = dom.container.querySelector('.inst-rule')
        r.unmount()
        if (!line) throw new Error('RuleLine drew no .inst-rule')
        return line
      } finally {
        dom.uninstall()
      }
    }
    /** The card's rule line on this file's page is `line`. */
    const onPage = (line: object): void => {
      const doc = G['document'] as Record<string, unknown>
      const query = doc['querySelector'] as (sel: string) => unknown
      doc['querySelector'] = (sel: string): unknown => (sel === `[data-inst="${ID}"] .inst-rule` ? line : query(sel))
    }
    const checks = [pass('Day', 'holders tile the day')]
    const nb = (s: string): string => s.replace(/ /g, ' ')
    /** The Kāraka Ladder under the seven-kāraka scheme with no PiK (karaka/layout `ruleTags`; S11-w5-v1-r1): the scheme's Badge, heard with no words, after its tag. */
    const KARAKA: Rule = {
      what: 'Rank by degrees advanced in sign · Rāhu and Ketu excluded',
      source: 'BPHS 32.3–8',
      tags: [
        { text: '7 kārakas, no PiK', kind: 'variant', title: 'Seven cara kārakas, no Pitṛkāraka; Rāhu not included.' },
        { text: 'Unverified', kind: 'unverified', title: 'the seven-kāraka scheme is unverified' },
        { text: 'kārakāṃśa: Narasimha Rao', kind: 'variant' },
      ],
      checks,
    }
    /** The Strands at a known time before C118 (strands/model `ruleTags`, run S14-w5-v1-r1): the split's Badge first, heard `Unverified: BAV split at 4`. */
    const STRANDS: Rule = {
      what: 'Longitude ↑ · centred on natal Candra · 1 px = 0.84° · BAV width split at 4',
      source: 'Phaladīpikā 26 (gocara)',
      tags: [
        { text: nb('BAV split at 4'), kind: 'unverified', title: 'A convention, unverified: the strand widths split the BAV at 4 of 8 bindus.' },
        { text: nb('nodes: mean · Sāṛhe Sātī: by sign'), kind: 'variant', title: 'Settings in force.' },
      ],
      checks,
    }
    /** The Varga Strata under the three UNVERIFIED Viṃśopaka settings before C118 (strata/layout `settingTags`): each Badge heard with its setting's words. */
    const STRATA: Rule = {
      what: 'Viṃśopaka = sum of weight × viśva / 20',
      source: 'BPHS 7.17–27',
      tags: [
        { text: nb('set Saptavarga'), kind: 'variant' },
        { text: nb('grading BPHS 7.26–27'), kind: 'variant' },
        { text: nb('weights BPHS ch. 6 order'), kind: 'unverified', title: 'Unverified: the weights of BPHS 7.18–19 read in the chapter 6 order of the vargas.' },
        { text: nb('exalted, mūlatrikoṇa or own: full'), kind: 'unverified', title: 'Unverified: exaltation, mūlatrikoṇa and own sign score viśva 20.' },
        { text: nb('special horā'), kind: 'unverified', title: 'Unverified as part of Viṃśopaka: the D2 scores 20 in the horā a graha is effective in.' },
      ],
      checks,
    }
    /** The Kakṣyā's Śodhana line before C102 (kakshya/model `shodRuleTags`, wave 4): the nodes' Badge after the rules tag, heard `Unverified: nodes occupy`. */
    const KAKSHYA: Rule = {
      what: 'Śodhana: trikoṇa then ekādhipatya',
      source: 'BPHS 67',
      tags: [
        { text: 'rules (3)', kind: 'variant' },
        { text: 'nodes occupy', kind: 'unverified', title: 'Unverified: the nodes counted as occupants in ekādhipatya.' },
      ],
      checks,
    }
    /** The River before C102 (river: the double transit's Badge after the dashed modern tag on its line). */
    const RIVER: Rule = {
      what: 'Bhāva X from Lagna · gocara aspects',
      source: 'Phaladīpikā 26',
      tags: [
        { text: 'gocara aspects: K. N. Rao', kind: 'modern' },
        { text: 'double transit', kind: 'unverified', title: 'Unverified: the double transit of Jupiter and Saturn.' },
      ],
      checks,
    }

    const WORDS = 'heard with words of its own, a subject that C118 takes off the rule line'
    const AFTER = 'not after the host tag it qualifies'

    it('the old placements fail on the kit’s own line, each Badge named by its title, its words as heard and its drawn neighbour; the Kāraka form passes', () => {
      // the Kāraka scheme's Badge: heard `Unverified` alone, after the tag it qualifies
      onPage(kitLine(KARAKA))
      expect(H.ruleBadgeProblems(ID)).toEqual({ badges: 1, problems: [] })
      // the Strands' split Badge after the what box (the citation at 1512 and over; the statement where the source is in
      // the title, a form that need not end in its subject)
      onPage(kitLine(STRANDS))
      expect(H.ruleBadgeProblems(ID)).toEqual({
        badges: 1,
        problems: [`the Badge “A convention, unverified: the strand widths split the BAV at 4 of 8 bindus.”, heard “Unverified: ${nb('BAV split at 4')}”, stands after the what box “Rule · Longitude ↑ · centred on natal Candra · 1 px = 0.84° · BAV width split at 4 · Phaladīpikā 26 (gocara)”: ${WORDS}; ${AFTER}`],
      })
      // the Strata's three: the first after a setting tag, heard with its words; the next two after a Badge
      onPage(kitLine(STRATA))
      expect(H.ruleBadgeProblems(ID)).toEqual({
        badges: 3,
        problems: [
          `the Badge “Unverified: the weights of BPHS 7.18–19 read in the chapter 6 order of the vargas.”, heard “Unverified: ${nb('weights BPHS ch. 6 order')}”, stands after the tag “${nb('grading BPHS 7.26–27')}”: ${WORDS}`,
          `the Badge “Unverified: exaltation, mūlatrikoṇa and own sign score viśva 20.”, heard “Unverified: ${nb('exalted, mūlatrikoṇa or own: full')}”, stands after another Badge “Unverified”: ${WORDS}; ${AFTER}`,
          `the Badge “Unverified as part of Viṃśopaka: the D2 scores 20 in the horā a graha is effective in.”, heard “Unverified: ${nb('special horā')}”, stands after another Badge “Unverified”: ${WORDS}; ${AFTER}`,
        ],
      })
      // the Kakṣyā's nodes Badge after the Śodhana rules tag: read as `rules (3)` unverified
      onPage(kitLine(KAKSHYA))
      expect(H.ruleBadgeProblems(ID)).toEqual({ badges: 1, problems: [`the Badge “Unverified: the nodes counted as occupants in ekādhipatya.”, heard “Unverified: nodes occupy”, stands after the tag “rules (3)”: ${WORDS}`] })
      // the River's double transit after a modern author's dashed tag (C102): read as K. N. Rao's aspects unverified
      onPage(kitLine(RIVER))
      expect(H.ruleBadgeProblems(ID)).toEqual({
        badges: 1,
        problems: [`the Badge “Unverified: the double transit of Jupiter and Saturn.”, heard “Unverified: double transit”, stands after a modern author's tag “gocara aspects: K. N. Rao”: ${WORDS}; ${AFTER}`],
      })
      // a wordless Badge whose tag the ladder moved to the title stands after the what box: it fails on its neighbour alone
      onPage(kitLine({ ...KARAKA, tags: KARAKA.tags.slice(1, 2) }))
      expect(H.ruleBadgeProblems(ID)).toEqual({
        badges: 1,
        problems: [`the Badge “the seven-kāraka scheme is unverified”, heard “Unverified”, stands after the what box “Rule · Rank by degrees advanced in sign · Rāhu and Ketu excluded · BPHS 32.3–8”: ${AFTER}`],
      })
    })

    it('the lines the moves leave carry no Badge, and a line not drawn is no reading', () => {
      // S14 and S9 move their Badges off the line, S10 its nodes Badge (C118): the tags that stay are the settings'
      for (const p of [
        { ...STRANDS, tags: STRANDS.tags.slice(1) },
        { ...STRATA, tags: STRATA.tags.slice(0, 2) },
        { ...KAKSHYA, tags: [KAKSHYA.tags[0]!, { text: 'nodes count', kind: 'variant' as const, title: 'Nodes counted: unverified.' }] },
      ]) {
        onPage(kitLine(p))
        expect(H.ruleBadgeProblems(ID)).toEqual({ badges: 0, problems: [] })
      }
      const doc = G['document'] as Record<string, unknown>
      doc['querySelector'] = (): null => null
      expect(H.ruleBadgeProblems(ID)).toBeNull()
    })

    it('auditInstrument fails a Badge that stands for the statement at each width and after the switch away and back, naming the instrument and the width; the Kāraka form passes; a line with no Badge records no such check', async () => {
      const C118 = `no Unverified Badge on the rule line stands for the rule's statement, each heard with no words of its own after the host tag it qualifies (SCOPE C118; 1 Badge`
      const READ = ', read in light 2x, light 1x, dark 2x, dark 1x)'
      onPage(kitLine(STRANDS))
      const old = fakeCtx(world, calls)
      await H.auditInstrument(old, ID, full())
      const problem = `the Badge “A convention, unverified: the strand widths split the BAV at 4 of 8 bindus.”, heard “Unverified: ${nb('BAV split at 4')}”, stands after the what box “Rule · Longitude ↑ · centred on natal Candra · 1 px = 0.84° · BAV width split at 4 · Phaladīpikā 26 (gocara)”: ${WORDS}; ${AFTER}`
      expect(failed(old)).toEqual([...H.AUDIT_WIDTHS.map((w) => `${ID} at ${w}: ${C118}${READ} (${problem})`), `${ID} at 1280 after a switch away and back: ${C118}) (${problem})`])
      // the Kāraka form: a check at each width and after the switch, each passed
      onPage(kitLine(KARAKA))
      const karaka = fakeCtx(world, calls)
      await H.auditInstrument(karaka, ID, full())
      expect(failed(karaka)).toEqual([])
      expect(karaka.checks.filter(([, m]) => m.includes('SCOPE C118'))).toEqual([...H.AUDIT_WIDTHS.map((w) => [true, `${ID} at ${w}: ${C118}${READ}`]), [true, `${ID} at 1280 after a switch away and back: ${C118})`]])
      // no Badge on the line: nothing to check, no check recorded (SCOPE C83; the line's no-Badge note says so)
      onPage(kitLine({ ...STRANDS, tags: STRANDS.tags.slice(1) }))
      const none = fakeCtx(world, calls)
      await H.auditInstrument(none, ID, full())
      expect(failed(none)).toEqual([])
      expect(none.checks.filter(([, m]) => m.includes('SCOPE C118'))).toEqual([])
    })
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
      cold: remount,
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
      cold: remount,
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

  it('presses the scrub keys in turn (`scrubKeys`, e.g. out and back within the range), else the one scrub key', async () => {
    expect(H.scrubKeys({ scrubKeys: ['ArrowRight', 'ArrowLeft'], scrubKey: 'Home' })).toEqual(['ArrowRight', 'ArrowLeft'])
    expect(H.scrubKeys({ scrubKey: 'ArrowRight' })).toEqual(['ArrowRight'])
    expect(H.scrubKeys({ scrubKeys: [] })).toEqual([])
    const ctx = fakeCtx(world, calls)
    const out = await H.perf(ctx, ID, { cold: remount, scrubKeys: ['ArrowRight', 'ArrowRight', 'ArrowLeft'], focus: async () => undefined })
    expect(failed(ctx)).toEqual([])
    const pressed = calls.filter((c) => c.startsWith('page key ')).map((c) => c.slice('page key '.length))
    // 120 presses in each of 3 runs at 2 widths, the keys in turn from the first at each run
    expect(pressed).toHaveLength(2 * 3 * 120)
    expect(pressed.slice(0, 6)).toEqual(['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowLeft'])
    expect(pressed.slice(120, 123)).toEqual(['ArrowRight', 'ArrowRight', 'ArrowLeft'])
    expect(out![1440]!.scrubMs).toBe(3)
    expect(ctx.checks.some(([ok, m]) => ok && m.startsWith(`${ID}: a scrub frame at 1440, the p95 of 120 presses of ArrowRight ×2, ArrowLeft (the median of 3 runs) 3.00 ms`))).toBe(true)
  })

  it('names the scrub keys by their runs, each run once with its count (detail-QA round 2, r2-34: the Yoga list’s 70 keys named one by one)', () => {
    // the Yoga Figures' list: ↓ from its first yoga to its last of 36, then ↑ back (yoga.mjs)
    expect(H.keysSaid([...Array<string>(35).fill('ArrowDown'), ...Array<string>(35).fill('ArrowUp')])).toBe('ArrowDown ×35, ArrowUp ×35')
    expect(H.keysSaid(['ArrowRight', 'ArrowLeft'])).toBe('ArrowRight, ArrowLeft')
    expect(H.keysSaid(['ArrowRight'])).toBe('ArrowRight')
    expect(H.keysSaid(['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowRight'])).toBe('ArrowRight ×2, ArrowLeft, ArrowRight')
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

  it('takes the instrument’s own lower node budget (`nodes`, the Bhāveśa web’s 300): over it fails; a budget over §1.11’s fails and is not used', async () => {
    /** A fake ctx on a drawing of `nodes` nodes. */
    const at = (nodes: number): ReturnType<typeof fakeCtx> => {
      world.entry = entry({ nodes })
      install(world)
      return fakeCtx(world, calls)
    }
    const own = at(301)
    await H.perf(own, ID, { cold: remount, nodes: 300 })
    expect(failed(own)).toEqual([`${ID}: the drawing at 1440 has 301 nodes (≤ 300, its own budget)`, `${ID}: the drawing at 1280 has 301 nodes (≤ 300, its own budget)`])
    expect(own.checks.map(([, m]) => m)).toContain(`${ID}: its own node budget 300 is a count within INSTRUMENTS §1.11's 2500`)
    const within = at(300)
    await H.perf(within, ID, { cold: remount, nodes: 300 })
    expect(failed(within)).toEqual([])
    // a budget over §1.11's is refused, and the drawing is still held to 2,500
    const over = at(2600)
    await H.perf(over, ID, { cold: remount, nodes: 3000 })
    expect(failed(over)).toEqual([
      `${ID}: its own node budget 3000 is a count within INSTRUMENTS §1.11's 2500`,
      `${ID}: the drawing at 1440 has 2600 nodes (≤ 2500)`,
      `${ID}: the drawing at 1280 has 2600 nodes (≤ 2500)`,
    ])
  })

  it('a step that gives no cold mount fails a check and measures nothing', async () => {
    const ctx = fakeCtx(world, calls)
    expect(await H.perf(ctx, ID, {})).toBeNull()
    expect(failed(ctx)).toEqual([`${ID}: T-PERF: the step gives no cold mount (INSTRUMENTS-PORT §4.12)`])
  })

  it('times mounts only: a drawing an <Activity> showed again, or a cold mount that paints nothing new, fails and is left out (review 2: a re-show timed 7.5 ms)', async () => {
    // every other cold mount is a showing of 7 ms; the mounts take 20 ms
    let n = 0
    const ctx = fakeCtx(world, calls)
    const out = await H.perf(ctx, ID, {
      cold: async () => {
        n += 1
        Object.assign(world.entry, { firstPaintSeq: ++paints, firstPaintFrom: n % 2 ? 'show' : 'mount', firstPaintMs: n % 2 ? 7 : 20 })
        return undefined
      },
    })
    expect(failed(ctx)).toEqual([
      `${ID}: each of the 60 cold mounts at 1440 is a new mount, its first paint timed from its first render (30 not: run 1, mount 1: the drawing shown again by an <Activity>, no new mount (7.0 ms); run 1, mount 3: the drawing shown again by an <Activity>, no new mount (7.0 ms); run 1, mount 5: the drawing shown again by an <Activity>, no new mount (7.0 ms))`,
      `${ID}: each of the 60 cold mounts at 1280 is a new mount, its first paint timed from its first render (30 not: run 1, mount 1: the drawing shown again by an <Activity>, no new mount (7.0 ms); run 1, mount 3: the drawing shown again by an <Activity>, no new mount (7.0 ms); run 1, mount 5: the drawing shown again by an <Activity>, no new mount (7.0 ms))`,
    ])
    // the showings are left out of the figure: the mounts' 20 ms
    expect(out![1440]!.firstPaintMs).toBe(20)
    // a cold mount after which nothing paints anew: no figure at all, and said
    const still = fakeCtx(world, calls)
    const none = await H.perf(still, ID, { cold: async () => undefined })
    expect(none![1440]!.firstPaintMs).toBeNull()
    expect(failed(still).map((m) => m.replace(/; load [\d.]+, \d+ processes\)$/, ')'))).toEqual([
      `${ID}: each of the 60 cold mounts at 1440 is a new mount, its first paint timed from its first render (60 not: run 1, mount 1: no new first paint after the cold mount; run 1, mount 2: no new first paint after the cold mount; run 1, mount 3: no new first paint after the cold mount)`,
      `${ID}: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) not measured (no cold mount was a mount) (≤ 50)`,
      `${ID}: each of the 60 cold mounts at 1280 is a new mount, its first paint timed from its first render (60 not: run 1, mount 1: no new first paint after the cold mount; run 1, mount 2: no new first paint after the cold mount; run 1, mount 3: no new first paint after the cold mount)`,
      `${ID}: first paint at 1280, the p95 of 20 cold mounts (the median of 3 runs) not measured (no cold mount was a mount) (≤ 50)`,
    ])
  })

  describe('the view switch with host B busy (R-R)', () => {
    const still: Standing = { marks: [], strokes: [], texts: [] }
    const run = {
      paintMs: 40,
      from: 'mount' as string | null,
      asked: ['Sun path'],
      askedAfter: ['Sun path'],
      pending: [] as string[],
      hits: [] as string[],
      landed: {} as Record<string, number>,
      firstRequestAt: null as number | null,
      shifts: 0,
      shiftSources: [] as string[],
      before: still,
      after: still,
    }
    /** A trial-chart request as `hostBLoad` makes them. */
    const req = (i: number): Record<string, unknown> => ({ input: { name: 'Reference' }, settings: {}, opts: { sensitivity: false, trialOffsetMs: i * 1000 } })
    /**
     * `viewSwitch` on this file's page, whose `computeChart` answers each request by `answer` (a promise; one never
     * settled is a request in flight on host B); `busy` gives the step's busyHostB (none: the step gives none).
     */
    const go = async (busy: (() => Promise<unknown>) | null, answer: (r: Record<string, unknown>) => Promise<unknown> = () => new Promise(() => undefined), extra: Record<string, unknown> = {}, r: typeof run | ((a: { release: boolean }) => typeof run) = run) => {
      const sent: Record<string, unknown>[] = []
      ;(G['window'] as { jyotish: Record<string, unknown> }).jyotish['computeChart'] = (r: Record<string, unknown>): Promise<unknown> => {
        sent.push(r)
        return answer(r)
      }
      const ctx = fakeCtx(world, calls)
      const ev = ctx.page.evaluate
      // `switchRun` (a named page function) answers as the page would (a function of its arguments: a held run's); every
      // other page function runs here
      ctx.page.evaluate = async (fn, arg) => (fn.name === 'switchRun' ? (typeof r === 'function' ? r(arg as { release: boolean }) : r) : ev(fn, arg))
      const out = await H.viewSwitch(ctx, ID, { cold: async () => calls.push('cold'), press: async () => undefined, ...(busy ? { busyHostB: busy } : {}), ...extra })
      return { ctx, sent, out }
    }
    const busyFailures = (ctx: ReturnType<typeof fakeCtx>): string[] => failed(ctx).filter((m) => m.includes('(busy host B) each run cold'))
    /** The busy half's failed timing checks: a p95 taken with host B not busy at some press is no busy-host-B figure. */
    const busyTimings = (ctx: ReturnType<typeof fakeCtx>): string[] => failed(ctx).filter((m) => m.includes('(busy host B), p95'))

    it('makes a run again, counting it nowhere, when the minute turned as its series landed (S18); at most twice, then it fails, named', async () => {
      // the first run's landing moved a mark that shows now, the minute having turned in it (at the epoch's first
      // minute, which the page's clock stands well past)
      const moved: Standing = { marks: ['text 826.94 12.635 middle'], strokes: [], texts: [] }
      let n = 0
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      const { ctx } = await go(async () => [req(1)], undefined, {}, () => (++n === 1 ? { ...run, before: moved, crossed: true, minute: '04:31 UTC', turn: 0 } : run))
      const notes = log.mock.calls.map(([m]) => String(m)).filter((m) => m.includes('made again'))
      log.mockRestore()
      expect(failed(ctx)).toEqual([])
      // 20 runs at each size and mode, and the one made again
      expect(calls.filter((c) => c === 'cache clear')).toHaveLength(2 * 2 * 20 + 1)
      // the attempt made again is a note in the log, the run and its attempt named once (review 2: `made again as the
      // minute turned made again`), and counted in its size and mode's p95 check (review 1: reruns were silent, so a
      // run made again at every attempt read as clean)
      expect(notes).toEqual([`  note ${ID}: at ${H.SWITCH_SIZES[0]!.join(' × ')} (cold) run 1, attempt 1, made again: the page's clock turned to 04:31 UTC as its series landed`])
      const p95s = ctx.checks.map(([, m]) => m).filter((m) => m.includes(': the view switch at '))
      expect(p95s.filter((m) => m.endsWith('; 1 run made again as the minute turned'))).toHaveLength(1)
      expect(p95s.filter((m) => m.includes('made again'))).toHaveLength(1)
      // a minute that turns in every attempt: the third fails, named (its run read no landing clear of the minute)
      calls.length = 0
      const always = await go(async () => [req(1)], undefined, {}, () => ({ ...run, before: moved, crossed: true, minute: '04:31 UTC', turn: 0 }))
      expect(calls.filter((c) => c === 'cache clear')).toHaveLength(2 * 2 * 20 * 3)
      expect(failed(always.ctx)[0]).toContain(
        "(run 1: the page's clock turned a minute in each of its 3 attempts (the last to 04:31 UTC), so its landing was never read clear of the minute; run 1: 1 elements moved as the series landed (text 826.94 12.635 middle)",
      )
    })

    it('begins a run made again only once the page’s clock stands the slack past the turn, so the turn is not read again (review 2: one turn cost two attempts)', async () => {
      // the turn 10 minutes ahead of the page's clock: the run made again never begins, and the wait says so
      let n = 0
      const ahead = Date.now() + 600_000
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      try {
        await expect(go(async () => [req(1)], undefined, {}, () => (++n === 1 ? { ...run, crossed: true, minute: '04:41 UTC', turn: ahead } : run))).rejects.toThrow('page: waitForFunction never held')
      } finally {
        log.mockRestore()
      }
      expect(n).toBe(1)
    })

    it('holds the prefetcher and empties the cache after each cold() and before the press, and lets the prefetcher and every hold go after', async () => {
      const { ctx } = await go(async () => [req(1)])
      expect(failed(ctx)).toEqual([])
      expect(ctx.checks[0]).toEqual([true, `${ID}: the kit's cold-start hooks are on the page (window.__verify.cache: clear, pausePrefetch, hold; window.__verify.prepare; IK.md §13)`])
      const steps = calls.filter((c) => c === 'cold' || c.startsWith('cache') || c.startsWith('prefetch') || c.startsWith('hold'))
      expect(steps.slice(0, 3)).toEqual(['prefetch held', 'cold', 'cache clear'])
      expect(steps.filter((c) => c === 'cache clear')).toHaveLength(2 * 2 * 20)
      expect(steps.slice(-2)).toEqual(['hold let go', 'prefetch let go'])
      // a page without a hook fails a check that names them (SCOPE C59: cache.hold and prepare are required too)
      for (const gone of ['cache', 'prepare']) {
        install(world)
        delete (G['window'] as { __verify: Record<string, unknown> }).__verify[gone]
        const bare = await go(async () => [req(1)])
        expect(failed(bare.ctx)).toContain(`${ID}: the kit's cold-start hooks are on the page (window.__verify.cache: clear, pausePrefetch, hold; window.__verify.prepare; IK.md §13)`)
      }
    })

    it('presets the instrument’s state (`prepare`) after cold() and before the press, in every run; no active tab fails the run', async () => {
      const { ctx } = await go(async () => [req(1)], undefined, { prepare: { segment: 'figure' } })
      expect(failed(ctx)).toEqual([])
      const steps = calls.filter((c) => c === 'cold' || c === 'cache clear' || c.startsWith('prepare'))
      expect(steps.slice(0, 3)).toEqual(['cold', 'cache clear', `prepare ${ID} {"segment":"figure"}`])
      expect(steps.filter((c) => c.startsWith('prepare'))).toHaveLength(2 * 2 * 20)
      world.activeTab = null
      install(world)
      const none = await go(async () => [req(1)], undefined, { prepare: { segment: 'figure' } })
      expect(failed(none.ctx).filter((m) => m.includes('(cold) each run cold'))[0]).toContain(`(run 1: the instrument's state not preset (no chart tab active); run 2:`)
    })

    it('presets the tab’s open keys (`open`) with the state, or alone, in every run (S18: the River’s opt-in rows on at the press)', async () => {
      const rows = { 'river.rows.yogini': true }
      const both = await go(async () => [req(1)], undefined, { prepare: { segment: 'bhava' }, open: rows })
      expect(failed(both.ctx)).toEqual([])
      const steps = calls.filter((c) => c.startsWith('prepare'))
      expect(steps[0]).toBe(`prepare ${ID} {"segment":"bhava"} open {"river.rows.yogini":true}`)
      expect(steps.filter((c) => c.endsWith(' open {"river.rows.yogini":true}'))).toHaveLength(2 * 2 * 20)
      calls.length = 0
      const alone = await go(async () => [req(1)], undefined, { open: rows })
      expect(failed(alone.ctx)).toEqual([])
      expect(calls.filter((c) => c.startsWith('prepare'))[0]).toBe(`prepare ${ID} {} open {"river.rows.yogini":true}`)
    })

    it('presets the tab’s trial offset (`trialOffsetMs`, the hook’s fourth argument) with the open keys, or alone, in every run; none given passes none (S12: the Sandhi ladder’s cold switch off t₀)', async () => {
      const off = await go(async () => [req(1)], undefined, { open: { sandhi: true }, trialOffsetMs: 3_600_000 })
      expect(failed(off.ctx)).toEqual([])
      const steps = calls.filter((c) => c === 'cold' || c === 'cache clear' || c.startsWith('prepare'))
      expect(steps.slice(0, 3)).toEqual(['cold', 'cache clear', `prepare ${ID} {} open {"sandhi":true} trial 3600000`])
      expect(steps.filter((c) => c.endsWith(' trial 3600000'))).toHaveLength(2 * 2 * 20)
      // t₀ itself is a trial offset to preset, not none
      calls.length = 0
      await go(async () => [req(1)], undefined, { trialOffsetMs: 0 })
      expect(calls.filter((c) => c.startsWith('prepare'))[0]).toBe(`prepare ${ID} {} trial 0`)
      calls.length = 0
      await go(async () => [req(1)], undefined, { open: { sandhi: true } })
      expect(calls.filter((c) => c.startsWith('prepare'))[0]).toBe(`prepare ${ID} {} open {"sandhi":true}`)
    })

    it('a run is warm, and fails, where the drawing was shown again, a series was read from an entry asked before the press, or no view request preceded the paint (SCOPE C59)', async () => {
      const at1440 = (o: Partial<typeof run>, extra: Record<string, unknown> = {}): Promise<string[]> =>
        go(async () => [req(1)], undefined, extra, { ...run, ...o }).then(({ ctx }) => failed(ctx).filter((m) => m.includes('1440 × 900 (cold) each run cold')))
      const whyRun1 = (ms: string[]): string | undefined => ms[0]?.split(' (run 1: ')[1]?.split('; run 2: ')[0]
      expect(whyRun1(await at1440({ from: 'show' }))).toBe('warm (the drawing shown again by an <Activity>, no new mount)')
      expect(whyRun1(await at1440({ from: null }))).toBe('warm (a first paint the drawing does not say is a mount)')
      expect(whyRun1(await at1440({ hits: ['Kāraka changes'] }))).toBe('warm (Kāraka changes read from an entry asked before the press)')
      expect(whyRun1(await at1440({ asked: [], askedAfter: ['Sun path'] }))).toBe('warm (no view request preceded the timed paint)')
      // an instrument the step declares reads no engine series: its first mount is the cold switch; a request fails the declaration
      expect(await at1440({ asked: [], askedAfter: [] }, { asks: false })).toEqual([])
      expect(whyRun1(await at1440({ asked: [], askedAfter: ['Sun path'] }, { asks: false }))).toBe('warm (the step says the instrument reads no engine series, yet Sun path asked after the press)')
      // one a series on screen keeps is named, not failed
      world.kept = ['Kāraka changes']
      install(world)
      const kept = await go(async () => [req(1)], undefined, {}, { ...run, hits: ['Kāraka changes'] })
      expect(failed(kept.ctx)).toEqual([])
      expect(kept.ctx.checks).toContainEqual([true, `${ID}: at 1440 × 900 (cold) each run cold, every pending series a named exception that lands within its figure, and nothing moves; read from entries a series on screen keeps: Kāraka changes`])
    })

    it('warmWhy: each reason, in order', () => {
      const r = { from: 'show', hits: ['A', 'B'], asked: [], askedAfter: ['C'] }
      expect(H.warmWhy(r, ['B'])).toEqual(['the drawing shown again by an <Activity>, no new mount', 'A read from an entry asked before the press', 'no view request preceded the timed paint'])
      expect(H.warmWhy(r, ['A', 'B'], false)).toEqual(['the drawing shown again by an <Activity>, no new mount', 'the step says the instrument reads no engine series, yet C asked after the press'])
      expect(H.warmWhy({ from: 'mount', hits: [], asked: ['C'], askedAfter: ['C'] }, [])).toEqual([])
    })

    it('a named exception pending in none of the 20 is run again with its series held until the paint; never pending even so fails, and no waiver is read (SCOPE C59)', async () => {
      const exceptions = { 'kāraka changes': 200 }
      // never pending, held or not
      const never = await go(async () => [req(1)], undefined, { exceptions, neverPending: { 'kāraka changes': 'a waiver no longer read' } })
      expect(failed(never.ctx).filter((m) => m.includes('each named exception'))).toEqual(
        ['1440 × 900 (cold)', '1440 × 900 (busy host B)', '1280 × 900 (cold)', '1280 × 900 (busy host B)'].map(
          (at) =>
            `${ID}: at ${at} each named exception pending at the paint in a cold run, so its landing is timed (kāraka changes in 0 of 20 cold runs, then in 0 of ${H.HELD_RUNS} runs holding its series until the paint): kāraka changes never pending, unmeasured (R-H)`,
        ),
      )
      // a held label no view request asked: the hold held nothing, and the held run fails, saying so
      expect(failed(never.ctx).filter((m) => m.includes('1440 × 900 (cold) each run cold'))[0]).toContain('(held run 1 (kāraka changes): kāraka changes held, but no view request after the press asked it, so the hold held nothing;')
      // HELD_RUNS held runs at each mode and size, each holding the series before the press and letting it go at the paint
      expect(calls.filter((c) => c === 'hold kāraka changes')).toHaveLength(4 * H.HELD_RUNS)
      // pending only when held: measured in the first held run, which is left out of the p95 (40 ms)
      const heldOnly = (a: { release: boolean }): typeof run => (a.release ? { ...run, paintMs: 900, askedAfter: ['Sun path', 'kāraka changes'], pending: ['kāraka changes'], landed: { 'kāraka changes': 150 }, firstRequestAt: 10 } : run)
      const held = await go(async () => [req(1)], undefined, { exceptions }, heldOnly)
      expect(failed(held.ctx)).toEqual([])
      expect(held.ctx.checks).toContainEqual([true, `${ID}: at 1440 × 900 (cold) each named exception pending at the paint in a cold run, so its landing is timed (kāraka changes in 0 of 20 cold runs, then in 1 of 1 runs holding its series until the paint)`])
      expect(held.ctx.checks.some(([ok, m]) => ok && m.startsWith(`${ID}: the view switch at 1440 × 900 (cold), p95 40.0 ms of 20`))).toBe(true)
      // a held run that lands late fails as any run, named as held
      const late = await go(async () => [req(1)], undefined, { exceptions }, (a) => (a.release ? { ...heldOnly(a), landed: { 'kāraka changes': 400 } } : run))
      expect(failed(late.ctx).filter((m) => m.includes('1440 × 900 (cold) each run cold'))[0]).toContain('(held run 1 (kāraka changes): kāraka changes landed 390.0 ms after its first request (> 200))')
      // pending, landing within its figure after its first request: measured, counted, nothing held
      calls.length = 0
      const landed = await go(async () => [req(1)], undefined, { exceptions }, { ...run, pending: ['kāraka changes'], landed: { 'kāraka changes': 150 }, firstRequestAt: 10 })
      expect(failed(landed.ctx)).toEqual([])
      expect(landed.ctx.checks).toContainEqual([true, `${ID}: at 1440 × 900 (cold) each named exception pending at the paint in a cold run, so its landing is timed (kāraka changes in 20 of 20 cold runs)`])
      expect(calls.filter((c) => c.startsWith('hold ') && c !== 'hold let go')).toEqual([])
      // a held run counts only the labels it held: another label pending in it is not said to be held there
      const two = { 'kāraka changes': 200, 'advancement ranges': 200 }
      const both = await go(async () => [req(1)], undefined, { exceptions: two }, (a): typeof run =>
        a.release ? { ...heldOnly(a), pending: ['kāraka changes', 'advancement ranges'], landed: { 'kāraka changes': 150, 'advancement ranges': 150 } } : { ...run, pending: ['advancement ranges'], landed: { 'advancement ranges': 150 }, firstRequestAt: 10 },
      )
      expect(both.ctx.checks).toContainEqual([
        true,
        `${ID}: at 1440 × 900 (cold) each named exception pending at the paint in a cold run, so its landing is timed (kāraka changes in 0 of 20 cold runs, then in 1 of 1 runs holding its series until the paint; advancement ranges in 20 of 20 cold runs)`,
      ])
    })

    it('a warm run times nothing: its paint is no cold figure and its pending series no cold landing; all 20 warm fail the p95 and leave every exception unmeasured (review 1: `(cold), p95 37.8 ms` of 20 warm runs passed)', async () => {
      const exceptions = { 'kāraka changes': 200 }
      const warm = { ...run, from: 'show', pending: ['kāraka changes'], landed: { 'kāraka changes': 150 }, firstRequestAt: 10 }
      const { ctx } = await go(async () => [req(1)], undefined, { exceptions }, (a) => (a.release ? { ...warm, askedAfter: ['Sun path', 'kāraka changes'] } : warm))
      const timing = failed(ctx).filter((m) => m.includes(', p95 '))
      expect(timing).toContain(`${ID}: the view switch at 1440 × 900 (cold), p95 not measured (no cold run) (≤ 150); 20 of 20 runs not cold, so this is no cold figure`)
      expect(timing).toHaveLength(4)
      expect(failed(ctx)).toContain(
        `${ID}: at 1440 × 900 (cold) each named exception pending at the paint in a cold run, so its landing is timed (kāraka changes in 0 of 0 cold runs, then in 0 of ${H.HELD_RUNS} runs holding its series until the paint): kāraka changes never pending, unmeasured (R-H)`,
      )
      // one warm run of 20: the p95 is of the 19 cold ones and fails all the same, naming the warm one
      let n = 0
      const one = await go(async () => [req(1)], undefined, {}, () => (n++ === 0 ? { ...run, from: 'show' } : run))
      expect(failed(one.ctx).filter((m) => m.includes(', p95 '))[0]).toBe(`${ID}: the view switch at 1440 × 900 (cold), p95 40.0 ms of 19 (≤ 150); 1 of 20 runs not cold, so this is no cold figure`)
    })

    it('a press that makes no registry entry within 5 s fails its run, naming it, and times nothing (review 1: the wait had no end)', async () => {
      const { ctx } = await go(async () => [req(1)], undefined, {}, { error: `no registry entry for ${ID} 5 s after the press` } as unknown as typeof run)
      expect(failed(ctx).filter((m) => m.includes('1440 × 900 (cold) each run cold'))[0]).toContain(`(run 1: no registry entry for ${ID} 5 s after the press; run 2:`)
      expect(failed(ctx)).toContain(`${ID}: the view switch at 1440 × 900 (cold), p95 not measured (no cold run) (≤ 150); 20 of 20 runs not cold, so this is no cold figure`)
    })

    it('counts a run once per label: a run that gives a label twice (two areas of one series) is one pending series (IK’s kakṣyā run: `next point in 40 of 20`)', async () => {
      const exceptions = { 'next point': 200 }
      const twice = { ...run, pending: ['next point', 'next point'], landed: { 'next point': 150 }, firstRequestAt: 10 }
      const { ctx } = await go(async () => [req(1)], undefined, { exceptions }, twice)
      expect(failed(ctx)).toEqual([])
      expect(ctx.checks).toContainEqual([true, `${ID}: at 1440 × 900 (cold) each named exception pending at the paint in a cold run, so its landing is timed (next point in 20 of 20 cold runs)`])
      // a label twice that lands late is one failure, not two
      const late = await go(async () => [req(1)], undefined, { exceptions }, { ...twice, landed: { 'next point': 400 } })
      expect((failed(late.ctx).find((m) => m.includes('1440 × 900 (cold) each run cold'))!.match(/run 1: [^;)]*/g) ?? []).length).toBe(1)
    })

    it('names each layout shift’s sources in the failure (IN-sandhi §11: 3 shifts at 1280, untraced)', async () => {
      const { ctx } = await go(async () => [req(1)], undefined, { exceptions: { 'kāraka changes': 200 } }, { ...run, pending: ['kāraka changes'], landed: { 'kāraka changes': 150 }, firstRequestAt: 10, shifts: 1, shiftSources: ['text.kl-lbl 10,20 30×12 → 10,24 30×12'] })
      expect(failed(ctx).filter((m) => m.includes('1440 × 900 (cold) each run cold'))[0]).toContain('(run 1: 1 layout shifts as the series landed (text.kl-lbl 10,20 30×12 → 10,24 30×12);')
    })

    it('is required: a step that gives no busyHostB fails a check that names it', async () => {
      const { ctx } = await go(null)
      expect(failed(ctx)).toEqual([`${ID}: the view switch with another view's prefetch running on engine host B: the step gives no busyHostB (INSTRUMENTS-PORT §4.12)`])
    })

    it('sends the step’s requests to host B (prefetch) each run and times both halves at both sizes while they are in flight', async () => {
      const { ctx, sent, out } = await go(async () => [req(1), req(2), req(3), req(4)])
      expect(failed(ctx)).toEqual([])
      expect(sent).toHaveLength(2 * 20 * 4)
      expect(sent.every((r) => r['prefetch'] === true && (r['opts'] as { sensitivity: boolean }).sensitivity === false)).toBe(true)
      expect(Object.keys(out[1440]!)).toEqual(['cold', 'busy host B'])
      expect(Object.keys(out[1280]!)).toEqual(['cold', 'busy host B'])
      expect(ctx.checks.some(([ok, m]) => ok && m.startsWith(`${ID}: the view switch at 1440 × 900 (busy host B), p95 40.0 ms of 20 (≤ 150), host B busy at each press (4–4 requests in flight)`))).toBe(true)
    })

    it('fails when host B refuses the requests (review 1: `a trial chart needs sensitivity: false`, 640 refusals in a passing run)', async () => {
      const refused = { ok: false, error: { code: 'INVALID_INPUT', message: 'request.opts.trialOffsetMs: a trial chart needs sensitivity: false' } }
      const { ctx } = await go(async () => [{ ...req(1), opts: { sensitivity: true, trialOffsetMs: 1000 } }], async () => refused)
      expect(busyFailures(ctx)).toEqual([
        `${ID}: at 1440 × 900 (busy host B) each run cold, every pending series a named exception that lands within its figure, and nothing moves; host B busy at every key press (run 1: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 2: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 3: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 4: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false))`,
        `${ID}: at 1280 × 900 (busy host B) each run cold, every pending series a named exception that lands within its figure, and nothing moves; host B busy at every key press (run 1: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 2: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 3: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false); run 4: host B refused 1 of 1 requests (INVALID_INPUT: request.opts.trialOffsetMs: a trial chart needs sensitivity: false))`,
      ])
      expect(busyTimings(ctx)).toHaveLength(2)
    })

    it('fails when host B is idle at the key press: no request given, or every one answered before it', async () => {
      const none = await go(async () => undefined)
      expect(busyFailures(none.ctx).map((m) => m.split(' (run 1: ')[1]?.split(';')[0])).toEqual(['host B idle at the key press: busyHostB gave no request to send', 'host B idle at the key press: busyHostB gave no request to send'])
      const quick = await go(async () => [req(1), req(2)], async () => ({ ok: true, value: {} }))
      expect(busyFailures(quick.ctx).map((m) => m.split(' (run 1: ')[1]?.split(';')[0])).toEqual(['host B idle at the key press: all 2 requests answered before it', 'host B idle at the key press: all 2 requests answered before it'])
      // the busy half's p95 (40 ms, within 150) is no busy-host-B figure when host B was idle: its timing check fails
      // too, and says so (a karaka run passed `(busy host B), p95 32.0 ms` with no request sent)
      for (const { ctx } of [none, quick])
        expect(busyTimings(ctx)).toEqual([
          `${ID}: the view switch at 1440 × 900 (busy host B), p95 40.0 ms of 20 (≤ 150); host B not busy at 20 of 20 presses, so this is no busy-host-B figure`,
          `${ID}: the view switch at 1280 × 900 (busy host B), p95 40.0 ms of 20 (≤ 150); host B not busy at 20 of 20 presses, so this is no busy-host-B figure`,
        ])
      // the cold half asks nothing of host B
      expect(failed(quick.ctx).filter((m) => m.includes('(cold)'))).toEqual([])
    })
  })
})

describe('switchRun (T-PERF: one view switch, in the page; review 2: the viewSwitch tests stood in for it)', () => {
  const OWN = ['performance', 'MessageChannel', 'PerformanceObserver'].map((k) => [k, Object.getOwnPropertyDescriptor(G, k)] as const)
  const def = (k: string, v: unknown): void => void Object.defineProperty(G, k, { value: v, configurable: true, writable: true })
  /** The page's clock, which each frame moves 100 ms on, and the frames asked. */
  let t = 0
  let frames = 0
  /** Run at each frame (the instrument registered by the press, say). */
  let onFrame: () => void = () => undefined
  /** The view's registry, and the card on screen: its pending areas by label. */
  let verify: { instruments: Record<string, unknown> } = { instruments: {} }
  let areas: string[] = []
  /** The card's drawing (null: none), its elements as `querySelectorAll('*')` gives them. */
  let drawing: { querySelectorAll: (sel: string) => object[] } | null = null
  beforeEach(() => {
    t = 0
    frames = 0
    onFrame = () => undefined
    verify = { instruments: {} }
    areas = []
    drawing = null
    def('performance', { now: () => t, getEntriesByName: (n: string) => (n === 'inst-switch' ? [{ startTime: 0 }] : []) })
    def('requestAnimationFrame', (cb: () => void) => {
      frames += 1
      t += 100
      onFrame()
      queueMicrotask(cb)
      return frames
    })
    def(
      'MessageChannel',
      class {
        readonly port1: { onmessage: (() => void) | null; close: () => void } = { onmessage: null, close: () => undefined }
        readonly port2 = { postMessage: (): void => queueMicrotask(() => this.port1.onmessage?.()) }
      },
    )
    def(
      'PerformanceObserver',
      class {
        observe(): void {}
        takeRecords(): unknown[] {
          return []
        }
        disconnect(): void {}
      },
    )
    def('window', { __verify: verify })
    // an element's computed paint, as the fake element states it
    def('getComputedStyle', (e: { style: Record<string, string> }) => e.style)
    const card = {
      getClientRects: () => [{}],
      querySelector: () => drawing,
      querySelectorAll: (sel: string) => (sel === '[data-pending]' ? areas.map((l) => ({ getAttribute: (a: string) => (a === 'data-pending' ? l : null), getClientRects: () => [{}] })) : []),
    }
    def('document', { querySelectorAll: (sel: string) => (sel === `[data-inst="${ID}"]` ? [card] : []) })
  })
  afterEach(() => {
    for (const [k, d] of OWN) {
      if (d) Object.defineProperty(G, k, d)
      else delete G[k]
    }
  })
  const go = (): ReturnType<typeof H.switchRun> => H.switchRun({ id: ID, landMs: 0, drawing: 'svg', companion: null, release: false })

  it('waits 5 s of frames for the press’s registry entry, then names why it timed nothing (review 1: the wait had no end)', async () => {
    expect(await go()).toEqual({ error: `no registry entry for ${ID} 5 s after the press` })
    // every frame to 5 s waited, and one past it
    expect([frames, t]).toEqual([51, 5100])
    // an entry the press makes at 4.9 s is waited for, and the run goes on
    t = 0
    frames = 0
    onFrame = () => {
      if (t >= 4900) verify.instruments[ID] = { firstPaintFrom: 'mount' }
    }
    const r = (await go()) as { error?: string; from: string | null }
    expect(r.error).toBeUndefined()
    expect(r.from).toBe('mount')
  })

  it('gives each series pending at the paint once, however many areas it holds (IK’s kakṣyā run: `next point in 40 of 20`)', async () => {
    verify.instruments[ID] = { firstPaintFrom: 'mount' }
    areas = ['next point', 'next point', 'arc']
    const r = (await go()) as { pending: string[] }
    expect(r.pending).toEqual(['next point', 'arc'])
  })

  it('a held run reads its paint once each held series shows pending, at most landMs past the entry; a run that holds nothing as before (SCOPE C141)', async () => {
    // the Expand switch (IN-sandhi §8): the opening card holds `the chart`; the landed chart asks BT1, whose area shows
    // from 300 ms, after the paint a run that holds nothing reads
    const asked = (): void => {
      if (t >= 300) areas = ['changes over the window']
    }
    const run = async (landMs: number, held: string[] | null): Promise<{ pending: string[]; paintMs: number }> => {
      t = 0
      frames = 0
      areas = ['the chart']
      onFrame = asked
      return (await H.switchRun({ id: ID, landMs, drawing: 'svg', companion: null, release: held !== null, ...(held ? { held } : {}) })) as { pending: string[]; paintMs: number }
    }
    verify.instruments[ID] = { firstPaintFrom: 'mount' }
    const plain = await run(1000, null)
    expect(plain.pending).toEqual(['the chart'])
    expect(plain.paintMs).toBeLessThan(300)
    // held, BT1 is pending at the paint the run reads, so its landing is timed (R-H)
    const held = await run(1000, ['changes over the window'])
    expect(held.pending).toEqual(['changes over the window'])
    expect(held.paintMs).toBeGreaterThanOrEqual(300)
    expect(held.paintMs).toBeLessThan(600)
    // a held series that never shows: the paint read at landMs past the entry, as it stands (the run counts it as not
    // pending, and R-H's check fails as before)
    const never = await run(500, ['clock readings'])
    expect(never.pending).toEqual(['changes over the window'])
    expect(never.paintMs).toBeGreaterThanOrEqual(500)
    expect(never.paintMs).toBeLessThan(800)
  })

  /** An element of the drawing: its tag, attributes, box, computed paint (none by default), and whether it lies under `[data-pending]`. */
  const el = (
    tagName: string,
    attrs: Record<string, string>,
    o: { pending?: boolean; box?: { x: number; y: number; width: number; height: number }; style?: Record<string, string> } = {},
  ): object => ({
    tagName,
    getAttribute: (n: string) => attrs[n] ?? null,
    closest: (sel: string) => (o.pending && sel === '[data-pending]' ? {} : null),
    getCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    getBBox: () => o.box ?? { x: 0, y: 0, width: 0, height: 0 },
    style: { stroke: 'none', strokeWidth: '0px', fill: 'none', fillOpacity: '1', opacity: '1', visibility: 'visible', display: 'inline', ...o.style },
  })

  it('reads a straight stroke by its line and the stretch each piece inks, and the series’ areas and the scene’s own pending words by their box, never as marks (C76)', async () => {
    verify.instruments[ID] = { firstPaintFrom: 'mount' }
    areas = ['strands']
    // the Moon staff, one path broken round `strands: computing`; the words and the strands' area, both pending
    drawing = {
      querySelectorAll: () => [
        el('path', { class: 'st-sf st-sf-moon', d: 'M 7 50 L 118.5 50 M 201.5 50 L 466 50' }),
        el('text', { x: '160', y: '53', 'text-anchor': 'middle' }, { pending: true, box: { x: 120, y: 45, width: 80, height: 10 } }),
        el('rect', { class: 'inst-pending', 'data-pending': 'strands' }, { pending: true, box: { x: 0, y: 60, width: 480, height: 40 } }),
        el('text', { x: '7', y: '20' }, { box: { x: 7, y: 12, width: 30, height: 10 } }),
      ],
    }
    const r = (await go()) as { before: Standing; after: Standing; crossed: boolean }
    expect(r.before).toEqual({
      marks: ['text 7.0000 20.0000 start'],
      strokes: [{ id: 'path.st-sf st-sf-moon', key: '1.0000 0.0000 50.00', ux: 1, uy: 0, c: 50, spans: [[7, 118.5], [201.5, 466]], half: 0 }],
      texts: [{ sig: 'text 7.0000 20.0000 start', box: [7, 12, 37, 22] }],
      inks: [],
      // the strands' area apart from the pending words: a hard box, and a knock-out's clearance round the words
      pending: [[0, 60, 480, 100]],
      pendingTexts: [[120, 45, 200, 55]],
    })
  })

  it('reads a text’s anchor and a mark’s box to 1e-4 px, paired within 0.01 px (S18: the minute’s tick moved a now-pinned text 3e-4 px), a stroke’s half width, and each inked circle, rect and leader by the boxes of its ink, a hit target (transparent) by none (SCOPE C109)', async () => {
    verify.instruments[ID] = { firstPaintFrom: 'mount' }
    areas = ['strands']
    const ink = { stroke: 'rgb(0, 0, 0)', strokeWidth: '1px' }
    drawing = {
      querySelectorAll: () => [
        el('text', { x: '759.6851671492', y: '12.6355014026', 'text-anchor': 'middle' }, { box: { x: 750, y: 3, width: 20, height: 12 } }),
        el('line', { class: 'st-inst', x1: '239.54', y1: '100', x2: '239.54', y2: '193.25' }, { style: { stroke: 'rgb(0, 102, 204)', strokeWidth: '1.5px' } }),
        el('path', { class: 'inst-leader', d: 'M 238.75 210 V 218.5' }, { style: ink }),
        el('path', { class: 'inst-leader', d: 'M 200 150 L 210 160 H 230' }, { style: ink, box: { x: 200, y: 150, width: 30, height: 10 } }),
        el('circle', { class: 'st-stn' }, { box: { x: 236.5, y: 247, width: 6, height: 6 }, style: ink }),
        el('rect', { class: 'st-chip' }, { box: { x: 230, y: 260, width: 20, height: 14 }, style: { ...ink, fill: 'rgb(255, 255, 255)' } }),
        el('rect', { class: 'inst-hit' }, { box: { x: 228, y: 238, width: 24, height: 24 }, style: { fill: 'transparent' } }),
      ],
    }
    const r = (await go()) as { before: Standing & { inks: NonNullable<Standing['inks']> } }
    expect(r.before.marks).toEqual([
      'text 759.6852 12.6355 middle',
      'path.inst-leader 200.0000 150.0000 30.0000 10.0000',
      'circle.st-stn 236.5000 247.0000 6.0000 6.0000',
      'rect.st-chip 230.0000 260.0000 20.0000 14.0000',
      'rect.inst-hit 228.0000 238.0000 24.0000 24.0000',
    ])
    expect(r.before.strokes.map((x) => [x.id, x.half])).toEqual([
      ['line.st-inst', 0.75],
      ['path.inst-leader', 0.5],
    ])
    expect(r.before.inks).toEqual([
      { kind: 'leader', sig: 'leader path.inst-leader 238.7500,210.0000,238.7500,218.5000', boxes: [[238.25, 209.5, 239.25, 219]] },
      { kind: 'leader', sig: 'leader path.inst-leader 200.0000,150.0000,210.0000,160.0000 210.0000,160.0000,230.0000,160.0000', boxes: [[199.5, 149.5, 210.5, 160.5], [209.5, 159.5, 230.5, 160.5]] },
      { kind: 'circle', sig: 'circle circle.st-stn 236.5000,247.0000,242.5000,253.0000', boxes: [[236, 246.5, 243, 253.5]] },
      { kind: 'rect', sig: 'rect rect.st-chip 230.0000,260.0000,250.0000,274.0000', boxes: [[229.5, 259.5, 250.5, 274.5]] },
    ])
  })

  it('says when the page’s clock turned a minute between the two readings, or within the slack before the first (S18: the minute tick moved the river’s now pin as a series landed)', async () => {
    verify.instruments[ID] = { firstPaintFrom: 'mount' }
    expect([H.MINUTE_SLACK_MS, H.MINUTE_RERUNS]).toEqual([2000, 2])
    for (const [first, second, crossed] of [
      [30_000, 31_000, false],
      [59_000, 60_500, true],
      [60_500, 61_000, true],
      [62_500, 63_000, false],
      // a clock that stands still turns no minute, even one frozen on the minute (review 2: kakṣyā's Date frozen on
      // 12:00:00.000 read as turned in every run, 40 runs made again of 20)
      [60_000, 60_000, false],
      [61_000, 61_000, false],
    ] as const) {
      areas = ['strands']
      const now = vi.spyOn(Date, 'now')
      now.mockReturnValueOnce(first).mockReturnValueOnce(second)
      const r = (await H.switchRun({ id: ID, landMs: 0, drawing: 'svg', companion: null, release: false, slackMs: 2000 })) as { crossed: boolean; minute: string | null; turn: number | null }
      now.mockRestore()
      expect(r.crossed, `${first} to ${second}`).toBe(crossed)
      // the minute the page's clock read last, which a run made again names (review 1: reruns went unlogged), and its
      // boundary, which the run made again waits the slack past
      expect(r.minute).toBe(second < 60_000 ? '00:00 UTC' : '00:01 UTC')
      expect(r.turn).toBe(second < 60_000 ? 0 : 60_000)
    }
    // no series pending: nothing read twice, no minute to turn
    areas = []
    expect(((await go()) as { crossed: boolean }).crossed).toBe(false)
  })
})

describe('nothing moves as a series lands: standsWhereItStood (SCOPE C61, C76)', () => {
  // a horizontal stroke (unit vector 1,0 on the line y = 0) inking x 10 to x 90 in one piece, or in the pieces given
  const line = (lo: number, hi: number, key = '0,1:50', c = 0) => ({ id: 'line.kl-axis', key, ux: 1, uy: 0, c, spans: [[lo, hi]] as [number, number][] })
  const pieces = (...spans: [number, number][]) => ({ id: 'line.st-yr', key: '1,0:0', ux: 1, uy: 0, c: 0, spans })
  /** A text at `box`, with the signature `switchRun` reads it by (`text x y anchor`). */
  const text = (box: number[]): { sig: string; box: number[] } => ({ sig: `text ${box[0]} ${box[3]} start`, box })
  /** The drawing as read: its strokes and texts, each text's signature among its marks with the `marks` given. */
  const drawn = (strokes: Standing['strokes'], texts: Standing['texts'] = [], marks: string[] = []): Standing => ({ marks: [...marks, ...texts.map((t) => t.sig)], strokes, texts })

  it('lineThroughBox: the range along the line inside the box grown by `grow`; null where the line misses it', () => {
    // the horizontal line y = 5 (unit vector 1,0; offset 5), the vertical x = 10 (unit vector 0,1; offset −10)
    expect(H.lineThroughBox({ ux: 1, uy: 0, c: 5 }, [8, 0, 12, 10])).toEqual([8, 12])
    expect(H.lineThroughBox({ ux: 1, uy: 0, c: 5 }, [8, 0, 12, 10], 2.5)).toEqual([5.5, 14.5])
    expect(H.lineThroughBox({ ux: 1, uy: 0, c: 12 }, [8, 0, 12, 10], 1.5)).toBeNull()
    expect(H.lineThroughBox({ ux: 1, uy: 0, c: 12 }, [8, 0, 12, 10], 2.5)).toEqual([5.5, 14.5])
    expect(H.lineThroughBox({ ux: 0, uy: 1, c: -10 }, [8, 0, 12, 10])).toEqual([0, 10])
    // the diagonal y = x (unit vector √½,√½; offset 0) through the box 0,0 to 4,4: t from 0 to 4√2
    const r = H.lineThroughBox({ ux: Math.SQRT1_2, uy: Math.SQRT1_2, c: 0 }, [0, 0, 4, 4])!
    expect(r[0]).toBeCloseTo(0, 12)
    expect(r[1]).toBeCloseTo(4 * Math.SQRT2, 12)
  })

  it('inked merges the pieces of a line where they meet or overlap (within 0.01 px); inkedOnlyIn gives what one set inks and the other does not', () => {
    expect(H.inked([[60, 90], [10, 40], [39.995, 50], [70, 80]])).toEqual([[10, 50], [60, 90]])
    expect(H.inkedOnlyIn([[10, 90]], [[10, 38.5], [51.5, 90]])).toEqual([[38.5, 51.5]])
    expect(H.inkedOnlyIn([[10, 38.5], [51.5, 90]], [[10, 90]])).toEqual([])
    // a difference of 0.01 px or less is none
    expect(H.inkedOnlyIn([[10, 90]], [[10.005, 89.995]])).toEqual([])
    expect(H.inkedOnlyIn([[10, 90]], [])).toEqual([[10, 90]])
  })

  it('a stroke stands where it stood when drawn in other ink pieces with the same line and ends, never counted by its pieces', () => {
    const before: Standing = { marks: ['text 10,20'], strokes: [line(10, 90)], texts: [] }
    expect(H.standsWhereItStood(before, { marks: ['text 10,20'], strokes: [line(10, 90)], texts: [] })).toEqual([])
    // its ends within 0.01 px
    expect(H.standsWhereItStood(before, { marks: ['text 10,20'], strokes: [line(10.005, 89.995)], texts: [] })).toEqual([])
    // the same stretch drawn by two elements, or one path of two pieces that meet
    expect(H.standsWhereItStood(before, { marks: ['text 10,20'], strokes: [line(10, 50), line(50, 90)], texts: [] })).toEqual([])
  })

  it('an end trimmed back where its trimmed part lies within the texts that landed (2.5 px clear, gaps under 4 px) stands; trimmed to no text, grown, or off its line, it moved', () => {
    expect([H.KNOCKOUT_PX, H.PIECE_MIN_PX]).toEqual([2.5, 4])
    const before: Standing = { marks: [], strokes: [line(10, 90)], texts: [] }
    const gone = (from: number, to: number) => [`line.kl-axis on 0,1:50, ${from.toFixed(2)}–${to.toFixed(2)} no longer inked`]
    // a label landed at x 80–88 on the line: the stroke stops 1.5 px (a tick's knock-out) or 2.5 px (the probe's) short
    const label = text([80, -6, 88, 6])
    expect(H.standsWhereItStood(before, drawn([line(10, 78.5)], [label]))).toEqual([])
    expect(H.standsWhereItStood(before, drawn([line(10, 77.5)], [label]))).toEqual([])
    // a piece shorter than 4 px left before the label is not drawn: the end stops 2.5 px farther in
    expect(H.standsWhereItStood(before, drawn([line(10, 75)], [label]))).toEqual([])
    // two labels with a 1 px piece between their knock-outs, both trimmed off; the low end too
    expect(H.standsWhereItStood(before, drawn([line(10, 57.5)], [text([60, -6, 70, 6]), text([76, -6, 88, 6])]))).toEqual([])
    expect(H.standsWhereItStood(before, drawn([line(22.5, 90)], [text([8, -6, 20, 6])]))).toEqual([])
    // the same end trimmed with no text there
    expect(H.standsWhereItStood(before, drawn([line(10, 78.5)]))).toEqual(gone(78.5, 90))
    // trimmed by less than a dropped piece with no text there at all: a knock-out is round a text, or it is a move
    expect(H.standsWhereItStood(before, drawn([line(10, 88)]))).toEqual(gone(88, 90))
    // trimmed farther than the knock-out and a dropped piece reach: 70 to 77.5 is 7.5 px of stroke gone with no text on it
    expect(H.standsWhereItStood(before, drawn([line(10, 70)], [label]))).toEqual(gone(70, 90))
    // a text beside the line, not on it
    expect(H.standsWhereItStood(before, drawn([line(10, 78.5)], [text([80, 6, 88, 18])]))).toEqual(gone(78.5, 90))
    // grown past an end
    expect(H.standsWhereItStood(before, drawn([line(10, 95)], [label]))).toEqual(['line.kl-axis on 0,1:50, 90.00–95.00 inked anew'])
    // another line, 2 px off
    expect(H.standsWhereItStood(before, drawn([line(10, 90, '0,1:52', 2)]))).toEqual(gone(10, 90))
  })

  it('a mark, an ink and a line that drift 0.01 px or less stand wherever a rounding edge falls, and a text that drifts so never landed; past 0.01 px, or turned, they moved (residue-77, dashas-35: a 6e-4 px drift across 12.635 read as moved)', () => {
    expect([H.STAND_TOL_PX, H.LINE_DIR_TOL]).toEqual([0.01, 1e-4])
    // the same words, every number within 0.01 px of its own; a multiset, paired first fit
    const sig = (y: number) => `text 826.9400 ${y.toFixed(4)} middle`
    expect(H.pairWithin([sig(12.6347)], [sig(12.6353)])).toEqual({ gone: [], left: [] })
    expect(H.pairWithin([sig(12.6347)], [sig(12.6467)])).toEqual({ gone: [sig(12.6347)], left: [sig(12.6467)] })
    expect(H.pairWithin([sig(12.6347)], ['text 826.9400 12.6347 start'])).toEqual({ gone: [sig(12.6347)], left: ['text 826.9400 12.6347 start'] })
    const box = 'rect.st-chip 230.0000 260.0000 20.0000 14.0000'
    expect(H.pairWithin([box, box], ['rect.st-chip 230.0040 260.0000 20.0000 14.0000'])).toEqual({ gone: [box], left: [] })
    // a text on the line y 12.6347 that drifts to 12.6353 with its line: both stand, and the text, never landed,
    // forgives no ink lost under it
    const at = (y: number) => ({ sig: sig(y), box: [816.94, y - 6, 836.94, y + 6] })
    const axis = (y: number, ...spans: [number, number][]) => ({ id: 'line.kl-axis', key: `1.0000 0.0000 ${y.toFixed(2)}`, ux: 1, uy: 0, c: y, spans })
    const before: Standing = { marks: [at(12.6347).sig], strokes: [axis(12.6347, [800, 860])], texts: [at(12.6347)] }
    expect(H.standsWhereItStood(before, drawn([axis(12.6353, [800, 860])], [at(12.6353)]))).toEqual([])
    expect(H.standsWhereItStood(before, drawn([axis(12.6353, [800, 814.44], [839.44, 860])], [at(12.6353)]))).toEqual(['line.kl-axis on 1.0000 0.0000 12.63, 814.44–839.44 no longer inked'])
    // past 0.01 px: the text moved, and the line with it
    expect(H.standsWhereItStood(before, drawn([axis(12.6467, [800, 860])], [at(12.6467)]))).toEqual([sig(12.6347), 'line.kl-axis on 1.0000 0.0000 12.63, 800.00–860.00 no longer inked'])
    // a line turned 1e-3 rad about its start is another line
    const turned = { ...axis(12.6347, [800, 860]), ux: Math.cos(1e-3), uy: Math.sin(1e-3) }
    expect(H.standsWhereItStood(before, drawn([turned], [at(12.6347)]))).toEqual(['line.kl-axis on 1.0000 0.0000 12.63, 800.00–860.00 no longer inked'])
    // a circle that stood throughout, drifting 6e-4 px across 40.005: it stands, and forgives no ink lost under it
    const ring = (x: number) => ({ kind: 'circle', sig: `circle circle.st-stn ${x.toFixed(4)},47.0000,${(x + 6).toFixed(4)},53.0000`, boxes: [[x - 0.5, 46.5, x + 6.5, 53.5]] })
    const mark = (x: number) => `circle.st-stn ${x.toFixed(4)} 47.0000 6.0000 6.0000`
    const y50 = (...spans: [number, number][]) => ({ id: 'line.st-yr', key: '1.0000 0.0000 50.00', ux: 1, uy: 0, c: 50, spans, half: 0 })
    const stood: Standing = { marks: [mark(40.0047)], strokes: [y50([10, 90])], texts: [], inks: [ring(40.0047)] }
    expect(H.standsWhereItStood(stood, { marks: [mark(40.0053)], strokes: [y50([10, 90])], texts: [], inks: [ring(40.0053)] })).toEqual([])
    expect(H.standsWhereItStood(stood, { marks: [mark(40.0053)], strokes: [y50([10, 38.5], [48.5, 90])], texts: [], inks: [ring(40.0053)] })).toEqual(['line.st-yr on 1.0000 0.0000 50.00, 38.50–48.50 no longer inked'])
  })

  it('only a text that landed forgives ink lost under it: a label that stood throughout, before and after, forgives none (review 1: an end moved back under a still label read as standing)', () => {
    const gone = (from: number, to: number) => [`line.kl-axis on 0,1:50, ${from.toFixed(2)}–${to.toFixed(2)} no longer inked`]
    // the axis 10–90 with a label at 80–88 standing on it before the landing; after it, the end moved back under the label
    const still = text([80, -6, 88, 6])
    const before: Standing = { marks: [still.sig], strokes: [line(10, 90)], texts: [still] }
    expect(H.standsWhereItStood(before, drawn([line(10, 78.5)], [still]))).toEqual(gone(78.5, 90))
    // the review's case: a stroke 0–100 under a caption at 40–60 that never moved, its middle no longer inked
    const caption = text([40, 0, 60, 10])
    const axis = (spans: [number, number][]) => ({ id: 'line.kl-axis', key: '0,1:50', ux: 1, uy: 0, c: 5, spans })
    expect(H.standsWhereItStood({ marks: [caption.sig], strokes: [axis([[0, 100]])], texts: [caption] }, drawn([axis([[0, 40], [60, 100]])], [caption]))).toEqual(gone(40, 60))
    // two texts of one signature before and three after: one of the three landed, and forgives the ink lost under it
    const twin = text([80, -6, 88, 6])
    const twice: Standing = { marks: [twin.sig, twin.sig], strokes: [line(10, 90)], texts: [twin, twin] }
    expect(H.standsWhereItStood(twice, drawn([line(10, 78.5)], [twin, twin, twin]))).toEqual([])
    expect(H.standsWhereItStood(twice, drawn([line(10, 78.5)], [twin, twin]))).toEqual(gone(78.5, 90))
  })

  it('a stroke broken about the leaders, circles and chips that landed stands, within their ink-to-ink clearance and its own half width; one that stood throughout, one off the line, or a rect round no text that landed forgives nothing (SCOPE C109; S14: the instant line about a station letter, its leader and circle, and a BAV chip)', () => {
    expect([H.LEADER_CLEAR_PX, H.MARK_CLEAR_PX]).toEqual([2, 1])
    // the strands' instant line at x 239.54 (1.5 px wide: half 0.75), down the plot from 100 to 300
    const inst = (...spans: [number, number][]) => ({ id: 'line.st-inst', key: '0.0000 1.0000 -239.54', ux: 0, uy: 1, c: -239.54, spans, half: 0.75 })
    const said = (...xs: string[]) => [`line.st-inst on 0.0000 1.0000 -239.54, ${xs.join(', ')} no longer inked`]
    // a station letter lands at 235–243 × 195–207 with its leader beside the line (x 238.8, 210 to 218.5, 1 px: its ink
    // 0.5 px each way) and its circle (r 3 about 239.54, 250, stroked 1 px); a BAV chip (230–250 × 260–274, a 1 px
    // border) lands round its digits
    const letter = { sig: 'text 239.00 205.00 middle', box: [235, 195, 243, 207] }
    const digits = { sig: 'text 240.00 271.00 middle', box: [234, 262, 246, 272] }
    const leader = { kind: 'leader', sig: 'leader path.inst-leader 238.80,210.00,238.80,218.50', boxes: [[238.3, 209.5, 239.3, 219]] }
    const circle = { kind: 'circle', sig: 'circle circle.st-stn 236.54,247.00,242.54,253.00', boxes: [[236.04, 246.5, 243.04, 253.5]] }
    const chip = { kind: 'rect', sig: 'rect rect.st-chip 230.00,260.00,250.00,274.00', boxes: [[229.5, 259.5, 250.5, 274.5]] }
    // the line as IN-strands §4 breaks it, ink to ink: 1 px from the letter, 2 px from the leader, 1 px from the circle and
    // the chip, each with the line's own half width; the 2.5 px piece between the circle and the chip a stub, undrawn
    const broken = inst([100, 193.25], [221.75, 244.75], [276.25, 300])
    const before: Standing = { marks: [], strokes: [inst([100, 300])], texts: [], inks: [] }
    const after = (inks: Standing['inks'], texts = [letter, digits]): Standing => ({ ...drawn([broken], texts), inks })
    expect(H.standsWhereItStood(before, after([leader, circle, chip]))).toEqual([])
    // the leader and the circle stood before the landing too: they forgive nothing, as a still label does
    expect(H.standsWhereItStood({ ...before, inks: [leader, circle] }, after([leader, circle, chip]))).toEqual(said('193.25–221.75', '244.75–276.25'))
    // a leader that landed 4 px off the line is not what the line was broken about
    const off = { ...leader, sig: 'leader path.inst-leader 235.00,210.00,235.00,218.50', boxes: [[234.5, 209.5, 235.5, 219]] }
    expect(H.standsWhereItStood(before, after([off, circle, chip]))).toEqual(said('193.25–221.75'))
    // a rect is a chip only round a text that landed: the digits stood throughout, and the rect forgives nothing
    const still = { ...before, marks: [digits.sig], texts: [digits] }
    expect(H.standsWhereItStood(still, after([leader, circle, chip]))).toEqual(said('244.75–276.25'))
    // the line's own half width counts: a leader whose ink stands 2.74 px from the line's centre is within 2 px of the
    // instant's ink (half 0.75), and forgives; a hairline (half 0) is 2.74 px from it, outside its clearance, and the
    // circle's and the chip's clearances, 0.75 px narrower each, leave a 4 px piece between them
    const wide = { ...leader, sig: 'leader path.inst-leader 236.30,210.00,236.30,218.50', boxes: [[235.8, 209.5, 236.8, 219]] }
    expect(H.standsWhereItStood(before, after([wide, circle, chip]))).toEqual([])
    const hair = (...spans: [number, number][]) => ({ ...inst(...spans), half: 0 })
    expect(H.standsWhereItStood({ ...before, strokes: [hair([100, 300])] }, { ...after([wide, circle, chip]), strokes: [hair([100, 193.25], [221.75, 244.75], [276.25, 300])] })).toEqual(
      said('193.25–221.75', '244.75–276.25'),
    )
  })

  it('furniture broken anew about labels that land, in more pieces or other elements, is compared by its line (C76: the strands’ year rules, S14)', () => {
    // a year rule from 7 to 466, then three labels land on it and it is drawn as three elements about them
    const before: Standing = { marks: [], strokes: [pieces([7, 466])], texts: [] }
    const labels = [text([100, -5, 140, 5]), text([300, -5, 330, 5])]
    const broken = drawn([pieces([7, 98.5]), pieces([141.5, 298.5]), pieces([331.5, 466])], labels)
    // the old comparison, element by element, named it moved (S14-w3-b2fix1: the year rules and the Moon staff)
    expect(H.standsWhereItStood(before, broken)).toEqual([])
    // the same pieces as one path's subpaths
    expect(H.standsWhereItStood(before, { ...broken, strokes: [pieces([7, 98.5], [141.5, 298.5], [331.5, 466])] })).toEqual([])
    // a stretch gone between the labels with no text on it is a move, whatever the elements
    expect(H.standsWhereItStood(before, { ...broken, strokes: [pieces([7, 98.5]), pieces([141.5, 250]), pieces([331.5, 466])] })).toEqual(['line.st-yr on 1,0:0, 250.00–331.50 no longer inked'])
    // a stroke of another class on the same line is another stroke
    expect(H.standsWhereItStood(before, { ...broken, strokes: [{ ...pieces([7, 466]), id: 'line.st-tick' }] })).toEqual(['line.st-yr on 1,0:0, 7.00–466.00 no longer inked'])
  })

  it('a stretch inked anew where the scene’s own pending words stood (they carry data-pending) is their landing, no move; anywhere else it moved (C76: `strands: computing` on the Moon staff)', () => {
    // the Moon staff broken round `strands: computing` (x 120–200) before the strands land; whole after
    const words = [120, -5, 200, 5]
    const before: Standing = { marks: [], strokes: [pieces([7, 118.5], [201.5, 466])], texts: [], pendingTexts: [words] }
    expect(H.standsWhereItStood(before, { marks: [], strokes: [pieces([7, 466])], texts: [] })).toEqual([])
    // the same gap with no pending words in it: the stroke grew
    expect(H.standsWhereItStood({ ...before, pendingTexts: [] }, { marks: [], strokes: [pieces([7, 466])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 118.50–201.50 inked anew'])
    // pending words beside the line say nothing of it
    expect(H.standsWhereItStood({ ...before, pendingTexts: [[120, 10, 200, 20]] }, { marks: [], strokes: [pieces([7, 466])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 118.50–201.50 inked anew'])
    // the words' clearance is a knock-out's, never an area's: the same box as a series' area forgives the gap's
    // clearance on neither side
    expect(H.standsWhereItStood({ ...before, pendingTexts: [], pending: [words] }, { marks: [], strokes: [pieces([7, 466])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 118.50–201.50 inked anew'])
    // the words' box forgives no stretch of ink lost there: a stroke gone where they stood is no landing of theirs
    expect(H.standsWhereItStood({ ...before, strokes: [pieces([7, 466])] }, { marks: [], strokes: [pieces([7, 118.5], [201.5, 466])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 118.50–201.50 no longer inked'])
  })

  it('a stretch inked anew inside a series’ area is the series landing in it, no move; past the area it moved (IK.md §11: nothing is drawn in the area until it lands; the kāraka changes’ axis)', () => {
    // the plot's axis (x 7–300, y 0) and, on the same line, the Changes column's axis drawn at the foot of its area
    // (x 1003–1075, y −200 to 4) as the changes land
    const area = [1003, -200, 1075, 4]
    const before: Standing = { marks: [], strokes: [pieces([7, 300])], texts: [], pending: [area] }
    expect(H.standsWhereItStood(before, { marks: [], strokes: [pieces([7, 300], [1003, 1075])], texts: [] })).toEqual([])
    // no area there: the axis grew
    expect(H.standsWhereItStood({ ...before, pending: [] }, { marks: [], strokes: [pieces([7, 300], [1003, 1075])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 1003.00–1075.00 inked anew'])
    // inked past the area's end: moved
    expect(H.standsWhereItStood(before, { marks: [], strokes: [pieces([7, 300], [1003, 1100])], texts: [] })).toEqual(['line.st-yr on 1,0:0, 1003.00–1100.00 inked anew'])
  })

  it('a series’ area is a hard box: ink anew to its edge and 0.01 px past it stands; 3 px past either end, or a hair, has moved (review 1: a knock-out’s 2.5 px and a 4 px gap forgave 6 px past the area)', () => {
    expect(H.STAND_TOL_PX).toBe(0.01)
    const area = [1003, -200, 1075, 4]
    const before: Standing = { marks: [], strokes: [pieces([7, 300])], texts: [], pending: [area] }
    const after = (lo: number, hi: number): Standing => ({ marks: [], strokes: [pieces([7, 300], [lo, hi])], texts: [] })
    const grew = (lo: number, hi: number) => [`line.st-yr on 1,0:0, ${lo.toFixed(2)}–${hi.toFixed(2)} inked anew`]
    expect(H.standsWhereItStood(before, after(1003, 1075.01))).toEqual([])
    expect(H.standsWhereItStood(before, after(1002.99, 1075))).toEqual([])
    expect(H.standsWhereItStood(before, after(1003, 1078))).toEqual(grew(1003, 1078))
    expect(H.standsWhereItStood(before, after(1000, 1075))).toEqual(grew(1000, 1075))
    expect(H.standsWhereItStood(before, after(1003, 1075.05))).toEqual(grew(1003, 1075.05))
    // two areas side by side on the line cover it together; a gap between them is not theirs
    expect(H.standsWhereItStood({ ...before, pending: [[1003, -200, 1040, 4], [1040, -200, 1075, 4]] }, after(1003, 1075))).toEqual([])
    expect(H.standsWhereItStood({ ...before, pending: [[1003, -200, 1038, 4], [1040, -200, 1075, 4]] }, after(1003, 1075))).toEqual(grew(1003, 1075))
  })

  it('a mark that is not a straight stroke is counted by its signature: one gone is named, one more after is not a move', () => {
    expect(H.standsWhereItStood({ marks: ['circle 4,4 2×2', 'circle 4,4 2×2'], strokes: [], texts: [] }, { marks: ['circle 4,4 2×2'], strokes: [], texts: [] })).toEqual(['circle 4,4 2×2'])
    expect(H.standsWhereItStood({ marks: ['circle 4,4 2×2'], strokes: [], texts: [] }, { marks: ['circle 4,4 2×2', 'text 9,9'], strokes: [], texts: [] })).toEqual([])
  })
})

describe('freshTab (SCOPE C59: a view an <Activity> keeps is remounted by closing its chart tab and opening it again)', () => {
  /**
   * The page: its saved charts and open tabs; `panels`, the `.tab-panel`s after the open (id, and whether it has a box);
   * `openChart`, the app's hook (`window.__verify.openChart`; null: none), which logs its call.
   */
  function tabPage(
    saved: string[],
    tabs: string[],
    log: string[],
    o: { panels?: { id: string; shown: boolean }[]; openChart?: ((n: string, s: string, u?: string, us?: Record<string, string>) => Promise<string | null>) | null } = {},
  ): Record<string, unknown> {
    const panels = (o.panels ?? []).map((p) => ({ id: p.id, getClientRects: () => (p.shown ? [{}] : []) }))
    const strip = {
      getByRole: (_r: string, o?: { name: RegExp }) => {
        const mine = o ? tabs.filter((t) => o.name.test(t)) : tabs
        return {
          count: async () => mine.length,
          first: () => ({ count: async () => mine.length, focus: async () => log.push(`focus ${mine[0]}`) }),
        }
      },
    }
    return {
      // the page's globals while a page function runs: the saved charts, and a focused element the helper blurs
      evaluate: async (fn: (a: unknown) => unknown, arg: unknown) => {
        const prior = ['window', 'document', 'HTMLElement'].map((k) => [k, Object.getOwnPropertyDescriptor(G, k)] as const)
        class El {
          blur(): void {
            log.push('blurred')
          }
        }
        const def = (k: string, v: unknown): void => {
          Object.defineProperty(G, k, { value: v, configurable: true, writable: true })
        }
        const openChart = o.openChart === undefined ? null : o.openChart
        def('window', { jyotish: { listCharts: async () => ({ ok: true, value: saved.map((name) => ({ name })) }) }, __verify: openChart ? { openChart } : {} })
        def('document', {
          activeElement: new El(),
          querySelectorAll: (sel: string) => (sel === '.tab-panel' ? panels : []),
          getElementById: (id: string) => panels.find((p) => p.id === id) ?? null,
        })
        def('HTMLElement', El)
        try {
          return await fn(arg)
        } finally {
          for (const [k, d] of prior) if (d) Object.defineProperty(G, k, d)
          else delete G[k]
        }
      },
      getByRole: () => strip,
      keyboard: { press: async (k: string) => log.push(`press ${k}`) },
      waitForFunction: async () => log.push('tab closed'),
      locator: (sel: string) => ({ first: () => ({ waitFor: async () => log.push(`wait ${sel}`) }), waitFor: async () => log.push(`wait ${sel}`) }),
      mouse: { move: async () => log.push('mouse parked') },
    }
  }

  it('a chart that is not saved cannot be opened again: it throws, naming the chart, and closes nothing', async () => {
    const log: string[] = []
    const ctx = { page: tabPage([], ['Reference chart'], log), palette: async () => log.push('palette') }
    await expect(H.freshTab(ctx as never, 'Reference chart')).rejects.toThrow('freshTab: no saved chart is named Reference chart, so its tab cannot be opened again')
    expect(log).toEqual([])
  })

  it('closes the chart’s open tab with Delete, opens it again from the palette, and waits for its header and panel', async () => {
    const log: string[] = []
    const ctx = { page: tabPage(['Reference chart'], ['Reference chart', 'Other'], log), palette: async (q: string, pick: string) => log.push(`palette ${q} ${pick}`) }
    await H.freshTab(ctx as never, 'Reference chart')
    expect(log.slice(0, 4)).toEqual(['focus Reference chart', 'press Delete', 'tab closed', 'palette Reference chart Reference chart'])
    expect(log.slice(4)).toEqual(['wait .chart-header .chart-name', 'wait .tab-panel:visible', 'mouse parked', 'blurred'])
  })

  describe('the section option (SCOPE C81: a card the Overview hosts mounts afresh when the Overview is opened)', () => {
    const hook = (log: string[], why: string | null = null) => async (n: string, s: string) => {
      log.push(`openChart ${n} ${s}`)
      return why
    }
    it('opens the chart on the view named through the app’s hook, not the palette, and checks the tab shows that view alone, no Overview panel in it', async () => {
      const log: string[] = []
      const page = tabPage(['Reference chart'], ['Reference chart'], log, { openChart: hook(log), panels: [{ id: 'tab-1-panel-overview', shown: false }, { id: 'tab-9-panel-vargas', shown: true }] })
      const ctx = { page, palette: async () => log.push('palette') }
      await H.freshTab(ctx as never, 'Reference chart', { section: 'vargas' })
      expect(log).toEqual(['focus Reference chart', 'press Delete', 'tab closed', 'openChart Reference chart vargas', 'wait .chart-header .chart-name', 'wait .tab-panel:visible', 'mouse parked', 'blurred'])
    })
    it('throws on a view the app has not, naming the app’s words, and on an app with no hook', async () => {
      const log: string[] = []
      const no = 'no view is named varga (overview, vargas, dashas, transits, strength, yogas, jaimini, panchanga)'
      const ctx = { page: tabPage(['Reference chart'], [], log, { openChart: hook(log, no) }), palette: async () => log.push('palette') }
      await expect(H.freshTab(ctx as never, 'Reference chart', { section: 'varga' })).rejects.toThrow(`freshTab: Reference chart not opened on the view varga: ${no}`)
      const none = { page: tabPage(['Reference chart'], [], log, { openChart: null }), palette: async () => log.push('palette') }
      await expect(H.freshTab(none as never, 'Reference chart', { section: 'vargas' })).rejects.toThrow('freshTab: Reference chart not opened on the view vargas: the app has no window.__verify.openChart (kit/audit registerOpenHook)')
      await expect(H.freshTab(none as never, 'Reference chart', { section: '' })).rejects.toThrow('freshTab: the section option names no view ("")')
      expect(log).not.toContain('palette')
    })
    it('throws where the new tab shows another view, or holds an Overview panel beside the view named (its first mount would not be the press of 1)', async () => {
      const log: string[] = []
      const other = { page: tabPage(['Reference chart'], [], log, { openChart: hook(log), panels: [{ id: 'tab-9-panel-overview', shown: true }] }), palette: async () => undefined }
      await expect(H.freshTab(other as never, 'Reference chart', { section: 'vargas' })).rejects.toThrow('freshTab: Reference chart opened, but its tab does not show the view vargas alone (panels shown: tab-9-panel-overview; an Overview panel is mounted in it)')
      const both = { page: tabPage(['Reference chart'], [], log, { openChart: hook(log), panels: [{ id: 'tab-9-panel-overview', shown: false }, { id: 'tab-9-panel-vargas', shown: true }] }), palette: async () => undefined }
      await expect(H.freshTab(both as never, 'Reference chart', { section: 'vargas' })).rejects.toThrow('freshTab: Reference chart opened, but its tab does not show the view vargas alone (panels shown: tab-9-panel-vargas; an Overview panel is mounted in it)')
    })
    it('with a sub-view (S16: Strength · Gati) passes it to the app’s hook; refuses it without its section, and where the hook takes no sub-view, before any tab is closed', async () => {
      const log: string[] = []
      const three = async (n: string, s: string, u?: string): Promise<string | null> => {
        log.push(`openChart ${n} ${s} ${u}`)
        return null
      }
      const ctx = { page: tabPage(['Reference chart'], ['Reference chart'], log, { openChart: three, panels: [{ id: 'tab-9-panel-strength', shown: true }] }), palette: async () => log.push('palette') }
      await H.freshTab(ctx as never, 'Reference chart', { section: 'strength', sub: 'gati' })
      expect(log.slice(0, 4)).toEqual(['focus Reference chart', 'press Delete', 'tab closed', 'openChart Reference chart strength gati'])
      // the hook's refusal of the sub-view named
      const refused = async (_n: string, _s: string, u?: string): Promise<string | null> => `no sub-view ${u} of strength`
      const no = { page: tabPage(['Reference chart'], [], log, { openChart: refused }), palette: async () => undefined }
      await expect(H.freshTab(no as never, 'Reference chart', { section: 'strength', sub: 'gatti' })).rejects.toThrow('freshTab: Reference chart not opened on the view strength · gatti: no sub-view gatti of strength')
      // a hook of two parameters would open Strength on its default sub-view: refused, the open tab left open
      const before: string[] = []
      const two = { page: tabPage(['Reference chart'], ['Reference chart'], before, { openChart: hook(before) }), palette: async () => undefined }
      await expect(H.freshTab(two as never, 'Reference chart', { section: 'strength', sub: 'gati' })).rejects.toThrow(
        "freshTab: Reference chart not opened on strength · gati: the app's window.__verify.openChart takes no sub-view (2 parameters; kit/audit OpenHook)",
      )
      expect(before).toEqual([])
      await expect(H.freshTab(two as never, 'Reference chart', { sub: 'gati' })).rejects.toThrow('freshTab: the sub-view gati is opened only with the section it is of')
      await expect(H.freshTab(two as never, 'Reference chart', { section: 'strength', sub: '' })).rejects.toThrow('freshTab: the sub option names no sub-view ("")')
    })
    it('an app with no hook closes nothing: the chart’s open tab is left open (review 1: the hook was looked for after Delete)', async () => {
      const log: string[] = []
      const none = { page: tabPage(['Reference chart'], ['Reference chart'], log, { openChart: null }), palette: async () => log.push('palette') }
      await expect(H.freshTab(none as never, 'Reference chart', { section: 'overview' })).rejects.toThrow('freshTab: Reference chart not opened on the view overview: the app has no window.__verify.openChart (kit/audit registerOpenHook)')
      expect(log).toEqual([])
    })
    it('presets another view’s sub-view (S16 key 5: Strength opened from the Overview on its Gati sub-view) through the hook’s fourth argument; the preset view is not mounted by the open', async () => {
      const log: string[] = []
      const four = async (n: string, s: string, u?: string, us?: Record<string, string>): Promise<string | null> => {
        log.push(`openChart ${n} ${s} ${u} ${JSON.stringify(us)}`)
        return null
      }
      const ctx = { page: tabPage(['Reference chart'], ['Reference chart'], log, { openChart: four, panels: [{ id: 'tab-9-panel-overview', shown: true }] }), palette: async () => log.push('palette') }
      await H.freshTab(ctx as never, 'Reference chart', { section: 'overview', subs: { strength: 'gati' } })
      expect(log.slice(0, 4)).toEqual(['focus Reference chart', 'press Delete', 'tab closed', 'openChart Reference chart overview undefined {"strength":"gati"}'])
      // the preset view's panel mounted by the open: its first show would not be the press the step times
      const mounted = { page: tabPage(['Reference chart'], [], log, { openChart: four, panels: [{ id: 'tab-9-panel-overview', shown: true }, { id: 'tab-9-panel-strength', shown: false }] }), palette: async () => undefined }
      await expect(H.freshTab(mounted as never, 'Reference chart', { section: 'overview', subs: { strength: 'gati' } })).rejects.toThrow(
        'freshTab: Reference chart opened, but its tab does not show the view overview alone (panels shown: tab-9-panel-overview; the panel of strength, whose sub-view was preset, is mounted in it)',
      )
      // the hook's refusal named with the presets
      const refused = async (_n: string, _s: string, _u?: string, us?: Record<string, string>): Promise<string | null> => `no sub-view ${us?.['strength']} of strength`
      const no = { page: tabPage(['Reference chart'], [], log, { openChart: refused }), palette: async () => undefined }
      await expect(H.freshTab(no as never, 'Reference chart', { section: 'overview', subs: { strength: 'gatti' } })).rejects.toThrow('freshTab: Reference chart not opened on the view overview with {"strength":"gatti"} preset: no sub-view gatti of strength')
    })
    it('refuses presets the hook cannot take, or that name nothing, before any tab is closed', async () => {
      const log: string[] = []
      const three = async (n: string, s: string, u?: string): Promise<string | null> => {
        log.push(`openChart ${n} ${s} ${u}`)
        return null
      }
      const page = (): Record<string, unknown> => tabPage(['Reference chart'], ['Reference chart'], log, { openChart: three })
      // a hook of three parameters would open the Overview and drop the preset: Strength would open on its default
      await expect(H.freshTab({ page: page() } as never, 'Reference chart', { section: 'overview', subs: { strength: 'gati' } })).rejects.toThrow(
        `freshTab: Reference chart not opened with {"strength":"gati"} preset: the app's window.__verify.openChart takes no presets of other views' sub-views (3 parameters; kit/audit OpenHook)`,
      )
      await expect(H.freshTab({ page: page() } as never, 'Reference chart', { section: 'overview', subs: {} })).rejects.toThrow('freshTab: the subs option maps no view to a sub-view ({})')
      await expect(H.freshTab({ page: page() } as never, 'Reference chart', { section: 'overview', subs: { strength: '' } })).rejects.toThrow('freshTab: the subs option maps no view to a sub-view ({"strength":""})')
      await expect(H.freshTab({ page: page() } as never, 'Reference chart', { subs: { strength: 'gati' } })).rejects.toThrow('freshTab: the sub-views {"strength":"gati"} are preset only in a tab opened on a section')
      await expect(H.freshTab({ page: page() } as never, 'Reference chart', { section: 'strength', subs: { strength: 'gati' } })).rejects.toThrow(
        'freshTab: strength is the view the tab opens on: its sub-view is the sub option, not a preset ({"strength":"gati"})',
      )
      expect(log).toEqual([])
    })
  })
})

// ---------------------------------------------------------------------------------------------- T-IDLE

describe('prefetchLanded (S14’s request of wave 3: a fixed 6 s before the Strands’ first pan)', () => {
  /**
   * `prefetchLanded` under fake timers, the kit's count of prefetches queued or running `count(ms)` at `ms` after the
   * wait began (null: the page has no such hook); gives the ctx, what it returned and how long it waited.
   */
  async function run(count: ((ms: number) => number) | null): Promise<{ ctx: ReturnType<typeof fakeCtx>; landed: boolean; ms: number; reads: number[] }> {
    const ctx = fakeCtx(world, calls)
    const cache = (G['window'] as { __verify: { cache: Record<string, unknown> } }).__verify.cache
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 14, 9, 0, 0) })
    const t0 = Date.now()
    const reads: number[] = []
    if (count) {
      cache['prefetching'] = () => {
        const n = count(Date.now() - t0)
        reads.push(n)
        return n
      }
    } else delete cache['prefetching']
    ctx.page.waitForTimeout = async (ms) => void vi.advanceTimersByTime(ms)
    try {
      const landed = await H.prefetchLanded(ctx, 'the first pan')
      return { ctx, landed, ms: Date.now() - t0, reads }
    } finally {
      vi.useRealTimers()
    }
  }

  it('waits for the count to stand at 0 longer than the prefetch driver may come late, read every 100 ms, at most 30 s', () => {
    const late = Number(/const IDLE_LATE_MS = (\d+)/.exec(readFileSync('src/renderer/src/instruments/kit/cache.ts', 'utf8'))?.[1])
    expect(late).toBe(1000)
    expect(H.PREFETCH_QUIET_MS).toBeGreaterThan(late)
    expect([H.PREFETCH_QUIET_MS, H.PREFETCH_LAND_MS, H.PREFETCH_POLL_MS]).toEqual([1500, 30_000, 100])
  })

  it('a queue of three that lands passes once it has stood empty for 1.5 s, the most seen named', async () => {
    const r = await run((ms) => (ms < 400 ? 3 : ms < 800 ? 1 : 0))
    expect(r.landed).toBe(true)
    expect(r.ms).toBe(2300)
    expect(failed(r.ctx)).toEqual([])
    expect(r.ctx.checks).toEqual([[true, 'the first pan: the prefetch landed (none queued or running for 1.5 s; at most 3)']])
  })

  it('a prefetch the driver schedules late (none queued at first) is waited for, not taken as landed', async () => {
    const r = await run((ms) => (ms < 900 ? 0 : ms < 2000 ? 2 : 0))
    expect(r.landed).toBe(true)
    expect(r.ms).toBe(3500)
    expect(r.reads).toContain(2)
    expect(r.ctx.checks).toEqual([[true, 'the first pan: the prefetch landed (none queued or running for 1.5 s; at most 2)']])
  })

  it('a queue never empty (C101’s gate shut: host B never started) fails after 30 s, as does a page without the hook', async () => {
    const held = await run(() => 1)
    expect(held.landed).toBe(false)
    expect(held.ms).toBe(30_000)
    expect(failed(held.ctx)).toEqual(['the first pan: the prefetch landed (1 queued or running after 30 s; at most 1)'])
    const none = await run(null)
    expect(none.landed).toBe(false)
    expect(none.ms).toBe(0)
    expect(failed(none.ctx)).toEqual(['the first pan: the prefetch landed (the page has no window.__verify.cache.prefetching (kit/audit CacheHook))'])
  })
})

describe('idle (T-IDLE)', () => {
  /**
   * `idle` on this file's page, under fake timers (its 3 s watch runs at once): the card found, no pending series, no
   * mutation and no animation; `during` runs once the watch has begun (at the first wait), as the instrument would
   * draw meanwhile. The card's captures are `shots` in turn (by default the one picture, so two screenshots equal), the
   * card the page finds is `card`, its Copy as text's `data-state` stays `copy` (by default at rest), and the shots
   * folder is `dir`.
   */
  async function runIdle(during: () => void, o: { shots?: readonly string[]; card?: object; dir?: string; mutations?: readonly object[]; clock?: number; copy?: string } = {}): Promise<ReturnType<typeof fakeCtx>> {
    const ctx = Object.assign(fakeCtx(world, calls), { SHOTS: o.dir ?? '' })
    const doc = G['document'] as Record<string, unknown>
    const copy = { getAttribute: (a: string) => (a === 'data-state' ? (o.copy ?? 'idle') : null) }
    doc['querySelector'] = (sel: string): unknown => (sel.endsWith('[data-pending]') ? null : sel.endsWith(' as text"]') ? copy : (o.card ?? {}))
    doc['getAnimations'] = (): unknown[] => []
    // the observer reports `o.mutations` once the watch has begun
    let report: ((l: readonly object[]) => void) | null = null
    Object.defineProperty(G, 'MutationObserver', {
      configurable: true,
      writable: true,
      value: class {
        constructor(cb: (l: readonly object[]) => void) {
          report = cb
        }
        observe(): void {}
        disconnect(): void {}
      },
    })
    const page = ctx.page as Page & { mouse: { move: () => Promise<void> } }
    page.mouse = { move: async () => undefined }
    const shots = o.shots ?? ['the card']
    let shot = 0
    viewport(page, () => Buffer.from(shots[Math.min(shot++, shots.length - 1)]!))
    let watching = false
    page.waitForTimeout = async () => {
      if (!watching) {
        during()
        if (o.mutations) report?.(o.mutations)
      }
      watching = true
    }
    vi.useFakeTimers({ now: o.clock ?? Date.UTC(2026, 11, 12, 20, 4, 10) })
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

  it('waits for Copy as text at rest before its watch (S10: a press’s 1.2 s is a redraw); a button never at rest fails, named by its state', async () => {
    expect(H.COPY_REST_MS).toBe(5000)
    const ctx = await runIdle(() => undefined, { copy: 'copied' })
    expect(failed(ctx)).toEqual([`${ID}: Copy as text at rest before the idle watch (data-state copied after 5 s)`])
  })

  it('keeps its watch clear of the app’s minute tick: begun 2 to 40 s into a minute, after the audits of what the tick redrew', async () => {
    expect(H.IDLE_IN_MINUTE_MS).toEqual([2_000, 40_000])
    for (const [s, wait] of [[10, 0], [2.5, 0], [39, 0], [0.5, 1.5], [41, 21], [59.9, 2.1]] as const) {
      let began = 0
      const from = Date.UTC(2026, 11, 12, 20, 4, 0) + s * 1000
      const ctx = await runIdle(() => (began = Date.now()), { clock: from })
      expect(failed(ctx)).toEqual([])
      // the watch begins once the wait is over and the audits after it (a few of the fake page's frames) are done
      const late = began - from - wait * 1000
      expect(late, `${s} s into the minute`).toBeGreaterThanOrEqual(0)
      expect(late, `${s} s into the minute`).toBeLessThan(250)
      if (wait > 0) expect((from + wait * 1000) % 60_000).toBeCloseTo(2_000, 6)
    }
  })

  it('names each mutation: the element by tag and classes (a text’s parent), what changed on it, and how often', async () => {
    const el = (localName: string, cls: string) => ({ nodeType: 1, localName, getAttribute: () => cls })
    const label = el('text', 'sy-lbl  inst-g')
    const text = { nodeType: 3, nodeName: '#text', parentElement: label }
    const now = el('g', 'sy-now')
    const ctx = await runIdle(() => undefined, {
      mutations: [
        { type: 'characterData', target: text },
        { type: 'attributes', attributeName: 'transform', target: now },
        { type: 'characterData', target: text },
        { type: 'childList', target: now },
      ],
    })
    expect(failed(ctx)).toEqual([`${ID}: idle for 3 s (4 mutations, 0 frames: text.sy-lbl.inst-g characterData ×2, g.sy-now transform ×1, g.sy-now childList ×1)`])
  })

  /** Decodes a capture by its text, as the page would (`pixelDifference`): 4 × 2 px, `B` with its pixel (2, 1) set. */
  function decodeBy(): () => void {
    const pixels = (name: string): Uint8ClampedArray => {
      const d = new Uint8ClampedArray(4 * 2 * 4)
      if (name === 'B') d[(1 * 4 + 2) * 4] = 255
      return d
    }
    Object.defineProperty(G, 'createImageBitmap', { configurable: true, writable: true, value: async (b: Blob) => ({ width: 4, height: 2, name: await b.text() }) })
    Object.defineProperty(G, 'OffscreenCanvas', {
      configurable: true,
      writable: true,
      value: class {
        getContext(): unknown {
          let name = ''
          return { drawImage: (bmp: { name: string }) => (name = bmp.name), getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: pixels(name) }) }
        }
      },
    })
    return () => {
      delete G['createImageBitmap']
      delete G['OffscreenCanvas']
    }
  }
  /** The card of the capture tests: 2 × 1 CSS px at (100.25, 50) (2 capture px each), a text in its right half. */
  const el = (localName: string, cls: string | null, left: number, width: number) => ({
    localName,
    getAttribute: () => cls,
    getBoundingClientRect: () => ({ left, right: left + width, top: 50, bottom: 51, width, height: 1 }),
  })
  const card = { getBoundingClientRect: () => ({ left: 100.25, top: 50, width: 2, height: 1 }), querySelectorAll: () => [el('rect', 'inst-fr', 100, 2), el('text', 'inst-lbl  inst-g', 101, 1), el('g', null, 103, 1)] }
  /** C25's diagnostics of these captures in this file's page (no CDP session: the layer tree is not read). */
  const FACTS = 'C25: DPR 2; the capture at 100.25, 50 (device fraction 0.5, 0); the card at 100.25, 50 (device fraction 0.5, 0); the drawing at 100.25, 50 (device fraction 0.5, 0); the layer tree not read (no CDP session)'

  it('a capture that never settles fails though the two agree (SCOPE C25): its last two said, written, and C25’s diagnostics named', async () => {
    const undo = decodeBy()
    const dir = mkdtempSync(join(tmpdir(), 'ik-idle-'))
    try {
      // the first settles (A, A); the second flickers B, A for 6 more and ends on A, the first's picture
      const ctx = await runIdle(() => undefined, { shots: ['A', 'A', 'A', 'B', 'A', 'B', 'A', 'B', 'A'], card, dir })
      const files = readdirSync(dir).sort()
      expect(files.map((f) => f.replace(/^\d+-/, ''))).toEqual(['demo-idle-a.png', 'demo-idle-b-before.png', 'demo-idle-b.png'])
      expect(failed(ctx)).toEqual([
        `${ID}: the card's captures (a, b) settle (two captures in a row byte-identical, SCOPE C25): b never settled, its last two: 1 pixel differs by up to 255 within 1.0–1.5 × 0.5–1.0 px of the capture, over text.inst-lbl.inst-g, rect.inst-fr; written ${files.join(', ')}; ${FACTS}`,
      ])
    } finally {
      undo()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('two screenshots that differ: the check says where and over what, and the captures (an unsettled one’s previous too) are written and named', async () => {
    const undo = decodeBy()
    const dir = mkdtempSync(join(tmpdir(), 'ik-idle-'))
    try {
      // the first capture settles at once (A, A); 500 ms on, the second never repeats in 6 more (B, C, B, …)
      const ctx = await runIdle(() => undefined, { shots: ['A', 'A', 'B', 'C', 'B', 'C', 'B', 'C', 'B'], card, dir })
      const files = readdirSync(dir).sort()
      expect(files.map((f) => f.replace(/^\d+-/, ''))).toEqual(['demo-idle-a.png', 'demo-idle-b-before.png', 'demo-idle-b.png'])
      expect(files.map((f) => readFileSync(join(dir, f), 'utf8'))).toEqual(['A', 'C', 'B'])
      const written = `written ${files[0]}, ${files[1]}, ${files[2]}`
      expect(failed(ctx)).toEqual([
        `${ID}: the card's captures (a, b) settle (two captures in a row byte-identical, SCOPE C25): b never settled, its last two: 1 pixel differs by up to 255 within 1.0–1.5 × 0.5–1.0 px of the capture, over text.inst-lbl.inst-g, rect.inst-fr; ${written}; ${FACTS}`,
        `${ID}: two screenshots of the card 500 ms apart are byte-identical (1 pixel differs by up to 255 within 1.0–1.5 × 0.5–1.0 px of the capture, over text.inst-lbl.inst-g, rect.inst-fr; settled: true, false; ${written}; ${FACTS})`,
      ])
    } finally {
      undo()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// ---------------------------------------------------------------------------------------------- T-STATE

/** A page element for `noonTexts` (runs in the page): text runs, attributes, a clone, `.class` queries, removal. */
class Node_ {
  parent: Node_ | null = null
  constructor(
    readonly tagName: string,
    readonly attrs: Record<string, string> = {},
    public kids: (Node_ | string)[] = [],
  ) {
    for (const k of kids) if (k instanceof Node_) k.parent = this
  }
  readonly nodeType = 1
  get childNodes(): ({ nodeType: number; textContent: string } | Node_)[] {
    return this.kids.map((k) => (typeof k === 'string' ? { nodeType: 3, textContent: k } : k))
  }
  get children(): Node_[] {
    return this.kids.filter((k): k is Node_ => k instanceof Node_)
  }
  get classList(): string[] {
    return (this.attrs['class'] ?? '').split(' ').filter(Boolean)
  }
  get textContent(): string {
    return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join('')
  }
  getAttribute(n: string): string | null {
    return this.attrs[n] ?? null
  }
  /** A rendered box, unless the element is `hidden`. */
  getClientRects(): unknown[] {
    return 'hidden' in this.attrs ? [] : [1]
  }
  cloneNode(): Node_ {
    return new Node_(this.tagName, { ...this.attrs }, this.kids.map((k) => (typeof k === 'string' ? k : k.cloneNode())))
  }
  querySelectorAll(sel: string): Node_[] {
    const out: Node_[] = []
    const walk = (n: Node_): void => {
      for (const k of n.children) {
        if (k.classList.includes(sel.slice(1))) out.push(k)
        walk(k)
      }
    }
    walk(this)
    return out
  }
  remove(): void {
    if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this)
  }
}

describe('noNoonValues (T-STATE, R-K)', () => {
  // the entry's scan: the Moon's working-moment value 22°10′ is forbidden
  const marked = (): Node_ =>
    new Node_('DD', { class: 'kv' }, ['Mo ', new Node_('SPAN', { class: 'vy', title: 'The birth time is unknown' }, ['Cn 22°10′', new Node_('SPAN', { class: 'visually-hidden sr-text' }, [`, ${'varies with birth time'}`])])])
  const scopes: Record<string, Node_[]> = {
    '.marked': [marked()],
    // the varies class with no varies words in it is not the shared mark
    '.bare-vy': [new Node_('DIV', { class: 'inspector' }, [new Node_('SPAN', { class: 'vy' }, ['Cn 22°10′'])])],
    '.hit': [new Node_('svg', { class: 'inst-svg' }, [new Node_('rect', { class: 'inst-hit', 'data-hit': 'Mo', 'aria-label': 'Moon at 22°10′' })])],
  }
  const withScopes = (): void => {
    const doc = G['document'] as Record<string, unknown>
    doc['querySelectorAll'] = (sel: string): Node_[] => scopes[sel] ?? []
  }

  it('the varies words are the shared mark’s (planetFacts VARIES_SR)', () => {
    expect(VARIES_SR).toBe(`, ${H.VARIES_WORDS}`)
  })

  it('a value inside the shared varies mark is left out; a bare value, or one with the class and no words, is found and named', () => {
    withScopes()
    const out = H.noonTexts([['.marked', '.bare-vy', '.hit'], H.VARIES_WORDS])
    expect(out.map((t) => t.where)).toEqual(['.marked [0]', '.bare-vy [0]', '.hit [0]'])
    expect(out[0]!.text).not.toContain('22°10′')
    expect(out[0]!.text).toContain('Mo')
    expect(out[1]!.parts).toContainEqual({ path: 'div.inspector > span.vy', text: 'Cn 22°10′' })
    // a hit target's label is read (a screen reader speaks it)
    expect(out[2]!.parts).toContainEqual({ path: 'svg.inst-svg > rect.inst-hit[data-hit="Mo"]', text: 'Moon at 22°10′' })
  })

  it('each finding names its scope and the innermost element that writes it; the marked value passes', async () => {
    withScopes()
    const ctx = fakeCtx(world, calls)
    await H.noNoonValues(ctx, ID, ['.marked', '.bare-vy', '.hit'])
    expect(failed(ctx)).toEqual([
      `${ID}: no single noon value of a moving graha or a lagna in “.marked”, “.bare-vy”, “.hit” and Copy as text (Mo D°MM′ in sign 22°10′ in .bare-vy [0] div.inspector > span.vy; Mo D°MM′ in sign 22°10′ in .hit [0] svg.inst-svg > rect.inst-hit[data-hit="Mo"])`,
    ])
    const clean = fakeCtx(world, calls)
    await H.noNoonValues(clean, ID, ['.marked'])
    expect(failed(clean)).toEqual([])
    // the check names the scopes scanned, as given, and no other (review 1: the river's said “its companion” and scanned none)
    expect(clean.checks).toContainEqual([true, `${ID}: no single noon value of a moving graha or a lagna in “.marked” and Copy as text`])
  })

  it('a date the birth time moves (review 2: the River’s period starts printed as known): bare it fails, named; marked, or as its range, it passes; with none registered, no check', async () => {
    // Venus's mahādaśā starts 2011-08 to 2011-12 over the seed's span; its working start prints 2011-12, the range's
    // own end, so the range is removed whole before the scan
    world.entry.noon!.instants = [{ what: 'Ve mahādaśā start', text: '2011-12', range: '2011-08 – 2011-12', rangeSaid: 'between 2011-08 and 2011-12' }]
    scopes['.date-bare'] = [new Node_('svg', { class: 'inst-svg' }, [new Node_('text', { class: 'inst-lane-date' }, ['2011-12'])])]
    // the SVG text in the shared mark: its class and its title's varies words (the host draws the dotted rule)
    scopes['.date-marked'] = [new Node_('svg', { class: 'inst-svg' }, [new Node_('text', { class: 'inst-lane-date vy' }, ['2011-12', new Node_('title', {}, ['Ve mahādaśā from 2011-12, varies with birth time: between 2011-08 and 2011-12'])])])]
    scopes['.date-range'] = [new Node_('DIV', { class: 'tree' }, ['Ve 2011-08 – 2011-12'])]
    withScopes()
    const dates = (c: ReturnType<typeof fakeCtx>): [boolean, string][] => c.checks.filter(([, m]) => m.includes('dates the birth time moves'))
    const bare = fakeCtx(world, calls)
    await H.noNoonValues(bare, ID, ['.date-bare', '.date-marked', '.date-range'])
    expect(dates(bare)).toEqual([
      [false, `${ID}: none of the 1 dates the birth time moves stands as known (each its range, or marked varies) in “.date-bare”, “.date-marked”, “.date-range” and Copy as text (Ve mahādaśā start 2011-12 in .date-bare [0] svg.inst-svg > text.inst-lane-date)`],
    ])
    // spoken with the mark, or as its range, in Copy as text
    world.clipboard = 'Venus mahādaśā from 2011-12, varies with birth time\nAntardaśā between 2011-08 and 2011-12'
    const ok = fakeCtx(world, calls)
    await H.noNoonValues(ok, ID, ['.date-marked', '.date-range'])
    expect(dates(ok)).toEqual([[true, `${ID}: none of the 1 dates the birth time moves stands as known (each its range, or marked varies) in “.date-marked”, “.date-range” and Copy as text`]])
    // spoken bare in Copy as text
    world.clipboard = 'Venus mahādaśā from 2011-12'
    const said = fakeCtx(world, calls)
    await H.noNoonValues(said, ID, ['.date-marked'])
    expect(dates(said)[0]![1]).toMatch(/\(Ve mahādaśā start 2011-12 in Copy as text\)$/)
    world.entry.noon!.instants = []
    const none = fakeCtx(world, calls)
    await H.noNoonValues(none, ID, ['.date-bare'])
    expect(dates(none)).toEqual([])
  })

  it('a host that prints dates the birth time moves (`instants: true`) fails a scan that registers none, so they go unscanned (review 1: the River printed its period starts as known, its scan empty); registered, it passes', async () => {
    withScopes()
    world.entry.noon!.instants = []
    const bare = fakeCtx(world, calls)
    await H.noNoonValues(bare, ID, ['.marked'], { instants: true })
    expect(failed(bare)).toEqual([`${ID}: the noon scan registers the dates the birth time moves, which its host prints (0 registered)`])
    // the pass's name carried into the check
    const deva = fakeCtx(world, calls)
    await H.noNoonValues(deva, ID, ['.marked'], { instants: true, where: 'under Devanagari numerals' })
    expect(failed(deva)).toEqual([`${ID}: the noon scan registers the dates the birth time moves, which its host prints under Devanagari numerals (0 registered)`])
    world.entry.noon!.instants = [{ what: 'Ve mahādaśā start', text: '2011-12', range: '2011-08 – 2011-12', rangeSaid: 'between 2011-08 and 2011-12' }]
    const ok = fakeCtx(world, calls)
    await H.noNoonValues(ok, ID, ['.marked'], { instants: true })
    expect(failed(ok)).toEqual([])
    expect(ok.checks).toContainEqual([true, `${ID}: the noon scan registers the dates the birth time moves, which its host prints (1 registered)`])
  })

  it('a scope that finds no shown element fails, named, never reads as scanned and clean (review 2: a mistyped selector passed)', async () => {
    scopes['.gone'] = [new Node_('DIV', { class: 'gone', hidden: '' }, ['Mo Cn 22°10′'])]
    withScopes()
    const ctx = fakeCtx(world, calls)
    await H.noNoonValues(ctx, ID, ['.marked', '.absent', '.gone'])
    expect(failed(ctx)).toEqual([`${ID}: each scope of the noon scan finds a shown element (“.marked” 1, “.absent” 0, “.gone” 0)`, expect.stringMatching(/^demo: no single noon value .* \(Mo D°MM′ in sign 22°10′ in \.gone \[0\] div\.gone\)$/)])
    const ok = fakeCtx(world, calls)
    await H.noNoonValues(ok, ID, ['.marked'])
    expect(ok.checks).toContainEqual([true, `${ID}: each scope of the noon scan finds a shown element (“.marked” 1)`])
  })

  it('a press of Copy as text that wrote nothing fails the copy check and the scan goes on without it, never a TypeError (review 2)', async () => {
    withScopes()
    const ctx = fakeCtx(world, calls)
    // the button takes the click and the page writes nothing
    const locate = ctx.page.locator
    ctx.page.locator = (sel) => (sel.endsWith(' as text"]') ? { ...locate(sel), click: async () => undefined } : locate(sel))
    await H.noNoonValues(ctx, ID, ['.marked'])
    expect(failed(ctx)).toEqual([`${ID}: Copy as text reached copied for the noon scan (idle)`])
    expect(ctx.checks).toContainEqual([true, `${ID}: no single noon value of a moving graha or a lagna in “.marked” and no Copy as text (the press wrote none)`])
  })

  it('instantTexts: a value of the instant in the noon scan’s six position forms, as planetFacts writes them, in every angle rule and both numeral systems (SCOPE C166)', () => {
    const forms: [string, (x: number, f: AngleFmt) => string][] = [
      ['D°MM′ in sign', (x, f) => angleText(x, f, { unit: 'dm', kind: 'inSign' })],
      ['D°MM′SS″ in sign', (x, f) => angleText(x, f, { kind: 'inSign' })],
      ['words in sign', (x, f) => angleSpoken(x, f, { unit: 'dm', kind: 'inSign' })],
      ['D°MM′', (x, f) => angleText(x, f, { unit: 'dm', kind: 'lon' })],
      ['D°MM′SS″', (x, f) => angleText(x, f, { kind: 'lon' })],
      ['words', (x, f) => angleSpoken(x, f, { unit: 'dm', kind: 'lon' })],
    ]
    const rules: AngleFmt[] = (['latin', 'devanagari'] as const).flatMap((numerals): AngleFmt[] => [
      { rounding: 'truncate', decimals: 0, numerals },
      { rounding: 'truncate', decimals: 1, numerals },
      { rounding: 'truncate', decimals: 2, numerals },
      { rounding: 'round-sec-keep-sign', decimals: 0, numerals },
    ])
    // the collision's two values, the ends of a sign (a half second kept in its sign under rounding), 0°, one second,
    // and longitudes outside 0–360°
    const lons = [122.737, 212.7417, 0, 1 / 3600, 1 + 0.5 / 3600, 29.99999, 30 - 0.4 / 3600, 87.123456, 359.99999, 365.25, -10.5]
    for (const f of rules)
      for (const lon of lons) {
        const want = new Map<string, string[]>()
        for (const [form, text] of forms) {
          const t = text(lon, f)
          want.set(t, [...(want.get(t) ?? []), `Ju ${form}`])
        }
        expect(H.instantTexts([{ what: 'Ju', lon }], f), `${lon} under ${JSON.stringify(f)}`).toEqual(want)
      }
    // the collision itself: the instant's Jupiter prints the noon Lagna's minute in its sign, in figures and in words
    const ju = H.instantTexts([{ what: 'Ju', lon: 122.737 }], TRUNCATED)
    expect([ju.get('2°44′'), ju.get('2 degrees 44 minutes')]).toEqual([['Ju D°MM′ in sign'], ['Ju words in sign']])
  })

  describe('a match that is also a value of the page’s instant is set aside (SCOPE C166)', () => {
    // detail-QA round 2, r2-9, on 2026-12-18: the unknown-time Chennai 1987-08-23's noon Lagna is 212.7417° (Sc
    // 2°44.50′, at 12:00 IST), and the Transit companion's Jupiter at the instant Le 2°44.22′ (122.7370°), so its cell
    // `Le 2°44′` and its words `2 degrees 44 minutes` read as the noon Lagna in its sign
    const NOON_LAGNA = 212.7417
    const NOW_JU = 120 + 2 + 44.22 / 60
    const ROW = 'table.gt.compact > tr > td.n.num > span.lon'
    const lagnaFound = `As D°MM′ in sign 2°44′ in .tr-comp [0] ${ROW} > span.num; As words in sign 2 degrees 44 minutes in .tr-comp [0] ${ROW} > span.visually-hidden.sr-text`
    const unclean = `${ID}: no single noon value of a moving graha or a lagna in “.tr-comp” and Copy as text (${lagnaFound})`
    /** The Transit companion's Jupiter row as Transits.tsx GocharaTable writes it, compact. */
    const companion = (deg: string, said: string): Node_ =>
      new Node_('TABLE', { class: 'gt compact' }, [
        new Node_('TR', { 'data-body': 'Ju' }, [
          new Node_('TH', { title: 'Jupiter' }, ['Ju']),
          new Node_('TD', { class: 'n num' }, [new Node_('SPAN', { class: 'sab', title: 'Siṃha' }, ['Le']), ' ', new Node_('SPAN', { class: 'lon' }, [new Node_('SPAN', { class: 'num' }, [deg]), new Node_('SPAN', { class: 'visually-hidden sr-text' }, [said])])]),
        ]),
      ])
    const notes = (log: { mock: { calls: unknown[][] } }): string[] => log.mock.calls.map(([m]) => String(m)).filter((m) => m.startsWith(`  note ${ID}:`))
    const asked = (): string[] => calls.filter((c) => c.startsWith('computeChart '))
    beforeEach(() => {
      // the noon Lagna's forms that print differently over the birth day, as kit/format.ts `noonScan` holds them
      const lagna = (format: string, text: string): { graha: string; format: string; text: string } => ({ graha: 'As', format, text })
      world.entry.noon = {
        ends: [],
        values: [
          lagna('D°MM′ in sign', angleText(NOON_LAGNA, TRUNCATED, { unit: 'dm', kind: 'inSign' })),
          lagna('words in sign', angleSpoken(NOON_LAGNA, TRUNCATED, { unit: 'dm', kind: 'inSign' })),
          lagna('D°MM′', angleText(NOON_LAGNA, TRUNCATED, { unit: 'dm', kind: 'lon' })),
          lagna('D°MM′ in sign', angleText(NOON_LAGNA, { ...TRUNCATED, numerals: 'devanagari' }, { unit: 'dm', kind: 'inSign' })),
          lagna('words in sign', angleSpoken(NOON_LAGNA, { ...TRUNCATED, numerals: 'devanagari' }, { unit: 'dm', kind: 'inSign' })),
        ],
        instants: [],
      }
      scopes['.tr-comp'] = [companion('2°44′', '2 degrees 44 minutes')]
      withScopes()
      world.nowBodies = { Su: 242.61, Mo: 300.12, Ma: 214.9, Ju: NOW_JU, Sa: 330.25, Ra: 318.4, Ke: 138.4 }
    })

    it('the companion’s Jupiter `Le 2°44′` against the noon Lagna `Sc 2°44′`: where the tab follows now, set aside, each in a note naming what it also is; the engine asked at each minute of the scan, its start’s minute before', async () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      try {
        const ctx = fakeCtx(world, calls)
        await H.noNoonValues(ctx, ID, ['.tr-comp'])
        expect(failed(ctx)).toEqual([])
        expect(ctx.checks).toContainEqual([true, `${ID}: no single noon value of a moving graha or a lagna in “.tr-comp” and Copy as text`])
        const said = notes(log)
        expect(said).toHaveLength(2)
        expect(said[0]).toMatch(/^ {2}note demo: As D°MM′ in sign 2°44′ in \.tr-comp \[0\] table\.gt\.compact > tr > td\.n\.num > span\.lon > span\.num is also Ju at \d\d:\d\d UTC D°MM′ in sign(, Ju at \d\d:\d\d UTC D°MM′ in sign)+ at the page's instant \(minutes \d\d:\d\d(, \d\d:\d\d)+ UTC\), so it is set aside \(SCOPE C166\)$/)
        expect(said[1]).toMatch(/^ {2}note demo: As words in sign 2 degrees 44 minutes in .* is also Ju at \d\d:\d\d UTC words in sign.* so it is set aside \(SCOPE C166\)$/)
        // a UTC clock reading of each minute's start at the active chart's place (none here: 0, 0), under the stored
        // calculation settings, from the minute before the scan began to the one it ended in
        const q = asked()
        expect(q.length).toBeGreaterThanOrEqual(2)
        for (const c of q) expect(c).toMatch(/^computeChart \d{4}-\d{1,2}-\d{1,2} \d{1,2}:\d{1,2}:0 fixedOffset 0 at 0,0 UTC$/)
      } finally {
        log.mockRestore()
      }
    })

    it('the instant’s Jupiter a few minutes on (Le 2°48′): the noon Lagna stands as found and the check fails, naming it (the check can fail: detail-QA round 2’s FAIL, with no instant value that prints alike)', async () => {
      world.nowBodies = { ...world.nowBodies!, Ju: 122.8 }
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      try {
        const ctx = fakeCtx(world, calls)
        await H.noNoonValues(ctx, ID, ['.tr-comp'])
        expect(failed(ctx)).toEqual([unclean])
        expect(notes(log)).toEqual([])
      } finally {
        log.mockRestore()
      }
    })

    it('where the tab’s instant is set (the time bar’s chip), or the engine refuses, no value is set aside: the check fails as found, and a note says why', async () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      try {
        world.instantSet = true
        const set = fakeCtx(world, calls)
        await H.noNoonValues(set, ID, ['.tr-comp'])
        expect(failed(set)).toEqual([unclean])
        expect(asked()).toEqual([])
        world.instantSet = false
        world.nowBodies = null
        const refused = fakeCtx(world, calls)
        await H.noNoonValues(refused, ID, ['.tr-comp'])
        expect(failed(refused)).toEqual([unclean])
        expect(notes(log)).toEqual([`  note ${ID}: no value of the page's instant is set aside: the tab’s instant is set (not now)`, `  note ${ID}: no value of the page's instant is set aside: the engine refused (the engine refused)`])
      } finally {
        log.mockRestore()
      }
    })

    it('under Devanagari numerals the instant’s figures and words are in its digits, as the page writes them; a scan that finds nothing asks the engine nothing', async () => {
      world.settings.display.format.numerals = 'devanagari'
      scopes['.tr-comp'] = [companion('२°४४′', '२ degrees ४४ minutes')]
      withScopes()
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
      try {
        const ctx = fakeCtx(world, calls)
        await H.noNoonValues(ctx, ID, ['.tr-comp'])
        expect(failed(ctx)).toEqual([])
        // the figures and the words in the display's digits (planetFacts `angleText` and `angleSpoken`; SCOPE C173(a):
        // the words were Latin in either system)
        expect(notes(log).map((m) => / {2}note demo: (.*?) in \.tr-comp /.exec(m)?.[1])).toEqual(['As D°MM′ in sign २°४४′', 'As words in sign २ degrees ४४ minutes'])
        calls.length = 0
        scopes['.tr-comp'] = [companion('२°४८′', '२ degrees ४८ minutes')]
        withScopes()
        const clean = fakeCtx(world, calls)
        await H.noNoonValues(clean, ID, ['.tr-comp'])
        expect(failed(clean)).toEqual([])
        expect(asked()).toEqual([])
      } finally {
        log.mockRestore()
      }
    })
  })
})

describe('T-MOTION’s and T-IDLE’s captures', () => {
  it('firstDifference: empty for equal texts, else where they part with what follows in each', () => {
    expect(H.firstDifference('<g a="1"/>', '<g a="1"/>')).toBe('')
    expect(H.firstDifference('<g a="1"/>', '<g a="2"/>')).toBe('from character 6: “1"/>” vs “2"/>”')
    expect(H.firstDifference(null, '<g/>')).toBe('the first is absent')
  })

  it('canonicalMarkup: a body an update wrote equals a cold mount of the same props whatever its attributes’ order; a missing attribute differs (karaka derive-5, review 2)', () => {
    const dom = installDom()
    const at = (k: boolean, row: boolean): ReactElement =>
      createElement('svg', { className: 'inst-b' }, createElement('text', { ...(k ? { 'data-k': 'AK' } : {}), 'data-p': 'Sa', ...(row ? { 'data-row': '0' } : {}), style: { fontSize: 12, fontWeight: 600 } }, 'Sa'))
    try {
      // the label mounted without its kāraka, then given it by an update: React appends the new attributes after style
      const warm = renderInto(dom)
      warm.render(at(false, false))
      warm.render(at(true, true))
      const derived = dom.container.querySelector('.inst-b')!
      const raw = derived.outerHTML
      const after = H.canonicalMarkup('.inst-b')
      warm.unmount()
      // the cold mount writes them in its props' order
      const cold = renderInto(dom)
      cold.render(at(true, true))
      const fresh = dom.container.querySelector('.inst-b')!
      expect(raw).not.toBe(fresh.outerHTML)
      expect(after).toBe(H.canonicalMarkup('.inst-b'))
      expect(after).toBe(`<svg xmlns="${SVG_NS}" class="inst-b"><text data-k="AK" data-p="Sa" data-row="0" style="font-size: 12px; font-weight: 600">Sa</text></svg>`)
      // the same label with no row differs, at the attribute it lacks
      cold.render(at(true, false))
      expect(H.firstDifference(after, H.canonicalMarkup('.inst-b'))).toMatch(/^from character \d+: “data-row="0" style=/)
      cold.unmount()
      expect(H.canonicalMarkup('.inst-b')).toBeNull()
    } finally {
      dom.uninstall()
    }
  })

  it('settledShot: captured until two in a row agree, the caret left as it is; at most `tries` more, then unsettled', async () => {
    const seq = (bufs: string[]): { target: Capturable; carets: string[] } => {
      const page = fakePage(world, calls)
      let i = 0
      const { carets } = viewport(page, () => Buffer.from(bufs[Math.min(i++, bufs.length - 1)]!))
      return { target: page.locator('[data-inst="kit-demo"]') as unknown as Capturable, carets }
    }
    const a = seq(['raster 1', 'raster 2', 'raster 2'])
    expect(await H.settledShot(a.target)).toEqual({ png: Buffer.from('raster 2'), settled: true })
    expect(a.carets).toEqual(['initial', 'initial', 'initial'])
    const b = seq(['1', '2', '3', '4'])
    const r = await H.settledShot(b.target, 2)
    expect(r).toEqual({ png: Buffer.from('3'), before: Buffer.from('2'), settled: false })
    expect(b.carets).toHaveLength(3)
  })

  it('viewportShot: the target scrolled into view, the whole viewport captured and cut to its box in the page, never an element capture (SCOPE C25)', async () => {
    const page = fakePage(world, calls)
    const order: string[] = []
    const { boxes, carets } = viewport(page, () => {
      order.push('viewport')
      return Buffer.from('the viewport')
    })
    const locate = page.locator
    page.locator = (sel) => {
      const l = locate(sel)
      return {
        ...l,
        scrollIntoViewIfNeeded: async () => {
          order.push('scrolled')
        },
        screenshot: async () => {
          throw new Error('an element capture')
        },
      }
    }
    const png = await H.viewportShot(page.locator('[data-inst="kit-demo"]') as unknown as Capturable)
    expect(order).toEqual(['scrolled', 'viewport'])
    expect(carets).toEqual(['initial'])
    expect(boxes).toEqual([{ x: 10, y: 20, width: 300, height: 200 }])
    expect(png).toEqual(Buffer.from('the viewport'))
    // a target with no box is no capture
    const none = { ...(page.locator('x') as unknown as Capturable), boundingBox: async () => null }
    await expect(H.viewportShot(none)).rejects.toThrow('viewportShot: the target has no box to capture')
  })
})

describe('C25’s diagnostics (captureFacts, layerWatch)', () => {
  it('layerWatch keeps the last layer tree a CDP session reports while LayerTree is on, and stop turns it off; a page with no CDP session reads nothing', async () => {
    const sent: string[] = []
    // the session's listener for the layer tree, as the watch registers it
    const heard: ((e: { layers?: object[] }) => void)[] = []
    const session = {
      send: async (m: string) => void sent.push(m),
      on: (ev: string, cb: (e: { layers?: object[] }) => void) => {
        if (ev === 'LayerTree.layerTreeDidChange') heard.push(cb)
      },
      detach: async () => void sent.push('detach'),
    }
    const page = { context: () => ({ newCDPSession: async () => session }) }
    const w = await H.layerWatch(page)
    expect(sent).toEqual(['LayerTree.enable'])
    expect(heard).toHaveLength(1)
    heard[0]!({ layers: [{ layerId: '1' }] })
    heard[0]!({})
    expect(w.last).toEqual([{ layerId: '1' }])
    await w.stop()
    expect(sent).toEqual(['LayerTree.enable', 'LayerTree.disable', 'detach'])
    const none = await H.layerWatch({})
    expect([none.cdp, none.last]).toEqual([null, null])
  })

  it('names the DPR, the origins with their device-pixel fractions, and the layers that hold the capture, nearest first, with their reasons', async () => {
    const box = (left: number, top: number) => ({ getBoundingClientRect: () => ({ left, top }) })
    ;(G['document'] as Record<string, unknown>)['querySelector'] = (sel: string): unknown =>
      sel.endsWith('.inst-b') ? box(216.25, 103.5) : sel.endsWith('svg.inst-svg') ? box(216.25, 103.75) : sel.endsWith('"]') ? box(200, 61.5) : null
    // the page's nodes by backend id: the body (the capture) and the canvas three levels up hold it; another does not
    const nodes: Record<number, { depth: number; name: string } | null> = { 11: { depth: 0, name: 'div.inst-b' }, 12: { depth: 3, name: 'main.canvas' }, 13: null }
    const cdp = {
      send: async (m: string, p: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
        if (m === 'DOM.resolveNode') return { object: { objectId: `o${String(p['backendNodeId'])}` } }
        if (m === 'Runtime.callFunctionOn') return { result: { value: nodes[Number(String(p['objectId']).slice(1))] } }
        if (m === 'LayerTree.compositingReasons') return { compositingReasonIds: p['layerId'] === 'L11' ? ['willChangeTransform'] : ['root'] }
        return {}
      },
    }
    const last = [
      { layerId: 'L0', width: 1440, height: 900, offsetX: 0, offsetY: 0 },
      { layerId: 'L12', backendNodeId: 12, width: 1440, height: 900, offsetX: 0, offsetY: 0 },
      { layerId: 'L13', backendNodeId: 13, width: 10, height: 10, offsetX: 5, offsetY: 5 },
      { layerId: 'L11', backendNodeId: 11, width: 600, height: 400, offsetX: 216, offsetY: 103 },
    ]
    const page = fakePage(world, calls)
    expect(await H.captureFacts(page, ID, `[data-inst="${ID}"] .inst-b`, { cdp, last, stop: async () => undefined })).toBe(
      'C25: DPR 2; the capture at 216.25, 103.5 (device fraction 0.5, 0); the card at 200, 61.5 (device fraction 0, 0); the drawing at 216.25, 103.75 (device fraction 0.5, 0.5); ' +
        "4 layers; held by its own layer 600 × 400 at 216, 103 (reasons: willChangeTransform); main.canvas's layer (3 up) 1440 × 900 at 0, 0 (reasons: root)",
    )
    expect(await H.captureFacts(page, ID, `[data-inst="${ID}"] .inst-b`, { cdp, last: null, stop: async () => undefined })).toMatch(/; no layer tree came while the watch was on$/)
  })
})

describe('frameStrip (T-MOTION)', () => {
  /**
   * `frameStrip` on this file's page under a clock of its own: the action starts a tween of `dur` ms whose frames fall on
   * a 16 ms grid (the kit's tween, counted in `window.__verify.motion`); its first frame at or past `dur` draws the
   * frame at p = 1 (picture `p1`, `nodes` motion nodes, 2 unless given: 0 for a tween that draws a state, as the river's
   * window) and the next commits (picture `end`); `old` is the kit before IK.md §8's frame at p = 1, which commits at
   * that first frame. `cold()` puts the picture `cold`, and the tab's hover (`window.__verify.shared`, the card's
   * record) moves to Ma there, as a hover left by the step would. A capture is the picture on screen, and the body is a
   * `<g>` holding the picture's name as its text (serialised `<g>picture</g>`); the shots are named in `shots`, the
   * folder is `dir`.
   */
  async function runStrip(o: { p1: string; cold: string; old?: boolean; dir: string; dur?: number; nodes?: number; flicker?: boolean }): Promise<{ ctx: ReturnType<typeof fakeCtx>; shots: string[]; styles: (string | null)[] }> {
    const dur = o.dur ?? 480
    const shots: string[] = []
    const ctx = Object.assign(fakeCtx(world, calls), { SHOTS: o.dir, shot: async (name: string) => void shots.push(name) })
    const motion = { running: 0, final: 0 }
    const verify = (G['window'] as { __verify: Record<string, unknown> }).__verify
    verify.motion = motion
    const shared = { selection: '{"graha":"Su"}', hover: 'null' }
    verify.shared = { [ID]: shared }
    let t = 0
    let start = 0
    let state: 'rest' | 'moving' | 'final' = 'rest'
    let picture = 'rest'
    const frameAt = (at: number): void => {
      if (state === 'final') {
        state = 'rest'
        motion.final = 0
        motion.running = 0
        picture = 'end'
      } else if (state === 'moving' && at - start >= dur) {
        if (o.old) {
          state = 'rest'
          motion.running = 0
          picture = 'end'
        } else {
          state = 'final'
          motion.final = 1
          picture = o.p1
        }
      } else if (state === 'moving') picture = `at ${Math.round(((at - start) / dur) * 100)} %`
    }
    // the body's style attribute as each capture saw it (a raster shot puts it back as it was)
    const styles: (string | null)[] = []
    let style: string | null = null
    const body = {
      nodeType: 1,
      localName: 'g',
      getAttributeNames: () => [],
      get childNodes() {
        return [{ nodeType: 3, nodeValue: picture }]
      },
      getAttribute: (n: string) => (n === 'style' ? style : null),
      setAttribute: (_n: string, v: string) => (style = v),
      removeAttribute: () => (style = null),
      style: {
        set willChange(v: string) {
          style = `will-change: ${v};`
        },
      },
      closest: () => ({ contains: () => true }),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
      querySelector: (sel: string) => (sel.includes('motion') ? { childElementCount: state === 'final' ? (o.nodes ?? 2) : 0 } : sel.includes('shift') ? { getAttribute: () => null } : null),
    }
    const doc = G['document'] as Record<string, unknown>
    doc['querySelector'] = (sel: string): unknown => (sel.endsWith('.inst-b') ? body : null)
    doc['getAnimations'] = (): unknown[] => []
    const page = ctx.page as Page & { clock: { runFor: (ms: number) => Promise<void> } }
    page.clock = {
      runFor: async (ms) => {
        const to = t + ms
        for (let f = Math.floor(t / 16) + 1; f * 16 <= to; f++) frameAt(f * 16)
        t = to
      },
    }
    // `flicker`: once remounted cold, the captures alternate between the cold picture and one a pixel off (`<cold>~`)
    let remounted = false
    let flick = 0
    viewport(page, () => {
      styles.push(style)
      return Buffer.from(o.flicker && remounted && flick++ % 2 === 1 ? `${picture}~` : picture)
    })
    await H.frameStrip(
      ctx,
      ID,
      'step',
      async () => {
        start = t
        state = 'moving'
        motion.running = 1
        picture = 'at 0 %'
      },
      dur,
      async () => {
        picture = o.cold
        remounted = true
        shared.hover = '{"graha":"Ma"}'
      },
    )
    return { ctx, shots, styles }
  }
  /** The failures' note of the tab's shared selection and hover at each capture (`runStrip`: the hover on Ma from the cold remount). */
  const STATE = `; the tab's shared selection and hover at each capture: ${['0 %', '25 %', '50 %', '75 %', '100 %', 'p = 1', 'last'].map((at) => `${at}: selection {"graha":"Su"}, hover null`).join('; ')}; cold: selection {"graha":"Su"}, hover {"graha":"Ma"}`
  /** Decodes a capture by its picture's name: `p1-off` and a flickered `<name>~` have one pixel set; every other is blank (`pixelDifference`). */
  function decoder(): () => void {
    Object.defineProperty(G, 'createImageBitmap', { configurable: true, writable: true, value: async (b: Blob) => ({ width: 2, height: 1, name: await b.text() }) })
    Object.defineProperty(G, 'OffscreenCanvas', {
      configurable: true,
      writable: true,
      value: class {
        getContext(): unknown {
          let name = ''
          return {
            drawImage: (bmp: { name: string }) => (name = bmp.name),
            getImageData: (_x: number, _y: number, w: number, h: number) => {
              const d = new Uint8ClampedArray(4 * w * h)
              if (name === 'p1-off' || name.endsWith('~')) d[4] = 255
              return { width: w, height: h, data: d }
            },
          }
        }
      },
    })
    return () => {
      delete G['createImageBitmap']
      delete G['OffscreenCanvas']
    }
  }

  it('shoots 0 to 100 %, the frame at p = 1 before its commit and two frames past the commit; both are the cold render: it passes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    try {
      const { ctx, shots, styles } = await runStrip({ p1: 'end', cold: 'end', dir })
      expect(failed(ctx)).toEqual([])
      expect(shots).toEqual(['demo-step-0', 'demo-step-25', 'demo-step-50', 'demo-step-75', 'demo-step-100', 'demo-step-p1', 'demo-step-end'])
      expect(ctx.checks.map(([, m]) => m)).toEqual([
        "demo step: the tween's frame at p = 1 is drawn before its commit (2 motion nodes, shift none)",
        "demo step: the last frame's DOM is the cold render's",
        'demo step: the captures (last, cold, p1) settle (two captures in a row byte-identical, SCOPE C25)',
        "demo step: the last frame's pixels are the cold render's",
        "demo step: the frame at p = 1's pixels are the cold render's",
      ])
      // each capture of a raster shot: one with the body in a layer of its own, then the settled pair with its style put back
      expect(styles.filter((x) => x !== null)).toEqual(['will-change: transform;', 'will-change: transform;', 'will-change: transform;'])
      expect(styles.at(-1)).toBeNull()
      expect(readdirSync(dir)).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a tween that draws a state at p = 1 (the motion layer empty, as the river’s window) is found by the kit’s count: it passes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    try {
      const { ctx, shots } = await runStrip({ p1: 'end', cold: 'end', nodes: 0, dir })
      expect(failed(ctx)).toEqual([])
      expect(shots).toContain('demo-step-p1')
      expect(ctx.checks[0]![1]).toBe("demo step: the tween's frame at p = 1 is drawn before its commit (0 motion nodes, shift none)")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a frame at p = 1 that is not the cold render fails (the jump at the commit), its captures and serialisation written', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    const undo = decoder()
    try {
      const { ctx } = await runStrip({ p1: 'p1-off', cold: 'end', dir })
      const files = readdirSync(dir).sort()
      const named = (part: string): string => files.find((f) => f.endsWith(`-${part}`))!
      expect(files.map((f) => f.replace(/^\d+-/, ''))).toEqual(['demo-step-cold.png', 'demo-step-last.png', 'demo-step-p1.png', 'demo-step-p1.xml'])
      expect(readFileSync(join(dir, named('p1.xml')), 'utf8')).toBe('<g>p1-off</g>')
      // every capture written, the frame at p = 1's DOM beside them, and C25's diagnostics (the body at 0, 0; no card or
      // drawing in this file's page; no CDP session)
      const why = `written ${['last.png', 'cold.png', 'p1.png', 'p1.xml'].map(named).join(', ')}; C25: DPR 2; the capture at 0, 0 (device fraction 0, 0); the card absent; the drawing absent; the layer tree not read (no CDP session)${STATE}`
      expect(failed(ctx)).toEqual([`demo step: the frame at p = 1's pixels are the cold render's (1 pixel differs by up to 255 within capture pixels 1–1 × 0–0; settled: p1 true, cold true; ${why})`])
    } finally {
      undo()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a last frame whose DOM is not the cold render’s writes both and names the tab’s shared selection and hover at each capture (review 2: a hover left by the step read as bare DOM)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    const undo = decoder()
    try {
      const { ctx } = await runStrip({ p1: 'end', cold: 'end-washed', dir })
      const files = readdirSync(dir).sort()
      const named = (part: string): string => files.find((f) => f.endsWith(`-${part}`))!
      // the two serialisations written whole beside the captures
      expect(readFileSync(join(dir, named('last.xml')), 'utf8')).toBe('<g>end</g>')
      expect(readFileSync(join(dir, named('cold.xml')), 'utf8')).toBe('<g>end-washed</g>')
      expect(failed(ctx)[0]).toBe(`demo step: the last frame's DOM is the cold render's (${H.firstDifference('<g>end</g>', '<g>end-washed</g>')}; written ${named('last.xml')}, ${named('cold.xml')}${STATE})`)
      // with no record of the card's, the note says so
      delete (G['window'] as { __verify: Record<string, unknown> }).__verify.shared
      expect(await H.sharedAt(fakePage(world, calls), ID)).toBe('not recorded')
    } finally {
      undo()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a capture that never settles fails its own check (SCOPE C25), its last two said, every capture written, C25’s diagnostics named', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    const undo = decoder()
    try {
      const { ctx } = await runStrip({ p1: 'end', cold: 'end', flicker: true, dir })
      const files = readdirSync(dir).sort()
      // the frame at p = 1 differs from the cold render's last capture, so its DOM is written beside them
      expect(files.map((f) => f.replace(/^\d+-/, ''))).toEqual(['demo-step-cold-before.png', 'demo-step-cold.png', 'demo-step-last.png', 'demo-step-p1.png', 'demo-step-p1.xml'])
      const named = (part: string): string => files.find((f) => f.endsWith(`-${part}`))!
      const why = `written ${['last.png', 'cold-before.png', 'cold.png', 'p1.png', 'p1.xml'].map(named).join(', ')}; C25: DPR 2; the capture at 0, 0 (device fraction 0, 0); the card absent; the drawing absent; the layer tree not read (no CDP session)${STATE}`
      // the cold render's last capture is the flickered one: the last frame and the frame at p = 1 differ from it too
      expect(failed(ctx)).toEqual([
        `demo step: the captures (last, cold, p1) settle (two captures in a row byte-identical, SCOPE C25): cold never settled, its last two: 1 pixel differs by up to 255 within capture pixels 1–1 × 0–0; ${why}`,
        `demo step: the last frame's pixels are the cold render's (1 pixel differs by up to 255 within capture pixels 1–1 × 0–0; settled: last true, cold false; ${why})`,
        `demo step: the frame at p = 1's pixels are the cold render's (1 pixel differs by up to 255 within capture pixels 1–1 × 0–0; settled: p1 true, cold false; ${why})`,
      ])
    } finally {
      undo()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a tween that commits with no frame at p = 1 (the kit before IK.md §8) fails a check naming it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ik-strip-'))
    try {
      const { ctx, shots } = await runStrip({ p1: 'end', cold: 'end', old: true, dir })
      expect(shots).not.toContain('demo-step-p1')
      expect(failed(ctx)).toEqual(["demo step: the tween's frame at p = 1 is drawn before its commit (none seen (at 100 % 0 running, 0 at p = 1; after 8 frames 0 running))"])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('focusSweep (T-A11Y)', () => {
  const cls = (...names: string[]) => ({ contains: (c: string) => names.includes(c) })
  const rect = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h })
  const none = { outlineStyle: 'none', outlineWidth: '0px', stroke: 'none', strokeWidth: '0px', visibility: 'visible', opacity: '1' }
  const lit = { ...none, stroke: 'rgb(0, 102, 204)', strokeWidth: '2px' }
  /** A text of the drawing, shown, at `box`. */
  const label = (text: string, box: ReturnType<typeof rect>) => ({ textContent: text, getClientRects: () => [box], getBoundingClientRect: () => box, closest: () => null })
  /**
   * Two outlined targets (Ar focused, named `Aries`, and Ta beside it) with their rings in the card, and the drawing's
   * `texts`; `styles` strokes what it names. The drawing's Tab stops are `stops(target, ta)` (the focused target alone:
   * the roving index kept).
   */
  function cell(ringBox = rect(9, 9, 42, 32), texts: readonly object[] = [], stops = (target: object, _ta: object): object[] => [target], attrs: Record<string, string> = { 'aria-label': 'Aries' }) {
    const ring = { classList: cls('inst-hit-ring'), getBoundingClientRect: () => ringBox }
    const named: Record<string, string> = { 'data-hit': 'Ar', ...attrs }
    const target = { getAttribute: (n: string) => named[n] ?? null, tagName: 'rect', classList: cls('inst-hit', 'inst-hit-o'), nextElementSibling: ring, getBoundingClientRect: () => rect(10, 10, 40, 30) }
    const ta = { getAttribute: (n: string) => (n === 'data-hit' ? 'Ta' : n === 'aria-label' ? 'Taurus' : null), tagName: 'rect' }
    const taRing = { classList: cls('inst-hit-ring'), getBoundingClientRect: () => rect(59, 9, 42, 32) }
    const doc = G['document'] as Record<string, unknown>
    doc['activeElement'] = target
    doc['querySelector'] = () => ({
      contains: () => true,
      querySelectorAll: (sel: string) => (sel === 'svg text' ? texts : [target, ring, taRing]),
      querySelector: () => ({ querySelectorAll: (q: string) => (q === '[tabindex="0"]' ? stops(target, ta) : []) }),
    })
    return { ring, target, taRing }
  }
  const styled = (lit_: unknown[]): void => {
    Object.defineProperty(G, 'getComputedStyle', { configurable: true, writable: true, value: (e: unknown) => (lit_.includes(e) ? lit : none) })
  }

  it('an outlined target’s ring is the .inst-hit-ring after it (its own stroke off): stroked, each key passes; unstroked, it fails', async () => {
    const { ring } = cell()
    styled([ring])
    const ctx = fakeCtx(world, calls)
    await H.focusSweep(ctx, ID, ['ArrowRight', 'ArrowLeft'])
    expect(failed(ctx)).toEqual([])
    styled([])
    const off = fakeCtx(world, calls)
    await H.focusSweep(off, ID, ['ArrowRight'])
    expect(failed(off)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar no ring)`])
  })

  it('a ring off the focused target, or one left drawn on another item, fails (review 2: only its visibility was read)', async () => {
    // the focused target's ring drawn over the item beside it
    const moved = cell(rect(59, 9, 42, 32))
    styled([moved.ring])
    const off = fakeCtx(world, calls)
    await H.focusSweep(off, ID, ['ArrowRight'])
    expect(failed(off)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar the ring off the focused target (ring 59–101 × 9–41, target 10–50 × 10–40))`])
    // the right ring, and the one of the item focused before still drawn
    const both = cell()
    styled([both.ring, both.taRing])
    const two = fakeCtx(world, calls)
    await H.focusSweep(two, ID, ['ArrowRight'])
    expect(failed(two)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar a ring drawn on 1 other items too)`])
  })

  it('after each key the roving index holds: focus moved with tabindex 0 left behind, or on two items, fails, the key named (review 1: the Tab stop was read once, at rest)', async () => {
    // the key moved the focus to Ar, but tabindex 0 stayed on Ta: Tab back into the drawing lands on Ta
    const behind = cell(undefined, [], (_target, ta) => [ta])
    styled([behind.ring])
    const left = fakeCtx(world, calls)
    await H.focusSweep(left, ID, ['ArrowRight', 'Home'])
    expect(failed(left)).toEqual([
      `${ID}: at each of 2 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar tabindex 0 left on another item, not the focused one; 1:Home Ar tabindex 0 left on another item, not the focused one)`,
    ])
    const both = cell(undefined, [], (target, ta) => [target, ta])
    styled([both.ring])
    const two = fakeCtx(world, calls)
    await H.focusSweep(two, ID, ['ArrowRight'])
    expect(failed(two)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar tabindex 0 on 2 items of the drawing, not on the focused one alone)`])
  })

  it('the focused target must have an accessible name: by aria-labelledby, aria-label or its own <title>; none fails, the key named', async () => {
    const nameless = cell(undefined, [], undefined, {})
    styled([nameless.ring])
    const none = fakeCtx(world, calls)
    await H.focusSweep(none, ID, ['ArrowRight'])
    expect(failed(none)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar the focused target has no accessible name)`])
    // a blank label is no name
    const blank = cell(undefined, [], undefined, { 'aria-label': '  ' })
    styled([blank.ring])
    const empty = fakeCtx(world, calls)
    await H.focusSweep(empty, ID, ['ArrowRight'])
    expect(failed(empty)).toHaveLength(1)
    // named by the elements aria-labelledby points to
    const byId = cell(undefined, [], undefined, { 'aria-labelledby': 'n1 n2' })
    styled([byId.ring])
    ;(G['document'] as Record<string, unknown>)['getElementById'] = (x: string) => ({ n1: { textContent: 'Aries' }, n2: { textContent: '0 grahas' } })[x] ?? null
    const labelled = fakeCtx(world, calls)
    await H.focusSweep(labelled, ID, ['ArrowRight'])
    expect(failed(labelled)).toEqual([])
    // named by its own <title> (an SVG element's name)
    const titled = cell(undefined, [], undefined, {})
    Object.assign(titled.target, { children: [{ localName: 'title', textContent: 'Aries, 0 grahas' }] })
    styled([titled.ring])
    const own = fakeCtx(world, calls)
    await H.focusSweep(own, ID, ['ArrowRight'])
    expect(failed(own)).toEqual([])
  })

  it('a ring that comes within 2 px of a text of the drawing fails, the text named; the target’s own text, which the ring holds whole, and one 3 px off pass (IN-karaka §12, S11)', async () => {
    // Ar's ring 9–51 × 9–41: its own label inside it, near its edge; Aq's label 3 px below it
    const own = label('Ar', rect(11, 12, 20, 28))
    const clear = cell(undefined, [own, label('Aq', rect(9, 44, 20, 10))])
    styled([clear.ring])
    const ok = fakeCtx(world, calls)
    await H.focusSweep(ok, ID, ['ArrowRight'])
    expect(failed(ok)).toEqual([])
    // the next sign's label through the ring's foot, and one a pixel below it
    const crossed = cell(undefined, [own, label('Aq', rect(40, 38, 16, 12)), label('Pi', rect(9, 42, 14, 8))])
    styled([crossed.ring])
    const bad = fakeCtx(world, calls)
    await H.focusSweep(bad, ID, ['ArrowRight'])
    expect(failed(bad)).toEqual([
      `${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar the ring through 2 texts of the drawing (“Aq” 40–56 × 38–50; “Pi” 9–23 × 42–50; ring 9–51 × 9–41, target 10–50 × 10–40))`,
    ])
  })

  it('a text exactly 2 px from the ring’s line only touches the grown line, and is clear; 1.9 px fails (IK.md §4: the test is strict; S9’s question of wave 3)', async () => {
    // Ar's ring 9–51 × 9–41: Aq's label 2 px below its foot, and 2 px right of its side
    const own = label('Ar', rect(11, 12, 20, 28))
    const two = cell(undefined, [own, label('Aq', rect(9, 43, 20, 10)), label('Pi', rect(53, 12, 12, 10))])
    styled([two.ring])
    const ok = fakeCtx(world, calls)
    await H.focusSweep(ok, ID, ['ArrowRight'])
    expect(failed(ok)).toEqual([])
    const near = cell(undefined, [own, label('Aq', rect(9, 42.9, 20, 10))])
    styled([near.ring])
    const bad = fakeCtx(world, calls)
    await H.focusSweep(bad, ID, ['ArrowRight'])
    expect(failed(bad)).toEqual([
      `${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar the ring through 1 texts of the drawing (“Aq” 9–29 × 43–53; ring 9–51 × 9–41, target 10–50 × 10–40))`,
    ])
  })

  it('a drawn ring is read along its own outline, not its box: a text by the box’s corner, clear of the shape, passes', async () => {
    // a diamond in the box 9–51 × 9–41, its outline a point a pixel along its length
    const corners: [number, number][] = [[30, 9], [51, 25], [30, 41], [9, 25], [30, 9]]
    const sides = corners.slice(1).map((q, k) => Math.hypot(q[0] - corners[k]![0], q[1] - corners[k]![1]))
    const pointAt = (l: number): { x: number; y: number } => {
      let k = 0
      while (k < sides.length - 1 && l > sides[k]!) l -= sides[k++]!
      const f = Math.min(1, l / sides[k]!)
      return { x: corners[k]![0] + (corners[k + 1]![0] - corners[k]![0]) * f, y: corners[k]![1] + (corners[k + 1]![1] - corners[k]![1]) * f }
    }
    const geometry = { getTotalLength: () => sides.reduce((a, b) => a + b, 0), getPointAtLength: pointAt, getScreenCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }
    const corner = label('Ge', rect(3, 5, 8, 6))
    const drawnRing = cell(undefined, [corner])
    Object.assign(drawnRing.ring, geometry)
    styled([drawnRing.ring])
    const ok = fakeCtx(world, calls)
    await H.focusSweep(ok, ID, ['ArrowRight'])
    expect(failed(ok)).toEqual([])
    // the same text read against the box's edges meets the ring's corner
    const boxRing = cell(undefined, [corner])
    styled([boxRing.ring])
    const bad = fakeCtx(world, calls)
    await H.focusSweep(bad, ID, ['ArrowRight'])
    expect(failed(bad)).toHaveLength(1)
  })

  describe('a ring its element masks (S12: the Sandhi probe’s cap, IN-sandhi §4; SCOPE C93)', () => {
    // a diamond whose outline in its own coordinates is the screen's moved by (20, 10): its CTM moves it back
    const corners: [number, number][] = [[50, 19], [71, 35], [50, 51], [29, 35], [50, 19]]
    const sides = corners.slice(1).map((q, k) => Math.hypot(q[0] - corners[k]![0], q[1] - corners[k]![1]))
    const pointAt = (l: number): { x: number; y: number } => {
      let k = 0
      while (k < sides.length - 1 && l > sides[k]!) l -= sides[k++]!
      const f = Math.min(1, l / sides[k]!)
      return { x: corners[k]![0] + (corners[k + 1]![0] - corners[k]![0]) * f, y: corners[k]![1] + (corners[k + 1]![1] - corners[k]![1]) * f }
    }
    const attrs = (a: Record<string, string>) => (n: string) => a[n] ?? null
    /** The diamond ring, masked by `url(#cap)` (or not, `mask` null), the mask's rects in the ring's own coordinates. */
    function masked(mask: string | null, rects: Record<string, string>[], texts: readonly object[]) {
      const c = cell(undefined, texts)
      Object.assign(c.ring, {
        getTotalLength: () => sides.reduce((a, b) => a + b, 0),
        getPointAtLength: pointAt,
        getScreenCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: -20, f: -10 }),
        getAttribute: attrs(mask ? { mask } : {}),
      })
      const cap = { getAttribute: attrs({ maskUnits: 'userSpaceOnUse' }), querySelectorAll: (sel: string) => (sel === 'rect' ? rects.map((r) => ({ getAttribute: attrs(r) })) : []) }
      ;(G['document'] as Record<string, unknown>)['getElementById'] = (id: string) => (id === 'cap' ? cap : null)
      styled([c.ring])
      return c
    }
    // the head drawn (its own y 0–30, the screen's 0–20), the stem masked off; Pi beside the stem, clear of the head
    const head = [{ x: '0', y: '0', width: '100', height: '30' }]
    const pi = () => label('Pi', rect(4, 27, 8, 8))

    it('is read where the mask draws it: a text by the part masked off passes; the same ring unmasked runs through it', async () => {
      masked('url(#cap)', head, [pi()])
      const ok = fakeCtx(world, calls)
      await H.focusSweep(ok, ID, ['ArrowRight'])
      expect(failed(ok)).toEqual([])
      masked(null, head, [pi()])
      const whole = fakeCtx(world, calls)
      await H.focusSweep(whole, ID, ['ArrowRight'])
      expect(failed(whole)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar the ring through 1 texts of the drawing (“Pi” 4–12 × 27–35; ring 9–51 × 9–41, target 10–50 × 10–40))`])
      // the mask's rects read in the ring's own coordinates: a rect of y 0–20 there keeps nothing near Pi either
      masked('url(#cap)', [{ x: '0', y: '0', width: '100', height: '20' }], [pi()])
      const higher = fakeCtx(world, calls)
      await H.focusSweep(higher, ID, ['ArrowRight'])
      expect(failed(higher)).toEqual([])
    })

    it('a mask that draws none of the ring (no rect) is no ring: the target fails as one with none', async () => {
      masked('url(#cap)', [], [])
      const ctx = fakeCtx(world, calls)
      await H.focusSweep(ctx, ID, ['ArrowRight'])
      expect(failed(ctx)).toEqual([`${ID}: at each of 1 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept) (0:ArrowRight Ar no ring (its mask draws none of it))`])
    })
  })

  it('a sweep of no key reads no ring, and fails (SCOPE C83)', async () => {
    const { ring } = cell()
    styled([ring])
    const ctx = fakeCtx(world, calls)
    await H.focusSweep(ctx, ID, [])
    expect(failed(ctx)).toEqual([`${ID}: at each of 0 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept)`])
  })

  it('each key is seen to act: one that neither moves the focus nor draws anew fails, named; one listed to stay fails where it moves the focus (review 2: a dead key passed)', async () => {
    const SWEPT = `${ID}: at each of 2 keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept)`
    const doc = G['document'] as Record<string, unknown>
    // the roving index follows the focus: the drawing's one Tab stop is whatever is focused
    const { ring, target } = cell(undefined, [], () => [doc['activeElement'] as object])
    styled([ring])
    // ArrowRight draws anew (the river's window moves); ArrowLeft does nothing at all
    world.key = (k) => k === 'ArrowRight'
    const dead = fakeCtx(world, calls)
    await H.focusSweep(dead, ID, ['ArrowRight', 'ArrowLeft'])
    expect(failed(dead)).toEqual([`${SWEPT} (1:ArrowLeft Ar the key did nothing (the focus where it was, nothing drawn anew))`])
    // Home at the first item, listed to stay, draws nothing and keeps the focus: it passes
    world.key = (k) => k !== 'Home'
    const stays = fakeCtx(world, calls)
    await H.focusSweep(stays, ID, ['ArrowRight', { key: 'Home', stay: true }])
    expect(failed(stays)).toEqual([])
    expect(stays.checks).toContainEqual([true, SWEPT])
    // a key that moves the focus (its name changes) passes though nothing is drawn anew; listed to stay, it fails
    const other = { ...target, getAttribute: (n: string) => (n === 'aria-label' ? 'Aries, the first sign' : target.getAttribute(n)) }
    world.key = (k) => {
      if (k === 'End') doc['activeElement'] = other
      return false
    }
    const moved = fakeCtx(world, calls)
    await H.focusSweep(moved, ID, ['End', { key: 'End', stay: true }])
    expect(failed(moved)).toEqual([])
    doc['activeElement'] = target
    const left = fakeCtx(world, calls)
    await H.focusSweep(left, ID, [{ key: 'End', stay: true }, 'ArrowRight'])
    expect(failed(left)).toEqual([`${SWEPT} (0:End Ar the focus moved, though the key is listed to stay; 1:ArrowRight Ar the key did nothing (the focus where it was, nothing drawn anew))`])
  })
})

/** The card's spoken list (T-A11Y). */
const LINES = ['Wheel: 9 grahas', 'Mahādaśā lane: 9 periods']
/** The list as Chromium's getFullAXTree gives it (axprobe: a marker, static texts, a tagged run in an ignored span). */
const NODES: AxNode[] = [
  { nodeId: '1', backendDOMNodeId: 30, role: { value: 'list' }, childIds: ['2', '3'] },
  { nodeId: '2', role: { value: 'listitem' }, childIds: ['4', '5'] },
  { nodeId: '4', role: { value: 'ListMarker' }, name: { value: '• ' }, childIds: ['10'] },
  { nodeId: '10', role: { value: 'none' }, ignored: true },
  { nodeId: '5', role: { value: 'StaticText' }, name: { value: 'Wheel: 9 grahas' }, childIds: ['11'] },
  { nodeId: '11', role: { value: 'InlineTextBox' }, name: { value: 'Wheel: 9 grahas' } },
  { nodeId: '3', role: { value: 'listitem' }, childIds: ['6', '7'] },
  { nodeId: '6', role: { value: 'none' }, ignored: true, childIds: ['8'] },
  { nodeId: '8', role: { value: 'StaticText' }, name: { value: 'Mahādaśā' } },
  { nodeId: '7', role: { value: 'StaticText' }, name: { value: ' lane: 9 periods' } },
]
/**
 * The card on screen with its spoken list, as the page's DOM and its accessibility tree (a CDP session's `world.ax`)
 * hold it: the list in the tree or not, and its drawing described by an element whose words the browser cut (`desc`).
 * Its drawing (`o.drawing`), the kit's mount or a host's own drawing pointing at the list (`.inst-mount, [aria-details]`):
 * rendered (`shown`, the default), not rendered (`unrendered`), or none (`none`: an empty or banner state).
 * The card is an element the noon scan can read too (`noonTexts`: its words are the list's); any other selector is
 * the document's as it was.
 */
function withCard(o: { inTree: boolean; desc?: { want: string; got: string }; drawing?: 'shown' | 'unrendered' | 'none' }): void {
  const drawing = o.drawing ?? 'shown'
  const drawn = drawing === 'none' ? [] : [{ getClientRects: () => (drawing === 'shown' ? [1] : []) }]
  world.spoken = LINES
  world.clipboard = LINES.join('\n')
  const card: Record<string, unknown> = {
    nodeType: 1,
    tagName: 'SECTION',
    localName: 'section',
    classList: ['inst-card'],
    childNodes: [],
    children: [],
    textContent: LINES.join(' '),
    getAttribute: () => null,
    getClientRects: () => [1],
    querySelectorAll: (sel: string) =>
      sel === '.inst-spoken li'
        ? LINES.map((textContent) => ({ textContent }))
        : sel === '[aria-describedby]' && o.desc
          ? [{ tagName: 'SVG', classList: ['inst-svg'], getAttribute: () => 'sp' }]
          : sel === '.inst-mount, [aria-details]'
            ? drawn
            : [],
  }
  card['cloneNode'] = () => card
  const doc = G['document'] as Record<string, unknown>
  const was = doc['querySelectorAll'] as (sel: string) => unknown[]
  doc['querySelectorAll'] = (sel: string) => (sel === `[data-inst="${ID}"]` ? [card] : was(sel))
  doc['getElementById'] = () => ({ textContent: o.desc?.want ?? '' })
  world.cdp = true
  world.ax = (m, p) =>
    m === 'DOM.getDocument'
      ? { root: { nodeId: 1 } }
      : m === 'DOM.querySelectorAll'
        ? { nodeIds: p.selector === '[aria-describedby]' ? (o.desc ? [9] : []) : [2] }
        : m === 'DOM.querySelector'
          ? { nodeId: 3 }
          : m === 'DOM.describeNode'
            ? { node: { backendNodeId: 30 } }
            : m === 'Accessibility.getFullAXTree'
              ? { nodes: o.inTree ? NODES : NODES.slice(4) }
              : { nodes: [{ description: { value: o.desc?.got ?? '' } }] }
}

describe('the spoken list in the accessibility tree, and Copy as text (T-A11Y)', () => {
  it('axLines: each list item’s static texts joined, through a tagged run’s ignored span, never the marker; null for a list not in the tree', () => {
    expect(H.axLines(NODES, 30)).toEqual(LINES)
    expect(H.axLines(NODES, 31)).toBeNull()
    expect(H.axLines([{ ...NODES[0]!, ignored: true }, ...NODES.slice(1)], 30)).toBeNull()
  })

  it('cutDescription: a description that is a strict prefix of its targets’ words, spaces aside (Chromium’s cut after about a hundred nodes)', () => {
    expect(H.cutDescription('Wheel: 9 grahas', 'Wheel: 9 grahas Mahādaśā lane: 9 periods')).toBe(true)
    expect(H.cutDescription('Wheel: 9 grahasMahādaśā lane: 9 periods', 'Wheel: 9 grahas Mahādaśā lane: 9 periods')).toBe(false)
    expect(H.cutDescription('', 'Wheel')).toBe(true)
    expect(H.cutDescription('Mahādaśā', 'Wheel')).toBe(false)
  })

  it('copyEqualsSpoken: the button at rest is pressed, the copy announced and the list’s; every line reached in the tree; it passes', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    // a press 1.2 s after another waits for the button at rest (review 2: the earlier press's state read as its answer)
    world.copy = 'copied'
    world.rest = 1
    world.live = 'Copied Kit demo as text'
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([])
    // at rest before the press, and back at rest after it (S10: the step's next shot sees it so)
    expect(calls.filter((c) => c === 'copy at rest' || c.startsWith('click'))).toEqual(['copy at rest', `click [data-inst="${ID}"] .inst-h button[aria-label$=" as text"]`, 'copy at rest'])
    // the region and the button watched for the press only
    expect(world.hearing).toEqual([])
    expect(world.pressed).toEqual([])
    expect(ctx.checks.map(([, m]) => m)).toEqual([
      `${ID}: Copy as text reached copied (copied)`,
      `${ID}: the copy is announced: “Copied Kit demo as text”`,
      `${ID}: Copy as text is the spoken list, line for line (2 lines)`,
      `${ID}: Copy as text back at rest within 5 s of its press`,
      `${ID}: the spoken list is in the accessibility tree, a screen reader reaching each of its 2 lines`,
      `${ID}: no description in the card cut short by the browser`,
    ])
  })

  it('waits for the registry entry only where the card on screen holds a drawing: a banner card, which makes none, is checked with a note; a card with a drawing still waits for its entry (S17: its banner check timed out in run S17-w5-r1)', async () => {
    const reg = (G['window'] as { __verify: { instruments: Record<string, Entry> } }).__verify.instruments
    // no mount of the instrument anywhere: no entry
    delete reg[ID]
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    try {
      for (const drawing of ['none', 'unrendered'] as const) {
        const banner = fakeCtx(world, calls)
        withCard({ inTree: true, drawing })
        await H.copyEqualsSpoken(banner, ID)
        expect(failed(banner)).toEqual([])
        expect(banner.checks).toHaveLength(6)
      }
      expect(log.mock.calls.map(([m]) => m)).toEqual(Array(2).fill(`  note ${ID}: the card on screen holds no drawing (an empty or banner state), so Copy as text waits for no registry entry`))
    } finally {
      log.mockRestore()
    }
    // a card that holds a drawing waits for its entry: with none made, the wait never holds and nothing is pressed
    calls.length = 0
    const drawn = fakeCtx(world, calls)
    withCard({ inTree: true })
    await expect(H.copyEqualsSpoken(drawn, ID)).rejects.toThrow('page: waitForFunction never held')
    expect(calls.filter((c) => c.startsWith('click'))).toEqual([])
    // and once the entry is made it settles, then copies
    reg[ID] = world.entry
    const made = fakeCtx(world, calls)
    withCard({ inTree: true })
    await H.copyEqualsSpoken(made, ID)
    expect(failed(made)).toEqual([])
    // the reading itself: the card on screen, then a rendered drawing in it; null with no card on screen
    expect(H.cardHoldsDrawing(ID)).toBe(true)
    const doc = G['document'] as Record<string, unknown>
    doc['querySelectorAll'] = (): unknown[] => []
    expect(H.cardHoldsDrawing(ID)).toBeNull()
  })

  it('reads the text the page wrote, never the system pasteboard another run shares: a copy written over it after the press passes; a page that wrote none fails (S14-green)', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    const clipboard = (G['navigator'] as { clipboard: Record<string, unknown> }).clipboard
    const write = clipboard['writeText']
    // another run's copy lands on the shared pasteboard just after this one's
    clipboard['writeText'] = async (t: string): Promise<void> => {
      await (write as (t: string) => Promise<void>)(t)
      world.pasteboard = 'Ranks by degrees advanced in the sign, 8 kārakas'
    }
    const before = clipboard['writeText']
    const copy = await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([])
    // the page's own method put back after the press
    expect(clipboard['writeText']).toBe(before)
    expect(world.pasteboard).toBe('Ranks by degrees advanced in the sign, 8 kārakas')
    // SCOPE C167: the press's answer is returned, its text the page's own write, so a step that reads the copy again
    // reads the spoken list, never the other run's copy the pasteboard now holds (detail-QA round 2, r2-3: the Strata
    // step's second read of the pasteboard found a Strands copy there)
    expect([copy.state, copy.text]).toEqual(['copied', LINES.join('\n')])
    expect(await ctx.app.evaluate(({ clipboard: board }: { clipboard: { readText: () => string } }) => board.readText())).not.toBe(copy.text)
    // `pressCopy` alone, as the Sandhi Ladder's steps press it: the page's write again, the pasteboard another run's
    const again = await H.pressCopy(ctx, ID)
    expect([again.state, again.text, world.pasteboard]).toEqual(['copied', LINES.join('\n'), 'Ranks by degrees advanced in the sign, 8 kārakas'])
    // a press whose page writes nothing: no text, whatever the pasteboard holds
    world.pasteboard = LINES.join('\n')
    clipboard['writeText'] = async (): Promise<void> => undefined
    const none = fakeCtx(world, calls)
    const locate = none.page.locator
    none.page.locator = (sel) => ({
      ...locate(sel),
      click: async () => {
        world.copy = 'copied'
        world.rest = 2
        for (const tell of world.pressed) tell()
      },
    })
    withCard({ inTree: true })
    world.announce = ''
    await H.copyEqualsSpoken(none, ID)
    expect(failed(none)).toContain(`${ID}: Copy as text is the spoken list, line for line (2 lines) (the press wrote no text)`)
  })

  it('a press that does nothing fails, its button and the words an earlier press left in the region not read as its answer', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    const locate = ctx.page.locator
    ctx.page.locator = (sel) => ({ ...locate(sel), click: async () => void calls.push('click (nothing happens)') })
    world.copy = 'copied'
    world.rest = 1
    world.live = 'Copied Kit demo as text'
    await H.copyEqualsSpoken(ctx, ID)
    // and nothing written: the list was never copied
    expect(failed(ctx)).toEqual([
      `${ID}: Copy as text reached copied (idle)`,
      `${ID}: the copy is announced: “” (the live region took no words after the press)`,
      `${ID}: Copy as text is the spoken list, line for line (2 lines) (the press wrote no text)`,
    ])
  })

  it('reads the state the press itself caused, never the attribute later: on a page so slow the button is back at rest before the read, the copy still reached copied (S14-green)', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    const locate = ctx.page.locator
    ctx.page.locator = (sel) => ({
      ...locate(sel),
      click: async () => {
        await (locate(sel) as { click: () => Promise<void> }).click()
        // the 1.2 s over before the helper reads anything
        world.copy = 'idle'
        world.rest = null
      },
    })
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([])
    expect(ctx.checks).toContainEqual([true, `${ID}: Copy as text reached copied (copied)`])
  })

  it('a button that never comes back to rest after its press fails a check of its own (IK.md §11’s 1.2 s)', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    const locate = ctx.page.locator
    ctx.page.locator = (sel) => ({
      ...locate(sel),
      click: async () => {
        await (locate(sel) as { click: () => Promise<void> }).click()
        world.rest = null
      },
    })
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([`${ID}: Copy as text back at rest within 5 s of its press`])
  })

  it('fails a copy no one hears, a list out of the tree (review 2: aria-hidden while claimed), and a description cut short', async () => {
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: false, desc: { want: 'Wheel: 9 grahas Mahādaśā lane: 9 periods', got: 'Wheel: 9 grahas' } })
    world.announce = ''
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([
      `${ID}: the copy is announced: “” (the live region took no words after the press)`,
      `${ID}: the spoken list is in the accessibility tree, a screen reader reaching each of its 2 lines (not in the tree: hidden or aria-hidden)`,
      `${ID}: no description in the card cut short by the browser (svg.inst-svg described by 13 of its 34 characters)`,
    ])
    // axTree returns the card's snapshot as it was, and checks the tree as it is
    const ax = fakeCtx(world, calls)
    withCard({ inTree: true })
    expect(await H.axTree(ax, ID)).toBe('- group "Kit demo"')
    expect(failed(ax)).toEqual([])
    expect(ax.checks.map(([, m]) => m)).toContain(`${ID}: the spoken list is in the accessibility tree, a screen reader reaching each of its 2 lines in the axTree pass`)
  })

  it('a copy that is not the list names its first line that differs (S14)', async () => {
    expect(H.firstLineDiffering(['a', 'b'], 'a\nb')).toBe('')
    expect(H.firstLineDiffering(['a', 'b'], 'a\nc')).toBe('line 2: spoken “b”, copied “c”')
    expect(H.firstLineDiffering(['a', 'b'], 'a')).toBe('line 2: spoken “b”, copied nothing')
    expect(H.firstLineDiffering(['a', 'b'], 'a\nb\nc')).toBe('line 3: spoken nothing, copied “c”')
    expect(H.firstLineDiffering(['a', 'b'], null)).toBe('the press wrote no text')
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    world.clipboard = `${LINES[0]}\nNo spoken line`
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([`${ID}: Copy as text is the spoken list, line for line (2 lines) (line 2: spoken “${LINES[1]}”, copied “No spoken line”)`])
  })

  it('presses only once the live region has stood quiet past the app’s 250 ms debounce, so words asked before the press never overtake the copy’s (S17: 1 press in 13 silent)', async () => {
    expect(H.ANNOUNCE_QUIET_MS).toBe(300)
    // words asked just before the press: they are spoken in the first wait, so the press waits again
    const ctx = fakeCtx(world, calls)
    withCard({ inTree: true })
    let waits = 0
    ctx.page.waitForTimeout = async (ms: number) => {
      calls.push(`wait ${ms}`)
      if (++waits > 1) return
      for (const said of ['', 'Probe: 12:00']) {
        world.live = said
        for (const tell of world.hearing) tell()
      }
    }
    await H.copyEqualsSpoken(ctx, ID)
    expect(failed(ctx)).toEqual([])
    expect(calls.filter((c) => c.startsWith('wait') || c.startsWith('click'))).toEqual(['wait 300', 'wait 300', `click [data-inst="${ID}"] .inst-h button[aria-label$=" as text"]`])
    // a region never quiet: the press goes ahead after ten waits, and a copy then not heard says so
    const busy = fakeCtx(world, calls)
    withCard({ inTree: true })
    calls.length = 0
    busy.page.waitForTimeout = async (ms: number) => {
      calls.push(`wait ${ms}`)
      world.live = `Probe ${calls.length}`
      for (const tell of world.hearing) tell()
    }
    world.announce = ''
    await H.copyEqualsSpoken(busy, ID)
    expect(calls.filter((c) => c.startsWith('wait'))).toHaveLength(10)
    expect(failed(busy)).toEqual([`${ID}: the copy is announced: “” (the live region took no words after the press); the live region never stood quiet 300 ms before the press`])
    // the region's watch ends with the wait
    expect(world.hearing).toEqual([])
  })
})

describe('stateCoverage (T-STATE)', () => {
  const audit = { away: async () => undefined, back: async () => undefined, keys: ['ArrowRight'], drag: async () => undefined }
  const perf = { cold: remount }
  /** The second chart as the fixture holds it (test/fixtures/instrument-states.json, IC.md §16). */
  const SECOND = (JSON.parse(readFileSync('test/fixtures/instrument-states.json', 'utf8')) as { secondChart: { input: { name: string; place: { lat: number; lon: number } }; engine: { jdUt: number } } }).secondChart
  /** The chart the step's tab holds before a state is set: another instant and place than the second chart's. */
  const FIRST = { unknownTime: false, polar: false, jdUt: 2448000.25, place: { lat: 51.5, lon: -0.12 } }
  /** The companion the noon scan covers, shown or not, and the words it writes. */
  const COMPANION = '.companion'
  let companion = { shown: true, text: 'Mo Cn 16°28′ to Cn 28°23′' }
  /** The card the noon scan covers (`withCard`'s), the first of the step's scopes. */
  const CARD = `[data-inst="${ID}"]`
  /** The inspector beside the chart: its focus (null: its empty panel) and its rows' words. */
  let inspector: { kind: string | null; rows: string[] } = { kind: null, rows: [] }
  /** The step's focus for the noon scan: a graha selected, the inspector showing its rows; `selects: false` selects nothing. */
  const focusOf =
    (log: string[], selects = true, row = 'Longitude Cn 16°28′ to Cn 28°23′') =>
    async () => {
      log.push('focus')
      if (selects) inspector = { kind: 'Graha', rows: [row] }
    }
  /** Puts a covered state on the page (`on`) or takes it off: what T-STATE reads to know it holds. */
  const take = (name: string, on: boolean): void => {
    if (name === 'labels=hi') {
      world.settings.display.labels.script = on ? 'hi' : 'en'
      world.drawn = on ? 'सू चं मं' : 'Su Mo Ma'
    } else if (name === 'second chart') world.chart = on ? { ...FIRST, jdUt: SECOND.engine.jdUt, place: { lat: SECOND.input.place.lat, lon: SECOND.input.place.lon } } : FIRST
    else if (name === 'unknown time') world.chart = { ...FIRST, unknownTime: on }
    else if (name === 'polar place') world.chart = { ...FIRST, polar: on }
    else if (name === 'reduced motion') world.reduced = on
  }
  /** A state's setter, logged; `takes: false` is a setter that does nothing to the page (the harness's setMode before review 2). */
  const setter =
    (name: string, log: string[], takes = true) =>
    async () => {
      log.push(`set ${name}`)
      if (takes) take(name, true)
      return async () => {
        log.push(`restore ${name}`)
        take(name, false)
      }
    }
  /** The step's T-EQ, logged per mode × state; `bad` fails it there. */
  const eqOf =
    (ctx: Ctx, log: string[], bad: string | null = null) =>
    async (mode: string, state: string) => {
      log.push(`eq ${mode} · ${state}`)
      ctx.check(`${mode} · ${state}` !== bad, `${ID}: ${mode} · ${state}: the instrument equals its companion`)
    }
  /** The options every run gives (the scopes of the noon scan, the companion, T-EQ, the inspector's focus), over `o`. */
  const opts = (ctx: Ctx, log: string[], o: Record<string, unknown>): Record<string, unknown> => ({ audit, perf, noonScopes: [CARD], companion: COMPANION, eq: eqOf(ctx, log), focus: focusOf(log), ...o })
  /** A mode × state's check as it reads where T-EQ recorded its one check and the unknown time's scan had all it needs. */
  const summary = (mode: string, state: string, failures: number): string =>
    `${ID}: ${mode} · ${state}: audited, held to T-EQ (1 checks), held to Copy as text = the spoken list, measured (first paint 12.0 ms at 1440, 12.0 ms at 1280)${state === 'unknown time' ? ', scanned for noon values in both numeral systems (the companion, the inspector at a focus)' : ''}, ${failures} failures`
  /** The scopes the noon scan covers with the companion and the inspector added, and the elements each found. */
  const SCOPES = [CARD, COMPANION, 'aside.inspector']
  beforeEach(() => {
    world.chart = FIRST
    companion = { shown: true, text: 'Mo Cn 16°28′ to Cn 28°23′' }
    inspector = { kind: null, rows: [] }
    // the card with its spoken list (Copy as text is held to it in each state), and the companion beside it
    withCard({ inTree: true })
    const el: Record<string, unknown> = {
      nodeType: 1,
      tagName: 'DIV',
      localName: 'div',
      classList: ['companion'],
      children: [],
      getAttribute: () => null,
      querySelectorAll: () => [],
      getClientRects: () => (companion.shown ? [1] : []),
    }
    Object.defineProperty(el, 'textContent', { get: () => companion.text })
    Object.defineProperty(el, 'childNodes', { get: () => [{ nodeType: 3, textContent: companion.text }] })
    el['cloneNode'] = () => el
    // the inspector (components/Inspector.tsx): its head's focus kind and Clear button where it holds a focus, its
    // body's rows, and its words for the noon scan
    const ins: Record<string, unknown> = {
      nodeType: 1,
      tagName: 'ASIDE',
      localName: 'aside',
      classList: ['inspector'],
      children: [],
      getAttribute: () => null,
      getClientRects: () => [1],
      querySelector: (q: string) => (q === '.ins-clear' ? (inspector.kind ? {} : null) : q === '.ins-h .v' ? { textContent: inspector.kind ?? 'None' } : null),
      querySelectorAll: (q: string) => (q === '.ins-body dt, .ins-body tr, .ins-body li' ? inspector.rows.map((textContent) => ({ textContent })) : []),
    }
    const insText = (): string => `Focus ${inspector.kind ?? 'None'} ${inspector.rows.join(' ')}`
    Object.defineProperty(ins, 'textContent', { get: insText })
    Object.defineProperty(ins, 'childNodes', { get: () => [{ nodeType: 3, textContent: insText() }] })
    ins['cloneNode'] = () => ins
    const doc = G['document'] as Record<string, unknown>
    const was = doc['querySelectorAll'] as (sel: string) => unknown[]
    doc['querySelectorAll'] = (sel: string) => (sel === COMPANION ? [el] : sel === 'aside.inspector' ? [ins] : was(sel))
  })

  it('requires the five covered states (the second chart among them), a declared mode, the scopes of the noon scan, the companion and the step’s T-EQ', async () => {
    expect(H.COVERED_STATES).toEqual(['second chart', 'labels=hi', 'unknown time', 'polar place', 'reduced motion'])
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    await H.stateCoverage(ctx, ID, { modes: {}, states: { 'labels=hi': setter('hi', log) }, audit, perf })
    expect(failed(ctx)).toEqual([
      `${ID}: state coverage of 0 declared views, segments and modes under second chart, labels=hi, unknown time, polar place, reduced motion (none declared) (no setter for second chart, unknown time, polar place, reduced motion) (no scopes for the noon scan) (no companion named) (no T-EQ given) (no inspector focus given)`,
    ])
    // the second chart is the fixture's, as the engine computes it
    expect(H.secondChart()).toEqual({ name: SECOND.input.name, jdUt: SECOND.engine.jdUt, lat: SECOND.input.place.lat, lon: SECOND.input.place.lon })
  })

  it('audits, holds to T-EQ and to Copy as text, measures and (under the unknown time) scans each mode in each state, a check each, the state restored', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    const modes = { Wheel: async () => log.push('enter Wheel'), Year: async () => log.push('enter Year') }
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes, states }))
    expect(failed(ctx)).toEqual([])
    const summaries = ctx.checks.map(([, m]) => m).filter((m) => /^demo: (Wheel|Year) · [^:]+: audited/.test(m))
    expect(summaries).toEqual(['Wheel', 'Year'].flatMap((m) => H.COVERED_STATES.map((s) => summary(m, s, 0))))
    // T-EQ and Copy as text = the spoken list in every mode × state (review 1: once per step, in its plain state)
    expect(log.filter((l) => l.startsWith('eq '))).toEqual(['Wheel', 'Year'].flatMap((m) => H.COVERED_STATES.map((s) => `eq ${m} · ${s}`)))
    expect(ctx.checks.filter(([, m]) => m === `${ID}: Copy as text is the spoken list, line for line (2 lines)`)).toHaveLength(2 * H.COVERED_STATES.length)
    expect(ctx.checks.filter(([, m]) => m === `${ID}: the spoken list is in the accessibility tree, a screen reader reaching each of its 2 lines`)).toHaveLength(2 * H.COVERED_STATES.length)
    // the noon scan ran under the unknown time only: per mode, in the display's numerals and under Devanagari ones,
    // which are put back after it, over the scopes given, the companion and the inspector at a focus, each shown
    const PASSES = ['', ' under Devanagari numerals', '', ' under Devanagari numerals']
    const scans = ctx.checks.filter(([, m]) => m.startsWith(`${ID}: no single noon value`)).map(([, m]) => m)
    expect(scans).toEqual(PASSES.map((at) => `${ID}: no single noon value of a moving graha or a lagna in ${SCOPES.map((x) => `“${x}”`).join(', ')} and Copy as text${at}`))
    expect(ctx.checks.filter(([, m]) => m.includes('each scope of the noon scan'))).toEqual(PASSES.map((at) => [true, `${ID}: each scope of the noon scan finds a shown element${at} (${SCOPES.map((x) => `“${x}” 1`).join(', ')})`]))
    // the inspector given its focus before each pass, its rows there (INSTRUMENTS.md T-STATE: its rows are scanned)
    expect(ctx.checks.filter(([, m]) => m.includes('the inspector shows a focus'))).toEqual(PASSES.map((at) => [true, `${ID}: the inspector shows a focus with its rows for the noon scan${at} (Graha, 1 rows)`]))
    expect(log.filter((l) => l === 'focus')).toHaveLength(4)
    expect(calls.filter((c) => c.startsWith('numerals '))).toEqual(['numerals devanagari', 'numerals latin', 'numerals devanagari', 'numerals latin'])
    expect(ctx.checks).toContainEqual([true, `${ID}: the registered noon scan holds the Devanagari numerals the page writes (1 of 2 values)`])
    expect(log.slice(0, 4)).toEqual(['set second chart', 'enter Wheel', 'eq Wheel · second chart', 'restore second chart'])
    // each state checked to hold before its audit, naming what was read
    const at = `JD ${SECOND.engine.jdUt} UT, ${SECOND.input.place.lat}, ${SECOND.input.place.lon}`
    expect(ctx.checks.filter(([, m]) => m.startsWith(`${ID}: Wheel · `) && m.includes('the state holds'))).toEqual([
      [true, `${ID}: Wheel · second chart: the state holds (the active tab's chart at ${at}; the second chart, ${SECOND.input.name}, at ${at})`],
      [true, `${ID}: Wheel · labels=hi: the state holds (the stored labels hi, 3 Devanagari runs drawn in the card's body)`],
      [true, `${ID}: Wheel · unknown time: the state holds (the active tab's chart: unknown time yes, polar no)`],
      [true, `${ID}: Wheel · polar place: the state holds (the active tab's chart: unknown time no, polar yes)`],
      [true, `${ID}: Wheel · reduced motion: the state holds ((prefers-reduced-motion: reduce) matches)`],
    ])
    // the dates the birth time moves: a host that prints them and a scan that registers none fails, in both passes
    const dated = fakeCtx(world, calls)
    await H.stateCoverage(dated, ID, opts(dated, [], { modes: { Wheel: async () => undefined }, states, instants: true }))
    expect(failed(dated)).toEqual([
      `${ID}: the noon scan registers the dates the birth time moves, which its host prints (0 registered)`,
      `${ID}: the noon scan registers the dates the birth time moves, which its host prints under Devanagari numerals (0 registered)`,
      summary('Wheel', 'unknown time', 2),
    ])
  })

  it('a state whose setter did nothing fails, naming what was read, and its mode × state with it (review 2: the River’s coverage claimed four states none of which was checked)', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log, s === 'unknown time')]))
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states }))
    expect(failed(ctx)).toEqual([
      `${ID}: Wheel · second chart: the state holds (the active tab's chart at JD ${FIRST.jdUt} UT, ${FIRST.place.lat}, ${FIRST.place.lon}; the second chart, ${SECOND.input.name}, at JD ${SECOND.engine.jdUt} UT, ${SECOND.input.place.lat}, ${SECOND.input.place.lon})`,
      summary('Wheel', 'second chart', 1),
      `${ID}: Wheel · labels=hi: the state holds (the stored labels en, 0 Devanagari runs drawn in the card's body)`,
      summary('Wheel', 'labels=hi', 1),
      `${ID}: Wheel · polar place: the state holds (the active tab's chart: unknown time no, polar no)`,
      summary('Wheel', 'polar place', 1),
      `${ID}: Wheel · reduced motion: the state holds ((prefers-reduced-motion: reduce) does not match)`,
      summary('Wheel', 'reduced motion', 1),
    ])
    // the second chart at its instant to the engine's last digit and at its place, or it is another chart
    world.chart = { ...FIRST, jdUt: SECOND.engine.jdUt + 1e-8, place: { lat: SECOND.input.place.lat, lon: SECOND.input.place.lon } }
    const near = fakeCtx(world, calls)
    expect((await H.stateHolds(near, ID, 'second chart'))?.ok).toBe(false)
    world.chart = { ...FIRST, jdUt: SECOND.engine.jdUt, place: { lat: SECOND.input.place.lat, lon: 77.21 } }
    expect((await H.stateHolds(near, ID, 'second chart'))?.ok).toBe(false)
    // a chart read with no instant or place (the kit's activeChart before it gave them) cannot be told: it fails
    world.chart = { unknownTime: false, polar: false }
    expect(await H.stateHolds(near, ID, 'second chart')).toEqual({
      ok: false,
      read: `the active tab's chart read with no instant or place (window.__verify.activeChart gives jdUt undefined, place null); the second chart, ${SECOND.input.name}, is at JD ${SECOND.engine.jdUt} UT`,
    })
    // the labels stored but nothing drawn in Devanagari, and no chart tab to read, fail too
    world.settings.display.labels.script = 'hi'
    world.chart = null
    const none = fakeCtx(world, calls)
    expect(await H.stateHolds(none, ID, 'labels=hi')).toEqual({ ok: false, read: `the stored labels hi, 0 Devanagari runs drawn in the card's body` })
    expect(await H.stateHolds(none, ID, 'unknown time')).toEqual({ ok: false, read: 'no active chart read (window.__verify.activeChart)' })
    expect(await H.stateHolds(none, ID, 'second chart')).toEqual({ ok: false, read: 'no active chart read (window.__verify.activeChart)' })
    // a package's own state is not the kit's to read
    expect(await H.stateHolds(none, ID, 'increase contrast')).toBeNull()
  })

  it('T-EQ failing in one mode × state, Copy as text other than the spoken list, or a companion not shown under the unknown time, fails that mode × state', async () => {
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    const eq = fakeCtx(world, calls)
    await H.stateCoverage(eq, ID, opts(eq, log, { modes: { Wheel: async () => undefined }, states, eq: eqOf(eq, log, 'Wheel · polar place') }))
    expect(failed(eq)).toEqual([`${ID}: Wheel · polar place: the instrument equals its companion`, summary('Wheel', 'polar place', 1)])
    // Copy as text writes one line short of the list: every state fails it
    world.clipboard = LINES[0]!
    const copy = fakeCtx(world, calls)
    await H.stateCoverage(copy, ID, opts(copy, log, { modes: { Wheel: async () => undefined }, states }))
    expect(failed(copy).filter((m) => m.includes(': audited, '))).toEqual(H.COVERED_STATES.map((s) => summary('Wheel', s, 1)))
    expect(failed(copy).filter((m) => m === `${ID}: Copy as text is the spoken list, line for line (2 lines) (line 2: spoken “${LINES[1]}”, copied nothing)`)).toHaveLength(H.COVERED_STATES.length)
    world.clipboard = LINES.join('\n')
    // the companion hidden under the unknown time: what is scanned there is not what a reader sees, in either pass
    companion.shown = false
    const hidden = fakeCtx(world, calls)
    await H.stateCoverage(hidden, ID, opts(hidden, log, { modes: { Wheel: async () => undefined }, states }))
    const found = `(“${CARD}” 1, “${COMPANION}” 0, “aside.inspector” 1)`
    expect(failed(hidden)).toEqual([
      `${ID}: each scope of the noon scan finds a shown element ${found}`,
      `${ID}: each scope of the noon scan finds a shown element under Devanagari numerals ${found}`,
      summary('Wheel', 'unknown time', 2),
    ])
  })

  it('says what ran: a T-EQ not given, or one that recorded no check, fails each mode × state, never `held to T-EQ` (review 2: every state line claimed a T-EQ that never ran)', async () => {
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    const none = fakeCtx(world, calls)
    await H.stateCoverage(none, ID, opts(none, log, { modes: { Wheel: async () => undefined }, states, eq: undefined }))
    const line = (state: string, eq: string, failures: number): string =>
      `${ID}: Wheel · ${state}: audited, ${eq}, held to Copy as text = the spoken list, measured (first paint 12.0 ms at 1440, 12.0 ms at 1280)${state === 'unknown time' ? ', scanned for noon values in both numeral systems (the companion, the inspector at a focus)' : ''}, ${failures} failures`
    expect(failed(none).slice(1)).toEqual(H.COVERED_STATES.map((s) => line(s, 'no T-EQ (none given)', 0)))
    // a T-EQ that compares nothing: it ran, recorded no check, and fails
    const silent = fakeCtx(world, calls)
    await H.stateCoverage(silent, ID, opts(silent, log, { modes: { Wheel: async () => undefined }, states, eq: async () => undefined }))
    expect(failed(silent)).toEqual(H.COVERED_STATES.flatMap((s) => [`${ID}: Wheel · ${s}: the step's T-EQ ran and recorded no check`, line(s, 'held to T-EQ (0 checks)', 1)]))
  })

  it('under the unknown time the inspector is scanned at a focus the step gives, with rows (review 2: its empty panel was scanned); none given, or one that selects nothing, fails', async () => {
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    // a focus that selects nothing: the inspector's empty panel is no focus, in either pass
    const empty = fakeCtx(world, calls)
    await H.stateCoverage(empty, ID, opts(empty, log, { modes: { Wheel: async () => undefined }, states, focus: focusOf(log, false) }))
    expect(failed(empty)).toEqual([
      `${ID}: the inspector shows a focus with its rows for the noon scan (no focus: its empty panel)`,
      `${ID}: the inspector shows a focus with its rows for the noon scan under Devanagari numerals (no focus: its empty panel)`,
      summary('Wheel', 'unknown time', 2),
    ])
    // no focus given: the coverage fails, and so does the unknown time's line, saying so
    const none = fakeCtx(world, calls)
    await H.stateCoverage(none, ID, opts(none, log, { modes: { Wheel: async () => undefined }, states, focus: undefined }))
    expect(failed(none)[0]).toMatch(/\(no inspector focus given\)$/)
    expect(failed(none).slice(1)).toEqual([summary('Wheel', 'unknown time', 0).replace('the inspector at a focus', 'no inspector focus given')])
    // the inspector's rows are scanned: a single noon value there is found, named
    inspector = { kind: null, rows: [] }
    const leak = fakeCtx(world, calls)
    await H.stateCoverage(leak, ID, opts(leak, log, { modes: { Wheel: async () => undefined }, states, focus: focusOf(log, true, 'Longitude Cn 22°10′') }))
    expect(failed(leak)[0]).toBe(`${ID}: no single noon value of a moving graha or a lagna in ${SCOPES.map((x) => `“${x}”`).join(', ')} and Copy as text (Mo D°MM′ in sign 22°10′ in aside.inspector [0] aside.inspector)`)
  })

  it('a state of the package’s own is read by the step’s o.holds; with none it fails, never reads as covered (review 2: the River’s numerals=devanagari and increase contrast)', async () => {
    const log: string[] = []
    const states = { ...Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)])), 'increase contrast': setter('increase contrast', log) }
    const ctx = fakeCtx(world, calls)
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states }))
    expect(failed(ctx)).toEqual([
      `${ID}: Wheel · increase contrast: the state holds (not read: a state of the package’s own is read by its o.holds, and none is given)`,
      summary('Wheel', 'increase contrast', 1),
    ])
    const read = fakeCtx(world, calls)
    await H.stateCoverage(read, ID, opts(read, log, { modes: { Wheel: async () => undefined }, states, holds: { 'increase contrast': async () => ({ ok: true, read: 'the theme hc-light' }) } }))
    expect(failed(read)).toEqual([])
  })

  it('a view’s own reading of a state is used in place of the kit’s (S15: the Orrery’s place is its view’s, not the chart’s birthplace); a reading of nothing fails', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    // the polar setter moves the view's place, not the active chart: the kit's reading would say no polar warning
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log, s !== 'polar place')]))
    const read: string[] = []
    const holds = {
      'polar place': async () => {
        read.push('the view’s place')
        return { ok: true, read: 'the view’s place 69.65° N, no sunrise on the day' }
      },
    }
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states, holds }))
    expect(failed(ctx)).toEqual([])
    expect(read).toEqual(['the view’s place'])
    expect(ctx.checks).toContainEqual([true, `${ID}: Wheel · polar place: the state holds (the view’s place 69.65° N, no sunrise on the day; the view’s own reading)`])
    // the kit's reading for every other state
    expect(ctx.checks).toContainEqual([true, `${ID}: Wheel · unknown time: the state holds (the active tab's chart: unknown time yes, polar no)`])
    const nothing = fakeCtx(world, calls)
    await H.stateCoverage(nothing, ID, opts(nothing, log, { modes: { Wheel: async () => undefined }, states, holds: { 'polar place': async () => null } }))
    expect(failed(nothing)).toEqual([`${ID}: Wheel · polar place: the state holds (nothing read; the view’s own reading)`, summary('Wheel', 'polar place', 1)])
  })

  it('a scan registered in Latin digits fails under Devanagari numerals (review 1: four instruments scanned a Devanagari page in Latin); the numerals are put back', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    world.entry.noon = { ends: [], values: [{ graha: 'Mo', format: 'D°MM′ in sign', text: '22°10′' }], instants: [] }
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states }))
    expect(failed(ctx)).toEqual([`${ID}: the registered noon scan holds the Devanagari numerals the page writes (0 of 1 values)`, summary('Wheel', 'unknown time', 1)])
    expect(world.settings.display.format.numerals).toBe('latin')
  })

  it('a numerals switch that never reaches Devanagari fails a check and runs no Latin pass under the Devanagari name (review 2)', async () => {
    const ctx = fakeCtx(world, calls)
    // Settings refuses the change: the stored numerals stay Latin
    ctx.setNumerals = async (v) => {
      calls.push(`numerals ${v} (refused)`)
    }
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states }))
    expect(failed(ctx)).toEqual([`${ID}: the display writes Devanagari numerals for the second noon pass (the stored numerals latin)`, summary('Wheel', 'unknown time', 1)])
    // the scan ran once, in the display's numerals: none under the Devanagari name
    expect(ctx.checks.filter(([, m]) => m.startsWith(`${ID}: no single noon value`)).map(([, m]) => m.endsWith('under Devanagari numerals'))).toEqual([false])
    expect(ctx.checks).toContainEqual([true, `${ID}: the numerals put back to latin after the Devanagari noon pass (latin)`])
  })

  it('a noon value in the companion fails under the unknown time, named there (it is scanned though the step named only the instrument); the state is restored when a helper throws', async () => {
    const ctx = fakeCtx(world, calls)
    const log: string[] = []
    const states = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log)]))
    companion.text = 'Mo 22°10′'
    await H.stateCoverage(ctx, ID, opts(ctx, log, { modes: { Wheel: async () => undefined }, states }))
    const named = SCOPES.map((x) => `“${x}”`).join(', ')
    expect(failed(ctx)).toEqual([
      `${ID}: no single noon value of a moving graha or a lagna in ${named} and Copy as text (Mo D°MM′ in sign 22°10′ in ${COMPANION} [0] div.companion)`,
      `${ID}: no single noon value of a moving graha or a lagna in ${named} and Copy as text under Devanagari numerals (Mo D°MM′ in sign 22°10′ in ${COMPANION} [0] div.companion)`,
      summary('Wheel', 'unknown time', 2),
    ])
    const thrown = fakeCtx(world, calls)
    const log2: string[] = []
    const st2 = Object.fromEntries(H.COVERED_STATES.map((s) => [s, setter(s, log2)]))
    const enter = async (): Promise<void> => {
      throw new Error('the mode would not open')
    }
    await expect(H.stateCoverage(thrown, ID, opts(thrown, log2, { modes: { Wheel: enter }, states: st2 }))).rejects.toThrow('the mode would not open')
    expect(log2).toEqual(['set second chart', 'restore second chart'])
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

describe('checkFrames (T-ANG, T-TIME)', () => {
  /** The drawing's one mark of the sky frame, Mo's circle at `lon`. */
  function drawMo(lon: number): void {
    const f = sky('anticlockwise')
    world.entry.frameDefs = { sky: { kind: 'circle', f } }
    const [cx, cy] = circlePoint(f, lon, 150)
    const a: Record<string, string> = { 'data-frame': 'sky', 'data-id': 'Mo', cx: String(cx), cy: String(cy) }
    const mo = { tagName: 'circle', getAttribute: (n: string) => a[n] ?? null, attributes: Object.entries(a).map(([name, value]) => ({ name, value })) }
    ;(G['document'] as Record<string, unknown>)['querySelector'] = (sel: string) => (sel.endsWith('svg.inst-svg') ? { querySelectorAll: () => [mo] } : null)
  }

  it('reads each mark against the engine’s value; a frame given no engine value is checked against nothing, and fails (SCOPE C83)', async () => {
    drawMo(112.25)
    const ok = fakeCtx(world, calls)
    await H.checkFrames(ok, ID, { sky: { values: { Mo: 112.25 }, tol: 0.01 } })
    expect(failed(ok)).toEqual([])
    expect(ok.checks).toEqual([[true, `${ID}: frame sky read from the drawn geometry, 1 marks, 1 engine values within 0.01`]])
    const off = fakeCtx(world, calls)
    await H.checkFrames(off, ID, { sky: { values: { Mo: 112.5 }, tol: 0.01 } })
    expect(failed(off)).toHaveLength(1)
    const nothing = fakeCtx(world, calls)
    await H.checkFrames(nothing, ID, { sky: { values: {}, tol: 0.01 } })
    expect(failed(nothing)).toEqual([`${ID}: frame sky read from the drawn geometry, 1 marks, 0 engine values within 0.01 (no engine value given)`])
  })

  it('a frame check given no tolerance fails, naming it: a mark 5° off is never read as within `undefined` (SCOPE C83)', async () => {
    drawMo(112.25)
    const none = fakeCtx(world, calls)
    await H.checkFrames(none, ID, { sky: { values: { Mo: 117.25 } } as unknown as { values: Record<string, number>; tol: number } })
    const [msg] = failed(none)
    expect(failed(none)).toHaveLength(1)
    expect(msg).toContain('no tolerance: tol is undefined, not a number')
    const nullSec = fakeCtx(world, calls)
    await H.checkFrames(nullSec, ID, { sky: { values: { Mo: 112.25 }, tol: 0.01, tolSec: null } as unknown as { values: Record<string, number>; tol: number } })
    expect(failed(nullSec)).toEqual([`${ID}: frame sky read from the drawn geometry, 1 marks, 1 engine values within 0.01 (no tolerance: tolSec is null, not a number)`])
  })
})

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

describe('the harness’s ASCII names (test/e2e/lib/harness.mjs ASCII_NAMES)', () => {
  const src = readFileSync('test/e2e/lib/harness.mjs', 'utf8')
  const body = /const ASCII_NAMES = \[([\s\S]*?)\n\]/.exec(src)?.[1] ?? ''
  const pairs = [...body.matchAll(/\['([^']+)', '([^']+)'\]/g)].map((m) => [m[1]!, m[2]!] as const)
  const engine = readFileSync('src/engine/vargas.ts', 'utf8')
  const PARTS = ['Durvasa', 'Sanatana', 'Manushya', 'Rakshasa', 'Varuna', 'Vayu', 'Isana', 'Ganesa', 'Aswini Kumara', 'Vishnu']

  it('holds the parts of a varga’s sign the engine names in ASCII, each beside the IAST the app writes for it (S12-BT-b2fix1)', () => {
    const named = new Map(pairs)
    for (const ascii of PARTS) {
      expect(engine).toContain(`'${ascii}'`)
      const iast = named.get(ascii)
      expect(iast, ascii).toBeDefined()
      const vargas = SHODASHAVARGA_KEYS.filter((v) => deityIast(v, ascii) !== undefined)
      expect(vargas.length, ascii).toBeGreaterThan(0)
      for (const v of vargas) expect(deityIast(v, ascii), `${v} ${ascii}`).toBe(iast)
    }
  })

  it('holds every pair of the tables written in IAST in every mode whose ASCII IAST never writes, the D60 aṃśas’ and saṃvatsaras’ included, and only the app’s own pairs (review 1 of wave 3: Lakshmi, Poorna, Yaksha; review 2: Marutwan, Kshiteesa, Shukla)', () => {
    const names = readFileSync('src/renderer/src/model/vargaNames.ts', 'utf8')
    const table = (name: string): Map<string, string> => {
      const body = new RegExp(`const ${name}: Readonly<Record<string, string>> = \\{([\\s\\S]*?)\\n\\}`).exec(names)?.[1] ?? ''
      return new Map([...body.matchAll(/^\s*(?:'([^']+)'|(\w+)): '([^']+)',$/gm)].map((m) => [m[1] ?? m[2]!, m[3]!]))
    }
    const vargas = ['DEITY_IAST', 'D20_IAST', 'GRADE_IAST', 'AMSA_GROUP_IAST', 'D60_IAST'].map(table)
    for (const t of vargas) expect(t.size).toBeGreaterThan(7)
    // the saṃvatsaras as every caller writes them: in `sanskritMode`, never English mode (Panchanga, PanchangaBlock)
    const samvatsara = new Map(SAMVATSARA_NAMES.map((ascii, i) => [ascii, samvatsaraName(i, 'iast')]))
    expect(samvatsara.size).toBe(60)
    for (const caller of ['src/renderer/src/views/Panchanga.tsx', 'src/renderer/src/components/PanchangaBlock.tsx']) {
      const calls = [...readFileSync(caller, 'utf8').matchAll(/samvatsaraName\([^,]+, (\w+)\)/g)].map((m) => m[1])
      expect(calls.length, caller).toBeGreaterThan(0)
      expect(new Set(calls), caller).toEqual(new Set(['sm']))
    }
    const tables = [...vargas, samvatsara]
    const iast = new Set(tables.flatMap((t) => [...t.values()]))
    const NEVER_IAST = /sh|w|ee|oo|aa|chch|ng|nj/i
    // each ASCII of the rule with every IAST the tables give it (`Pingala`: D20's Piṅgalā, the saṃvatsara Piṅgala)
    const want = new Map<string, Set<string>>()
    for (const t of tables) for (const [ascii, i] of t) if (ascii !== i && !iast.has(ascii) && NEVER_IAST.test(ascii)) want.set(ascii, (want.get(ascii) ?? new Set()).add(i))
    const named = new Map(pairs)
    expect([...want].filter(([a, i]) => !i.has(named.get(a) ?? ''))).toEqual([])
    expect(want.get('Pingala')).toEqual(new Set(['Piṅgalā', 'Piṅgala']))
    // each pair after Rahu and cakra is a table's own (its IAST one the tables give that spelling)
    for (const [a, i] of pairs.slice(3)) expect(tables.some((t) => t.get(a) === i), a).toBe(true)
    expect(want.size).toBe(58)
    expect(pairs).toHaveLength(67)
  })
})

describe('what the window shows of an element (test/e2e/lib/boxes.mjs visibleBox), and T-TRAD’s viewport', () => {
  /** The shell's main area: it scrolls, its foot at 828 px, above the time bar (48 px) and the status line (24 px). */
  const MAIN = { top: 0, left: 0, bottom: 828, right: 1440 }
  /** An element at `box` in the main area (its parent, which clips), the main area in the body (which does not). */
  const inMain = (box: { top: number; left: number; bottom: number; right: number }): Record<string, unknown> => {
    const rect = (b: typeof box) => () => ({ ...b, width: b.right - b.left, height: b.bottom - b.top })
    const body = { getBoundingClientRect: rect({ top: 0, left: 0, bottom: 900, right: 1440 }), parentElement: null, clips: false }
    const main = { getBoundingClientRect: rect(MAIN), parentElement: body, clips: true }
    return { getBoundingClientRect: rect(box), parentElement: main }
  }
  /** The page's styles: an element that clips scrolls (`overflow: auto`), any other shows its overflow. */
  const styles = (): void => {
    Object.defineProperty(G, 'getComputedStyle', {
      value: (e: { clips?: boolean }) => (e.clips ? { overflowX: 'auto', overflowY: 'auto' } : { overflowX: 'visible', overflowY: 'visible' }),
      configurable: true,
      writable: true,
    })
  }

  it('visibleBox: the box clipped by the viewport and by each ancestor that clips, so a part under the time bar is not shown', async () => {
    const { visibleBox } = (await import(/* @vite-ignore */ '../../../e2e/lib/boxes' + '.mjs')) as {
      visibleBox: (e: unknown) => { box: Record<string, number>; v: Record<string, number>; clip: Record<string, number> }
    }
    styles()
    // a card from 700 to 1000: the window draws to 900, the main area to 828, the region it may show in
    expect(visibleBox(inMain({ top: 700, left: 100, bottom: 1000, right: 700 }))).toEqual({
      box: { top: 700, left: 100, bottom: 1000, right: 700 },
      v: { top: 700, left: 100, bottom: 828, right: 700 },
      clip: { top: 0, left: 0, bottom: 828, right: 1440 },
    })
    // wider than the window: cut at its right edge
    expect(visibleBox(inMain({ top: 10, left: 1300, bottom: 50, right: 1600 })).v).toEqual({ top: 10, left: 1300, bottom: 50, right: 1440 })
  })

  it('a shot of several elements is the box of what the window shows of them, 8 px round it, cut to the region they show in (review 2: the karaka shot of card and table held the time bar and status line)', async () => {
    const { shownUnion, visibleBox } = (await import(/* @vite-ignore */ '../../../e2e/lib/boxes' + '.mjs')) as {
      shownUnion: (seen: readonly unknown[], pad?: number) => { clip: Record<string, number>; cut: string[] } | null
      visibleBox: (e: unknown) => unknown
    }
    styles()
    // the card running 172 px past the main area's foot, and the table beside it wholly shown
    const card = visibleBox(inMain({ top: 300, left: 20, bottom: 1000, right: 700 }))
    const table = visibleBox(inMain({ top: 120, left: 720, bottom: 600, right: 1100 }))
    expect(shownUnion([card, table])).toEqual({ clip: { x: 12, y: 112, width: 1096, height: 716 }, cut: ['172 px below'] })
    // a target the window shows nothing of adds nothing; none shown, no clip
    const gone = visibleBox(inMain({ top: 900, left: 20, bottom: 1000, right: 700 }))
    expect(shownUnion([table, gone])).toEqual({ clip: { x: 712, y: 112, width: 396, height: 496 }, cut: [] })
    expect(shownUnion([gone])).toBeNull()
  })

  /**
   * T-TRAD's page: the main area (it scrolls: its `scrollTop` moves every box in it up) holding the companion, whose
   * first content is its title, and the instrument; `scrollIntoView` on the title scrolls it whole above the main
   * area's foot.
   */
  const tradPage = (companion: { top: number; bottom: number }, title: { top: number; bottom: number }, instrument: { top: number; bottom: number }) => {
    const scroll = { y: 0 }
    const moving = (b: { top: number; bottom: number }, left = 100, right = 700) => () => ({ top: b.top - scroll.y, bottom: b.bottom - scroll.y, left, right, width: right - left, height: b.bottom - b.top })
    const body = { getBoundingClientRect: () => ({ top: 0, left: 0, bottom: 900, right: 1440, width: 1440, height: 900 }), parentElement: null, clips: false, scrollTop: 0, scrollLeft: 0 }
    const main = {
      getBoundingClientRect: () => ({ ...MAIN, width: 1440, height: 828 }),
      parentElement: body,
      clips: true,
      get scrollTop() {
        return scroll.y
      },
      set scrollTop(v: number) {
        scroll.y = v
      },
      scrollLeft: 0,
    }
    const comp: Record<string, unknown> = { getBoundingClientRect: moving(companion), parentElement: main, tagName: 'SECTION', childNodes: [], getAttribute: () => null, querySelector: () => null, closest: () => null, scrollTop: 0, scrollLeft: 0 }
    const h3 = {
      getBoundingClientRect: moving(title, 110, 300),
      parentElement: comp,
      childNodes: [{ nodeType: 3, textContent: 'Chart form' }],
      textContent: 'Chart form',
      closest: () => null,
      scrollIntoView: () => {
        scroll.y = Math.max(0, title.bottom - MAIN.bottom)
      },
    }
    comp['querySelectorAll'] = (q: string) => (q === '*' ? [h3] : [])
    const els: Record<string, unknown> = { '.companion': comp, '.inst': { getBoundingClientRect: moving(instrument), parentElement: main } }
    ;(G['document'] as Record<string, unknown>)['querySelector'] = (sel: string) => els[sel] ?? null
    const ctx = fakeCtx(world, calls)
    styles()
    const page = ctx.page as Page & { $: (sel: string) => Promise<{ evaluate: (fn: (e: unknown) => unknown) => Promise<unknown> } | null> }
    page.$ = async (sel) => (els[sel] ? { evaluate: async (fn) => fn(els[sel]) } : null)
    return { ctx, scroll }
  }
  const inViewChecks = (ctx: ReturnType<typeof fakeCtx>): [boolean, string][] => ctx.checks.filter(([, m]) => m.includes('stands in the viewport'))

  it('T-TRAD: the companion and the instrument stand in the viewport only where at least 24 px of each, across and down, is shown above the time bar (review 1: a box crossing the viewport by 1 px passed)', async () => {
    expect(H.IN_VIEW_MIN_PX).toBe(24)
    const run = async (companion: { top: number; bottom: number }, instrument: { top: number; bottom: number }): Promise<[boolean, string][]> => {
      const { ctx } = tradPage(companion, { top: companion.top + 4, bottom: companion.top + 20 }, instrument)
      // the assert pass checks both in view (its comparison with a record is no matter here)
      await H.traditionManifest(ctx, 'assert', { companion: '.companion', instrument: '.inst' })
      return inViewChecks(ctx)
    }
    const comp = (ok: boolean, shown: string, title: string): [boolean, string][] =>
      H.TRAD_SIZES.map(([w, h]) => [ok, `T-TRAD: the companion stands in the viewport at ${w} × ${h} (${shown} px shown, at least 24 each way; its first content “Chart form” ${title})`])
    const inst = (ok: boolean, shown: string): [boolean, string][] => H.TRAD_SIZES.map(([w, h]) => [ok, `T-TRAD: the instrument stands in the viewport at ${w} × ${h} (${shown} px shown; at least 24 each way)`])
    const both = (c: [boolean, string][], i: [boolean, string][]): [boolean, string][] => c.flatMap((x, k) => [x, i[k]!])
    // the companion's top 28 px shown above the main area's foot, its title whole in them: it stands in view
    expect(await run({ top: 800, bottom: 1100 }, { top: 40, bottom: 600 })).toEqual(both(comp(true, '600 × 28', '804–820 whole in it'), inst(true, '600 × 560')))
    // 18 px shown above the time bar, though its box reaches 90 px into the window: not in view
    expect(await run({ top: 810, bottom: 1100 }, { top: 40, bottom: 600 })).toEqual(both(comp(false, '600 × 18', '814–830 not whole in it'), inst(true, '600 × 560')))
    // an instrument wholly under the time bar shows nothing
    expect(await run({ top: 40, bottom: 600 }, { top: 840, bottom: 1100 })).toEqual(both(comp(true, '600 × 560', '44–60 whole in it'), inst(false, '600 × 0')))
  })

  it('T-TRAD measures the companion’s content, not its padding: 28 px of a section shown while its title is cut by the time bar fails (review 2: the Kakṣyā Chart form)', async () => {
    const { ctx } = tradPage({ top: 800, bottom: 1100 }, { top: 810, bottom: 834 }, { top: 40, bottom: 600 })
    await H.traditionManifest(ctx, 'capture', { companion: '.companion' })
    expect(inViewChecks(ctx)).toEqual(H.TRAD_SIZES.map(([w, h]) => [false, `T-TRAD: the companion stands in the viewport at ${w} × ${h} (600 × 28 px shown, at least 24 each way; its first content “Chart form” 810–834 not whole in it)`]))
  })

  it('a fold given up under a ruling is noted at rest and reached by a scroll, checked there, the scroll put back (SCOPE C57; review 2: the ruled fold failed the kit, or passed on padding)', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const { ctx, scroll } = tradPage({ top: 800, bottom: 1100 }, { top: 810, bottom: 834 }, { top: 40, bottom: 600 })
    await H.traditionManifest(ctx, 'capture', { companion: '.companion', fold: { ruling: 'SCOPE C57' } })
    const notes = log.mock.calls.map(([m]) => String(m)).filter((m) => m.includes('T-TRAD'))
    log.mockRestore()
    const AT_REST = '600 × 28 px shown, at least 24 each way; its first content “Chart form” 810–834 not whole in it'
    expect(notes).toEqual(H.TRAD_SIZES.map(([w, h]) => `  note T-TRAD: at ${w} × ${h} the companion's fold is given up under SCOPE C57: at rest ${AT_REST}`))
    expect(inViewChecks(ctx)).toEqual(
      H.TRAD_SIZES.map(([w, h]) => [true, `T-TRAD: the companion stands in the viewport at ${w} × ${h} once its first content is scrolled into view, 6 px (600 × 34 px shown, at least 24 each way; its first content “Chart form” 804–828 whole in it; at rest not, its fold given up under SCOPE C57)`]),
    )
    expect(scroll.y).toBe(0)
    // a ruling for 1440 only: at 1280 the fold is not given up, and the companion at rest fails there
    const one = tradPage({ top: 800, bottom: 1100 }, { top: 810, bottom: 834 }, { top: 40, bottom: 600 })
    await H.traditionManifest(one.ctx, 'capture', { companion: '.companion', fold: { ruling: 'SCOPE C57', sizes: [1440] } })
    expect(inViewChecks(one.ctx).map(([ok]) => ok)).toEqual([false, true])
    // a fold given up under no ruling is refused
    const bare = tradPage({ top: 40, bottom: 600 }, { top: 44, bottom: 60 }, { top: 40, bottom: 600 })
    await H.traditionManifest(bare.ctx, 'capture', { companion: '.companion', fold: { sizes: [1280] } })
    expect(failed(bare.ctx)).toEqual(['T-TRAD: the fold given up names its ruling ({"sizes":[1280]})'])
  })
})

describe('the harness’s settings as a step begins (test/e2e/lib/harness.mjs settledRead; the shell’s request, wave 3)', () => {
  it('are read until two reads 350 ms apart agree, longer than the app’s debounced display save, within about 3 s; else the last read', async () => {
    const { settledRead, SETTINGS_SETTLE_MS, SETTINGS_SETTLE_TRIES } = (await import(/* @vite-ignore */ '../../../e2e/lib/harness' + '.mjs')) as {
      settledRead: (read: () => Promise<unknown>, wait: (ms: number) => Promise<void>) => Promise<unknown>
      SETTINGS_SETTLE_MS: number
      SETTINGS_SETTLE_TRIES: number
    }
    // a display change is saved once the display has been idle this long (state.tsx)
    const idle = Number(/export const DISPLAY_SAVE_IDLE_MS = (\d+)/.exec(readFileSync('src/renderer/src/state.tsx', 'utf8'))?.[1])
    expect(idle).toBe(300)
    expect(SETTINGS_SETTLE_MS).toBeGreaterThan(idle)
    expect(SETTINGS_SETTLE_MS * SETTINGS_SETTLE_TRIES).toBeLessThanOrEqual(3000)
    const run = async (reads: readonly unknown[]): Promise<{ got: unknown; waits: number[]; n: number }> => {
      const waits: number[] = []
      let n = 0
      const got = await settledRead(
        async () => reads[Math.min(n++, reads.length - 1)],
        async (ms) => void waits.push(ms),
      )
      return { got, waits, n }
    }
    // the theme the last step set saved as the first read was taken: the second read differs, the third agrees with it
    expect(await run([{ theme: 'dark' }, { theme: 'light' }, { theme: 'light' }])).toEqual({ got: { theme: 'light' }, waits: [350, 350], n: 3 })
    expect(await run([{ theme: 'dark' }, { theme: 'dark' }])).toEqual({ got: { theme: 'dark' }, waits: [350], n: 2 })
    // never at rest: the last read, after 8 more
    const changing = await run(Array.from({ length: 20 }, (_, k) => ({ n: k })))
    expect(changing).toEqual({ got: { n: 8 }, waits: Array.from({ length: 8 }, () => 350), n: 9 })
  })

  it('where the app flushes its pending display save on asking, one read after the flush; else the settled reads (review 1: 350 ms against a 300 ms save left 50 ms under load)', async () => {
    const { savedSettings } = (await import(/* @vite-ignore */ '../../../e2e/lib/harness' + '.mjs')) as {
      savedSettings: (flush: () => Promise<boolean>, read: () => Promise<unknown>, wait: (ms: number) => Promise<void>) => Promise<{ settings: unknown; flushed: boolean }>
    }
    // the save pending as the step begins: the flush stores it, and the one read after it has it
    let stored = { theme: 'dark' }
    const order: string[] = []
    const flushed = await savedSettings(
      async () => {
        order.push('flush')
        stored = { theme: 'light' }
        return true
      },
      async () => {
        order.push('read')
        return stored
      },
      async () => void order.push('wait'),
    )
    expect(flushed).toEqual({ settings: { theme: 'light' }, flushed: true })
    expect(order).toEqual(['flush', 'read'])
    // no flush hook: two equal reads 350 ms apart
    const waits: number[] = []
    const reads = [{ theme: 'dark' }, { theme: 'light' }, { theme: 'light' }]
    let n = 0
    const settled = await savedSettings(
      async () => false,
      async () => reads[Math.min(n++, reads.length - 1)],
      async (ms) => void waits.push(ms),
    )
    expect(settled).toEqual({ settings: { theme: 'light' }, flushed: false })
    expect(waits).toEqual([350, 350])
  })

  it('takes a flush as stored only where the app’s hook does not say it stored nothing (review 2: a hook that resolved false read as flushed)', async () => {
    const { flushDisplayHook } = (await import(/* @vite-ignore */ '../../../e2e/lib/harness' + '.mjs')) as { flushDisplayHook: () => Promise<boolean> }
    const verify = (G['window'] as { __verify: Record<string, unknown> }).__verify
    expect(await flushDisplayHook()).toBe(false)
    verify['flushDisplay'] = async () => false
    expect(await flushDisplayHook()).toBe(false)
    verify['flushDisplay'] = async () => true
    expect(await flushDisplayHook()).toBe(true)
    // a hook that resolves with nothing once the save is stored
    verify['flushDisplay'] = async () => undefined
    expect(await flushDisplayHook()).toBe(true)
  })
})

describe('the harness’s label languages (test/e2e/lib/harness.mjs LABEL_LANGUAGES; review 2: setMode returned at the click)', () => {
  it('each option the view bar offers stores the settings the renderer writes for it, and setMode’s wait reads them so', async () => {
    const { LABEL_LANGUAGES, labelsStored } = (await import(/* @vite-ignore */ '../../../e2e/lib/harness' + '.mjs')) as {
      LABEL_LANGUAGES: Record<string, { script: string; nameStyle: string }>
      labelsStored: (s: unknown, v: string) => boolean
    }
    const MODES = { English: 'en', IAST: 'iast', hi: 'hi' } as const
    expect(Object.keys(LABEL_LANGUAGES)).toEqual(Object.keys(MODES))
    for (const [v, mode] of Object.entries(MODES)) {
      const patch = labelModePatch(mode)
      expect(LABEL_LANGUAGES[v], v).toEqual({ script: patch.labels?.script, nameStyle: patch.nakshatra?.nameStyle })
      const stored = { display: { labels: { script: patch.labels?.script }, nakshatra: { nameStyle: patch.nakshatra?.nameStyle } } }
      for (const w of Object.keys(MODES)) expect(labelsStored(stored, w), `${v} stored, ${w} read`).toBe(w === v)
    }
    expect(labelsStored(null, 'hi')).toBe(false)
    expect(labelsStored({ display: { labels: { script: 'hi' }, nakshatra: { nameStyle: 'devanagari' } } }, 'Devanagari')).toBe(false)
  })
})
