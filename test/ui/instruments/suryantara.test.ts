/**
 * The Sūryāntara Dial (T1-10; docs/spec/redesign/IN-suryantara.md; INSTRUMENTS-PORT §6.8 S16 unit tests). Every chart,
 * cycle and series is the engine's own (computeChart, synodicCycle and transitSeries on test/fixtures/instrument-
 * states.json's reference and unknown-time inputs, and on charts made here for a named day); every expected value is
 * the engine's, read back from the drawn scene.
 *
 * - T-ANG at B = 600 and 520 (the 1440 and 1280 card bodies), both directions: each dot at `sunTheta(e)` within 0.01°;
 *   each asta and vakra arc's ends at the engine's e within 0.01°; end ticks at the events; the scene's own frame
 *   readings within 0.01° (auditScene).
 * - T-COUNT: the arcs drawn = SU1 `arcs` of the cycle; clipped ends drawn open (no end tick); orb marks at ±`orbs.direct`
 *   and ±`orbs.retrograde`; the chevron the way of the leg's `sense`; one dot, label and chevron per dialled graha.
 * - T-STATE (unknown time, R-U, IR-SU Request 6): each capsule spans the SU2 interpolant's day range within 0.01°;
 *   each C or R change time is an SU1 event inside the window within 1 s; each R change time equals the station in
 *   `unknownTime.arcs.<P>.stations` within 1 s (Me, Ve, Ma), 1.4 s (Ju), 3 s (Sa); SU1-UT-3 (Budha 2026-02-19 IST:
 *   far side until 20:05, near side from then); with no such event one lane all day; Motion / day `undetermined`.
 * - T-FAIL: a combust flag against distance < orb, the Sun not at the top, a corrupted SU1 arc.
 * - S16-A1 / S16-A2: label rules 1–4 over Transit sweeps at whole days and 2-hour steps, at six body widths and under
 *   Devanagari labels; every scene passes the kit's audit.
 * - S16-A6: under an unknown time no Motion / day value or range is printed or spoken.
 * - The review's cases: a day range across the opposition printed in [−180°, 180°) as it is spoken; kālāṃśa read from
 *   the setting at a polar place where every graha fell back; the nodes' R open over the day under true nodes; the C / R
 *   letters in the label script; the almanac's event names and e; the chevron in words in the Sun's frame
 *   (IN-suryantara §7, §9 deltas 11–13).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { synodicCycle } from '@engine/synodic'
import { transitSeries } from '@engine/series'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { toNumerals } from '@shared/format'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult, DisplaySettings, SynodicCycle, TransitSeries } from '@shared/types'
import { angleFmt, angleText, cellVaries, stateTags } from '../../../src/renderer/src/components/planetFacts'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { angleAt, sunTheta, wrap180, type WheelDirection } from '../../../src/renderer/src/instruments/kit/frames'
import { absRange, angleRange, covers, fetchWindow } from '../../../src/renderer/src/instruments/kit/series'
import { grow, type Box, type HitTarget, type Mark, type Pt, type Scene, type SceneText } from '../../../src/renderer/src/instruments/kit/scene'
import { handleInstrumentKey } from '../../../src/renderer/src/instruments/kit/keys'
import { dialKeys, focusOwn, moveGraha, type DialKeyContext } from '../../../src/renderer/src/instruments/suryantara/keys'
import { BUCKET_DAYS, CHARTS_FROM, CHARTS_UNTIL, bucketWindow, chartCovers, chartsAhead, transitChartRequest, transitInstant, wholeSecond } from '../../../src/renderer/src/instruments/suryantara/requests'
import { BEYOND, DOT_R, FAILED_WORD, LEADER_MIN, PENDING_WORD, RADII, dialGeom, dialState, layoutDial, trackR, type DialInput } from '../../../src/renderer/src/instruments/suryantara/layout'
import { DIALLED, LANE_REACH, approachOf, approachWords, changeTimes, checkFlags, checkSpans, checkSun, dayEnds, elongPatches, elongationOf, isInner, laneWords, legAt, senseAt, type DialKind, type Dialled, type GrahaDraw } from '../../../src/renderer/src/instruments/suryantara/model'
import { CESHTA_HEAD, DIAL_WORDS, EVENT_WORDS, KALAMSHA_DAY_LIMIT, NODE_R_HIDDEN, ORB_HEAD, almanac, beyondCharts, checkSeries, cheshtaTitle, dialInput, eventE, eventWords, fallbackOf, fallbackTag, fellBack, flagName, grahaDraws, hostLabel, kalamshaLines, landTogether, landedCycles, lettersOf, motionRows, noShadbala, orbTitle, partDayWords, rangeText, rangeWords, readoutOf, ruleSource, signedE, spokenLines, stateHead, stateNoneTitle, stateParts, stateWords, timesCaption, zoneOver, zoneWord, type GrahaCycles, type ZoneWords } from '../../../src/renderer/src/instruments/suryantara/view'
import { ISSUE_ORDER } from '../../../src/renderer/src/instruments/suryantara/model'
import { testTextWidth } from '../../../src/renderer/src/model/layout'
import { grahaName } from '../../../src/renderer/src/model/nameForms'
import { pointAbbr, pointEnglish } from '../../../src/renderer/src/model/names'
import { clipToBox } from '../../../src/renderer/src/model/wheel'
import { UTC_ZONE, displayZone, fmtDateTime, fmtTime, jdToMs, msToJd } from '../../../src/renderer/src/model/time'

const measure = (text: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(text, size, weight)
const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>

/** The card bodies (INSTRUMENTS T1-10 Placement): 634 and 554 px cards less 16 px a side, the body 607 tall (683 − 76). */
const BODY = { 1440: { w: 602, h: 607 }, 1280: { w: 522, h: 607 } } as const
/**
 * Six body widths from the 1280 card's body (522) to the 1440 one's (602). The card is fixed per tier (§9 delta 8), so
 * the four between stand for a body the kit's measured mount could be given (a narrower window, a reduced height).
 */
const SIX = [522, 538, 552, 565, 584, 602]
const DIRS: WheelDirection[] = ['anticlockwise', 'clockwise']
const SEC = 1 / 86400

let S: CalcSettings
const charts = {} as Record<'ref' | 'unknown', ChartResult>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  S = mergeCalcSettings({})
  charts.ref = computeChart(states.reference!.input, S)
  charts.unknown = computeChart(states.unknownTime!.input, S)
})

const cycleAt = (c: ChartResult, p: Dialled, t: number): SynodicCycle => synodicCycle({ input: c.input, settings: c.settings, body: p, jdUt: t })
const seriesOver = (c: ChartResult, start: number, end: number): TransitSeries => transitSeries({ input: c.input, settings: c.settings, bodies: [...DIALLED], startJdUt: start, endJdUt: end, elongation: true })

/** A chart at a civil date with the time unknown, at the reference place. */
function unknownOn(year: number, month: number, day: number, settings: CalcSettings = S): ChartResult {
  const base = states.unknownTime!.input
  return computeChart({ ...base, name: `Unknown ${year}-${month}-${day}`, dateTime: { ...base.dateTime, year, month, day } }, settings)
}

/** The birth day's sources: the cycles at U0 (and U1 where A ends inside the window) and SU2 over the window. */
function daySources(c: ChartResult): { cycles: Partial<Record<Dialled, GrahaCycles>>; series: TransitSeries } {
  const w = c.unknownTime!.window
  const A = ISSUE_ORDER.map((p) => cycleAt(c, p, w.start))
  const B = ISSUE_ORDER.map((p, i) => (A[i]!.end < w.end ? cycleAt(c, p, w.end) : null))
  return { cycles: landedCycles('day', w, A, B), series: seriesOver(c, w.start, w.end) }
}

/** The layout input, as the component builds it. */
/** No graha whose series will not land (§9 delta 83). */
const NONE_FAILED: ReadonlySet<Dialled> = new Set()

function inputOf(c: ChartResult, kind: DialKind, draws: Partial<Record<Dialled, GrahaDraw>>, o: { direction?: WheelDirection; display?: DisplaySettings; focus?: Dialled | null; t?: number; zone?: string | ZoneWords; beyond?: boolean; failed?: ReadonlySet<Dialled> } = {}): DialInput {
  const display = o.display ?? DEFAULT_DISPLAY_SETTINGS
  const zone = displayZone(c.input, c.time, display)
  return dialInput({
    kind,
    chart: c,
    draws,
    direction: o.direction ?? 'anticlockwise',
    abbr: (p) => pointAbbr(p, display),
    lang: display.labels.script === 'hi' ? 'sa-Deva' : null,
    letters: lettersOf(display.labels.script),
    focus: o.focus ?? null,
    focusName: o.focus ? grahaName(o.focus, 'iast') : '',
    f: angleFmt(display),
    time: (jd) => fmtTime(jd, zone, display),
    figs: (s) => s,
    // the mode lines as the dial writes them, the zone in its own caption (§9 delta 41)
    modeLine: kind === 'transit' ? 'Transit · 2026-12-11 22:30' : kind === 'day' ? 'Birth day · 1987-08-23' : 'Birth · 1987-08-23 04:52',
    zone: typeof o.zone === 'object' ? o.zone : { words: [o.zone ?? 'IST'], title: null },
    frame: 'Sun at top',
    names: (p) => grahaName(p, 'iast'),
    kalamshaKey: kalamshaLines(fallbackOf(kind, c), lettersOf(display.labels.script)).key,
    beyond: o.beyond ?? false,
    failed: o.failed ?? NONE_FAILED,
  })
}

/** The e a drawn point stands for (the inverse of `sunTheta`). */
const eAt = (g: { cx: number; cy: number; direction: WheelDirection }, [x, y]: Pt): number => {
  const th = angleAt(g.cx, g.cy, x, y)
  return wrap180(g.direction === 'anticlockwise' ? -90 - th : th + 90)
}
const marks = (s: Scene, cls: string): Mark[] => [...s.static, ...s.dynamic].filter((m) => m.cls.split(' ').includes(cls))
const ofGraha = (ms: Mark[], p: Dialled): Mark[] => ms.filter((m) => m.data?.graha === p)
const piecesOf = (m: Mark): readonly (readonly Pt[])[] => (m.t === 'path' ? m.pieces : [])
/** Whether a circle about the dial's centre meets a box (one that does not hold the centre). */
function ringMeets(g: { cx: number; cy: number }, r: number, b: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const n: Pt = [Math.max(b.x0, Math.min(g.cx, b.x1)), Math.max(b.y0, Math.min(g.cy, b.y1))]
  const far = Math.max(...[b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - g.cx, y - g.cy))))
  return Math.hypot(n[0] - g.cx, n[1] - g.cy) <= r && r <= far
}

/** Whether a segment crosses a circle about the dial's centre. */
function segMeetsRing(g: { cx: number; cy: number }, r: number, a: Pt, b: Pt): boolean {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((g.cx - a[0]) * dx + (g.cy - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  const near = Math.hypot(a[0] + t * dx - g.cx, a[1] + t * dy - g.cy)
  const ra = Math.hypot(a[0] - g.cx, a[1] - g.cy)
  const rb = Math.hypot(b[0] - g.cx, b[1] - g.cy)
  return (near < r && r < Math.max(ra, rb)) || (Math.min(ra, rb) < r && r < Math.max(ra, rb))
}

/** Whether a segment passes through a box (more than a touch). */
function segInBox(a: Pt, b: Pt, box: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const c = clipToBox(a, b, box)
  return !!c && c[1] - c[0] > 1e-9
}

/** Whether two segments cross. */
function segsMeet(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o = (p: Pt, q: Pt, r: Pt): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return o(c, d, a) * o(c, d, b) < 0 && o(a, b, c) * o(a, b, d) < 0
}

/** The least distance between two segments. */
function segSegDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  if (segsMeet(a, b, c, d)) return 0
  const toSeg = (q: Pt, p0: Pt, p1: Pt): number => {
    const dx = p1[0] - p0[0]
    const dy = p1[1] - p0[1]
    const t = Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p0[0] + t * dx - q[0], p0[1] + t * dy - q[1])
  }
  return Math.min(toSeg(a, c, d), toSeg(b, c, d), toSeg(c, a, b), toSeg(d, a, b))
}

/** A point's distance from a box (0 inside it). */
const boxDist = (b: { x0: number; y0: number; x1: number; y1: number }, q: Pt): number => Math.hypot(Math.max(b.x0 - q[0], 0, q[0] - b.x1), Math.max(b.y0 - q[1], 0, q[1] - b.y1))

/**
 * §9 delta 91: every leader at least LEADER_MIN long as drawn, and a dot's label with no leader one whose leader would be
 * shorter (from 1.5 px outside the dot to 1 px outside its label's nearest glyph box).
 */
function leaderLengths(s: Scene, where: string): string[] {
  const out: string[] = []
  const led = new Set<string>()
  for (const m of marks(s, 'inst-leader')) {
    const [a, b] = piecesOf(m)[0]! as [Pt, Pt]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < LEADER_MIN - 1e-6) out.push(`${where}: a leader of ${len.toFixed(2)} px, shorter than ${LEADER_MIN}`)
    const owner = s.text.find((t) => t.data?.part === 'abbr' && t.chip && b[0] >= t.chip.x0 - 1e-6 && b[0] <= t.chip.x1 + 1e-6 && b[1] >= t.chip.y0 - 1e-6 && b[1] <= t.chip.y1 + 1e-6)?.data?.graha
    if (owner !== undefined) led.add(String(owner))
  }
  for (const p of DIALLED) {
    const dot = ofGraha(marks(s, 'sy-dot'), p)[0]
    if (led.has(p) || dot?.t !== 'circle') continue
    const own = s.text.filter((t) => t.data?.graha === p)
    const would = Math.min(...own.map((t) => boxDist(grow(t.box, 1), [dot.cx, dot.cy]))) - (DOT_R + 1.5)
    if (would >= LEADER_MIN) out.push(`${where}: ${p}'s label stands ${would.toFixed(2)} px off its dot with no leader`)
  }
  return out
}

/** The bundled Inter's cap height (§9 deltas 91, 101): a text's letters stand from its baseline up to it. */
const INK_CAP = 1490 / 2048
/** A text's ink box: its advance, from its baseline up to the cap height. */
const inkOf = (t: SceneText): Box => ({ x0: t.box.x0, y0: t.y - INK_CAP * t.size, x1: t.box.x1, y1: t.y })

/**
 * §9 delta 101: each leader's line, carried on 5 px past its end, meets an ink box of its own label: it points at the
 * letters, not along the empty band of an em box above the cap line or under the baseline.
 */
function leaderAims(s: Scene, where: string): string[] {
  const out: string[] = []
  for (const m of marks(s, 'inst-leader')) {
    const [a, b] = piecesOf(m)[0]! as [Pt, Pt]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const on: Pt = [b[0] + ((b[0] - a[0]) / len) * 5, b[1] + ((b[1] - a[1]) / len) * 5]
    const owner = s.text.find((t) => t.data?.part === 'abbr' && t.chip && b[0] >= t.chip.x0 - 1e-6 && b[0] <= t.chip.x1 + 1e-6 && b[1] >= t.chip.y0 - 1e-6 && b[1] <= t.chip.y1 + 1e-6)?.data?.graha
    const own = s.text.filter((t) => owner !== undefined && t.data?.graha === owner && t.data?.part !== undefined)
    const miss = Math.min(...own.map((t) => segBoxDist(b, on, inkOf(t))))
    if (!(miss < 0.01)) out.push(`${where}: ${String(owner)}'s leader, carried on 5 px, passes ${miss.toFixed(2)} px from its letters`)
  }
  return out
}

/** The least distance from a segment to a box (0 where it meets it). */
function segBoxDist(a: Pt, b: Pt, box: { x0: number; y0: number; x1: number; y1: number }): number {
  if (clipToBox(a, b, box)) return 0
  const toBox = ([x, y]: Pt): number => Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.y0 - y, 0, y - box.y1))
  const toSeg = (q: Pt): number => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(a[0] + t * dx - q[0], a[1] + t * dy - q[1])
  }
  const corners: Pt[] = [
    [box.x0, box.y0],
    [box.x1, box.y0],
    [box.x0, box.y1],
    [box.x1, box.y1],
  ]
  return Math.min(toBox(a), toBox(b), ...corners.map(toSeg))
}

/** Each stroke's half width as strength.css paints it (a chip must clear the centreline by it: §9 delta 24). */
const STROKE_HALF: Record<string, number> = { 'sy-asta': 1.5, 'sy-vak': 0.75, 'sy-cap': 0.75, 'sy-chev': 0.75, 'sy-conn': 0.5, 'sy-end': 0.5, 'sy-orb': 0.5, 'sy-bezel': 0.5, 'sy-cap-edge': 0.5, 'inst-leader': 0.5 }

/**
 * §9 delta 24, read from the drawn scene: no chip covers a pixel of a stroke (each stroke's centreline at least its half
 * width from the chip), and no chip covers the last 6 px of one of Budha's or Śukra's lanes at either end. A leader is
 * not counted against the chip it ends in.
 */
function inkUnderChips(s: Scene, where: string): string[] {
  const out: string[] = []
  const chips = s.text.filter((t) => t.data?.part === 'abbr' && t.chip).map((t) => ({ p: t.data!.graha as string, chip: t.chip! }))
  for (const m of [...s.static, ...s.dynamic]) {
    if (m.t !== 'path') continue
    const cls = m.cls.split(' ')
    const half = cls.map((c) => STROKE_HALF[c]).find((x) => x !== undefined)
    const laneEnds = cls.includes('sy-trk') && m.data?.lane ? m.pieces.map((pc) => [pc.slice(0, 7), pc.slice(-7)]).flat() : []
    if (half === undefined && !laneEnds.length) continue
    const pieces = half === undefined ? laneEnds : m.pieces.map((pc) => (m.closed ? [...pc, pc[0]!] : pc))
    for (const { p, chip } of chips) {
      if (cls.includes('inst-leader')) {
        const end = m.pieces[0]![m.pieces[0]!.length - 1]!
        if (end[0] >= chip.x0 && end[0] <= chip.x1 && end[1] >= chip.y0 && end[1] <= chip.y1) continue
      }
      let d = Infinity
      for (const pc of pieces) for (let i = 1; i < pc.length; i++) d = Math.min(d, segBoxDist(pc[i - 1]!, pc[i]!, chip))
      const need = half ?? 0.5
      if (d < need - 1e-6) out.push(`${where}: ${p}'s chip covers ${(need - d).toFixed(2)} px of ${laneEnds.length && half === undefined ? `${String(m.data?.track)}'s ${String(m.data?.lane)} lane end` : `a .${m.cls} stroke (${String(m.data?.graha ?? '')})`}`)
    }
  }
  return out
}

/**
 * The |e| range (as the inspector's SunRange prints it, low–high) read from a table's two printed signed bounds: where
 * the bounds lie on two sides of the Sun the range holds 0° (or 180°, across the opposition).
 */
function absOfPrinted(a: string, b: string, f: ReturnType<typeof angleFmt>): string {
  const v = (x: string): number => {
    const m = /^([+−])(\d+)°(\d+)′$/.exec(x)!
    return (m[1] === '−' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
  }
  const [x, y] = [v(a), v(b)]
  const [m, n] = [Math.abs(x), Math.abs(y)].sort((p, q) => p - q) as [number, number]
  const across = Math.sign(x) !== Math.sign(y) && x !== 0 && y !== 0
  const [lo, hi] = !across ? [m, n] : m + n <= 180 * 60 ? [0, n] : [m, 180 * 60]
  // whole arcminutes, as printed (a division by 60 could fall a hair under the minute and truncate below it)
  const dm = (x: number): string => toNumerals(`${Math.floor(x / 60)}°${String(x % 60).padStart(2, '0')}′`, f.numerals)
  return `${dm(lo)}–${dm(hi)}`
}

const auditOk = (s: Scene): string[] => {
  const a = auditScene(s)
  return auditPasses(a) ? [] : a.problems
}

describe('T1-10 at birth (known time): T-ANG, T-COUNT', () => {
  for (const [label, body] of Object.entries(BODY))
    for (const direction of DIRS)
      it(`T-ANG and T-COUNT at the ${label} body (B = ${body.w - 2}), ${direction}`, () => {
        const c = charts.ref
        const cycles = landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), [])
        const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles, series: null, tchart: null })
        const s = layoutDial(inputOf(c, 'birth', draws, { direction }), body, measure)
        expect(auditOk(s)).toEqual([])
        const g = dialGeom(body, direction)
        expect(g.B).toBe(body.w - 2)
        expect(s.counts.dots).toBe(6)
        expect(s.counts.labels).toBe(6)
        expect(s.counts.chevrons).toBe(6)
        for (const p of DIALLED) {
          const e = elongationOf(c, p)
          const dot = ofGraha(marks(s, 'sy-dot'), p)[0]!
          expect(dot.t).toBe('circle')
          if (dot.t !== 'circle') continue
          // the dot at sunTheta(e) within 0.01°, on its lane
          expect(Math.abs(wrap180(angleAt(g.cx, g.cy, dot.cx, dot.cy) - sunTheta(e, direction)))).toBeLessThanOrEqual(0.01)
          const cyc = cycles[p]!.A
          const leg = legAt(cyc, c.time.jdUt)!
          expect(Math.hypot(dot.cx - g.cx, dot.cy - g.cy)).toBeCloseTo(trackR(g, p, isInner(p) ? leg.leg : null), 9)
          // the arcs drawn are the cycle's (SU1 arcs), each end at the engine's e
          const arcs = ofGraha([...marks(s, 'sy-asta'), ...marks(s, 'sy-vak')], p)
          expect(arcs.length).toBe(cyc.arcs.length)
          for (const a of cyc.arcs) {
            const m = arcs.find((x) => x.data?.arc === a.kind && Math.abs(wrap180(Number(x.data?.e0) - a.e0)) < 1e-9)
            expect(m, `${p} ${a.kind} ${a.e0}`).toBeDefined()
            const pts = piecesOf(m!)[0]!
            expect(Math.abs(wrap180(eAt(g, pts[0]!) - a.e0))).toBeLessThanOrEqual(0.01)
            expect(Math.abs(wrap180(eAt(g, pts[pts.length - 1]!) - a.e1))).toBeLessThanOrEqual(0.01)
          }
          // end ticks: one at each event end, none at a clipped end (the cycle's boundary is drawn open)
          const ticks = ofGraha(marks(s, 'sy-end'), p).flatMap((m) => piecesOf(m).map((pc) => eAt(g, pc[1]!)))
          for (const a of cyc.arcs)
            for (const [e, clip] of [
              [a.e0, a.clipStart],
              [a.e1, a.clipEnd],
            ] as const) {
              const has = ticks.some((x) => Math.abs(wrap180(x - e)) <= 0.01)
              const shared = cyc.arcs.some((b) => b !== a && ((!b.clipStart && Math.abs(wrap180(b.e0 - e)) < 1e-6) || (!b.clipEnd && Math.abs(wrap180(b.e1 - e)) < 1e-6)))
              if (!shared) expect(has, `${p} ${a.kind} end ${e} (clipped ${String(clip)})`).toBe(!clip)
            }
          // the orb marks at ±direct (and ±retrograde)
          const o = c.dignity.combustion[p].orbs!
          const om = s.static.find((m) => m.cls === 'sy-orb' && m.data?.orb === p)!
          const orbE = piecesOf(om).map((pc) => eAt(g, pc[0]!))
          const want = isInner(p) ? [o.direct, -o.direct, o.retrograde, -o.retrograde] : [...new Set([o.direct, o.retrograde])].flatMap((v) => [v, -v])
          for (const v of want) expect(orbE.some((x) => Math.abs(wrap180(x - v)) <= 0.01), `${p} orb mark at ${v}`).toBe(true)
          // the chevron points the way the leg moves e
          const ch = ofGraha(marks(s, 'sy-chev'), p)[0]!
          const [b0, tip] = piecesOf(ch)[0]!
          const way = Math.sign(wrap180(eAt(g, tip!) - eAt(g, b0!)))
          expect(way).toBe(leg.sense === 'east' ? 1 : -1)
        }
      })

  it('the reference chart reads as the spec says: Budha 2°46′ east of the Sun, far side, combust', () => {
    const c = charts.ref
    const cycles = landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), [])
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles, series: null, tchart: null })
    const lines = spokenLines({ draws, kind: 'birth', f: angleFmt(DEFAULT_DISPLAY_SETTINGS), time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })
    expect(lines.find((l) => l.startsWith('Mercury'))).toBe('Mercury 2°46′ east of the Sun, far side, direct, combust, drawing away from the Sun')
    // the Moon −16°45′, west of the Sun (INSTRUMENTS T1-10 Placement)
    expect(lines.find((l) => l.startsWith('Moon'))).toMatch(/^Moon 16°45′ west of the Sun/)
  })
})

describe('T-FAIL', () => {
  it('T-FAIL: a combust flag against distance < orb, a retrograde flag against the speed', () => {
    const c = charts.ref
    expect(checkFlags(c).ok).toBe(true)
    const bad = structuredClone(c)
    bad.dignity.combustion.Me.combust = !bad.dignity.combustion.Me.combust
    const r = checkFlags(bad)
    expect(r.ok).toBe(false)
    expect(r.withheldText).toMatch(/^Me: combust is/)
    const badR = structuredClone(c)
    badR.bodies.Sa.retrograde = !badR.bodies.Sa.retrograde
    expect(checkFlags(badR).ok).toBe(false)
  })
  it('T-FAIL: the Sun not at the top', () => {
    const c = charts.ref
    expect(checkSun(c).ok).toBe(true)
    const bad = structuredClone(c)
    bad.bodies.Su.lon += 1
    expect(checkSun(bad).ok).toBe(false)
  })
  it('T-FAIL: a series that landed but cannot be read fails closed, naming the graha (§9 delta 36)', () => {
    const c = charts.ref
    const t = 2461386.897222222
    const series = seriesOver(c, Math.floor(t) - 1, Math.floor(t) + 61)
    const at = { kind: 'transit' as const, chart: c, t, series }
    expect(checkSeries(at).ok).toBe(true)
    // a declared error over the kit's 0.01°: before, Budha stayed pending for good
    const err = structuredClone(series)
    err.elongation!.find((b) => b.body === 'Me')!.maxErrorDeg = 0.02
    const A = ISSUE_ORDER.map((p) => cycleAt(c, p, t))
    expect(grahaDraws({ ...at, series: err, cycles: landedCycles('transit', null, A, []), tchart: null }).Me).toBeUndefined()
    const r = checkSeries({ ...at, series: err })
    expect([r.ok, r.name, r.withheldText]).toEqual([false, 'Series', 'Budha: SU2’s declared error 0.02° is over the limit of 0.01°'])
    // a dialled body missing from the reply
    const gone = structuredClone(series)
    gone.elongation = gone.elongation!.filter((b) => b.body !== 'Ve')
    expect(checkSeries({ ...at, series: gone }).withheldText).toBe('Śukra: the SU2 reply has no elongation samples')
    // samples that do not cover the instant
    expect(checkSeries({ ...at, t: t + 400 }).withheldText).toBe('Śani: the SU2 samples do not cover the instant')
    // over the birth day: samples that do not cover the window
    const u = charts.unknown
    const w = u.unknownTime!.window
    const day = { kind: 'day' as const, chart: u, t: w.start }
    expect(checkSeries({ ...day, series: seriesOver(u, w.start, w.end) }).ok).toBe(true)
    expect(checkSeries({ ...day, series: seriesOver(u, w.start, w.start + 0.5) }).withheldText).toBe('Śani: the SU2 samples do not cover the birth day')
    // at birth the dial reads no SU2: the check holds
    expect(checkSeries({ kind: 'birth', chart: c, t: c.time.jdUt, series: null }).ok).toBe(true)
  })
  it('T-FAIL: a corrupted SU1 arc', () => {
    const c = charts.ref
    const cyc = cycleAt(c, 'Ju', c.time.jdUt)
    expect(checkSpans([cyc]).ok).toBe(true)
    const bad = structuredClone(cyc)
    const a = bad.arcs.find((x) => x.kind === 'vakra')!
    a.t1 += 0.01
    a.e1 += 0.5
    expect(checkSpans([bad]).ok).toBe(false)
  })
})

describe('T-STATE: an unknown birth time (R-K, R-U; IR-SU Request 6)', () => {
  /** Each capsule's ends at the day range, each change time an SU1 event, each R change at the arcs' station. */
  function dayChecks(c: ChartResult): { draws: Partial<Record<Dialled, GrahaDraw>>; rChanges: number } {
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const draws = grahaDraws({ kind: 'day', chart: c, t: w.start, cycles, series, tchart: null })
    let rChanges = 0
    for (const body of [BODY[1440], BODY[1280]]) {
      const s = layoutDial(inputOf(c, 'day', draws), body, measure)
      expect(auditOk(s)).toEqual([])
      const g = dialGeom(body, 'anticlockwise')
      for (const p of DIALLED) {
        const d = draws[p]!
        expect(d.at.kind).toBe('day')
        if (d.at.kind !== 'day') continue
        const el = elongPatches(series, p)!
        const r = angleRange(el.patches, el.maxErrorDeg, w.start, w.end)!
        // the capsule draws the day range widened by the declared error (IR-SKY §3.9); the printed range lies inside it,
        // e's own values (§9 delta 106)
        expect([d.at.drawn.lo, d.at.drawn.hi]).toEqual([r.lo, r.hi])
        expect(d.at.range.lo).toBeGreaterThanOrEqual(r.lo)
        expect(d.at.range.hi).toBeLessThanOrEqual(r.hi)
        // the drawn capsule edges at the day range within 0.01° (one piece; or the far and near pieces at a turn); a
        // piece under 4 px along its track is a ring about its middle with no hairlines (§9 delta 27)
        const edges = ofGraha(marks(s, 'sy-cap-edge'), p).flatMap((m) => piecesOf(m).map((pc) => eAt(g, pc[1]!)))
        const rings = ofGraha(marks(s, 'sy-cap-ring'), p)
        for (const pc of d.at.pieces) {
          const len = ((pc.hi - pc.lo) * Math.PI * trackR(g, p, pc.lane)) / 180
          if (len < 4) {
            const ring = rings.find((m) => Number(m.data!.lo) === pc.lo && Number(m.data!.hi) === pc.hi)
            expect(ring?.t, `${p} ring for a piece of ${len.toFixed(2)} px`).toBe('circle')
            if (ring?.t !== 'circle') continue
            // centred on the piece's middle within 0.01°, its radius holding the whole piece
            expect(Math.abs(wrap180(eAt(g, [ring.cx, ring.cy]) - (pc.lo + pc.hi) / 2))).toBeLessThanOrEqual(0.01)
            expect(ring.r).toBeGreaterThan(len / 2)
            for (const e of [pc.lo, pc.hi]) expect(edges.some((x) => Math.abs(wrap180(x - e)) <= 0.01), `${p} no hairline on a ring`).toBe(false)
          } else for (const e of [pc.lo, pc.hi]) expect(edges.some((x) => Math.abs(wrap180(x - e)) <= 0.01), `${p} capsule edge at ${e}`).toBe(true)
        }
        expect(Math.min(...d.at.pieces.map((x) => x.lo))).toBeCloseTo(r.lo, 9)
        expect(Math.max(...d.at.pieces.map((x) => x.hi))).toBeCloseTo(r.hi, 9)
        // the hairlines of a capsule stand at least 4 px apart on the track (never merged into one bar)
        for (const m of ofGraha(marks(s, 'sy-cap-edge'), p)) {
          const [a, b] = piecesOf(m).map((pc): Pt => [(pc[0]![0] + pc[1]![0]) / 2, (pc[0]![1] + pc[1]![1]) / 2])
          expect(Math.hypot(a![0] - b![0], a![1] - b![1]), `${p} hairlines`).toBeGreaterThanOrEqual(4 - 1e-3)
        }
        // §9 delta 19: each capsule is round-ended, longer along its track than it is wide (never a tick's radial bar):
        // past each end of its range by half its width
        for (const m of ofGraha(marks(s, 'sy-cap'), p).filter((x) => x.t === 'path')) {
          const pts = piecesOf(m)[0]!
          const rs = pts.map(([x, y]) => Math.hypot(x - g.cx, y - g.cy))
          const width = Math.max(...rs) - Math.min(...rs)
          const rMid = (Math.max(...rs) + Math.min(...rs)) / 2
          const lo = Number(m.data!.lo)
          const hi = Number(m.data!.hi)
          const es = pts.map((q) => lo + wrap180(eAt(g, q) - lo))
          const along = ((Math.max(...es) - Math.min(...es)) * Math.PI * rMid) / 180
          expect(along, `${p} capsule`).toBeGreaterThan(width)
          expect(Math.abs(((Math.max(...es) - hi) * Math.PI * rMid) / 180 - width / 2)).toBeLessThanOrEqual(0.05)
          expect(Math.abs(((lo - Math.min(...es)) * Math.PI * rMid) / 180 - width / 2)).toBeLessThanOrEqual(0.05)
        }
        // C and R change times: SU1 events inside the window
        const evs = [cycles[p]!.A, ...(cycles[p]!.B ? [cycles[p]!.B!] : [])].flatMap((x) => x.events)
        for (const [f, kinds] of [
          [d.C, ['asta', 'udaya']],
          [d.R, ['stationRetro', 'stationDirect']],
        ] as const)
          for (const t of changeTimes(f)) {
            expect(t > w.start && t < w.end).toBe(true)
            expect(evs.some((e) => (kinds as readonly string[]).includes(e.kind) && Math.abs(e.jdUt - t) <= SEC)).toBe(true)
          }
        // each R change time equals the station of unknownTime.arcs within 1 s (Me, Ve, Ma), 1.4 s (Ju), 3 s (Sa)
        const tol = (p === 'Ju' ? 1.4 : p === 'Sa' ? 3 : 1) * SEC
        const stations = c.unknownTime!.arcs[p].stations.filter((t) => t > w.start + SEC && t < w.end - SEC)
        const rt = changeTimes(d.R)
        expect(rt.length).toBe(stations.length)
        rt.forEach((t, i) => expect(Math.abs(t - stations[i]!), `${p} R change ${t} vs station ${stations[i]}`).toBeLessThanOrEqual(tol))
        rChanges += rt.length
      }
    }
    return { draws, rChanges }
  }

  it('T-STATE: the reference birth day: capsules, change times, the one lane all day where no greatest elongation falls in it', () => {
    const { draws } = dayChecks(charts.unknown)
    for (const p of ['Me', 'Ve'] as const) expect(new Set(draws[p]!.lanes.map((l) => l.lane)).size).toBe(1)
  })

  it('T-STATE: R change times on days of stations (Me, Ve, Ma, Ju, Sa) equal unknownTime.arcs stations', () => {
    // the first stationRetro of each after the reference birth, its IST civil date (UTC+5:30)
    let total = 0
    for (const p of ['Me', 'Ve', 'Ma', 'Ju', 'Sa'] as const) {
      let t = charts.ref.time.jdUt
      let ev = null
      for (let i = 0; i < 6 && !ev; i++) {
        const cyc = cycleAt(charts.ref, p, t)
        ev = cyc.events.find((e) => e.kind === 'stationRetro' && e.jdUt > charts.ref.time.jdUt) ?? null
        t = cyc.end + 1e-3
      }
      expect(ev, p).not.toBeNull()
      const d = new Date((ev!.jdUt - 2440587.5) * 86400000 + 5.5 * 3600000)
      const c = unknownOn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
      total += dayChecks(c).rChanges
    }
    expect(total).toBeGreaterThanOrEqual(5)
  })

  it('T-STATE SU1-UT-3: Budha on 2026-02-19 IST is on the far side until 20:05 and on the near side from then', () => {
    const c = unknownOn(2026, 2, 19)
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const draws = grahaDraws({ kind: 'day', chart: c, t: w.start, cycles, series, tchart: null })
    const me = draws.Me!
    const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
    const time = (jd: number): string => fmtTime(jd, zone, DEFAULT_DISPLAY_SETTINGS)
    expect(me.lanes.map((l) => [l.lane, l.sense])).toEqual([
      ['far', 'east'],
      ['near', 'west'],
    ])
    const gE = [cycles.Me!.A, ...(cycles.Me!.B ? [cycles.Me!.B] : [])].flatMap((x) => x.events).find((e) => e.kind === 'maxElongEast' && e.jdUt > w.start && e.jdUt < w.end)!
    expect(Math.abs(me.lanes[0]!.to - gE.jdUt)).toBeLessThanOrEqual(SEC)
    expect(laneWords(me.lanes, time)).toBe('far side until 20:05, near side from then')
    expect(me.sense).toBe('west')
    // the capsule runs along the far lane to the connector and back along the near one
    expect(me.at.kind === 'day' && me.at.pieces.map((x) => x.lane)).toEqual(['far', 'near'])
    for (const body of [BODY[1440], BODY[1280]]) {
      const s = layoutDial(inputOf(c, 'day', draws), body, measure)
      expect(auditOk(s)).toEqual([])
      const words = s.text.filter((t) => t.data?.graha === 'Me' && t.data?.part === 'words').map((t) => t.text)
      expect(words.slice(0, 2)).toEqual(['far until 20:05', 'near from then'])
    }
  })

  it('S16-A6: no Motion / day value or range under an unknown time; the distance is the |e| day range', () => {
    const c = charts.unknown
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
    const draws = grahaDraws(src)
    const rows = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS)
    const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
    // the dialled grahas' motion changes over the day; the mean nodes' does not (ruling C15, planetFacts.cellVaries; §9 delta 42)
    for (const r of rows) if (r.p !== 'Ra' && r.p !== 'Ke') expect(['value', 'range']).not.toContain(r.motion.kind)
    for (const p of DIALLED) {
      const r = rows.find((x) => x.p === p)!
      expect(r.motion.kind).toBe('undetermined')
      expect(r.fromSun.kind).toBe('range')
      if (r.fromSun.kind !== 'range') continue
      const el = elongPatches(series, p)!
      // the table's range: e at the window's ends from the engine's positions there, inside the capsule's widened
      // enclosure (§9 delta 106, SCOPE C162)
      const dr = angleRange(el.patches, el.maxErrorDeg, w.start, w.end)!
      const ends = dayEnds(c.unknownTime!.arcs, p)
      expect(r.fromSun.lo).toBeGreaterThanOrEqual(dr.lo)
      expect(r.fromSun.hi).toBeLessThanOrEqual(dr.hi)
      expect(rangeText(r.fromSun, f), p).toEqual({ kind: 'path', a: signedE(ends.e0, f), b: signedE(ends.e1, f) })
      // the inspector's distance from the Sun (U3 §3.1: absRange of this range, printed low–high by SunRange; IN-suryantara
      // §11's request to the inspector's owner) = the |e| of the table's two printed bounds, within 0.01° and as printed
      // (no range here holds 0° or 180°)
      const ab = absRange(r.fromSun)
      const printed = rangeText(r.fromSun, f)
      expect(absOfPrinted(printed.a, printed.b, f), p).toBe(`${angleText(ab.lo, f, { unit: 'dm' })}–${angleText(ab.hi, f, { unit: 'dm' })}`)
      // and in degrees, within 0.01°: the table's bounds' |e| are the inspector's (0° where the range holds the Sun)
      const holds0 = Math.sign(wrap180(r.fromSun.lo)) !== Math.sign(wrap180(r.fromSun.hi))
      const lim = [Math.abs(wrap180(r.fromSun.lo)), Math.abs(wrap180(r.fromSun.hi))].sort((x, y) => x - y)
      expect(Math.abs((holds0 ? 0 : lim[0]!) - ab.lo)).toBeLessThanOrEqual(0.01)
      expect(Math.abs(lim[1]! - ab.hi)).toBeLessThanOrEqual(0.01)
    }
    const lines = spokenLines({ draws, kind: 'day', f: angleFmt(DEFAULT_DISPLAY_SETTINGS), time: () => '12:00', kalamsha: null, mode: 'Birth day', direction: '', beyond: null, failed: NONE_FAILED })
    // each graha's line says its daily motion is undetermined, and no line prints a motion value or range
    for (const p of DIALLED) expect(lines.find((l) => l.startsWith(pointEnglish(p)))).toMatch(/, motion \/ day: undetermined$/)
    for (const l of lines) expect(l).not.toMatch(/\d\s*°?\s*\/\s*day|per day/i)
  })

  it('T-STATE: under kālāṃśa with an unknown time, C is open with no change time where the engine holds it open, and no asta arc is drawn', () => {
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const c = computeChart(states.unknownTime!.input, k)
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
    const draws = grahaDraws(src)
    const rows = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS)
    const L = lettersOf('en')
    // C follows the engine's list (unknown-time UT-7.2's `dignity.combustion.<P>`), whatever it holds: the dial samples
    // nothing of its own. The engine lists all six under kālāṃśa today, Guru and Śani too, which no orb reaches all
    // day (IN-suryantara §11: a request to the engine's owner to sample the flag over the window as under longitude)
    const open = DIALLED.filter((p) => (c.indeterminate ?? []).includes(`dignity.combustion.${p}`))
    for (const p of DIALLED) {
      const d = draws[p]!
      const r = rows.find((x) => x.p === p)!
      const parts = stateParts(r.C, r.R, () => '', L)
      // R holds all day (the engine's motion key is not indeterminate): its own part, in ink (§9 delta 22)
      expect(c.indeterminate).not.toContain(`bodies.${p}.motion`)
      const R = c.bodies[p].retrograde ? [{ flag: 'R', letter: 'R', words: '', text: 'R', varies: false }] : []
      if (open.includes(p)) {
        expect(d.C, p).toEqual({ kind: 'varies' })
        expect(changeTimes(d.C)).toEqual([])
        // one word for the open C (§9 delta 16): the label's line and the State cell read `C: undetermined`
        expect(partDayWords(d, () => '', L)).toContain('C: undetermined')
        expect(parts, p).toEqual([{ flag: 'C', letter: 'C', words: 'undetermined', text: 'C: undetermined', varies: true }, ...R])
      } else {
        // the chart's flag, held all day, in ink
        expect(d.C, p).toEqual({ kind: 'all', on: c.dignity.combustion[p].combust })
        expect(partDayWords(d, () => '', L)).not.toContain('C: undetermined')
        expect(parts, p).toEqual([...(c.dignity.combustion[p].combust ? [{ flag: 'C', letter: 'C', words: '', text: 'C', varies: false }] : []), ...R])
      }
    }
    for (const body of [BODY[1440], BODY[1280]]) {
      const s = layoutDial(inputOf(c, 'day', draws), body, measure)
      expect(auditOk(s)).toEqual([])
      expect(marks(s, 'sy-asta').filter((m) => m.data?.graha)).toEqual([])
      expect(marks(s, 'sy-orb')).toEqual([])
      for (const p of DIALLED) expect(s.text.filter((t) => t.data?.graha === p && t.data?.part === 'words').map((t) => t.text).includes('C: undetermined'), p).toBe(open.includes(p))
    }
  })

  it('From Sun over the birth day: a path in time order where e runs one way, a span where it turns (§9 delta 14)', () => {
    const c = charts.unknown
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
    const draws = grahaDraws(src)
    const rows = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS)
    const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
    // the engine's own e at the window's ends: the chart computed at 00:00 on the birth date and on the next date
    const base = states.unknownTime!.input
    const atClock = (day: number): ChartResult => computeChart({ ...base, timeKnown: true, dateTime: { ...base.dateTime, day, hour: 0, minute: 0, second: 0 } }, S)
    const c0 = atClock(base.dateTime.day)
    const c1 = atClock(base.dateTime.day + 1)
    expect(Math.abs(c0.time.jdUt - w.start)).toBeLessThanOrEqual(SEC)
    expect(Math.abs(c1.time.jdUt - w.end)).toBeLessThanOrEqual(SEC)
    // the Sun outpaces Maṅgala, Guru and Śani (e falls all day), and the Moon outpaces the Sun (e rises)
    for (const [p, run] of [
      ['Sa', 'west'],
      ['Ju', 'west'],
      ['Ma', 'west'],
      ['Mo', 'east'],
    ] as const) {
      const r = rows.find((x) => x.p === p)!.fromSun
      expect(r.kind).toBe('range')
      if (r.kind !== 'range') continue
      expect(r.run).toBe(run)
      const t = rangeText(r, f)
      expect(t.kind).toBe('path')
      // the first printed bound is e at U0, the second e at U1, each as printed, from the charts computed at those
      // instants (§9 delta 106, SCOPE C162): never the capsule's widened ends
      expect([t.a, t.b], p).toEqual([signedE(elongationOf(c0, p), f), signedE(elongationOf(c1, p), f)])
      expect(t.a).toBe(signedE(run === 'east' ? wrap180(r.lo) : wrap180(r.hi), f))
      // the spoken line and the hub say it in the same order, and the chevron's words agree
      const d = draws[p]!
      expect(d.at.kind === 'day' && rangeWords(d.at.range, f)).toMatch(/^from /)
      expect(readoutOf(d, 'x', f, (x) => x, lettersOf('en'))!.value).toBe(`${t.a} to ${t.b}`)
    }
    // Śani: e 105°24′47″ at 00:00 and 104°27′20″ at 24:00 (§9 delta 106: the widened range printed +105°25′ → +104°26′,
    // a minute e never reaches that day)
    const saCell = rows.find((x) => x.p === 'Sa')!.fromSun
    expect(saCell.kind === 'range' && rangeText(saCell, f)).toEqual({ kind: 'path', a: '+105°24′', b: '+104°27′' })
    const saAt = draws.Sa!.at
    expect(saAt.kind === 'day' && rangeWords(saAt.range, f)).toBe('from 105°24′ to 104°27′ east of the Sun')
    expect(spokenLines({ draws, kind: 'day', f, time: () => '', kalamsha: null, mode: '', direction: '', beyond: null, failed: NONE_FAILED }).find((l) => l.startsWith('Saturn'))).toMatch(/from 105°24′ to 104°27′ east of the Sun over the birth day, .*drawing toward the Sun/)
    // Budha's greatest elongation east after the reference birth (1987-10-04 IST): e turns inside that day, so its range
    // is a span, low–high with the en dash, spoken `between … and …`
    const me = cycleAt(charts.ref, 'Me', charts.ref.time.jdUt).events.find((e) => e.kind === 'maxElongEast')!
    const d = new Date((me.jdUt - 2440587.5) * 86400000 + 5.5 * 3600000)
    const cg = unknownOn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
    const g = daySources(cg)
    const gsrc = { kind: 'day' as const, chart: cg, t: cg.unknownTime!.window.start, cycles: g.cycles, series: g.series, tchart: null }
    const gr = motionRows(gsrc, grahaDraws(gsrc), DEFAULT_DISPLAY_SETTINGS).find((x) => x.p === 'Me')!.fromSun
    expect(gr.kind === 'range' && gr.run).toBeNull()
    if (gr.kind !== 'range') return
    const gt = rangeText(gr, f)
    expect(gt).toEqual({ kind: 'span', a: signedE(wrap180(gr.lo), f), b: signedE(wrap180(gr.hi), f) })
    // 1987-10-04: e 25.5306° at 00:00 rises to its turn, 25.5349° at 10:42, and falls to the day's least, 25.5281° at
    // 24:00 (IN-suryantara §7's example). The span is those two, unwidened (SCOPE C162): the least is the engine's e at
    // U1, the greatest the SU2 interpolant's turn, the capsule's enclosure less the series' declared error
    expect(gt).toEqual({ kind: 'span', a: '+25°31′', b: '+25°32′' })
    const gel = elongPatches(g.series, 'Me')!
    const gw = angleRange(gel.patches, gel.maxErrorDeg, cg.unknownTime!.window.start, cg.unknownTime!.window.end)!
    expect(Math.abs(gr.lo - dayEnds(cg.unknownTime!.arcs, 'Me').e1)).toBeLessThanOrEqual(1e-9)
    expect(Math.abs(gr.hi - (gw.hi - gel.maxErrorDeg))).toBeLessThanOrEqual(1e-9)
    expect(rangeWords(gr, f)).toBe('between 25°31′ and 25°32′ east of the Sun')
    expect(readoutOf(grahaDraws(gsrc).Me, 'x', f, (x) => x, lettersOf('en'))).toMatchObject({ value: `${gt.a}–${gt.b}`, split: [`${gt.a}–`, gt.b] })
    // Budha's greatest elongation west on 1993-11-22 (IST), a day where the widening moves a printed minute: e at 00:00
    // −19.57613° is the day's greatest, and the turn at 22:19, −19.61398°, the least, prints −19°36′; widened by the
    // declared error (0.003001°) it would be −19.61699°, printed −19°37′, a minute e never reaches that day (pyswisseph
    // on the same ephemeris files: −19.576127° at 00:00, −19.613983° at 22:19 IST)
    const cw = unknownOn(1993, 11, 22)
    const ww = cw.unknownTime!.window
    const sw = daySources(cw)
    const wsrc = { kind: 'day' as const, chart: cw, t: ww.start, cycles: sw.cycles, series: sw.series, tchart: null }
    const wd = grahaDraws(wsrc)
    const wr = motionRows(wsrc, wd, DEFAULT_DISPLAY_SETTINGS).find((x) => x.p === 'Me')!.fromSun
    expect(wr.kind === 'range' && wr.run).toBeNull()
    if (wr.kind !== 'range') return
    const wel = elongPatches(sw.series, 'Me')!
    const wide = angleRange(wel.patches, wel.maxErrorDeg, ww.start, ww.end)!
    expect(Math.abs(wr.lo - (wide.lo + wel.maxErrorDeg))).toBeLessThanOrEqual(1e-9)
    expect(Math.abs(wr.hi - dayEnds(cw.unknownTime!.arcs, 'Me').e0)).toBeLessThanOrEqual(1e-9)
    expect(rangeText(wr, f)).toEqual({ kind: 'span', a: '−19°36′', b: '−19°34′' })
    expect(rangeText({ ...wide, run: null }, f)).toEqual({ kind: 'span', a: '−19°37′', b: '−19°34′' })
    expect(rangeWords(wr, f)).toBe('between 19°34′ and 19°36′ west of the Sun')
    expect(readoutOf(wd.Me, 'x', f, (x) => x, lettersOf('en'))!.value).toBe('−19°36′–−19°34′')
    const wa = absRange(wr)
    expect(`${angleText(wa.lo, f, { unit: 'dm' })}–${angleText(wa.hi, f, { unit: 'dm' })}`).toBe('19°34′–19°36′')
  })

  it('From Sun the day after an opposition or a conjunction: the side of the Sun is e’s own, never the widened bound’s (§9 delta 106, SCOPE C162)', () => {
    const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
    const base = states.unknownTime!.input
    // Chennai, time unknown: Śani's opposition at 23:56 IST on 2012-04-15 and Guru's conjunction at 23:55 IST on
    // 2019-12-27, minutes before each window opens; the widened range printed `−179°59′ → +178°56′` (west, then east)
    // and `+0°00′ → −0°47′`
    for (const x of [
      { y: 2012, m: 4, d: 16, p: 'Sa', path: ['+179°59′', '+178°56′'], words: 'from 179°59′ to 178°56′ east of the Sun', abs: '178°56′–179°59′', drawnAbs: 'hi' },
      { y: 2019, m: 12, d: 28, p: 'Ju', path: ['−0°00′', '−0°47′'], words: 'from 0°00′ to 0°47′ west of the Sun', abs: '0°00′–0°47′', drawnAbs: 'lo' },
    ] as const) {
      const c = unknownOn(x.y, x.m, x.d)
      const w = c.unknownTime!.window
      const { cycles, series } = daySources(c)
      const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
      const draws = grahaDraws(src)
      const cell = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === x.p)!.fromSun
      expect(cell.kind).toBe('range')
      if (cell.kind !== 'range') continue
      expect(rangeText(cell, f), `${x.p} ${x.y}-${x.m}-${x.d}`).toEqual({ kind: 'path', a: x.path[0], b: x.path[1] })
      // each bound is the engine's e as printed, from the charts computed at the window's start and end
      const atClock = (day: number): ChartResult => computeChart({ ...base, timeKnown: true, dateTime: { ...base.dateTime, year: x.y, month: x.m, day, hour: 0, minute: 0, second: 0 } }, S)
      const c0 = atClock(x.d)
      const c1 = atClock(x.d + 1)
      expect(Math.abs(c0.time.jdUt - w.start)).toBeLessThanOrEqual(SEC)
      expect(Math.abs(c1.time.jdUt - w.end)).toBeLessThanOrEqual(SEC)
      expect([signedE(elongationOf(c0, x.p), f), signedE(elongationOf(c1, x.p), f)]).toEqual([...x.path])
      // the spoken line, the hub's readout and the inspector's |e| range (U3 §3.1: absRange of this range) say the same
      const d = draws[x.p]!
      expect(d.at.kind === 'day' && rangeWords(d.at.range, f)).toBe(x.words)
      expect(spokenLines({ draws, kind: 'day', f, time: () => '', kalamsha: null, mode: '', direction: '', beyond: null, failed: NONE_FAILED }).find((l) => l.startsWith(pointEnglish(x.p)))).toContain(`${pointEnglish(x.p)} ${x.words} over the birth day`)
      expect(readoutOf(d, 'x', f, (s) => s, lettersOf('en'))!.value).toBe(`${x.path[0]} to ${x.path[1]}`)
      const ab = absRange(cell)
      expect(`${angleText(ab.lo, f, { unit: 'dm' })}–${angleText(ab.hi, f, { unit: 'dm' })}`).toBe(x.abs)
      // the capsule alone is widened, and its enclosure reaches the opposition (180°) or the Sun (0°) the day's e does not
      if (d.at.kind !== 'day') continue
      const drawn = absRange(d.at.drawn)
      expect(x.drawnAbs === 'hi' ? [drawn.hi, ab.hi < 180] : [drawn.lo, ab.lo > 0]).toEqual(x.drawnAbs === 'hi' ? [180, true] : [0, true])
    }
  })
})

/**
 * §9 delta 38, read from the drawn scene: Budha's or Śukra's chevron on its mark's lane (its tip on that lane's radius:
 * ahead of the mark or behind it) lies within the lane's [−GE, +GE], where the lane is drawn; and no chevron of theirs
 * stands on the graha's other lane (an outward chevron beside a near-lane mark did: its radius band met the far lane's
 * marks, a capsule's half width either side of the track).
 */
function chevronsOnLane(s: Scene, inp: DialInput, body: { w: number; h: number }, where: string): string[] {
  const out: string[] = []
  const g = dialGeom(body, inp.direction)
  const CAP_HALF = 4.75
  for (const p of ['Me', 'Ve'] as const) {
    const d = inp.grahas[p]
    if (!d?.ends) continue
    const ends = d.ends
    const lane = d.at.kind === 'point' ? d.at.lane : d.at.pieces[d.at.pieces.length - 1]!.lane
    if (!lane) continue
    const own = trackR(g, p, lane)
    const other = trackR(g, p, lane === 'near' ? 'far' : 'near')
    for (const m of ofGraha(marks(s, 'sy-chev'), p)) {
      const pts = piecesOf(m)[0]!
      const rs = pts.map((q) => Math.hypot(q[0] - g.cx, q[1] - g.cy))
      if (Math.min(...rs) < other + CAP_HALF && Math.max(...rs) > other - CAP_HALF) out.push(`${where}: ${p}'s chevron stands on its ${lane === 'near' ? 'far' : 'near'} lane (radii ${Math.min(...rs).toFixed(1)} to ${Math.max(...rs).toFixed(1)}, the lane at ${other.toFixed(1)})`)
      if (Math.abs(rs[1]! - own) >= 0.5) continue
      const off = pts.map((q) => eAt(g, q)).filter((e) => e < ends.west - 1e-6 || e > ends.east + 1e-6)
      if (off.length) out.push(`${where}: ${p}'s chevron stands past its lane's end (e ${off.map((e) => e.toFixed(2)).join(', ')} outside ${ends.west.toFixed(2)} to ${ends.east.toFixed(2)})`)
    }
  }
  return out
}

describe('S16-A1 / S16-A2: label rules 1–4 over Transit sweeps', () => {
  /** SU1 by containment (a scrub asks a cycle once), SU2 in 60-day windows. */
  function transitDraws(c: ChartResult) {
    const cyc = new Map<Dialled, SynodicCycle[]>()
    const ser: { start: number; end: number; s: TransitSeries }[] = []
    return (t: number): Partial<Record<Dialled, GrahaDraw>> => {
      const A = ISSUE_ORDER.map((p) => {
        const list = cyc.get(p) ?? []
        let hit = list.find((x) => x.start <= t && t < x.end)
        if (!hit) {
          hit = cycleAt(c, p, t)
          cyc.set(p, [...list, hit])
        }
        return hit
      })
      let s = ser.find((x) => x.start <= t - 1 && t + 1 <= x.end)
      if (!s) {
        const start = Math.floor(t) - 1
        s = { start, end: start + 62, s: seriesOver(c, start, start + 62) }
        ser.push(s)
      }
      return grahaDraws({ kind: 'transit', chart: c, t, cycles: landedCycles('transit', null, A, []), series: s.s, tchart: null })
    }
  }

  /**
   * Rules 1–4 read from the drawn scene (independently of the placement): one label and one chevron per graha. A label
   * on another graha's drawn track is the last tier (§9 delta 18): it goes in `onTracks`, and the layout's own count of
   * them must agree. A chip less than 5 px from the ☉ glyph's box (1 px and SUN_GAP's 4) is the fallback of delta 52:
   * it goes in `nearSun`, and the layout's count must agree.
   */
  function rules(s: Scene, inp: DialInput, body: { w: number; h: number }, where: string, onTracks: string[], alongs: string[], nearSun: string[] = []): string[] {
    const out: string[] = auditOk(s).map((x) => `${where}: ${x}`)
    const before = onTracks.length
    const alongBefore = alongs.length
    const sunBefore = nearSun.length
    const sunMark = s.static.find((m) => m.cls === 'sy-sun')
    if (sunMark?.t !== 'circle') throw new Error('the ☉ is a circle')
    // the ☉ glyph's box as the layout keeps it: its radius and 1 px
    const sunBox = { x0: sunMark.cx - sunMark.r - 1, y0: sunMark.cy - sunMark.r - 1, x1: sunMark.cx + sunMark.r + 1, y1: sunMark.cy + sunMark.r + 1 }
    const g = dialGeom(body, inp.direction)
    const hubR = (RADII.Mo - 9) * g.k
    // the tracks as drawn: Śani's, Guru's, Maṅgala's and Candra's circles; Budha's and Śukra's lanes
    const tracks = [...s.static, ...s.dynamic]
      .filter((m) => m.cls.split(' ').includes('sy-trk') && m.data?.track)
      .map((m) => ({ p: m.data!.track as Dialled, circle: m.t === 'circle' ? m.r : null, pts: piecesOf(m)[0] ?? [] }))
    for (const p of DIALLED) {
      const d = inp.grahas[p]!
      const lbl = s.text.filter((t) => t.data?.graha === p)
      const abbr = lbl.find((t) => t.data?.part === 'abbr')
      if (!abbr) {
        out.push(`${where}: ${p} has no label`)
        continue
      }
      if (ofGraha(marks(s, 'sy-chev'), p).length !== 1) out.push(`${where}: ${p} has ${ofGraha(marks(s, 'sy-chev'), p).length} chevrons`)
      const chip = abbr.chip!
      // rule 1: on the dot's side of the Sun's axis
      if (d.at.kind === 'point') {
        const lane = d.at.lane
        const r = trackR(g, p, lane)
        const th = sunTheta(d.at.e, inp.direction)
        const x = g.cx + r * Math.cos((th * Math.PI) / 180)
        if (Math.abs(x - g.cx) >= 0.5 && (x > g.cx ? chip.x0 < g.cx : chip.x1 > g.cx)) out.push(`${where}: ${p}'s label stands across the Sun's axis`)
        // rule 2: on its own drawn lane, no own end tick between the dot and the label's far side
        const ticks = ofGraha(marks(s, 'sy-end'), p).flatMap((m) => piecesOf(m).map((pc) => ({ e: eAt(g, pc[1]!), r: Math.hypot(pc[0]![0] - g.cx, pc[0]![1] - g.cy) + 5 * g.k })))
        const corners: Pt[] = [
          [chip.x0, chip.y0],
          [chip.x1, chip.y0],
          [chip.x0, chip.y1],
          [chip.x1, chip.y1],
        ]
        const rs = corners.map(([cx, cy]) => Math.hypot(cx - g.cx, cy - g.cy))
        const nx = Math.max(chip.x0, Math.min(g.cx, chip.x1))
        const ny = Math.max(chip.y0, Math.min(g.cy, chip.y1))
        const rMin = Math.hypot(nx - g.cx, ny - g.cy)
        const es = corners.map((q) => d.at.kind === 'point' ? (d.at.e + wrap180(eAt(g, q) - d.at.e)) : 0)
        const lo = Math.min(...es)
        const hi = Math.max(...es)
        const lanes = isInner(p) ? (['far', 'near'] as const).map((l) => trackR(g, p, l)) : [trackR(g, p, null)]
        for (const lr of lanes) {
          if (lr < rMin || lr > Math.max(...rs)) continue
          if (isInner(p) && d.ends && !(lo <= d.ends.east && hi >= d.ends.west)) continue
          for (const tk of ticks) {
            if (Math.abs(tk.r - lr) > 0.6) continue
            const te = d.at.e + wrap180(tk.e - d.at.e)
            const between = hi < d.at.e ? te >= lo && te < d.at.e : lo > d.at.e ? te > d.at.e && te <= hi : te >= lo && te <= hi
            if (between) out.push(`${where}: ${p}'s label stands on its own lane past its end tick at ${tk.e}`)
          }
        }
      }
      // §9 delta 73: Budha's and Śukra's chips off the lane the mark does not stand on, as drawn, its 1 px stroke included
      if (isInner(p)) {
        const own = d.at.kind === 'point' ? [d.at.lane] : [...new Set(d.at.pieces.map((pc) => pc.lane))]
        for (const t of tracks.filter((x) => x.p === p && x.circle === null)) {
          const r = Math.hypot(t.pts[0]![0] - g.cx, t.pts[0]![1] - g.cy)
          const lane = (['far', 'near'] as const).find((l) => Math.abs(trackR(g, p, l) - r) < 0.6)
          if (lane === undefined) out.push(`${where}: ${p}'s lane at r = ${r.toFixed(2)} is neither of its lanes`)
          else if (!own.includes(lane) && t.pts.some((q, i) => i > 0 && segInBox(t.pts[i - 1]!, q, grow(chip, 0.5)))) out.push(`${where}: ${p}'s label stands on its ${lane} lane, its mark on the ${own.join(' and ')}`)
        }
      }
      // rule 3: out of the hub keep-out
      const nx = Math.max(chip.x0, Math.min(g.cx, chip.x1))
      const ny = Math.max(chip.y0, Math.min(g.cy, chip.y1))
      if (Math.hypot(nx - g.cx, ny - g.cy) < hubR - 1e-9) out.push(`${where}: ${p}'s label is in the hub keep-out`)
      // rule 3 (§9 delta 18): off every other dialled graha's drawn track or lane, as drawn, unless no place off them held
      const on = tracks.filter((t) => t.p !== p && (t.circle ? ringMeets(g, t.circle, grow(chip, 0.5)) : t.pts.some((q, i) => i > 0 && segInBox(t.pts[i - 1]!, q, grow(chip, 0.5)))))
      if (on.length) onTracks.push(`${where}: ${p} on ${[...new Set(on.map((t) => t.p))].join(', ')}`)
      // §9 delta 52: a chip 4 px further from the ☉ than from other boxes, unless no place held so
      const sunGap = Math.max(sunBox.x0 - chip.x1, chip.x0 - sunBox.x1, sunBox.y0 - chip.y1, chip.y0 - sunBox.y1)
      if (sunGap < 5) nearSun.push(`${where}: ${p} ${sunGap.toFixed(1)} px from the ☉`)
    }
    if (onTracks.length - before !== (s.counts.labelsOnTracks ?? 0)) out.push(`${where}: ${onTracks.length - before} labels on another track, the layout counts ${s.counts.labelsOnTracks ?? 0}`)
    if (nearSun.length - sunBefore !== (s.counts.labelsNearSun ?? 0)) out.push(`${where}: ${nearSun.length - sunBefore} labels near the ☉, the layout counts ${s.counts.labelsNearSun ?? 0}`)
    // rule 4: each leader at least LEADER_MIN and at most LEADER_MAX long as drawn (§9 delta 91), ending at its label's
    // glyphs (§9 delta 18), crossing at most one other graha's drawn track (Budha's and Śukra's two lanes are one track)
    out.push(...leaderLengths(s, where))
    out.push(...leaderAims(s, where))
    for (const m of marks(s, 'inst-leader')) {
      const [a, b] = piecesOf(m)[0]! as [Pt, Pt]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len > 110 + 1e-6) out.push(`${where}: a leader of ${len.toFixed(1)} px`)
      const owner = s.text.find((t) => t.data?.part === 'abbr' && t.chip && b[0] >= t.chip.x0 - 1e-6 && b[0] <= t.chip.x1 + 1e-6 && b[1] >= t.chip.y0 - 1e-6 && b[1] <= t.chip.y1 + 1e-6)?.data?.graha as Dialled | undefined
      if (!owner) {
        out.push(`${where}: a leader ends outside every chip`)
        continue
      }
      const own = s.text.filter((t) => t.data?.graha === owner)
      const glyph = Math.min(...own.map((t) => boxDist(t.box, b)))
      if (!(glyph > 0 && glyph <= 1.5)) out.push(`${where}: ${owner}'s leader ends ${glyph.toFixed(2)} px from its glyphs`)
      // §9 deltas 52, 101: it ends at the abbreviation or a words line, at the superscript only where each leader to
      // those, toward its letters from the mark (a dot's centre, a capsule's leader's start), would enter another glyph's box
      const main = own.filter((t) => t.data?.part !== 'sup')
      const sup = own.find((t) => t.data?.part === 'sup')
      if (Math.min(...main.map((t) => boxDist(t.box, b))) > 1.5 && sup) {
        const dot = ofGraha(marks(s, 'sy-dot'), owner)[0]
        const from: Pt = dot?.t === 'circle' ? [dot.cx, dot.cy] : a
        const clear = main.filter((t) => {
          const em = grow(t.box, 1)
          const ink = inkOf(t)
          const aim: Pt = [Math.max(ink.x0, Math.min(from[0], ink.x1)), Math.max(ink.y0, Math.min(from[1], ink.y1))]
          const c = clipToBox(from, aim, em)
          const end: Pt = c ? [from[0] + (aim[0] - from[0]) * c[0], from[1] + (aim[1] - from[1]) * c[0]] : from
          return !own.some((o) => o !== t && segInBox(from, end, grow(o.box, 1)))
        })
        if (clear.length) out.push(`${where}: ${owner}'s leader ends at its superscript, where one to ${clear.map((t) => t.text).join(', ')} enters no other glyph`)
      }
      // §9 delta 52: 2 px clear of every other graha's chevron (its stroke's centreline: 2 px and its 0.75 half width)
      for (const ch of marks(s, 'sy-chev').filter((m) => m.data?.graha !== owner)) {
        const pts = piecesOf(ch)[0]!
        for (let i = 1; i < pts.length; i++) if (segSegDist(a, b, pts[i - 1]!, pts[i]!) < 2.75 - 1e-6) out.push(`${where}: ${owner}'s leader passes within 2 px of ${String(ch.data?.graha)}'s chevron`)
      }
      const crossed = new Set(tracks.filter((t) => t.p !== owner && (t.circle ? segMeetsRing(g, t.circle, a, b) : t.pts.some((q, i) => i > 0 && segsMeet(a, b, t.pts[i - 1]!, q)))).map((t) => t.p))
      if (crossed.size > 1) out.push(`${where}: ${owner}'s leader crosses ${[...crossed].join(', ')}`)
      // §9 delta 25: a leader that runs along its own track or lanes (within 2 px of it, read every 0.25 px, for more than
      // 4 px) is the last tiers' and counted
      let worst = 0
      for (const t of tracks.filter((x) => x.p === owner)) {
        const r = t.circle ?? Math.hypot(t.pts[0]![0] - g.cx, t.pts[0]![1] - g.cy)
        const span = t.circle ? null : ([eAt(g, t.pts[0]!), eAt(g, t.pts[t.pts.length - 1]!)].sort((x, y) => x - y) as [number, number])
        const n = Math.max(1, Math.ceil(len / 0.25))
        let run = -1
        for (let i = 0; i <= n; i++) {
          const q: Pt = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]
          const e = eAt(g, q)
          const near = Math.abs(Math.hypot(q[0] - g.cx, q[1] - g.cy) - r) < 2 && (!span || (e >= span[0] - 1e-9 && e <= span[1] + 1e-9))
          run = near ? run + 1 : -1
          worst = Math.max(worst, (run * len) / n)
        }
      }
      // §9 delta 102: a dot's leader that leaves the dot less than 20° off its track's tangent (the leader's share along
      // the dot's radius, read from the drawn dot and leader) is counted too
      const dot = ofGraha(marks(s, 'sy-dot'), owner)[0]
      const off = dot?.t === 'circle' ? (Math.asin(Math.min(1, Math.abs(((b[0] - a[0]) * (dot.cx - g.cx) + (b[1] - a[1]) * (dot.cy - g.cy)) / (len * Math.hypot(dot.cx - g.cx, dot.cy - g.cy))))) * 180) / Math.PI : 90
      if (worst > 4) alongs.push(`${where}: ${owner}'s leader runs ${worst.toFixed(1)} px along its own track`)
      else if (off < 20) alongs.push(`${where}: ${owner}'s leader leaves its dot ${off.toFixed(1)}° off its track`)
    }
    if (alongs.length - alongBefore !== (s.counts.leadersAlongOwn ?? 0)) out.push(`${where}: ${alongs.length - alongBefore} leaders along their own track, the layout counts ${s.counts.leadersAlongOwn ?? 0}`)
    out.push(...chevronsOnLane(s, inp, body, where))
    out.push(...inkUnderChips(s, where))
    return out
  }

  const run = (c: ChartResult, times: number[], widths: number[], display: DisplaySettings, label: string): { frames: number; onTracks: string[]; alongs: string[]; nearSun: string[] } => {
    const at = transitDraws(c)
    const problems: string[] = []
    const onTracks: string[] = []
    const alongs: string[] = []
    const nearSun: string[] = []
    let frames = 0
    for (const t of times) {
      const draws = at(t)
      if (DIALLED.some((p) => !draws[p])) {
        problems.push(`${label} t=${t}: a graha has no series`)
        continue
      }
      for (const direction of DIRS)
        for (const w of widths) {
          const body = { w, h: 607 }
          const inp = inputOf(c, 'transit', draws, { direction, display })
          let s: Scene
          try {
            s = layoutDial(inp, body, measure)
          } catch (e) {
            problems.push(`${label} t=${t} w=${w} ${direction}: ${(e as Error).message}`)
            continue
          }
          frames++
          problems.push(...rules(s, inp, body, `${label} t=${t} w=${w} ${direction}`, onTracks, alongs, nearSun))
        }
    }
    expect(problems.slice(0, 12)).toEqual([])
    // every frame where no place off the other tracks held (§9 delta 18) and every leader along its own track (§9 delta
    // 25), listed whole for IN-suryantara §10 (ruling C22)
    console.log(`${label}: ${frames} frames, ${onTracks.length} labels on another track${onTracks.length ? `: ${onTracks.join('; ')}` : ''}; ${alongs.length} leaders along their own track${alongs.length ? `: ${alongs.join('; ')}` : ''}; ${nearSun.length} labels near the ☉${nearSun.length ? `: ${nearSun.join('; ')}` : ''}`)
    return { frames, onTracks, alongs, nearSun }
  }

  it('rule 3 (§9 delta 18): the reference birth at the 1440 and 1280 bodies, English and Devanagari: no label on another graha’s track', () => {
    const c = charts.ref
    const cycles = landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), [])
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles, series: null, tchart: null })
    const hi: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
    const problems: string[] = []
    const onTracks: string[] = []
    const alongs: string[] = []
    const nearSun: string[] = []
    for (const [label, body] of Object.entries(BODY))
      for (const direction of DIRS)
        for (const [script, display] of [
          ['en', DEFAULT_DISPLAY_SETTINGS],
          ['hi', hi],
        ] as const) {
          const inp = inputOf(c, 'birth', draws, { direction, display })
          problems.push(...rules(layoutDial(inp, body, measure), inp, body, `${label} ${direction} ${script}`, onTracks, alongs, nearSun))
        }
    expect(problems).toEqual([])
    expect(onTracks).toEqual([])
    // §9 delta 52: at the reference birth Budha stands 2°46′ east of the Sun, and its label keeps the ☉'s extra gap
    expect(nearSun).toEqual([])
    // §9 delta 25: at the reference birth no leader runs along its own track
    expect(alongs).toEqual([])
  })

  // the prototype's failing days: 121, 591 and 660.167–660.5 of its Transit window (from JD 2461002.0, 2025-11-24)
  const T0 = 2461002.0
  it('S16-A1: whole days over two years at the 1440 and 1280 bodies, both directions', () => {
    const times = Array.from({ length: 730 }, (_, i) => T0 + i)
    const r = run(charts.ref, times, [602, 522], DEFAULT_DISPLAY_SETTINGS, 'days')
    expect(r.frames).toBe(730 * 4)
  }, 240_000)
  it('S16-A1: whole days over a year at the four widths between the 1440 and 1280 bodies, both directions (the six with the sweep above)', () => {
    const times = Array.from({ length: 365 }, (_, i) => T0 + i)
    const r = run(charts.ref, times, SIX.slice(1, 5), DEFAULT_DISPLAY_SETTINGS, 'days4')
    expect(r.frames).toBe(365 * 4 * 2)
  }, 240_000)
  it('S16-A1 / S16-A2: 2-hour steps over the prototype’s failing days (121, 591, 660), its day 660.333 and the e2e’s Transit instant (a waxing crescent) at the six widths', () => {
    const times: number[] = []
    for (const d of [120, 121, 122, 590, 591, 592, 659, 660, 661]) for (let h = 0; h < 24; h += 2) times.push(T0 + d + h / 24)
    times.push(2461642.054166667)
    // the e2e's Transit now, 2026-12-12 15:02 IST (the Moon 36° east of the Sun, a waxing crescent): it failed closed on
    // Candra's label before §9 deltas 6 and 7
    times.push(2461386.897222222)
    const r = run(charts.ref, times, SIX, DEFAULT_DISPLAY_SETTINGS, '2h')
    expect(r.frames).toBe(times.length * SIX.length * 2)
  }, 240_000)
  it('S16-A1: Devanagari labels over a year of whole days at the six widths', () => {
    const hi: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
    const times = Array.from({ length: 365 }, (_, i) => T0 + 0.5 + i)
    const r = run(charts.ref, times, SIX, hi, 'hi')
    expect(r.frames).toBe(365 * SIX.length * 2)
  }, 240_000)
  it('delta 73: at the 1800-02-15 edge, Budha and Śukra refused on their far lanes, no chip stands on its near lane (rules 1–4 at the 1440 and 1280 bodies, both directions)', () => {
    const c = charts.ref
    // 1800-02-15 12:00 UT: every SU1 call but Candra's is refused (the cycle reaches before the ephemeris), the chart at
    // the instant is computed (review 1 of wave 3: Budha's and Śukra's chips stood on their near lanes)
    const t = Date.UTC(1800, 1, 15, 12) / 86_400_000 + 2440587.5
    expect(chartCovers(t)).toBe(true)
    const A: (SynodicCycle | null)[] = []
    const refused = new Set<Dialled>()
    for (const p of ISSUE_ORDER) {
      try {
        A.push(cycleAt(c, p, t))
      } catch {
        A.push(null)
        refused.add(p)
      }
    }
    expect([...refused].sort()).toEqual(['Ju', 'Ma', 'Me', 'Sa', 'Ve'])
    const d = new Date(jdToMs(t))
    const tchart = computeChart({ ...c.input, name: 'Transit', dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: 12, minute: 0, second: 0 }, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null }, c.settings)
    const draws = grahaDraws({ kind: 'transit', chart: c, t, cycles: landedCycles('transit', null, A, []), series: seriesOver(c, JD_UT_MIN, t + 30), tchart, refused })
    expect(Object.keys(draws).sort()).toEqual([...DIALLED].sort())
    for (const p of ['Me', 'Ve'] as const) expect([draws[p]!.refused, draws[p]!.at.kind === 'point' ? draws[p]!.at.lane : null], p).toEqual([true, 'far'])
    const problems: string[] = []
    const onTracks: string[] = []
    const alongs: string[] = []
    for (const [label, body] of Object.entries(BODY))
      for (const direction of DIRS) {
        const inp = inputOf(c, 'transit', draws, { direction, t })
        problems.push(...rules(layoutDial(inp, body, measure), inp, body, `1800-02-15 ${label} ${direction}`, onTracks, alongs))
      }
    expect(problems).toEqual([])
    // §9 delta 102: Budha's leader no longer leaves its dot beside its own lane (review 2 of wave 4, shot 75)
    expect(alongs).toEqual([])
  }, 240_000)
})

describe('the review’s cases (IN-suryantara §7, §9 deltas 11–13)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const zoneOf = (c: ChartResult): ((jd: number) => string) => {
    const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
    return (jd) => fmtTime(jd, zone, DEFAULT_DISPLAY_SETTINGS)
  }
  const birth = (c: ChartResult): Partial<Record<Dialled, GrahaDraw>> => grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })

  it('a day range across the opposition: the table and the readout print each bound in [−180°, 180°), as it is spoken', () => {
    // 2026-12-24 IST holds the full moon: the Moon's e runs from +175°50′ through 180° to −169°51′
    const c = unknownOn(2026, 12, 24)
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
    const draws = grahaDraws(src)
    const mo = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === 'Mo')!
    expect(mo.fromSun.kind).toBe('range')
    if (mo.fromSun.kind !== 'range') return
    expect(mo.fromSun.hi).toBeGreaterThan(180)
    const shown = rangeText(mo.fromSun, f)
    expect(shown.kind).toBe('path')
    const printed = [shown.a, shown.b]
    expect(printed).toEqual(['+175°50′', '−169°51′'])
    // each bound printed is an elongation: in [−180°, 180°)
    for (const b of printed) {
      const m = /^([+−])(\d+)°(\d+)′$/.exec(b)!
      const v = (m[1] === '−' ? -1 : 1) * (Number(m[2]) + Number(m[3]) / 60)
      expect(v >= -180 && v < 180, b).toBe(true)
    }
    // the table's bounds are the spoken range's, side for side
    const spoken = rangeWords(draws.Mo!.at.kind === 'day' ? draws.Mo!.at.range : { lo: 0, hi: 0, run: null }, f)
    expect(spoken).toBe('from 175°50′ east to 169°51′ west of the Sun')
    const asWords = printed.map((b) => `${b.slice(1)} ${b.startsWith('−') ? 'west' : 'east'}`)
    expect(spoken).toBe(`from ${asWords[0]} to ${asWords[1]} of the Sun`)
    expect(readoutOf(draws.Mo, 'Candra', f, (x) => x, lettersOf('en'))).toEqual({ name: 'Candra', value: '+175°50′ to −169°51′', split: ['+175°50′ to', '−169°51′'], state: null, note: null })
    // the chevron's words turn at the opposition (SU1's event inside the window, within 1 s)
    const opp = [cycles.Mo!.A, ...(cycles.Mo!.B ? [cycles.Mo!.B] : [])].flatMap((x) => x.events).find((e) => e.kind === 'opposition' && e.jdUt > w.start && e.jdUt < w.end)!
    expect(draws.Mo!.approach.map((x) => x.a)).toEqual(['away', 'toward'])
    expect(Math.abs(draws.Mo!.approach[0]!.to - opp.jdUt)).toBeLessThanOrEqual(SEC)
    const time = zoneOf(c)
    expect(approachWords(draws.Mo!.approach, time)).toBe(`drawing away from the Sun until ${time(opp.jdUt)}, toward the Sun from then`)
  })

  it('kālāṃśa from the setting at a polar place where every graha fell back: no asta arc, no orb mark, no asta legend', () => {
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const c = computeChart(states.polar!.input, k)
    // the engine fell back to longitude for every dialled graha (|tan φ tan δ| > 1 at 69.65° N)
    expect(fellBack(c)).toEqual([...DIALLED])
    for (const p of DIALLED) expect(c.dignity.combustion[p].measure).toBe('longitude')
    const draws = birth(c)
    for (const p of DIALLED) expect(draws[p]!.arcs.filter((a) => a.kind === 'asta')).toEqual([])
    const inp = inputOf(c, 'birth', draws)
    expect(inp.kalamsha).toBe(true)
    expect(inp.orbs).toEqual({})
    const s = layoutDial(inp, BODY[1440], measure)
    expect(auditOk(s)).toEqual([])
    expect(marks(s, 'sy-orb')).toEqual([])
    expect(marks(s, 'sy-asta').filter((m) => m.data?.graha)).toEqual([])
    const legend = s.text.filter((t) => String(t.data?.cap ?? '').startsWith('cap-leg')).map((t) => t.text)
    expect(legend.some((x) => x.startsWith('asta'))).toBe(false)
    // every graha fell back: the legend's line in place of the asta key says kālāṃśa is undefined here (§9 delta 17),
    // clear of the numerals at every body; the spoken list says it whole
    expect(legend[legend.length - 1]).toBe('kālāṃśa undefined: no asta arc')
    for (const direction of DIRS) for (const body of SIX.map((w) => ({ w, h: 607 }))) expect(auditOk(layoutDial(inputOf(c, 'birth', draws, { direction }), body, measure))).toEqual([])
    const fb = fallbackOf('birth', c)
    expect(spokenLines({ draws, kind: 'birth', f, time: () => '', kalamsha: kalamshaLines(fb, lettersOf('en')).spoken, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })).toContain(DIAL_WORDS.undefinedAll)
    // the tag gives the engine's reason (the graha or the Sun does not rise and set here), never |tan φ tan δ| > 1
    expect(fallbackTag(fb)).toEqual({ text: 'kālāṃśa fell back', title: 'kālāṃśa is undefined here for Śani, Guru, Maṅgala, Śukra, Budha, Candra (the graha or the Sun does not rise and set here): their combustion is measured in longitude' })
    for (const w of c.warnings.filter((x) => x.code === 'COMBUSTION_KALAMSHA_FALLBACK')) expect(w.message).toContain('it or the Sun does not rise and set here')
    // the Orb cells say their measure: longitude where kālāṃśa fell back
    const rows = motionRows({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: {}, series: null, tchart: null }, draws, DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) {
      const o = rows.find((r) => r.p === p)!.orb
      expect(o.kind === 'value' && o.v.measure === 'longitude' && o.v.fellBack).toBe(true)
    }
    // Ṣaḍbala is undefined at the polar birth: every Ceṣṭā cell is empty with its reason
    for (const r of rows) expect(r.cheshta.kind).toBe('none')
  })

  it('kālāṃśa over the birth day at Tromsø (2025-03-04, time unknown): the fallback is the working chart’s, never the day’s fact (§9 delta 15)', () => {
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const base = states.polar!.input
    const inp: ChartInput = { ...base, name: 'Tromsø 2025-03-04', timeKnown: false, dateTime: { ...base.dateTime, year: 2025, month: 3, day: 4 } }
    // the engine at two hours of that day: Candra's kālāṃśa is defined at 03:00 and undefined at 18:00
    const atHour = (hour: number): ChartResult => computeChart({ ...inp, timeKnown: true, dateTime: { ...inp.dateTime, hour, minute: 0, second: 0 } }, k)
    expect(atHour(3).dignity.combustion.Mo.fellBackToLongitude).toBe(false)
    expect(atHour(18).dignity.combustion.Mo.fellBackToLongitude).toBe(true)
    const c = computeChart(inp, k)
    expect(c.unknownTime).toBeTruthy()
    const fb = fallbackOf('day', c)
    expect(fb.open).toEqual([...DIALLED])
    // the working chart names Guru and Maṅgala, not Candra: stated as the working chart's, in the Varies words
    expect(fb.fell).toEqual(['Ju', 'Ma'])
    const tag = fallbackTag(fb)!
    expect(tag.text).toBe('kālāṃśa may fall back')
    expect(tag.title).toMatch(/^kālāṃśa may be undefined over the birth day where the graha or the Sun does not rise and set here/)
    expect(tag.title).toContain('At the working chart’s moment it is for Guru, Maṅgala.')
    expect(tag.title).toMatch(/changes with the birth time\.$/)
    expect(tag.title).not.toMatch(/kālāṃśa is undefined here/)
    // the legend keeps the kālāṃśa line, and the spoken line names the working chart's grahas as such
    expect(kalamshaLines(fb, lettersOf('en'))).toEqual({ key: DIAL_WORDS.kalamshaKey(lettersOf('en')), spoken: `${DIAL_WORDS.kalamsha}; kālāṃśa may be undefined over the birth day (at the working chart’s moment for Guru, Maṅgala)` })
    // each Orb title says the measure may change over the day, whatever the working chart's fallback
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: c.unknownTime!.window.start, cycles, series, tchart: null }
    const rows = motionRows(src, grahaDraws(src), DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) {
      const o = rows.find((r) => r.p === p)!.orb
      expect(o.kind === 'value' && o.v.open, p).toBe(true)
      const orbs = o.kind === 'value' ? (o.v.direct === o.v.retrograde ? `${o.v.direct}°` : `direct ${o.v.direct}°, retrograde ${o.v.retrograde}°`) : ''
      if (o.kind === 'value') expect(orbTitle(o.v, o.v.open)).toBe(`in kālāṃśa where it is defined, else in longitude (kālāṃśa may be undefined over the birth day): ${orbs}`)
    }
    // at a moment the fallback is a fact: 18:00 names Candra too
    const m = fallbackOf('birth', atHour(18))
    expect(m.open).toEqual([])
    expect(m.fell).toContain('Mo')
    expect(fallbackTag(m)!.text).toBe('kālāṃśa fell back')
    // one orb where the engine's two are equal (§9 delta 37: Candra is never retrograde), both where they differ
    expect(orbTitle({ direct: 12, retrograde: 12, measure: 'longitude', fellBack: true }, false)).toBe('in longitude (kālāṃśa is undefined here): 12°')
    expect(orbTitle({ direct: 14, retrograde: 12, measure: 'longitude', fellBack: false }, false)).toBe('in longitude: direct 14°, retrograde 12°')
    const ref = motionRows({ kind: 'birth', chart: charts.ref, t: charts.ref.time.jdUt, cycles: {}, series: null, tchart: null }, {}, DEFAULT_DISPLAY_SETTINGS)
    const mo = ref.find((r) => r.p === 'Mo')!.orb
    expect(mo.kind === 'value' && orbTitle(mo.v, mo.v.open)).toBe(`in longitude: ${charts.ref.dignity.combustion.Mo.orbs!.direct}°`)
  })

  it('the legend’s keys are one block: their texts start at one x, each swatch 11 px ending 5 px before its word (§9 deltas 21, 39)', () => {
    const c = charts.ref
    const draws = birth(c)
    for (const body of [BODY[1440], BODY[1280]]) {
      const s = layoutDial(inputOf(c, 'birth', draws), body, measure)
      const legend = s.text.filter((t) => String(t.data?.cap ?? '').startsWith('cap-leg'))
      expect(legend.map((t) => t.text)).toEqual(['asta (C)', 'vakra (R)', 'lanes: outer far, inner near'])
      const [asta, vakra, lanes] = legend as [(typeof legend)[0], (typeof legend)[0], (typeof legend)[0]]
      expect(asta.box.x0).toBeCloseTo(vakra.box.x0, 9)
      // the block flush right (its widest key ends at the box's edge), and the note flush right
      expect(Math.max(asta.box.x1, vakra.box.x1)).toBeCloseTo(body.w, 6)
      expect(lanes.box.x1).toBeCloseTo(body.w, 6)
      const swatches = [...s.dynamic, ...s.static].filter((m) => (m.cls === 'sy-asta' || m.cls === 'sy-vak') && !m.data?.graha)
      expect(swatches.length).toBe(2)
      // the vakra's dash · gap · dash (4 · 3 · 4) exactly: before, a 14 px swatch ended in its gap
      for (const m of swatches) {
        expect(m.t === 'line' && m.p1[0]).toBeCloseTo(asta.box.x0 - 5, 9)
        expect(m.t === 'line' && m.p1[0] - m.p0[0]).toBeCloseTo(11, 9)
      }
    }
  })

  it('the nodes’ R over the birth day under true nodes with their own direction: open where the engine says so (R-K, W8)', () => {
    const T = mergeCalcSettings({ core: { nodes: { type: 'true', alwaysRetrograde: false } } } as never)
    const c = computeChart(states.unknownTime!.input, T)
    expect(c.indeterminate).toEqual(expect.arrayContaining(['bodies.Ra.motion', 'bodies.Ke.motion']))
    const w = c.unknownTime!.window
    const { cycles, series } = daySources(c)
    const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
    const rows = motionRows(src, grahaDraws(src), DEFAULT_DISPLAY_SETTINGS)
    for (const p of ['Ra', 'Ke'] as const) {
      const r = rows.find((x) => x.p === p)!
      expect(r.R).toEqual({ kind: 'value', v: { kind: 'varies' } })
      expect(stateWords(r.C, r.R, () => '', lettersOf('en'))).toBe('R: undetermined')
      expect(stateParts(r.C, r.R, () => '', lettersOf('en'))).toEqual([{ flag: 'R', letter: 'R', words: 'undetermined', text: 'R: undetermined', varies: true }])
    }
    // with the default mean nodes the nodes are retrograde all day, a known fact, tagged as the planet table tags it:
    // only under the display's mean-node R marker (display §6.1; §9 delta 99); without it the cell says why (delta 100)
    const { cycles: c0, series: s0 } = daySources(charts.unknown)
    const src0 = { kind: 'day' as const, chart: charts.unknown, t: charts.unknown.unknownTime!.window.start, cycles: c0, series: s0, tchart: null }
    expect(charts.unknown.bodies.Ra.retrograde).toBe(true)
    const ra0 = motionRows(src0, grahaDraws(src0), DEFAULT_DISPLAY_SETTINGS).find((x) => x.p === 'Ra')!
    expect(ra0.R).toEqual({ kind: 'none', why: NODE_R_HIDDEN })
    const marked = { markers: { ...DEFAULT_DISPLAY_SETTINGS.markers, nodesRetro: true } }
    expect(motionRows(src0, grahaDraws(src0), marked).find((x) => x.p === 'Ra')!.R).toEqual({ kind: 'value', v: { kind: 'all', on: true } })
  })

  it('the C and R letters in the label script: superscripts, legend and State as the chart writes them (अ, व)', () => {
    const c = charts.ref
    const draws = birth(c)
    const hi: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
    const s = layoutDial(inputOf(c, 'birth', draws, { display: hi }), BODY[1440], measure)
    expect(auditOk(s)).toEqual([])
    const sup = Object.fromEntries(s.text.filter((t) => t.data?.part === 'sup').map((t) => [t.data!.graha, t.text]))
    const want = Object.fromEntries(DIALLED.map((p) => [p, `${c.dignity.combustion[p].combust ? 'अ' : ''}${c.bodies[p].retrograde ? 'व' : ''}`]).filter(([, v]) => v))
    expect(sup).toEqual(want)
    expect(sup.Me).toBe('अ')
    expect(sup.Ju).toBe('व')
    for (const t of s.text.filter((x) => x.data?.part === 'sup')) expect(t.lang).toBe('sa-Deva')
    // §9 delta 74: the legend's terms in the label script, each key `lang="sa-Deva"`; under English labels in IAST, no lang
    const keysOf = (sc: Scene): [string, string | undefined][] => sc.text.filter((t) => String(t.data?.cap ?? '').startsWith('cap-leg') && /\(.\)$/.test(t.text)).map((t) => [t.text, t.lang])
    expect(keysOf(s)).toEqual([
      ['अस्त (अ)', 'sa-Deva'],
      ['वक्र (व)', 'sa-Deva'],
    ])
    expect(keysOf(layoutDial(inputOf(c, 'birth', draws), BODY[1440], measure))).toEqual([
      ['asta (C)', undefined],
      ['vakra (R)', undefined],
    ])
    // and under kālāṃśa the rows' term follows the label mode
    expect(kalamshaLines({ fell: [], open: [] }, lettersOf('hi')).key).toBe('orb in kālāṃśa: no अस्त arc')
    expect(DIAL_WORDS.undefinedKey(lettersOf('hi'))).toBe('kālāṃśa undefined: no अस्त arc')
    expect(DIAL_WORDS.undefinedKey(lettersOf('en'))).toBe('kālāṃśa undefined: no asta arc')
    const rows = motionRows({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: {}, series: null, tchart: null }, draws, DEFAULT_DISPLAY_SETTINGS)
    const ju = rows.find((r) => r.p === 'Ju')!
    expect(stateWords(ju.C, ju.R, () => '', lettersOf('hi'))).toBe('व')
    expect(stateWords(ju.C, ju.R, () => '', lettersOf('en'))).toBe('R')
  })

  it('the almanac: English names for conjunctions, opposition and greatest elongations; vakrī and mārgī; each e as solved', () => {
    expect(Object.values(EVENT_WORDS).map(([w]) => w).filter(Boolean)).toEqual(['vakrī', 'mārgī', 'asta', 'udaya'])
    for (const k of ['conjSup', 'conjInf', 'conj', 'opposition', 'maxElongEast', 'maxElongWest'] as const) expect(EVENT_WORDS[k][0]).toBeNull()
    // Candra's conjunction and opposition by the tithis they are, glossed, written as the app writes the tithis in the
    // label mode's script (§9 deltas 46, 60); every other graha's in English; asta, udaya, vakrī and mārgī in the label
    // mode's script too (ruling C65, delta 70): IAST under English and IAST labels, अस्त, उदय, वक्री, मार्गी under Devanagari
    for (const mode of ['en', 'iast'] as const)
      expect([eventWords('Mo', 'conj', mode), eventWords('Mo', 'opposition', mode)], mode).toEqual([
        ['Amāvāsyā', 'conjunction', 'iast'],
        ['Pūrṇimā', 'opposition', 'iast'],
      ])
    expect([eventWords('Mo', 'conj', 'hi'), eventWords('Mo', 'opposition', 'hi')]).toEqual([
      ['अमावास्या', 'conjunction', 'hi'],
      ['पूर्णिमा', 'opposition', 'hi'],
    ])
    const TERMS = ['stationRetro', 'stationDirect', 'asta', 'udaya'] as const
    for (const mode of ['en', 'iast', 'hi'] as const) {
      for (const p of DIALLED.filter((x) => x !== 'Mo')) for (const k of ['conj', 'opposition'] as const) expect(eventWords(p, k, mode)).toEqual([...EVENT_WORDS[k], 'iast'])
      for (const p of DIALLED)
        expect(
          TERMS.map((k) => eventWords(p, k, mode)),
          `${p} under ${mode}`,
        ).toEqual(mode === 'hi' ? [['वक्री', 'station, retrograde from here', 'hi'], ['मार्गी', 'station, direct from here', 'hi'], ['अस्त', 'enters the orb', 'hi'], ['उदय', 'leaves the orb', 'hi']] : TERMS.map((k) => [...EVENT_WORDS[k], 'iast']))
    }
    expect(cycleAt(charts.ref, 'Mo', charts.ref.time.jdUt).events.map((e) => e.kind)).toEqual(expect.arrayContaining(['conj', 'opposition']))
    // the reference Budha cycle: asta and udaya at the orbs (12° retrograde, 14° direct), the conjunctions at 0°00′
    const c = charts.ref
    const cyc = cycleAt(c, 'Me', c.time.jdUt)
    const orbs = c.dignity.combustion.Me.orbs!
    expect(orbs).toEqual({ direct: 14, retrograde: 12 })
    const printed = cyc.events.map((ev) => `${ev.kind} ${eventE(ev, orbs, f)}`)
    expect(printed).toEqual([
      'conjSup 0°00′',
      'udaya +14°00′',
      'maxElongEast +25°32′',
      'stationRetro +20°25′',
      'asta +12°00′',
      'conjInf 0°00′',
      'udaya −12°00′',
      'stationDirect −15°57′',
      'maxElongWest −19°04′',
      'asta −14°00′',
    ])
    expect(eventE({ kind: 'opposition', e: -179.99999999 }, null, f)).toBe('180°00′')
  })

  it('the chevron in words in the Sun’s frame: toward where |e| falls, away where it rises', () => {
    expect([approachOf(10, 'west'), approachOf(10, 'east'), approachOf(-10, 'east'), approachOf(-10, 'west')]).toEqual(['toward', 'away', 'toward', 'away'])
    expect([approachOf(0, 'west'), approachOf(0, 'east'), approachOf(180, 'east'), approachOf(-180, 'west')]).toEqual(['away', 'away', 'toward', 'toward'])
    const c = charts.ref
    const lines = spokenLines({ draws: birth(c), kind: 'birth', f, time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })
    const line = (w: string): string => lines.find((l) => l.startsWith(w))!
    // Maṅgala, direct, 0°46′ east and falling: toward the Sun (never `direct … moving west`)
    expect(line('Mars')).toBe('Mars 0°46′ east of the Sun, direct, combust, drawing toward the Sun')
    expect(line('Saturn')).toMatch(/east of the Sun, direct, not combust, drawing toward the Sun$/)
    expect(line('Jupiter')).toMatch(/west of the Sun, retrograde, not combust, drawing away from the Sun$/)
    expect(line('Moon')).toMatch(/^Moon 16°45′ west of the Sun, direct, not combust, drawing toward the Sun$/)
    expect(lines).toContain('Rāhu and Ketu: no elongation cycle (not dialled)')
    for (const l of lines) expect(l).not.toMatch(/moving (east|west)/)
  })
})

describe('review 3 (IN-suryantara §9 deltas 23–30)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const birthDraws = (c: ChartResult): Partial<Record<Dialled, GrahaDraw>> => grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })
  const dayDraws = (c: ChartResult): Partial<Record<Dialled, GrahaDraw>> => {
    const { cycles, series } = daySources(c)
    return grahaDraws({ kind: 'day', chart: c, t: c.unknownTime!.window.start, cycles, series, tchart: null })
  }
  /** The cycle after a graha's last drawn one (SU1 at its end): its first event closes the last. */
  const closingOf = (c: ChartResult, d: GrahaDraw): SynodicCycle => cycleAt(c, d.p, d.cycles[d.cycles.length - 1]!.end)

  it('R-K: on the reference unknown-time day no event inside the day is next; next is the first after the day (§9 delta 23)', () => {
    const c = charts.unknown
    const w = c.unknownTime!.window
    const draws = dayDraws(c)
    const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
    const time = (jd: number): string => fmtTime(jd, zone, DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) {
      const rows = almanac(draws[p]!, w.start, w, closingOf(c, draws[p]!))
      expect(rows.filter((r) => r.next).length, `${p} one next`).toBe(1)
      const next = rows.find((r) => r.next)!
      expect(next.inDay).toBe(false)
      expect(next.ev.jdUt).toBeGreaterThan(w.end)
      expect(rows.filter((r) => !r.inDay && r.ev.jdUt > w.end)[0]).toBe(next)
    }
    // the review's two: Candra's asta at 15:18 and Śukra's superior conjunction at 11:54 fall inside the day
    const mo = almanac(draws.Mo!, w.start, w, closingOf(c, draws.Mo!)).find((r) => r.ev.kind === 'asta' && r.ev.jdUt > w.start && r.ev.jdUt < w.end)!
    const ve = almanac(draws.Ve!, w.start, w, closingOf(c, draws.Ve!)).find((r) => r.ev.kind === 'conjSup' && r.ev.jdUt > w.start && r.ev.jdUt < w.end)!
    expect([time(mo.ev.jdUt), mo.inDay, mo.next]).toEqual(['15:18', true, false])
    expect([time(ve.ev.jdUt), ve.inDay, ve.next]).toEqual(['11:54', true, false])
    // Candra's next is the amāvāsyā after the day (1987-08-24 17:28 IST), the conjunction that closes its cycle
    const moNext = almanac(draws.Mo!, w.start, w, closingOf(c, draws.Mo!)).find((r) => r.next)!
    expect([moNext.ev.kind, fmtDateTime(moNext.ev.jdUt, zone, DEFAULT_DISPLAY_SETTINGS)]).toEqual(['conj', '1987-08-24 17:28'])
  })

  it('the almanac ends with the conjunction that closes the cycle: Maṅgala’s and Śukra’s at the reference birth are next (§9 delta 23)', () => {
    const c = charts.ref
    const draws = birthDraws(c)
    for (const [p, kind] of [
      ['Ma', 'conj'],
      ['Ve', 'conjSup'],
    ] as const) {
      const d = draws[p]!
      const cyc = d.cycles[0]!
      // without the next cycle no event lies after the birth
      expect(almanac(d, c.time.jdUt, null, null).some((r) => r.next), `${p} without the closing cycle`).toBe(false)
      const closing = closingOf(c, d)
      expect(Math.abs(closing.start - cyc.end)).toBeLessThanOrEqual(SEC)
      const rows = almanac(d, c.time.jdUt, null, closing)
      const last = rows[rows.length - 1]!
      expect(last.ev).toBe(closing.events[0])
      expect([last.ev.kind, last.next, Math.abs(last.ev.jdUt - cyc.end) <= SEC]).toEqual([kind, true, true])
      expect(eventE(last.ev, c.dignity.combustion[p].orbs, f)).toBe('0°00′')
      // the closing cycle's other events are not listed
      expect(rows.filter((r) => closing.events.includes(r.ev)).length).toBe(1)
    }
  })

  it('the spoken list names a pending graha as its landed line does (§9 delta 29)', () => {
    const lines = spokenLines({ draws: {}, kind: 'birth', f, time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })
    expect(lines.slice(2, 8)).toEqual(DIALLED.map((p) => `${pointEnglish(p)}: computing`))
    expect(grahaName('Ju', 'iast')).toBe('Guru')
  })

  /** A hit target's focus ring as drawn: its outline's pieces (`piecesD`: `M x yLx y…Z`) closed, else its box's edge. */
  const focusRingOf = (h: HitTarget): Pt[][] =>
    h.outline === undefined
      ? [[[h.box.x0, h.box.y0], [h.box.x1, h.box.y0], [h.box.x1, h.box.y1], [h.box.x0, h.box.y1], [h.box.x0, h.box.y0]]]
      : h.outline
          .split('M')
          .filter(Boolean)
          .map((pc) => {
            const pts = pc
              .replace('Z', '')
              .split('L')
              .map((xy): Pt => xy.split(' ').map(Number) as [number, number])
            return [...pts, pts[0]!]
          })

  /**
   * Every focus and every hover at the six widths, both directions: the readout inside the keep-out, the audit, the
   * hover ring clear of every chevron, and each target's focus ring on its mark, clear of every label and chevron.
   */
  function focusAndHover(c: ChartResult, kind: DialKind, draws: Partial<Record<Dialled, GrahaDraw>>, where: string): string[] {
    const out: string[] = []
    for (const w of SIX)
      for (const direction of DIRS)
        for (const p of DIALLED) {
          const body = { w, h: 607 }
          const inp = inputOf(c, kind, draws, { direction, focus: p })
          const s = layoutDial(inp, body, measure)
          const at = `${where} w=${w} ${direction} focus ${p}`
          if (s.counts.readoutOutside) out.push(`${at}: ${s.counts.readoutOutside} readout lines outside the hub keep-out`)
          out.push(...auditOk(s).map((x) => `${at}: ${x}`))
          const hub = s.text.filter((t) => t.cls.split(' ').includes('sy-hub'))
          if (hub[0]?.text !== grahaName(p, 'iast')) out.push(`${at}: the readout names ${hub[0]?.text}`)
          // the focus ring (§9 delta 55): its 2 px stroke 1 px clear of every label's glyphs, 0.75 px of every
          // chevron's 1.5 px stroke (the kit's box edge ran through Śani's label in the reference chart)
          const labels = s.text.filter((t) => t.id.startsWith('lbl-'))
          const chevrons = marks(s, 'sy-chev').map((m) => piecesOf(m)[0]!)
          for (const h of s.hit) {
            const segs = focusRingOf(h).flatMap((pl) => pl.slice(1).map((q, i): [Pt, Pt] => [pl[i]!, q]))
            if (h.outline === undefined) out.push(`${at}: ${h.key}'s focus ring is its box's edge`)
            for (const t of labels) {
              const d = Math.min(...segs.map(([a, b]) => segBoxDist(a, b, t.box)))
              if (d < 1 + 1) out.push(`${at}: ${h.key}'s focus ring is ${d.toFixed(2)} px from the label ${t.text} (${t.id})`)
            }
            for (const cp of chevrons) {
              const d = Math.min(...segs.flatMap(([a, b]) => cp.slice(1).map((q, j) => segSegDist(a, b, cp[j]!, q))))
              if (d < 1 + 0.75 + 0.75) out.push(`${at}: ${h.key}'s focus ring is ${d.toFixed(2)} px from a chevron`)
            }
          }
          // the hovered state: audited, its ring 0.75 px clear of every chevron's 1.5 px stroke
          const st = dialState(s, inp, p, body, measure)
          out.push(...auditOk(st).map((x) => `${at} hovered: ${x}`))
          const ring = marks(st, 'sy-hover')
          if (!ring.length) out.push(`${at}: no hover ring`)
          for (const m of ring) {
            const ringPts: Pt[] = m.t === 'circle' ? Array.from({ length: 73 }, (_, i): Pt => [m.cx + m.r * Math.cos((i * Math.PI) / 36), m.cy + m.r * Math.sin((i * Math.PI) / 36)]) : piecesOf(m).flatMap((pc) => [...pc, pc[0]!])
            for (const ch of marks(st, 'sy-chev')) {
              const cp = piecesOf(ch)[0]!
              let d = Infinity
              for (let i = 1; i < ringPts.length; i++) for (let j = 1; j < cp.length; j++) d = Math.min(d, segSegDist(ringPts[i - 1]!, ringPts[i]!, cp[j - 1]!, cp[j]!))
              if (d < 0.5 + 0.75) out.push(`${at}: the hover ring is ${d.toFixed(2)} px from ${String(ch.data?.graha)}'s chevron`)
            }
          }
        }
    return out
  }

  it('the hub readout fits the keep-out, the hover ring clears the chevrons, the focus ring the labels and chevrons: every focus at the six widths, at birth, over the birth day and in Transit (§9 deltas 26, 30, 55)', () => {
    const problems: string[] = []
    problems.push(...focusAndHover(charts.ref, 'birth', birthDraws(charts.ref), 'birth'))
    problems.push(...focusAndHover(charts.unknown, 'day', dayDraws(charts.unknown), 'day'))
    // Budha's greatest elongation day (a span) and the full-moon day (a range across the opposition)
    const me = cycleAt(charts.ref, 'Me', charts.ref.time.jdUt).events.find((e) => e.kind === 'maxElongEast')!
    const dt = new Date((me.jdUt - 2440587.5) * 86400000 + 5.5 * 3600000)
    const ge = unknownOn(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
    problems.push(...focusAndHover(ge, 'day', dayDraws(ge), 'day GE'))
    for (const t of [2461002.5, 2461048.5, 2461120.25, 2461386.897222222]) {
      const A = ISSUE_ORDER.map((p) => cycleAt(charts.ref, p, t))
      const series = seriesOver(charts.ref, Math.floor(t) - 1, Math.floor(t) + 61)
      const draws = grahaDraws({ kind: 'transit', chart: charts.ref, t, cycles: landedCycles('transit', null, A, []), series, tchart: null })
      problems.push(...focusAndHover(charts.ref, 'transit', draws, `transit t=${t}`))
    }
    expect(problems.slice(0, 12)).toEqual([])
    // at B = 520 the reference day's Guru takes the two-line value
    const s = layoutDial(inputOf(charts.unknown, 'day', dayDraws(charts.unknown), { focus: 'Ju' }), BODY[1280], measure)
    expect(s.text.filter((t) => t.cls.split(' ').includes('sy-hub')).map((t) => t.text)).toEqual(['Guru', '−119°24′ to', '−120°23′', 'R'])
  }, 120_000)

  it('a capsule under 4 px is a hollow ring; the legend keys the capsule under Birth day by both forms (§9 deltas 27, 45)', () => {
    const draws = dayDraws(charts.unknown)
    for (const [label, body] of Object.entries(BODY)) {
      const s = layoutDial(inputOf(charts.unknown, 'day', draws), body, measure)
      // Maṅgala (0.33°) and Śukra (0.28°) are rings; Candra (10.95°) a capsule with its two hairlines
      for (const p of ['Ma', 'Ve'] as const) {
        expect(ofGraha(marks(s, 'sy-cap-ring'), p).length, `${label} ${p} ring`).toBe(1)
        expect(ofGraha(marks(s, 'sy-cap-edge'), p).length, `${label} ${p} hairlines`).toBe(0)
      }
      expect(ofGraha(marks(s, 'sy-cap-ring'), 'Mo').length).toBe(0)
      expect(ofGraha(marks(s, 'sy-cap-edge'), 'Mo').length).toBe(1)
      // a hollow ring: no mark at its centre, so no ring has the ☉ glyph's shape (a circle with a dot at its centre)
      const rings = marks(s, 'sy-cap-ring').filter((m) => m.data?.graha)
      expect(s.counts.capsuleRings).toBe(rings.length)
      for (const r of rings) {
        if (r.t !== 'circle') throw new Error('a ring is a circle')
        const inside = [...s.static, ...s.dynamic].filter((m) => m !== r && m.t === 'circle' && Math.hypot(m.cx - r.cx, m.cy - r.cy) < r.r)
        expect(inside.map((m) => m.cls), `${label} ${String(r.data?.graha)}`).toEqual([])
      }
      expect(marks(s, 'sy-cap-c')).toEqual([])
      const legend = s.text.filter((t) => String(t.data?.cap ?? '').startsWith('cap-leg')).map((t) => t.text)
      // the reference day draws a caution stub, so the stubs' key stands too (§9 delta 62), the top row (delta 68)
      expect(legend).toEqual(['end varies', 'asta (C)', 'vakra (R)', 'day’s range', 'lanes: outer far, inner near'])
      // its swatch: the ring, then the capsule (a closed .sy-cap path), left to right before the key; the keys one block
      const ringKey = marks(s, 'sy-cap-ring').filter((m) => !m.data?.graha)
      const capKey = marks(s, 'sy-cap').filter((m) => m.t === 'path' && !m.data?.graha)
      expect([ringKey.length, capKey.length]).toEqual([1, 1])
      const key = s.text.find((t) => t.text === 'day’s range')!
      const rk = ringKey[0]!
      const ck = capKey[0]!
      if (rk.t !== 'circle' || ck.t !== 'path') throw new Error('the range key is a ring and a stadium')
      const ckX0 = Math.min(...ck.pieces[0]!.map(([x]) => x))
      const ckX1 = Math.max(...ck.pieces[0]!.map(([x]) => x))
      expect(rk.cx + rk.r < ckX0 && ckX1 < key.box.x0).toBe(true)
      expect(auditOk(s)).toEqual([])
    }
    // at a moment there is no capsule key
    const b = layoutDial(inputOf(charts.ref, 'birth', birthDraws(charts.ref)), BODY[1440], measure)
    expect(b.text.some((t) => t.text === DIAL_WORDS.range)).toBe(false)
  })
})

describe('review 4 (IN-suryantara §9 deltas 31–41)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const noApi = (): Promise<never> => Promise.reject(new Error('no engine in this test'))

  it('layoutDial on a part of the set (the mounted dial lands all six at once, §9 delta 72; the scene of the grahas left out failed or refused): only Budha and Śukra drawn give two dots, labels, chevrons and targets; a focused pending graha reads computing', () => {
    const c = charts.ref
    const A = ISSUE_ORDER.map((p) => (p === 'Me' || p === 'Ve' ? cycleAt(c, p, c.time.jdUt) : null))
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, A, []), series: null, tchart: null })
    expect(Object.keys(draws).sort()).toEqual(['Me', 'Ve'])
    for (const [label, body] of Object.entries(BODY))
      for (const direction of DIRS) {
        const s = layoutDial(inputOf(c, 'birth', draws, { direction }), body, measure)
        const at = `${label} ${direction}`
        expect(marks(s, 'sy-dot').map((m) => m.data?.graha).sort(), at).toEqual(['Me', 'Ve'])
        expect(s.text.filter((t) => t.data?.part === 'abbr').map((t) => t.data?.graha).sort(), at).toEqual(['Me', 'Ve'])
        expect(marks(s, 'sy-chev').map((m) => m.data?.graha).sort(), at).toEqual(['Me', 'Ve'])
        expect(s.hit.map((h) => h.key).sort(), at).toEqual(['Me', 'Ve'])
        expect(auditOk(s), at).toEqual([])
      }
    const lines = spokenLines({ draws, kind: 'birth', f, time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })
    expect(lines.filter((l) => l.endsWith(': computing'))).toEqual(['Saturn: computing', 'Jupiter: computing', 'Mars: computing', 'Moon: computing'])
    // the focused graha still pending keeps its readout: its name, then computing (§9 delta 35)
    const sf = layoutDial(inputOf(c, 'birth', draws, { focus: 'Sa' }), BODY[1280], measure)
    expect(sf.text.filter((t) => t.cls.split(' ').includes('sy-hub')).map((t) => t.text)).toEqual(['Śani', 'computing'])
    expect(sf.counts.readoutOutside ?? 0).toBe(0)
    // Transit with its chart in flight: Budha and Śukra from SU2 and SU1; every cell that reads the chart names it (§9 delta 34)
    const t = 2461386.897222222
    const At = ISSUE_ORDER.map((p) => (p === 'Me' || p === 'Ve' ? cycleAt(c, p, t) : null))
    const src = { kind: 'transit' as const, chart: c, t, cycles: landedCycles('transit', null, At, []), series: seriesOver(c, Math.floor(t) - 1, Math.floor(t) + 61), tchart: null }
    const td = grahaDraws(src)
    expect(Object.keys(td).sort()).toEqual(['Me', 'Ve'])
    const ju = motionRows(src, td, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === 'Ju')!
    for (const cell of [ju.fromSun, ju.motion, ju.C, ju.R, ju.orb, ju.cheshta]) expect(cell).toEqual({ kind: 'pending', label: 'Transit chart' })
  })

  it('the chevron stays on its lane: Budha six hours before its greatest elongation east (§9 delta 38)', () => {
    const c = charts.ref
    const ge = cycleAt(c, 'Me', 2461002.0).events.find((e) => e.kind === 'maxElongEast')!
    const t = ge.jdUt - 0.25
    const A = ISSUE_ORDER.map((p) => cycleAt(c, p, t))
    const draws = grahaDraws({ kind: 'transit', chart: c, t, cycles: landedCycles('transit', null, A, []), series: seriesOver(c, Math.floor(t) - 1, Math.floor(t) + 61), tchart: null })
    const me = draws.Me!
    expect(me.at.kind === 'point' && me.sense).toBe('east')
    for (const [label, body] of Object.entries(BODY))
      for (const direction of DIRS) {
        const inp = inputOf(c, 'transit', draws, { direction })
        const g = dialGeom(body, direction)
        // the premise: a chevron ahead of the dot (its tip 4 + 4 + 7 px along the lane) would stand past the lane's end
        const r = trackR(g, 'Me', me.at.kind === 'point' ? me.at.lane : null)
        const tipAhead = (me.at.kind === 'point' ? me.at.e : 0) + (((DOT_R + 4 + 7) / r) * 180) / Math.PI
        expect(tipAhead, `${label} ${direction}`).toBeGreaterThan(me.ends!.east)
        const s = layoutDial(inp, body, measure)
        expect(chevronsOnLane(s, inp, body, `${label} ${direction}`)).toEqual([])
        expect(ofGraha(marks(s, 'sy-chev'), 'Me').length).toBe(1)
      }
  })

  it('Transit’s chart: keyed by its whole-second instant, at now the minute the time bar names, ±1 day asked ahead (§9 delta 31)', () => {
    const c = charts.ref
    const t0 = wholeSecond(2461386.897222222)
    const key = (t: number): string => transitChartRequest(noApi, 'tab-1', c, t).key
    expect(key(msToJd(jdToMs(t0) + 400))).toBe(key(t0))
    expect(key(msToJd(jdToMs(t0) + 1000))).not.toBe(key(t0))
    expect(transitChartRequest(noApi, 'tab-1', c, t0).label).toBe('Transit chart')
    const now = msToJd(Date.UTC(2026, 11, 12, 9, 32, 41, 250))
    const at = transitInstant('now', now)
    expect([jdToMs(at) % 60_000, jdToMs(now) - jdToMs(at)]).toEqual([0, 41_250])
    expect(transitInstant(t0, now)).toBe(t0)
    // the step's instant (t ± 1 in days, as ← and → set it) and the next minute at now have the keys asked ahead
    expect(chartsAhead(at, false).map(key)).toEqual([key(at - 1), key(at + 1)])
    expect(chartsAhead(at, true).map(key)[2]).toBe(key(transitInstant('now', msToJd(jdToMs(now) + 60_000))))
  })

  it('the zone: its short name, else its offset, in its own caption above the mode line, clear of the numerals (§9 delta 41)', () => {
    const c = charts.ref
    const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
    expect(zoneWord(c.time.jdUt, zone, c.input.place.countryCode)).toBe('IST')
    expect(zoneWord(c.time.jdUt, { kind: 'fixed', offsetMinutes: 330, label: 'a fixed offset' }, null)).toBe('UTC+05:30')
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })
    const caption = (s: Scene, id: string): { text: string; y: number } => {
      const t = s.text.find((x) => x.data?.cap === id)!
      return { text: t.text, y: t.box.y0 }
    }
    for (const w of SIX)
      for (const direction of DIRS)
        for (const word of ['IST', 'UTC+05:30', 'UTC−09:30']) {
          // a caption that meets the numerals' ring throws CaptionError; this one does not
          const s = layoutDial(inputOf(c, 'birth', draws, { direction, zone: word }), { w, h: 607 }, measure)
          const [z, m, fr] = [caption(s, 'cap-zone'), caption(s, 'cap-mode'), caption(s, 'cap-frame')]
          expect([z.text, m.text, fr.text]).toEqual([`Times ${word}`, 'Birth · 1987-08-23 04:52', 'Sun at top'])
          expect(z.y < m.y && m.y < fr.y, `${w} ${direction} ${word}`).toBe(true)
          expect(auditOk(s)).toEqual([])
        }
  })

  /** A key event the kit's handler reads. */
  const press = (bindings: ReturnType<typeof dialKeys>, key: string, singleKeys: boolean): boolean =>
    handleInstrumentKey({ key, metaKey: false, ctrlKey: false, altKey: false, preventDefault: () => undefined, stopPropagation: () => undefined }, bindings, singleKeys)

  it('dialKeys: Space selects ungated; ← / → and N only where given (Transit), N gated by D29 (§9 delta 32)', () => {
    const log: string[] = []
    const base: DialKeyContext = { order: [...DIALLED], at: 'Ju', move: (p) => log.push(`move ${p}`), select: () => log.push('select'), step: null, now: null }
    // Birth: no step and no now
    const birth = dialKeys(base)
    expect([press(birth, ' ', false), press(birth, 'Enter', false), press(birth, 'ArrowUp', false)]).toEqual([true, true, true])
    expect([press(birth, 'ArrowLeft', true), press(birth, 'ArrowRight', true), press(birth, 'n', true), press(birth, 'N', true)]).toEqual([false, false, false, false])
    expect(log).toEqual(['select', 'select', 'move Sa'])
    // Transit
    log.length = 0
    const transit = dialKeys({ ...base, step: (d) => log.push(`step ${d}`), now: () => log.push('now') })
    expect([press(transit, 'ArrowRight', false), press(transit, 'ArrowLeft', false), press(transit, 'n', false), press(transit, 'n', true), press(transit, 'N', true), press(transit, ' ', false)]).toEqual([true, true, false, true, true, true])
    expect(log).toEqual(['step 1', 'step -1', 'now', 'now', 'select'])
    // the host (no graha focused): Enter and Space are not the dial's; the cursor and Transit keys still are (§9 delta 65)
    log.length = 0
    const host = dialKeys({ ...base, select: null, step: (d) => log.push(`step ${d}`), now: () => log.push('now') })
    expect([press(host, ' ', false), press(host, 'Enter', false), press(host, 'ArrowDown', false), press(host, 'ArrowRight', false), press(host, 'N', true)]).toEqual([false, false, true, true, true])
    expect(log).toEqual(['move Ma', 'step 1', 'now'])
  })
})

describe('review 5 (IN-suryantara §9 deltas 42–53)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const onDate = (base: ChartInput, y: number, m: number, d: number, place: ChartInput['place'] = base.place): ChartInput => ({ ...base, name: `S16 ${y}-${m}-${d} ${place.name}`, dateTime: { ...base.dateTime, year: y, month: m, day: d }, place })
  /** SU1 at an instant, or `refused` where the engine refuses it beyond the ephemeris (T1-03: `DATE_OUT_OF_RANGE`). */
  const cycleOr = (c: ChartResult, p: Dialled, t: number): SynodicCycle | 'refused' => {
    try {
      return cycleAt(c, p, t)
    } catch (e) {
      if ((e as { code?: string }).code === 'DATE_OUT_OF_RANGE') return 'refused'
      throw e
    }
  }
  /** The other half of IST's mean: Tehran kept summer time in 1995 and its zone has no short name the app writes. */
  const TEHRAN: ChartInput['place'] = { name: 'Tehran', lat: 35.6892, lon: 51.389, elevation: 1190, tz: 'Asia/Tehran', countryCode: 'IR', admin1: 'Tehran' }

  it('delta 42: the mean nodes’ Motion / day under an unknown time is the chart’s, the true nodes’ undetermined (ruling C15)', () => {
    const rowsOf = (c: ChartResult): ReturnType<typeof motionRows> => {
      const w = c.unknownTime!.window
      const { cycles, series } = daySources(c)
      const src = { kind: 'day' as const, chart: c, t: w.start, cycles, series, tchart: null }
      return motionRows(src, grahaDraws(src), DEFAULT_DISPLAY_SETTINGS)
    }
    const mean = charts.unknown
    const rows = rowsOf(mean)
    for (const p of ['Ra', 'Ke'] as const) {
      expect(cellVaries(mean, p, 'mot')).toBe(false)
      expect(rows.find((r) => r.p === p)!.motion).toEqual({ kind: 'value', v: mean.bodies[p].speedLon })
    }
    for (const p of DIALLED) expect(rows.find((r) => r.p === p)!.motion).toEqual({ kind: 'undetermined' })
    const T = mergeCalcSettings({ core: { nodes: { type: 'true', alwaysRetrograde: false } } } as never)
    const tru = computeChart(states.unknownTime!.input, T)
    const rt = rowsOf(tru)
    for (const p of ['Ra', 'Ke'] as const) {
      expect(cellVaries(tru, p, 'mot')).toBe(true)
      expect(rt.find((r) => r.p === p)!.motion).toEqual({ kind: 'undetermined' })
    }
  })

  it('delta 43: the zone over every time a surface prints: CET, CEST across summer time; one word where one offset holds; offsets where no short name; the caption fits', () => {
    const polar = computeChart(states.polar!.input, S)
    const zone = displayZone(polar.input, polar.time, DEFAULT_DISPLAY_SETTINGS)
    // Śani's cycle at the Tromsø birth runs from March 1995 (CET) through the summer (CEST) to March 1996
    const z = zoneOver(cycleAt(polar, 'Sa', polar.time.jdUt).events.map((e) => e.jdUt), zone, 'NO')
    expect(z).toEqual({ words: ['CET', 'CEST'], title: 'Europe/Oslo: each time is shown in the zone’s offset at that time (CET UTC+01:00, CEST UTC+02:00)' })
    expect(timesCaption(z)).toBe('Times CET, CEST')
    // the dial's moment alone: one word, no title
    expect(zoneOver([polar.time.jdUt], zone, 'NO')).toEqual({ words: ['CEST'], title: null })
    // the reference: IST over the whole cycle
    const ref = charts.ref
    expect(zoneOver(cycleAt(ref, 'Sa', ref.time.jdUt).events.map((e) => e.jdUt), displayZone(ref.input, ref.time, DEFAULT_DISPLAY_SETTINGS), 'IN')).toEqual({ words: ['IST'], title: null })
    // a birth day at Tromsø on 2025-03-30, when summer time begins at 01:00 UTC: the window's two ends
    const day = computeChart(onDate(states.unknownTime!.input, 2025, 3, 30, states.polar!.input.place), S)
    const w = day.unknownTime!.window
    expect(zoneOver([w.start, w.end], displayZone(day.input, day.time, DEFAULT_DISPLAY_SETTINGS), 'NO').words).toEqual(['CET', 'CEST'])
    // Tehran in 1995: no short name, so each offset (Śani's conjunction in March before the change, then summer time)
    const teh = computeChart(onDate(states.reference!.input, 1995, 8, 23, TEHRAN), S)
    const zt = zoneOver(cycleAt(teh, 'Sa', teh.time.jdUt).events.map((e) => e.jdUt), displayZone(teh.input, teh.time, DEFAULT_DISPLAY_SETTINGS), 'IR')
    expect(zt).toEqual({ words: ['UTC+03:30', 'UTC+04:30'], title: 'Asia/Tehran: each time is shown in the zone’s offset at that time (UTC+03:30, UTC+04:30)' })
    // the second offset without its `UTC`: the whole would stand on the numerals at B = 600 (CaptionError)
    expect(timesCaption(zt)).toBe('Times UTC+03:30, +04:30')
    // both captions stand in the dial's corner clear of the numerals at the six widths, both directions, titled
    const draws = birth(ref)
    for (const zw of [z, zt])
      for (const width of SIX)
        for (const direction of DIRS) {
          const sc = layoutDial(inputOf(ref, 'birth', draws, { direction, zone: zw }), { w: width, h: 607 }, measure)
          const cap = sc.text.find((t) => t.data?.cap === 'cap-zone')!
          expect([cap.text, cap.title], `${width} ${direction}`).toEqual([timesCaption(zw), zw.title])
          expect(auditOk(sc)).toEqual([])
        }
  })
  const birth = (c: ChartResult): Partial<Record<Dialled, GrahaDraw>> => grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })

  it('delta 44: with no graha focused the hub names the pending series in 10 px lines inside the keep-out, the last `computing`', () => {
    const c = charts.ref
    const A = ISSUE_ORDER.map((p) => (p === 'Me' || p === 'Ve' ? cycleAt(c, p, c.time.jdUt) : null))
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, A, []), series: null, tchart: null })
    const hubOf = (sc: Scene): { text: string; size: number }[] => sc.text.filter((t) => t.data?.list === 'pending').map((t) => ({ text: t.text, size: t.size }))
    for (const width of SIX)
      for (const direction of DIRS) {
        const at = `${width} ${direction}`
        for (const [d, want] of [
          [draws, 'Śani, Guru, Maṅgala, Candra computing'],
          [{}, 'Śani, Guru, Maṅgala, Śukra, Budha, Candra computing'],
        ] as const) {
          const sc = layoutDial(inputOf(c, 'birth', d, { direction }), { w: width, h: 607 }, measure)
          const hub = hubOf(sc)
          expect(hub.map((x) => x.text).join(' '), at).toBe(want)
          expect(hub.at(-1)!.text).toBe('computing')
          expect(hub.length, at).toBeGreaterThan(2)
          // each line a held area of the series last named on it, the `computing` line the list's last (delta 68)
          const lines = sc.text.filter((t) => t.data?.list === 'pending')
          expect(
            lines.map((t) => t.data?.pending),
            at,
          ).toEqual(lines.map((t, i) => (i === lines.length - 1 ? want.split(' ').at(-2)! : t.text.split(', ').at(-1)!.replace(/,$/, ''))))
          expect(hub.every((x) => x.size === 10)).toBe(true)
          expect(sc.counts.readoutOutside ?? 0, at).toBe(0)
          expect(auditOk(sc), at).toEqual([])
        }
      }
    // a focused graha keeps its readout (delta 35); with every series landed the hub is empty
    expect(hubOf(layoutDial(inputOf(c, 'birth', draws, { focus: 'Sa' }), BODY[1280], measure))).toEqual([])
    expect(hubOf(layoutDial(inputOf(c, 'birth', birth(c)), BODY[1280], measure))).toEqual([])
  })

  it('delta 47: in Transit before the chart lands, From Sun is the e the dial draws; the chart’s once it lands', () => {
    const c = charts.ref
    const t = 2461386.897222222
    const A = ISSUE_ORDER.map((p) => cycleAt(c, p, t))
    const src = { kind: 'transit' as const, chart: c, t, cycles: landedCycles('transit', null, A, []), series: seriesOver(c, Math.floor(t) - 1, Math.floor(t) + 61), tchart: null }
    const draws = grahaDraws(src)
    const rows = motionRows(src, draws, DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) {
      const d = draws[p]!
      const r = rows.find((x) => x.p === p)!
      expect(d.at.kind).toBe('point')
      expect(r.fromSun).toEqual({ kind: 'value', v: d.at.kind === 'point' ? d.at.e : NaN })
      for (const cell of [r.motion, r.C, r.R, r.orb, r.cheshta]) expect(cell, p).toEqual({ kind: 'pending', label: 'Transit chart' })
    }
    // the chart at the instant, as the dial asks it (the whole second, a fixed offset of 0 at the birthplace)
    const ms = jdToMs(t)
    const d0 = new Date(Math.floor(ms / 1000) * 1000)
    const tc = computeChart({ ...c.input, name: 'Transit', dateTime: { year: d0.getUTCFullYear(), month: d0.getUTCMonth() + 1, day: d0.getUTCDate(), hour: d0.getUTCHours(), minute: d0.getUTCMinutes(), second: d0.getUTCSeconds() }, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null } as ChartInput, c.settings)
    const landed = motionRows({ ...src, tchart: tc }, grahaDraws({ ...src, tchart: tc }), DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) expect(landed.find((x) => x.p === p)!.fromSun).toEqual({ kind: 'value', v: elongationOf(tc, p) })
    // laid out with the chart in flight (review 5, #44): under longitude all six stand, each a target, the hub empty; under
    // kālāṃśa every graha waits on the chart (C has no SU1 event), so no target stands and the hub names all six
    // `computing` (§9 deltas 44, 51)
    const kc = computeChart(c.input, mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never))
    const kd = grahaDraws({ ...src, chart: kc })
    expect(Object.keys(kd)).toEqual([])
    for (const width of SIX)
      for (const direction of DIRS) {
        const at = `${width} ${direction}`
        const sl = layoutDial(inputOf(c, 'transit', draws, { direction, t }), { w: width, h: 607 }, measure)
        expect(sl.hit.map((h) => h.key).sort(), at).toEqual([...DIALLED].sort())
        expect(sl.text.filter((x) => x.data?.list === 'pending'), at).toEqual([])
        expect(auditOk(sl), at).toEqual([])
        const sk = layoutDial(inputOf(kc, 'transit', kd, { direction, t }), { w: width, h: 607 }, measure)
        expect(sk.hit, at).toEqual([])
        expect(
          sk.text
            .filter((x) => x.data?.list === 'pending')
            .map((x) => x.text)
            .join(' '),
          at,
        ).toBe('Śani, Guru, Maṅgala, Śukra, Budha, Candra computing')
        expect(auditOk(sk), at).toEqual([])
      }
  })

  it('delta 50: a cycle refused beyond the ephemeris at a known birth: a plain track, whole lanes, the sense from SU2, `beyond ephemeris`', () => {
    const c = computeChart(onDate(states.reference!.input, 1800, 6, 1), S)
    const t = c.time.jdUt
    const got = ISSUE_ORDER.map((p) => cycleOr(c, p, t))
    const refused = new Set(ISSUE_ORDER.filter((_, i) => got[i] === 'refused'))
    // the premise: SU1 refuses Śukra, Śani, Guru and Maṅgala here (their cycles reach before 1800-02-01) and serves Budha and Candra
    expect([...refused].sort()).toEqual(['Ju', 'Ma', 'Sa', 'Ve'])
    const sense = seriesOver(c, t, t + 1)
    const A = got.map((x) => (x === 'refused' ? null : x))
    const src = { kind: 'birth' as const, chart: c, t, cycles: landedCycles('birth', null, A, []), series: null, tchart: null, refused }
    // until GO4 lands the refused grahas are pending
    expect(Object.keys(grahaDraws(src)).sort()).toEqual(['Me', 'Mo'])
    const draws = grahaDraws({ ...src, sense })
    expect(Object.keys(draws).sort()).toEqual([...DIALLED].sort())
    for (const p of refused) {
      const d = draws[p]!
      const sn = senseAt(sense.elongation!.find((x) => x.body === p)!.sense!, t)
      expect([d.refused, d.arcs, d.ends, d.cycles, d.sense], p).toEqual([true, [], null, [], sn])
      expect(d.at).toEqual({ kind: 'point', e: elongationOf(c, p), lane: isInner(p) ? (sn === 'east' ? 'far' : 'near') : null })
      expect([d.C, d.R]).toEqual([
        { kind: 'all', on: c.dignity.combustion[p].combust },
        { kind: 'all', on: c.bodies[p].retrograde },
      ])
      expect(almanac(d, t, null, null)).toEqual([])
    }
    const lines = spokenLines({ draws, kind: 'birth', f, time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed: NONE_FAILED })
    for (const p of DIALLED) expect(lines.find((l) => l.startsWith(pointEnglish(p)))!.endsWith(', beyond ephemeris'), p).toBe(refused.has(p))
    for (const [label, body] of Object.entries(BODY))
      for (const direction of DIRS) {
        const at = `${label} ${direction}`
        const inp = inputOf(c, 'birth', draws, { direction })
        const sc = layoutDial(inp, body, measure)
        expect(auditOk(sc), at).toEqual([])
        const g = dialGeom(body, direction)
        // the orb marks of the pending first paint stand as all six land (delta 90): Śani's, Guru's and Maṅgala's on
        // their refused tracks, Candra's; Budha's land with its lanes, and Śukra's whole lanes carry none
        const orbsOf = (s: Scene): Record<string, string> => Object.fromEntries(marks(s, 'sy-orb').map((m) => [String(m.data?.orb), JSON.stringify(piecesOf(m))]))
        const first = orbsOf(layoutDial(inputOf(c, 'birth', {}, { direction }), body, measure))
        const landed = orbsOf(sc)
        expect(Object.keys(first).sort(), at).toEqual(['Ju', 'Ma', 'Mo', 'Sa'])
        expect(Object.keys(landed).sort(), at).toEqual(['Ju', 'Ma', 'Me', 'Mo', 'Sa'])
        for (const [p, geom] of Object.entries(first)) expect(landed[p], `${at} ${p}`).toBe(geom)
        for (const p of refused) {
          // a plain track: no arc and no end tick
          expect([...marks(sc, 'sy-asta'), ...marks(sc, 'sy-vak'), ...marks(sc, 'sy-end')].filter((m) => m.data?.graha === p), `${at} ${p}`).toEqual([])
          // the chevron the way of SU2's sense
          const [b0, tip] = piecesOf(ofGraha(marks(sc, 'sy-chev'), p)[0]!)[0]!
          expect(Math.sign(wrap180(eAt(g, tip!) - eAt(g, b0!))), `${at} ${p} chevron`).toBe(draws[p]!.sense === 'east' ? 1 : -1)
          expect(sc.text.find((x) => x.data?.graha === p && x.data?.part === 'abbr')!.title).toMatch(/, beyond ephemeris$/)
        }
        // Śukra's lanes, with no ±GE from SU1, span its greatest reach, ±48° (delta 58): an arc at each radius, no
        // vertex past the reach, its ends at −48° and +48°; open, with no connector (only Budha's two stand)
        const ve = [...sc.static, ...sc.dynamic].filter((m) => m.data?.track === 'Ve')
        expect(ve.map((m) => [m.t, m.data?.lane]), at).toEqual([
          ['path', 'far'],
          ['path', 'near'],
        ])
        for (const m of ve) {
          const lane = m.data?.lane === 'near' ? 'near' : 'far'
          const pts = piecesOf(m)[0]!
          const es = pts.map((q) => eAt(g, q))
          expect(Math.max(...es.map(Math.abs)), `${at} Ve ${lane}`).toBeLessThanOrEqual(LANE_REACH.Ve + 1e-9)
          expect([es[0]!, es.at(-1)!].map((e) => Math.round(e * 1e6) / 1e6).sort((a, b) => a - b), `${at} Ve ${lane} ends`).toEqual([-LANE_REACH.Ve, LANE_REACH.Ve])
          for (const q of pts) expect(Math.hypot(q[0] - g.cx, q[1] - g.cy)).toBeCloseTo(trackR(g, 'Ve', lane), 6)
        }
        // Śukra's lanes are open: the one connector path is Budha's, its two ends (each graha's its own, delta 68)
        expect(marks(sc, 'sy-conn').map((m) => m.data?.graha)).toEqual(['Me'])
        const conn = piecesOf(marks(sc, 'sy-conn')[0]!)
        expect(conn.length).toBe(2)
        expect(conn.map((seg) => Math.round(eAt(g, seg[0]!) * 1e6) / 1e6).sort((a, b) => a - b)).toEqual([draws.Me!.ends!.west, draws.Me!.ends!.east].map((e) => Math.round(e * 1e6) / 1e6).sort((a, b) => a - b))
        // Śukra's chevron stays on its lane (delta 38 under delta 58)
        for (const [b0, tip] of piecesOf(ofGraha(marks(sc, 'sy-chev'), 'Ve')[0]!)) expect(Math.max(Math.abs(eAt(g, b0!)), Math.abs(eAt(g, tip!))), `${at} Ve chevron`).toBeLessThanOrEqual(LANE_REACH.Ve + 1e-9)
        // with no graha focused the hub names the refused grahas, in the label mode, the last line `beyond ephemeris` (delta 63)
        const hub = sc.text.filter((x) => x.data?.list === 'refused')
        expect(hub.at(-1)!.text, at).toBe(BEYOND)
        expect(hub.map((x) => x.data?.line)).toEqual([...hub.slice(0, -1).map(() => 'names'), 'word'])
        expect(hub.slice(0, -1).map((x) => x.text).join(' '), at).toBe('Śani, Guru, Maṅgala, Śukra')
        // none of it marked as a series' held area (the kit's view switch reads `data-pending` as a pending series)
        expect(sc.text.filter((x) => x.data?.pending !== undefined)).toEqual([])
        expect(sc.counts.readoutOutside ?? 0, at).toBe(0)
        // a refused graha focused: its readout's last line is `beyond ephemeris`; a served one's is not
        const hubOf = (focus: Dialled): string[] => layoutDial(inputOf(c, 'birth', draws, { direction, focus }), body, measure).text.filter((x) => x.cls.split(' ').includes('sy-hub')).map((x) => x.text)
        expect(hubOf('Ve').at(-1), at).toBe(BEYOND)
        expect(hubOf('Me')).not.toContain(BEYOND)
        // while a series is pending the hub lists the pending alone (delta 44), the refused once none is
        const noMe: Partial<Record<Dialled, GrahaDraw>> = Object.fromEntries(Object.entries(draws).filter(([p]) => p !== 'Me'))
        const pend = layoutDial(inputOf(c, 'birth', noMe, { direction }), body, measure).text
        expect(pend.filter((x) => x.data?.list === 'pending').map((x) => [x.text, x.data?.pending]), at).toEqual([
          ['Budha', 'Budha'],
          [PENDING_WORD, 'Budha'],
        ])
        expect(pend.filter((x) => x.data?.list === 'refused')).toEqual([])
      }
  })

  it('delta 50 over the birth day: refused for the whole day (C2); the SU2 capsule; C from the combustion key, R from the stations', () => {
    const daySrc = (y: number, m: number, d: number) => {
      const c = computeChart(onDate(states.unknownTime!.input, y, m, d), S)
      const w = c.unknownTime!.window
      const A = ISSUE_ORDER.map((p) => cycleOr(c, p, w.start))
      const B = ISSUE_ORDER.map((p, i) => (A[i] !== 'refused' && A[i]!.end < w.end ? cycleOr(c, p, w.end) : null))
      const refused = new Set(ISSUE_ORDER.filter((_, i) => A[i] === 'refused' || B[i] === 'refused'))
      const series = seriesOver(c, w.start, w.end)
      const ok = <T,>(x: T | 'refused' | null): T | null => (x === 'refused' ? null : x)
      const src = { kind: 'day' as const, chart: c, t: w.start, cycles: landedCycles('day', w, A.map(ok), B.map(ok)), series, tchart: null, refused }
      return { c, w, series, refused, src, draws: grahaDraws(src) }
    }
    // 1800-06-20: Guru refused with its combustion record open over the day; 1800-02-15: Guru refused with a station in the day
    const open = daySrc(1800, 6, 20)
    expect(open.refused.has('Ju')).toBe(true)
    expect(open.c.indeterminate).toContain('dignity.combustion.Ju')
    const station = daySrc(1800, 2, 15)
    expect(station.refused.has('Ju')).toBe(true)
    const st = station.c.unknownTime!.arcs.Ju.stations
    expect(st.length).toBe(1)
    for (const x of [open, station])
      for (const p of x.refused) {
        const d = x.draws[p]!
        expect([d.refused, d.arcs, d.ends], p).toEqual([true, [], null])
        expect(d.at.kind).toBe('day')
        if (d.at.kind !== 'day') continue
        const el = elongPatches(x.series, p)!
        const dr = angleRange(el.patches, el.maxErrorDeg, x.w.start, x.w.end)!
        // the capsule's enclosure is widened; the printed range is e's own, inside it (§9 delta 106)
        expect([d.at.drawn.lo, d.at.drawn.hi]).toEqual([dr.lo, dr.hi])
        expect(d.at.range.lo).toBeGreaterThanOrEqual(dr.lo)
        expect(d.at.range.hi).toBeLessThanOrEqual(dr.hi)
        const stations = x.c.unknownTime!.arcs[p].stations
        expect(d.C).toEqual(x.c.indeterminate?.includes(`dignity.combustion.${p}`) ? { kind: 'varies' } : { kind: 'all', on: x.c.dignity.combustion[p].combust })
        expect(d.R).toEqual(stations.length ? { kind: 'varies', at: stations } : { kind: 'all', on: x.c.bodies[p].retrograde })
        const r = motionRows(x.src, x.draws, DEFAULT_DISPLAY_SETTINGS).find((y) => y.p === p)!
        expect(r.fromSun.kind).toBe('range')
      }
    const time = (jd: number): string => fmtTime(jd, displayZone(station.c.input, station.c.time, DEFAULT_DISPLAY_SETTINGS), DEFAULT_DISPLAY_SETTINGS)
    const L = lettersOf('en')
    expect(station.draws.Ju!.R).toEqual({ kind: 'varies', at: st })
    // R changes at the station, with no direction word; C open with no time
    expect(partDayWords(station.draws.Ju!, time, L)).toContain(`R changes at ${time(st[0]!)}`)
    const jr = motionRows(station.src, station.draws, DEFAULT_DISPLAY_SETTINGS).find((y) => y.p === 'Ju')!
    expect(stateParts(jr.C, jr.R, time, L).find((x) => x.flag === 'R')).toEqual({ flag: 'R', letter: 'R', words: `changes at ${time(st[0]!)}`, text: `R changes at ${time(st[0]!)}`, varies: true })
    expect(partDayWords(open.draws.Ju!, time, L)).toContain('C: undetermined')
    for (const x of [open, station])
      for (const [label, body] of Object.entries(BODY))
        for (const direction of DIRS) {
          const sc = layoutDial(inputOf(x.c, 'day', x.draws, { direction }), body, measure)
          expect(auditOk(sc), `${label} ${direction}`).toEqual([])
          for (const p of x.refused) expect([...marks(sc, 'sy-asta'), ...marks(sc, 'sy-vak'), ...marks(sc, 'sy-end')].filter((m) => m.data?.graha === p)).toEqual([])
        }
  })

  it('S16-A4, delta 50: the refused charts of INSTRUMENTS T1-10 T-STATE (IR-SU Request 14): every graha drawn, none pending, the refused ones plain', () => {
    // New Delhi, the place of T-STATE's unknown-time days
    const DELHI: ChartInput['place'] = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Delhi' }
    type Case = { label: string; kind: DialKind; c: ChartResult; t: number; refused: Set<Dialled>; draws: Partial<Record<Dialled, GrahaDraw>>; time: (jd: number) => string }
    const known = (y: number, m: number, d: number): Case => {
      const c = computeChart(onDate(states.reference!.input, y, m, d), S)
      const t = c.time.jdUt
      const got = ISSUE_ORDER.map((p) => cycleOr(c, p, t))
      const refused = new Set(ISSUE_ORDER.filter((_, i) => got[i] === 'refused'))
      const src = { kind: 'birth' as const, chart: c, t, cycles: landedCycles('birth', null, got.map((x) => (x === 'refused' ? null : x)), []), series: null, tchart: null, refused, sense: seriesOver(c, t, t + 1) }
      return { label: `${y}-${m}-${d} known`, kind: 'birth', c, t, refused, draws: grahaDraws(src), time: () => '' }
    }
    const day = (y: number, m: number, d: number, place: ChartInput['place']): Case => {
      const c = computeChart(onDate(states.unknownTime!.input, y, m, d, place), S)
      const w = c.unknownTime!.window
      const A = ISSUE_ORDER.map((p) => cycleOr(c, p, w.start))
      const B = ISSUE_ORDER.map((p, i) => (A[i] !== 'refused' && A[i]!.end < w.end ? cycleOr(c, p, w.end) : null))
      const refused = new Set(ISSUE_ORDER.filter((_, i) => A[i] === 'refused' || B[i] === 'refused'))
      const ok = <T,>(x: T | 'refused' | null): T | null => (x === 'refused' ? null : x)
      const src = { kind: 'day' as const, chart: c, t: w.start, cycles: landedCycles('day', w, A.map(ok), B.map(ok)), series: seriesOver(c, w.start, w.end), tchart: null, refused }
      const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
      return { label: `${y}-${m}-${d} unknown at ${place.name}`, kind: 'day', c, t: w.start, refused, draws: grahaDraws(src), time: (jd) => fmtTime(jd, zone, DEFAULT_DISPLAY_SETTINGS) }
    }
    // the graha each chart is named for, with Guru and Śukra, refused from early 2399 on (as on 2399-06-01), and in October
    // 2399 Maṅgala too
    const cases: [Case, Dialled[]][] = [
      [known(1800, 6, 1), ['Ju', 'Ma', 'Sa', 'Ve']],
      [day(1800, 6, 1, states.unknownTime!.input.place), ['Ju', 'Ma', 'Sa', 'Ve']],
      [known(2399, 6, 1), ['Ju', 'Ve']],
      [day(1801, 10, 23, DELHI), ['Ma']],
      [day(2399, 10, 1, DELHI), ['Ju', 'Ma', 'Ve']],
      [known(2399, 4, 1), ['Ju', 'Ve']],
      [day(2399, 2, 16, DELHI), ['Ju', 'Ve']],
      [day(2399, 10, 3, DELHI), ['Ju', 'Ma', 'Me', 'Ve']],
    ]
    for (const [x, want] of cases) {
      expect([...x.refused].sort(), x.label).toEqual(want)
      // every graha drawn: a refused one in its refused state, never pending
      expect(Object.keys(x.draws).sort(), x.label).toEqual([...DIALLED].sort())
      for (const p of DIALLED) expect(x.draws[p]!.refused === true, `${x.label} ${p}`).toBe(x.refused.has(p))
      for (const [label, body] of Object.entries(BODY))
        for (const direction of DIRS) {
          const at = `${x.label} ${label} ${direction}`
          const sc = layoutDial(inputOf(x.c, x.kind, x.draws, { direction }), body, measure)
          expect(auditOk(sc), at).toEqual([])
          expect(sc.hit.map((h) => h.key).sort(), at).toEqual([...DIALLED].sort())
          expect(sc.text.filter((t) => t.data?.list === 'pending'), at).toEqual([])
          for (const p of x.refused) {
            expect([...marks(sc, 'sy-asta'), ...marks(sc, 'sy-vak'), ...marks(sc, 'sy-end')].filter((m) => m.data?.graha === p), `${at} ${p}`).toEqual([])
            expect(sc.text.find((t) => t.data?.graha === p && t.data?.part === 'abbr')!.title, `${at} ${p}`).toMatch(/, beyond ephemeris$/)
          }
        }
    }
    const at = (label: string): Case => cases.find(([x]) => x.label === label)![0]
    // the mixed days (C2): Maṅgala's on 2399-10-01 and Budha's on 2399-10-03 are served at the window's start and refused
    // at its end, so the whole day is refused
    for (const [label, p] of [['2399-10-1 unknown at New Delhi', 'Ma'], ['2399-10-3 unknown at New Delhi', 'Me']] as const) {
      const x = at(label)
      const A = cycleOr(x.c, p, x.c.unknownTime!.window.start)
      expect(A === 'refused' ? 'refused' : A.end < x.c.unknownTime!.window.end, `${label} ${p}`).toBe(true)
      expect(cycleOr(x.c, p, x.c.unknownTime!.window.end), `${label} ${p}`).toBe('refused')
    }
    // 2399-04-01: Śukra in its near leg, from `sense.atStart`: the near lane and a west chevron
    expect([at('2399-4-1 known').draws.Ve!.sense, at('2399-4-1 known').draws.Ve!.at]).toMatchObject(['west', { kind: 'point', lane: 'near' }])
    // 2399-02-16 at New Delhi: Śukra's lane turns inside the day (`far side until 14:52, near side from then`)
    const ve = at('2399-2-16 unknown at New Delhi')
    expect(laneWords(ve.draws.Ve!.lanes, ve.time)).toBe('far side until 14:52, near side from then')
    // 2399-10-03 at New Delhi: Budha refused all day on the far lane, moving east
    const me = at('2399-10-3 unknown at New Delhi')
    expect([laneWords(me.draws.Me!.lanes, me.time), me.draws.Me!.sense]).toEqual(['far side', 'east'])
    // Transit at 1801-10-01 12:00 UT on the reference chart: Maṅgala refused, its dot, C and R the transit chart's
    const c = charts.ref
    const t = 2379135.0
    const tc = computeChart({ ...c.input, name: 'Transit', dateTime: { year: 1801, month: 10, day: 1, hour: 12, minute: 0, second: 0 }, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null } as ChartInput, c.settings)
    expect(tc.time.jdUt).toBeCloseTo(t, 6)
    const got = ISSUE_ORDER.map((p) => cycleOr(c, p, t))
    const refused = new Set(ISSUE_ORDER.filter((_, i) => got[i] === 'refused'))
    expect([...refused]).toEqual(['Ma'])
    const series = seriesOver(c, t - 1, t + 1)
    const td = grahaDraws({ kind: 'transit', chart: c, t, cycles: landedCycles('transit', null, got.map((x) => (x === 'refused' ? null : x)), []), series, tchart: tc, refused })
    expect(Object.keys(td).sort()).toEqual([...DIALLED].sort())
    expect([td.Ma!.refused, td.Ma!.at, td.Ma!.C, td.Ma!.R]).toEqual([true, { kind: 'point', e: elongationOf(tc, 'Ma'), lane: null }, { kind: 'all', on: tc.dignity.combustion.Ma.combust }, { kind: 'all', on: tc.bodies.Ma.retrograde }])
    for (const direction of DIRS) expect(auditOk(layoutDial(inputOf(c, 'transit', td, { direction }), BODY[1280], measure)), direction).toEqual([])
  })

  it('S16-A4, delta 57: Transit within 60 days of the ephemeris’s ends: every window clamped and served, every graha drawn, the refused ones in their refused state', () => {
    const c = charts.ref
    const out: string[] = []
    for (const [y, m, d] of [
      [2399, 11, 20],
      [1800, 2, 15],
    ] as const) {
      const t = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5
      const at = `${y}-${m}-${d} 12:00 UT`
      // the bucket's window and both neighbours' lie within the ephemeris, and each holds its bucket; unclamped, the
      // bucket's own reached past it (the premise)
      const raw = fetchWindow({ start: Math.floor(t / BUCKET_DAYS) * BUCKET_DAYS, end: (Math.floor(t / BUCKET_DAYS) + 1) * BUCKET_DAYS })
      expect(raw.start < JD_UT_MIN || raw.end > JD_UT_MAX, `${at} premise`).toBe(true)
      for (const off of [-1, 0, 1]) {
        const w = bucketWindow(t, off)
        expect(w.start >= JD_UT_MIN && w.end <= JD_UT_MAX && w.start < w.end, `${at} ${off}`).toBe(true)
      }
      expect(covers(bucketWindow(t), { start: t, end: t })).toBe(true)
      // GO4 over the clamped window is served (the engine's validator accepts it), so every graha is drawn
      const w = bucketWindow(t)
      const series = seriesOver(c, w.start, w.end)
      const tc = computeChart({ ...c.input, name: 'Transit', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null } as ChartInput, c.settings)
      const got = ISSUE_ORDER.map((p) => cycleOr(c, p, t))
      const refused = new Set(ISSUE_ORDER.filter((_, i) => got[i] === 'refused'))
      const td = grahaDraws({ kind: 'transit', chart: c, t, cycles: landedCycles('transit', null, got.map((x) => (x === 'refused' ? null : x)), []), series, tchart: tc, refused })
      expect(Object.keys(td).sort(), at).toEqual([...DIALLED].sort())
      out.push(`${at}: ${DIALLED.map((p) => `${p} ${td[p]!.refused ? 'refused' : 'served'} ${td[p]!.at.kind === 'point' ? (td[p]!.at.lane ?? '-') : ''} ${td[p]!.sense}`).join('; ')}`)
      for (const direction of DIRS) expect(auditOk(layoutDial(inputOf(c, 'transit', td, { direction }), BODY[1280], measure)), `${at} ${direction}`).toEqual([])
    }
    // as delta 57 states them (SU2's senses): 2399-11-20, Śani and Candra served, Guru and Maṅgala refused, Śukra
    // refused on its far lane moving east, Budha refused on its near lane moving west; 1800-02-15, every graha but Candra
    // refused, Budha and Śukra on their far lanes moving east
    expect(out).toEqual([
      '2399-11-20 12:00 UT: Sa served - west; Ju refused - west; Ma refused - west; Ve refused far east; Me refused near west; Mo served - east',
      '1800-2-15 12:00 UT: Sa refused - west; Ju refused - west; Ma refused - west; Ve refused far east; Me refused far east; Mo served - east',
    ])
  })

  it('delta 52: a caution stub shorter than 3 px with both ends events has one end tick, at its outer end, titled with both e', () => {
    // every birth day of 2026 with a new cycle inside it: each short stub's ticks, as drawn
    const found: string[] = []
    for (let i = 0; i < 365 && found.length < 3; i += 1) {
      const dt = new Date(Date.UTC(2026, 0, 1) + i * 86400000)
      const c = unknownOn(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
      const w = c.unknownTime!.window
      const A = ISSUE_ORDER.map((p) => cycleAt(c, p, w.start))
      if (!A.some((a) => a.end < w.end)) continue
      const { cycles, series } = daySources(c)
      const draws = grahaDraws({ kind: 'day', chart: c, t: w.start, cycles, series, tchart: null })
      for (const body of [BODY[1440], BODY[1280]]) {
        const g = dialGeom(body, 'anticlockwise')
        const sc = layoutDial(inputOf(c, 'day', draws), body, measure)
        for (const p of DIALLED)
          for (const a of draws[p]?.arcs ?? []) {
            const r = trackR(g, p, isInner(p) ? a.lane : null)
            if (!a.stub || !a.end0 || !a.end1 || (Math.abs(a.sweep) * Math.PI * r) / 180 >= 3) continue
            const ticks = ofGraha(marks(sc, 'sy-end'), p).filter((m) => [a.e0, a.e0 + a.sweep].some((e) => Math.abs(wrap180(Number(m.data?.e) - e)) < 1e-6))
            expect(ticks.length, `${dt.toISOString().slice(0, 10)} ${p}`).toBe(1)
            expect(ticks[0]!.cls.split(' ')).toEqual(['sy-end', 'sy-stub'])
            expect(ticks[0]!.title).toMatch(/^The cycles at the birth day’s start and end differ here: one ends .+ of the Sun, the other .+ of the Sun$/)
            found.push(`${dt.toISOString().slice(0, 10)} ${p}`)
          }
        expect(auditOk(sc)).toEqual([])
        // the stubs' key, titled, with its dotted swatch (the asta arc's width in the stub's class), wherever a stub is
        // drawn and only there (delta 62)
        const day = dt.toISOString().slice(0, 10)
        const stubs = marks(sc, 'sy-stub').filter((m) => m.data?.graha)
        const key = sc.text.find((x) => x.text === DIAL_WORDS.stub)
        expect(key !== undefined, `${day} key`).toBe(stubs.length > 0)
        if (key) {
          expect(key.title).toBe(DIAL_WORDS.stubTitle)
          expect(marks(sc, 'sy-stub').filter((m) => !m.data?.graha).map((m) => [m.t, m.cls]), day).toEqual([['line', 'sy-asta sy-stub']])
        }
      }
    }
    console.log(`delta 52: short stubs drawn with one tick: ${found.join('; ') || 'none'}`)
  }, 240_000)

  it('delta 72: the grahas land together, laid out once: no partial set is drawn, the last scene is the layout of all six whatever order the calls landed in, with no label on another track and no leader along its own at the reference birth and day, and a card mounted again stands as it stood', () => {
    const fx = (v: number): string => v.toFixed(2)
    const pts = (ps: readonly Pt[]): string => ps.map(([x, y]) => `${fx(x)},${fx(y)}`).join(' ')
    const geom = (m: Mark): string =>
      m.t === 'line'
        ? pts([m.p0, m.p1])
        : m.t === 'path'
          ? m.pieces.map(pts).join(' | ')
          : m.t === 'circle'
            ? [m.cx, m.cy, m.r].map(fx).join(' ')
            : m.t === 'rect'
              ? [m.x, m.y, m.w, m.h].map(fx).join(' ')
              : m.t === 'sector'
                ? [m.cx, m.cy, m.r0, m.r1, m.a0, m.a1].map(fx).join(' ')
                : m.d
    // every mark by its geometry, every text by its anchor and every hit target by its box and ring
    const standing = (sc: Scene): string[] => [
      ...[...sc.static, ...sc.dynamic].map((m) => `${m.t}.${m.cls} ${geom(m)}`),
      ...sc.text.map((t) => `text ${fx(t.x)} ${fx(t.y)} ${t.anchor} ${t.text}`),
      ...sc.hit.map((h) => `hit ${[h.box.x0, h.box.y0, h.box.x1, h.box.y1].map(fx).join(' ')} ${h.outline ?? ''}`),
    ]
    const only = (d: Partial<Record<Dialled, GrahaDraw>>, ps: readonly Dialled[]): Partial<Record<Dialled, GrahaDraw>> => Object.fromEntries(ps.filter((p) => d[p]).map((p) => [p, d[p]!]))
    const never = (): boolean => false
    // every order the six calls can land in (720), each landing gated: nothing is drawn until the last, then all six
    const orders: Dialled[][] = []
    const permute = (left: readonly Dialled[], acc: Dialled[]): void => {
      if (!left.length) orders.push(acc)
      for (const p of left) permute(left.filter((q) => q !== p), [...acc, p])
    }
    permute(DIALLED, [])
    expect(orders.length).toBe(720)
    const all = birth(charts.ref)
    for (const order of orders)
      for (let k = 0; k < 6; k++) {
        const shown = landTogether(only(all, order.slice(0, k + 1)), never)
        expect(Object.keys(shown).sort(), `${order.join(', ')}: after ${k + 1}`).toEqual(k < 5 ? [] : [...DIALLED].sort())
      }
    // a graha whose requests failed does not hold the others back; one still in flight does
    for (const p of DIALLED) {
      const five = DIALLED.filter((q) => q !== p)
      expect(Object.keys(landTogether(only(all, five), (q) => q === p)).sort(), `${p} failed`).toEqual([...five].sort())
      expect(landTogether(only(all, five), never), `${p} in flight`).toEqual({})
    }
    const hi: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
    const cases: [string, ChartResult, DialKind, Partial<Record<Dialled, GrahaDraw>>][] = [
      ['Birth', charts.ref, 'birth', all],
      ['Birth day', charts.unknown, 'day', grahaDraws({ kind: 'day', chart: charts.unknown, t: charts.unknown.unknownTime!.window.start, ...daySources(charts.unknown), tchart: null })],
    ]
    for (const [mode, c, kind, draws] of cases) {
      expect(Object.keys(draws).length, mode).toBe(6)
      for (const direction of DIRS)
        for (const [label, body] of Object.entries(BODY))
          for (const [script, display] of [
            ['en', DEFAULT_DISPLAY_SETTINGS],
            ['hi', hi],
          ] as const) {
            const where = `${mode} ${direction} at ${label} ${script}`
            const sc = layoutDial(inputOf(c, kind, landTogether(draws, never), { direction, display }), body, measure)
            // S16-A1 (ruling C22): none of the last tiers at the reference birth and day
            expect([sc.counts.labels, sc.counts.labelsOnTracks ?? 0, sc.counts.leadersAlongOwn ?? 0], where).toEqual([6, 0, 0])
            // the same inputs, mounted again, lay out the same scene
            expect(standing(layoutDial(inputOf(c, kind, landTogether(draws, never), { direction, display }), body, measure)), where).toEqual(standing(sc))
          }
    }
  }, 240_000)
})

describe('review 1 of wave 3 (IN-suryantara §9 deltas 75–77) and review 2’s note (delta 81)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const at = (y: number, m: number, d: number, h = 12): number => Date.UTC(y, m - 1, d, h) / 86_400_000 + 2440587.5
  // the reference chart's (Chennai, zone Asia/Kolkata: in 1800 the tzdb's +05:53:28, Kolkata's local mean time, not
  // Chennai's own +05:21:07; IST in 2399; §9 delta 81)
  const BEYOND_TEXT = 'Beyond the ephemeris: charts are computed from 1800-02-01 05:53:28 UTC+05:53:28 until 2399-12-01 05:30 IST.'

  it('delta 75: an instant is beyond the charts where its UTC date is outside 1800-02-01 … 2399-11-30, and the charts asked ahead are only those inside', () => {
    expect(chartCovers(at(1800, 2, 1, 0))).toBe(true)
    expect(chartCovers(at(1800, 1, 31, 23) + 3599 / 86_400)).toBe(false)
    expect(chartCovers(at(2399, 11, 30, 23) + 3599 / 86_400)).toBe(true)
    expect(chartCovers(at(2399, 12, 1, 0))).toBe(false)
    expect(chartCovers(at(2400, 1, 10))).toBe(false)
    expect(chartCovers(JD_UT_MIN)).toBe(false)
    expect(chartCovers(JD_UT_MAX)).toBe(false)
    // the engine agrees at both ends: the chart at the last covered day is computed, the next day's is refused
    const c = charts.ref
    const chartAt = (t: number): ChartResult => {
      const d = new Date(jdToMs(t))
      return computeChart({ ...c.input, name: 'Transit', dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: 0, second: 0 }, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null }, c.settings)
    }
    expect(chartAt(at(2399, 11, 30)).bodies.Su.lon).toBeGreaterThanOrEqual(0)
    expect(() => chartAt(at(2399, 12, 1))).toThrow(/DATE_OUT_OF_RANGE|range/i)
    expect(chartAt(at(1800, 2, 1)).bodies.Su.lon).toBeGreaterThanOrEqual(0)
    expect(() => chartAt(at(1800, 1, 31))).toThrow(/DATE_OUT_OF_RANGE|range/i)
    // a step from 2399-11-29 asks the day before only; from 1800-02-02 the day after only
    expect(chartsAhead(at(2399, 11, 30), false)).toEqual([at(2399, 11, 29)])
    expect(chartsAhead(at(1800, 2, 1), false)).toEqual([at(1800, 2, 2)])
    expect(chartsAhead(at(2399, 12, 5), false)).toEqual([])
  })

  it('delta 81: the beyond note gives the range as the instants it is, in the dial’s zone: the first computed and the first refused', () => {
    const SECOND = 1 / 86_400
    // the bounds are chartCovers' own: its first instant and the first after it that it refuses
    expect(chartCovers(CHARTS_FROM)).toBe(true)
    expect(chartCovers(CHARTS_FROM - SECOND)).toBe(false)
    expect(chartCovers(CHARTS_UNTIL - SECOND)).toBe(true)
    expect(chartCovers(CHARTS_UNTIL)).toBe(false)
    const D = DEFAULT_DISPLAY_SETTINGS
    const c = charts.ref
    const zone = displayZone(c.input, c.time, D)
    expect(beyondCharts(zone, D, c.input.place.countryCode)).toBe(BEYOND_TEXT)
    // review 2 of wave 3: at Chennai, 1800-02-01 03:00 local is 1800-01-31 21:06:32 UT, refused; the note's first instant
    // is later on that local day, so the note and the mode line no longer disagree
    const local3 = at(1800, 2, 1, 3) - (5 * 3600 + 53 * 60 + 28) * SECOND
    expect(fmtDateTime(local3, zone, D)).toBe('1800-02-01 03:00')
    expect(chartCovers(local3)).toBe(false)
    expect(local3).toBeLessThan(CHARTS_FROM)
    // and at the last day: 2399-12-01 05:29 IST is inside, 05:30 IST is the first refused
    expect(chartCovers(at(2399, 11, 30, 23) + 59 * 60 * SECOND)).toBe(true)
    expect(fmtDateTime(CHARTS_UNTIL, zone, D)).toBe('2399-12-01 05:30')
    // a zone west of Greenwich: the first local day is 1800-01-31, the last 2399-11-30 (Los Angeles: LMT −07:52:58, PST)
    expect(beyondCharts({ kind: 'iana', zone: 'America/Los_Angeles', label: 'America/Los_Angeles' }, D, 'US')).toBe('Beyond the ephemeris: charts are computed from 1800-01-31 16:07:02 UTC−07:52:58 until 2399-11-30 16:00 PST.')
    // a fixed offset of whole minutes (UTC): no seconds
    expect(beyondCharts(UTC_ZONE, D, null)).toBe('Beyond the ephemeris: charts are computed from 1800-02-01 00:00 UTC+00:00 until 2399-12-01 00:00 UTC+00:00.')
    // the display's numerals throughout
    const deva: DisplaySettings = { ...D, format: { ...D.format, numerals: 'devanagari' } }
    expect(beyondCharts(zone, deva, c.input.place.countryCode)).toBe(toNumerals(BEYOND_TEXT, 'devanagari'))
  })

  it('delta 75: beyond the charts every graha is listed refused in the hub, nothing is pending, every cell that reads the transit chart is empty with the reason, and the spoken list ends with it', () => {
    const c = charts.ref
    const t = at(2400, 1, 10)
    const src = { kind: 'transit' as const, chart: c, t, cycles: {}, series: null, tchart: null, beyond: BEYOND_TEXT }
    const rows = motionRows(src, {}, DEFAULT_DISPLAY_SETTINGS)
    for (const r of rows) {
      const dialled = (DIALLED as readonly string[]).includes(r.p)
      const cells = [r.fromSun, r.motion, r.C, r.R, r.orb, r.cheshta]
      for (const cell of cells) expect(cell.kind, `${r.p}`).toBe('none')
      if (dialled) for (const cell of cells) expect(cell.kind === 'none' ? cell.why : '', r.p).toBe(BEYOND_TEXT)
    }
    expect(rows.find((r) => r.p === 'Su')!.motion).toEqual({ kind: 'none', why: BEYOND_TEXT })
    expect(rows.find((r) => r.p === 'Ra')!.R).toEqual({ kind: 'none', why: BEYOND_TEXT })
    const lines = spokenLines({ draws: {}, kind: 'transit', f, time: () => '', kalamsha: null, mode: 'Transit', direction: '', beyond: BEYOND_TEXT, failed: NONE_FAILED })
    expect(lines.at(-1)).toBe(BEYOND_TEXT)
    for (const p of DIALLED) expect(lines).toContain(`${pointEnglish(p)}: ${BEYOND}`)
    expect(lines.some((l) => l.includes(PENDING_WORD))).toBe(false)
    for (const direction of DIRS)
      for (const body of Object.values(BODY)) {
        const inp = inputOf(c, 'transit', {}, { direction, t, beyond: true })
        expect(inp.pending).toBeNull()
        const sc = layoutDial(inp, body, measure)
        const hub = sc.text.filter((x) => x.data?.list !== undefined)
        expect(hub.every((x) => x.data?.list === 'refused' && x.data?.pending === undefined)).toBe(true)
        expect(hub.at(-1)!.text).toBe(BEYOND)
        expect(hub.slice(0, -1).map((x) => x.text).join(' ')).toBe(DIALLED.map((p) => grahaName(p, 'iast')).join(', '))
        expect(sc.text.some((x) => x.data?.graha !== undefined)).toBe(false)
        expect(sc.hit).toEqual([])
        // its frame and no graha: no orb mark either (§9 delta 82)
        expect(marks(sc, 'sy-orb')).toEqual([])
        expect(sc.counts.orbMarks ?? 0).toBe(0)
        // a focused graha reads beyond ephemeris
        const fo = layoutDial(inputOf(c, 'transit', {}, { direction, t, beyond: true, focus: 'Sa' }), body, measure)
        expect(fo.text.filter((x) => x.cls.split(' ').includes('sy-hub')).map((x) => x.text)).toContain(BEYOND)
      }
  })

  it('delta 76: the Ceṣṭā cell names the birth or the instant, and the engine’s cause, polar or a reserved setting', () => {
    const polar = computeChart(states.polar!.input, S)
    const w = polar.warnings.find((x) => x.code === 'SUNRISE_POLAR' && x.source === 'strength §B3.0')!
    const cause = w.message.slice(w.message.indexOf(': ') + 2)
    expect(cause.startsWith('this Vedic day has no ')).toBe(true)
    const cell = (c: ChartResult, kind: DialKind): string => {
      const r = motionRows(kind === 'transit' ? { kind, chart: charts.ref, t: c.time.jdUt, cycles: {}, series: null, tchart: c } : { kind, chart: c, t: c.time.jdUt, cycles: {}, series: null, tchart: null }, {}, DEFAULT_DISPLAY_SETTINGS).find((x) => x.p === 'Ju')!.cheshta
      return r.kind === 'none' ? r.why : ''
    }
    expect(cell(polar, 'birth')).toBe(`Ṣaḍbala is not defined for this birth: ${cause}`)
    expect(cell(polar, 'transit')).toBe(`Ṣaḍbala is not defined at this instant: ${cause}`)
    const reserved = computeChart(states.reference!.input, mergeCalcSettings({ strength: { shadbala: { cheshta: { method: 'motionState' } } } }))
    expect(reserved.strength.shadbala).toBeNull()
    // the reason is the engine's (src/engine/shadbala.ts reservedProblem), in the setting's catalogue words with no spec
    // id (SCOPE C46): the cell quotes it after the warning's first colon, as it does the polar cause
    const rw = reserved.warnings.find((x) => x.code === 'UNVERIFIED_RULE' && x.source.startsWith('strength §B4'))
    expect(rw).toBeDefined()
    const reason = rw!.message.slice(rw!.message.indexOf(': ') + 2)
    expect(reason).toBe('the motion-state Ceṣṭā method is reserved and not specified')
    expect(cell(reserved, 'birth')).toBe(`Ṣaḍbala is not defined for this birth: ${reason}`)
  })

  it('delta 77: Budha’s and Śukra’s connectors take the focus with their lanes', () => {
    const c = charts.ref
    const draws = grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })
    for (const focus of ['Me', 'Ve', 'Sa'] as const) {
      const sc = layoutDial(inputOf(c, 'birth', draws, { focus }), BODY[1440], measure)
      const conn = marks(sc, 'sy-conn')
      expect(conn.length).toBeGreaterThan(0)
      for (const m of conn) expect(m.cls.split(' ').includes('sy-focus-conn'), `${String(m.data?.graha)} under ${focus}`).toBe(m.data?.graha === focus)
      // with its lanes
      for (const m of marks(sc, 'sy-trk').filter((x) => x.data?.track === focus)) expect(m.cls.split(' ')).toContain('sy-focus-trk')
    }
  })
})

describe('review 2 of wave 3 (IN-suryantara §9 deltas 82–87)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const birth = (c: ChartResult): Partial<Record<Dialled, GrahaDraw>> => grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => cycleAt(c, p, c.time.jdUt)), []), series: null, tchart: null })
  const orbsOf = (sc: Scene): Record<string, string> => Object.fromEntries(marks(sc, 'sy-orb').map((m) => [String(m.data?.orb), JSON.stringify(piecesOf(m))]))

  it('delta 82: an orb mark stands where the track or lanes it marks are drawn: Śani’s, Guru’s, Maṅgala’s and Candra’s with the chart, Budha’s and Śukra’s with their lanes, and a landing moves none', () => {
    const c = charts.ref
    const all = birth(c)
    for (const direction of DIRS)
      for (const [label, body] of Object.entries(BODY)) {
        const at = `${direction} at ${label}`
        // pending, at the first paint: the four tracks the chart draws carry their marks; Budha's and Śukra's lanes are not drawn, nor their marks
        const pend = layoutDial(inputOf(c, 'birth', {}, { direction }), body, measure)
        expect(marks(pend, 'sy-trk').filter((m) => m.data?.lane !== undefined), at).toEqual([])
        expect(Object.keys(orbsOf(pend)).sort(), at).toEqual(['Ju', 'Ma', 'Mo', 'Sa'])
        // landed: all six, the four standing where they stood
        const land = layoutDial(inputOf(c, 'birth', landTogether(all, () => false), { direction }), body, measure)
        const landed = orbsOf(land)
        expect(Object.keys(landed).sort(), at).toEqual([...DIALLED].sort())
        for (const [p, geom] of Object.entries(orbsOf(pend))) expect(landed[p], `${p} ${at}`).toBe(geom)
        expect(auditOk(pend), at).toEqual([])
      }
  })

  it('delta 83: a graha whose series will not land is stated, never pending: its spoken line, the hub’s list, a focused readout and the cells that read it', () => {
    const c = charts.ref
    const all = birth(c)
    const failed: ReadonlySet<Dialled> = new Set(['Me'])
    const five = Object.fromEntries(DIALLED.filter((p) => p !== 'Me').map((p) => [p, all[p]!])) as Partial<Record<Dialled, GrahaDraw>>
    const shown = landTogether(five, (p) => failed.has(p))
    expect(Object.keys(shown).sort()).toEqual(DIALLED.filter((p) => p !== 'Me').sort())
    const lines = spokenLines({ draws: shown, kind: 'birth', f, time: () => '', kalamsha: null, mode: 'Birth', direction: '', beyond: null, failed })
    expect(lines).toContain(`Mercury: ${FAILED_WORD}`)
    expect(lines.some((l) => l.endsWith(`: ${PENDING_WORD}`))).toBe(false)
    for (const direction of DIRS)
      for (const [label, body] of Object.entries(BODY)) {
        const at = `${direction} at ${label}`
        const inp = inputOf(c, 'birth', shown, { direction, failed })
        expect(inp.pending, at).toEqual([])
        expect(inp.failed, at).toEqual(['Budha'])
        const sc = layoutDial(inp, body, measure)
        // the hub's one list names it, then the words: one line where it holds inside the keep-out, else broken at the
        // last space (`could not be` / `computed`); no line of it is a held area (`data-pending`)
        const hub = sc.text.filter((x) => x.data?.list !== undefined)
        expect(hub.map((x) => x.data?.list), at).toEqual(hub.map(() => 'failed'))
        expect(hub[0]!.text, at).toBe('Budha')
        expect([[FAILED_WORD], ['could not be', 'computed']], at).toContainEqual(hub.slice(1).map((x) => x.text))
        expect(hub.map((x) => x.data?.line), at).toEqual(['names', ...hub.slice(1).map(() => 'word')])
        expect(hub.every((x) => x.data?.pending === undefined), at).toBe(true)
        expect(sc.counts.readoutOutside ?? 0, at).toBe(0)
        // nothing of it is drawn: no dot, label, lane or orb mark
        expect(sc.text.some((x) => x.data?.graha === 'Me'), at).toBe(false)
        expect(marks(sc, 'sy-trk').filter((m) => m.data?.track === 'Me'), at).toEqual([])
        expect(marks(sc, 'sy-orb').filter((m) => m.data?.orb === 'Me'), at).toEqual([])
        expect(auditOk(sc), at).toEqual([])
        // focused: its name, then the words, inside the keep-out
        const fo = layoutDial(inputOf(c, 'birth', shown, { direction, failed, focus: 'Me' }), body, measure)
        const words = fo.text.filter((x) => x.cls.split(' ').includes('sy-hub')).map((x) => x.text)
        expect(words[0], at).toBe('Budha')
        expect(words.slice(1).join(' '), at).toBe(FAILED_WORD)
        expect(fo.counts.readoutOutside ?? 0, at).toBe(0)
      }
    // one list in the hub: while a graha is pending, the pending list alone
    const early = inputOf(c, 'birth', {}, { failed })
    expect(early.pending!.map((x) => x.name)).toEqual(['Śani', 'Guru', 'Maṅgala', 'Śukra', 'Candra'])
    expect(layoutDial(early, BODY[1440], measure).text.filter((x) => x.data?.list !== undefined).every((x) => x.data?.list === 'pending')).toBe(true)
    // the cells: a failed graha's State over the birth day, still pending while it is not known to have failed
    const u = charts.unknown
    const ds = { kind: 'day' as const, chart: u, t: u.unknownTime!.window.start, ...daySources(u), tchart: null }
    const without = Object.fromEntries(Object.entries(grahaDraws(ds)).filter(([p]) => p !== 'Me')) as Partial<Record<Dialled, GrahaDraw>>
    const me = motionRows({ ...ds, failed: new Set(['Budha']) }, without, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === 'Me')!
    for (const cell of [me.C, me.R]) expect(cell).toEqual({ kind: 'none', why: `Budha: ${FAILED_WORD}` })
    expect(motionRows(ds, without, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === 'Me')!.C).toEqual({ kind: 'pending', label: 'Budha' })
    // the birth day's GO4 failed: From Sun
    const noSeries = motionRows({ ...ds, series: null, failed: new Set(['From Sun']) }, {}, DEFAULT_DISPLAY_SETTINGS)
    for (const p of DIALLED) expect(noSeries.find((r) => r.p === p)!.fromSun, p).toEqual({ kind: 'none', why: `From Sun: ${FAILED_WORD}` })
    // Transit's chart failed: every cell that reads it
    const ts = { kind: 'transit' as const, chart: c, t: 2461386.897222222, cycles: {}, series: null, tchart: null, failed: new Set(['Transit chart']) }
    const ju = motionRows(ts, {}, DEFAULT_DISPLAY_SETTINGS).find((r) => r.p === 'Ju')!
    for (const cell of [ju.fromSun, ju.motion, ju.C, ju.R, ju.orb, ju.cheshta]) expect(cell).toEqual({ kind: 'none', why: `Transit chart: ${FAILED_WORD}` })
  })

  it('delta 87: under Devanagari labels the legend’s keys carry lang sa-Deva and its kālāṃśa row, an English sentence, none', () => {
    const hi: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const c = computeChart(states.reference!.input, k)
    const sc = layoutDial(inputOf(c, 'birth', birth(c), { display: hi }), BODY[1440], measure)
    const legend = sc.text.filter((t) => String(t.data?.cap ?? '').startsWith('cap-leg')).map((t) => [t.text, t.lang ?? null])
    expect(legend).toContainEqual(['वक्र (व)', 'sa-Deva'])
    expect(legend.at(-1)).toEqual(['orb in kālāṃśa: no अस्त arc', null])
  })

  it('delta 87: the State tags’ titles over the birth day name the flag with its term in the label script', () => {
    expect([flagName('C', 'en'), flagName('R', 'en')]).toEqual(['Combust (asta)', 'Retrograde (vakrī)'])
    expect([flagName('C', 'hi'), flagName('R', 'hi')]).toEqual(['Combust (अस्त)', 'Retrograde (वक्री)'])
  })
})

describe('review 1 of wave 4 (IN-suryantara §9 deltas 91–99)', () => {
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const birth = (c: ChartResult, sense: TransitSeries | null = null, refused: ReadonlySet<Dialled> = NONE_FAILED): Partial<Record<Dialled, GrahaDraw>> =>
    grahaDraws({ kind: 'birth', chart: c, t: c.time.jdUt, cycles: landedCycles('birth', null, ISSUE_ORDER.map((p) => (refused.has(p) ? null : cycleAt(c, p, c.time.jdUt))), []), series: null, tchart: null, refused, sense })

  it('delta 91: no leader shorter than 8 px, and a leaderless dot label within 8 px of its leader’s start, at the reference birth, over its birth day and at 1800-06-01 (the review’s 3.5 to 5 px stubs)', () => {
    const u = charts.unknown
    const old = computeChart({ ...states.reference!.input, name: 'S16 1800-6-1', dateTime: { ...states.reference!.input.dateTime, year: 1800, month: 6, day: 1 } }, S)
    // SU1 refuses Śukra, Śani, Guru and Maṅgala at 1800-06-01 (delta 50): their sense from GO4
    const refused: ReadonlySet<Dialled> = new Set(['Ve', 'Sa', 'Ju', 'Ma'])
    const cases: [string, ChartResult, DialKind, Partial<Record<Dialled, GrahaDraw>>][] = [
      ['the reference birth', charts.ref, 'birth', birth(charts.ref)],
      ['the birth day', u, 'day', grahaDraws({ kind: 'day', chart: u, t: u.unknownTime!.window.start, ...daySources(u), tchart: null })],
      ['1800-06-01', old, 'birth', birth(old, seriesOver(old, old.time.jdUt, old.time.jdUt + 1), refused)],
    ]
    for (const [name, c, kind, draws] of cases) {
      expect(Object.keys(draws).sort(), name).toEqual([...DIALLED].sort())
      for (const direction of DIRS)
        for (const [label, body] of Object.entries(BODY)) {
          const at = `${name}, ${direction} at ${label}`
          const sc = layoutDial(inputOf(c, kind, draws, { direction }), body, measure)
          expect(leaderLengths(sc, at), at).toEqual([])
          expect(leaderAims(sc, at), at).toEqual([])
          expect(auditOk(sc), at).toEqual([])
          expect(sc.counts.labels, at).toBe(6)
        }
    }
  })

  it('delta 93: the host is named by its mode line and, while no graha is drawn, the state: beyond, computing, could not be computed (the spoken list’s word with all six SU1 calls failed)', () => {
    const mode = 'Birth · 1987-08-23 04:52'
    expect(hostLabel(mode, { drawn: 6, beyond: false, pending: 0 })).toBe(mode)
    expect(hostLabel(mode, { drawn: 0, beyond: false, pending: 2 })).toBe(`${mode}: ${PENDING_WORD}`)
    expect(hostLabel(mode, { drawn: 0, beyond: true, pending: 0 })).toBe(`${mode}: ${BEYOND}`)
    // every SU1 call failed: nothing drawn, nothing pending
    const failed: ReadonlySet<Dialled> = new Set(DIALLED)
    const shown = landTogether({}, (p) => failed.has(p))
    expect(shown).toEqual({})
    const host = hostLabel(mode, { drawn: Object.keys(shown).length, beyond: false, pending: DIALLED.filter((p) => !shown[p] && !failed.has(p)).length })
    expect(host).toBe(`${mode}: ${FAILED_WORD}`)
    const lines = spokenLines({ draws: shown, kind: 'birth', f, time: () => '', kalamsha: null, mode, direction: '', beyond: null, failed })
    for (const p of DIALLED) expect(lines, p).toContain(`${pointEnglish(p)}: ${FAILED_WORD}`)
    expect(host.endsWith(`: ${FAILED_WORD}`)).toBe(true)
  })

  it('delta 94: focusOwn gives the reference while its graha is drawn or pending, and passes over a failed reference to the cursor (the component’s two calls are not rendered here)', () => {
    expect(focusOwn('Me', 'Sa', false)).toBe('Me')
    // the reference failed for good, the other five landed: the cursor's target (the outermost landed graha)
    expect(focusOwn('Me', 'Sa', true)).toBe('Sa')
    expect(focusOwn(null, 'Sa', false)).toBe('Sa')
    expect(focusOwn('Me', null, true)).toBeNull()
  })

  it('delta 95: beyond the charts’ range the legend draws no row; inside it, pending or landed, its rows stand', () => {
    const c = charts.ref
    const rows = (sc: Scene): string[] => sc.text.filter((x) => String(x.data?.cap ?? '').startsWith('cap-leg')).map((x) => x.text)
    for (const direction of DIRS)
      for (const [label, body] of Object.entries(BODY)) {
        const at = `${direction} at ${label}`
        const beyond = layoutDial(inputOf(c, 'transit', {}, { direction, beyond: true }), body, measure)
        expect(rows(beyond), at).toEqual([])
        // no swatch either: beyond, no graha draws an arc, so every asta and vakra stroke would be a legend's
        expect([...marks(beyond, 'sy-asta'), ...marks(beyond, 'sy-vak')], at).toEqual([])
        const pending = rows(layoutDial(inputOf(c, 'birth', {}, { direction }), body, measure))
        expect(pending, at).toEqual(['asta (C)', 'vakra (R)', 'lanes: outer far, inner near'])
        expect(rows(layoutDial(inputOf(c, 'birth', birth(c), { direction }), body, measure)), at).toEqual(pending)
      }
  })

  it('deltas 99 and 100: the nodes’ R as the planet table tags it (stateTags, display §6.1) at the reference birth, under mean nodes with the marker off (stated, not denied) and on, and under true nodes', () => {
    const T = computeChart(states.reference!.input, mergeCalcSettings({ core: { nodes: { type: 'true', alwaysRetrograde: false } } }))
    const on = { ...DEFAULT_DISPLAY_SETTINGS, markers: { ...DEFAULT_DISPLAY_SETTINGS.markers, nodesRetro: true } }
    for (const [name, c, d] of [
      ['mean nodes, marker off', charts.ref, DEFAULT_DISPLAY_SETTINGS],
      ['mean nodes, marker on', charts.ref, on],
      ['true nodes', T, DEFAULT_DISPLAY_SETTINGS],
    ] as const) {
      const src = { kind: 'birth' as const, chart: c, t: c.time.jdUt, cycles: {}, series: null, tchart: null }
      const rows = motionRows(src, {}, d)
      for (const p of ['Ra', 'Ke'] as const) {
        const r = rows.find((x) => x.p === p)!
        const tagged = stateTags(c, p, d).some((t) => t.key === 'R')
        // delta 100: an R the engine sets and the display hides is the empty value with its reason, never R off
        const hidden = c.bodies[p].retrograde && !tagged
        expect(r.R, `${name}, ${p}`).toEqual(hidden ? { kind: 'none', why: NODE_R_HIDDEN } : { kind: 'value', v: { kind: 'all', on: tagged } })
        expect(hidden, `${name}, ${p}`).toBe(name === 'mean nodes, marker off')
      }
    }
    // the case the e2e met: the mean nodes retrograde, untagged by default, the cell titled with both reasons (no
    // `neither combust nor retrograde` beside a Motion / day of −0°03′10″)
    expect(charts.ref.bodies.Ra.retrograde && !stateTags(charts.ref, 'Ra', DEFAULT_DISPLAY_SETTINGS).some((t) => t.key === 'R')).toBe(true)
    expect(charts.ref.bodies.Ra.speedLon).toBeLessThan(0)
    const mean = motionRows({ kind: 'birth', chart: charts.ref, t: charts.ref.time.jdUt, cycles: {}, series: null, tchart: null }, {}, DEFAULT_DISPLAY_SETTINGS)
    for (const p of ['Ra', 'Ke'] as const) {
      const r = mean.find((x) => x.p === p)!
      expect(stateNoneTitle(r.C, r.R), p).toBe('the nodes are never combust; the mean nodes are always retrograde, so the marker is not shown (setting: Retrograde marker for the nodes)')
    }
    // over the birth day too (the mean nodes' motion holds all day, ruling C15)
    const u = charts.unknown
    const day = motionRows({ kind: 'day', chart: u, t: u.unknownTime!.window.start, ...daySources(u), tchart: null }, {}, DEFAULT_DISPLAY_SETTINGS)
    for (const p of ['Ra', 'Ke'] as const) expect(day.find((x) => x.p === p)!.R, `the birth day, ${p}`).toEqual({ kind: 'none', why: NODE_R_HIDDEN })
    // the Sun's two reasons, and one where C's and R's are the same
    const sun = mean.find((x) => x.p === 'Su')!
    expect(stateNoneTitle(sun.C, sun.R)).toBe('the Sun is never combust; the Sun is never retrograde')
    expect(stateNoneTitle({ kind: 'none', why: 'x' }, { kind: 'none', why: 'x' })).toBe('x')
    // a flag read and off: neither holds (a direct graha out of combustion; a node whose R is read and off)
    const off = { kind: 'value' as const, v: { kind: 'all' as const, on: false } }
    expect(stateNoneTitle(off, off)).toBe('neither combust nor retrograde')
    expect(stateNoneTitle({ kind: 'none', why: 'the nodes are never combust' }, off)).toBe('neither combust nor retrograde')
  })

  it('delta 96: the Sun’s and the Moon’s Ceṣṭā cells name the bookkeeping in force; the others carry no title', () => {
    const raman = computeChart(states.reference!.input, mergeCalcSettings({ strength: { shadbala: { sunMoonCheshta: 'raman' } } }))
    expect(cheshtaTitle('Su', charts.ref)).toBe('The Sun’s Ceṣṭā bala is his Ayana bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)')
    expect(cheshtaTitle('Mo', charts.ref)).toBe('The Moon’s Ceṣṭā bala is her Pakṣa bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)')
    expect(cheshtaTitle('Su', raman)).toBe('Ceṣṭā bala 0: the Sun’s Ayana bala counts twice in Kāla bala instead (Sun/Moon ceṣṭā: Raman)')
    expect(cheshtaTitle('Mo', raman)).toBe('Ceṣṭā bala 0: the Moon’s Pakṣa bala counts twice in Kāla bala instead (Sun/Moon ceṣṭā: Raman)')
    for (const p of ['Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) expect(cheshtaTitle(p, charts.ref), p).toBeUndefined()
    // what each title says, held to the engine: under BPHS the cell is the Kāla bala part it names, under Raman 0
    const sb = charts.ref.strength.shadbala!
    const sr = raman.strength.shadbala!
    expect([sb.Su.cheshta, sb.Mo.cheshta]).toEqual([sb.Su.ayana, sb.Mo.paksha])
    expect([sr.Su.cheshta, sr.Mo.cheshta]).toEqual([0, 0])
  })
})

describe('the close-out wave (IN-suryantara §9 deltas 104 and 105)', () => {
  it('delta 104: the rule line’s source follows the measure and the orbs in force, in the catalogue’s terms', () => {
    const at = (combustion: object): Pick<ChartResult, 'settings'> => ({ settings: mergeCalcSettings({ core: { combustion } } as never) })
    const SS = 'Sūrya Siddhānta 9.6–9.8, 10.1'
    const BOTH = `${SS}; BPHS 7.28–29 (Santhanam)`
    // the default orbs: under longitude the Sūrya Siddhānta's numbers with R. Santhanam's notes to BPHS 7.28–29 (the
    // rule in longitude), under kālāṃśa the Sūrya Siddhānta's alone (its distances are kālāṃśas)
    expect(ruleSource(charts.ref, fellBack(charts.ref))).toBe(BOTH)
    expect(ruleSource(at({ measure: 'kalamsha' }), [])).toBe(SS)
    // under kālāṃśa where a graha's orb fell back to longitude, both, as under longitude (review 2 of the close-out wave,
    // items 3 and 9): Tromsø at birth, every graha fallen back, and over Tromsø's 2025-03-04 (time unknown), some at the
    // working moment, the lists the fallback tag reads
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const polar = computeChart(states.polar!.input, k)
    const base = states.polar!.input
    const polarDay = computeChart({ ...base, timeKnown: false, dateTime: { ...base.dateTime, year: 2025, month: 3, day: 4 } }, k)
    const birth = fallbackOf('birth', polar).fell
    const day = fallbackOf('day', polarDay).fell
    expect(birth).toEqual([...DIALLED])
    expect(day.length).toBeGreaterThan(0)
    expect([ruleSource(polar, birth), ruleSource(polarDay, day)]).toEqual([BOTH, BOTH])
    // any orb setting off its default names the settings under either measure: Saturn's 16° (the catalogue's
    // Unverified reading), an edited orb, the retrograde orbs off
    for (const off of [{ saturnOrb: 16 }, { orbs: { Ju: { direct: 11.5, retrograde: 11 } } }, { useRetrogradeOrbs: false }])
      for (const measure of ['longitude', 'kalamsha'])
        for (const fell of [[], [...DIALLED]])
          expect(ruleSource(at({ ...off, measure }), fell), `${JSON.stringify(off)} ${measure} ${fell.length}`).toBe('orbs from the settings')
    // an orb set back to its default value is the default again
    expect(ruleSource(at({ orbs: { Ju: { direct: 11, retrograde: 11 } } }), [])).toBe(BOTH)
  })

  it('delta 104: the motion table’s head titles, in words (SCOPE C46)', () => {
    expect(ORB_HEAD).toBe('The combustion orb in force, from the settings. The defaults are the Sūrya Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to BPHS 7.28–29.')
    expect(CESHTA_HEAD).toBe('Ceṣṭā bala, virūpas (BPHS 27.18, 21–25)')
    const en = lettersOf('en')
    const hi = lettersOf('hi')
    expect(stateHead(en, null)).toBe('C combust · R retrograde (the engine’s flags; a mean node’s R only under the setting Retrograde marker for the nodes)')
    expect(stateHead(hi, null)).toBe(`${hi.C} combust · ${hi.R} retrograde (the engine’s flags; a mean node’s ${hi.R} only under the setting Retrograde marker for the nodes)`)
    const day = { times: 'Times IST', zoneTitle: null, kalamsha: false }
    expect(stateHead(en, day)).toBe('C and R through the birth day: a letter alone holds all day; with a time, from or until then (Times IST)')
    expect(stateHead(en, { ...day, zoneTitle: 'Europe/Oslo: CET +01:00, CEST +02:00', kalamsha: true })).toBe(
      `C and R through the birth day: a letter alone holds all day; with a time, from or until then (Times IST). Europe/Oslo: CET +01:00, CEST +02:00. C: ${KALAMSHA_DAY_LIMIT}`,
    )
    expect(stateHead(hi, { ...day, kalamsha: true })).toBe(`${hi.C} and ${hi.R} through the birth day: a letter alone holds all day; with a time, from or until then (Times IST). ${hi.C}: ${KALAMSHA_DAY_LIMIT}`)
  })

  // the strings delta 104 lists, not every title the package writes: the e2e reads every text, title and accessible name
  // of the card and the side panel; the engine's reason the empty Ceṣṭā cell quotes (delta 76) carries no spec id either,
  // so the cell's title under each reserved Ceṣṭā setting is among them
  it('delta 104: the strings delta 104 lists carry no spec id (SCOPE C46)', () => {
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never)
    const raman = computeChart(states.reference!.input, mergeCalcSettings({ strength: { shadbala: { sunMoonCheshta: 'raman' } } }))
    const reserved = [{ meanModel: 'suryaSiddhanta' } as const, { method: 'motionState' } as const].map((cheshta) =>
      noShadbala(computeChart(states.reference!.input, mergeCalcSettings({ strength: { shadbala: { cheshta } } })), 'birth'),
    )
    expect(reserved).toEqual([
      'Ṣaḍbala is not defined for this birth: the Sūrya Siddhānta Ceṣṭā mean model is reserved and not specified',
      'Ṣaḍbala is not defined for this birth: the motion-state Ceṣṭā method is reserved and not specified',
    ])
    // the two fallback tags: at a moment where every graha fell back (Tromsø), and over the birth day where it may
    // (Tromsø on 2025-03-04, time unknown: §9 delta 15's case)
    const polarChart = computeChart(states.polar!.input, k)
    const base = states.polar!.input
    const polarDay = computeChart({ ...base, timeKnown: false, dateTime: { ...base.dateTime, year: 2025, month: 3, day: 4 } }, k)
    const [atBirth, overDay] = [fallbackOf('birth', polarChart), fallbackOf('day', polarDay)]
    const polar = fallbackTag(atBirth)
    const day = fallbackTag(overDay)
    expect([polar?.text, day?.text]).toEqual(['kālāṃśa fell back', 'kālāṃśa may fall back'])
    // the State head at a moment and over the birth day, without and with kālāṃśa's limit, in both scripts
    const heads = (['en', 'hi'] as const).flatMap((s) => [null, false, true].map((kalamsha) => stateHead(lettersOf(s), kalamsha === null ? null : { times: 'Times IST', zoneTitle: null, kalamsha })))
    // the rule line's source in its four cases: the defaults under longitude; under kālāṃśa with none fallen back, with
    // every graha fallen back (Tromsø's birth) and with some (the working moment of Tromsø's 2025-03-04); Saturn at 16°,
    // an edited orb and the retrograde orbs off, each under both measures
    expect([atBirth.fell, overDay.fell.length > 0 && overDay.fell.length < DIALLED.length]).toEqual([[...DIALLED], true])
    const offs = [{ saturnOrb: 16 }, { orbs: { Ju: { direct: 11.5, retrograde: 11 } } }, { useRetrogradeOrbs: false }].flatMap((off) =>
      ['longitude', 'kalamsha'].map((measure) => ruleSource({ settings: mergeCalcSettings({ core: { combustion: { ...off, measure } } } as never) }, [])),
    )
    const sources = [ruleSource(charts.ref, fellBack(charts.ref)), ruleSource({ settings: k }, []), ruleSource(polarChart, atBirth.fell), ruleSource(polarDay, overDay.fell), ...offs]
    const strings = [polar!.text, polar!.title, day!.text, day!.title, NODE_R_HIDDEN, KALAMSHA_DAY_LIMIT, ORB_HEAD, CESHTA_HEAD, ...heads, ...sources, ...(['Su', 'Mo'] as const).flatMap((p) => [cheshtaTitle(p, charts.ref)!, cheshtaTitle(p, raman)!]), ...reserved]
    expect(strings).toHaveLength(30)
    for (const t of strings) expect(t, t).not.toContain('§')
    expect(day!.title).toMatch(/^kālāṃśa may be undefined over the birth day where the graha or the Sun does not rise and set here, and the orb is then measured in longitude\. At/)
    expect(polar!.title).toMatch(/^kālāṃśa is undefined here for .+ \(the graha or the Sun does not rise and set here\): their combustion is measured in longitude$/)
  })

  it('delta 105: under kālāṃśa over the birth day the engine holds C open for all six dialled grahas, the known limit the State column states (C105)', () => {
    const u = computeChart(states.unknownTime!.input, mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } } as never))
    // the conservative list C105 keeps: every dialled graha, Guru and Śani among them, though each stands more than
    // 100° from the Sun at both ends of the birth day (known-time charts at 00:00 and 23:59:59 local)
    expect(fallbackOf('day', u).open).toEqual([...DIALLED])
    const at = (hour: number, minute: number, second: number): ChartResult =>
      computeChart({ ...states.unknownTime!.input, timeKnown: true, dateTime: { ...states.unknownTime!.input.dateTime, hour, minute, second } }, S)
    for (const c of [at(0, 0, 0), at(23, 59, 59)]) for (const p of ['Ju', 'Sa'] as const) expect(c.dignity.combustion[p].distanceDeg, p).toBeGreaterThan(100)
    // under longitude the engine lists neither of them: the open C of every graha is kālāṃśa's limit alone
    expect(fallbackOf('day', charts.unknown).open.filter((p) => p === 'Ju' || p === 'Sa')).toEqual([])
    // what the State column says (the head's title and each open C's), in words, with no spec id
    expect(KALAMSHA_DAY_LIMIT).toBe('under kālāṃśa the engine does not follow the combustion flag through the birth day, so it is open for all six grahas, even one outside its orb all day (a known limit)')
  })
})

describe('keys', () => {
  it('↑ / ↓ move outer to inner, clamped; Home and End', () => {
    const order = [...DIALLED]
    expect(moveGraha('ArrowDown', order, 'Sa')).toBe('Ju')
    expect(moveGraha('ArrowUp', order, 'Sa')).toBe('Sa')
    expect(moveGraha('ArrowDown', order, 'Mo')).toBe('Mo')
    expect(moveGraha('End', order, 'Sa')).toBe('Mo')
    expect(moveGraha('Home', order, 'Me')).toBe('Sa')
    expect(moveGraha('ArrowLeft', order, 'Me')).toBeNull()
    expect(moveGraha('ArrowDown', [], null)).toBeNull()
  })
})
