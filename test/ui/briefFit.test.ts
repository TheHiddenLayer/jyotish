/**
 * Home · the prep brief's D1 picture is drawn whole (U7b; DESIGN §4.6 "a chip is never releasable"; U2.md §6 "What a
 * grown picture needs"). The brief is a picture with no grid to double in: its chart is judged by ChartView's one rule
 * (`onFit`, chartScene `drawsWhole`: no "+n" chip, no protected token without room, no crowded type) at the edge it is
 * drawn at, and where it is not whole there the brief steps to the next rung of `BRIEF_EDGES` (`nextBriefRung`), as
 * PrepBrief does on ChartView's answer, until it is.
 *
 * A property over generated charts, not pinned instants: 240 seeded births (1900–2030, every longitude, latitudes −50
 * to 60), the e2e chart and CHART1, in North, South and East, at DPR 1 and 2, sign labels off (the default) and on. Every
 * one settles on an edge where it is whole; a chart whole at the tile floor keeps it; and the case the U2 probe found
 * (the e2e chart's East D1 at DPR 1 folds Ma and Sa into a chip at 202 and 204) is among the inputs and is grown.
 *
 * The scenes are built as ChartView builds a compact chart's (`sceneBase`: no degrees, the tile floor, the chart aids
 * and centre caption of the default display) on Inter's real advances: the table measured in Electron's Chromium from
 * the bundled faces, imported from fixtures/interAdvances.ts, the module chartScene.test.ts reads too, so the two never
 * drift.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { buildScene, drawsWhole, TILE_EDGE, verifyScene } from '../../src/renderer/src/model/chartScene'
import { centreLagna, chartKey, chartTokenSet, degreeText, focusFlags, NO_OPTIONAL_GROUPS, VARGA_IAST } from '../../src/renderer/src/model/labels'
import type { TextWidth } from '../../src/renderer/src/model/layout'
import { signAbbr } from '../../src/renderer/src/model/names'
import { BRIEF_BOX, BRIEF_CAPTION_H, BRIEF_EDGES, BRIEF_H, BRIEF_INSETS, BRIEF_INSETS_MIN, briefColumn, briefEdge, nextBriefRung } from '../../src/renderer/src/model/library'
import { INTER } from './fixtures/interAdvances'

initEphemeris(resolve('resources/ephe'))

/**
 * Inter's advance at any size, as fixtures/interAdvances.ts's `interAny`: the table's own, else its 10 or 11 px advance
 * scaled (Chromium lays Inter out unhinted, so an advance is linear in size). The South and East centre caption (500: `Lagna
 * Cn 19°24′`, the East As run), which the table holds only for CHART1's runs, is 0.6 em a code point, wider than Inter
 * 500 sets these runs, so the caption is never given room it would not have; it sits in the centre, never in a cell.
 * A local copy because of that one fallback: the fixture's `interAny` throws on an advance it does not hold, as the
 * packer's own tests need (no width guessed), while 240 generated births reach centre captions no table can list.
 */
const interAny: TextWidth = (text, size, weight, ls = 0) => {
  const n = [...text].length
  const v = INTER[`${weight}|${size}|${text}`]
  if (v !== undefined) return v + ls * n
  const b10 = INTER[`${weight}|10|${text}`]
  const b11 = INTER[`${weight}|11|${text}`]
  const b = b10 !== undefined ? (b10 * size) / 10 : b11 !== undefined ? (b11 * size) / 11 : weight === 500 ? 0.6 * size * n : undefined
  if (b === undefined) throw new Error(`no Inter advance for ${weight} ${size}px "${text}"`)
  return b + ls * n
}

const D = DEFAULT_DISPLAY_SETTINGS
const STYLES = ['north', 'south', 'east'] as const
type Style = (typeof STYLES)[number]

/** The scene ChartView draws for the brief (`compact`, varga D1 from the lagna) at edge `s`: its `sceneBase`. */
function briefScene(chart: ChartResult, style: Style, dpr: number, signLabels: boolean, s: number): ReturnType<typeof buildScene> {
  const set = chartTokenSet(chart, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, null)
  if (!set) throw new Error('D1 not computed')
  const nm = VARGA_IAST.D1
  const centre = style === 'north' ? null : { key: chartKey('D1', 'lagna', D), iast: nm.iast, deva: style === 'south' ? nm.deva : null, ...centreLagna(set, style, 'lagna', 'en', 'latin') }
  // a tile's fit is judged with no focus, as ChartView's fit scene is; a focus dims and washes, it never moves a token
  const f = focusFlags(chart, set, null, { kind: D.aspects.kind, grades: D.aspects.grades, on: D.aspects.mode !== 'off' })
  return buildScene({
    style,
    s,
    pad: 1,
    dpr,
    dark: true,
    set,
    focus: { ...f, sel: null, hatchSigns: [] },
    extraHatch: [],
    lit: [],
    hoverHatch: new Map(),
    kbdSign: null,
    southVariant: D.south.variant,
    southLagnaMarker: D.south.lagnaMarker,
    signLabels,
    frame: style !== 'east' || D.east.frame,
    lagnaLordUnderline: D.chartAids.lagnaLordUnderline,
    moonRing: D.chartAids.moonRing,
    centre,
    detailCap: 'none',
    order: D.labels.order,
    markerLetters: { R: 'R', C: 'C' },
    degText: (deg, d) => degreeText(deg, d, 'latin'),
    signAbbr: (sign) => signAbbr(sign - 1, 'en'),
    numeral: (n) => String(n),
    numbers: null,
    bands: null,
    tw: interAny,
    floor: TILE_EDGE,
  })
}

/** A seeded generator (mulberry32), so the generated births are the same on every run. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CHENNAI = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
/** The e2e chart (test/e2e INPUT): its East D1 at DPR 1 is not whole at 202 (U2 probe D-brief-q4: `(Ma) (Sa)` chipped). */
const E2E: ChartInput = { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }
/** CHART1 of the design (DESIGN §9). */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

/** 240 seeded births and the two named charts. */
function charts(): { name: string; chart: ChartResult }[] {
  const r = rng(20261209)
  const calc = mergeCalcSettings({})
  const out = [
    { name: 'e2e', chart: computeChart(E2E, calc) },
    { name: 'CHART1', chart: computeChart(CHART1, calc) },
  ]
  for (let i = 0; i < 240; i++) {
    const input: ChartInput = {
      name: `seed ${i}`,
      dateTime: { year: 1900 + Math.floor(r() * 131), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: Math.floor(r() * 24), minute: Math.floor(r() * 60), second: 0 },
      place: { name: 'p', lat: -50 + r() * 110, lon: -180 + r() * 360, elevation: 0, tz: 'UTC' },
      timeMode: 'zone',
    }
    out.push({ name: `seed ${i} (${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day})`, chart: computeChart(input, calc) })
  }
  return out
}

describe('prep brief picture: every graha drawn whole (ChartView onFit, the brief ladder)', () => {
  it('the ladder: from the XS tile floor up, few rungs, a small picture', () => {
    expect(BRIEF_EDGES[0]).toBe(TILE_EDGE)
    for (let i = 1; i < BRIEF_EDGES.length; i++) expect(BRIEF_EDGES[i]!).toBeGreaterThan(BRIEF_EDGES[i - 1]!)
    // each rung is one synchronous re-render in a layout effect: far under React's 50 nested updates
    expect(BRIEF_EDGES.length).toBeLessThanOrEqual(12)
    // the brief stays a small picture: size class S at most (DESIGN §4.1: S below 324)
    expect(BRIEF_EDGES.at(-1)!).toBeLessThan(324)
    expect(nextBriefRung(0, true)).toBe(0)
    expect(nextBriefRung(0, false)).toBe(1)
    expect(nextBriefRung(BRIEF_EDGES.length - 1, false)).toBe(BRIEF_EDGES.length - 1)
  })

  // QA (U7b f2, major): a picture grown to 208 made the brief 270 high, so at 1440 × 900 and 1280 × 900 (no slack in
  // the Home column) selecting that chart trimmed Coming up from three changes to two and moved the lanes down. The rule
  // now: one height; the insets give the room an XS picture needs; only an S picture adds to the height.
  it('the picture column: one brief height for every XS picture, the insets giving the room, never under their least', () => {
    expect(BRIEF_INSETS.top + BRIEF_BOX + BRIEF_INSETS.gap + BRIEF_CAPTION_H + BRIEF_INSETS.bottom).toBe(BRIEF_H)
    const room = BRIEF_INSETS.top + BRIEF_INSETS.gap + BRIEF_INSETS.bottom - (BRIEF_INSETS_MIN.top + BRIEF_INSETS_MIN.gap + BRIEF_INSETS_MIN.bottom)
    const lastXs = BRIEF_EDGES.filter((e) => e < 216).at(-1)!
    // every XS rung's box fits the insets' room
    expect(lastXs + 2 - BRIEF_BOX).toBeLessThanOrEqual(room)
    expect(briefColumn(BRIEF_BOX)).toEqual({ ...BRIEF_INSETS, height: BRIEF_H })
    // every whole box from the floor's to past the largest rung's (each rung's own among them), in increasing order
    const boxes = Array.from({ length: 140 }, (_, i) => BRIEF_BOX + i)
    for (const e of BRIEF_EDGES) expect(boxes).toContain(e + 2)
    let prev = briefColumn(BRIEF_BOX)
    for (const box of boxes) {
      const c = briefColumn(box)
      const tag = `box ${box}: ${c.top} · ${c.gap} · ${c.bottom}, height ${c.height}`
      for (const k of ['top', 'gap', 'bottom'] as const) {
        expect(Number.isInteger(c[k]), tag).toBe(true)
        expect(c[k], tag).toBeGreaterThanOrEqual(BRIEF_INSETS_MIN[k])
        expect(c[k], tag).toBeLessThanOrEqual(BRIEF_INSETS[k])
      }
      expect(c.height, tag).toBe(c.top + box + c.gap + BRIEF_CAPTION_H + c.bottom)
      if (box - BRIEF_BOX <= room) expect(c.height, tag).toBe(BRIEF_H)
      else expect(c.height, tag).toBe(box + BRIEF_INSETS_MIN.top + BRIEF_INSETS_MIN.gap + BRIEF_CAPTION_H + BRIEF_INSETS_MIN.bottom)
      // the top and the bottom give in turn (never 2 px apart in what they gave), the gap its share
      expect(Math.abs(BRIEF_INSETS.top - c.top - (BRIEF_INSETS.bottom - c.bottom)), tag).toBeLessThanOrEqual(1)
      // a larger box never gets a larger inset, nor a shorter brief
      expect(c.top, tag).toBeLessThanOrEqual(prev.top)
      expect(c.gap, tag).toBeLessThanOrEqual(prev.gap)
      expect(c.bottom, tag).toBeLessThanOrEqual(prev.bottom)
      expect(c.height, tag).toBeGreaterThanOrEqual(prev.height)
      prev = c
    }
    for (const e of BRIEF_EDGES) if (e <= lastXs) expect(briefColumn(e + 2).height, `rung ${e}`).toBe(BRIEF_H)
  })

  it('242 charts × 3 styles × DPR 1, 2 × sign labels off, on: each settles where it is whole, a whole chart at 202', { timeout: 120_000 }, () => {
    const bad: string[] = []
    const grown = new Map<string, string[]>()
    const taller: string[] = []
    let cases = 0
    let e2eEast1 = ''
    for (const { name, chart } of charts()) {
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          for (const lab of [false, true]) {
            cases += 1
            const memo = new Map<number, boolean>()
            const whole = (s: number): boolean => {
              let w = memo.get(s)
              if (w === undefined) memo.set(s, (w = drawsWhole(briefScene(chart, style, dpr, lab, s).audit)))
              return w
            }
            const e = briefEdge(whole)
            const tag = `${name} ${style} DPR ${dpr}${lab ? ' labels' : ''}`
            if (!whole(e)) bad.push(`${tag}: not whole at any rung (${verifyScene(briefScene(chart, style, dpr, lab, e).audit)[0] ?? ''})`)
            else if (whole(TILE_EDGE) && e !== TILE_EDGE) bad.push(`${tag}: whole at ${TILE_EDGE} but drawn at ${e}`)
            if (e !== TILE_EDGE) grown.set(`${e}`, [...(grown.get(`${e}`) ?? []), tag])
            if (name === 'e2e' && style === 'east' && dpr === 1 && !lab) e2eEast1 = `${whole(TILE_EDGE)} → ${e}`
            // The brief's one height: every chart drawn at an XS edge keeps it; only an S picture makes it taller.
            const h = briefColumn(e + 2).height
            if (e <= 215 && h !== BRIEF_H) bad.push(`${tag}: drawn at ${e}, the brief ${h} px high, not ${BRIEF_H}`)
            if (h !== BRIEF_H) taller.push(`${tag} (${e}: ${h})`)
          }
        }
      }
    }
    expect(cases).toBe(242 * 12)
    expect(bad, 'charts the brief would draw with a chip, a protected token without room or crowded type').toEqual([])
    // the property bites: the U2 probe's case is not whole at the floor, and is grown to a rung where it is
    expect(e2eEast1).toMatch(/^false → (?!202$)\d+$/)
    expect(grown.size).toBeGreaterThan(0)
    console.info(`brief sweep: grown ${[...grown].map(([e, t]) => `${e}: ${t.length}`).join(', ')}; taller than ${BRIEF_H}: ${taller.length ? taller.join('; ') : 'none'}`)
  })
})
