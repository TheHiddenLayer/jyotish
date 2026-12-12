/**
 * The intake's Live preview draws every graha (QA W2A item 3; DESIGN §4.6 "a chip is never releasable"; U2.md §6). The
 * preview is DESIGN §5's XS 204 chart beside its values. It passes ChartView's `onFit` (chartScene `drawsWhole`: no
 * "+n" chip, no protected token without room, no crowded type), and where the chart is not whole at its edge the
 * preview steps to the next rung of `PREVIEW_EDGES` (`nextPreviewRung`), its values then under the chart, until it is.
 * It once drew the e2e chart's East D1 at DPR 1 at 204 with Ma and Sa in a "+2" chip.
 *
 * Two properties, not pinned instants:
 * - the last rung, the side column's whole width, holds any load: the lagna and all nine grahas in any one sign, with
 *   R, C, an arrow and the lagna lord's rule, in North, South and East, at DPR 1 and 2, sign labels off and on;
 * - 240 seeded births (1900–2030, every longitude, latitudes −50 to 60), the e2e chart and CHART1, in every style, DPR
 *   and sign-label setting, each settle on the first rung where they are whole: 204 when whole there.
 *
 * The scenes are built as ChartView builds a compact chart's (`sceneBase`: no degrees, the tile floor, the default
 * display's chart aids and centre caption) on Inter's real advances: fixtures/interAdvances.ts's `INTER`, measured in
 * Electron's Chromium from the bundled faces and shared with chartScene.test.ts and briefFit.test.ts, so none drifts.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { buildScene, drawsWhole, sizeClass, TILE_EDGE, verifyScene } from '../../src/renderer/src/model/chartScene'
import { centreLagna, chartKey, chartTokenSet, degreeText, focusFlags, NO_OPTIONAL_GROUPS, VARGA_IAST, type ChartTokenSet } from '../../src/renderer/src/model/labels'
import type { TextWidth } from '../../src/renderer/src/model/layout'
import { signAbbr } from '../../src/renderer/src/model/names'
import { nextPreviewRung, PREVIEW_EDGES, PREVIEW_SIDE_EDGE, previewEdge, previewOpen } from '../../src/renderer/src/model/intakeView'
import { INTER } from './fixtures/interAdvances'

initEphemeris(resolve('resources/ephe'))

/**
 * Inter's advance at any size, as fixtures/interAdvances.ts's `interAny`: the table's own, else its 10 or 11 px advance
 * scaled (Chromium lays Inter out unhinted, so an advance is linear in size). The South and East centre caption (500), which
 * the table holds only for CHART1's runs, is 0.6 em a code point, wider than Inter 500 sets these runs, so the caption is
 * never given room it would not have.
 * A local copy because of that one fallback: the fixture's `interAny` throws on a 500 run the table lacks.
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

/** The scene ChartView draws for the preview (`compact`, varga D1 from the lagna) at edge `s`: its `sceneBase`. */
function previewScene(chart: ChartResult, style: Style, dpr: number, signLabels: boolean, s: number, tokens?: ChartTokenSet): ReturnType<typeof buildScene> {
  const set = tokens ?? chartTokenSet(chart, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, null)
  if (!set) throw new Error('D1 not computed')
  const nm = VARGA_IAST.D1
  const centre = style === 'north' ? null : { key: chartKey('D1', 'lagna', D), iast: nm.iast, deva: style === 'south' ? nm.deva : null, ...centreLagna(set, style, 'lagna', 'en', 'latin') }
  // a fit is judged with no focus, as ChartView's fit scene is; a focus dims and washes, it never moves a token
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
/** The e2e chart (test/e2e INPUT): its East D1 at DPR 1 is not whole at 202 or 204 (U2 probe: `(Ma) (Sa)` chipped). */
const E2E: ChartInput = { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }
/** CHART1 of the design (DESIGN §9). */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
const calc = mergeCalcSettings({})
const e2e = computeChart(E2E, calc)

/** 240 seeded births and the two named charts. */
function charts(): { name: string; chart: ChartResult }[] {
  const r = rng(20261210)
  const out = [
    { name: 'e2e', chart: e2e },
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

describe('intake Live preview: every graha drawn whole (ChartView onFit, the preview ladder)', () => {
  it('the ladder: DESIGN §5’s XS 204 first, up to the side column’s whole width, few rungs', () => {
    expect(PREVIEW_EDGES[0]).toBe(204)
    expect(sizeClass(PREVIEW_EDGES[0]!).k).toBe('XS')
    for (let i = 1; i < PREVIEW_EDGES.length; i++) expect(PREVIEW_EDGES[i]!).toBeGreaterThan(PREVIEW_EDGES[i - 1]!)
    // the side column holds 399 px of content (440 less its border, 20 + 14 px padding and its 6 px gutter): the last
    // rung is that less the drawing's 1 px pad each side
    expect(PREVIEW_SIDE_EDGE).toBe(399 - 2)
    expect(PREVIEW_EDGES.at(-1)).toBe(PREVIEW_SIDE_EDGE)
    // each rung is one synchronous re-render in a layout effect: far under React's 50 nested updates
    expect(PREVIEW_EDGES.length).toBeLessThanOrEqual(12)
    expect(nextPreviewRung(0, true)).toBe(0)
    expect(nextPreviewRung(0, false)).toBe(1)
    expect(nextPreviewRung(PREVIEW_EDGES.length - 1, false)).toBe(PREVIEW_EDGES.length - 1)
  })

  it('the last rung holds any load: the lagna and nine grahas in any one sign, every style, DPR 1 and 2, sign labels off and on', () => {
    const LORD = ['', 'Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
    const RET = new Set(['Ma', 'Me', 'Ju', 'Ve', 'Sa'])
    const base = chartTokenSet(e2e, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, null)!
    const last = PREVIEW_EDGES.at(-1)!
    const bad: string[] = []
    let n = 0
    for (let sign = 1; sign <= 12; sign++) {
      const lord = LORD[sign] as ChartTokenSet['lagnaLord']
      const set: ChartTokenSet = {
        ...base,
        lagnaSign: sign,
        lagnaLord: lord,
        tokens: base.tokens.map((t, k) => ({ ...t, sign, deg: 1 + 2.5 * k, retro: RET.has(t.id), combust: t.id === 'Me' || t.id === 'Ve', arrow: t.id === 'Ju' ? 'up' : t.id === 'Ma' ? 'down' : null, ll: t.id === lord })),
      }
      expect(set.tokens.map((t) => t.sign).every((x) => x === sign)).toBe(true)
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          for (const lab of style === 'north' ? [false] : [false, true]) {
            n++
            const sc = previewScene(e2e, style, dpr, lab, last, set)
            if (!drawsWhole(sc.audit) || verifyScene(sc.audit).length) bad.push(`${style} sign ${sign} DPR ${dpr} labels ${lab}: ${verifyScene(sc.audit).join('; ')}`)
          }
        }
      }
    }
    expect(n).toBe(12 * (1 + 2 + 2) * 2)
    expect(bad).toEqual([])
  })

  it('242 charts × 3 styles × DPR 1, 2 × sign labels off, on: each settles on its first whole rung, 204 when whole there', { timeout: 120_000 }, () => {
    const bad: string[] = []
    const grown = new Map<string, string[]>()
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
              if (w === undefined) memo.set(s, (w = drawsWhole(previewScene(chart, style, dpr, lab, s).audit)))
              return w
            }
            const e = previewEdge(whole)
            const tag = `${name} ${style} DPR ${dpr}${lab ? ' labels' : ''}`
            if (!whole(e)) bad.push(`${tag}: not whole at any rung (${verifyScene(previewScene(chart, style, dpr, lab, e).audit)[0] ?? ''})`)
            else if (PREVIEW_EDGES.slice(0, PREVIEW_EDGES.indexOf(e)).some(whole)) bad.push(`${tag}: drawn at ${e}, whole at a rung below it`)
            if (e !== PREVIEW_EDGES[0]) grown.set(`${e}`, [...(grown.get(`${e}`) ?? []), tag])
            if (name === 'e2e' && style === 'east' && dpr === 1 && !lab) e2eEast1 = `${whole(PREVIEW_EDGES[0]!)} → ${e}`
          }
        }
      }
    }
    expect(cases).toBe(242 * 12)
    expect(bad, 'charts the preview would draw with a chip, a protected token without room or crowded type').toEqual([])
    // the property bites: the QA's case is not whole at 204, and is grown to a rung where it is
    expect(e2eEast1).toMatch(/^false → (?!204$)\d+$/)
    expect(grown.size).toBeGreaterThan(0)
  })
})

describe('intake Live preview: what an unknown birth time opens (rulings W8, W16)', () => {
  /** A birth date at CHENNAI with the time unknown (the engine computes it at its working moment, UT-4). */
  const unknownOn = (year: number, month: number, day: number): ChartResult =>
    computeChart({ name: 'u', dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place: CHENNAI, timeMode: 'zone', timeKnown: false }, calc)

  it('a known time states every value', () => {
    expect(previewOpen(e2e)).toEqual({ lagna: 'known', d9: 'known', tithi: 'known', dasha: 'known' })
  })

  it('each row reads its own engine key: marked where it is listed, its sign alone where it is not', () => {
    const at = (indeterminate: string[]): ReturnType<typeof previewOpen> => previewOpen({ input: { ...E2E, timeKnown: false }, indeterminate })
    expect(at(['dashas.vimshottari', 'lagna', 'panchanga.tithi', 'vargas.D9.As', 'vargas.D9.As.sign'])).toEqual({ lagna: 'varies', d9: 'varies', tithi: 'varies', dasha: 'depends' })
    // the D9 row states a sign: the whole-position key alone (a part or degree change) does not open it
    expect(at(['vargas.D9.As']).d9).toBe('held')
    expect(at([])).toEqual({ lagna: 'held', d9: 'held', tithi: 'held', dasha: 'depends' })
  })

  it('the engine lists the keys the preview reads (no misspelt key leaves a row unmarked)', () => {
    // CHART1's date, the e2e unknown-time state (test/e2e new-chart): at Chennai the elongation runs from 341.02° at
    // 00:00 IST to 351.98° at 24:00 IST (pyswisseph, worked independently of the engine: tithi index 28.42 → 29.33),
    // so the tithi changes over the day; the Lagna and its D9 sign always do (unknown-time UT-7.2 "always flagged").
    const aug = unknownOn(1987, 8, 23)
    expect(previewOpen(aug)).toEqual({ lagna: 'varies', d9: 'varies', tithi: 'varies', dasha: 'depends' })
    // 1987-01-11 at Chennai: tithi index 11.08 at 00:00 IST and 11.98 at 24:00 IST (pyswisseph, as above): Śukla
    // Dvādaśī all day, so the tithi row states it, unmarked (W8: never marked where it cannot vary)
    const jan = unknownOn(1987, 1, 11)
    expect(previewOpen(jan)).toEqual({ lagna: 'varies', d9: 'varies', tithi: 'held', dasha: 'depends' })
    expect(jan.panchanga.tithi.index).toBe(11)
  })
})
