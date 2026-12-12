/**
 * The Kakṣyā Field (T1-05; docs/spec/redesign/IN-kakshya.md; INSTRUMENTS-PORT §6.2 S10 unit tests). Every chart is the
 * engine's own (computeChart on test/fixtures/instrument-states.json's reference and unknown-time inputs, the reference
 * under `bphsLiteralText`, and Chennai 1980-03-16 with the time unknown); every expected value is the engine's.
 *
 * - S10-A1 sizes (R-O): the field at F = 484 beside the 1440 grid and F = 384 beside the 1280 one (473 and 373 with a
 *   classic scroll bar's 11 px gutter), Field holding in place at 1440 (fieldScale ≈ 0.84, 0.80) and not at 1280
 *   (≈ 0.44, 0.38), and the opened card at F = 600; the body as tall as its field needs (`fitHeight`), the same field.
 * - At F = 600, 484 and 384: the slot boundaries at `wheelTheta(30s + 3.75k)` within 1e-9°, each mark at its slot's
 *   middle within 0.01°, marks per ring = the BAV row total = `expectedTotals.bav[g]`, Σ = `expectedTotals.sav` (337;
 *   335 under `bphsLiteralText`), 96 slots a ring, SAV bars 34·k·SAV/56 ± 0.25 px, `mean 28.0` (R-I).
 * - The loupe: drawn at every size beside the grid in Latin, its seven sub-bands ≥ 4.5 px where Field holds in place;
 *   M is the rule's (the smallest from 3 at which every neighbouring pair of lords clears; at M − 1 some pair fails),
 *   recorded per script; its angles M·(λ − mid) about the sign's middle within 0.01°; the readout's corners inside the
 *   drawn fan's inner arc and the lords' em boxes between the mark band and the rim, read from the drawn arcs, in Latin
 *   and in Devanagari.
 * - Both orientations and both directions; MORPH radii along r only (angles constant to 1e-9°), a frame's texts the
 *   mode its progress is nearer; T-FAIL; unknown time (R-K: each value undetermined by its own engine key, Śodhana
 *   offered); Śodhana and its words; the hit targets, their names and their oriented boxes; every scene passes the
 *   kit's audit.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { AshtakavargaResult, ChartInput, ChartResult, DisplaySettings, SevenPlanetId } from '@shared/types'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { firstFailure } from '../../../src/renderer/src/instruments/kit/checks'
import { circleTheta, wheelTheta, wrap180, type WheelDirection, type WheelOrientation } from '../../../src/renderer/src/instruments/kit/frames'
import type { Mark, Pt, Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { BAND_MIN, LOUPE_BAND, LOUPE_M_MIN, LOUPE_SUB, NS, R0, RINGS, SLOT, bands, fieldHolds, fieldScale, lordChord, lordWidths, loupeM, pairNeed, slotLon, slotMid, subBands } from '../../../src/renderer/src/instruments/kakshya/geometry'
import { FIT_PROBE_H, HUB_F, cellBox, fitHeight, kxBase, kxGeom, kxState, type KxGeom, type KxInput, type KxState } from '../../../src/renderer/src/instruments/kakshya/layout'
import { SHOD_STEPS, cellName, checksSummary, frameWords, gridReduction, kxData, kxInput, pointsWords, ringSlots, ruleTags, settingWords, shodStepNo, slotsText, spokenLines, stepOfReduction, stepShod, type ShodStep } from '../../../src/renderer/src/instruments/kakshya/model'
import { CALC_SETTING_CATALOGUE } from '../../../src/renderer/src/model/settingsMeta'
import { avMarks } from '../../../src/renderer/src/model/ashtakavarga'
import { hasIastMark } from '../../../src/renderer/src/model/format'
import { testTextWidth } from '../../../src/renderer/src/model/layout'
import { labelModeOf, pointAbbr } from '../../../src/renderer/src/model/names'

const measure = (text: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(text, size, weight)
const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>

/**
 * The card bodies' widths (IN-kakshya §1): 516 and 416 px cards less their 16 px padding a side (the 1 px line is a
 * shadow), the same with a classic scroll bar's 11 px gutter (`bar`), the opened card across the row (940 and 1100 less
 * 32). Each is as tall as its field needs (`fitHeight`, §1); `h` is a body taller than that (the round-4 card's 607).
 */
const BODY = { '1440': { w: 484, h: 607 }, '1280': { w: 384, h: 607 }, bar1440: { w: 473, h: 607 }, bar1280: { w: 373, h: 607 }, opened1280: { w: 908, h: 607 }, opened1440: { w: 1068, h: 607 } } as const
/** The geometry in a body of width w as tall as its field needs (the card's own height, IN-kakshya §1). */
const fitted = (inp: KxInput, w: number): KxGeom => kxGeom(inp, w, fitHeight(kxGeom(inp, w, FIT_PROBE_H, measure)), measure)
const SIZES = [600, 484, 384] as const

const charts = {} as Record<'ref' | 'literal' | 'unknown' | 'chennai1980', ChartResult>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const s = mergeCalcSettings({})
  charts.ref = computeChart(states.reference!.input, s)
  charts.literal = computeChart(states.reference!.input, mergeCalcSettings({ strength: { ashtakavarga: { bavVariant: 'bphsLiteralText' } } }))
  charts.unknown = computeChart(states.unknownTime!.input, s)
  const c80: ChartInput = { ...states.unknownTime!.input, name: 'Chennai 1980, time unknown', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }
  charts.chennai1980 = computeChart(c80, s)
})

const display = (o: { script?: 'en' | 'hi'; orientation?: WheelOrientation; direction?: WheelDirection; glyph?: 'digit' | 'rekha-bindu'; bands?: boolean; numerals?: 'latin' | 'devanagari' } = {}): DisplaySettings => {
  const d = DEFAULT_DISPLAY_SETTINGS
  return {
    ...d,
    labels: { ...d.labels, script: o.script ?? 'en' },
    wheel: { ...d.wheel, ...(o.orientation ? { orientation: o.orientation } : {}), ...(o.direction ? { direction: o.direction } : {}) },
    av: { ...d.av, ...(o.glyph ? { pointGlyph: o.glyph } : {}), ...(o.bands !== undefined ? { savBands: o.bands } : {}) },
    format: { ...d.format, ...(o.numerals ? { numerals: o.numerals } : {}) },
  }
}

const inputOf = (c: ChartResult, d: DisplaySettings = display()): KxInput => kxInput(c, kxData(c.ashtakavarga, c.settings.strength.ashtakavarga.bavVariant), d, labelModeOf(d))
/** A state at rest (p 0 Graha, 1 Field; a MORPH frame is a state at its progress). */
const rest = (focus: SevenPlanetId, o: Partial<KxState> = {}): KxState => ({ p: 0, focus, selected: null, sign: 0, ring: null, step: 'rest', hl: null, ...o })
/** A geometry whose field is F: a body F wide and tall enough for the captions above it. */
const geomAt = (inp: KxInput, F: number): KxGeom => kxGeom(inp, F, F + 200, measure)
const draw = (inp: KxInput, g: KxGeom, st: KxState): { base: Scene; scene: Scene } => {
  const base = kxBase(inp, g, measure)
  return { base, scene: kxState(base, inp, g, st, measure) }
}

type PathMark = Extract<Mark, { t: 'path' }>
type LineMark = Extract<Mark, { t: 'line' }>
const all = (s: Scene): Mark[] => [...s.static, ...s.dynamic]
const paths = (s: Scene, cls: string): PathMark[] => all(s).filter((m): m is PathMark => m.t === 'path' && m.cls === cls)
/** The rings' own paths of a class (the loupe draws its marks in the same classes, tagged `data-loupe`). */
const ringPaths = (s: Scene, cls: string): PathMark[] => paths(s, cls).filter((m) => m.data?.loupe === undefined)
const lines = (s: Scene, cls: string): LineMark[] => all(s).filter((m): m is LineMark => m.t === 'line' && m.cls === cls)
const ang = (g: KxGeom, p: Pt): number => (Math.atan2(p[1] - g.cy, p[0] - g.cx) * 180) / Math.PI
const rad = (g: KxGeom, p: Pt): number => Math.hypot(p[0] - g.cx, p[1] - g.cy)
/** The point at longitude λ and radius r of the field's frame. */
const polarAt = (g: KxGeom, lon: number, r: number): Pt => {
  const t = (circleTheta(g.f, lon) * Math.PI) / 180
  return [g.cx + r * Math.cos(t), g.cy + r * Math.sin(t)]
}
const audited = (s: Scene): void => {
  const a = auditScene(s)
  expect(a.problems, a.problems.join('\n')).toEqual([])
  expect(auditPasses(a)).toBe(true)
}

describe('S10-A1: the sizes beside the shipped grid (R-O)', () => {
  it('S10-A1 F = 484 at 1440 and F = 384 at 1280 (473 and 373 beside a classic scroll bar), the rim inside the body; the opened card at F = 600', () => {
    const inp = inputOf(charts.ref)
    const g1440 = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
    const g1280 = kxGeom(inp, BODY['1280'].w, BODY['1280'].h, measure)
    const bars = [kxGeom(inp, BODY.bar1440.w, BODY.bar1440.h, measure), kxGeom(inp, BODY.bar1280.w, BODY.bar1280.h, measure)]
    expect([g1440.F, g1280.F, ...bars.map((g) => g.F)]).toEqual([484, 384, 473, 373])
    for (const g of [g1440, g1280, ...bars]) {
      expect(g.R.signOut).toBe(g.F / 2 - 0.5)
      expect(g.cx).toBe(g.W / 2)
      expect(g.cy + g.F / 2).toBeLessThanOrEqual(g.H)
    }
    for (const b of [BODY.opened1280, BODY.opened1440]) expect(kxGeom(inp, b.w, b.h, measure).F).toBe(600)
  })

  it('S10-A1 k = (F/2 − band)/266 where the sign band holds its 30 px; Field holds in place at 1440 (fieldScale ≈ 0.84; 0.80 beside a bar) and not at 1280 (≈ 0.44; 0.38)', () => {
    const inp = inputOf(charts.ref)
    const g1440 = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
    const g1280 = kxGeom(inp, BODY['1280'].w, BODY['1280'].h, measure)
    const b1440 = kxGeom(inp, BODY.bar1440.w, BODY.bar1440.h, measure)
    const b1280 = kxGeom(inp, BODY.bar1280.w, BODY.bar1280.h, measure)
    expect(g1440.k).toBeCloseTo((241.5 - BAND_MIN) / 266, 12)
    expect(g1280.k).toBeCloseTo((191.5 - BAND_MIN) / 266, 12)
    expect(b1440.k).toBeCloseTo((236 - BAND_MIN) / 266, 12)
    expect(b1280.k).toBeCloseTo((186 - BAND_MIN) / 266, 12)
    expect([g1440, b1440, g1280, b1280].map((g) => Math.round(fieldScale(g.k) * 100) / 100)).toEqual([0.84, 0.8, 0.44, 0.38])
    expect([g1440.holds, b1440.holds, g1280.holds, b1280.holds]).toEqual([true, true, false, false])
    expect(fieldHolds(kxGeom(inp, BODY.opened1280.w, BODY.opened1280.h, measure).k)).toBe(true)
    // Śodhana from HUB_F: offered at every one of these sizes
    expect([g1440.shod, g1280.shod]).toEqual([g1440.F >= HUB_F, g1280.F >= HUB_F])
  })

  for (const script of ['en', 'hi'] as const)
    it(`S10-A1 the body is as tall as its field needs (${script}): the rim's foot within 1 px of the body's, the same F and centre as in a taller body, the opened card F = 600`, () => {
      const inp = inputOf(charts.ref, display({ script }))
      const said: string[] = []
      for (const [name, b] of Object.entries(BODY)) {
        const tall = kxGeom(inp, b.w, FIT_PROBE_H, measure)
        const h = fitHeight(tall)
        const g = kxGeom(inp, b.w, h, measure)
        expect(g.F).toBe(tall.F)
        expect(g.cy).toBeCloseTo(tall.cy, 6)
        expect(g.cy + g.F / 2).toBeLessThanOrEqual(h)
        expect(h - (g.cy + g.F / 2)).toBeLessThan(1)
        // the round-4 card's 607 px body drew this same field, with the slack below it
        expect(kxGeom(inp, b.w, b.h, measure).F).toBe(g.F)
        said.push(`${name} ${b.w} × ${h} (F ${g.F})`)
      }
      expect(fitted(inp, BODY.opened1280.w).F).toBe(600)
      console.info(`S10-A1 fitted bodies (${script}): ${said.join(', ')}`)
    })
})

describe('the field at F = 600, 484 and 384', () => {
  for (const F of SIZES) {
    it(`F = ${F}: slot boundaries at wheelTheta(30s + 3.75k) within 1e-9°, each mark at its slot's middle within 0.01°`, () => {
      const inp = inputOf(charts.ref, display({ orientation: 'aries-top', direction: 'anticlockwise' }))
      const g = geomAt(inp, F)
      const { scene } = draw(inp, g, rest('Ju', { p: 1 }))
      for (const tk of paths(scene, 'kx-tk').filter((m) => m.data?.ticks === 'out' || m.data?.ticks === 'in')) {
        expect(tk.pieces).toHaveLength(12 * (NS - 1))
        let i = 0
        for (let s = 0; s < 12; s++)
          for (let k = 1; k < NS; k++) {
            const want = wheelTheta(30 * s + SLOT * k, 'aries-top', 'anticlockwise', 0)
            for (const p of tk.pieces[i]!) expect(Math.abs(wrap180(ang(g, p) - want))).toBeLessThan(1e-9)
            i++
          }
      }
      for (const m of ringPaths(scene, 'kx-rk kx-f')) {
        const sl = ringSlots(charts.ref.ashtakavarga, String(m.data?.g) as SevenPlanetId)
        const mids = [...Array(12 * NS).keys()].filter((j) => sl[j]).map((j) => slotMid(Math.floor(j / NS), j % NS))
        expect(m.pieces).toHaveLength(mids.length)
        m.pieces.forEach((pc, i) => {
          for (const p of pc) expect(Math.abs(wrap180(ang(g, p) - wheelTheta(mids[i]!, 'aries-top', 'anticlockwise', 0)))).toBeLessThan(0.01)
        })
      }
      audited(scene)
    })

    it(`F = ${F}: marks per ring = BAV total = expectedTotals.bav[g]; Σ marks = expectedTotals.sav (337); 96 slots a ring`, () => {
      const inp = inputOf(charts.ref)
      const g = geomAt(inp, F)
      const { scene } = draw(inp, g, rest('Su', { p: 1 }))
      const av = charts.ref.ashtakavarga
      let total = 0
      for (const ring of RINGS) {
        const m = ringPaths(scene, 'kx-rk kx-f').find((x) => x.data?.g === ring)!
        expect(m.pieces.length).toBe(av.expectedTotals.bav[ring])
        expect(m.pieces.length).toBe(av.bav[ring].reduce((a, b) => a + b, 0))
        expect(String(m.data?.slots)).toHaveLength(96)
        expect(scene.counts[`slots:${ring}`]).toBe(96)
        expect(scene.counts[`marks:${ring}`]).toBe(m.pieces.length)
        total += m.pieces.length
      }
      expect(total).toBe(av.expectedTotals.sav)
      expect(total).toBe(337)
    })

    it(`F = ${F}: each SAV bar is 34·k·SAV/56 ± 0.25 px long from 232·k; the mean circle at 232k + 34k·(Σ/12)/56`, () => {
      const inp = inputOf(charts.ref)
      const g = geomAt(inp, F)
      const { scene } = draw(inp, g, rest('Su'))
      const bars = paths(scene, 'kx-bar')
      const sav = charts.ref.ashtakavarga.sav
      expect(bars).toHaveLength(sav.filter((v) => v > 0).length)
      for (const b of bars) {
        const s = Number(b.data?.s)
        const q = b.pieces[0]!
        const r0 = rad(g, [(q[0]![0] + q[3]![0]) / 2, (q[0]![1] + q[3]![1]) / 2])
        const r1 = rad(g, [(q[1]![0] + q[2]![0]) / 2, (q[1]![1] + q[2]![1]) / 2])
        expect(Math.abs(r0 - 232 * g.k)).toBeLessThanOrEqual(0.25)
        expect(Math.abs(r1 - r0 - (34 * g.k * sav[s]!) / 56)).toBeLessThanOrEqual(0.25)
        expect(Math.abs(wrap180(ang(g, [(q[1]![0] + q[2]![0]) / 2, (q[1]![1] + q[2]![1]) / 2]) - circleTheta(g.f, 30 * s + 15)))).toBeLessThan(0.01)
      }
      const mean = all(scene).find((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && m.cls === 'kx-mean')!
      expect(Math.abs(mean.r - (232 * g.k + (34 * g.k * 337) / 12 / 56))).toBeLessThanOrEqual(0.25)
      expect(mean.data?.mean).toBe('28.0')
      for (let s = 0; s < 12; s++) expect(scene.text.find((t) => t.id === `num-${s}`)?.text).toBe(String(sav[s]))
    })
  }

  it('the mean caption reads `mean 28.0` (R-I, truncFixed(Σ/12, 1)) and the spoken list says so', () => {
    const inp = inputOf(charts.ref)
    const { scene } = draw(inp, geomAt(inp, 600), rest('Su'))
    const row = scene.text.filter((t) => t.id.startsWith('cap-tr2-')).map((t) => t.text)
    expect(row.slice(0, 2)).toEqual(['mean', '28.0'])
    const spoken = spokenLines(charts.ref.ashtakavarga, inp.data, { frame: frameWords('lagna-left', 'anticlockwise'), field: false, focus: 'Su', step: 'rest', savVaries: () => false, cellVaries: () => false, open: () => false, glyph: 'digit' })
    expect(spoken.join('\n')).toContain('mean 28.0 (337 over 12 signs)')
  })

  it('Σ marks = 335 under bphsLiteralText (the engine’s expectedTotals), and the checks pass', () => {
    const inp = inputOf(charts.literal)
    expect(charts.literal.ashtakavarga.expectedTotals.sav).toBe(335)
    const { scene } = draw(inp, geomAt(inp, 600), rest('Ju', { p: 1 }))
    const total = ringPaths(scene, 'kx-rk kx-f').reduce((a, m) => a + m.pieces.length, 0)
    expect(total).toBe(335)
    expect(firstFailure(inp.data.checks)).toBeNull()
  })

  it('T-EQ at the source: a ring’s data-slots are the prastāra by kakṣyā order, sign by sign', () => {
    const av = charts.ref.ashtakavarga
    const inp = inputOf(charts.ref)
    const { scene } = draw(inp, geomAt(inp, 600), rest('Su', { p: 1 }))
    for (const ring of RINGS) {
      const want = Array.from({ length: 12 }, (_, s) => KAKSHYA_ORDER.map((c) => String(av.prastara[ring][c][s])).join('')).join('')
      expect(ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)?.data?.slots).toBe(want)
      expect(slotsText(ringSlots(av, ring), () => false)).toBe(want)
    }
  })
})

describe('the loupe', () => {
  for (const script of ['en', 'hi'] as const) {
    for (const F of SIZES) {
      it(`M is the rule's at F = ${F} (${script}): chord(lab, M) ≥ the widest pair's need, and at M − 1 some pair fails`, () => {
        const d = display({ script })
        const inp = inputOf(charts.ref, d)
        const g = geomAt(inp, F)
        const widths = lordWidths((c) => pointAbbr(c, d), measure)
        const { M, need } = loupeM(g.LR.lab, widths)
        expect(g.LR.M).toBe(M)
        expect(M).toBeGreaterThanOrEqual(LOUPE_M_MIN)
        expect(lordChord(g.LR.lab, M)).toBeGreaterThanOrEqual(need)
        const pairs = widths.slice(1).map((w, i) => pairNeed(widths[i]!, w))
        expect(Math.max(...pairs)).toBe(need)
        if (M > LOUPE_M_MIN) expect(pairs.some((p) => lordChord(g.LR.lab, M - 1) < p)).toBe(true)
        // recorded in the log, per script and size: M and its margin (the chord less the widest pair's need); no M is fixed
        console.info(`S10 loupe ${script} F = ${F}: M = ${M}, margin ${(lordChord(g.LR.lab, M) - need).toFixed(2)} px`)
      })

      it(`the fan's angles are θ(mid) + M·σ·(λ − mid) within 0.01°; the readout inside its drawn inner arc, the lords between the mark band and the rim (F = ${F}, ${script})`, () => {
        const d = display({ script })
        const inp = inputOf(charts.ref, d)
        const g = geomAt(inp, F)
        // in Latin the fan is drawn at every size; under Devanagari labels where its band holds (recorded)
        if (script === 'en') expect(g.LR.fan).toBe(true)
        console.info(`S10 loupe ${script} F = ${F}: fan ${g.LR.fan}, band ${(g.LR.markOut - g.LR.markIn).toFixed(2)} px, readout in ${g.ro} lines`)
        for (const sign of [0, 5, 11]) {
          const { scene } = draw(inp, g, rest('Ju', { sign }))
          const mid = sign * 30 + 15
          const sigma = g.f.direction === 'clockwise' ? 1 : -1
          const ro = scene.text.filter((x) => /^ro\d-/.test(x.id))
          expect(ro.length).toBeGreaterThanOrEqual(4)
          const corners = (b: { x0: number; x1: number; y0: number; y1: number }): Pt[] => [
            [b.x0, b.y0],
            [b.x1, b.y0],
            [b.x0, b.y1],
            [b.x1, b.y1],
          ]
          // the drawn arcs' radii (each arc's own points, not the geometry's numbers): the frame's two and the band's edges
          const arcR = (m: PathMark): number[] => m.pieces.map((pc) => rad(g, pc[0]!))
          const frame = all(scene).find((m): m is PathMark => m.t === 'path' && m.cls === 'inst-fr' && m.pieces.length === 2)
          const edges = all(scene).find((m): m is PathMark => m.t === 'path' && m.cls === 'inst-fu' && m.pieces.length >= 2)
          if (g.LR.fan) {
            expect(frame && edges).toBeTruthy()
            const [rin, rout] = arcR(frame!)
            const band = arcR(edges!)
            const [bIn, bOut] = [Math.min(...band), Math.max(...band)]
            expect(bOut - bIn).toBeGreaterThanOrEqual(LOUPE_BAND - 1e-9)
            for (const t of ro) for (const c of corners(t.box)) expect(rad(g, c), t.text).toBeLessThanOrEqual(rin! - 0.5)
            for (let k = 0; k < NS; k++) {
              const t = scene.text.find((x) => x.id === `lord-${k}`)!
              const cy = (t.box.y0 + t.box.y1) / 2
              const want = circleTheta(g.f, mid) + g.LR.M * sigma * (slotMid(sign, k) - mid)
              expect(Math.abs(wrap180(ang(g, [t.x, cy]) - want))).toBeLessThan(0.01)
              for (const c of corners(t.box)) {
                expect(rad(g, c)).toBeGreaterThanOrEqual(bOut + 0.5)
                expect(rad(g, c)).toBeLessThanOrEqual(rout! - 0.5)
              }
            }
            const fanEdges = lines(scene, 'inst-fr').filter((m) => m.data?.edge !== undefined)
            for (const e of fanEdges) expect(Math.abs(wrap180(ang(g, e.p0) - (circleTheta(g.f, mid) + g.LR.M * sigma * (Number(e.data?.edge) - mid))))).toBeLessThan(0.01)
            // the spec's hub: the readout within 48k (T1-05 Loupe) wherever the disc is at least F = 473's
            if (g.F >= 473) for (const t of ro) for (const c of corners(t.box)) expect(rad(g, c)).toBeLessThanOrEqual(48 * g.k)
          } else {
            expect(frame).toBeUndefined()
            expect(scene.text.filter((x) => x.id.startsWith('lord-'))).toHaveLength(0)
            for (const t of ro) for (const c of corners(t.box)) expect(rad(g, c)).toBeLessThanOrEqual(R0.hub * g.k)
          }
          audited(scene)
        }
      })
    }
  }

  for (const key of ['ref', 'unknown', 'chennai1980'] as const)
  it(`S10 the fan at the sizes beside the grid (Latin, ${key}): where every value is known at F = 373, 384, 473 and 484; under an unknown time at 473 and 484, and at 1280 where the hub holds the worded readout (recorded); where Field holds in place each of its seven sub-bands is ≥ 4.5 px, in both modes`, () => {
    const inp = inputOf(charts[key])
    for (const w of [BODY.bar1280.w, BODY['1280'].w, BODY.bar1440.w, BODY['1440'].w]) {
      const g = fitted(inp, w)
      const band = g.LR.markOut - g.LR.markIn
      // the readout's `undetermined` (§4) takes more of the hub than a figure: at 1280 the fan stands where the band
      // still holds; these text widths are wider than the app's Inter for the word, so the e2e reads the app's (§13)
      console.info(`S10 fan ${key} F = ${g.F}: ${g.LR.fan ? 'drawn' : 'stands down'}, the readout's arc r ${g.LR.in.toFixed(2)} px, band ${band.toFixed(2)} px`)
      if (key === 'ref' || g.F >= BODY.bar1440.w) expect(g.LR.fan, `F = ${g.F}`).toBe(true)
      expect(g.LR.out).toBeLessThanOrEqual(R0.hub * g.k - 2 + 1e-9)
      if (!g.LR.fan) {
        expect(band).toBeLessThan(LOUPE_BAND)
        const { scene } = draw(inp, g, rest('Ma'))
        expect(scene.text.filter((t) => t.id.startsWith('lord-'))).toHaveLength(0)
        expect(scene.text.filter((t) => t.id.startsWith('ro2-')).map((t) => t.text)).toEqual(['undetermined'])
        audited(scene)
        continue
      }
      expect(band).toBeGreaterThanOrEqual(LOUPE_BAND - 1e-9)
      if (g.holds) expect(band / RINGS.length).toBeGreaterThanOrEqual(LOUPE_SUB - 1e-9)
      for (const p of g.holds ? [0, 1] : [0]) {
        const { scene } = draw(inp, g, rest('Ma', { p }))
        expect(scene.counts.loupe, `F = ${g.F} p = ${p}`).toBe(1)
        expect(scene.text.filter((t) => t.id.startsWith('lord-'))).toHaveLength(NS)
      }
    }
  })

  it('under an unknown time the readout says `undetermined` in the shared Varies mark (the word over its dotted rule) between `Ar SAV` and `Ju BAV`, which keep no figure the engine lists', () => {
    for (const key of ['unknown', 'chennai1980'] as const) {
      const inp = inputOf(charts[key])
      for (const w of [BODY.bar1280.w, BODY.bar1440.w]) {
        const g = fitted(inp, w)
        for (const step of ['rest', 'trikona'] as const) {
          const { scene } = draw(inp, g, rest('Ju', { sign: 3, step }))
          const line = (id: string): string => scene.text.filter((t) => t.id.startsWith(`${id}-`)).map((t) => t.text).join(' ')
          expect([inp.savVaries(3), inp.cellVaries('bav', 'Ju', 3)]).toEqual([true, true])
          expect([line('ro1'), line('ro2'), line('ro3'), line('ro4')]).toEqual([`${inp.labels.sign[3]} SAV`, 'undetermined', `Ju ${step === 'rest' ? 'BAV' : 'raw'}`, ''])
          // the word's own rule, as wide as the word, under it; no other readout rule
          const word = scene.text.find((t) => t.id === 'ro2-0')!
          const rules = lines(scene, 'kx-vy').filter((m) => m.data?.ro !== undefined)
          expect(rules).toHaveLength(1)
          expect(rules[0]!.data?.ro).toBe('ro2')
          expect([rules[0]!.p0[0], rules[0]!.p1[0]]).toEqual([word.box.x0, word.box.x1])
          expect(rules[0]!.p0[1]).toBeGreaterThan(word.y)
          expect(word.title).toBe(`SAV in Cancer and Jupiter’s raw BAV in Cancer, the strokes of its ring: undetermined. ${inp.undeterminedTitle}`)
          audited(scene)
        }
      }
    }
  })

  it('the readout reads `Ar SAV 29` over `Ju BAV 6` (each run its own text), the BAV the raw one in every Śodhana step, worded `raw` under a reduction; `loupe × M` is a caption with the fan', () => {
    const inp = inputOf(charts.ref)
    const av = charts.ref.ashtakavarga
    const g = geomAt(inp, 600)
    expect(g.ro).toBe(2)
    for (const step of SHOD_STEPS) {
      const { scene } = draw(inp, g, rest('Ju', { sign: 0, step }))
      const line = (id: string): string => scene.text.filter((t) => t.id.startsWith(`${id}-`)).map((t) => t.text).join(' ')
      // the BAV line's word is `raw` while the sign band shows a reduced row (§4), titled so
      const reduced = step === 'trikona' || step === 'ekadhipatya'
      expect(line('ro1')).toBe(`Ar SAV ${av.sav[0]}`)
      expect(line('ro2')).toBe(`Ju ${reduced ? 'raw' : 'BAV'} ${av.bav.Ju[0]}`)
      expect(scene.text.find((t) => t.id === 'ro2-1')?.title).toBe(reduced ? 'Jupiter’s raw BAV in Aries, the strokes of its ring, before the reductions the sign band shows' : undefined)
      expect(scene.text.find((t) => t.id === 'ro2-2')?.title).toBe(`Jupiter’s raw BAV in Aries, the strokes of its ring: ${av.bav.Ju[0] === 1 ? '1 point' : `${av.bav.Ju[0]} points`}`)
      expect(line('ro3')).toBe('')
      expect(line('cap-tl2')).toBe(`loupe × ${g.LR.M}`)
    }
  })

  it('under Devanagari labels the readout takes four lines where four need less radius (`मेष`, `SAV 29`, `गुरु`, `BAV 6`), the graha by name', () => {
    const d = display({ script: 'hi' })
    const inp = inputOf(charts.ref, d)
    const g = geomAt(inp, 600)
    expect(g.ro).toBe(4)
    const { scene } = draw(inp, g, rest('Ju', { sign: 0 }))
    const line = (id: string): string[] => scene.text.filter((t) => t.id.startsWith(`${id}-`)).map((t) => t.text)
    expect([line('ro1'), line('ro2'), line('ro3'), line('ro4')]).toEqual([[inp.labels.sign[0]], ['SAV', String(charts.ref.ashtakavarga.sav[0])], [inp.labels.lord('Ju')], ['BAV', String(charts.ref.ashtakavarga.bav.Ju[0])]])
    expect(scene.text.find((t) => t.id === 'ro3-0')?.lang).toBe('sa-Deva')
  })

  it('in Field the readout names the ring the state gives (the hovered ring, else the keyboard’s), else the focus', () => {
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 484)
    const ro2 = (st: KxState): string => draw(inp, g, st).scene.text.find((t) => t.id === 'ro2-0')!.text
    expect(ro2(rest('Su', { p: 1, ring: 'Sa' }))).toBe('Sa')
    expect(ro2(rest('Su', { p: 1 }))).toBe('Su')
    // Graha names its one ring, whatever the state's ring
    expect(ro2(rest('Su', { p: 0, ring: 'Sa' }))).toBe('Su')
  })

  it('the runs of a caption or readout line stand a word space apart under a measure that drops a lone space, as the SVG probe does', () => {
    // the app's measure (kit/measure.ts) sets the text in an SVG <text>, whose white-space drops a space at the line's ends
    const svgLike = (text: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(text.replace(/^ +| +$/g, ''), size, weight)
    for (const field of [false, true]) {
      const inp = inputOf(charts.ref)
      const g = kxGeom(inp, 600, 800, svgLike)
      const scene = kxState(kxBase(inp, g, svgLike), inp, g, rest('Ju', { sign: 0, p: field ? 1 : 0, step: field ? 'rest' : 'bav' }), svgLike)
      const byLine = new Map<string, Scene['text']>()
      for (const t of scene.text.filter((x) => /^(cap-t[lr]\d|ro\d)-\d+$/.test(x.id))) {
        const at = t.id.replace(/-\d+$/, '')
        byLine.set(at, [...(byLine.get(at) ?? []), t])
      }
      expect(byLine.size).toBeGreaterThan(4)
      for (const [at, ts] of byLine) {
        const sorted = [...ts].sort((a, b) => a.box.x0 - b.box.x0)
        for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.box.x0 - sorted[i - 1]!.box.x1, `${at}: “${sorted[i - 1]!.text}” then “${sorted[i]!.text}”`).toBeGreaterThan(0.25 * sorted[i]!.size)
      }
    }
  })
})

describe('frames, MORPH and states', () => {
  for (const orientation of ['aries-top', 'lagna-left'] as const)
    for (const direction of ['clockwise', 'anticlockwise'] as const)
      it(`${orientation}, ${direction}: every mark at its slot's middle, ticks on the boundaries, the Lagna radial at the Lagna; the audit passes`, () => {
        const inp = inputOf(charts.ref, display({ orientation, direction }))
        expect(inp.orientation).toBe(orientation)
        expect(inp.direction).toBe(direction)
        for (const F of [600, 384]) {
          const g = geomAt(inp, F)
          for (const p of [0, 1]) {
            const { scene } = draw(inp, g, rest('Ma', { p, sign: 4 }))
            const a = auditScene(scene)
            expect(a.problems, a.problems.join('\n')).toEqual([])
            expect(a.frames.sky?.marks).toBeGreaterThan(0)
            expect(a.angleErrMax).toBeLessThanOrEqual(0.01)
            const lg = lines(scene, 'kx-lg-l')
            expect(lg.length).toBeGreaterThan(0)
            for (const l of lg) expect(Math.abs(wrap180(ang(g, l.p0) - circleTheta(g.f, charts.ref.lagna.lon)))).toBeLessThan(0.01)
          }
        }
      })

  it('MORPH: at every progress the radii interpolate along r only (the bands lerp), and no angle moves (1e-9°)', () => {
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 484)
    const angles = (s: Scene, ring: SevenPlanetId): number[] => {
      const m = all(s).find((x): x is PathMark => x.t === 'path' && x.cls.startsWith('kx-rk ') && x.data?.g === ring && x.data?.loupe === undefined)
      return (m?.pieces ?? []).map((pc) => ang(g, pc[0]!))
    }
    const end = draw(inp, g, rest('Ve', { p: 1 })).scene
    const fi = RINGS.indexOf('Ve')
    const [b0, b1] = [bands(0, fi, g.k), bands(1, fi, g.k)]
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const { scene } = draw(inp, g, rest('Ve', { p }))
      // each band's radii are the straight interpolation of its two ends
      bands(p, fi, g.k).forEach((band, i) => {
        expect(band.rOut).toBeCloseTo(b0[i]!.rOut + (b1[i]!.rOut - b0[i]!.rOut) * p, 9)
        expect(band.rIn).toBeCloseTo(b0[i]!.rIn + (b1[i]!.rIn - b0[i]!.rIn) * p, 9)
        expect(band.rOut).toBeGreaterThanOrEqual(band.rIn)
      })
      for (const ring of RINGS) {
        const a = angles(scene, ring)
        if (a.length === 0) continue
        const z = angles(end, ring)
        expect(a).toHaveLength(z.length)
        a.forEach((x, i) => expect(Math.abs(wrap180(x - z[i]!))).toBeLessThan(1e-9))
      }
      expect(subBands(p, 3, 50, 90).every((sb) => sb.rOut >= sb.rIn)).toBe(true)
    }
    // the ends are the cold renders: Graha one ring 150k–228k, Field seven of 14k from 228k down
    const g0 = bands(0, RINGS.indexOf('Ve'), g.k).filter((x) => x.rOut - x.rIn > 0.25)
    expect(g0.map((x) => [x.g, x.rIn / g.k, x.rOut / g.k])).toEqual([['Ve', expect.closeTo(150, 9), expect.closeTo(228, 9)]])
    const g1 = bands(1, RINGS.indexOf('Ve'), g.k)
    expect(g1.map((x) => Math.round((x.rOut - x.rIn) / g.k))).toEqual([14, 14, 14, 14, 14, 14, 14])
  })

  it('MORPH: a frame’s texts are the mode its progress is nearer (Graha’s under 0.5, Field’s from it), the fan and its eight lords in every frame where Field holds in place', () => {
    for (const script of ['en', 'hi'] as const) {
      const inp = inputOf(charts.ref, display({ script }))
      for (const w of [BODY.bar1440.w, BODY['1440'].w]) {
        const g = fitted(inp, w)
        expect(g.holds).toBe(true)
        for (const p of [0, 0.25, 0.49, 0.5, 0.75, 1]) {
          const { scene } = draw(inp, g, rest('Su', { p }))
          const cap1 = scene.text.find((t) => t.id === 'cap-tl1-0')?.text
          expect(cap1, `${script} F = ${g.F} p = ${p}`).toBe(p < 0.5 ? 'BAV of' : 'outer to inner:')
          const fan = all(scene).some((m) => m.cls === 'kx-lp-bg')
          const lords = scene.text.filter((t) => t.id.startsWith('lord-')).length
          // the lords and `loupe × M` stand exactly where the fan does
          expect([lords, scene.text.some((t) => t.id === 'cap-tl2-0')]).toEqual(fan ? [NS, true] : [0, false])
          if (script === 'en') expect(fan, `F = ${g.F} p = ${p}`).toBe(true)
        }
      }
    }
  })

  it('Graha draws the focus ring alone with 12 hit cells; Field seven rings and 84; each cell named by the engine’s points', () => {
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 600)
    const graha = draw(inp, g, rest('Ju')).scene
    expect(graha.counts.rings).toBe(1)
    expect(graha.hit.map((h) => h.key)).toEqual(Array.from({ length: 12 }, (_, s) => `Ju:${s}`))
    expect(graha.hit[0]!.label).toBe(cellName(charts.ref.ashtakavarga, 'Ju', 0, () => false, false))
    expect(graha.hit[0]!.label).toMatch(/^Jupiter’s BAV in Aries: (no point|1 point|\d points); /)
    const field = draw(inp, g, rest('Ju', { p: 1 })).scene
    expect(field.counts.rings).toBe(7)
    expect(field.hit).toHaveLength(84)
    for (const h of field.hit) expect(h.box.x1 - h.box.x0).toBeGreaterThanOrEqual(24)
  })

  it('each cell’s oriented box (`cell`, its keyboard ring and target) is at least 24 px deep and across along the sign’s mid-radius: inscribed in Graha’s sector 1.5 px inside its spokes and arcs; 24 px deep about the ring’s mid-radius in Field’s thin rings, still inside the spokes', () => {
    const inp = inputOf(charts.ref)
    const h15 = (15 * Math.PI) / 180
    for (const F of [600, 484, 473, 384]) {
      const g = geomAt(inp, F)
      for (const p of [0, 1]) {
        const { scene } = draw(inp, g, rest('Ve', { p }))
        const bds = bands(p, RINGS.indexOf('Ve'), g.k)
        expect(scene.hit.length).toBe(p ? 84 : 12)
        for (const h of scene.hit) {
          const [mx, my, depth, across, deg] = String(h.data?.cell).split(' ').map(Number) as [number, number, number, number, number]
          const s = Number(h.data?.s)
          const b = bds.find((x) => x.g === h.data?.g)!
          const at = `${h.key} at F ${F}, p ${p}`
          expect(cellBox(g, s, b)).toBe(String(h.data?.cell))
          expect(Math.abs(wrap180(deg - circleTheta(g.f, s * 30 + 15))), at).toBeLessThan(0.01)
          // WCAG 2.5.8 (kit MIN_TARGET_PX): 24 px each way, so its bounding box is too at any angle, and at its own
          expect(depth, at).toBeGreaterThanOrEqual(24 - 0.01)
          expect(across, at).toBeGreaterThanOrEqual(24 - 0.01)
          const t = (deg * Math.PI) / 180
          const [ux, uy, vx, vy] = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)]
          const corners = [-0.5, 0.5].flatMap((du) => [-0.5, 0.5].map((dv): Pt => [mx + du * depth * ux + dv * across * vx, my + du * depth * uy + dv * across * vy]))
          const xs = corners.map((c) => c[0])
          const ys = corners.map((c) => c[1])
          expect(Math.max(...xs) - Math.min(...xs), at).toBeGreaterThanOrEqual(24 - 0.02)
          expect(Math.max(...ys) - Math.min(...ys), at).toBeGreaterThanOrEqual(24 - 0.02)
          // the sector's inscribed box (r_in + 1.5 out; inner corners 1.5 px from the spokes; outer ones 1.5 px inside
          // r_out): Graha's ring holds it 24 px deep, Field's 14·k px rings do not
          const u0 = b.rIn + 1.5
          const half = (u0 * Math.sin(h15) - 1.5) / Math.cos(h15)
          const inscribed = Math.sqrt((b.rOut - 1.5) ** 2 - half ** 2) - u0 >= 24
          expect(inscribed, at).toBe(p === 0)
          const spokes = [s * 30, s * 30 + 30].map((lon) => polarAt(g, lon, 1)).map((q): Pt => [q[0] - g.cx, q[1] - g.cy])
          const fromSpoke = (c: Pt, d: Pt): number => Math.abs((c[0] - g.cx) * d[1] - (c[1] - g.cy) * d[0])
          corners.forEach((c, j) => {
            const outer = j >= 2
            const cAt = `${at} corner ${outer ? 'outer' : 'inner'}`
            for (const d of spokes) expect(fromSpoke(c, d), cAt).toBeGreaterThanOrEqual(1.5 - 0.02)
            expect(Math.abs(wrap180(ang(g, c) - circleTheta(g.f, s * 30 + 15))), cAt).toBeLessThan(15)
            if (!outer) expect(Math.min(...spokes.map((d) => fromSpoke(c, d))), cAt).toBeCloseTo(1.5, 1)
            if (inscribed) {
              expect(rad(g, c), cAt).toBeGreaterThanOrEqual(b.rIn + 1.5 - 0.02)
              expect(rad(g, c), cAt).toBeLessThanOrEqual(b.rOut - 1.5 + 0.02)
              if (outer) expect(rad(g, c), cAt).toBeCloseTo(b.rOut - 1.5, 1)
            }
          })
          const centre = Math.hypot(mx - g.cx, my - g.cy)
          if (inscribed) expect(centre - depth / 2, at).toBeCloseTo(b.rIn + 1.5, 1)
          else {
            expect(depth, at).toBeCloseTo(24, 1)
            expect(centre, at).toBeCloseTo((b.rIn + b.rOut) / 2, 1)
          }
        }
      }
    }
  })

  it('Śodhana: the numerals and bars are the focus graha’s row of the step (the engine’s), lanes of 8, unchanged numerals kx-same; D steps through and wraps', () => {
    const av = charts.ref.ashtakavarga
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 600)
    const steps: ShodStep[] = ['bav', 'trikona', 'ekadhipatya']
    for (const step of steps) {
      const { scene } = draw(inp, g, rest('Sa', { step }))
      const row = step === 'bav' ? av.bav.Sa : step === 'trikona' ? av.trikona.Sa : av.ekadhipatya.Sa
      const before = step === 'trikona' ? av.bav.Sa : step === 'ekadhipatya' ? av.trikona.Sa : null
      for (let s = 0; s < 12; s++) {
        const t = scene.text.find((x) => x.id === `num-${s}`)!
        expect(t.text).toBe(String(row[s]))
        if (before) expect(t.cls).toBe(before[s] === row[s] ? 'kx-num kx-same' : 'kx-num kx-chg')
        // the title names the step in words: `Aries: Saturn’s BAV, raw, 5`, `… after the trine reduction, 1, was 5`
        const said = step === 'bav' ? `raw BAV, ${row[s]}` : step === 'trikona' ? `BAV after the trine reduction, ${row[s]}` : `BAV after the same-lord reduction, ${row[s]}`
        const was = before ? (before[s] === row[s] ? ', unchanged' : `, was ${before[s]}`) : ''
        expect(t.title).toBe(`${['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'][s]}: Saturn’s ${said}${was}`)
      }
      for (const b of paths(scene, 'kx-bar')) expect(b.data?.max).toBe(8)
      expect(all(scene).some((m) => m.cls === 'kx-mean' && m.t === 'circle')).toBe(false)
      audited(scene)
    }
    expect(['rest', 'bav', 'trikona', 'ekadhipatya', 'rest'].map((_, i, a) => stepShod(a[i] as ShodStep, 1))).toEqual(['bav', 'trikona', 'ekadhipatya', 'rest', 'bav'])
    expect(stepShod('rest', -1)).toBe('ekadhipatya')
  })

  it('Śodhana is one state with the grid’s: the grid shows the step’s table (raw for rest and raw BAV), and a choice there sets the step', () => {
    expect(SHOD_STEPS.map(gridReduction)).toEqual(['raw', 'raw', 'trikona', 'ekadhipatya'])
    expect(SHOD_STEPS.map((st) => stepOfReduction('raw', st))).toEqual(['rest', 'bav', 'rest', 'rest'])
    expect(SHOD_STEPS.map((st) => [stepOfReduction('trikona', st), stepOfReduction('ekadhipatya', st)])).toEqual(SHOD_STEPS.map(() => ['trikona', 'ekadhipatya']))
  })

  it('the spoken list says each step’s numeral by its name, and the ring’s raw cell after it', () => {
    const av = charts.ref.ashtakavarga
    const inp = inputOf(charts.ref)
    const opts = { frame: frameWords('aries-top', 'clockwise'), field: false, focus: 'Sa' as const, open: () => false, glyph: 'digit' as const, savVaries: inp.savVaries, cellVaries: inp.cellVaries }
    const tri = spokenLines(av, inp.data, { ...opts, step: 'trikona' })
    expect(tri[2]).toBe('Numerals and bars: Saturn’s BAV after the trine reduction, of 8.')
    const was = av.bav.Sa[0] === av.trikona.Sa[0] ? ', unchanged' : `, was ${av.bav.Sa[0]}`
    expect(tri[3]).toBe(`Aries: Saturn’s BAV after the trine reduction, ${av.trikona.Sa[0]}${was}; raw, ${cellName(av, 'Sa', 0, () => false, false)}.`)
    const raw = spokenLines(av, inp.data, { ...opts, step: 'bav' })
    expect(raw[2]).toBe('Numerals and bars: Saturn’s raw BAV, of 8.')
    expect(raw[3]).toBe(`Aries: Saturn’s raw BAV, ${av.bav.Sa[0]}; ${cellName(av, 'Sa', 0, () => false, false)}.`)
  })

  it('rekhā and bindu: every empty slot a dot, every point a stroke (96 a ring)', () => {
    const inp = inputOf(charts.ref, display({ glyph: 'rekha-bindu' }))
    const { scene } = draw(inp, geomAt(inp, 600), rest('Su', { p: 1 }))
    for (const ring of RINGS) {
      const strokes = ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)!.pieces.length
      const dots = ringPaths(scene, 'kx-dot').find((m) => m.data?.g === ring)!.pieces.length
      expect(strokes + dots).toBe(96)
    }
  })

  for (const [name, F] of [
    ['1440', BODY['1440']],
    ['1280', BODY['1280']],
    ['opened', BODY.opened1280],
  ] as const)
    for (const script of ['en', 'hi'] as const)
      for (const bandsOn of [false, true])
        it(`the audit passes at ${name} (${script}, bands ${bandsOn ? 'on' : 'off'}) in Graha and Field, a linked hover and every step`, () => {
          const inp = inputOf(charts.ref, display({ script, bands: bandsOn, numerals: script === 'hi' ? 'devanagari' : 'latin' }))
          const g = kxGeom(inp, F.w, F.h, measure)
          for (const st of [
            rest('Su'),
            rest('Mo', { p: 1, ring: 'Ma', sign: 7 }),
            rest('Ju', { hl: { g: 'Ju', s: 3, k: 2 } }),
            rest('Ve', { p: 1, hl: { s: 9 } }),
            rest('Me', { step: 'trikona', sign: 2 }),
            rest('Sa', { p: 0.5 }),
          ])
            audited(draw(inp, g, st).scene)
        })
})

describe('unknown birth time (R-K)', () => {
  // T-STATE: the open slots are exactly the contributors the engine lists (AV6, `ashtakavarga.prastara.<C>`): the
  // reference chart's unknown state opens the Lagna's, Chennai 1980-03-16 (the Moon leaves Kumbha that day) the Moon's too
  for (const [key, opened] of [
    ['unknown', ['As']],
    ['chennai1980', ['Mo', 'As']],
  ] as const)
    it(`${key}: the slots of ${opened.join(' and ')} open (dotted, may hold a point), each SAV undetermined by its own key (the Varies rule, no bar), no Lagna radial, Meṣa top; the mean and checks stand`, () => {
      const c = charts[key]
      const av = c.ashtakavarga
      const listed = (c.indeterminate ?? []).filter((x) => x.startsWith('ashtakavarga.prastara.')).map((x) => x.slice('ashtakavarga.prastara.'.length))
      expect(listed).toEqual([...opened].sort())
      const inp = inputOf(c, display({ orientation: 'lagna-left' }))
      expect(inp.orientation).toBe('aries-top')
      expect(inp.lagna).toBeNull()
      expect(inp.varySign).toBe(c.lagna.sign)
      const vm = avMarks(c)
      expect(inp.varies).toBe(true)
      // each value by its own engine key, never the whole of a table for one listed value
      for (let s = 0; s < 12; s++) {
        expect(inp.savVaries(s), `sav ${s}`).toBe(vm.sav(s))
        for (const ring of RINGS) for (const t of ['bav', 'trikona', 'ekadhipatya'] as const) expect(inp.cellVaries(t, ring, s), `${t} ${ring} ${s}`).toBe(vm.cell(t, ring, s))
      }
      expect(KAKSHYA_ORDER.filter((x) => inp.open(x))).toEqual([...opened])
      const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
      expect(g.shod).toBe(true)
      const { base, scene } = draw(inp, g, rest('Mo', { p: 1 }))
      for (const ring of RINGS) {
        const sure = Array.from({ length: 12 }, (_, s) => KAKSHYA_ORDER.filter((x) => !inp.open(x) && av.prastara[ring][x][s] === 1).length).reduce((a, b) => a + b, 0)
        expect(ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)!.pieces).toHaveLength(sure)
        const open = ringPaths(scene, 'kx-rk-o kx-f').find((m) => m.data?.g === ring)!
        expect(open.pieces).toHaveLength(12 * opened.length)
        expect(open.title).toBe('may hold a point')
        // the ring's data holds no noon value for an open slot: `o` there, the prastāra elsewhere (T-EQ)
        const want = Array.from({ length: 12 }, (_, s) => KAKSHYA_ORDER.map((x) => (inp.open(x) ? 'o' : String(av.prastara[ring][x][s]))).join('')).join('')
        expect(ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)?.data?.slots).toBe(want)
      }
      const vySigns = Array.from({ length: 12 }, (_, s) => s).filter((s) => vm.sav(s))
      expect(vySigns.length).toBeGreaterThan(0)
      expect(lines(scene, 'kx-vy').filter((l) => l.data?.sav === 'undetermined').map((l) => l.data?.s)).toEqual(vySigns)
      expect(scene.text.filter((t) => t.id.startsWith('num-')).map((t) => Number(t.id.slice(4)))).toEqual(Array.from({ length: 12 }, (_, s) => s).filter((s) => !vm.sav(s)))
      expect(paths(scene, 'kx-bar').map((b) => b.data?.s)).toEqual(Array.from({ length: 12 }, (_, s) => s).filter((s) => !vm.sav(s) && (av.sav[s] ?? 0) > 0))
      // the key says what the rule means: a top-right row `undetermined`, titled
      const trVy = scene.text.find((t) => t.id.startsWith('cap-tr') && t.text === 'undetermined')
      expect(trVy?.title).toBe(inp.undeterminedTitle)
      expect(lines(scene, 'kx-lg-l')).toHaveLength(0)
      expect(lines(base, 'kx-lgv').map((l) => l.data?.varies)).toEqual([c.lagna.sign])
      // the working Lagna as AvGrid's head marks it: the label in --lagna 600 (`kx-lg`) under a 2 px bar of whole 2 px
      // dashes ending half a px above its em box, as wide as the label to a dash, apart from the numeral's rule below
      const lg = base.text.find((t) => t.id === `sgn-${c.lagna.sign}`)!
      expect([lg.cls, lg.weight]).toEqual(['kx-sgn kx-lg', 600])
      const bar = lines(base, 'kx-lgv')[0]!
      expect(bar.p0[1]).toBe(bar.p1[1])
      expect(bar.p0[1] + 1).toBeCloseTo(lg.box.y0 - 0.5, 9)
      const barW = bar.p1[0] - bar.p0[0]
      expect((barW + 2) % 4).toBeCloseTo(0, 9)
      expect(Math.abs((bar.p0[0] + bar.p1[0]) / 2 - (lg.box.x0 + lg.box.x1) / 2)).toBeLessThan(1e-9)
      expect(barW).toBeLessThanOrEqual(lg.box.x1 - lg.box.x0 + 1e-9)
      expect(barW).toBeGreaterThan(lg.box.x1 - lg.box.x0 - 4)
      expect(base.text.filter((t) => t.id.startsWith('sgn-') && t.cls.includes('kx-lg')).map((t) => t.id)).toEqual([`sgn-${c.lagna.sign}`])
      expect(all(scene).some((m) => m.cls === 'kx-mean' && m.t === 'circle')).toBe(true)
      expect(firstFailure(inp.data.checks)).toBeNull()
      expect(scene.text.filter((t) => t.id.startsWith('cap-tl0')).map((t) => [t.text, t.lang])).toEqual([
        ['Sky ·', undefined],
        ['Meṣa', 'sa-Latn'],
        ['top', undefined],
      ])
      const words = opened.map((x) => (x === 'As' ? 'Lagna' : 'Moon')).join(', ')
      for (const h of scene.hit) {
        const ring = h.data?.g as SevenPlanetId
        const s = Number(h.data?.s)
        expect(h.label).toContain(`: ${inp.cellVaries('bav', ring, s) ? 'undetermined' : pointsWords(av.bav[ring][s] ?? 0)}; slots that may hold a point: ${words}`)
      }
      audited(scene)
      audited(draw(inp, g, rest('Mo')).scene)
    })

  // R-K under Śodhana: each step's numeral is undetermined by its own table's key (`ashtakavarga.<table>.<P>.<s>`), and
  // `was` is said only where the step before is determined
  for (const key of ['unknown', 'chennai1980'] as const)
    it(`${key}: Śodhana is offered; a step's numeral is undetermined by its own key, its 'was' only where the step before is determined`, () => {
      const c = charts[key]
      const av = c.ashtakavarga
      const vm = avMarks(c)
      const inp = inputOf(c)
      const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
      expect(g.shod).toBe(true)
      for (const focus of RINGS)
        for (const step of ['bav', 'trikona', 'ekadhipatya'] as const) {
          const { scene } = draw(inp, g, rest(focus, { step }))
          const row = step === 'bav' ? av.bav[focus] : step === 'trikona' ? av.trikona[focus] : av.ekadhipatya[focus]
          const prev = step === 'trikona' ? 'bav' : step === 'ekadhipatya' ? 'trikona' : null
          for (let s = 0; s < 12; s++) {
            const vary = vm.cell(step, focus, s)
            const num = scene.text.find((t) => t.id === `num-${s}`)
            const vy = lines(scene, 'kx-vy').find((l) => l.data?.s === s && l.data?.shod === 'undetermined')
            expect([num === undefined, vy !== undefined], `${focus} ${step} ${s}`).toEqual([vary, vary])
            if (vary) {
              expect(vy?.title).toContain('undetermined')
              continue
            }
            expect(num?.text).toBe(String(row[s]))
            const said = prev === null || vm.cell(prev, focus, s) ? '' : 'was'
            if (said === '') expect(num?.title, `${focus} ${step} ${s}`).not.toMatch(/, (was \d+|unchanged)$/)
            else expect(num?.title, `${focus} ${step} ${s}`).toMatch(/, (was \d+|unchanged)$/)
          }
          // the TR key row appears exactly when some numeral of the step is undetermined
          expect(scene.text.some((t) => t.id.startsWith('cap-tr') && t.text === 'undetermined')).toBe(Array.from({ length: 12 }, (_, s) => vm.cell(step, focus, s)).some(Boolean))
          audited(scene)
        }
    })

  it('the whole record listed (`ashtakavarga` alone): every value undetermined, every slot open', () => {
    const c = { ...charts.ref, indeterminate: ['ashtakavarga'] }
    const inp = inputOf(c)
    expect(inp.varies).toBe(true)
    for (let s = 0; s < 12; s++) {
      expect(inp.savVaries(s)).toBe(true)
      for (const ring of RINGS) expect(inp.cellVaries('trikona', ring, s)).toBe(true)
    }
    expect(KAKSHYA_ORDER.every((x) => inp.open(x))).toBe(true)
  })

  it('Chennai 1980-03-16: the Moon changes sign during the day (the engine’s moonSigns)', () => {
    const ut = charts.chennai1980.unknownTime
    expect(ut?.moonSigns.map((m) => m.value)).toEqual([10, 11])
  })
})

describe('A11Y-008: every drawn IAST and Devanagari run carries its lang; names, titles and spoken words are Latin', () => {
  const DEVA = /[\u0900-\u097F]/
  const DMS = /[°′″]/
  for (const script of ['en', 'hi'] as const)
    for (const key of ['ref', 'chennai1980'] as const)
      it(`${script} labels, ${key}: drawn runs tagged sa-Latn / sa-Deva; hit names, titles and the spoken list in Latin letters without ° ′ ″`, () => {
        const c = charts[key]
        const inp = inputOf(c, display({ script }))
        const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
        const steps: readonly ShodStep[] = g.shod ? SHOD_STEPS : ['rest']
        for (const step of steps)
          for (const p of [0, 1]) {
            const { scene } = draw(inp, g, rest('Ju', { p, step, sign: 7 }))
            for (const t of scene.text) {
              if (hasIastMark(t.text)) expect(t.lang, t.text).toBe('sa-Latn')
              if (DEVA.test(t.text)) expect(t.lang, t.text).toBe('sa-Deva')
              if (t.title !== undefined) expect([hasIastMark(t.title), DEVA.test(t.title)], t.title).toEqual([false, false])
            }
            for (const m of all(scene)) if (m.title !== undefined) expect([hasIastMark(m.title), DEVA.test(m.title)], m.title).toEqual([false, false])
            for (const h of scene.hit) expect([hasIastMark(h.label), DEVA.test(h.label), DMS.test(h.label)], h.label).toEqual([false, false, false])
            const spoken = spokenLines(c.ashtakavarga, inp.data, { frame: frameWords(inp.orientation, inp.direction), field: p === 1, focus: 'Ju', step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: inp.glyph })
            for (const line of spoken) expect([hasIastMark(line), DEVA.test(line), DMS.test(line)], line).toEqual([false, false, false])
          }
      })
  // under Devanagari labels the frame caption names its sign or the Lagna in the label script, as the wheel does
  for (const [orientation, word, at] of [
    ['aries-top', (inp: KxInput) => inp.labels.sign[0], 'top'],
    ['lagna-left', (inp: KxInput) => inp.labels.lord('As'), 'east'],
  ] as const)
    it(`hi labels, ${orientation}: the frame caption reads \`Sky · <${at === 'top' ? 'Meṣa' : 'Lagna'}> ${at}\` with its name in Devanagari (sa-Deva)`, () => {
      const inp = inputOf(charts.ref, display({ script: 'hi', orientation }))
      const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
      const { scene } = draw(inp, g, rest('Ju'))
      const cap0 = scene.text.filter((t) => t.id.startsWith('cap-tl0')).map((t) => [t.text, t.lang])
      expect(cap0).toEqual([
        ['Sky ·', undefined],
        [word(inp), 'sa-Deva'],
        [at, undefined],
      ])
      expect(DEVA.test(word(inp) ?? '')).toBe(true)
    })
  it('the spoken list says the slot in words: `8 slots of 3 degrees 45 minutes`', () => {
    const inp = inputOf(charts.ref)
    const spoken = spokenLines(charts.ref.ashtakavarga, inp.data, { frame: frameWords('aries-top', 'clockwise'), field: true, focus: 'Ju', step: 'rest', savVaries: () => false, cellVaries: () => false, open: () => false, glyph: 'digit' })
    expect(spoken[0]).toBe('Sky frame, Aries at the top, clockwise; each sign in 8 slots of 3 degrees 45 minutes, one per lord in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna.')
    expect(spoken[spoken.length - 1]).toBe('Checks: SAV sum 337: holds · BAV totals 48, 49, 39, 54, 56, 52 and 39: holds · 7 rings of 96 slots: holds.')
  })
  it('the spoken numerals line counts the signs the birth time leaves undetermined: all 12 on both unknown-time charts, none on the reference', () => {
    const said = (c: ChartResult, step: ShodStep, focus: SevenPlanetId): string[] => {
      const inp = inputOf(c)
      return spokenLines(c.ashtakavarga, inp.data, { frame: frameWords('aries-top', 'clockwise'), field: false, focus, step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: 'digit' })
    }
    for (const key of ['unknown', 'chennai1980'] as const) {
      expect(said(charts[key], 'rest', 'Ju').filter((l) => l.includes('undetermined in all 12 signs (the birth time is unknown)'))).toHaveLength(1)
      // under a reduction some cells stand (§9): the count is the step's own
      for (const step of ['trikona', 'ekadhipatya'] as const)
        for (const g of RINGS) {
          const vm = avMarks(charts[key])
          const open = Array.from({ length: 12 }, (_, s) => vm.cell(step, g, s)).filter(Boolean).length
          const words = open === 0 ? null : open === 12 ? 'all 12 signs' : open === 1 ? '1 sign' : `${open} signs`
          const lines = said(charts[key], step, g).filter((l) => / undetermined in (all 12 signs|\d+ signs?) \(/.test(l))
          expect(lines.map((l) => / undetermined in (all 12 signs|\d+ signs?) \(/.exec(l)![1]), `${key} ${step} ${g}`).toEqual(words === null ? [] : [words])
        }
    }
    expect(said(charts.ref, 'rest', 'Ju').some((l) => l.includes('undetermined'))).toBe(false)
  })
})

describe('T-FAIL: a failed check withholds the drawing', () => {
  const tamper = (f: (av: AshtakavargaResult) => AshtakavargaResult): ReturnType<typeof kxData> => {
    const av = charts.ref.ashtakavarga
    return kxData(f(av), 'bphs')
  }
  it('SAV 335 under bphs fails the SAV check', () => {
    const lit = charts.literal.ashtakavarga
    const d = tamper(() => ({ ...lit, expectedTotals: charts.ref.ashtakavarga.expectedTotals }))
    expect(firstFailure(d.checks)?.name).toBe('SAV')
  })
  it('a BAV row off by one fails the BAV and kakṣyā checks', () => {
    const d = tamper((av) => ({ ...av, bav: { ...av.bav, Su: av.bav.Su.map((v, i) => (i === 0 ? v + 1 : v)) as typeof av.bav.Su } }))
    expect(d.checks.filter((c) => !c.ok).map((c) => c.name)).toEqual(['BAV', 'Kakṣyā'])
  })
  it('the rule line’s one-item form: `3 checks` holds where all hold, fails where any fails with every failure’s words', () => {
    const ok = kxData(charts.ref.ashtakavarga, 'bphs').checks
    expect(checksSummary(ok)).toEqual({ name: 'Checks', ok: true, label: '3 checks', text: '3 checks: holds', withheldText: '' })
    const bad = tamper((av) => ({ ...av, bav: { ...av.bav, Su: av.bav.Su.map((v, i) => (i === 0 ? v + 1 : v)) as typeof av.bav.Su } })).checks
    const sum = checksSummary(bad)
    expect([sum.ok, sum.label, sum.text]).toEqual([false, '3 checks', '3 checks: fails'])
    expect(sum.withheldText).toBe(bad.filter((c) => !c.ok).map((c) => c.withheldText).join('; '))
  })
  it('invariantsOk = false fails closed', () => {
    const d = tamper((av) => ({ ...av, invariantsOk: false }))
    expect(firstFailure(d.checks)?.name).toBe('Engine')
    expect(firstFailure(d.checks)?.withheldText).toBe('the engine reports that its own BAV and SAV checks failed')
  })
  it('the reference chart passes every check, the BAV check labelled with the variant’s totals (SAV sum 337, BAV 48/49/39/54/56/52/39, 7 × 96 kakṣyā; Ju 54 and 335 under bphsLiteralText)', () => {
    const d = kxData(charts.ref.ashtakavarga, 'bphs')
    expect(d.checks.map((c) => [c.label, c.ok])).toEqual([
      ['SAV sum 337', true],
      ['BAV 48/49/39/54/56/52/39', true],
      ['7 × 96 kakṣyā', true],
    ])
    expect(d.checks[1]!.text).toBe('BAV 48/49/39/54/56/52/39: holds')
    expect(kxData(charts.literal.ashtakavarga, 'bphsLiteralText').checks.map((c) => [c.label, c.ok])).toEqual([
      ['SAV sum 335', true],
      ['BAV 48/49/39/54/54/52/39', true],
      ['7 × 96 kakṣyā', true],
    ])
    expect(slotLon(11, 7) + SLOT).toBe(360)
    expect(R0.savMax).toBe(56)
  })
})

describe('the rule line’s tags, the corner key and the stepper’s words', () => {
  const RAW = /^(bphs|varahamihira|bphsLiteralText|digit|rekha-bindu)$/
  it('the tags are the Settings catalogue’s words, never a setting’s code: `BAV BPHS`, `BAV Varāhamihira`, `BAV BPHS literal text`; `empty = blank` or `empty = dot`; each titled with its setting', () => {
    const cases = [
      ['bphs', 'digit', 'BAV BPHS', 'empty = blank'],
      ['varahamihira', 'rekha-bindu', 'BAV Varāhamihira', 'empty = dot'],
      ['bphsLiteralText', 'digit', 'BAV BPHS literal text', 'empty = blank'],
    ] as const
    for (const [variant, glyph, bav, empty] of cases) {
      const tags = ruleTags(variant, glyph)
      // the no-break space keeps `BAV` and its value apart in the kit's flex tag (§7)
      expect(tags.map((t) => t.text.replace(/\u00a0/g, ' '))).toEqual([bav, empty])
      expect(tags.every((t) => t.kind === 'variant' && t.title?.startsWith('Setting in force. '))).toBe(true)
      // titled in the Settings view's words, never a spec section or a setting's code (the host's developer-string check)
      for (const t of tags) expect(t.title, t.text).not.toMatch(/§|strength\.|display\.|bavVariant|pointGlyph/)
      expect(tags[0]!.title).toBe(`Setting in force. Bhinnāṣṭakavarga tables: ${bav.slice(4)}.`)
      for (const t of tags) for (const w of t.text.split(/[\s\u00a0]+/)) expect(w, t.text).not.toMatch(RAW)
      expect(tags[1]!.title).toContain(glyph === 'digit' ? 'nothing in an empty slot' : 'a dot in an empty slot')
      // the narrowest form leaves the glyph tag out, never the BAV tables
      expect(ruleTags(variant, glyph, false).map((t) => t.text)).toEqual([tags[0]!.text])
    }
    expect(settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', 'nope')).toBeNull()
  })
  it('the corner key says whose point a stroke is in both glyphs: `stroke = a point from the slot’s lord` (rekhā and bindu: `…, dot = none`)', () => {
    for (const [glyph, want] of [
      ['digit', 'stroke = a point from the slot’s lord'],
      ['rekha-bindu', 'stroke = a point from the slot’s lord, dot = none'],
    ] as const) {
      const inp = inputOf(charts.ref, display({ glyph }))
      const { scene } = draw(inp, geomAt(inp, 484), rest('Ju'))
      expect(scene.text.filter((t) => t.id.startsWith('cap-tr0-')).map((t) => t.text).join(' ')).toBe(want)
    }
  })
  it('the stepper’s step number: 1 raw BAV, 2 after trikoṇa, 3 after ekādhipatya, 0 at rest', () => {
    expect(SHOD_STEPS.map(shodStepNo)).toEqual([0, 1, 2, 3])
  })
})
