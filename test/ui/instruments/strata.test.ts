/**
 * The Varga Strata (T1-04; docs/spec/redesign/IN-strata.md; INSTRUMENTS-PORT §6.1 S9 unit tests). Every chart is the
 * engine's own (computeChart on test/fixtures/instrument-states.json's reference, second-chart, polar and unknown-time
 * inputs, and the reference under other Viṃśopaka settings); every expected value is the engine's, formatted.
 *
 * - Geometry, at the nominal 1440 and 1280 bodies (S = 874, 714) and the measured ones (S = 865, 705) under every
 *   scheme and under `exaltMtOwnFull` (viśva 0): Σ widths = S, w_j = S·weight_j/20, each step = h·viśva_j/20 ± 0.25 px,
 *   the fill's area / (S·h) = score/20 ± 1e-4, the level line at h·score/20 ± 0.25 px, columns = the engine's
 *   contributions; the checks pass; the scene and its state pass the kit's audit.
 * - T-EQ with the Matrix's model (`matrixRows`): every exaltation and debilitation arrow it draws for a scored graha whose
 *   sign holds is drawn (the lord columns' too, beside the engine's lord), in its direction, on the row's line inside
 *   its step or standing on a lower one, and named in its cell; an open column's inside its band; the arrow the birth
 *   day decides (13 September 1954, Mercury) grey over its dotted rule; the node rows' same-sign rings.
 * - The marks' line: at h = 52 every mark of a viśva ≥ 5 column stands 6.5 px over the base (Latin); a Devanagari lord's
 *   ink keeps 1 px or more clear of the base's ink and of the step edge's.
 * - The label rule (a sign shows iff its measured width + 4 ≤ w_j; at 1280 every Latin Ṣoḍaśavarga sign shows; a
 *   Devanagari one too wide for its column is left to the cell's name and counted, `labelsLeft`); header keys ≥ 1 px
 *   apart, a leader only for a key packed off its column, from under the key to its column's true centre ± 0.25 px;
 *   every cell's pointer target 24 × 24 px or more, none overlapping.
 * - The Numerals setting: the spoken list, the cells' names, the titles and the rule line in its digits, the varga keys
 *   (`D9`) as written.
 * - S09-A1: the score column and the row name are T1-04's as amended (`band k of 4`, the grade words, the band range).
 * - Unknown birth time before VA2 (R-K, R19): a listed score prints `undetermined` with no level line (and the grade
 *   plain where the grade is not listed), a listed column draws no step and a full-height dotted band (with its marks
 *   where its sign holds), an unlisted column its known step (also a part-only key, 1980-03-15; under the horā rule too
 *   with Parāśara's D2); no noon score or viśva anywhere.
 * - T-FAIL: weights summing to 19.5, points ≠ score, and a noon value under an unknown time each fail.
 * - MORPH: at p ∈ {0, .25, .5, .75, 1} the strip stays a partition, leaving columns shrink monotonically to 0,
 *   entering ones grow from 0, and p = 0 and p = 1 are the cold layouts of the two schemes.
 * - Keys; the drawing mounted in MeasuredMount; the card (title row, rule line, spoken list, Withheld); the inspector.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, DisplaySettings, PlanetId, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import type { JyotishApi } from '@shared/api'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { firstFailure } from '../../../src/renderer/src/instruments/kit/checks'
import { KIT_CLASS, type Box, type Mark, type Pt, type Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { labelModeOf, pointAbbr, signName } from '../../../src/renderer/src/model/names'
import { gradeBand, gradeBandsTitle, matrixRows, pointWord, truncFixed, VIMSHOPAKA_SCHEMES } from '../../../src/renderer/src/model/vargaView'
import { moveCell, strataKeys } from '../../../src/renderer/src/instruments/strata/keys'
import {
  ARROW_OPEN_REACH,
  ARROW_REACH,
  checkPoints,
  checkWeights,
  cellName,
  drawingName,
  G,
  geoOf,
  glyphLine,
  gradingTag,
  keyLeader,
  layoutStrata,
  LORD_REACH,
  markLine,
  marksWords,
  morphColumns,
  morphFrame,
  morphGeo,
  polygonArea,
  rowName,
  spokenLines,
  strataData,
  strataState,
  type MarkReach,
  type StrataData,
  type StrataGeo,
} from '../../../src/renderer/src/instruments/strata/layout'

type El = ReactElement
const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>

const SCHEMES = VIMSHOPAKA_SCHEMES.map((s) => s.id)
/**
 * The card bodies at 1440 × 900 and 1280 × 800 (IN-strata §1): T1-04's, of a canvas with no scroll bar (S = 874 and
 * 714), and the app's, the canvas's 9 px scroll bar taken (S = 865 and 705; the e2e measures 1057 at 1440).
 */
const BODY = { '1440': { w: 1066, h: 607 }, '1280': { w: 906, h: 607 }, '1440 measured': { w: 1057, h: 607 }, '1280 measured': { w: 897, h: 607 } } as const
const WIDTHS = Object.entries(BODY)

const charts = {} as Record<'ref' | 'second' | 'polar' | 'unknown' | 'nodes' | 'santhanam' | 'horaSpecial' | 'exalt' | 'march1980' | 'march1980Hora' | 'march1980HoraKashinatha' | 'march1980HoraSuprajarama' | 'mercury1954', ChartResult>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const s = mergeCalcSettings({})
  charts.ref = computeChart(states.reference!.input, s)
  charts.second = computeChart(states.secondChart!.input, s)
  charts.polar = computeChart(states.polar!.input, s)
  charts.unknown = computeChart(states.unknownTime!.input, s)
  charts.nodes = computeChart(states.reference!.input, mergeCalcSettings({ vargas: { vimshopaka: { includeNodes: true } } }))
  charts.santhanam = computeChart(states.reference!.input, mergeCalcSettings({ vargas: { vimshopaka: { grading: 'santhanam8' } } }))
  charts.horaSpecial = computeChart(states.unknownTime!.input, mergeCalcSettings({ vargas: { vimshopaka: { horaSpecial: true } } }))
  // vargas §7.2's other dignity mode: debilitation scores viśva 0, so a debilitated column has no step to hold its arrow
  charts.exalt = computeChart(states.reference!.input, mergeCalcSettings({ vargas: { vimshopaka: { dignityMode: 'exaltMtOwnFull' } } }))
  // the e2e's unknown-time day: Saturn moves into a part of the same varga sign in D2, D10 and D24 (a part-only key)
  const u = states.unknownTime!.input
  const march = { ...u, dateTime: { ...u.dateTime, year: 1980, month: 3, day: 15 } }
  charts.march1980 = computeChart(march, s)
  // the horā rule on that day: Parāśara's D2 (the default) and two methods whose D2 sign is not the horā's
  charts.march1980Hora = computeChart(march, mergeCalcSettings({ vargas: { vimshopaka: { horaSpecial: true } } }))
  charts.march1980HoraKashinatha = computeChart(march, mergeCalcSettings({ vargas: { d2: { method: 'kashinatha' }, vimshopaka: { horaSpecial: true } } }))
  charts.march1980HoraSuprajarama = computeChart(march, mergeCalcSettings({ vargas: { d2: { method: 'suprajarama' }, vimshopaka: { horaSpecial: true } } }))
  // 13 September 1954 at Chennai, time unknown: Mercury in Virgo all day, exalted at noon, crossing into its
  // mūlatrikoṇa degrees within the day (the D1 dignity key listed, not its sign): the Matrix's dotted arrow
  charts.mercury1954 = computeChart({ ...u, dateTime: { ...u.dateTime, year: 1954, month: 9, day: 13 } }, s)
})

const display = (script: 'en' | 'hi' = 'en', numerals: 'latin' | 'devanagari' = 'latin'): DisplaySettings => ({
  ...DEFAULT_DISPLAY_SETTINGS,
  labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script },
  format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals },
})
const data = (c: ChartResult, scheme: VimshopakaScheme, script: 'en' | 'hi' = 'en', numerals: 'latin' | 'devanagari' = 'latin'): StrataData =>
  strataData(c, scheme, display(script, numerals), labelModeOf(display(script)))
const geo = (s: Scene): StrataGeo => {
  const g = geoOf(s)
  expect(g, 'the scene carries its geometry').toBeDefined()
  return g!
}

type PathMark = Extract<Mark, { t: 'path' }>
type RectMark = Extract<Mark, { t: 'rect' }>
const paths = (s: Scene, cls: string): PathMark[] => s.static.filter((m): m is PathMark => m.t === 'path' && m.cls === cls)
const rects = (s: Scene, cls: string, layer: 'static' | 'dynamic' = 'static'): RectMark[] => s[layer].filter((m): m is RectMark => m.t === 'rect' && m.cls === cls)
const textOf = (s: Scene, id: string): string | undefined => s.text.find((t) => t.id === id)?.text
/** A grade word as drawn: its first line (`gr-Ju`) and any it wraps onto (`gr-Ju-1`), joined. */
const gradeOf = (s: Scene, p: string): string =>
  s.text
    .filter((t) => new RegExp(`^gr-${p}(-\\d+)?$`).test(t.id))
    .map((t) => t.text)
    .join(' ')
/** A row's fill pieces: the skyline polygons between its band top and base. */
const fillOf = (s: Scene, r: { yTop: number; yBase: number }): (readonly Pt[])[] =>
  paths(s, 'st-f')
    .flatMap((m) => m.pieces)
    .filter((pts) => pts.every(([, y]) => y >= r.yTop - 1e-9 && y <= r.yBase + 1e-9))
/** The y of the horizontal top a skyline draws over [x0, x1], or null where none does. */
function stepTop(pieces: readonly (readonly Pt[])[], x0: number, x1: number): number | null {
  for (const pts of pieces)
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i]!, pts[i + 1]!]
      if (Math.abs(a[0] - x0) < 1e-6 && Math.abs(b[0] - x1) < 1e-6 && a[1] === b[1]) return a[1]
    }
  return null
}
const scoreWordsOf = (d: StrataData, row: StrataData['rows'][number]): { word: string } => {
  const b = gradeBand(d.grading, row.grade)
  const words: Readonly<Record<string, string>> = { notAuspicious: 'Not auspicious', someGood: 'Some good effects', mediocre: 'Middling', whollyFavourable: 'Wholly favourable' }
  expect(b, `${row.graha}: a band of the grading`).not.toBeNull()
  return { word: words[row.grade] ?? row.grade }
}
const overlapArea = (a: Box, b: Box): number => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
const audited = (s: Scene): void => {
  const a = auditScene(s)
  expect(auditPasses(a), a.problems.join('; ')).toBe(true)
}

// ---------------------------------------------------------------------------------------------- geometry

describe('Varga Strata: geometry (T-ANG of a partition)', () => {
  it.each(WIDTHS)('%s: Σ widths = S, w_j = S·weight/20, steps, area = score and the level line, under every scheme', (_, box) => {
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const)
      for (const scheme of SCHEMES) {
        const c = charts[name]
        const d = data(c, scheme)
        expect(firstFailure(d.checks), `${name} ${scheme}: the checks pass`).toBeNull()
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        expect(g.S).toBe(box.w - 192)
        expect(g.cols.reduce((a, x) => a + x.w, 0)).toBeCloseTo(g.S, 9)
        const table = c.vargas.vimshopaka[scheme]
        for (const row of d.rows) {
          const e = table[row.graha]!
          expect(g.cols).toHaveLength(e.contributions.length)
          const r = g.rows.find((x) => x.graha === row.graha)!
          const fill = fillOf(s, r)
          e.contributions.forEach((con, j) => {
            const col = g.cols[j]!
            expect(col.varga).toBe(con.varga)
            expect(Math.abs(col.w - (g.S * con.weight) / 20)).toBeLessThanOrEqual(1e-9)
            const top = stepTop(fill, col.x, col.x + col.w)
            expect(top, `${row.graha} ${con.varga}: a step`).not.toBeNull()
            expect(Math.abs(r.yBase - top! - (g.h * con.vishwa) / 20)).toBeLessThanOrEqual(0.25)
          })
          const area = fill.reduce((a, p) => a + polygonArea(p), 0)
          expect(Math.abs(area / (g.S * g.h) - e.score / 20), `${name} ${scheme} ${row.graha}: area = score`).toBeLessThanOrEqual(1e-4)
          const lvl = paths(s, 'st-lvl').filter((m) => m.data?.graha === row.graha)
          expect(lvl).toHaveLength(1)
          for (const p of lvl[0]!.pieces) for (const [, y] of p) expect(Math.abs(r.yBase - y - (g.h * e.score) / 20)).toBeLessThanOrEqual(0.25)
          expect(textOf(s, `sc-${row.graha}`)).toBe(truncFixed(e.score, 2))
        }
      }
  })

  it('fits seven strata at h = 52 with the node rows at 540 and 556, and nine (includeNodes) at the largest ½ px that fits', () => {
    const seven = geo(layoutStrata(data(charts.ref, 'shodasavarga'), BODY['1440'], measure))
    expect([seven.h, seven.gap, seven.pitch]).toEqual([52, 6, 72])
    expect(seven.glyphs.map((x) => x.y)).toEqual([540, 556])
    const nine = geo(layoutStrata(data(charts.nodes, 'shodasavarga'), BODY['1440'], measure))
    expect(nine.rows).toHaveLength(9)
    expect(nine.glyphs).toHaveLength(0)
    expect(nine.gap).toBe(G.gapMin)
    expect(nine.h * 2).toBe(Math.floor(nine.h * 2))
    const bottom = (h: number): number => G.top0 + 9 * (G.labH + h + G.gapMin)
    expect(bottom(nine.h)).toBeLessThanOrEqual(BODY['1440'].h)
    expect(bottom(nine.h + 0.5)).toBeGreaterThan(BODY['1440'].h)
  })

  it.each(WIDTHS)('%s: the scene and its states pass the audit (no overlap, clip, crossing or small text), Latin and Devanagari', (_, box) => {
    for (const name of ['ref', 'second', 'polar', 'unknown', 'nodes', 'santhanam', 'exalt', 'march1980', 'mercury1954'] as const)
      for (const scheme of SCHEMES)
        for (const script of ['en', 'hi'] as const) {
          const d = data(charts[name], scheme, script)
          const s = layoutStrata(d, box, measure)
          audited(s)
          const p = d.rows[0]!.graha
          const q = d.rows[d.rows.length - 1]!.graha
          audited(strataState(s, d, { focus: p, linked: q, hoverCol: d.columns[0]!.varga }, measure))
          audited(strataState(s, d, { focus: null, linked: null, hoverCol: null }, measure))
        }
  })

  it('marks the focus row with the accent wash and a 2 px edge, a hovered row and column with the hover grey', () => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const st = strataState(s, d, { focus: 'Ju', linked: 'Sa', hoverCol: 'D9' }, measure)
    const g = geo(st)
    const ju = g.rows.find((r) => r.graha === 'Ju')!
    const sa = g.rows.find((r) => r.graha === 'Sa')!
    expect(rects(st, 'st-wash', 'dynamic').map((m) => [m.y, m.h])).toEqual([[ju.yLab, ju.yBase - ju.yLab]])
    expect(rects(st, 'st-sel', 'dynamic').map((m) => [m.x, m.w, m.y])).toEqual([[0, G.selW, ju.yLab]])
    expect(rects(st, 'st-hov', 'dynamic').map((m) => m.y)).toEqual([sa.yLab])
    const d9 = g.cols.find((c) => c.varga === 'D9')!
    expect(rects(st, 'st-colh', 'dynamic').map((m) => [m.x, m.w])).toEqual([[d9.x, d9.w]])
    expect(st.text.find((t) => t.id === 'rk-Ju')!.cls).toBe('st-rk st-rk-on')
    expect(st.text.find((t) => t.id === 'rk-Sa')!.cls).toBe('st-rk')
  })
})

// ---------------------------------------------------------------------------------------------- labels, keys, hits

describe('Varga Strata: labels, header keys and pointer targets', () => {
  it.each(WIDTHS)('%s: a sign label shows iff its measured width + 4 ≤ w_j (the label rule), Latin and Devanagari', (_, box) => {
    for (const scheme of SCHEMES)
      for (const script of ['en', 'hi'] as const) {
        const d = data(charts.ref, scheme, script)
        const s = layoutStrata(d, box, measure)
        const g = geo(s)
        for (const row of d.rows)
          row.cells.forEach((c, j) => {
            const fits = measure(c.ab, 10, 500) + 4 <= g.cols[j]!.w + 1e-9
            expect(textOf(s, `lab-${row.graha}-${c.varga}`) !== undefined, `${scheme} ${script} ${row.graha} ${c.varga}`).toBe(fits)
          })
      }
  })

  it.each([
    ['1280', 17.85],
    ['1280 measured', 17.625],
  ] as const)('at the %s body every Latin Ṣoḍaśavarga sign shows in the %s px column', (body, least) => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY[body], measure)
    expect(Math.min(...geo(s).cols.map((c) => c.w))).toBeCloseTo(least, 9)
    expect(s.text.filter((t) => t.id.startsWith('lab-'))).toHaveLength(d.rows.length * 16)
    expect(s.text.filter((t) => t.id.startsWith('gl-'))).toHaveLength(d.glyphs.length * 16)
  })

  it.each(WIDTHS)('%s: an unscored graha’s sign wears the Matrix’s same-sign ring (Rāhu’s D24 and D45 in Pisces, Ketu’s D30 in Virgo)', (_, box) => {
    const c = charts.ref
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, box, measure)
    const ringed = rects(s, 'st-ol').map((m) => `${m.data?.graha} ${m.data?.varga}`)
    const want: string[] = []
    for (const g of d.glyphs) {
      const d1 = c.vargas.charts.D1!.positions[g.graha]!.sign
      for (const col of d.columns) {
        const sign = c.vargas.charts[col.varga]!.positions[g.graha]!.sign
        const t = s.text.find((x) => x.id === `gl-${g.graha}-${col.varga}`)
        if (col.varga !== 'D1' && sign === d1 && t) want.push(`${g.graha} ${col.varga}`)
        if (t) expect(t.data?.same, `${g.graha} ${col.varga}`).toBe(col.varga !== 'D1' && sign === d1 ? 1 : 0)
      }
    }
    expect(ringed.filter((x) => /^(Ra|Ke) /.test(x)).sort()).toEqual(want.sort())
    expect(want).toEqual(expect.arrayContaining(['Ra D24', 'Ra D45', 'Ke D30']))
  })

  /**
   * The header keys and their leaders (IN-strata §2): keys ≥ 1 px apart; a leader iff a key stands off its column (its
   * centre `Δ` from the column's true centre with |Δ| ≥ max(1.5, w/2)), a slant from 2 px under the key to the true
   * centre ± 0.25 px at y 32.5, its two ends `Δ` apart in x, ending 2 px or more clear of the ink of a same-sign ring on
   * the first label band. Returns how many keys had leaders.
   */
  const keysAndLeaders = (s: Scene, what: string): number => {
    const g = geo(s)
    const keys = s.text.filter((t) => t.id.startsWith('hk-')).sort((a, b) => a.box.x0 - b.box.x0)
    expect(keys, what).toHaveLength(g.cols.length)
    for (let i = 1; i < keys.length; i++) expect(keys[i]!.box.x0 - keys[i - 1]!.box.x1, what).toBeGreaterThanOrEqual(1)
    const leaders = paths(s, KIT_CLASS.leader)
    const ringInk = g.rows[0]!.yLab + G.labC - G.labH / 2 - 0.5
    let moved = 0
    for (const k of keys) {
      const c = g.cols.find((x) => x.varga === k.data?.varga)!
      const at = (k.box.x0 + k.box.x1) / 2
      const off = Math.abs(at - c.cx) >= Math.max(1.5, c.w / 2)
      const l = leaders.filter((m) => Math.abs(m.pieces[0]![0]![0] - at) <= 1e-9 && Math.abs(m.pieces[0]![0]![1] - (k.box.y1 + 2)) <= 1e-9)
      expect(l, `${what} ${c.varga}: a leader iff off its column (Δ ${(at - c.cx).toFixed(2)}, w ${c.w.toFixed(2)})`).toHaveLength(off ? 1 : 0)
      if (!off) continue
      moved++
      const [[x0], [x1, y1]] = l[0]!.pieces[0]! as [Pt, Pt]
      expect(Math.abs(x1 - c.cx), `${c.varga}: to its column's true centre`).toBeLessThanOrEqual(0.25)
      expect(y1).toBe(32.5)
      expect(x0 - x1).toBeCloseTo(at - c.cx, 9)
      expect(ringInk - y1, 'clear of a ring on the first label band').toBeGreaterThanOrEqual(2)
    }
    expect(leaders, what).toHaveLength(moved)
    return moved
  }

  it.each(WIDTHS)('%s: header keys stand ≥ 1 px apart, a leader only for a key packed off its column, to its true centre', (_, box) => {
    for (const scheme of SCHEMES) keysAndLeaders(layoutStrata(data(charts.ref, scheme), box, measure), `${scheme}`)
  })

  it('a key packed off its column (a 600 px body) gets its slant, from under the key to its column’s true centre', () => {
    let moved = 0
    for (const scheme of SCHEMES) moved += keysAndLeaders(layoutStrata(data(charts.ref, scheme), { w: 600, h: 607 }, measure), `600 ${scheme}`)
    expect(moved, 'some key is packed off its column at 600').toBeGreaterThan(0)
    // the rule itself: within half the column (or 1.5 px) no leader; past it, one
    const col = { varga: 'D9' as const, x: 100, w: 20, cx: 110 }
    const box = { x0: 0, y0: 6, x1: 10, y1: 18 }
    expect(keyLeader(col, 119.9, box)).toBeNull()
    expect(keyLeader(col, 120, box)).toEqual([
      [120, 20],
      [110, 32.5],
    ])
    expect(keyLeader({ ...col, w: 2, cx: 101 }, 102.4, box)).toBeNull()
    expect(keyLeader({ ...col, w: 2, cx: 101 }, 102.5, box)).not.toBeNull()
  })

  it.each(WIDTHS)('%s: every cell has a pointer target of 24 × 24 px or more, none overlapping another', (_, box) => {
    for (const name of ['ref', 'nodes'] as const)
      for (const scheme of SCHEMES) {
        const d = data(charts[name], scheme)
        const s = layoutStrata(d, box, measure)
        expect(s.hit).toHaveLength(d.rows.length * d.columns.length)
        for (const h of s.hit) {
          expect(h.box.x1 - h.box.x0, h.key).toBeGreaterThanOrEqual(24 - 1e-9)
          expect(h.box.y1 - h.box.y0, h.key).toBeGreaterThanOrEqual(24 - 1e-9)
        }
        for (let i = 0; i < s.hit.length; i++) for (let j = i + 1; j < s.hit.length; j++) expect(overlapArea(s.hit[i]!.box, s.hit[j]!.box), `${s.hit[i]!.key} / ${s.hit[j]!.key}`).toBeLessThanOrEqual(1e-9)
      }
  })

  it('names each cell and the drawing as T1-04 words them', () => {
    const d = data(charts.ref, 'shodasavarga')
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    const d9 = ju.cells.find((c) => c.varga === 'D9')!
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!.contributions.find((c) => c.varga === 'D9')!
    expect(cellName(ju, d9)).toMatch(new RegExp(`^Jupiter in D9: ${d9.name}(, same sign as D1)?(, (exalted|debilitated))?, viśva ${e.vishwa} of 20, weight ${e.weight}, ${truncFixed(e.points, 3).replace('.', '\\.')} points$`))
    expect(drawingName(d)).toBe('Varga Strata, Ṣoḍaśavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    expect(s.hit.find((h) => h.key === 'Ju:D9')!.label).toBe(cellName(ju, d9))
  })

  it.each(WIDTHS)('%s: a sign its column cannot hold is counted (`labelsLeft`) and named in its cell; none in Latin, some in Devanagari', (w, box) => {
    let hi = 0
    for (const scheme of SCHEMES)
      for (const script of ['en', 'hi'] as const) {
        const d = data(charts.ref, scheme, script)
        const s = layoutStrata(d, box, measure)
        let left = 0
        for (const row of d.rows)
          for (const c of row.cells) {
            if (textOf(s, `lab-${row.graha}-${c.varga}`) !== undefined) continue
            left++
            expect(s.hit.find((h) => h.key === `${row.graha}:${c.varga}`)!.label, `${row.graha} ${c.varga}`).toContain(`${row.word} in ${c.varga}: ${c.name}`)
          }
        for (const g of d.glyphs)
          for (const c of g.cells) {
            if (c.sign === null || textOf(s, `gl-${g.graha}-${c.varga}`) !== undefined) continue
            left++
            expect(glyphLine(d, g)).toContain(`${c.varga} ${c.name}`)
          }
        expect(s.counts.labelsLeft ?? 0, `${scheme} ${script}`).toBe(left)
        if (script === 'en' && scheme === 'shodasavarga') expect(left, `${w}: every Latin sign shows`).toBe(0)
        if (script === 'hi') hi += left
      }
    if (w.startsWith('1280')) expect(hi, 'some Devanagari sign too wide for its column at 1280').toBeGreaterThan(0)
  })

  it('the Numerals setting: the spoken list, the cells’ names and the titles in its digits, the varga keys as written', () => {
    const d = data(charts.ref, 'shodasavarga', 'en', 'devanagari')
    const s = layoutStrata(d, BODY['1440'], measure)
    const latin = (x: string): string[] => x.replace(/\bD\d+\b/g, '').match(/[0-9]/g) ?? []
    const lines = spokenLines(d)
    for (const l of lines) expect(latin(l), l).toEqual([])
    expect(lines[0]).toContain('१६ vargas')
    expect(lines[0]).toContain('D1 weight ३.५')
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    expect(lines).toContain(d.figs(rowName(d, ju)))
    expect(d.figs(rowName(d, ju))).toBe('Jupiter: ९.८२, Some good effects, band २ of ४ (५ to under १०)')
    for (const h of s.hit) {
      expect(latin(h.label), h.label).toEqual([])
      expect(h.label).toMatch(/ in D\d+: /)
    }
    for (const t of s.text.filter((x) => x.title)) expect(latin(t.title!), t.id).toEqual([])
    expect(s.text.find((t) => t.id === 'hk-D9')!.title).toBe('D9 Navāṃśa, weight ३')
    expect(s.text.find((t) => t.id === 'hk-D9')!.text).toBe('D9')
    expect(textOf(s, 'sc-Ju')).toBe('९.८२')
    expect(textOf(s, 'ax-20')).toBe('२०')
    // the checks' words
    for (const c of d.checks) expect(latin(d.figs(c.text)), c.text).toEqual([])
  })

  it('tags the row and glyph keys with their language under the Devanagari script', () => {
    const d = data(charts.ref, 'shodasavarga', 'hi')
    const st = strataState(layoutStrata(d, BODY['1440'], measure), d, { focus: null, linked: null, hoverCol: null }, measure)
    const keys = st.text.filter((t) => /^(rk|gk)-/.test(t.id))
    expect(keys).toHaveLength(d.rows.length + d.glyphs.length)
    for (const t of keys) expect(t.lang, t.id).toBe('sa-Deva')
    for (const t of st.text.filter((x) => /^(lab|gl|lord)-/.test(x.id))) expect(t.lang, t.id).toBe('sa-Deva')
    const en = data(charts.ref, 'shodasavarga')
    const se = strataState(layoutStrata(en, BODY['1440'], measure), en, { focus: null, linked: null, hoverCol: null }, measure)
    for (const t of se.text.filter((x) => /^(rk|gk)-/.test(x.id))) expect(t.lang, t.id).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------------------------- T-EQ with the Matrix

/** A scene's dignity arrows, the open ones (`st-ar st-arv`) too. */
const arrowsOf = (s: Scene): PathMark[] => s.static.filter((m): m is PathMark => m.t === 'path' && /^st-ar( |$)/.test(m.cls))
/** The columns that show the lord (IN-strata §3): the D2 under Parāśara's method, the D30. */
const lordColumn = (c: ChartResult, v: string): boolean => v === 'D30' || (v === 'D2' && c.vargas.charts.D2?.method === 'parashara')

interface MarkAt {
  graha: string
  varga: string
  /** The mark's em centre and its reach (ink up and down, box half height). */
  cy: number
  reach: MarkReach
}
interface Teq {
  arrows: number
  lords: number
  left: number
  standing: number
  marks: MarkAt[]
  s: Scene
  d: StrataData
}

/**
 * T-EQ of one chart at one body (IN-strata §3), in Latin or Devanagari: for each scored graha whose sign holds, the
 * Matrix's arrow (matrixRows) and, in a lord column, the engine's lord, each drawn where its column holds it (the lord
 * first, the arrow beside it, inside w − 4) and else counted (`marksLeft`); each on its line inside its step (an open
 * column's: its band) or standing on the step, both marks of a column alike; each named in its cell.
 */
function teq(c: ChartResult, box: { w: number; h: number }, script: 'en' | 'hi' = 'en'): Teq {
  const d = data(c, 'shodasavarga', script)
  const s = layoutStrata(d, box, measure)
  const g = geo(s)
  const lordReach = script === 'hi' ? LORD_REACH.deva : LORD_REACH.latin
  const aw = 2 * (G.arrowW + G.arrowStroke / 2)
  const matrix = new Map(matrixRows(c, display(script)).map((r) => [r.point, r]))
  const wantArrows: string[] = []
  const wantLords: string[] = []
  let left = 0
  for (const row of d.rows) {
    const mr = matrix.get(row.graha)!
    row.cells.forEach((cell, j) => {
      const mc = mr.cells.find((x) => x.varga === cell.varga)!
      const what = `${row.graha} ${cell.varga}`
      // the facts: the Matrix's arrow and the engine's lord, where the sign holds (none where it does not)
      const arrow = cell.signOpen ? null : mc.arrow
      const lord = lordColumn(c, cell.varga) && !cell.signOpen ? c.vargas.charts[cell.varga]!.positions[row.graha]!.lord! : null
      expect(cell.marks.arrow, what).toBe(arrow)
      expect(cell.marks.arrowOpen, what).toBe(arrow !== null && mc.arrowVaries)
      expect(cell.marks.lord, what).toEqual(lord ? { text: pointAbbr(lord, display(script)), word: pointWord(lord) } : null)
      const hit = s.hit.find((h) => h.key === `${row.graha}:${cell.varga}`)!
      expect(hit.label, `${what}: its marks named`).toContain(marksWords(cell.marks))
      if (lord) expect(hit.label).toContain(`, lord ${pointWord(lord)}`)
      if (arrow) expect(hit.label).toContain(arrow === 'up' ? ', exalted' : ', debilitated')
      // the room: the column less its 2 px pads
      const room = g.cols[j]!.w - 2 * G.labPad + 1e-9
      const lw = lord ? measure(pointAbbr(lord, display(script)), 10, 600) : 0
      const lordShown = lord !== null && lw <= room
      const arrowShown = arrow !== null && (lordShown ? lw + G.markGap : 0) + aw <= room
      if (lordShown) wantLords.push(`${row.graha} ${cell.varga} ${pointAbbr(lord, display(script))}`)
      if (arrowShown) wantArrows.push(`${row.graha} ${cell.varga} ${arrow}`)
      left += (lord && !lordShown ? 1 : 0) + (arrow && !arrowShown ? 1 : 0)
    })
  }
  const drawn = arrowsOf(s)
  const lordTexts = s.text.filter((t) => t.id.startsWith('lord-'))
  expect(drawn.map((m) => `${m.data?.graha} ${m.data?.varga} ${m.data?.dir}`).sort()).toEqual(wantArrows.sort())
  expect(lordTexts.map((t) => `${t.data?.graha} ${t.data?.varga} ${t.text}`).sort()).toEqual(wantLords.sort())
  expect(s.counts.arrows ?? 0).toBe(wantArrows.length)
  expect(s.counts.lords ?? 0).toBe(wantLords.length)
  expect(s.counts.marksLeft ?? 0).toBe(left)
  // where each stands
  const marks: MarkAt[] = [
    ...drawn.map((m) => {
      const ys = m.pieces.flat().map(([, y]) => y)
      // the ink: the round caps reach half the stroke past the path's ends
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      const open = m.cls.includes('st-arv')
      if (open) expect(m.title, 'an open arrow is titled').toMatch(/birth time/)
      if (open) {
        // its dotted rule 1 px under its ink
        const y = cy + G.arrowHalf + G.ulRule + G.baseW / 2
        expect(s.static.some((l) => l.t === 'line' && l.cls === 'st-ul' && Math.abs(l.p0[1] - y) <= 1e-9 && l.p0[0] < m.pieces[1]![1]![0] && l.p1[0] > m.pieces[1]![1]![0])).toBe(true)
      }
      return { graha: String(m.data?.graha), varga: String(m.data?.varga), cy, reach: open ? ARROW_OPEN_REACH : ARROW_REACH }
    }),
    ...lordTexts.map((t) => {
      expect(t.lang).toBe(script === 'hi' ? 'sa-Deva' : undefined)
      return { graha: String(t.data?.graha), varga: String(t.data?.varga), cy: (t.box.y0 + t.box.y1) / 2, reach: lordReach }
    }),
  ]
  let standing = 0
  const inside = new Map<string, boolean>()
  for (const m of marks) {
    const row = d.rows.find((r) => r.graha === m.graha)!
    const cell = row.cells.find((x) => x.varga === m.varga)!
    const r = g.rows.find((x) => x.graha === m.graha)!
    const top = cell.open ? r.yTop : r.yBase - (g.h * cell.vishwa) / 20
    const inkTop = m.cy - m.reach.up
    const what = `${m.graha} ${m.varga}`
    const on = Math.abs(top - G.edgeW / 2 - G.lvlClear - (m.cy + Math.max(m.reach.down, m.reach.half))) <= 1e-9
    const within = Math.abs(m.cy - (r.yBase - markLine(m.reach))) <= 1e-9 && inkTop >= top + G.edgeW / 2 - 1e-9
    expect(on || within, `${what}: on its line inside its step, or standing on it`).toBe(true)
    // the ink keeps 1 px or more clear of the base's ink
    expect(r.yBase - G.baseW / 2 - (m.cy + m.reach.down), `${what}: clear of the base`).toBeGreaterThanOrEqual(G.baseClear - 1e-9)
    const k = `${m.graha} ${m.varga}`
    if (inside.has(k)) expect(inside.get(k), `${what}: both marks of a column alike`).toBe(within)
    inside.set(k, within)
    if (on && !within) standing++
  }
  return { arrows: wantArrows.length, lords: wantLords.length, left, standing, marks, s, d }
}

describe('Varga Strata: the Matrix’s arrows and the lords (T-EQ)', () => {
  it.each(WIDTHS)('%s: every arrow the Matrix draws and every lord, for a scored graha, drawn beside each other on the row’s line or standing on the step', (_, box) => {
    let standing = 0
    let arrows = 0
    let lords = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const) {
      const t = teq(charts[name], box)
      expect(t.left, `${name}: every Latin mark fits its column`).toBe(0)
      standing += t.standing
      arrows += t.arrows
      lords += t.lords
    }
    expect(arrows, 'some arrow').toBeGreaterThan(0)
    expect(lords, 'some lord').toBeGreaterThan(0)
    expect(standing, 'some mark stands on a step too low to hold it (exaltMtOwnFull’s viśva 0)').toBeGreaterThan(0)
  })

  it('a lord column’s arrow stands beside its lord, 2 px after it (the D2 and the D30 too)', () => {
    let pairs = 0
    for (const name of ['ref', 'second', 'polar', 'nodes', 'exalt'] as const) {
      const { s } = teq(charts[name], BODY['1440'])
      for (const a of arrowsOf(s)) {
        const l = s.text.find((t) => t.id === `lord-${a.data?.graha}-${a.data?.varga}`)
        if (!l) continue
        pairs++
        const ax0 = Math.min(...a.pieces.flat().map(([x]) => x)) - G.arrowStroke / 2
        expect(ax0 - l.box.x1, `${a.data?.graha} ${a.data?.varga}`).toBeCloseTo(G.markGap, 9)
      }
    }
    expect(pairs, 'some lord column holds an arrow').toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: under an unknown time, the marks where the sign holds, an open column’s inside its band, an open arrow dotted', (_, box) => {
    let openMarks = 0
    let openArrows = 0
    for (const name of ['unknown', 'march1980', 'march1980Hora', 'march1980HoraKashinatha', 'horaSpecial', 'mercury1954'] as const) {
      const t = teq(charts[name], box)
      for (const m of t.marks) if (t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!.open) openMarks++
      openArrows += arrowsOf(t.s).filter((m) => m.cls === 'st-ar st-arv').length
    }
    expect(openMarks, 'an open column whose sign holds keeps its marks').toBeGreaterThan(0)
    expect(openArrows, 'some arrow the birth day decides').toBeGreaterThan(0)
  })

  it('at h = 52 every Latin mark of a viśva ≥ 5 column stands on the row’s line, 6.5 px over the base', () => {
    let n = 0
    for (const name of ['ref', 'second', 'polar', 'exalt'] as const) {
      const t = teq(charts[name], BODY['1440'])
      const g = geo(t.s)
      expect(g.h).toBe(52)
      for (const m of t.marks) {
        const cell = t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!
        if (cell.vishwa < 5) continue
        n++
        expect(g.rows.find((r) => r.graha === m.graha)!.yBase - m.cy, `${name} ${m.graha} ${m.varga}`).toBeCloseTo(G.markC, 9)
      }
    }
    expect(n).toBeGreaterThan(0)
  })

  it.each(WIDTHS)('%s: a Devanagari lord’s ink keeps 1 px or more clear of the base’s ink and of its step edge’s', (_, box) => {
    let lords = 0
    for (const name of ['ref', 'second', 'polar', 'exalt'] as const) {
      const t = teq(charts[name], box, 'hi')
      const g = geo(t.s)
      for (const m of t.marks) {
        if (m.reach !== LORD_REACH.deva) continue
        lords++
        const cell = t.d.rows.find((r) => r.graha === m.graha)!.cells.find((x) => x.varga === m.varga)!
        const r = g.rows.find((x) => x.graha === m.graha)!
        const top = r.yBase - (g.h * cell.vishwa) / 20
        const what = `${name} ${m.graha} ${m.varga}`
        expect(r.yBase - G.baseW / 2 - (m.cy + m.reach.down), what).toBeGreaterThanOrEqual(1 - 1e-9)
        // under the edge's ink (inside) or over it (standing), 1 px or more either way
        const under = m.cy - m.reach.up - (top + G.edgeW / 2)
        const over = top - G.edgeW / 2 - (m.cy + m.reach.down)
        expect(Math.max(under, over), what).toBeGreaterThanOrEqual(1 - 1e-9)
      }
    }
    expect(lords).toBeGreaterThan(0)
  })

  it('under exaltMtOwnFull every debilitated column scores 0 and keeps its down arrow', () => {
    const c = charts.exalt
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const zero = d.rows.flatMap((r) => r.cells.filter((x) => x.vishwa === 0 && x.marks.arrow !== null).map((x) => ({ r, x })))
    expect(zero.length).toBeGreaterThan(0)
    for (const { r, x } of zero) {
      expect(x.marks.arrow).toBe('down')
      expect(arrowsOf(s).some((m) => m.data?.graha === r.graha && m.data?.varga === x.varga && m.data?.dir === 'down'), `${r.graha} ${x.varga}`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------------------------- S09-A1

describe('Varga Strata: the score column and row name (S09-A1)', () => {
  it('S09-A1: every row reads score, grade word and `band k of 4` with the band range of gradeBandsTitle(bphs4)', () => {
    const d = data(charts.ref, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const words = ['Not auspicious', 'Some good effects', 'Middling', 'Wholly favourable']
    const title = gradeBandsTitle('bphs4')
    for (const row of d.rows) {
      const e = charts.ref.vargas.vimshopaka.shodasavarga[row.graha]!
      const b = gradeBand('bphs4', e.grade)!
      expect(b.n).toBe(4)
      expect(title).toContain(b.range)
      expect(textOf(s, `sc-${row.graha}`)).toBe(truncFixed(e.score, 2))
      expect(textOf(s, `bd-${row.graha}`)).toBe(`band ${b.k} of 4`)
      expect(gradeOf(s, row.graha)).toBe(words[b.k - 1])
      expect(rowName(d, row)).toBe(`${row.word}: ${truncFixed(e.score, 2)}, ${words[b.k - 1]}, band ${b.k} of 4 (${b.range})`)
      for (const id of ['sc', 'bd', 'gr']) expect(s.text.find((t) => t.id === `${id}-${row.graha}`)!.title).toBe(title)
    }
  })

  it('S09-A1: Jupiter on the reference chart reads the engine’s 9.825 as “Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)”', () => {
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!
    expect(e.score).toBeCloseTo(9.825, 12)
    const d = data(charts.ref, 'shodasavarga')
    expect(rowName(d, d.rows.find((r) => r.graha === 'Ju')!)).toBe('Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)')
  })

  it('reads the Santhanam grading’s eight bands under santhanam8', () => {
    const d = data(charts.santhanam, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    for (const row of d.rows) {
      const b = gradeBand('santhanam8', row.grade)!
      expect(b.n).toBe(8)
      expect(textOf(s, `bd-${row.graha}`)).toBe(`band ${b.k} of 8`)
    }
  })

  it('speaks the drawing and set, one row name per scored graha, every sign of the unscored grahas, and the checks', () => {
    const c = charts.ref
    const d = data(c, 'shodasavarga')
    const lines = spokenLines(d)
    expect(lines[0]).toMatch(/^Varga Strata, Ṣoḍaśavarga: 16 vargas, .+, of 20\. Columns: D1 weight /)
    expect(lines.slice(1, 1 + d.rows.length)).toEqual(d.rows.map((r) => rowName(d, r)))
    // the engine's signs, each varga of the set, in the label mode; the D1 sign's notes as the ring says them
    const lm = labelModeOf(display())
    const nodeLine = (g: PlanetId, word: string): string => {
      const d1 = c.vargas.charts.D1!.positions[g]!.sign
      const signs = d.columns.map(({ varga }) => {
        const sign = c.vargas.charts[varga]!.positions[g]!.sign
        return `${varga} ${signName(sign, lm)}${varga !== 'D1' && sign === d1 ? ' (same sign as D1)' : ''}`
      })
      return `${word}, not scored in the Ṣoḍaśavarga: ${signs.join(', ')}`
    }
    expect(lines.slice(1 + d.rows.length, -1)).toEqual(d.glyphs.map((g) => nodeLine(g.graha, g.word)))
    expect(lines[1 + d.rows.length]).toContain(`: D1 ${signName(11, lm)}, D2 `)
    expect(lines[1 + d.rows.length]).toContain(`D24 ${signName(11, lm)} (same sign as D1)`)
    expect(lines[2 + d.rows.length]).toContain(`D30 ${signName(5, lm)} (same sign as D1)`)
    expect(lines[lines.length - 1]).toMatch(/^Checks: /)
  })

  it('speaks a node sign the birth time decides with its varies note', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const open = d.glyphs.flatMap((g) => g.cells.filter((x) => x.signOpen || x.outlineOpen).map((x) => ({ g, x })))
    for (const { g, x } of open) {
      const line = glyphLine(d, g)
      if (x.signOpen) expect(line).toMatch(new RegExp(`${x.varga} ${x.name} \\([^)]*sign varies with birth time\\)`))
      if (x.outlineOpen) expect(line).toMatch(new RegExp(`${x.varga} ${x.name} \\(whether it is the D1 sign varies with birth time`))
    }
  })

  it('titles the grading tag by the grading shown: the BPHS band edges, or only the boundary handling of Santhanam’s bands', () => {
    expect(gradingTag('bphs4')).toEqual({ text: 'grading BPHS 7.26–27', title: 'Band edges 5, 10 and 15 are an app convention (vargas section 7.3)' })
    expect(gradingTag('santhanam8')).toEqual({
      text: 'grading Santhanam',
      title: 'Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling is an app convention (vargas section 7.3)',
    })
  })
})

// ---------------------------------------------------------------------------------------------- unknown birth time

/**
 * Whether the engine's keys leave a column's viśva open (IN-strata §4), restated from the keys: the sign-only key
 * `vargas.<K>.<P>.sign` (or, from an engine that lists none, `vargas.<K>.<P>`), D1's `vargas.D1.<P>`, the dignity key,
 * or under `horaSpecial` with a D2 method other than Parāśara's the D2 part key (under Parāśara's the D2 sign is the
 * horā, so a sign that holds holds it). A part key alone opens nothing else.
 */
function openByKeys(chart: ChartResult, varga: string, p: string): boolean {
  const vr = new Set(chart.indeterminate ?? [])
  const signKeyed = [...vr].some((k) => /^vargas\.D\d+\.[A-Za-z]+\.sign$/.test(k))
  const sign = varga === 'D1' ? vr.has(`vargas.D1.${p}`) : vr.has(signKeyed ? `vargas.${varga}.${p}.sign` : `vargas.${varga}.${p}`)
  const hora = chart.settings.vargas.vimshopaka.horaSpecial && chart.vargas.charts.D2?.method !== 'parashara'
  return sign || vr.has(`vargas.${varga}.${p}.dignity`) || (hora && varga === 'D2' && vr.has(`vargas.D2.${p}`))
}

/** The noon values a scene, its hit names and the spoken list would show for what the engine left open (R-K). */
function noonShown(d: StrataData, chart: ChartResult, s: Scene): string[] {
  const out: string[] = []
  const vr = new Set(chart.indeterminate ?? [])
  const names = s.hit.map((h) => h.label)
  const spoken = spokenLines(d).join('\n')
  for (const row of d.rows) {
    const e = chart.vargas.vimshopaka[d.scheme][row.graha]!
    if (vr.has(`vargas.vimshopaka.${d.scheme}.${row.graha}`)) {
      if (s.text.some((t) => t.id === `sc-${row.graha}`)) out.push(`${row.graha}: a score`)
      if (paths(s, 'st-lvl').some((m) => m.data?.graha === row.graha)) out.push(`${row.graha}: a level line`)
      if (spoken.includes(`${row.word}: ${truncFixed(e.score, 2)}`)) out.push(`${row.graha}: the score spoken`)
    }
    if (vr.has(`vargas.vimshopaka.${d.scheme}.${row.graha}.grade`)) {
      if (s.text.some((t) => new RegExp(`^(gr|bd)-${row.graha}(-\\d+)?$`).test(t.id))) out.push(`${row.graha}: a grade or band`)
      if (spoken.split('\n').some((l) => l.startsWith(`${row.word}:`) && /band \d+ of/.test(l))) out.push(`${row.graha}: the band spoken`)
    }
    for (const c of e.contributions) {
      if (openByKeys(chart, c.varga, row.graha) && names.some((n) => n.startsWith(`${row.word} in ${c.varga}:`) && n.includes(`viśva ${c.vishwa} of 20`))) out.push(`${row.graha} ${c.varga}: a viśva named`)
    }
  }
  return out
}

describe('Varga Strata: unknown birth time before VA2 (R-K, R19)', () => {
  it.each(WIDTHS)('%s: a listed score reads “undetermined”, a listed column is a full dotted band, the rest draw as known', (_, box) => {
    const c = charts.unknown
    const vr = new Set(c.indeterminate ?? [])
    expect(vr.size, 'the fixture lists indeterminate facts').toBeGreaterThan(0)
    let openRows = 0
    let openCells = 0
    let openGrades = 0
    let plainGrades = 0
    for (const scheme of SCHEMES) {
      const d = data(c, scheme)
      expect(d.unknown).toBe(true)
      const s = layoutStrata(d, box, measure)
      const g = geo(s)
      for (const row of d.rows) {
        const r = g.rows.find((x) => x.graha === row.graha)!
        const listed = vr.has(`vargas.vimshopaka.${scheme}.${row.graha}`)
        const gradeListed = vr.has(`vargas.vimshopaka.${scheme}.${row.graha}.grade`)
        expect(row.open).toBe(listed)
        expect(row.gradeOpen).toBe(gradeListed)
        if (listed) {
          openRows++
          expect(textOf(s, `und-${row.graha}`)).toBe('undetermined')
          expect(textOf(s, `sc-${row.graha}`)).toBeUndefined()
          expect(paths(s, 'st-lvl').filter((m) => m.data?.graha === row.graha)).toHaveLength(0)
          const head = `${row.word}: undetermined over the birth day (the birth time is unknown)`
          if (gradeListed) {
            openGrades++
            expect(rowName(d, row)).toBe(head)
            expect(gradeOf(s, row.graha)).toBe('')
            expect(textOf(s, `bd-${row.graha}`)).toBeUndefined()
          } else {
            // the grade holds over the day: its word and band stand plain under `undetermined` (W8, W14, R-U)
            plainGrades++
            const b = gradeBand(d.grading, row.grade)!
            expect(gradeOf(s, row.graha)).toBe(scoreWordsOf(d, row).word)
            expect(textOf(s, `bd-${row.graha}`)).toBe(`band ${b.k} of ${b.n}`)
            expect(rowName(d, row)).toBe(`${head}, ${scoreWordsOf(d, row).word}, band ${b.k} of ${b.n} (${b.range})`)
            const und = s.text.find((t) => t.id === `und-${row.graha}`)!
            const lines = s.text.filter((t) => new RegExp(`^(gr|bd)-${row.graha}(-\\d+)?$`).test(t.id)).sort((x, y) => x.y - y.y)
            expect(lines[0]!.y - und.y).toBeCloseTo(G.linePitch, 9)
            expect(lines.every((t) => t.cls === 'st-gr' || t.cls === 'st-bd')).toBe(true)
            // centred on the stratum's middle
            const mid = (und.box.y0 + lines[lines.length - 1]!.box.y1) / 2
            expect(Math.abs(mid - (r.yTop + g.h / 2))).toBeLessThanOrEqual(0.5)
          }
        } else expect(textOf(s, `sc-${row.graha}`)).toBe(truncFixed(row.score, 2))
        const fill = fillOf(s, r)
        const bands = rects(s, 'st-cau').filter((m) => m.y === r.yTop)
        row.cells.forEach((cell, j) => {
          const col = g.cols[j]!
          expect(cell.open, `${scheme} ${row.graha} ${cell.varga}`).toBe(openByKeys(c, cell.varga, row.graha))
          const top = stepTop(fill, col.x, col.x + col.w)
          if (cell.open) {
            openCells++
            expect(top, `${row.graha} ${cell.varga}: no step`).toBeNull()
            expect(bands.some((m) => Math.abs(m.x - col.x) < 1e-9 && Math.abs(m.w - col.w) < 1e-9 && m.h === g.h)).toBe(true)
            expect(cellName(row, cell)).toContain('viśva undetermined over the birth day')
          } else {
            expect(top).not.toBeNull()
            expect(Math.abs(r.yBase - top! - (g.h * cell.vishwa) / 20)).toBeLessThanOrEqual(0.25)
          }
        })
      }
      expect(noonShown(d, c, s)).toEqual([])
    }
    expect(openRows, 'the fixture leaves some score open').toBeGreaterThan(0)
    expect(openCells, 'and some column').toBeGreaterThan(0)
    expect(openGrades, 'some grade open with its score').toBeGreaterThan(0)
    expect(plainGrades, 'and some grade fixed under an open score').toBeGreaterThan(0)
  })

  it('15 March 1980 at Chennai, time unknown: Saturn’s part-only keys in D2, D10 and D24 leave its known steps drawn', () => {
    const c = charts.march1980
    const vr = new Set(c.indeterminate ?? [])
    for (const v of ['D2', 'D10', 'D24']) {
      expect(vr.has(`vargas.${v}.Sa`), `${v}: the part key`).toBe(true)
      expect(vr.has(`vargas.${v}.Sa.sign`), `${v}: no sign key`).toBe(false)
      expect(vr.has(`vargas.${v}.Sa.dignity`), `${v}: no dignity key`).toBe(false)
    }
    for (const box of [BODY['1440'], BODY['1440 measured']]) {
      const d = data(c, 'shodasavarga')
      const s = layoutStrata(d, box, measure)
      const g = geo(s)
      const sa = d.rows.find((r) => r.graha === 'Sa')!
      const r = g.rows.find((x) => x.graha === 'Sa')!
      const fill = fillOf(s, r)
      for (const v of ['D2', 'D10', 'D24']) {
        const j = sa.cells.findIndex((x) => x.varga === v)
        const cell = sa.cells[j]!
        expect(cell.open, v).toBe(false)
        const col = g.cols[j]!
        const top = stepTop(fill, col.x, col.x + col.w)
        expect(top, `${v}: its known step`).not.toBeNull()
        expect(Math.abs(r.yBase - top! - (g.h * cell.vishwa) / 20)).toBeLessThanOrEqual(0.25)
      }
      for (const row of d.rows) for (const cell of row.cells) expect(cell.open, `${row.graha} ${cell.varga}`).toBe(openByKeys(c, cell.varga, row.graha))
      expect(noonShown(d, c, s)).toEqual([])
    }
  })

  it('under horaSpecial with Parāśara’s D2, the D2 sign is the horā: Saturn’s part-only D2 key leaves its known step drawn', () => {
    const c = charts.march1980Hora
    const vr = new Set(c.indeterminate ?? [])
    expect(c.settings.vargas.vimshopaka.horaSpecial).toBe(true)
    expect(c.vargas.charts.D2!.method).toBe('parashara')
    // the Sun's horā is drawn in Leo, the Moon's in Cancer (docs/spec/vargas.md, the D2 row: BPHS ch. 6 vv. 5–6): every
    // D2 sign is one of the two, so the sign names the horā
    for (const p of PLANET_IDS) expect([3, 4], p).toContain(c.vargas.charts.D2!.positions[p]!.sign)
    expect(vr.has('vargas.D2.Sa'), 'the part key').toBe(true)
    expect(vr.has('vargas.D2.Sa.sign'), 'no sign key').toBe(false)
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const g = geo(s)
    const sa = d.rows.find((r) => r.graha === 'Sa')!
    const j = sa.cells.findIndex((x) => x.varga === 'D2')
    expect(sa.cells[j]!.open).toBe(false)
    const r = g.rows.find((x) => x.graha === 'Sa')!
    const top = stepTop(fillOf(s, r), g.cols[j]!.x, g.cols[j]!.x + g.cols[j]!.w)
    expect(top, 'its known step').not.toBeNull()
    expect(Math.abs(r.yBase - top! - (g.h * sa.cells[j]!.vishwa) / 20)).toBeLessThanOrEqual(0.25)
    for (const ch of [c, charts.horaSpecial]) {
      const dd = data(ch, 'shodasavarga')
      for (const row of dd.rows) for (const cell of row.cells) expect(cell.open, `${row.graha} ${cell.varga}`).toBe(openByKeys(ch, cell.varga, row.graha))
      expect(noonShown(dd, ch, layoutStrata(dd, BODY['1440'], measure))).toEqual([])
    }
  })

  it.each(['kashinatha', 'suprajarama'] as const)('under horaSpecial with the %s D2, a D2 part the birth time decides opens the D2 column', (method) => {
    const c = method === 'kashinatha' ? charts.march1980HoraKashinatha : charts.march1980HoraSuprajarama
    expect(c.vargas.charts.D2!.method).toBe(method)
    const vr = new Set(c.indeterminate ?? [])
    const d = data(c, 'shodasavarga')
    for (const row of d.rows) {
      const d2 = row.cells.find((x) => x.varga === 'D2')!
      expect(d2.open, row.graha).toBe(d2.signOpen || vr.has(`vargas.D2.${row.graha}.dignity`) || vr.has(`vargas.D2.${row.graha}`))
      for (const cell of row.cells) expect(cell.open, `${row.graha} ${cell.varga}`).toBe(openByKeys(c, cell.varga, row.graha))
    }
    // Saturn crosses the Virgo–Leo boundary that day: under Kāśīnātha's D2 its D2 sign changes with it (the sign key
    // opens the column); under Suprajārāma's both halves are Gemini, so the part key alone opens it, the keys not
    // telling a boundary from a horā's 15° point
    const sa = d.rows.find((r) => r.graha === 'Sa')!.cells.find((x) => x.varga === 'D2')!
    expect(vr.has('vargas.D2.Sa'), 'the part key').toBe(true)
    expect(sa.signOpen).toBe(method === 'kashinatha')
    expect(sa.open).toBe(true)
    expect(noonShown(d, c, layoutStrata(d, BODY['1440'], measure))).toEqual([])
  })

  it('a column opened by its dignity alone keeps its sign’s marks: 15 March 1980, the D30 lords', () => {
    const c = charts.march1980
    const vr = new Set(c.indeterminate ?? [])
    const d = data(c, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    let kept = 0
    for (const row of d.rows) {
      const cell = row.cells.find((x) => x.varga === 'D30')!
      if (!(cell.open && !cell.signOpen)) continue
      expect(vr.has(`vargas.D30.${row.graha}.dignity`), `${row.graha}: opened by its dignity`).toBe(true)
      const lord = c.vargas.charts.D30!.positions[row.graha]!.lord!
      expect(cell.marks.lord?.word, row.graha).toBe(pointWord(lord))
      expect(textOf(s, `lord-${row.graha}-D30`), row.graha).toBe(pointAbbr(lord, display()))
      expect(s.hit.find((h) => h.key === `${row.graha}:D30`)!.label).toContain(`, lord ${pointWord(lord)}, viśva undetermined over the birth day`)
      kept++
    }
    expect(kept, 'some D30 opened by its dignity alone').toBeGreaterThan(0)
  })

  it('T-FAIL: a strata that ignored the open keys would show noon values, and the guard says so', () => {
    const c = charts.unknown
    const d = data(c, 'shodasavarga')
    const noon: StrataData = { ...d, rows: d.rows.map((r) => ({ ...r, open: false, cells: r.cells.map((x) => ({ ...x, open: false })) })) }
    const s = layoutStrata(noon, BODY['1440'], measure)
    expect(noonShown(noon, c, s).length).toBeGreaterThan(0)
  })

  it('draws a varying sign grey over a dotted rule, titled; a varying D1 comparison as a dotted outline', () => {
    const d = data(charts.unknown, 'shodasavarga')
    const s = layoutStrata(d, BODY['1440'], measure)
    const varying = d.rows.flatMap((r) => r.cells.filter((c) => c.signOpen).map((c) => ({ r, c })))
    expect(varying.length).toBeGreaterThan(0)
    for (const { r, c } of varying) {
      const t = s.text.find((x) => x.id === `lab-${r.graha}-${c.varga}`)
      if (!t) continue
      expect(t.cls).toBe('st-lab st-vary')
      expect(t.title).toMatch(/birth time/)
    }
    const lines = s.static.filter((m) => m.t === 'line' && m.cls === 'st-ul')
    expect(lines.length).toBeGreaterThan(0)
    for (const m of rects(s, 'st-ol st-olv')) expect(m.title).toMatch(/birth time/)
  })
})

// ---------------------------------------------------------------------------------------------- checks (T-FAIL)

describe('Varga Strata: the checks fail closed (T-FAIL)', () => {
  it('weights summing to 19.5 fail the Viṃśopaka check; columns that differ between grahas fail it too', () => {
    const cols = [
      { varga: 'D1' as const, weight: 6 },
      { varga: 'D2' as const, weight: 2 },
      { varga: 'D3' as const, weight: 4 },
      { varga: 'D9' as const, weight: 5 },
      { varga: 'D12' as const, weight: 2 },
      { varga: 'D30' as const, weight: 0.5 },
    ]
    const bad = checkWeights([{ word: 'Jupiter', columns: cols }], 'Ṣaḍvarga')
    expect(bad.ok).toBe(false)
    const good = cols.map((x) => (x.varga === 'D30' ? { ...x, weight: 1 } : x))
    expect(checkWeights([{ word: 'Jupiter', columns: good }], 'Ṣaḍvarga').ok).toBe(true)
    const other = checkWeights(
      [
        { word: 'Jupiter', columns: good },
        { word: 'Saturn', columns: [...good].reverse() },
      ],
      'Ṣaḍvarga',
    )
    expect(other.ok).toBe(false)
    expect(other.withheldText).toMatch(/^Saturn's columns \(.+\) differ from Jupiter's$/)
    expect(bad.withheldText).toMatch(/19\.5/)
  })

  it('points that do not sum to the score fail the Points check, with both numbers', () => {
    const c = checkPoints([{ word: 'Jupiter', score: 9.825, points: [9.875] }])
    expect(c.ok).toBe(false)
    expect(c.withheldText).toBe("Jupiter's points sum to 9.875000, its score is 9.825000")
    expect(checkPoints([{ word: 'Jupiter', score: 9.825, points: [5, 4.825] }]).ok).toBe(true)
  })

  it('a corrupted engine result withholds the drawing: a weight off by ½, a point off the score', () => {
    const weight = structuredClone(charts.ref)
    weight.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.weight -= 0.5
    expect(firstFailure(data(weight, 'shodasavarga').checks)?.name).toBe('Viṃśopaka')
    const points = structuredClone(charts.ref)
    points.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    expect(firstFailure(data(points, 'shodasavarga').checks)?.name).toBe('Points')
  })
})

// ---------------------------------------------------------------------------------------------- MORPH

describe('Varga Strata: the scheme MORPH', () => {
  const P = [0, 0.25, 0.5, 0.75, 1]
  it.each(WIDTHS)('%s: the strip stays a partition; leaving columns shrink to 0, entering ones grow from 0', (_, box) => {
    for (const a of SCHEMES)
      for (const b of SCHEMES) {
        if (a === b) continue
        const da = data(charts.ref, a)
        const db = data(charts.ref, b)
        const g = geo(layoutStrata(da, box, measure))
        const cols = morphColumns(da.columns, db.columns)
        expect(cols.filter((c) => c.kind !== 'enter').map((c) => c.varga)).toEqual(da.columns.map((c) => c.varga))
        expect(cols.filter((c) => c.kind !== 'leave').map((c) => c.varga)).toEqual(db.columns.map((c) => c.varga))
        const frames = P.map((p) => morphGeo(cols, p, g.x0, g.S))
        for (const f of frames) expect(Math.abs(f.reduce((s, c) => s + c.w, 0) - g.S)).toBeLessThanOrEqual(0.5)
        cols.forEach((c, j) => {
          const ws = frames.map((f) => f[j]!.w)
          if (c.kind === 'leave') {
            for (let i = 1; i < ws.length; i++) expect(ws[i]!).toBeLessThanOrEqual(ws[i - 1]! + 1e-9)
            expect(ws[ws.length - 1]).toBe(0)
          }
          if (c.kind === 'enter') {
            expect(ws[0]).toBe(0)
            for (let i = 1; i < ws.length; i++) expect(ws[i]!).toBeGreaterThanOrEqual(ws[i - 1]! - 1e-9)
          }
        })
      }
  })

  it.each(WIDTHS)('%s: p = 0 is the cold layout of the scheme left and p = 1 of the scheme reached (fills and level lines)', (_, box) => {
    const fills = (marks: readonly Mark[]): (readonly Pt[])[] => marks.filter((m): m is PathMark => m.t === 'path' && m.cls === 'st-f').flatMap((m) => m.pieces)
    const levels = (marks: readonly Mark[]): number[] =>
      marks
        .filter((m) => m.cls === 'st-lvl')
        .map((m) => (m.t === 'line' ? m.p0[1] : m.t === 'path' ? m.pieces[0]![0]![1] : NaN))
        .sort((x, y) => x - y)
    const same = (x: readonly (readonly Pt[])[], y: readonly (readonly Pt[])[]): void => {
      expect(x.length).toBe(y.length)
      x.forEach((pts, i) => {
        expect(pts.length).toBe(y[i]!.length)
        pts.forEach(([px, py], k) => {
          expect(px).toBeCloseTo(y[i]![k]![0], 6)
          expect(py).toBeCloseTo(y[i]![k]![1], 6)
        })
      })
    }
    for (const name of ['ref', 'unknown'] as const)
      for (const a of SCHEMES)
        for (const b of SCHEMES) {
          if (a === b) continue
          const da = data(charts[name], a)
          const db = data(charts[name], b)
          const sa = layoutStrata(da, box, measure)
          const sb = layoutStrata(db, box, measure)
          const base = strataState(sa, da, { focus: 'Ju', linked: null, hoverCol: null }, measure)
          const cols = morphColumns(da.columns, db.columns)
          const f0 = morphFrame(base, da, db, cols, 0)
          const f1 = morphFrame(base, da, db, cols, 1)
          same(fills(f0.marks ?? []), fills(sa.static))
          same(fills(f1.marks ?? []), fills(sb.static))
          const l1 = levels(f1.marks ?? [])
          const lb = levels(sb.static)
          expect(l1).toHaveLength(lb.length)
          l1.forEach((y, i) => expect(Math.abs(y - lb[i]!)).toBeLessThanOrEqual(0.25))
          expect(f1.replaces).toEqual(['static', 'dynamic', 'text'])
          // the focus row's wash and edge stay through the frames; the row keys, names and axis labels do not move
          expect((f1.marks ?? []).filter((m) => m.cls === 'st-wash' || m.cls === 'st-sel')).toHaveLength(2)
          expect((f1.texts ?? []).every((t) => /^(ax|rk|rn|gk|gn)-/.test(t.id))).toBe(true)
        }
  })
})

// ---------------------------------------------------------------------------------------------- keys

describe('Varga Strata: element keys', () => {
  it('moves the cell cursor by the arrows, Home and End, clamped at the edges', () => {
    const at = { r: 2, c: 5 }
    expect(moveCell('ArrowLeft', at, 7, 16)).toEqual({ r: 2, c: 4 })
    expect(moveCell('ArrowRight', at, 7, 16)).toEqual({ r: 2, c: 6 })
    expect(moveCell('ArrowUp', at, 7, 16)).toEqual({ r: 1, c: 5 })
    expect(moveCell('ArrowDown', at, 7, 16)).toEqual({ r: 3, c: 5 })
    expect(moveCell('Home', at, 7, 16)).toEqual({ r: 2, c: 0 })
    expect(moveCell('End', at, 7, 16)).toEqual({ r: 2, c: 15 })
    expect(moveCell('ArrowLeft', { r: 0, c: 0 }, 7, 16)).toEqual({ r: 0, c: 0 })
    expect(moveCell('ArrowDown', { r: 6, c: 15 }, 7, 16)).toEqual({ r: 6, c: 15 })
    expect(moveCell('ArrowRight', { r: 6, c: 15 }, 7, 16)).toEqual({ r: 6, c: 15 })
    expect(moveCell('a', at, 7, 16)).toBeNull()
  })

  it('binds Enter to open and Space (ungated) to select', () => {
    const ran: string[] = []
    const keys = strataKeys({ at: { r: 0, c: 0 }, rows: 7, cols: 16, move: (to) => ran.push(`move ${to.r},${to.c}`), open: () => ran.push('open'), select: () => ran.push('select') })
    const run = (k: string): void => keys.find((x) => x.keys.includes(k))!.run()
    run('ArrowRight')
    run('Enter')
    run(' ')
    expect(ran).toEqual(['move 0,1', 'open', 'select'])
    expect(keys.find((x) => x.keys.includes(' '))!.gated).toBe(false)
    expect(keys.find((x) => x.keys.includes('Enter'))!.gated).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------------------------- rendered

interface Tag {
  tag: string
  attrs: Record<string, string>
}
function tags(markup: string, names: string): Tag[] {
  const out: Tag[] = []
  for (const m of markup.matchAll(new RegExp(`<(${names})\\b([^>]*?)/?>`, 'g'))) {
    const attrs: Record<string, string> = {}
    for (const a of m[2]!.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
    out.push({ tag: m[1]!, attrs })
  }
  return out
}

describe('Varga Strata: rendered', () => {
  let MeasuredMount: (p: Record<string, unknown>) => El
  let Strata: (p: Record<string, unknown>) => El
  let StrataSection: (p: Record<string, unknown>) => El
  let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
  beforeAll(async () => {
    // the .tsx components load at run time (the kit tests' pattern: this test project has no JSX library)
    ;({ MeasuredMount } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { MeasuredMount: typeof MeasuredMount })
    ;({ Strata } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/strata/Strata' + '.tsx')) as { Strata: typeof Strata })
    ;({ StrataSection } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/strata/inspector' + '.tsx')) as { StrataSection: typeof StrataSection })
    ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  }, 60_000)
  const SETTINGS = { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }
  const html = (el: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: SETTINGS, children: el }))

  it.each(WIDTHS)('%s: the drawing is the scene at its size, its texts in font longhands, a hit per cell with its name', (_, box) => {
    const d = data(charts.ref, 'shodasavarga')
    const scene = strataState(layoutStrata(d, box, measure), d, { focus: null, linked: null, hoverCol: null }, measure)
    const markup = html(
      createElement(MeasuredMount, {
        id: 'strata',
        label: drawingName(d),
        width: box.w,
        height: box.h,
        layout: (b: { w: number; h: number }) => layoutStrata(d, b, measure),
        state: (base: Scene) => strataState(base, d, { focus: null, linked: null, hoverCol: null }, measure),
      }),
    )
    expect(markup).toContain(`role="group" aria-label="Varga Strata, Ṣoḍaśavarga"`)
    const texts = tags(markup, 'text')
    expect(texts).toHaveLength(scene.text.length)
    texts.forEach((t, i) => {
      expect(t.attrs.style).toBe(`font-size:${scene.text[i]!.size}px;font-weight:${scene.text[i]!.weight}`)
      expect(scene.text[i]!.size).toBeGreaterThanOrEqual(10)
    })
    expect(markup).not.toMatch(/font\s*:/)
    expect(markup).not.toContain('…')
    const hits = tags(markup, 'rect').filter((t) => t.attrs['data-hit'] !== undefined)
    expect(hits.map((h) => h.attrs['data-hit'])).toEqual(scene.hit.map((h) => h.key))
    expect(hits.map((h) => h.attrs['aria-label'])).toEqual(scene.hit.map((h) => h.label))
  })

  it('the card: title, Devanagari gloss, the set control, the rule line and its tags’ titles, the spoken list', () => {
    const d = data(charts.ref, 'shodasavarga')
    const markup = html(createElement(Strata, { chart: charts.ref, tabId: null, onOpen: () => undefined }))
    const text = markup.replace(/<[^>]+>/g, '')
    expect(markup).toContain('data-inst="strata"')
    expect(markup).toContain('data-min-w="929"')
    expect(text).toContain('Varga Strata')
    expect(text).not.toMatch(/Viṃśopaka strata|scheme/)
    expect(markup).toContain('वर्ग')
    expect(markup).toContain('aria-label="Varga set"')
    for (const s of ['Ṣaḍ', 'Sapta', 'Daśa', 'Ṣoḍaśa']) expect(markup).toContain(`>${s}<`)
    expect(text).toContain('Viṃśopaka = sum of weight × viśva / 20 · area = score · vargas sections 7.2–7.3')
    // a tag's name held to its word by a no-break space
    expect(text).toContain('[set\u00A0Ṣoḍaśavarga]')
    expect(text).toContain('[grading BPHS 7.26–27]')
    expect(markup).toContain('title="Ṣoḍaśavarga, 16 vargas"')
    expect(markup).toContain(`title="${gradingTag('bphs4').title}"`)
    for (const line of spokenLines(d)) expect(markup).toContain(`<li>${line.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')}</li>`)
    const san = html(createElement(Strata, { chart: charts.santhanam, tabId: null, onOpen: () => undefined }))
    expect(san.replace(/<[^>]+>/g, '')).toContain('[grading Santhanam]')
    expect(san).toContain(`title="${gradingTag('santhanam8').title}"`)
    expect(san).not.toContain(gradingTag('bphs4').title)
  })

  it('the card under the Numerals setting: the rule line, its tags, the set titles and the checks in its digits', () => {
    const deva = (el: El): string =>
      renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { ...SETTINGS, display: display('en', 'devanagari') }, children: el }))
    const markup = deva(createElement(Strata, { chart: charts.ref, tabId: null, onOpen: () => undefined }))
    const text = markup.replace(/<[^>]+>/g, '')
    expect(text).toContain('Viṃśopaka = sum of weight × viśva / २० · area = score · vargas sections ७.२–७.३')
    expect(text).toContain('[grading BPHS ७.२६–२७]')
    expect(markup).toContain('title="Band edges ५, १० and १५ are an app convention (vargas section ७.३)"')
    expect(markup).toContain('title="Ṣoḍaśavarga, १६ vargas"')
    expect(markup).toContain('title="Ṣaḍvarga, ६ vargas"')
    const d = data(charts.ref, 'shodasavarga', 'en', 'devanagari')
    for (const line of spokenLines(d)) expect(markup).toContain(`<li>${line.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')}</li>`)
    // a withheld card's numbers too
    const bad = structuredClone(charts.ref)
    bad.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    const w = deva(createElement(Strata, { chart: bad, tabId: null, onOpen: () => undefined }))
    expect(w).toContain('Jupiter&#x27;s points sum to ९.८७५०००, its score is ९.८२५०००')
  })

  it('T-FAIL: a corrupted result renders the card withheld, naming the check and its numbers', () => {
    const bad = structuredClone(charts.ref)
    bad.vargas.vimshopaka.shodasavarga.Ju!.contributions[0]!.points += 0.05
    const markup = html(createElement(Strata, { chart: bad, tabId: null, onOpen: () => undefined }))
    expect(markup).toContain('Instrument withheld')
    expect(markup).toContain('Jupiter&#x27;s points sum to')
    expect(markup).not.toContain('class="inst-mount"')
  })

  it('the inspector section: each score, grade and band, then the focus graha’s contributions and points; names and signs tagged', () => {
    const section = (chart: ChartResult, code: string, script: 'en' | 'hi' = 'en'): string =>
      renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { ...SETTINGS, display: display(script) },
          children: createElement(StrataSection, { chart, tabId: 'tab-1', section: 'vargas', selection: { kind: 'graha', code: code as PlanetId }, period: null }),
        }),
      )
    /** A row's value cell (its `<dd>`), by the row's name. */
    const dd = (markup: string, name: string): string => new RegExp(`<dt[^>]*>${name}</dt><dd>(.*?)</dd>`).exec(markup)?.[1] ?? ''
    const markup = section(charts.ref, 'Ju')
    const d = data(charts.ref, 'shodasavarga')
    const e = charts.ref.vargas.vimshopaka.shodasavarga.Ju!
    const ju = d.rows.find((r) => r.graha === 'Ju')!
    expect(markup).toContain(ju.nameLang ? `<dt lang="${ju.nameLang}">${ju.name}</dt>` : `<dt>${ju.name}</dt>`)
    expect(dd(markup, ju.name)).toBe(`<span class="num">${truncFixed(e.score, 2)}</span> Some good effects<span class="num">, band 2 of 4</span>`)
    expect(markup).toContain('aria-label="Jupiter: contributions in the Ṣoḍaśavarga"')
    for (const c of e.contributions) expect(markup).toContain(`viśva ${c.vishwa} × weight ${c.weight} / 20 = ${truncFixed(c.points, 3)}`)
    // the signs in the label mode's language
    const hi = section(charts.ref, 'Ju', 'hi')
    const dh = data(charts.ref, 'shodasavarga', 'hi')
    for (const c of dh.rows.find((r) => r.graha === 'Ju')!.cells) expect(hi).toContain(`<span lang="sa-Deva">${c.name}</span>`)
    // unknown time: undetermined where the score is listed, the grade plain where its own key is not
    const open = section(charts.unknown, 'Mo')
    const du = data(charts.unknown, 'shodasavarga')
    for (const r of du.rows) {
      const cell = dd(open, r.name)
      if (!r.open) continue
      expect(cell).toMatch(/^<span class="vy" title="The birth time is unknown[^"]*">undetermined<\/span>/)
      expect(cell).not.toContain(truncFixed(r.score, 2))
      if (r.gradeOpen) expect(cell).not.toMatch(/band \d/)
      else expect(cell).toContain(`${scoreWordsOf(du, r).word}<span class="num">, band ${gradeBand(du.grading, r.grade)!.k} of 4</span>`)
    }
    expect(du.rows.some((r) => r.open && !r.gradeOpen) && du.rows.some((r) => r.open && r.gradeOpen)).toBe(true)
    expect(open).toContain('viśva undetermined')
  })
})
