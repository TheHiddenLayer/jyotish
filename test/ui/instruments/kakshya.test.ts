/**
 * The Kakṣyā Field (T1-05; docs/spec/redesign/IN-kakshya.md; INSTRUMENTS-PORT §6.2 S10 unit tests). Every chart is the
 * engine's own (computeChart on test/fixtures/instrument-states.json's reference and unknown-time inputs, the reference
 * under `bphsLiteralText`, and Chennai 1980-03-16 with the time unknown); every expected value is the engine's.
 *
 * - S10-A1 sizes (R-O): the field at F = 488 beside the 1440 grid and F = 388 beside the 1280 one (477 and 377 with a
 *   classic scroll bar's 11 px gutter; the card's 14 px side inset, SCOPE C12), Field holding in place at 1440
 *   (fieldScale ≈ 0.85, 0.81) and not at 1280 (≈ 0.46, 0.40), and the opened card at F = 600; the body as tall as its field needs (`fitHeight`), the same field.
 * - At F = 600, 488, 477, 388 and 377 (the plan's sizes; 477 and 377 are the fields beside a classic scroll bar): the
 *   slot boundaries at `wheelTheta(30s + 3.75k)` within 1e-9°, each mark at its slot's middle within 0.01°, marks per
 *   ring = the BAV row total = `expectedTotals.bav[g]`, Σ = `expectedTotals.sav` (337; 335 under `bphsLiteralText`),
 *   96 slots a ring, SAV bars 34·k·SAV/56 ± 0.25 px drawn over the mean circle, `mean 28.0` (R-I).
 * - The loupe: drawn at every size beside the grid in Latin, its seven sub-bands ≥ 4.5 px where Field holds in place;
 *   M is the rule's (the smallest from 3 at which every neighbouring pair of lords clears; at M − 1 some pair fails),
 *   recorded per script; its angles M·(λ − mid) about the sign's middle within 0.01°; the readout's corners inside the
 *   drawn fan's inner arc and the lords' em boxes between the mark band and the rim, read from the drawn arcs, in Latin
 *   and in Devanagari, at every one of those sizes; its marks the contributors whose prastāra bindu is 1, its open
 *   strokes the open contributors; under an unknown time the line after the readout's Varies rule clear of it.
 * - Both orientations and both directions; MORPH radii along r only (angles constant to 1e-9°), a frame's texts the
 *   mode its progress is nearer; T-FAIL; unknown time (R-K: each value undetermined by its own engine key, Śodhana
 *   offered); Śodhana and its words (two reductions, raw BAV their input); the hit targets, their names, their oriented
 *   boxes and their focus rings (the sector's outline); the focus cross-fade's frames; every scene passes the kit's
 *   audit.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { bavTable } from '@engine/ashtakavarga'
import { computeChart, initEphemeris, mergeCalcSettings, nextKakshyaBindu, transitSeries } from '@engine/index'
import { KAKSHYA_ORDER, kakshyaRow } from '@shared/astro/kakshya'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { AshtakavargaResult, AvContributor, ChartInput, ChartResult, DisplaySettings, NextKakshyaBindu, Place, SevenPlanetId } from '@shared/types'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { ENGINE_CACHE } from '../../../src/renderer/src/instruments/kit/cache'
import { firstFailure } from '../../../src/renderer/src/instruments/kit/checks'
import { circleTheta, wheelTheta, wrap180, type WheelDirection, type WheelOrientation } from '../../../src/renderer/src/instruments/kit/frames'
import { leftOutRungs } from '../../../src/renderer/src/instruments/kit/leftOut'
import { BADGE_WORD, movedTagsText, ruleLadder, ruleText, rungTags, tagSaid } from '../../../src/renderer/src/instruments/kit/rule'
import { hitRows, type Mark, type Pt, type Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { BAND_MIN, EM, LOUPE_BAND, LOUPE_M_MIN, LOUPE_SUB, MARK_MIN, NS, R0, RINGS, RO_PX, SLOT, VY_CLEAR, VY_DROP, VY_W, bands, fieldHolds, fieldScale, lordChord, lordWidths, loupeM, markInset, markWidth, pairNeed, polyDist, slotLon, slotMid, subBands } from '../../../src/renderer/src/instruments/kakshya/geometry'
import { CAP_HUG, CONV_WORDS, FIT_PROBE_H, HUB_F, cellBox, cellRing, fitHeight, focusFade, kxBase, kxGeom, kxState, ringLoop, stampRadii, stampTurn, type KxGeom, type KxInput, type KxNext, type KxSky, type KxState } from '../../../src/renderer/src/instruments/kakshya/layout'
import { CELL_SELECTED, GLOSS_LEFT, KX_DEVA, SHOD_REDUCTIONS, SHOD_STEPS, STAMP_STEPS, capFirst, cellName, lordWords, countdownWords, frameWords, glossLine, gridReduction, keysWords, kxData, kxInput, modeTitle, nextRow, nodesUntracedTitle, numeralWords, pinWords, pointsWords, ringSlots, ruleTags, ruleWhat, settingWords, shodCountWords, shodRuleTags, shodSr, shodStepNo, shodTitle, shodWhy, signWords, skyWords, slotsText, spokenLines, stampAt, stampDrops, stampTitle, stampWords, stepOfReduction, stepShod, stepStamp, theWords, traceSummary, type ShodStep } from '../../../src/renderer/src/instruments/kakshya/model'
import { CALC_SETTING_CATALOGUE } from '../../../src/renderer/src/model/settingsMeta'
import { UNDETERMINED_TITLE } from '../../../src/renderer/src/model/compare'
import { avMarks } from '../../../src/renderer/src/model/ashtakavarga'
import { hasIastMark } from '../../../src/renderer/src/model/format'
import { testTextWidth } from '../../../src/renderer/src/model/layout'
import { labelModeOf, pointAbbr } from '../../../src/renderer/src/model/names'
import { displayZone, fmtDate, jdToMs, msToJd } from '../../../src/renderer/src/model/time'
import { transitInput } from '../../../src/renderer/src/model/transitInput'
import { formatCountdown } from '@shared/format'
import { bucketWindow, minuteJd, nextInstant, nextRequest, pinsAt, seriesRequest, transitChartRequest, transitPlace } from '../../../src/renderer/src/instruments/kakshya/requests'

const measure = (text: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(text, size, weight)
const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>

/**
 * The card bodies' widths (IN-kakshya §1): 516 and 416 px cards less their 14 px side inset a side (the host panels'
 * rail, SCOPE C12; the 1 px line is a shadow), the same with a classic scroll bar's 11 px gutter (`bar`), the opened card
 * across the row (940 and 1100 less 28). Each is as tall as its field needs (`fitHeight`, §1); `h` is a body taller than that (the round-4 card's 607; for
 * the opened card 640, since its F = 600 field now stands CAP_HUG under the body's top, a 610 px body at least, §6).
 */
const BODY = { '1440': { w: 488, h: 607 }, '1280': { w: 388, h: 607 }, bar1440: { w: 477, h: 607 }, bar1280: { w: 377, h: 607 }, opened1280: { w: 912, h: 640 }, opened1440: { w: 1072, h: 640 } } as const
/** The geometry in a body of width w as tall as its field needs (the card's own height, IN-kakshya §1). */
const fitted = (inp: KxInput, w: number): KxGeom => kxGeom(inp, w, fitHeight(kxGeom(inp, w, FIT_PROBE_H, measure)), measure)
/** The plan's sizes (INSTRUMENTS-PORT §6.2 unit tests): the opened card, 1440 and 1280, each also beside a classic scroll bar. */
const SIZES = [600, 488, 477, 388, 377] as const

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
  it('S10-A1 F = 488 at 1440 and F = 388 at 1280 (477 and 377 beside a classic scroll bar), the rim inside the body; the opened card at F = 600', () => {
    const inp = inputOf(charts.ref)
    const g1440 = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
    const g1280 = kxGeom(inp, BODY['1280'].w, BODY['1280'].h, measure)
    const bars = [kxGeom(inp, BODY.bar1440.w, BODY.bar1440.h, measure), kxGeom(inp, BODY.bar1280.w, BODY.bar1280.h, measure)]
    expect([g1440.F, g1280.F, ...bars.map((g) => g.F)]).toEqual([488, 388, 477, 377])
    for (const g of [g1440, g1280, ...bars]) {
      expect(g.R.signOut).toBe(g.F / 2 - 0.5)
      expect(g.cx).toBe(g.W / 2)
      expect(g.cy + g.F / 2).toBeLessThanOrEqual(g.H)
    }
    for (const b of [BODY.opened1280, BODY.opened1440]) expect(kxGeom(inp, b.w, b.h, measure).F).toBe(600)
  })

  it('S10-A1 k = (F/2 − band)/266 where the sign band holds its 30 px; Field holds in place at 1440 (fieldScale ≈ 0.85; 0.81 beside a bar) and not at 1280 (≈ 0.46; 0.40); Śodhana offered at every size the view lays out', () => {
    const inp = inputOf(charts.ref)
    const g1440 = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
    const g1280 = kxGeom(inp, BODY['1280'].w, BODY['1280'].h, measure)
    const b1440 = kxGeom(inp, BODY.bar1440.w, BODY.bar1440.h, measure)
    const b1280 = kxGeom(inp, BODY.bar1280.w, BODY.bar1280.h, measure)
    expect(g1440.k).toBeCloseTo((243.5 - BAND_MIN) / 266, 12)
    expect(g1280.k).toBeCloseTo((193.5 - BAND_MIN) / 266, 12)
    expect(b1440.k).toBeCloseTo((238 - BAND_MIN) / 266, 12)
    expect(b1280.k).toBeCloseTo((188 - BAND_MIN) / 266, 12)
    expect([g1440, b1440, g1280, b1280].map((g) => Math.round(fieldScale(g.k) * 100) / 100)).toEqual([0.85, 0.81, 0.46, 0.4])
    expect([g1440.holds, b1440.holds, g1280.holds, b1280.holds]).toEqual([true, true, false, false])
    expect(fieldHolds(kxGeom(inp, BODY.opened1280.w, BODY.opened1280.h, measure).k)).toBe(true)
    // Śodhana (and the Stamp with it) offered at every size the view lays out, in place and opened (§5: only a field
    // under HUB_F withdraws them, and none of these is)
    const opened = [BODY.opened1280, BODY.opened1440].map((b) => kxGeom(inp, b.w, b.h, measure))
    expect([g1440, b1440, g1280, b1280, ...opened].map((g) => g.shod)).toEqual([true, true, true, true, true, true])
    expect(Math.min(...[g1440, b1440, g1280, b1280].map((g) => g.F))).toBeGreaterThan(HUB_F)
  })

  for (const script of ['en', 'hi'] as const)
    it(`S10-A1 the body is as tall as its field needs (${script}): the rim's foot or, lower, the bottom rows' (each CAP_HUG from the rim), within 1 px; the same F and centre as in a taller body, the opened card F = 600`, () => {
      const inp = inputOf(charts.ref, display({ script }))
      const said: string[] = []
      for (const [name, b] of Object.entries(BODY)) {
        const tall = kxGeom(inp, b.w, FIT_PROBE_H, measure)
        const h = fitHeight(tall)
        const g = kxGeom(inp, b.w, h, measure)
        expect(g.F).toBe(tall.F)
        expect(g.cy).toBeCloseTo(tall.cy, 6)
        expect(g.cy + g.F / 2).toBeLessThanOrEqual(h)
        // the same body again (a fixed point); the rows' room is the bottom-captions test's (S10-GO4)
        expect(fitHeight(g)).toBe(h)
        // the round-4 card's 607 px body drew this same field, with the slack below it
        expect(kxGeom(inp, b.w, b.h, measure).F).toBe(g.F)
        said.push(`${name} ${b.w} × ${h} (F ${g.F})`)
      }
      expect(fitted(inp, BODY.opened1280.w).F).toBe(600)
      console.info(`S10-A1 fitted bodies (${script}): ${said.join(', ')}`)
    })

  // The opened card's rows stand beside its F = 600 field, so nothing but the body's top edge keeps the rim off the
  // title row: round 3 drew the rim's top 0.5 px under it, level with the mode control's foot (IN-kakshya §6)
  for (const script of ['en', 'hi'] as const)
    it(`S10 the rim stands at least CAP_HUG (${CAP_HUG} px) under the body's top in every card, the opened card's F = 600 field included (${script})`, () => {
      const said: string[] = []
      for (const key of ['ref', 'unknown'] as const) {
        const inp = inputOf(charts[key], display({ script }))
        for (const [name, b] of Object.entries(BODY)) {
          const g = fitted(inp, b.w)
          // the rim's 1 px stroke at F/2 − 0.5: its outer edge, the apex, at cy − F/2
          expect(g.cy - g.F / 2, `${key} ${name}`).toBeGreaterThanOrEqual(CAP_HUG - 1e-6)
          if (name.startsWith('opened')) {
            expect(g.F).toBe(600)
            // where the rows leave the top free, the apex is exactly CAP_HUG down; the body ends at the rim's foot, or in
            // Devanagari, whose bottom rows (§14) reach in nearer the rim, where they keep CAP_HUG from it
            expect(g.cy - g.F / 2).toBeCloseTo(CAP_HUG, 6)
            if (script === 'en') expect(fitHeight(g)).toBe(Math.ceil(g.cy + 300))
            else expect(fitHeight(g)).toBeGreaterThanOrEqual(Math.ceil(g.cy + 300))
          }
          if (key === 'ref') said.push(`${name} apex ${(g.cy - g.F / 2).toFixed(2)} foot ${fitHeight(g)} (rim ${Math.ceil(g.cy + g.F / 2)})`)
        }
      }
      console.info(`S10 the rim under the body's top (${script}): ${said.join(', ')}`)
    })
})

describe('the field at F = 600, 488, 477, 388 and 377', () => {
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
      // the mean (furniture) is drawn before the bars (facts), so no bar longer than the mean has a dash through it (§2)
      expect(scene.dynamic.indexOf(mean)).toBeLessThan(scene.dynamic.findIndex((m) => m.cls === 'kx-bar'))
      expect(mean.data?.mean).toBe('28.0')
      for (let s = 0; s < 12; s++) expect(scene.text.find((t) => t.id === `num-${s}`)?.text).toBe(String(sav[s]))
    })
  }

  it('the mean caption reads `mean 28.0` (R-I, truncFixed(Σ/12, 1)) and the spoken list says so', () => {
    const inp = inputOf(charts.ref)
    const { scene } = draw(inp, geomAt(inp, 600), rest('Su'))
    const row = scene.text.filter((t) => t.id.startsWith('cap-tr2-')).map((t) => t.text)
    expect(row.slice(0, 2)).toEqual(['mean', '28.0'])
    const spoken = spokenLines(charts.ref.ashtakavarga, inp.data, { frame: frameWords('lagna-left', 'anticlockwise'), field: false, focus: 'Su', step: 'rest', savVaries: () => false, cellVaries: () => false, open: () => false, glyph: 'digit', keys: { holds: true, shod: true, single: true } })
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
            // 1 px of background between the readout's ink and the inner arc's 1 px ink (IN-kakshya §4)
            for (const t of ro) for (const c of corners(t.box)) expect(rad(g, c), t.text).toBeLessThanOrEqual(rin! - 1.5 + 1e-9)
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
            // the spec's hub: the readout within 48k (T1-05 Loupe) wherever the disc is at least F = 477's
            if (g.F >= 477) for (const t of ro) for (const c of corners(t.box)) expect(rad(g, c)).toBeLessThanOrEqual(48 * g.k)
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
  it(`S10 the fan at the sizes beside the grid (Latin, ${key}): where every value is known at F = 377, 388, 477 and 488; under an unknown time at 477 and 488, and at 1280 where the hub holds the worded readout (recorded); where Field holds in place each of its seven sub-bands is ≥ 4.5 px, in both modes`, () => {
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
        // SCOPE C11 (3): the readout's graha carries what the fan would have shown, the ring's cell in words and the
        // sign's eight slots in kakṣyā order
        expect(scene.text.find((t) => t.id === 'ro3-0')?.title).toBe(`${cellName(charts[key].ashtakavarga, 'Ma', 0, inp.open, inp.cellVaries('bav', 'Ma', 0))}. The slots in order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna`)
        audited(scene)
        continue
      }
      // where the fan stands, its lords say it: the readout's graha has no such title
      expect(draw(inp, g, rest('Ma')).scene.text.find((t) => /^ro\d-0$/.test(t.id) && t.text === inp.labels.lord('Ma'))?.title).toBeUndefined()
      expect(band).toBeGreaterThanOrEqual(LOUPE_BAND - 1e-9)
      if (g.holds) expect(band / RINGS.length).toBeGreaterThanOrEqual(LOUPE_SUB - 1e-9)
      for (const p of g.holds ? [0, 1] : [0]) {
        const { scene } = draw(inp, g, rest('Ma', { p }))
        expect(scene.counts.loupe, `F = ${g.F} p = ${p}`).toBe(1)
        expect(scene.text.filter((t) => t.id.startsWith('lord-'))).toHaveLength(NS)
        // the readout's ink, the Varies rule under `undetermined` with its hang included, keeps 1 px of background from
        // the inner arc's 1 px ink (layers review 3: the rule's end 0.5 px from it at 1440, IN-kakshya §4)
        const frame = all(scene).find((m): m is PathMark => m.t === 'path' && m.cls === 'inst-fr' && m.pieces.length === 2)!
        const rin = Math.min(...frame.pieces.map((pc) => rad(g, pc[0]!)))
        const ink: Pt[] = scene.text.filter((t) => /^ro\d-/.test(t.id)).flatMap((t) => [[t.box.x0, t.box.y0], [t.box.x1, t.box.y0], [t.box.x0, t.box.y1], [t.box.x1, t.box.y1]] as Pt[])
        for (const r of lines(scene, 'kx-vy').filter((m) => m.data?.ro !== undefined)) for (const x of [r.p0, r.p1]) for (const dy of [-VY_W / 2, VY_W / 2]) ink.push([x[0], x[1] + dy])
        const far = Math.max(...ink.map((c) => rad(g, c)))
        console.info(`S10 readout ${key} F = ${g.F} p = ${p}: its ink ${(rin - 0.5 - far).toFixed(2)} px inside the inner arc's ink`)
        expect(far, `F = ${g.F}`).toBeLessThanOrEqual(rin - 1.5 + 1e-9)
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

  // the captions stand on the card's rail with its title and rule line (§6, C12; green-up review 2 found them 1 px in)
  it('every caption row starts at the body’s left edge (top and bottom left) or ends at its right edge (top and bottom right), in every size, mode and Śodhana step, with the pins and the next point drawn, known and unknown time, Latin and Devanagari labels', () => {
    let rows = 0
    for (const key of ['ref', 'chennai1980'] as const)
      for (const script of ['en', 'hi'] as const) {
        const c = charts[key]
        const inp = inputOf(c, display({ script }))
        const { sky } = skyOf(c, inp, T, inp.timeKnown ? { kind: 'none', end: '2400-01-01' } : { kind: 'unknown' })
        for (const w of [BODY['1440'].w, BODY.bar1280.w, BODY.opened1280.w]) {
          const g = fitted(inp, w)
          for (const p of [0, 1] as const)
            for (const step of g.shod ? SHOD_STEPS : (['rest'] as const)) {
              const { scene } = draw(inp, g, rest('Su', { p, step, sky, sign: sky.pins.Su!.sign }))
              for (const side of ['tl', 'tr', 'bl', 'br'] as const)
                for (let i = 0; ; i++) {
                  const row = scene.text.filter((t) => t.id.startsWith(`cap-${side}${i}-`))
                  if (!row.length) break
                  const at = `${key} ${script} W = ${w} ${p ? 'Field' : 'Graha'} ${step} cap-${side}${i}`
                  // the row's ink: its texts, and a key swatch it starts with (a pin, a lane or a rule) on its line
                  const y0 = Math.min(...row.map((t) => t.box.y0))
                  const y1 = Math.max(...row.map((t) => t.box.y1))
                  const xs = all(scene).flatMap((m): number[] => {
                    const pts = m.t === 'path' && m.data?.key !== undefined ? m.pieces.flat() : m.t === 'line' && /kx-(mean|band|sw)/.test(m.cls) ? [m.p0, m.p1] : m.t === 'rect' && m.cls === 'kx-lane' ? ([[m.x - 0.5, m.y], [m.x + m.w + 0.5, m.y + m.h]] as Pt[]) : []
                    return pts.every((q) => q[1] >= y0 - 1 && q[1] <= y1 + 1) ? pts.map((q) => q[0]) : []
                  })
                  if (side === 'tl' || side === 'bl') expect(Math.min(...row.map((t) => t.box.x0), ...xs), at).toBeCloseTo(0, 9)
                  else expect(Math.max(...row.map((t) => t.box.x1), ...xs), at).toBeCloseTo(g.W, 9)
                  rows++
                }
            }
        }
      }
    expect(rows).toBeGreaterThan(0)
  })

  // under a reduction the hub holds Śodhana's account where the engine gives its branches (§15), so the readout's
  // reduction wording is read on the chart without them (an unknown birth time keeps no trace, IR-AV §3.5)
  it('the readout reads `Ar SAV 29` over `Ju BAV 6` (each run its own text), the BAV the raw one in every Śodhana step, worded `raw` under a reduction; `loupe × M` is a caption with the fan', () => {
    const av = charts.ref.ashtakavarga
    const inp = inputOf({ ...charts.ref, ashtakavarga: { ...av, shodhanaTrace: undefined } })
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
    const g = geomAt(inp, 488)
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
        for (const F of [600, 388]) {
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
    const g = geomAt(inp, 488)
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
    for (const F of [600, 488, 477, 388]) {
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
        // the title names the step in words: `Aries: Saturn’s raw BAV, 5`, `Aries: Saturn’s BAV after the trine reduction, 1, was 5`
        const said = step === 'bav' ? `raw BAV, ${row[s]}` : step === 'trikona' ? `BAV after the trine reduction, ${row[s]}` : `BAV after the same-lord reduction, ${row[s]}`
        const was = before ? (before[s] === row[s] ? ', unchanged' : `, was ${before[s]}`) : ''
        // S10-AV2: a reduced numeral's title ends with its branch, worded from the engine's trace (§15)
        const why = step === 'bav' ? '' : `: ${shodWhy(av, step, 'Sa', s)}`
        if (step !== 'bav') expect(shodWhy(av, step, 'Sa', s)).toBeTruthy()
        expect(t.title).toBe(`${['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'][s]}: Saturn’s ${said}${was}${why}`)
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
    const opts = { frame: frameWords('aries-top', 'clockwise'), field: false, focus: 'Sa' as const, open: () => false, glyph: 'digit' as const, savVaries: inp.savVaries, cellVaries: inp.cellVaries, keys: { holds: true, shod: true, single: true } }
    const tri = spokenLines(av, inp.data, { ...opts, step: 'trikona' })
    expect(tri[3]).toBe('Numerals and bars: Saturn’s BAV after the trine reduction, of 8.')
    const was = av.bav.Sa[0] === av.trikona.Sa[0] ? ', unchanged' : `, was ${av.bav.Sa[0]}`
    expect(tri[4]).toBe(`Aries: Saturn’s BAV after the trine reduction, ${av.trikona.Sa[0]}${was}; ${cellName(av, 'Sa', 0, () => false, false, true)}.`)
    expect(tri[4]).toContain('; Saturn’s raw BAV in Aries: ')
    const raw = spokenLines(av, inp.data, { ...opts, step: 'bav' })
    expect(raw[3]).toBe('Numerals and bars: Saturn’s raw BAV, of 8.')
    expect(raw[4]).toBe(`Aries: Saturn’s raw BAV, ${av.bav.Sa[0]}; ${cellName(av, 'Sa', 0, () => false, false)}.`)
  })

  // T-EQ for the text form: in Field the drawing shows seven rings, so the spoken list and Copy as text say every ring's
  // cell in every sign (round 3 said the focus ring's alone, six of seven BAVs missing from the text)
  for (const key of ['ref', 'chennai1980'] as const)
    it(`${key}: in Field the spoken list says each sign's numeral, then all seven rings' cells, outer to inner, as the drawing names them; in Graha the drawn ring's alone`, () => {
      const c = charts[key]
      const av = c.ashtakavarga
      const inp = inputOf(c)
      const opts = { frame: frameWords('aries-top', 'clockwise'), focus: 'Su' as const, open: inp.open, glyph: 'digit' as const, savVaries: inp.savVaries, cellVaries: inp.cellVaries, keys: { holds: true, shod: true, single: true } }
      const g = geomAt(inp, 600)
      for (const step of ['rest', 'trikona'] as const) {
        const field = spokenLines(av, inp.data, { ...opts, field: true, step })
        const graha = spokenLines(av, inp.data, { ...opts, field: false, step })
        expect(field[1]).toBe(`Field: seven rings, outer to inner ${RINGS.map((r) => `${({ Sa: 'Saturn', Ju: 'Jupiter', Ma: 'Mars', Su: 'Sun', Ve: 'Venus', Me: 'Mercury', Mo: 'Moon' } as const)[r]} (${pointsWords(inp.data.bavTotal[r])})`).join(', ')}; a stroke is a point from the slot’s lord.`)
        // the drawing's names, cell by cell (the hit targets' labels, selection left out), said within the sign's sentence
        // (`the Sun’s`, where the label, a sentence of its own, has `The Sun’s`)
        const names = draw(inp, g, rest('Su', { p: 1, step })).scene.hit
        for (let s = 0; s < 12; s++) {
          const line = field.find((l) => l.startsWith(`${signWords(s)}: `))!
          const at = RINGS.map((r) => line.indexOf(names.find((h) => h.key === `${r}:${s}`)!.label.replace(/^The /, 'the ')))
          expect(at.every((i) => i > 0), `${key} ${step} ${signWords(s)}`).toBe(true)
          expect([...at].sort((a, b) => a - b)).toEqual(at)
          // under a reduction every ring's cell is said as raw (round 1 marked only the first of the seven), as its target is named
          expect(RINGS.map((r) => line.includes(`${({ Sa: 'Saturn', Ju: 'Jupiter', Ma: 'Mars', Su: 'Sun', Ve: 'Venus', Me: 'Mercury', Mo: 'Moon' } as const)[r]}’s raw BAV in `))).toEqual(RINGS.map(() => step === 'trikona'))
          const one = graha.find((l) => l.startsWith(`${signWords(s)}: `))!
          expect(RINGS.filter((r) => one.includes(`${cellName(av, r, s, inp.open, inp.cellVaries('bav', r, s), step === 'trikona', false)}`))).toEqual(['Su'])
        }
        expect(field).toHaveLength(graha.length)
      }
    })

  it('the spoken list’s third line says the keys as they act now: ↑/↓ outer to inner (Saturn … Moon), G in place or opening the rings across the row, D only where Śodhana is offered, the Stamp’s keys where it is offered in Graha; with single-key shortcuts off (D29) no G or D, the controls that do their work named instead', () => {
    const order = '(Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon)'
    expect(keysWords(false, { holds: true, shod: true, single: true })).toBe(
      `Keys: left and right arrows move sign by sign in sky order; up and down show another graha’s ring in place of the focus graha’s, up outward and down inward ${order}; Enter or Space selects the ring’s graha; G switches between Graha and Field; D steps the numerals through the reductions, Shift D back; Escape goes back to the focus graha’s ring.`,
    )
    expect(keysWords(true, { holds: false, shod: true, single: true })).toBe(
      `Keys: left and right arrows move sign by sign in sky order; up and down move ring by ring, up outward and down inward ${order}; Enter or Space selects the ring’s graha; G opens the seven rings across the row, G or Escape closes them; D steps the numerals through the reductions, Shift D back.`,
    )
    expect(keysWords(false, { holds: true, shod: false, single: true })).not.toContain('D steps')
    // the Stamp's clause in Graha where it is offered, never in Field (it is disabled there)
    expect(keysWords(false, { holds: true, shod: true, stamp: true, single: true })).toBe(
      `Keys: left and right arrows move sign by sign in sky order; up and down show another graha’s ring in place of the focus graha’s, up outward and down inward ${order}; Enter or Space selects the ring’s graha; G switches between Graha and Field; D steps the numerals through the reductions, Shift D back; the Stamp button builds the ring contributor by contributor, then D steps it, Shift D back, and Escape ends it; Escape goes back to the focus graha’s ring.`,
    )
    expect(keysWords(true, { holds: true, shod: true, stamp: true, single: true })).not.toContain('Stamp')
    // D29: single-key shortcuts off, G and D do nothing (kit/keys gates plain keys), so neither is named
    const off = [keysWords(false, { holds: true, shod: true, stamp: true, single: false }), keysWords(true, { holds: false, shod: true, single: false })]
    for (const line of off) expect(line, line).not.toMatch(/\b(G|D|Shift D)\b/)
    expect(off).toEqual([
      `Keys: left and right arrows move sign by sign in sky order; up and down show another graha’s ring in place of the focus graha’s, up outward and down inward ${order}; Enter or Space selects the ring’s graha; the Graha and Field switch changes the mode; the stepper after the mode switch steps the numerals through the reductions; the Stamp button builds the ring contributor by contributor, a step a press of its button, and Escape ends it; Escape goes back to the focus graha’s ring.`,
      `Keys: left and right arrows move sign by sign in sky order; up and down move ring by ring, up outward and down inward ${order}; Enter or Space selects the ring’s graha; Field in the mode switch opens the seven rings across the row, Escape closes them; the stepper after the mode switch steps the numerals through the reductions.`,
    ])
    const inp = inputOf(charts.ref)
    for (const single of [true, false]) {
      const lines = spokenLines(charts.ref.ashtakavarga, inp.data, { frame: frameWords('aries-top', 'clockwise'), field: false, focus: 'Su', step: 'rest', savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: 'digit', keys: { holds: true, shod: true, single } })
      expect(lines[2]).toBe(keysWords(false, { holds: true, shod: true, single }))
    }
  })

  // D29 in the controls' titles as in the keys line (green-up review 2 found `(G)`, `(D; ⇧D back)` and `(then D next, ⇧D
  // back; …)` in the titles with single-key shortcuts off, where those keys do nothing): the plain keys only while they
  // act, Esc (never gated) always
  it('the controls’ titles name G, D and ⇧D only while single-key shortcuts are on (D29), Esc always', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    const words = stampWords(c.ashtakavarga, 'Ju', 4, inp.natal, inp.moves, inp.movingSigns)
    expect([modeTitle('graha', true, true), modeTitle('field', true, true), modeTitle('field', false, true)]).toEqual(['One ring: the focus graha’s (G)', 'Seven rings in place (G)', 'Seven rings: opens the field across the row (G; Esc closes)'])
    expect([modeTitle('graha', true, false), modeTitle('field', true, false), modeTitle('field', false, false)]).toEqual(['One ring: the focus graha’s', 'Seven rings in place', 'Seven rings: opens the field across the row (Esc closes)'])
    expect(SHOD_STEPS.map((s) => shodTitle(s, false))).toEqual([
      'Reductions: step the numerals through the focus graha’s raw BAV and its two reductions',
      'Reductions: raw BAV, before the reductions',
      'Reductions 1 of 2: after the trine reduction',
      'Reductions 2 of 2: after the same-lord reduction',
    ])
    expect([stampTitle(true, null, true), stampTitle(false, null, true), stampTitle(false, words, true)]).toEqual(['Stamp: in Graha (G)', 'Stamp: build the ring from its eight contributors, one step at a time (then D next, ⇧D back; Esc ends)', `${words} (D next; ⇧D back; Esc ends)`])
    expect([stampTitle(true, null, false), stampTitle(false, null, false), stampTitle(false, words, false)]).toEqual(['Stamp: in Graha', 'Stamp: build the ring from its eight contributors, one step at a time (Esc ends)', `${words} (Esc ends)`])
    // off: no title names a plain key (the step's own words name none: `step 5 of 24`), as the keys line names none
    const off = [...[true, false].flatMap((holds) => [modeTitle('graha', holds, false), modeTitle('field', holds, false)]), ...SHOD_STEPS.map((s) => shodTitle(s, false)), stampTitle(true, null, false), ...Array.from({ length: STAMP_STEPS }, (_, i) => stampTitle(false, i === 0 ? null : stampWords(c.ashtakavarga, 'Ju', i, inp.natal, inp.moves, inp.movingSigns), false))]
    for (const t of off) expect(t, t).not.toMatch(/\b[GD]\b/)
    // wave-3 review 2: while the Stamp runs D steps the Stamp, so Śodhana's title named a key the Stamp took
    for (const single of [true, false]) expect(shodTitle('rest', single, true)).toBe('Reductions: step the numerals through the focus graha’s raw BAV and its two reductions; a press ends the Stamp')
  })

  it('a cell only selects: the selected graha’s cells end their name `; selected` (no aria-pressed toggle that never releases), every other cell does not', () => {
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 600)
    const graha = draw(inp, g, rest('Ju', { selected: 'Ju' })).scene
    expect(graha.hit.every((h) => h.label.endsWith(CELL_SELECTED) && h.label.startsWith('Jupiter’s BAV in '))).toBe(true)
    const field = draw(inp, g, rest('Ju', { p: 1, selected: 'Ju' })).scene
    expect(field.hit.filter((h) => h.label.endsWith(CELL_SELECTED)).map((h) => h.key)).toEqual(Array.from({ length: 12 }, (_, s) => `Ju:${s}`))
    expect(draw(inp, g, rest('Ju', { p: 1 })).scene.hit.some((h) => h.label.includes(CELL_SELECTED))).toBe(false)
    expect(draw(inp, g, rest('Ju', { selected: 'Ma' })).scene.hit.some((h) => h.label.includes(CELL_SELECTED))).toBe(false)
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

/** The engine's prastāra cell keys of a chart (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9), as `P.C.s`. */
const cellKeys = (c: ChartResult): Set<string> =>
  new Set(
    (c.indeterminate ?? [])
      .filter((x) => /^ashtakavarga\.prastara\.\w\w\.\w\w\.\d+$/.test(x))
      .map((x) => x.slice('ashtakavarga.prastara.'.length)),
  )

describe('unknown birth time (R-K)', () => {
  // T-STATE (ruling C9): a slot is open exactly where the engine lists its prastāra cell (`ashtakavarga.prastara.<P>.<C>.<s>`),
  // read in one place (KxInput `open`); the contributors whose sign moves are the per-contributor keys, the union of
  // their cells: on the reference chart's unknown state the Lagna's, on Chennai 1980-03-16 (the Moon leaves Kumbha that
  // day) the Moon's too
  for (const [key, opened] of [
    ['unknown', ['As']],
    ['chennai1980', ['Mo', 'As']],
  ] as const)
    it(`S10-AV6 T-STATE ${key}: the slots of the listed cells of ${opened.join(' and ')} open (dotted, may hold a point), every other slot as the engine gives it; each SAV undetermined by its own key (the Varies rule, no bar), no Lagna radial, Meṣa top; the mean and checks stand`, () => {
      const c = charts[key]
      const av = c.ashtakavarga
      const listed = (c.indeterminate ?? []).filter((x) => x.startsWith('ashtakavarga.prastara.')).map((x) => x.slice('ashtakavarga.prastara.'.length)).filter((x) => !x.includes('.'))
      expect(listed).toEqual([...opened].sort())
      const cells = cellKeys(c)
      // the contributor's key is the union of its cells (IR-AV §6.5)
      expect(KAKSHYA_ORDER.filter((x) => [...cells].some((k) => k.split('.')[1] === x))).toEqual([...opened])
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
      expect(KAKSHYA_ORDER.filter((x) => inp.moves(x))).toEqual([...opened])
      for (const ring of RINGS) for (const x of KAKSHYA_ORDER) for (let s = 0; s < 12; s++) expect(inp.open(ring, x, s), `${ring}.${x}.${s}`).toBe(cells.has(`${ring}.${x}.${s}`))
      const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
      expect(g.shod).toBe(true)
      const { base, scene } = draw(inp, g, rest('Mo', { p: 1 }))
      for (const ring of RINGS) {
        const sure = Array.from({ length: 12 }, (_, s) => KAKSHYA_ORDER.filter((x) => !cells.has(`${ring}.${x}.${s}`) && av.prastara[ring][x][s] === 1).length).reduce((a, b) => a + b, 0)
        expect(ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)!.pieces).toHaveLength(sure)
        // the open strokes per ring are the engine's cell keys for that ring, no more (a cell the day fixes is never open)
        const open = ringPaths(scene, 'kx-rk-o kx-f').find((m) => m.data?.g === ring)!
        expect(open.pieces).toHaveLength([...cells].filter((k) => k.startsWith(`${ring}.`)).length)
        expect(open.title).toBe('may hold a point')
        // the ring's data holds no noon value for an open slot: `o` there, the prastāra elsewhere (T-EQ)
        const want = Array.from({ length: 12 }, (_, s) => KAKSHYA_ORDER.map((x) => (cells.has(`${ring}.${x}.${s}`) ? 'o' : String(av.prastara[ring][x][s]))).join('')).join('')
        expect(ringPaths(scene, 'kx-rk kx-f').find((m) => m.data?.g === ring)?.data?.slots).toBe(want)
      }
      const vySigns = Array.from({ length: 12 }, (_, s) => s).filter((s) => vm.sav(s))
      expect(vySigns.length).toBeGreaterThan(0)
      expect(lines(scene, 'kx-vy').filter((l) => l.data?.sav === 'undetermined').map((l) => l.data?.s)).toEqual(vySigns)
      // SCOPE C11 (2): the band's rule has no word, so its title says it (`…, varies with birth time`) and the sign's
      // spoken line too
      for (const l of lines(scene, 'kx-vy').filter((x) => x.data?.sav === 'undetermined')) expect(l.title).toBe(`${signWords(Number(l.data?.s))}: SAV undetermined, varies with birth time. ${inp.undeterminedTitle}`)
      const said = spokenLines(av, inp.data, { frame: frameWords(inp.orientation, inp.direction), field: true, focus: 'Mo', step: 'rest', savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: 'digit', keys: { holds: true, shod: true, single: true } })
      for (const s of vySigns) expect(said.find((x) => x.startsWith(`${signWords(s)}: `))).toMatch(new RegExp(`^${signWords(s)}: SAV undetermined, varies with birth time; `))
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
      // each cell names its open slots (the listed cells of that sign on that ring) and its sure points
      for (const h of scene.hit) {
        const ring = h.data?.g as SevenPlanetId
        const s = Number(h.data?.s)
        const may = KAKSHYA_ORDER.filter((x) => cells.has(`${ring}.${x}.${s}`)).map((x) => (x === 'As' ? 'Lagna' : x === 'Mo' ? 'Moon' : x))
        const sure = KAKSHYA_ORDER.filter((x) => !cells.has(`${ring}.${x}.${s}`) && av.prastara[ring][x][s] === 1).map(lordWords)
        const head = `: ${inp.cellVaries('bav', ring, s) ? 'undetermined' : pointsWords(av.bav[ring][s] ?? 0)}; `
        expect(h.label, h.key).toContain(may.length ? `${head}slots that may hold a point: ${may.join(', ')}${sure.length ? `; with a point: ${sure.join(', ')}` : ''}` : `${head}${sure.length ? `slots with a point: ${sure.join(', ')}` : 'no slot with a point'}`)
      }
      audited(scene)
      audited(draw(inp, g, rest('Mo')).scene)
    })

  // C9's own vector (INSTRUMENTS-PORT §6.2 T-STATE; IR-AV §6.5 item 1): on Chennai 1980-03-16 the Moon is in Aq or Pi,
  // Su←Mo gives houses 3, 6, 10 and 11, and Sg is the 11th from Aq and the 10th from Pi, so the Moon's slot in Sg on the
  // Sun's ring holds a point all day: the engine does not list `Su.Mo.8`, and the field draws it solid, in the ring, the
  // loupe, `data-slots`, the cell's name and the Stamp's drops. Ge (the 5th from Aq, the 4th from Pi) is no point all day
  // on the Sun's ring. 34 of the Moon's 84 cells are fixed, 12 of them a point (IR-AV §6.5 item 1).
  it('S10-AV6 per cell, Chennai 1980-03-16: the Sun’s ring’s Sagittarius slot from the Moon is solid (a point all day), Gemini’s empty; the Moon’s cells 50 open, 34 fixed', () => {
    const c = charts.chennai1980
    const av = c.ashtakavarga
    const cells = cellKeys(c)
    const inp = inputOf(c)
    expect(cells.has('Su.Mo.8')).toBe(false)
    expect(av.prastara.Su.Mo[8]).toBe(1)
    expect(inp.open('Su', 'Mo', 8)).toBe(false)
    expect([cells.has('Su.Mo.2'), av.prastara.Su.Mo[2], inp.open('Su', 'Mo', 2)]).toEqual([false, 0, false])
    const mo = RINGS.flatMap((ring) => Array.from({ length: 12 }, (_, s) => [ring, s] as const)).filter(([ring, s]) => !cells.has(`${ring}.Mo.${s}`))
    expect([84 - mo.length, mo.length, mo.filter(([ring, s]) => av.prastara[ring].Mo[s] === 1).length]).toEqual([50, 34, 12])
    const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
    const k = KAKSHYA_ORDER.indexOf('Mo')
    const { scene } = draw(inp, g, rest('Su', { sign: 8 }))
    const ring = ringPaths(scene, 'kx-rk kx-g').find((m) => m.data?.g === 'Su')!
    expect(ring.data?.slots?.toString().charAt(NS * 8 + k)).toBe('1')
    expect(ring.data?.slots?.toString().charAt(NS * 2 + k)).toBe('0')
    const want = circleTheta(g.f, slotMid(8, k))
    const onSlot = (m: PathMark): number => m.pieces.filter((pc) => Math.abs(wrap180(ang(g, pc[0]!) - want)) < 0.01).length
    expect(onSlot(ring)).toBe(1)
    expect(onSlot(ringPaths(scene, 'kx-rk-o kx-g').find((m) => m.data?.g === 'Su')!)).toBe(0)
    // the loupe on Sagittarius: the Moon's slot a mark, not an open stroke
    const lp = paths(scene, 'kx-rk kx-g').find((m) => m.data?.loupe === 8 && m.data?.g === 'Su')!
    const lo = paths(scene, 'kx-rk-o kx-g').find((m) => m.data?.loupe === 8 && m.data?.g === 'Su')!
    expect(lp.pieces.length + lo.pieces.length).toBe(KAKSHYA_ORDER.filter((x) => cells.has(`Su.${x}.8`) || av.prastara.Su[x][8] === 1).length)
    expect(lo.pieces).toHaveLength(KAKSHYA_ORDER.filter((x) => cells.has(`Su.${x}.8`)).length)
    const name = scene.hit.find((h) => h.key === 'Su:8')!.label
    expect(name).toMatch(/; slots that may hold a point: Lagna; with a point: [^;]*\bMoon\b/)
    // the Stamp drops the Moon's fixed point in Sg as a stroke, its open cells as open strokes
    expect(stampDrops(av, 'Su', 'Mo', (s) => inp.open('Su', 'Mo', s))).toContain(8)
    expect(stampDrops(av, 'Su', 'Mo', (s) => inp.open('Su', 'Mo', s))).not.toContain(2)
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
    expect(KAKSHYA_ORDER.every((x) => inp.moves(x) && RINGS.every((ring) => Array.from({ length: 12 }, (_, s) => inp.open(ring, x, s)).every(Boolean)))).toBe(true)
  })

  it('Chennai 1980-03-16: the Moon changes sign during the day (the engine’s moonSigns)', () => {
    const ut = charts.chennai1980.unknownTime
    expect(ut?.moonSigns.map((m) => m.value)).toEqual([10, 11])
  })
})

describe('A11Y-008: every drawn IAST and Devanagari run carries its lang; names, titles and spoken words are Latin', () => {
  const DEVA = /[\u0900-\u097F]/
  const DMS = /[°′″]/
  // the card's HTML titles in the field's own words (green-up review 1 found `Śodhana 1 of 2: after trikoṇa`, `Trikoṇa, a
  // trine with two zeros.` and `the kakṣyā order’s source`): the stepper's in every step, the Stamp's at rest and at each
  // step, and each rule tag's words after the setting's name and value as the Settings catalogue gives them (the setting's
  // own name, which the Settings view shows; IN-kakshya §8)
  it('the steppers’ and the rule tags’ titles are Latin letters beside the setting’s catalogue name', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    const own: string[] = [true, false].flatMap((single) => [
      ...SHOD_STEPS.map((s) => shodTitle(s, single)),
      ...[true, false].flatMap((holds) => [modeTitle('graha', holds, single), modeTitle('field', holds, single)]),
      stampTitle(true, null, single),
      stampTitle(false, null, single),
      ...Array.from({ length: STAMP_STEPS }, (_, i) => stampTitle(false, stampWords(c.ashtakavarga, 'Ju', i, inp.natal, inp.moves, inp.movingSigns), single)),
    ])
    const both = mergeCalcSettings({ strength: { ashtakavarga: { ekadhipatya: { occupants: 'planetsNodes' } } } })
    for (const set of [charts.ref.settings, both])
      for (const step of ['trikona', 'ekadhipatya'] as const)
        for (const tag of shodRuleTags(set, step, true)) {
          const a = set.strength.ashtakavarga
          const key = tag.text === 'nodes count' ? 'strength.ashtakavarga.ekadhipatya.occupants' : tag.text.startsWith('two zeros') ? 'strength.ashtakavarga.trikona.twoZerosRule' : tag.text.startsWith('empty greater') ? 'strength.ashtakavarga.ekadhipatya.emptyGreaterRule' : 'strength.ashtakavarga.ekadhipatya.equalOneOccupied'
          const value = key.endsWith('occupants') ? a.ekadhipatya.occupants : key.endsWith('twoZerosRule') ? a.trikona.twoZerosRule : key.endsWith('emptyGreaterRule') ? a.ekadhipatya.emptyGreaterRule : a.ekadhipatya.equalOneOccupied
          const w = settingWords(CALC_SETTING_CATALOGUE, key, value)!
          const head = `Setting in force. ${w.item}: ${w.value}. `
          expect(tag.title?.startsWith(head), tag.title).toBe(true)
          own.push(tag.title!.slice(head.length))
        }
    own.push(CONV_WORDS)
    for (const t of own) expect([hasIastMark(t), DEVA.test(t)], t).toEqual([false, false])
  })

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
            const spoken = spokenLines(c.ashtakavarga, inp.data, { frame: frameWords(inp.orientation, inp.direction), field: p === 1, focus: 'Ju', step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: inp.glyph, keys: { holds: g.holds, shod: g.shod, single: true } })
            for (const line of spoken) expect([hasIastMark(line), DEVA.test(line), DMS.test(line)], line).toEqual([false, false, false])
          }
      })
  for (const script of ['en', 'hi'] as const)
    it(`${script} labels, the layers: the pins at a landed sky with every next-point kind, each Stamp step (open contributors among them), both reductions with a convention change and a node change, and the spoken list with its extra lines: titles, hit names and spoken words in Latin letters`, () => {
      const seen = { titles: 0, spoken: 0 }
      const latin = (scene: Scene, spoken: readonly string[]): void => {
        for (const t of scene.text) {
          if (hasIastMark(t.text)) expect(t.lang, t.text).toBe('sa-Latn')
          if (DEVA.test(t.text)) expect(t.lang, t.text).toBe('sa-Deva')
          if (t.title !== undefined) {
            expect([hasIastMark(t.title), DEVA.test(t.title)], t.title).toEqual([false, false])
            seen.titles++
          }
        }
        for (const m of all(scene))
          if (m.title !== undefined) {
            expect([hasIastMark(m.title), DEVA.test(m.title)], m.title).toEqual([false, false])
            seen.titles++
          }
        for (const h of scene.hit) expect([hasIastMark(h.label), DEVA.test(h.label), DMS.test(h.label)], h.label).toEqual([false, false, false])
        for (const line of spoken) expect([hasIastMark(line), DEVA.test(line), DMS.test(line)], line).toEqual([false, false, false])
        seen.spoken += spoken.length
      }
      // a reduction trace with a convention change and a node change (the reference's own Su has a convention change)
      const fab = structuredClone(charts.ref)
      const rec = fab.ashtakavarga.shodhanaTrace!.Ju!.find((r) => r.sign === 2)!
      rec.ekadhipatya = { branch: 'emptyEqualToZero', before: 3, after: 0, nodes: { counted: ['Ra', 'Ke'], branch: 'bothEmptyUnequal', after: 1 } }
      for (const [c, key] of [
        [charts.ref, 'ref'],
        [fab, 'fab'],
        [charts.chennai1980, 'chennai1980'],
      ] as const) {
        const inp = inputOf(c, display({ script }))
        const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
        const known = c.input.timeKnown !== false
        const index = KAKSHYA_ORDER.indexOf('As')
        const base: KxSky = known ? skyOf(c, inp, T).sky : { status: 'done', pins: { Mo: { g: 'Mo', lon: slotMid(4, index), sign: 4, index, lord: 'As', point: null } }, next: { kind: 'unknown' } }
        const nexts: KxNext[] = known
          ? [
              { kind: 'at', g: 'Ju', sign: 8, index: 1, lord: 'Ju', back: true, date: '2027-01-01', countdown: 'in 20 d', said: 'in 20 days', exact: '20d 0h 00m 00s from now', same: false },
              { kind: 'at', g: 'Ju', sign: 8, index: 1, lord: 'As', back: false, date: '2027-01-01', countdown: 'in 20 d', said: 'in 20 days', exact: '20d 0h 00m 00s from now', same: true },
              { kind: 'none', end: '2399-12-31' },
              { kind: 'pending' },
              { kind: 'failed' },
            ]
          : [{ kind: 'unknown' }]
        const say = (st: KxState, sky: KxSky): string[] =>
          spokenLines(c.ashtakavarga, inp.data, {
            frame: frameWords(inp.orientation, inp.direction),
            field: st.p === 1,
            focus: st.focus,
            step: st.step,
            savVaries: inp.savVaries,
            cellVaries: inp.cellVaries,
            open: inp.open,
            glyph: inp.glyph,
            keys: { holds: g.holds, shod: g.shod, single: true },
            extra: skyWords({ av: c.ashtakavarga, sky, stamp: st.stamp?.i ?? null, drawn: st.focus, field: st.p === 1, step: st.step, natal: inp.natal, moves: inp.moves, movingSigns: inp.movingSigns, timeKnown: inp.timeKnown, nodesCount: inp.nodesCount }),
          })
        const states: KxState[] = []
        for (const next of nexts) for (const p of [0, 1]) states.push(rest('Ju', { p, sky: { ...base, next } }))
        for (const sky of [{ ...base, status: 'pending' as const }, { ...base, status: 'failed' as const }]) states.push(rest('Ju', { sky }))
        for (let i = 0; i < STAMP_STEPS; i++) states.push(rest('Ju', { sky: base, stamp: { i, q: 1 } }))
        for (const step of SHOD_STEPS) for (const focus of ['Su', 'Ju'] as const) states.push(rest(focus, { sky: base, step }))
        for (const st of states) {
          const { scene } = draw(inp, g, st)
          latin(scene, say(st, st.sky!))
        }
        if (key === 'fab') {
          const why = shodWhy(fab.ashtakavarga, 'ekadhipatya', 'Ju', 2)!
          expect(why).toContain('the north node and the south node counted as occupants (unverified): without them, 1')
        }
      }
      expect(seen.titles).toBeGreaterThan(0)
      expect(seen.spoken).toBeGreaterThan(0)
      console.info(`A11Y-008 the layers (${script}): ${seen.titles} titles and ${seen.spoken} spoken lines read`)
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
    const spoken = spokenLines(charts.ref.ashtakavarga, inp.data, { frame: frameWords('aries-top', 'clockwise'), field: true, focus: 'Ju', step: 'rest', savVaries: () => false, cellVaries: () => false, open: () => false, glyph: 'digit', keys: { holds: true, shod: true, single: true } })
    expect(spoken[0]).toBe('Sky frame, Aries at the top, clockwise; each sign in 8 slots of 3 degrees 45 minutes, one per lord in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna.')
    expect(spoken[spoken.length - 1]).toBe('Checks: SAV sum 337: holds · BAV totals 48, 49, 39, 54, 56, 52 and 39: holds · 7 rings of 96 slots: holds.')
  })
  it('the spoken numerals line counts the signs the birth time leaves undetermined: all 12 on both unknown-time charts, none on the reference', () => {
    const said = (c: ChartResult, step: ShodStep, focus: SevenPlanetId): string[] => {
      const inp = inputOf(c)
      return spokenLines(c.ashtakavarga, inp.data, { frame: frameWords('aries-top', 'clockwise'), field: false, focus, step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: 'digit', keys: { holds: true, shod: true, single: true } })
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
    expect(d.checks.filter((c) => !c.ok).map((c) => c.text)).toEqual(['BAV totals 48, 49, 39, 54, 56, 52 and 39: fails', '7 rings of 96 slots: fails'])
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
    // one wording for each check, heard in the rule line, in its title, in the spoken list and in Copy as text (the
    // wave-3 request #22 found `BAV 48/49/…: holds` in the line and `BAV totals 48, 49, …` in the list)
    expect(d.checks.map((c) => c.text)).toEqual(['SAV sum 337: holds', 'BAV totals 48, 49, 39, 54, 56, 52 and 39: holds', '7 rings of 96 slots: holds'])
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
      // plain spaces: the kit sets each tag's `Txt` in one span, so no run drops its space (IN-kakshya §12)
      expect(tags.map((t) => t.text)).toEqual([bav, empty])
      expect(tags.every((t) => t.kind === 'variant' && t.title?.startsWith('Setting in force. '))).toBe(true)
      // titled in the Settings view's words, never a spec section or a setting's code (the host's developer-string check)
      for (const t of tags) expect(t.title, t.text).not.toMatch(/§|strength\.|display\.|bavVariant|pointGlyph/)
      expect(tags[0]!.title).toBe(`Setting in force. Bhinnāṣṭakavarga tables: ${bav.slice(4)}.`)
      for (const t of tags) for (const w of t.text.split(' ')) expect(w, t.text).not.toMatch(RAW)
      expect(tags[1]!.title).toContain(glyph === 'digit' ? 'nothing in an empty slot' : 'a dot in an empty slot')
    }
    expect(settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', 'nope')).toBeNull()
  })
  it('the Devanagari gloss where the title row leaves it out (SCOPE C57, listed per C21 and C64): the spoken line names it and gives it; the note’s rungs, the kit’s, end in `+1`', () => {
    expect(KX_DEVA).toBe('कक्ष्या')
    expect(glossLine()).toBe('Not drawn for want of room: the name in Devanagari, कक्ष्या')
    expect(hasIastMark(glossLine())).toBe(false)
    expect(leftOutRungs([GLOSS_LEFT], (x) => x)).toEqual(['Not drawn for want of room: the name in Devanagari', '1 not drawn for want of room', '1 not drawn', '+1'])
  })
  it('the corner key says whose point a stroke is in both glyphs, in the drawn term: `stroke = a point from the kakṣyā’s lord` (rekhā and bindu: `…, dot = none`), the IAST run tagged; `slot` (the spoken gloss) is never drawn', () => {
    for (const [glyph, want] of [
      ['digit', 'stroke = a point from the kakṣyā’s lord'],
      ['rekha-bindu', 'stroke = a point from the kakṣyā’s lord, dot = none'],
    ] as const) {
      const inp = inputOf(charts.ref, display({ glyph }))
      const { scene } = draw(inp, geomAt(inp, 488), rest('Ju', { sky: skyOf(charts.ref, inp, T).sky }))
      const row = scene.text.filter((t) => t.id.startsWith('cap-tr0-'))
      expect(row.map((t) => t.text).join(' ')).toBe(want)
      expect(row.find((t) => t.text.startsWith('kakṣyā'))?.lang).toBe('sa-Latn')
      // layers review 3: `slot’s lord` drawn beside `kakṣyā of` and `Kakṣyā 8 × 3°45′`
      for (const t of scene.text) expect(t.text, t.id).not.toMatch(/\bslot/)
    }
  })
  // The corner key's rows: each swatch on its row's centre (round 3 drew the undetermined row's dotted swatch 3 px under
  // the baseline, 6.5 px below the row's centre, outside its text box); `undetermined` is the shared Varies mark itself,
  // the word over its dotted rule as the readout draws it (W16), with no swatch beside it
  for (const key of ['ref', 'unknown', 'chennai1980'] as const)
    it(`${key}: the corner key's swatches stand on their rows' centres (± 0.5 px); \`undetermined\` is the word over its dotted rule, as the readout's`, () => {
      const inp = inputOf(charts[key], display({ bands: true }))
      const g = kxGeom(inp, BODY['1440'].w, BODY['1440'].h, measure)
      for (const p of [0, 1])
        for (const step of SHOD_STEPS) {
          const { scene } = draw(inp, g, rest('Mo', { p, step }))
          const rows = scene.text.filter((t) => t.id.startsWith('cap-'))
          const centres = [...new Set(rows.map((t) => (t.box.y0 + t.box.y1) / 2))]
          const dyn = scene.dynamic
          const sw = [
            ...dyn.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls === 'kx-lane').map((m) => m.y + m.h / 2),
            ...dyn.filter((m): m is LineMark => m.t === 'line' && ['kx-mean', 'kx-band', 'kx-rk-o kx-sw'].includes(m.cls)).map((m) => (m.p0[1] + m.p1[1]) / 2),
          ]
          expect(sw.length).toBeGreaterThan(0)
          for (const y of sw) expect(Math.min(...centres.map((c) => Math.abs(c - y))), `${key} p ${p} ${step}: a swatch at ${y}`).toBeLessThanOrEqual(0.5)
          const word = rows.find((t) => t.text === 'undetermined')
          const vy = lines(scene, 'kx-vy').filter((l) => l.data?.s === undefined && l.data?.ro === undefined)
          if (!word) {
            expect(vy).toHaveLength(0)
            continue
          }
          expect(word.title).toBe(inp.undeterminedTitle)
          expect(vy).toHaveLength(1)
          expect([vy[0]!.p0[0], vy[0]!.p1[0]]).toEqual([word.box.x0, word.box.x1])
          // the rule where the readout's and the numerals' stand under their words: 3 px under the baseline
          expect([vy[0]!.p0[1] - word.y, vy[0]!.p1[1] - word.y]).toEqual([3, 3])
          // no swatch on the word's row
          const mid = (word.box.y0 + word.box.y1) / 2
          expect(sw.some((y) => Math.abs(y - mid) < CAP_HUG)).toBe(false)
        }
    })

  // Śodhana has two reductions (BPHS's aṣṭakavarga śodhana: trikoṇa, then ekādhipatya); raw BAV is their input, not a
  // third step (round 1 titled it `step 1 of 3`; the frozen prototype counts `step n of 2`)
  it('the stepper counts the two reductions: raw BAV before them, `1 of 2` after trikoṇa, `2 of 2` after ekādhipatya, none at rest', () => {
    expect(SHOD_REDUCTIONS).toBe(2)
    expect(SHOD_STEPS.map(shodStepNo)).toEqual([null, 0, 1, 2])
    expect(SHOD_STEPS.map(shodCountWords)).toEqual(['', 'before the reductions', 'step 1 of 2', 'step 2 of 2'])
    expect(SHOD_STEPS.map((s) => shodTitle(s, true))).toEqual([
      'Reductions: step the numerals through the focus graha’s raw BAV and its two reductions (D; ⇧D back)',
      'Reductions: raw BAV, before the reductions (D next; ⇧D back)',
      'Reductions 1 of 2: after the trine reduction (D next; ⇧D back)',
      'Reductions 2 of 2: after the same-lord reduction (D next; ⇧D back)',
    ])
    expect(SHOD_STEPS.map(shodSr)).toEqual([', off: the numerals are the SAV', ', raw BAV, before the reductions', ', step 1 of 2: BAV after the trine reduction', ', step 2 of 2: BAV after the same-lord reduction'])
    for (const t of [...SHOD_STEPS.map((s) => shodTitle(s, true)), ...SHOD_STEPS.map(shodSr)]) expect(t).not.toMatch(/of 3/)
  })

  it('a numeral the engine lists reads `undetermined, varies with birth time` after the separator its value would take (SCOPE C11 (2): the band\'s word-less Varies rule is titled and said so)', () => {
    expect(numeralWords('rest', 'Su', null, null)).toBe('SAV undetermined, varies with birth time')
    expect(numeralWords('bav', 'Su', null, null)).toBe('the Sun’s raw BAV, undetermined, varies with birth time')
    expect(numeralWords('trikona', 'Su', null, 5)).toBe('the Sun’s BAV after the trine reduction, undetermined, varies with birth time')
    expect(numeralWords('ekadhipatya', 'Ju', null, null)).toBe('Jupiter’s BAV after the same-lord reduction, undetermined, varies with birth time')
    // the known values keep theirs
    expect(numeralWords('rest', 'Su', 29, null)).toBe('SAV 29')
    expect(numeralWords('trikona', 'Su', 1, 5)).toBe('the Sun’s BAV after the trine reduction, 1, was 5')
  })

  it('a graha named in a sentence takes its article as English does (`the Sun`, `the Moon`, `the Lagna`; Mars, Jupiter bare), in the hit names, titles, the Stamp’s and the transits’ words (layers review 3: `the Jupiter’s ring`, `give Sun a point`)', () => {
    expect((['Su', 'Mo', 'As', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const).map(theWords)).toEqual(['the Sun', 'the Moon', 'the Lagna', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'])
    expect(capFirst(`${theWords('Su')}’s ring is the outermost`)).toBe('The Sun’s ring is the outermost')
    expect(capFirst(`${theWords('Ju')}’s ring is the outermost`)).toBe('Jupiter’s ring is the outermost')
    const c = charts.ref
    const av = c.ashtakavarga
    const inp = inputOf(c)
    expect(cellName(av, 'Su', 0, () => false, false)).toMatch(/^The Sun’s BAV in Aries: /)
    expect(cellName(av, 'Ma', 0, () => false, false)).toMatch(/^Mars’s BAV in Aries: /)
    expect(pinWords({ g: 'Ju', sign: 4, lord: 'Mo', point: 1 })).toBe('Transit Jupiter in Leo, in the Moon’s slot: a point')
    expect(pinWords({ g: 'Ma', sign: 4, lord: 'As', point: 0 })).toBe('Transit Mars in Leo, in the Lagna’s slot: no point')
    expect(stampWords(av, 'Ju', 9, inp.natal, inp.moves, inp.movingSigns)).toMatch(/^Stamp, step 10 of 24: the houses from the Sun that give Jupiter a point, /)
    expect(stampWords(av, 'Ma', 0, inp.natal, inp.moves, inp.movingSigns)).toMatch(/^Stamp, step 1 of 24: the houses from Saturn that give Mars a point, /)
    for (const g of ['Su', 'Ju', 'Ma'] as const) for (const w of [stampWords(av, g, 0, inp.natal, inp.moves, inp.movingSigns), cellName(av, g, 0, () => false, false), numeralWords('bav', g, 3, null)]) expect(w, w).not.toMatch(/the (Jupiter|Mars|Saturn|Venus|Mercury)\b|(^|[^e] )(Sun|Moon|Lagna)’s/)
  })

  // wave-3 review 2: the spoken list joined a sign's cells with `; ` and each began `The Sun’s` (`…; The Sun’s BAV in
  // Aries …; The Moon’s …`), the transits `At the view instant: Transit Sun in …; Transit Moon in …`, and a cell's hit
  // name its pin as `…; Transit Jupiter in …`: a capital only where a sentence starts
  it('a name within a sentence keeps its small letter (`; the Sun’s BAV`, `: transit Sun in`); a name that starts one, a title or a hit name, its capital', () => {
    const c = charts.ref
    const av = c.ashtakavarga
    const inp = inputOf(c)
    expect(cellName(av, 'Su', 0, () => false, false, false, false)).toMatch(/^the Sun’s BAV in Aries: /)
    expect(cellName(av, 'Su', 0, () => false, false, true, false)).toMatch(/^the Sun’s raw BAV in Aries: /)
    expect(cellName(av, 'Ma', 0, () => false, false, false, false)).toMatch(/^Mars’s BAV in Aries: /)
    expect(pinWords({ g: 'Ju', sign: 4, lord: 'Mo', point: 1 }, false)).toBe('transit Jupiter in Leo, in the Moon’s slot: a point')
    const mid = /; (The|Transit) |: Transit /
    const g = geomAt(inp, 600)
    const { sky } = skyOf(c, inp, T)
    let read = 0
    for (const p of [0, 1])
      for (const step of SHOD_STEPS)
        for (const focus of ['Su', 'Mo', 'Ju'] as const) {
          const st = rest(focus, { p, step, sky })
          const extra = skyWords({ av, sky, stamp: null, drawn: focus, field: p === 1, step, natal: inp.natal, moves: inp.moves, movingSigns: inp.movingSigns, timeKnown: inp.timeKnown, nodesCount: inp.nodesCount })
          const said = spokenLines(av, inp.data, { frame: frameWords(inp.orientation, inp.direction), field: p === 1, focus, step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: inp.glyph, keys: { holds: g.holds, shod: g.shod, single: true }, extra })
          const named = draw(inp, g, st).scene.hit.map((h) => h.label)
          for (const w of [...said, ...named]) expect(w, w).not.toMatch(mid)
          const lum = p === 1 || focus !== 'Ju'
          expect(said.filter((l) => /; the (Sun|Moon)’s (raw )?BAV in /.test(l)).length, `p ${p} ${step} ${focus}`).toBe(lum ? 12 : 0)
          expect(extra[0]).toMatch(/^At the view instant: transit /)
          expect(named.filter((l) => /^The (Sun|Moon)’s /.test(l)).length, `p ${p} ${step} ${focus}`).toBe(lum ? (p === 1 ? 24 : 12) : 0)
          read += said.length + named.length
        }
    expect(draw(inp, g, rest('Ju', { sky })).scene.hit.filter((h) => /; transit Jupiter in /.test(h.label))).toHaveLength(1)
    console.info(`wave-3 review 2: ${read} spoken lines and hit names read, none with a capital within its sentence`)
  })
})

describe('the loupe’s fan: its marks and open strokes against the prastāra (T-EQ every mark ↔ prastāra cell)', () => {
  /** The slot a fan mark stands in, read back from its angle through the loupe's θ(mid) + M·σ·(λ − mid). */
  const fanSlot = (g: KxGeom, sign: number, p: Pt): number => {
    const mid = sign * 30 + 15
    const sigma = g.f.direction === 'clockwise' ? 1 : -1
    const lon = mid + wrap180(ang(g, p) - circleTheta(g.f, mid)) / (g.LR.M * sigma)
    return Math.floor((lon - 30 * sign) / SLOT)
  }
  const fanSet = (g: KxGeom, scene: Scene, cls: string, ring: SevenPlanetId, sign: number): string[] =>
    paths(scene, cls)
      .filter((m) => m.data?.loupe === sign && m.data?.g === ring)
      .flatMap((m) => m.pieces.map((pc) => KAKSHYA_ORDER[fanSlot(g, sign, pc[0]!)]!))
      .sort()
  for (const key of ['ref', 'chennai1980'] as const)
    it(`${key}: in Graha and in Field the fan marks exactly the fixed cells whose prastāra bindu is 1, and its open strokes exactly the cells the engine lists (each at its slot's middle)`, () => {
      const c = charts[key]
      const av = c.ashtakavarga
      const inp = inputOf(c)
      const g = geomAt(inp, 600)
      expect(g.LR.fan).toBe(true)
      const cells = cellKeys(c)
      expect(KAKSHYA_ORDER.filter((x) => inp.moves(x))).toEqual(key === 'ref' ? [] : ['Mo', 'As'])
      for (const sign of [0, 4, 9, 11])
        for (const focus of ['Su', 'Mo', 'Sa'] as const)
          for (const p of [0, 1]) {
            const { scene } = draw(inp, g, rest(focus, { sign, p }))
            const cls = p ? 'kx-f' : 'kx-g'
            for (const ring of p ? RINGS : [focus]) {
              const want = KAKSHYA_ORDER.filter((x) => !cells.has(`${ring}.${x}.${sign}`) && av.prastara[ring][x][sign] === 1).sort()
              expect(fanSet(g, scene, `kx-rk ${cls}`, ring, sign), `${key} ${ring} in ${sign}, p ${p}`).toEqual(want)
              expect(fanSet(g, scene, `kx-rk-o ${cls}`, ring, sign), `${key} ${ring} open in ${sign}, p ${p}`).toEqual(KAKSHYA_ORDER.filter((x) => cells.has(`${ring}.${x}.${sign}`)).sort())
              // every fan mark at its slot's middle, θ(mid) + M·σ·(λ_k − mid), within 0.01°
              const mid = sign * 30 + 15
              const sigma = g.f.direction === 'clockwise' ? 1 : -1
              for (const m of [...paths(scene, `kx-rk ${cls}`), ...paths(scene, `kx-rk-o ${cls}`)].filter((x) => x.data?.loupe === sign && x.data?.g === ring))
                for (const pc of m.pieces) {
                  const k = fanSlot(g, sign, pc[0]!)
                  for (const pt of pc) expect(Math.abs(wrap180(ang(g, pt) - (circleTheta(g.f, mid) + g.LR.M * sigma * (slotMid(sign, k) - mid))))).toBeLessThan(0.01)
                }
            }
          }
    })
})

describe('the readout’s Varies rule (IN-kakshya §4)', () => {
  // Round 1's pitch (an em box and 1 px) left the rule's foot 0.08 px inside the next line's em box, and a Devanagari
  // reph (सूर्य) or i-mātrā (शनि) touched it at 1×: the line after the rule now stands VY_CLEAR under its foot
  for (const script of ['en', 'hi'] as const)
    for (const key of ['unknown', 'chennai1980'] as const)
      it(`${key} (${script}): the line under \`undetermined\` stands at least ${VY_CLEAR} px clear of its rule; the lines above keep their em boxes 1 px apart`, () => {
        const inp = inputOf(charts[key], display({ script }))
        for (const w of [BODY.bar1280.w, BODY['1440'].w, BODY.opened1440.w]) {
          const g = fitted(inp, w)
          for (const focus of ['Su', 'Sa'] as const) {
            const { scene } = draw(inp, g, rest(focus, { sign: 3 }))
            const rule = lines(scene, 'kx-vy').find((l) => l.data?.ro === 'ro2')!
            const word = scene.text.find((t) => t.id === 'ro2-0')!
            const next = scene.text.filter((t) => t.id.startsWith('ro3-'))
            const prev = scene.text.filter((t) => t.id.startsWith('ro1-'))
            expect(word.text).toBe('undetermined')
            expect(rule.p0[1] - word.y).toBe(VY_DROP)
            expect(next.length).toBeGreaterThan(0)
            for (const t of next) expect(t.box.y0 - (rule.p0[1] + VY_W / 2), `${w} ${focus} ${t.text}`).toBeGreaterThanOrEqual(VY_CLEAR - 1e-9)
            for (const t of prev) expect(word.box.y0 - t.box.y1).toBeCloseTo(1, 9)
            expect(word.box.y1 - word.box.y0).toBeCloseTo(EM * RO_PX, 9)
            audited(scene)
          }
        }
      })
})

describe('the cells’ focus rings and the focus cross-fade', () => {
  it('each cell’s focus ring is its own sector’s outline (`cellRing`): its arcs on the band’s edges, moved out from the band by max(0, 2 + the marks’ corner + the chords’ sagitta − the mark inset), its sides on the sign’s spokes, in Graha and in Field; whole for every cell that does not hold the keyboard', () => {
    const inp = inputOf(charts.ref)
    for (const w of [BODY['1440'].w, BODY.bar1280.w, BODY.opened1280.w]) {
      const g = fitted(inp, w)
      for (const p of [0, 1]) {
        const { scene } = draw(inp, g, rest('Ve', { p }))
        const bs = bands(p, RINGS.indexOf('Ve'), g.k)
        expect(scene.hit).toHaveLength(p ? 7 * 12 : 12)
        for (const h of scene.hit) {
          const b = bs.find((x) => x.g === h.data?.g)!
          const s = Number(h.data?.s)
          expect(h.outline).toBe(cellRing(g, s, b))
          // a 2 px mark's butt corners stand √(e² + 1) − e past its end e; a 0.5 px chord's sagitta at the band's edge
          const ins = markInset(g.k, b.rOut - b.rIn)
          const corner = Math.hypot(b.rOut - ins, 1) - (b.rOut - ins)
          const out = Math.max(0, 2 + corner + (b.rOut - Math.sqrt(b.rOut ** 2 - 0.0625)) - ins)
          const radii = [...h.outline!.matchAll(/A([\d.]+) /g)].map((m) => Number(m[1]))
          expect(radii).toHaveLength(2)
          expect(Math.abs(radii[0]! - (b.rOut + out))).toBeLessThan(0.01)
          expect(Math.abs(radii[1]! - (b.rIn - out))).toBeLessThan(0.01)
          // the ring's sides on the sign's spokes
          const [x0, y0] = (/^M([\d.-]+) ([\d.-]+)/.exec(h.outline!) ?? []).slice(1).map(Number)
          const off = wrap180(ang(g, [x0!, y0!]) - circleTheta(g.f, s * 30 + 15))
          expect(Math.abs(Math.abs(off) - 15)).toBeLessThan(0.02)
        }
      }
    }
  })

  // the close-out wave (run S10-w5-v1-r1, shots 197 and 200 at 1280): the arcs moved out by 2 − inset alone, so a mark's
  // butt corners came 0.003 px inside the 2 px the ring keeps, and the ring of the cell holding the keyboard was cut at
  // every mark's outer end at F = 388 and 377: its outer arc read as dashes, the next point's look (IN-kakshya §8)
  it('the keyboard ring’s arcs are never cut by their own marks: each arc keeps 1 px of background from every mark and open stroke of its ring, at every size in Graha and Field, and in Graha (no other ring across its arcs) no piece of a cell’s ring ends on either arc (no pin; the Lagna’s sign, which its radial crosses, left out)', () => {
    const said: string[] = []
    for (const key of ['ref', 'chennai1980'] as const) {
      const inp = inputOf(charts[key])
      const lagna = inp.lagna?.sign ?? null
      for (const F of SIZES)
        for (const p of [0, 1] as const) {
          const g = geomAt(inp, F)
          const bs = bands(p, RINGS.indexOf('Su'), g.k)
          const hw = markWidth(p) / 2
          const gc = p ? 'kx-f' : 'kx-g'
          let least = Infinity
          let broken = 0
          // in Field the outer, the focus and the inner ring
          for (const b of bs.filter((x) => (p ? ['Sa', 'Su', 'Mo'] : ['Su']).includes(x.g)))
            for (const s of SIGNS) {
              if (s === lagna) continue
              const k = `${b.g}:${s}`
              const where = `${key} F = ${F} ${p ? 'Field' : 'Graha'} ${k}`
              const { scene } = draw(inp, g, rest('Su', { p, kbd: k }))
              const h = scene.hit.find((x) => x.key === k)!
              const loop = ringLoop(g, s, b)
              const rs = loop.map((q) => rad(g, q))
              const [r0, r1] = [Math.min(...rs), Math.max(...rs)]
              // in Field a neighbour ring's marks stand across each arc, and the ring gives way to them (§8)
              if (p === 0 && !h.outline!.includes('A'))
                for (const pc of ringPieces(h.outline!, g, s, b)) {
                  broken++
                  for (const q of [pc[0]!, pc[pc.length - 1]!]) expect(Math.min(Math.abs(rad(g, q) - r0), Math.abs(rad(g, q) - r1)), `${where}: a piece ends on an arc`).toBeGreaterThan(0.01)
                }
              // the sign's marks and open strokes on this ring (and the neighbour signs' nearest), as their 2 px or 1.5 px strips
              const strips = [`kx-rk ${gc}`, `kx-rk-o ${gc}`].flatMap((cls) => ringPaths(scene, cls).filter((m) => m.data?.g === b.g).flatMap((m) => m.pieces))
                .filter((pc) => Math.abs(wrap180(ang(g, pc[0]!) - ang(g, loop[0]!))) < 40)
                .map((pc) => {
                  const [a, z] = [pc[0]!, pc[pc.length - 1]!]
                  const L = Math.hypot(z[0] - a[0], z[1] - a[1])
                  const [nx, ny] = [(-(z[1] - a[1]) / L) * hw, ((z[0] - a[0]) / L) * hw]
                  const P: Pt[] = [[a[0] + nx, a[1] + ny], [z[0] + nx, z[1] + ny], [z[0] - nx, z[1] - ny], [a[0] - nx, a[1] - ny]]
                  return { P, box: boxOfPts(P) }
                })
              expect(strips.length, where).toBeGreaterThan(0)
              for (let i = 1; i < loop.length; i++) {
                const [a, z] = [loop[i - 1]!, loop[i]!]
                const onArc = [r0, r1].some((r) => Math.abs(rad(g, a) - r) < 1e-6 && Math.abs(rad(g, z) - r) < 1e-6)
                if (!onArc) continue
                // the ring's 1 px half width, then its background to the ink (a strip whose box is 3 px off the step's is farther)
                for (const { P, box } of strips) {
                  if (Math.min(a[0], z[0]) > box.x1 + 3 || Math.max(a[0], z[0]) < box.x0 - 3 || Math.min(a[1], z[1]) > box.y1 + 3 || Math.max(a[1], z[1]) < box.y0 - 3) continue
                  const bg = polyDist(a, z, P) - 1
                  expect(bg, `${where}: the arc's background from a mark`).toBeGreaterThanOrEqual(1 - 1e-9)
                  least = Math.min(least, bg)
                }
              }
            }
          said.push(`${key} F = ${F} ${p ? 'Field' : 'Graha'}: least ${least.toFixed(4)} px, ${broken} pieces of broken rings`)
        }
    }
    console.info(`the keyboard ring's arcs against the marks: ${said.join('; ')}`)
  })

  it('a focus change in Graha cross-fades: the old ring’s marks fade out as the new ring’s fade in, every mark the two share standing as it is; the texts that change likewise; nothing when the focus is the same', () => {
    const inp = inputOf(charts.ref)
    const g = fitted(inp, BODY['1440'].w)
    const base = kxBase(inp, g, measure)
    const a = kxState(base, inp, g, rest('Su', { sign: 2 }), measure)
    const b = kxState(base, inp, g, rest('Ma', { sign: 2 }), measure)
    expect(focusFade(a, kxState(base, inp, g, rest('Su', { sign: 2 }), measure))).toBeNull()
    const frame = focusFade(a, b)!
    for (const q of [0, 0.25, 0.5, 1]) {
      const f = frame(q)
      expect(f.replaces).toEqual(['dynamic'])
      const faded = (f.marks ?? []).filter((m) => m.opacity !== undefined)
      const ring = (g0: SevenPlanetId) => faded.find((m) => m.cls === 'kx-rk kx-g' && m.data?.g === g0 && m.data?.loupe === undefined)
      expect(ring('Su')?.opacity).toBe(1 - q)
      expect(ring('Ma')?.opacity).toBe(q)
      // the marks both rings share (the band fills, the SAV bars, the sign spokes) carry no opacity
      const shared = (f.marks ?? []).filter((m) => m.opacity === undefined)
      expect(shared.length).toBeGreaterThan(0)
      expect(shared.some((m) => m.cls === 'kx-bar')).toBe(true)
      expect(faded.some((m) => m.cls === 'kx-bar')).toBe(false)
      // the frame is b's marks in b's order (opacity aside), with a's own marks among them at 1 − q
      const bare = (m: Mark & { opacity?: number }): string => JSON.stringify({ ...m, opacity: undefined })
      const inB = new Set(b.dynamic.map((m) => JSON.stringify(m)))
      const inA = new Set(a.dynamic.map((m) => JSON.stringify(m)))
      const marks = f.marks ?? []
      expect(marks.filter((m) => inB.has(bare(m))).map(bare)).toEqual(b.dynamic.map((m) => JSON.stringify(m)))
      const gone = marks.filter((m) => !inB.has(bare(m)))
      expect(gone.length).toBeGreaterThan(0)
      for (const m of gone) {
        expect(inA.has(bare(m))).toBe(true)
        expect(m.opacity).toBe(1 - q)
      }
      // the caption `BAV of Su · 48 points` gives way to Ma's, the new nodes hidden while the frame stands
      const said = (sfx: string) => (f.texts ?? []).filter((t) => t.id.startsWith('cap-tl1-') && t.id.endsWith(sfx)).map((t) => t.text)
      expect(said('-out')).toContain('Su')
      expect(said('-in')).toContain('Ma')
      expect(f.hideTexts).toContain('cap-tl1-1')
      for (const t of f.texts ?? []) expect(t.opacity).toBe(t.id.endsWith('-out') ? 1 - q : q)
    }
  })
})

// ---------------------------------------------------------------------------------------------- the layers (S10, 2A-3 and 2A-4)

type SectorMark = Extract<Mark, { t: 'sector' }>
/** The view instant of the layers' tests: 2026-12-12 12:00 UTC (a whole second: the chart at it is the instant's). */
const T = msToJd(Date.UTC(2026, 11, 12, 12))
/**
 * The chart at an instant at a place (the birthplace unless given), as the card asks it (kakshya/requests
 * `transitChartRequest`: the shared `transitInput`, `sensitivity: false`).
 */
const chartAt = (c: Pick<ChartResult, 'input' | 'settings'>, t: number, place: Place = c.input.place): ChartResult => computeChart(transitInput(place, t), c.settings, { sensitivity: false })
/** The sky at t as the card composes it (`pinsAt` over GO4's bucket and the chart at t); the next point as given. */
const skyOf = (c: ChartResult, inp: KxInput, t: number, next: KxNext = { kind: 'pending' }): { sky: KxSky; tc: ChartResult; maxErr: number } => {
  const w = bucketWindow(t)!
  const ts = transitSeries({ input: c.input, settings: c.settings, bodies: [...RINGS], startJdUt: w.start, endJdUt: w.end })
  const tc = chartAt(c, t)
  const pins = pinsAt(ts, tc, c.ashtakavarga, t, inp.open)
  expect(pins).not.toBeNull()
  return { sky: { status: 'done', pins: pins!, next }, tc, maxErr: Math.max(...ts.series.map((x) => x.maxErrorDeg)) }
}
const pinMarks = (s: Scene): PathMark[] => all(s).filter((m): m is PathMark => m.t === 'path' && m.cls.startsWith('kx-pin') && m.data?.tr !== undefined)
/** A text's farthest corner from the field's centre. */
const reach = (g: KxGeom, b: { x0: number; y0: number; x1: number; y1: number }): number => Math.hypot(Math.max(Math.abs(b.x0 - g.cx), Math.abs(b.x1 - g.cx)), Math.max(Math.abs(b.y0 - g.cy), Math.abs(b.y1 - g.cy)))
/** A box's nearest point's distance from the field's centre. */
const nearest = (g: KxGeom, b: { x0: number; y0: number; x1: number; y1: number }): number => Math.hypot(Math.max(b.x0 - g.cx, 0, g.cx - b.x1), Math.max(b.y0 - g.cy, 0, g.cy - b.y1))
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)
const SIGNS = Array.from({ length: 12 }, (_, s) => s)
type Bx = { x0: number; y0: number; x1: number; y1: number }
const boxOfPts = (P: readonly Pt[]): Bx => ({ x0: Math.min(...P.map((p) => p[0])), y0: Math.min(...P.map((p) => p[1])), x1: Math.max(...P.map((p) => p[0])), y1: Math.max(...P.map((p) => p[1])) })
/** An outline's pieces: a broken ring's `M…L…` pieces, or (a whole ring, drawn with arcs) its sampled loop. */
const ringPieces = (d: string, g: KxGeom, s: number, b: { rIn: number; rOut: number }): Pt[][] =>
  d.includes('A')
    ? [ringLoop(g, s, b)]
    : d
        .split('M')
        .filter(Boolean)
        .map((pc) => pc.split('L').map((xy) => xy.split(' ').map(Number) as unknown as Pt))
/**
 * A drawn pin's outline half width by its class, half the stroke the stylesheet paints (0 solid; the outline, the open
 * chevron and the dashed next point 0.75 in Graha, `.kx-g` 1.5 px, and 0.5 in Field, `.kx-f` 1 px).
 */
const pinOw = (cls: string): number => (cls.split(' ').includes('kx-pin-off') || cls.includes('kx-pin-unk') || cls.includes('kx-nx') ? (cls.includes('kx-f') ? 0.5 : 0.75) : 0)
/** Where the lines p + t·u and q + s·v meet. */
const meet = (p: Pt, u: Pt, q: Pt, v: Pt): Pt => {
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0])
  return [p[0] + t * u[0], p[1] + t * u[1]]
}
/** Ink as a polygon (a point or a segment for a degenerate one) and the width it reaches past it: a round-capped stroke is its centre segment and its half width. */
type Ink = { P: Pt[]; pad: number }
/** The distance from segment [a, b] to an ink (0 inside it). */
const inkDist = (a: Pt, b: Pt, k: Ink): number => Math.max(0, polyDist(a, b, k.P) - k.pad)
/**
 * A drawn pin's ink, read from its mark (its pieces, its class): the solid pin its triangle; a closed outline its
 * triangle's edges moved out by the half width, each corner where two moved edges meet (the miter join); the open
 * chevron its two sides, each a round-capped stroke of its half width, and the miter kite at its tip.
 */
const pinInkOf = (m: PathMark): Ink[] => {
  const ow = pinOw(m.cls)
  const P = m.pieces.length === 2 ? [m.pieces[0]![0]!, m.pieces[0]![1]!, m.pieces[1]![1]!] : [...m.pieces[0]!]
  if (ow === 0) return [{ P, pad: 0 }]
  const c: Pt = [(P[0]![0] + P[1]![0] + P[2]![0]) / 3, (P[0]![1] + P[1]![1] + P[2]![1]) / 3]
  // an edge a → b moved out (away from the centroid) by ow: a point on it and its direction
  const moved = (a: Pt, b: Pt): [Pt, Pt] => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    let n: Pt = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]
    if (n[0] * (c[0] - a[0]) + n[1] * (c[1] - a[1]) > 0) n = [-n[0], -n[1]]
    return [[a[0] + ow * n[0], a[1] + ow * n[1]], [b[0] - a[0], b[1] - a[1]]]
  }
  const E = [moved(P[0]!, P[1]!), moved(P[1]!, P[2]!), moved(P[2]!, P[0]!)]
  const grown = [meet(...E[2]!, ...E[0]!), meet(...E[0]!, ...E[1]!), meet(...E[1]!, ...E[2]!)]
  if (m.pieces.length !== 2) return [{ P: grown, pad: 0 }]
  const kite: Pt[] = [P[0]!, E[0]![0], grown[0]!, [P[0]![0] + (E[2]![0][0] - P[2]![0]), P[0]![1] + (E[2]![0][1] - P[2]![1])]]
  return [
    { P: [P[0]!, P[1]!], pad: ow },
    { P: [P[0]!, P[2]!], pad: ow },
    { P: kite, pad: 0 },
  ]
}

describe('S10-GO4: the transit pins (IN-kakshya §14)', () => {
  // three instants a week and a season apart, so solid and outline pins and covered strokes all occur
  const INSTANTS = [T, T + 7.3, T + 97.6]
  for (const F of SIZES)
    for (const p of [0, 1] as const)
      it(`S10-GO4 F = ${F}, ${p ? 'Field' : 'Graha'}: each pin's tip at its longitude (T-ANG 1e-9°), GO4's longitude within its maxErrorDeg (≤ 0.01°) of the chart's; its sign, slot, lord and point the gocara table's kakshyaRow (T-EQ); its ring's strokes 1.5 px of background from it, edge to edge; drawn strokes + the strokes it stands for = the BAV (T-COUNT); the audit passes`, () => {
        const c = charts.ref
        const av = c.ashtakavarga
        const inp = inputOf(c)
        const g = geomAt(inp, F)
        const hw = markWidth(p) / 2
        const said: string[] = []
        for (const t of INSTANTS) {
          const { sky, tc, maxErr } = skyOf(c, inp, t)
          expect(maxErr).toBeLessThanOrEqual(0.01)
          const { scene } = draw(inp, g, rest('Ju', { p, sky }))
          const pins = pinMarks(scene)
          expect(pins.map((m) => m.data?.tr)).toEqual(p ? [...RINGS] : ['Ju'])
          expect(scene.counts.pins).toBe(pins.length)
          for (const m of pins) {
            const b = String(m.data?.tr) as SevenPlanetId
            const pin = sky.pins[b]!
            expect(Math.abs(wrap180(pin.lon - tc.bodies[b].lon))).toBeLessThanOrEqual(maxErr + 1e-9)
            const P = m.pieces[0]!
            expect(Math.abs(wrap180(ang(g, P[0]!) - circleTheta(g.f, pin.lon)))).toBeLessThan(1e-9)
            const row = kakshyaRow(b, tc.bodies[b].lon, av)
            expect([m.data?.sign, m.data?.index, m.data?.lord, m.data?.point]).toEqual([row.sign, row.index, row.lord, row.bindu])
            expect(m.title).toBe(pinWords(pin))
            expect(m.cls).toBe(`${row.bindu ? 'kx-pin' : 'kx-pin kx-pin-off'} ${p ? 'kx-f' : 'kx-g'}`)
            const ow = row.bindu ? 0 : p ? 0.5 : 0.75
            const ring = ringPaths(scene, `kx-rk ${p ? 'kx-f' : 'kx-g'}`).find((x) => x.data?.g === b && x.data?.drop === undefined)!
            for (const q of ring.pieces) {
              expect(polyDist(q[0]!, q[1]!, P)).toBeGreaterThanOrEqual(R0.pinClear + hw + ow - 1e-6)
              expect(rad(g, q[0]!) - rad(g, q[1]!)).toBeLessThanOrEqual(0)
              expect(Math.abs(rad(g, q[1]!) - rad(g, q[0]!))).toBeGreaterThanOrEqual(MARK_MIN - 1e-6)
            }
            const covers = String(m.data?.cover ?? '').split(' ').filter(Boolean)
            for (const cv of covers) {
              const [cg, cc, cs, kind] = cv.split('|')
              expect([cg, kind]).toEqual([b, 'p'])
              expect(av.prastara[b][cc as keyof typeof av.prastara.Su][Number(cs)]).toBe(1)
            }
            expect(ring.pieces.length + covers.length).toBe(sum(av.bav[b]))
            expect(scene.counts[`covered:${b}`] ?? 0).toBe(covers.length)
            said.push(`${b} ${pin.lon.toFixed(2)} ${row.bindu ? 'point' : 'none'}${covers.length ? ` covers ${covers.length}` : ''}`)
          }
          audited(scene)
        }
        console.info(`S10-GO4 F = ${F} ${p ? 'Field' : 'Graha'}: ${said.join('; ')}`)
      })

  it('S10-GO4 an open slot (unknown time): the pin an open --caution chevron, `may hold a point`; the open stroke it stands for recorded `|o`, open strokes + those = the ring’s listed cells (ruling C9, T-COUNT)', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    const g = geomAt(inp, 488)
    const cells = cellKeys(c)
    const listed = [...cells].filter((k) => k.startsWith('Mo.')).length
    const said: string[] = []
    for (const C of ['As', 'Mo'] as const) {
      const index = KAKSHYA_ORDER.indexOf(C)
      // the first sign whose cell of C on the Moon's ring the engine lists: its slot is open
      const sign = SIGNS.find((s) => cells.has(`Mo.${C}.${s}`))!
      expect(sign).toBeDefined()
      for (const p of [0, 1] as const) {
        // a pin at the middle of that slot: over the open stroke there
        const pin = { g: 'Mo' as const, lon: slotMid(sign, index), sign, index, lord: C, point: null }
        const { scene } = draw(inp, g, rest('Mo', { p, sky: { status: 'done', pins: { Mo: pin }, next: { kind: 'unknown' } } }))
        const m = pinMarks(scene).find((x) => x.data?.tr === 'Mo')!
        expect(m.cls).toBe(`kx-pin kx-pin-unk ${p ? 'kx-f' : 'kx-g'}`)
        // its cue other than colour: an open chevron, its two sides from the tip, its base left out (IN-kakshya §14)
        const [a, b] = m.pieces
        expect(m.pieces).toHaveLength(2)
        expect([m.closed, m.stroked]).toEqual([false, true])
        expect(a![0]).toEqual(b![0])
        const P: Pt[] = [a![0]!, a![1]!, b![1]!]
        expect(m.title).toBe(`Transit Moon in ${signWords(sign)}, in the ${C === 'As' ? 'Lagna' : 'Moon'}’s slot: may hold a point`)
        expect(m.data?.point).toBe('o')
        // the open stroke under it: left out (recorded `|o`) where the pin leaves it under 6 × its half width, else cut
        // 1.5 px of background short of the pin, edge to edge
        const covers = String(m.data?.cover ?? '').split(' ').filter(Boolean)
        for (const cv of covers) expect(cv).toBe(`Mo|${C}|${sign}|o`)
        const open = ringPaths(scene, `kx-rk-o ${p ? 'kx-f' : 'kx-g'}`).find((x) => x.data?.g === 'Mo')!
        expect(open.pieces.length + covers.length).toBe(listed)
        for (const q of open.pieces) expect(polyDist(q[0]!, q[1]!, P)).toBeGreaterThanOrEqual(R0.pinClear + markWidth(p) / 2 + (p ? 0.5 : 0.75) - 1e-6)
        said.push(`${C} ${signWords(sign)} ${p ? 'Field' : 'Graha'} ${covers.length ? 'left out' : 'cut'}`)
        audited(scene)
      }
    }
    console.info(`S10-GO4 the open slot's stroke under its pin (${listed} listed cells on the Moon's ring): ${said.join(', ')}`)
  })

  it('S10-GO4 at 50 instants over a year (retrograde spans and sign ingresses among them), in both orientations and both directions, Graha and Field: each pin’s tip at wheelTheta(GO4’s Hermite λ) within 1e-9°, |Hermite − computeChart λ| ≤ its maxErrorDeg ≤ 0.01°, its slot the gocara table’s kakshyaRow (T-EQ)', () => {
    const c = charts.ref
    const av = c.ashtakavarga
    // 46 instants 8.2 days apart (whole seconds, 369 days), and the first sign ingress after T of four grahas, found by
    // bisection on the chart at whole seconds: the instant at which the chart first puts the graha in its next sign
    const SEC = 1 / 86400
    const signAt = (b: SevenPlanetId, t: number): number => Math.floor(chartAt(c, t).bodies[b].lon / 30)
    const ingress = (b: SevenPlanetId): number => {
      const s0 = signAt(b, T)
      let hi = T + 1
      while (signAt(b, hi) === s0) hi += 1
      let lo = hi - 1
      while (hi - lo > SEC) {
        const mid = msToJd(Math.round(jdToMs((lo + hi) / 2) / 1000) * 1000)
        if (mid <= lo || mid >= hi) break
        if (signAt(b, mid) === s0) lo = mid
        else hi = mid
      }
      return hi
    }
    const ingresses = (['Mo', 'Su', 'Me', 'Ve'] as const).map((b) => [b, ingress(b)] as const)
    const instants = [...Array.from({ length: 46 }, (_, i) => T + 8.2 * i), ...ingresses.map(([, t]) => t)]
    expect(instants).toHaveLength(50)
    expect(instants[45]! - T).toBeGreaterThanOrEqual(365)
    for (const [b, t] of ingresses) expect(signAt(b, t - SEC), `${b}'s ingress at JD ${t}`).not.toBe(signAt(b, t))
    // GO4 once per bucket, the chart once per instant (both independent of the frame)
    const series = new Map<number, ReturnType<typeof transitSeries>>()
    const seriesAt = (t: number): ReturnType<typeof transitSeries> => {
      const w = bucketWindow(t)!
      if (!series.has(w.start)) series.set(w.start, transitSeries({ input: c.input, settings: c.settings, bodies: [...RINGS], startJdUt: w.start, endJdUt: w.end }))
      return series.get(w.start)!
    }
    const retro = new Set<string>()
    let pinsChecked = 0
    let worstHermite = 0
    for (const t of instants) {
      const ts = seriesAt(t)
      const tc = chartAt(c, t)
      const maxErr = Math.max(...ts.series.map((x) => x.maxErrorDeg))
      expect(maxErr).toBeLessThanOrEqual(0.01)
      for (const b of RINGS) if (tc.bodies[b].speedLon < 0) retro.add(b)
      for (const orientation of ['aries-top', 'lagna-left'] as const)
        for (const direction of ['anticlockwise', 'clockwise'] as const) {
          const inp = inputOf(c, display({ orientation, direction }))
          const g = geomAt(inp, 488)
          const pins = pinsAt(ts, tc, av, t, inp.open)!
          for (const p of [0, 1] as const) {
            const { scene } = draw(inp, g, rest('Ju', { p, sky: { status: 'done', pins, next: { kind: 'pending' } } }))
            const drawn = pinMarks(scene)
            expect(drawn.map((m) => m.data?.tr)).toEqual(p ? [...RINGS] : ['Ju'])
            for (const m of drawn) {
              const b = String(m.data?.tr) as SevenPlanetId
              const pin = pins[b]!
              const err = Math.abs(wrap180(pin.lon - tc.bodies[b].lon))
              worstHermite = Math.max(worstHermite, err)
              expect(err, `${b} at JD ${t}`).toBeLessThanOrEqual(maxErr + 1e-9)
              expect(Math.abs(wrap180(ang(g, m.pieces[0]![0]!) - wheelTheta(pin.lon, orientation, direction, c.lagna.lon))), `${b} at JD ${t}, ${orientation} ${direction}`).toBeLessThan(1e-9)
              const row = kakshyaRow(b, tc.bodies[b].lon, av)
              expect([m.data?.sign, m.data?.index, m.data?.lord, m.data?.point]).toEqual([row.sign, row.index, row.lord, row.bindu])
              pinsChecked += 1
            }
          }
        }
    }
    // the year holds retrograde spans of the inner and the outer grahas (the pins are read there too)
    for (const b of ['Me', 'Ma', 'Ju', 'Sa'] as const) expect(retro.has(b), `${b} retrograde at some instant`).toBe(true)
    console.info(`S10-GO4 50 instants × 2 orientations × 2 directions × Graha and Field: ${pinsChecked} pins; retrograde at some instant ${[...retro].join(' ')}; ingresses ${ingresses.map(([b, t]) => `${b} ${new Date(jdToMs(t)).toISOString()}`).join(', ')}; the worst |Hermite − chart| ${worstHermite.toFixed(6)}°`)
  })

  it('S10-GO4 the loupe marks the transit’s slot by a 1 px tick at each of its edges on both rims of the mark band (never a fill), its lord 600 and titled; the Lagna’s lord keeps kx-lg, and the stylesheet keeps its --lagna ink under the transit’s weight', () => {
    const c = charts.ref
    const inp = inputOf(c)
    for (const F of [488, 388, 600])
      for (const idx of [KAKSHYA_ORDER.indexOf('As'), KAKSHYA_ORDER.indexOf('Su')]) {
        const g = geomAt(inp, F)
        const s = 7
        const pin = { g: 'Su' as const, lon: slotMid(s, idx), sign: s, index: idx, lord: KAKSHYA_ORDER[idx]!, point: 0 as const }
        const { scene } = draw(inp, g, rest('Su', { sign: s, sky: { status: 'done', pins: { Su: pin }, next: { kind: 'pending' } } }))
        const LR = g.LR
        expect(LR.fan).toBe(true)
        expect(all(scene).filter((m) => m.cls === 'kx-tw' && m.t !== 'path')).toEqual([])
        const tw = paths(scene, 'kx-tw')
        expect(tw).toHaveLength(1)
        expect([tw[0]!.closed, tw[0]!.stroked, tw[0]!.pieces.length]).toEqual([false, true, 4])
        const L = Math.min(5, 0.28 * (LR.markOut - LR.markIn))
        for (const q of tw[0]!.pieces) {
          const [r0, r1] = [rad(g, q[0]!), rad(g, q[1]!)]
          expect(Math.abs(Math.hypot(q[1]![0] - q[0]![0], q[1]![1] - q[0]![1]) - L)).toBeLessThan(1e-6)
          expect(Math.abs(r0 - LR.markIn) < 1e-6 || Math.abs(r1 - LR.markOut) < 1e-6).toBe(true)
        }
        const lord = scene.text.find((t) => t.id === `lord-${idx}`)!
        expect(lord.weight).toBe(600)
        expect(lord.cls).toBe(idx === 7 ? 'kx-lord kx-lg kx-tw-l' : 'kx-lord kx-tw-l')
        expect(lord.title).toBe(pinWords(pin))
        audited(scene)
      }
    // the transit's weight never takes the Lagna's ink: every rule that inks `.kx-tw-l` leaves out `.kx-lg`
    const css = readFileSync(resolve('src/renderer/src/styles/views/ashtakavarga.css'), 'utf8')
    const rules = [...css.matchAll(/([^{}]*kx-tw-l[^{}]*)\{([^}]*)\}/g)]
    expect(rules.length).toBeGreaterThan(0)
    for (const [, sel, body] of rules) if (/\bfill\s*:/.test(body!)) expect(sel, sel).toContain(':not(.kx-lg)')
  })

  it('S10-GO4 S10-AV1 the rows that wait on a request carry its name (`data-pending`: `transits` on the hub and the bottom-left row, `next point` on the bottom-right), so the cold view switch can time each named exception; none once landed', () => {
    const c = charts.ref
    const inp = inputOf(c)
    const g = geomAt(inp, 488)
    const pendingOf = (sc: Scene): string[] => sc.text.filter((t) => t.data?.pending !== undefined).map((t) => `${t.id.split('-').slice(0, 2).join('-')} ${String(t.data?.pending)}`)
    const waiting = draw(inp, g, rest('Su', { sign: null, sky: { status: 'pending', pins: {}, next: { kind: 'pending' } } })).scene
    expect([...new Set(pendingOf(waiting))].sort()).toEqual(['cap-bl0 transits', 'cap-br0 next point', 'ro-pending transits'])
    const { sky } = skyOf(c, inp, T)
    const landed = draw(inp, g, rest('Su', { sign: sky.pins.Su!.sign, sky: { ...sky, next: { kind: 'pending' } } })).scene
    expect([...new Set(pendingOf(landed))]).toEqual(['cap-br0 next point'])
    const done = draw(inp, g, rest('Su', { sign: sky.pins.Su!.sign, sky: { ...sky, next: { kind: 'none', end: '2400-01-01' } } })).scene
    expect(pendingOf(done)).toEqual([])
  })

  /**
   * The data's ink in a scene as polygons, read from the drawn marks (not from the layout's list): the field's marks and
   * open strokes at their widths (2 px Graha, 1.5 px Field, butt ends), its dots, the SAV bars, the Lagna radial's
   * pieces (1.5 px, butt ends; green-up review 2 found the ring running over it), and each pin's own ink (`pinInkOf`:
   * its triangle, its mitred outline, or the open chevron's sides and round ends).
   */
  const inkOf = (scene: Scene): Ink[] => {
    const out: Ink[] = []
    const strip = (a: Pt, b: Pt, hw: number): Pt[] => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, ny] = [(-(b[1] - a[1]) / L) * hw, ((b[0] - a[0]) / L) * hw]
      return [
        [a[0] + nx, a[1] + ny],
        [b[0] + nx, b[1] + ny],
        [b[0] - nx, b[1] - ny],
        [a[0] - nx, a[1] - ny],
      ]
    }
    for (const m of all(scene)) {
      if (m.t !== 'path') continue
      const cls = m.cls.split(' ')
      if ((cls[0] === 'kx-rk' || cls[0] === 'kx-rk-o') && m.data?.loupe === undefined && m.data?.g !== undefined) for (const pc of m.pieces) out.push({ P: strip(pc[0]!, pc[1]!, cls.includes('kx-f') ? 0.75 : 1), pad: 0 })
      else if (cls[0] === 'kx-dot' && m.data?.g !== undefined) out.push(...m.pieces.map((pc) => ({ P: [...pc], pad: 0 })))
      else if (cls[0] === 'kx-bar') out.push(...m.pieces.map((pc) => ({ P: [...pc], pad: 0 })))
      else if (cls[0] === 'kx-pin' && m.data?.key === undefined) out.push(...pinInkOf(m))
    }
    for (const l of lines(scene, 'kx-lg-l')) out.push({ P: strip(l.p0, l.p1, 0.75), pad: 0 })
    return out
  }
  /** A piece's length along its polyline. */
  const pieceLen = (pc: readonly Pt[]): number => pc.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - pc[i]![0], q[1] - pc[i]![1]), 0)

  for (const F of SIZES)
    it(`S10-GO4 F = ${F}: the keyboard’s ring keeps 1 px of background from every ink of data near it (its centreline 2 px from the marks, open strokes, dots, bars, the Lagna radial and the pins with their outlines), for each cell that holds the keyboard, in Graha and in Field, solid, outline, open and dashed pins, digits and rekhā-bindu; the transit cell’s ring is broken around its pin; every end of every break is 2 to 2.01 px from the nearest ink, one of the pin’s break from the pin’s own ink (its mitred outline, not its box), every piece at least 4 px; every other ring is whole (layers review 3, green-up review 2)`, () => {
      const said: string[] = []
      const pinEnds: string[] = []
      for (const [key, C, glyph] of [
        ['ref', null, 'digit'],
        ['ref', null, 'rekha-bindu'],
        ['chennai1980', 'As', 'digit'],
      ] as const) {
        const c = charts[key]
        const inp = inputOf(c, display({ glyph }))
        const g = geomAt(inp, F)
        let sky: KxSky
        if (C) {
          const index = KAKSHYA_ORDER.indexOf(C)
          sky = { status: 'done', pins: { Mo: { g: 'Mo', lon: slotMid(4, index), sign: 4, index, lord: C, point: null } }, next: { kind: 'unknown' } }
        } else {
          const base = skyOf(c, inp, T).sky
          sky = { ...base, next: { kind: 'at', g: 'Mo', sign: (base.pins.Mo!.sign + 6) % 12, index: 2, lord: 'Ma', back: false, date: '2027-01-01', countdown: 'in 20 d', said: 'in 20 days', exact: '20 days', same: false } }
        }
        for (const p of [0, 1] as const) {
          const bs = bands(p, RINGS.indexOf('Mo'), g.k)
          const idle = draw(inp, g, rest('Mo', { p, sky })).scene
          // no cell holds the keyboard: every ring is its whole outline
          for (const h of idle.hit) expect(h.outline!.includes('A'), h.key).toBe(true)
          const ink = inkOf(idle)
          // the cells that hold the keyboard in turn: Graha's twelve; in Field the Moon's ring and each ring's pin cell
          const cells = p ? [...SIGNS.map((s) => `Mo:${s}`), ...RINGS.filter((x) => sky.pins[x]).map((x) => `${x}:${sky.pins[x]!.sign}`)] : SIGNS.map((s) => `Mo:${s}`)
          let least = Infinity
          let broken = 0
          let endsCut = 0
          for (const k of [...new Set(cells)]) {
            const { scene } = draw(inp, g, rest('Mo', { p, sky, kbd: k }))
            const h = scene.hit.find((x) => x.key === k)!
            const b = bs.find((x) => x.g === h.data?.g)!
            const s = Number(h.data?.s)
            // the other rings stay whole while this one holds the keyboard
            for (const o of scene.hit) if (o.key !== k) expect(o.outline!.includes('A'), o.key).toBe(true)
            if (!h.outline!.includes('A')) broken++
            // a broken ring is cut where it comes within 2 px of the nearest ink, not short of it: every end of every
            // piece 2 to 2.01 px from that ink
            if (!h.outline!.includes('A'))
              for (const pc of ringPieces(h.outline!, g, s, b)) {
                // no speck: every piece at least twice the ring's 2 px stroke (§8)
                expect(pieceLen(pc), `${key} ${k} piece`).toBeGreaterThanOrEqual(4 - 1e-9)
                for (const q of [pc[0]!, pc[pc.length - 1]!]) {
                  const d = Math.min(...ink.map((x) => inkDist(q, q, x)))
                  expect(d, `${key} ${k} end`).toBeGreaterThanOrEqual(2 - 1e-6)
                  expect(d, `${key} ${k} end`).toBeLessThanOrEqual(2.01)
                  endsCut++
                }
              }
            // the ring's nearest approach to any ink in this cell, held once (every segment against every ink)
            let near = { d: Infinity, at: '' }
            for (const pc of ringPieces(h.outline!, g, s, b))
              for (let i = 1; i < pc.length; i++)
                for (const x of ink) {
                  const d = inkDist(pc[i - 1]!, pc[i]!, x)
                  if (d < near.d) near = { d, at: `${key} ${k} segment ${i}` }
                }
            expect(near.d, near.at).toBeGreaterThanOrEqual(2 - 1e-6)
            least = Math.min(least, near.d - 2)
          }
          // the cell the Moon's pin stands in breaks its ring around it (the keyboard's first cell, §14), cut where it
          // comes within 2 px of the pin's own ink (layers review 3 found it cut around the pin's axis-aligned box, wider
          // on one side)
          const ownScene = draw(inp, g, rest('Mo', { p, sky, kbd: `Mo:${sky.pins.Mo!.sign}` })).scene
          const own = ownScene.hit.find((h) => h.key === `Mo:${sky.pins.Mo!.sign}`)!
          const pinInk = pinInkOf(pinMarks(ownScene).find((m) => m.data?.tr === 'Mo')!)
          const toPin = (a: Pt, b: Pt = a): number => Math.min(...pinInk.map((k) => inkDist(a, b, k)))
          const ownB = bs.find((x) => x.g === 'Mo')!
          const loop = ringLoop(g, sky.pins.Mo!.sign, ownB)
          // broken around the pin where it comes within 2 px of the whole ring; where it stands farther no end of a break
          // stands by it (the close-out wave: at F = 388 in Graha the solid pin stands 2.06 px from the ring, and the break
          // this held there was the arcs' cut at the marks' corners, §8)
          const pinNear = Math.min(...loop.slice(1).map((q, i) => toPin(loop[i]!, q))) < 2
          const byPin = own.outline!.includes('A') ? [] : ringPieces(own.outline!, g, sky.pins.Mo!.sign, ownB).flatMap((pc) => [pc[0]!, pc[pc.length - 1]!]).filter((q) => toPin(q) < 3)
          if (!pinNear) expect(byPin, `${key} ${glyph} ${p ? 'Field' : 'Graha'}`).toEqual([])
          // where the pin comes within 2 px of the whole ring, an end of the break stands 2 to 2.01 px from the pin's own
          // ink (the other side may be cut first by a mark of the cell, which the ends above hold)
          if (pinNear) {
            expect(own.outline!.includes('A')).toBe(false)
            expect(byPin.length, `${key} ${p ? 'Field' : 'Graha'}`).toBeGreaterThanOrEqual(1)
            for (const q of byPin) {
              expect(toPin(q)).toBeGreaterThanOrEqual(2 - 1e-6)
              expect(toPin(q)).toBeLessThanOrEqual(2.01)
            }
            pinEnds.push(`${key} ${p ? 'Field' : 'Graha'} ${byPin.map((q) => toPin(q).toFixed(3)).join('/')}`)
          } else pinEnds.push(`${key} ${p ? 'Field' : 'Graha'} the pin over 2 px from its ring, no break by it`)
          said.push(`${key} ${glyph} ${p ? 'Field' : 'Graha'} ${least.toFixed(2)} (${broken} of ${new Set(cells).size} broken, ${endsCut} ends)`)
        }
      }
      console.info(`S10-GO4 F = ${F} the keyboard ring's least clearance past 1 px from the data's ink: ${said.join(', ')}; the pin's break ends from its ink: ${pinEnds.join(', ')}`)
    })

  // green-up review 2, shot 221 (1280, Chennai 1980 with its time unknown, Field, the ring on Su:Sc beside the Sun's open
  // chevron pin): a 2.5 × 2 px piece of ring stood between two breaks, apart from the ring. Wave-3 review 1, shot 211
  // (1440, Graha, the same cell, the keys' first): a 6 px piece stood between the breaks at the chevron's two ends, about
  // 1.7 px outside its missing base, so the open pin read as a closed one with an accent base (§8)
  it('S10-GO4 the keyboard’s ring leaves no speck and draws no base under the open pin: Chennai 1980 with its time unknown at the e2e’s instant, Field and Graha at 1440 and 1280 (F = 488 and 388; 477 and 377 beside a classic bar), every cell: every piece of a broken ring at least 4 px, its ends 2 to 2.01 px from the nearest ink; no piece within 2 px of the open chevron’s missing base, as of its ink, where Su:Sc’s whole ring comes nearer', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    const { sky } = skyOf(c, inp, T)
    // the case the reviews shot: the Sun's pin in Sc (s = 7), an open slot's chevron
    expect(sky.pins.Su?.sign).toBe(7)
    expect(sky.pins.Su?.point).toBeNull()
    const said: string[] = []
    const across: string[] = []
    for (const w of [BODY['1440'].w, BODY['1280'].w, BODY.bar1440.w, BODY.bar1280.w])
      for (const p of [1, 0] as const) {
        const g = fitted(inp, w)
        const bs = bands(p, RINGS.indexOf('Su'), g.k)
        const idle = draw(inp, g, rest('Su', { p, sky })).scene
        const ink = inkOf(idle)
        // the open chevron's missing base, a round-capped stroke of its outline's width between its two ends, as the
        // closed pin draws it
        const pin = pinMarks(idle).find((m) => m.data?.tr === 'Su')!
        expect(pin.cls.split(' ')).toContain('kx-pin-unk')
        expect(pin.pieces.length).toBe(2)
        const base: Ink = { P: [pin.pieces[0]![1]!, pin.pieces[1]![1]!], pad: pinOw(pin.cls) }
        const cells = p ? RINGS.flatMap((x) => SIGNS.map((s) => `${x}:${s}`)) : SIGNS.map((s) => `Su:${s}`)
        let pieces = 0
        let least = Infinity
        for (const k of cells) {
          const h = draw(inp, g, rest('Su', { p, sky, kbd: k })).scene.hit.find((x) => x.key === k)!
          if (h.outline!.includes('A')) continue
          const s = Number(h.data?.s)
          const b = bs.find((x) => x.g === h.data?.g)!
          const pcs = ringPieces(h.outline!, g, s, b)
          for (const pc of pcs) {
            expect(pieceLen(pc), `F = ${g.F} ${k}`).toBeGreaterThanOrEqual(4 - 1e-9)
            for (const q of [pc[0]!, pc[pc.length - 1]!]) {
              const d = Math.min(...ink.map((x) => inkDist(q, q, x)))
              expect(d, `F = ${g.F} ${k} end`).toBeGreaterThanOrEqual(2 - 1e-6)
              expect(d, `F = ${g.F} ${k} end`).toBeLessThanOrEqual(2.01)
            }
            least = Math.min(least, pieceLen(pc))
            pieces++
          }
          // no ring, its own cell's or a neighbour's, runs within 2 px of the open pin's missing base
          const drawn = Math.min(...pcs.flatMap((pc) => pc.slice(1).map((q, i) => inkDist(pc[i]!, q, base))))
          expect(drawn, `F = ${g.F} ${p ? 'Field' : 'Graha'} ${k}, the ring from the open pin's base`).toBeGreaterThanOrEqual(2 - 1e-6)
          if (k !== 'Su:7') continue
          // the pin's own cell: the whole ring's nearest approach to the base against the drawn pieces'
          const loop = ringLoop(g, s, b)
          const whole = Math.min(...loop.slice(1).map((q, i) => inkDist(loop[i]!, q, base)))
          across.push(`F = ${g.F} ${p ? 'Field' : 'Graha'} ${whole.toFixed(2)} → ${drawn.toFixed(2)}`)
        }
        said.push(`F = ${g.F} ${p ? 'Field' : 'Graha'}: ${pieces} pieces, the shortest ${least.toFixed(2)} px`)
      }
    // the Su:Sc ring would cross the opening in every case: the whole ring within 2 px of the base
    expect(across.filter((x) => Number(x.split(' ')[4]) < 2).length, across.join('; ')).toBe(across.length)
    console.info(`S10-GO4 the keyboard ring's pieces on Chennai 1980 (time unknown) at 2026-12-12 12:00 UT: ${said.join('; ')}; the Su:Sc ring's least distance from the open chevron's missing base, whole → as drawn: ${across.join('; ')}`)
  })

  /** A drawn stroke's half width by its class (the stylesheet's widths): every class the field strokes is listed. */
  const strokeHw = (cls: string): number => {
    const c = cls.split(' ')
    if (c[0] === 'kx-rk' || c[0] === 'kx-rk-o') return c.includes('kx-g') ? 1 : 0.75
    const hw = ({ 'inst-fu': 0.5, 'inst-fr': 0.5, 'kx-mean': 0.5, 'kx-tk': 0.5, 'kx-tw': 0.5, 'kx-lane': 0.5, 'kx-band': 0.5, 'kx-vy': 0.5, 'kx-arw': 0.5, 'kx-cv': 0.5, 'kx-ub': 0.5, 'kx-lg-l': 0.75, 'kx-lgv': 1 } as Record<string, number>)[c[0]!]
    if (hw === undefined) throw new Error(`no stroke width for ${cls}`)
    return hw
  }
  /** The distance from segment [a, b] to circle m's line (0 where it crosses). */
  const ringGap = (a: Pt, b: Pt, m: { cx: number; cy: number; r: number }): number => {
    const c: Pt = [m.cx, m.cy]
    const near = polyDist(c, c, [a, b])
    const far = Math.max(Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(b[0] - c[0], b[1] - c[1]))
    return m.r < near ? near - m.r : m.r > far ? m.r - far : 0
  }
  /**
   * The ink of every drawn mark and text but one, each as the distance from a segment to its ink's edge, named: strokes
   * at their half widths, fills (bars, dots, lanes, chips) as their polygons, the pins as `pinInkOf` reads them, the texts
   * as their boxes. A sector is a fill the ink stands on (the bands, the loupe's and the linked washes): it is the
   * background, and none is stroked.
   */
  const inksBut = (scene: Scene, except: Mark): { name: string; gap: (a: Pt, b: Pt) => number }[] => {
    const out: { name: string; gap: (a: Pt, b: Pt) => number }[] = []
    const seg = (name: string, P: Pt[], pad: number): void => void out.push({ name, gap: (a, b) => Math.max(0, polyDist(a, b, P) - pad) })
    for (const m of all(scene)) {
      if (m === except) continue
      if (m.t === 'sector') {
        expect(m.stroked, m.cls).toBe(false)
        continue
      }
      if (m.t === 'path' && m.cls.startsWith('kx-pin')) for (const k of pinInkOf(m)) out.push({ name: m.cls, gap: (a, b) => inkDist(a, b, k) })
      else if (m.t === 'circle') {
        const hw = strokeHw(m.cls)
        out.push({ name: `${m.cls} r ${m.r.toFixed(2)}`, gap: (a, b) => Math.max(0, ringGap(a, b, m) - hw) })
      } else if (m.t === 'line') seg(m.cls, [m.p0, m.p1], strokeHw(m.cls))
      else if (m.t === 'rect') seg(m.cls, [[m.x, m.y], [m.x + m.w, m.y], [m.x + m.w, m.y + m.h], [m.x, m.y + m.h]], m.stroked ? strokeHw(m.cls) : 0)
      else if (m.t === 'path') {
        const pad = m.stroked ? strokeHw(m.cls) : 0
        for (const pc of m.pieces)
          if (m.closed || !m.stroked) seg(m.cls, [...pc], pad)
          else pc.slice(1).forEach((q, i) => seg(m.cls, [pc[i]!, q], pad))
      } else throw new Error(`a ${m.t} mark, ${m.cls}`)
    }
    for (const t of scene.text) seg(`text “${t.text}”`, [[t.box.x0, t.box.y0], [t.box.x1, t.box.y0], [t.box.x1, t.box.y1], [t.box.x0, t.box.y1]], 0)
    return out
  }

  // wave-3 review 2, shots 207, 211, 217 and 221 of S10-w3-b2rev1-r2: the band's outer edge, a whole circle, ran across
  // the open chevron's opening (its ink 0.25 px from the chevron's ends' in Field at F = 477, 0.5 px in the opened card,
  // 0.75 px in Graha), and in Graha a slot tick crossed it, so the open pin read as a closed triangle, told from the
  // no-point pin by hue alone (§14). The test before measured only the opening between the ends.
  it('S10-GO4 the open pin’s chevron stays open in the drawing: its opening (the base less its outline) ≥ 2 px of background in Graha and wherever Field holds in place, its two sides from the tip and no base; no ink but its own within 1 px of background of its missing base (the ring edges, the slot ticks, the spokes, the marks, every other stroke, fill and text) at F = 600, 488, 477, 388, 377 and the least in-place Field, in Graha and Field; the edge it stands on broken 1 to 1.01 px past its ink, every other edge whole', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    // the least field at which Field holds in place (fieldScale ≥ PIN_LEGIBLE), stepping down from 1440's 488
    let least = 488
    while (geomAt(inp, least - 1).holds) least -= 1
    expect(geomAt(inp, least).holds).toBe(true)
    // the Sun's pin at the e2e's instant (Sc, in the Moon's slot: an open cell) and a Moon's pin in Siṃha's Lagna slot
    const { sky: real } = skyOf(c, inp, T, { kind: 'unknown' })
    expect(real.pins.Su?.point).toBeNull()
    const index = KAKSHYA_ORDER.indexOf('As')
    const made: KxSky = { status: 'done', pins: { Mo: { g: 'Mo', lon: slotMid(4, index), sign: 4, index, lord: 'As', point: null } }, next: { kind: 'unknown' } }
    const opening: string[] = []
    const across: string[] = []
    for (const [who, sky] of [
      ['Su', real],
      ['Mo', made],
    ] as const)
      for (const F of [least, ...SIZES])
        for (const p of [0, 1] as const) {
          const g = geomAt(inp, F)
          const where = `${who} F = ${F} ${p ? 'Field' : 'Graha'}`
          const { scene } = draw(inp, g, rest(who, { p, sky }))
          const pin = pinMarks(scene).find((m) => m.data?.tr === who)!
          expect(pin.cls).toBe(`kx-pin kx-pin-unk ${p ? 'kx-f' : 'kx-g'}`)
          expect(pin.pieces).toHaveLength(2)
          expect(pin.closed).toBe(false)
          const [sa, sb] = pin.pieces as Pt[][]
          expect(sa![0]).toEqual(sb![0])
          const ow = pinOw(pin.cls)
          const [a, b] = [sa![1]!, sb![1]!]
          const open = Math.hypot(a[0] - b[0], a[1] - b[1]) - 2 * ow
          if (p === 0 || g.holds) expect(open, where).toBeGreaterThanOrEqual(2 - 1e-9)
          if (who === 'Mo' && p === 1) opening.push(`F = ${F}: ${open.toFixed(2)} px`)
          // no other ink within 1 px of background of the missing base, a round-capped stroke of ow between the ends
          const inks = inksBut(scene, pin)
          const gaps = inks.map((k) => k.gap(a, b) - ow)
          const i = gaps.indexOf(Math.min(...gaps))
          expect(gaps[i]!, `${where}: ${inks[i]!.name}`).toBeGreaterThanOrEqual(1 - 1e-6)
          // the edge the pin stands on: drawn in pieces whose ends stand 1.5 px (its half width and 1 px) from the pin's
          // ink, its missing base included, and no more; every other edge a whole circle
          const bds = bands(p, RINGS.indexOf(who), g.k).filter((x) => x.rOut - x.rIn > 0.25)
          const rOut = bds.find((x) => x.g === who)!.rOut
          const radii = bds.flatMap((x) => [x.rIn, x.rOut]).filter((r, j, rs) => rs.findIndex((q) => Math.abs(q - r) < 0.01) === j)
          const broken = all(scene).filter((m): m is PathMark => m.t === 'path' && m.cls === 'inst-fu' && m.pieces.every((pc) => pc.every((q) => Math.abs(rad(g, q) - rOut) < 1)))
          const whole = all(scene).filter((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && m.cls === 'inst-fu')
          expect(broken, where).toHaveLength(1)
          // on the circle: its points at most 1 px apart, the cut ends on a chord (a sagitta under 1/(8r) px)
          for (const pc of broken[0]!.pieces) for (const q of pc) expect(Math.abs(rad(g, q) - rOut), where).toBeLessThan(1 / (8 * rOut) + 1e-9)
          expect(whole.map((m) => m.r).sort((x, y) => x - y)).toEqual(radii.filter((r) => Math.abs(r - rOut) >= 0.01).sort((x, y) => x - y))
          const own = [...pinInkOf(pin), { P: [a, b], pad: ow }]
          for (const pc of broken[0]!.pieces)
            for (const q of [pc[0]!, pc[pc.length - 1]!]) {
              const d = Math.min(...own.map((k) => inkDist(q, q, k)))
              expect(d, `${where} the edge's end`).toBeGreaterThanOrEqual(1.5 - 1e-6)
              expect(d, `${where} the edge's end`).toBeLessThanOrEqual(1.51)
            }
          // the whole circle's ink against the base's (what the edge drew before), and as drawn
          const was = ringGap(a, b, { cx: g.cx, cy: g.cy, r: rOut }) - 0.5 - ow
          if (who === 'Su' && F !== least) across.push(`${where} ${was.toFixed(2)} → ${gaps[i]!.toFixed(2)} (${inks[i]!.name})`)
          audited(scene)
        }
    console.info(`S10-GO4 the open chevron's opening in Field (the least in-place F ${least}): ${opening.join(', ')}; the nearest other ink to the Sun's open pin's missing base, the whole edge's → as drawn: ${across.join('; ')}`)
  })

  // wave-3 review 2: in Graha a slot tick at the rim ran into the pin (across the open chevron's opening, into the
  // no-point pin's hollow) at nearly every instant (§2, §14)
  it('S10-GO4 the slot ticks at the rims keep 1 px of background from every pin’s ink (solid, outline, open and dashed) at 23 instants over a year, the reference chart and Chennai 1980 with its time unknown, in Graha (every graha’s ring, its next point dashed) and Field, at F = 600, 488 and 377: a tick a pin comes near is cut 1.5 to 1.51 px (its half width and 1 px) from the pin’s ink, a piece under 1.5 px left out; every other tick whole on its boundary; the spokes and the Lagna radial 1 px of background from it too', () => {
    let pins = 0
    let nearWhole = 0
    let cut = 0
    let left = 0
    for (const c of [charts.ref, charts.chennai1980]) {
      const inp = inputOf(c)
      const series = new Map<number, ReturnType<typeof transitSeries>>()
      for (let i = 0; i < 23; i++) {
        const t = T + 16.4 * i
        const w = bucketWindow(t)!
        if (!series.has(w.start)) series.set(w.start, transitSeries({ input: c.input, settings: c.settings, bodies: [...RINGS], startJdUt: w.start, endJdUt: w.end }))
        const at = pinsAt(series.get(w.start)!, chartAt(c, t), c.ashtakavarga, t, inp.open)!
        for (const F of [600, 488, 377] as const) {
          const g = geomAt(inp, F)
          for (const [focus, p] of [...RINGS.map((x) => [x, 0] as const), ['Su', 1] as const]) {
            const pin = at[focus]!
            const next: KxNext = p ? { kind: 'unknown' } : { kind: 'at', g: focus, sign: (pin.sign + 1 + (i % 11)) % 12, index: i % NS, lord: KAKSHYA_ORDER[i % NS]!, back: false, date: '2027-01-01', countdown: 'in 20 d', said: 'in 20 days', exact: '20 days', same: false }
            const { scene } = draw(inp, g, rest(focus, { p, sky: { status: 'done', pins: at, next } }))
            const drawn = all(scene).filter((m): m is PathMark => m.t === 'path' && m.cls.startsWith('kx-pin') && m.data?.key === undefined)
            pins += drawn.length
            // each pin's ink, the open chevron's missing base included (a tick across the opening would draw the base)
            const ink = drawn.flatMap((m) => [...pinInkOf(m), ...(m.pieces.length === 2 ? [{ P: [m.pieces[0]![1]!, m.pieces[1]![1]!], pad: pinOw(m.cls) }] : [])])
            const gapOf = (x: Pt, y: Pt): number => Math.min(...ink.map((k) => inkDist(x, y, k)))
            // the spokes and the Lagna radial: 1 px of background from every pin's ink (they break around its box)
            for (const [cls, hw] of [
              ['inst-fr', 0.5],
              ['kx-lg-l', 0.75],
            ] as const)
              for (const l of lines(scene, cls)) expect(gapOf(l.p0, l.p1) - hw, `F = ${F} ${focus} ${p} ${cls}`).toBeGreaterThanOrEqual(1 - 1e-6)
            const bds = bands(p, RINGS.indexOf(focus), g.k).filter((x) => x.rOut - x.rIn > 0.25)
            const rims = { out: [Math.max(...bds.map((x) => x.rOut)) - 4, Math.max(...bds.map((x) => x.rOut))], in: [Math.min(...bds.map((x) => x.rIn)), Math.min(...bds.map((x) => x.rIn)) + 4] } as const
            for (const tk of paths(scene, 'kx-tk').filter((m) => m.data?.ticks === 'out' || m.data?.ticks === 'in')) {
              const [r0, r1] = rims[tk.data!.ticks as 'out' | 'in']
              const vals = (tk.frame as { path: readonly (readonly { v: number }[])[] }).path
              for (let s = 0; s < 12; s++)
                for (let j = 1; j < NS; j++) {
                  const lon = slotLon(s, j)
                  const [ta, tz] = [polarAt(g, lon, r0), polarAt(g, lon, r1)]
                  const mine = tk.pieces.filter((_, k) => Math.abs(vals[k]![0]!.v - lon) < 1e-9)
                  // the layout's round ends are 32-gons about the cap, outside it by under 0.005·ow (`pinInk`): a tick
                  // that far nearer may be cut
                  const whole = gapOf(ta, tz)
                  if (whole >= 1.5 && whole < 1.5 + 0.005 * 0.75) continue
                  if (whole >= 1.5) {
                    // a tick no pin comes near: whole, on its boundary
                    expect(mine).toHaveLength(1)
                    for (const [q, want] of [
                      [mine[0]![0]!, ta],
                      [mine[0]![1]!, tz],
                    ] as const)
                      expect(Math.hypot(q[0] - want[0], q[1] - want[1])).toBeLessThan(1e-9)
                    continue
                  }
                  nearWhole++
                  if (!mine.length) left++
                  else cut++
                  for (const pc of mine) {
                    expect(pieceLen(pc), `F = ${F} ${focus} ${p} λ ${lon}`).toBeGreaterThanOrEqual(1.5 - 1e-9)
                    expect(gapOf(pc[0]!, pc[1]!), `F = ${F} ${focus} ${p} λ ${lon}`).toBeGreaterThanOrEqual(1.5 - 1e-6)
                    for (const q of pc) {
                      const own = Math.min(Math.hypot(q[0] - ta[0], q[1] - ta[1]), Math.hypot(q[0] - tz[0], q[1] - tz[1]))
                      if (own > 1e-9) expect(gapOf(q, q), `F = ${F} ${focus} ${p} λ ${lon}: a cut end`).toBeLessThanOrEqual(1.51)
                      expect(Math.abs(wrap180(ang(g, q) - ang(g, ta)))).toBeLessThan(1e-9)
                    }
                  }
                }
            }
          }
        }
      }
    }
    expect(nearWhole).toBeGreaterThan(0)
    console.info(`S10-GO4 the slot ticks against ${pins} pins: ${nearWhole} whole ticks would come within 1 px of background of a pin's ink; drawn, ${cut} cut there and ${left} left out (under 1.5 px), none nearer`)
  })

  it('R-R: while no cell holds the keyboard, a landing series changes no hit target and no ring (the cold view switch’s `standsWhereItStood`; layers review 3 found the ring under the landing pin re-broken at 1280)', () => {
    const c = charts.ref
    const inp = inputOf(c)
    const { sky } = skyOf(c, inp, T)
    for (const w of [BODY['1440'].w, BODY['1280'].w, BODY.bar1440.w, BODY.bar1280.w]) {
      const g = fitted(inp, w)
      const pending = draw(inp, g, rest('Su', { sign: null, sky: { status: 'pending', pins: {}, next: { kind: 'pending' } } })).scene
      const done = draw(inp, g, rest('Su', { sign: sky.pins.Su!.sign, sky })).scene
      expect(done.hit.map((h) => [h.key, h.outline, h.data?.cell])).toEqual(pending.hit.map((h) => [h.key, h.outline, h.data?.cell]))
    }
  })

  it('S10-GO4 the pins’ key: its items ` · ` apart, each gap at least twice a pin’s gap to its own word; the open state one name, `may hold a point`, in the key and the transit row', () => {
    for (const [key, open] of [
      ['ref', false],
      ['chennai1980', true],
    ] as const) {
      const c = charts[key]
      const inp = inputOf(c)
      const g = fitted(inp, BODY['1440'].w)
      const index = KAKSHYA_ORDER.indexOf('As')
      const sky: KxSky = open ? { status: 'done', pins: { Mo: { g: 'Mo', lon: slotMid(4, index), sign: 4, index, lord: 'As', point: null } }, next: { kind: 'unknown' } } : skyOf(c, inp, T, { kind: 'pending' }).sky
      const { scene } = draw(inp, g, rest('Mo', { sky }))
      const keyLine = scene.text.filter((t) => t.data?.foot === 'bl' && t.data?.line === 1)
      expect(keyLine.map((t) => t.text).join(' ')).toBe(open ? 'point · no point · may hold a point' : 'point · no point · next point')
      if (open) expect(scene.text.filter((t) => t.data?.foot === 'bl' && t.data?.line === 0).map((t) => t.text).join(' ')).toBe(`${inp.labels.lord('Mo')} in ${inp.labels.sign[4]} · kakṣyā of ${inp.labels.lord('As')} · may hold a point`)
      const keyPins = all(scene).filter((m): m is PathMark => m.t === 'path' && m.data?.key !== undefined)
      expect(keyPins.map((m) => m.data?.key)).toEqual(open ? ['on', 'off', 'unk'] : ['on', 'off', 'nx'])
      // the key's glyphs are the field's: the open state an open chevron (two sides, no base), the others closed
      expect(keyPins.map((m) => [m.pieces.length, m.closed])).toEqual(open ? [[1, true], [1, true], [2, false]] : [[1, true], [1, true], [1, true]])
      const words = keyLine.filter((t) => t.text !== '·')
      keyPins.forEach((m, i) => {
        const b = boxOfPts(m.pieces.flat())
        const own = words[i]!
        const glyphGap = own.box.x0 - b.x1
        expect(glyphGap).toBeGreaterThan(0)
        if (i > 0) expect(b.x0 - words[i - 1]!.box.x1).toBeGreaterThanOrEqual(2 * glyphGap)
      })
      audited(scene)
    }
  })

  it('S10-GO4 R-R: no pin until both requests have landed; the hub says `transits: computing` in the loupe’s place while its default sign is pending, and the bottom-left caption names the state', () => {
    const inp = inputOf(charts.ref)
    const g = geomAt(inp, 488)
    for (const status of ['pending', 'failed'] as const) {
      const { scene } = draw(inp, g, rest('Su', { sign: status === 'pending' ? null : 0, sky: { status, pins: {}, next: { kind: 'pending' } } }))
      expect(pinMarks(scene)).toEqual([])
      const bl = scene.text.filter((t) => t.id.startsWith('cap-bl0-')).map((t) => t.text).join(' ')
      expect(bl).toBe(status === 'pending' ? 'transits: computing' : 'transits: could not be computed')
      const pend = scene.text.find((t) => t.id === 'ro-pending')
      expect(pend?.text).toBe(status === 'pending' ? 'transits: computing' : undefined)
      expect(scene.counts.loupe ?? 0).toBe(status === 'pending' ? 0 : 1)
      audited(scene)
    }
  })

  for (const F of SIZES)
    it(`S10-GO4 S10-AV1 F = ${F}: the bottom captions in every state (the transit, the key; the next point: at, re-entering from the slot's end, none, computing, failed, needs the birth time) inside the fitted body, CAP_HUG from the rim, the right stack above the left where they would meet; the next pin dashed at its slot's middle (T-ANG) in Graha only; the audit passes`, () => {
      const c = charts.ref
      const inp = inputOf(c)
      const g = fitted(inp, F === 600 ? BODY.opened1280.w : F)
      const zone = displayZone(c.input, c.time, display())
      const nx = nextKakshyaBindu({ input: c.input, settings: c.settings, body: 'Ju', jdUt: T })
      expect(nx.next).not.toBeNull()
      const n = nx.next!
      const cd = formatCountdown(T, n.jdUt, zone)
      const widestDate = inp.dateSamples.reduce((a, x) => (measure(x, 10, 600) > measure(a, 10, 600) ? x : a))
      const nexts: KxNext[] = [
        { kind: 'at', g: 'Ju', sign: n.sign, index: n.slot, lord: n.lord as AvContributor, back: n.motion === 'retrograde', date: fmtDate(n.jdUt, zone, display()), countdown: cd.text, said: countdownWords(cd.text), exact: cd.exact, same: false },
        { kind: 'at', g: 'Ju', sign: 11, index: 7, lord: 'As', back: true, date: widestDate, countdown: 'in 99999 d', said: 'in 99999 days', exact: '99999 days', same: true },
        { kind: 'none', end: widestDate },
        { kind: 'pending' },
        { kind: 'failed' },
        { kind: 'unknown' },
      ]
      const { sky } = skyOf(c, inp, T)
      // a next point half the sky from the transit (its pin never near the transit's): the dashed pin is drawn
      const far: KxNext = { kind: 'at', g: 'Ju', sign: (sky.pins.Ju!.sign + 6) % 12, index: 2, lord: 'Ma', back: false, date: widestDate, countdown: 'in 180 d', said: 'in 180 days', exact: '180 days', same: false }
      nexts.push(far)
      for (const next of nexts)
        for (const p of [0, 1] as const) {
          const { scene } = draw(inp, g, rest('Ju', { p, sky: { ...sky, next } }))
          const rows = scene.text.filter((t) => t.id.startsWith('cap-bl') || t.id.startsWith('cap-br'))
          expect(rows.length).toBeGreaterThan(0)
          for (const t of rows) {
            expect(t.box.x0).toBeGreaterThanOrEqual(0)
            expect(t.box.x1).toBeLessThanOrEqual(g.W)
            expect(t.box.y1).toBeLessThanOrEqual(g.H)
            expect(nearest(g, t.box), `${t.id} ${t.text}`).toBeGreaterThanOrEqual(g.F / 2 + CAP_HUG - 0.5 - 1e-6)
            expect(t.size).toBeGreaterThanOrEqual(10)
          }
          const br = (j: number): string => scene.text.filter((t) => t.id.startsWith(`cap-br${j}-`)).map((t) => t.text).join(' ')
          if (next.kind === 'at') {
            expect(br(0)).toBe(`Ju next point ${next.date} · ${next.countdown}`)
            // the side the slot is entered from (AV1's motion), never worded as the vakra state (IN-kakshya §14)
            // the slot named before its sign, so the verb's object is the kakṣyā, never the sign (review 2 of the layers
            // found `enters Sg · kakṣyā of Ju`, read as the Sun's saṅkrānti)
            expect(br(1)).toBe(`${next.same ? 're-enters' : 'enters'} the kakṣyā of ${inp.labels.lord(next.lord)} in ${inp.labels.sign[next.sign]}${next.back ? ' · from its end' : ''}`)
            const end = scene.text.find((t) => t.id.startsWith('cap-br1-') && t.text === 'from its end')
            // the side entered from, with no pointer to a natal table (IN-kakshya §14: the spec's words exactly)
            expect(end?.title).toBe(next.back ? 'Entered from the slot’s later end: its longitude was falling there. This is the side it entered from, not whether the graha is retrograde.' : undefined)
            expect(scene.text.find((t) => t.id.startsWith('cap-br0-') && t.text === next.countdown)?.title).toBe(next.exact)
          } else if (next.kind === 'none') expect([br(0), br(1)]).toEqual(['Ju next point: none before', `${widestDate} (the ephemeris’s end)`])
          else expect(br(0)).toBe(next.kind === 'unknown' ? 'next point: needs the birth time' : `Ju next point: ${next.kind === 'pending' ? 'computing' : 'could not be computed'}`)
          const nxPin = all(scene).find((m): m is PathMark => m.t === 'path' && m.cls.startsWith('kx-pin kx-nx') && m.data?.next !== undefined)
          // the dashed pin in Graha where the graha enters another slot, unless it would come within 1.5 px of its own pin
          if (next === far && p === 0) expect(nxPin).toBeDefined()
          if (nxPin) expect([p, next.kind === 'at' && !next.same]).toEqual([0, true])
          if (nxPin && next.kind === 'at') {
            expect(nxPin.cls).toBe('kx-pin kx-nx kx-g')
            expect(Math.abs(wrap180(ang(g, nxPin.pieces[0]![0]!) - circleTheta(g.f, slotMid(next.sign, next.index))))).toBeLessThan(1e-9)
            expect([nxPin.data?.sign, nxPin.data?.index, nxPin.data?.lord]).toEqual([next.sign, next.index, next.lord])
          }
          audited(scene)
        }
    })

  it('S10-GO4 the pins’ place and instant are the Transits view’s (layers review 3): geocentric reads the birthplace, where the place moves no graha; topocentric reads the home place, else the birthplace, and there the Moon moves with the place; the instant is floored to its UTC minute', () => {
    const c = charts.ref
    const home: Place = { name: 'Reykjavík', lat: 64.1466, lon: -21.9426, elevation: 0, tz: 'Atlantic/Reykjavik' }
    const topo = { ...c, settings: mergeCalcSettings({ core: { positions: { topocentric: true } } }) }
    expect(transitPlace(c, home)).toBe(c.input.place)
    expect(transitPlace(c, null)).toBe(c.input.place)
    expect(transitPlace(topo, home)).toBe(home)
    expect(transitPlace(topo, null)).toBe(c.input.place)
    // the chart at one instant, T, at each place
    const mo = (x: Pick<ChartResult, 'input' | 'settings'>, place: Place): number => chartAt(x, T, place).bodies.Mo.lon
    // geocentric: one longitude wherever it is reckoned, so the birthplace's keys serve every view
    expect(mo(c, home)).toBe(mo(c, c.input.place))
    // topocentric: the Moon's parallax differs between the two places by far more than GO4's 0.01°
    const moved = Math.abs(wrap180(mo(topo, home) - mo(topo, c.input.place)))
    console.info(`S10-GO4 topocentric Moon, home place against birthplace: ${moved.toFixed(4)}°`)
    expect(moved).toBeGreaterThan(0.01)
    const ms = Date.UTC(2026, 11, 12, 12, 0, 59, 900)
    expect(jdToMs(minuteJd(msToJd(ms)))).toBe(Date.UTC(2026, 11, 12, 12, 0, 0))
    expect(minuteJd(minuteJd(msToJd(ms)))).toBe(minuteJd(msToJd(ms)))
  })

  it('S10-GO4 the pins’ chart is asked with the Transits view’s own input (one shared `transitInput`, IN-kakshya §12; the close-out wave found the card building its own copy): the request sends it at the place and the minute, so the pins and the gocara table read one transit chart', async () => {
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Transits' + '.tsx')) as { transitInput: unknown }
    expect(view.transitInput).toBe(transitInput)
    const home: Place = { name: 'Reykjavík', lat: 64.1466, lon: -21.9426, elevation: 0, tz: 'Atlantic/Reykjavik' }
    const topo = { ...charts.ref, settings: mergeCalcSettings({ core: { positions: { topocentric: true } } }) }
    const sent: Parameters<JyotishApi['computeChart']>[0][] = []
    const api = {
      computeChart: (req: Parameters<JyotishApi['computeChart']>[0]) => {
        sent.push(req)
        return Promise.resolve({ ok: true as const, value: computeChart(req.input, req.settings, req.opts) })
      },
    } as unknown as JyotishApi
    const t = minuteJd(msToJd(Date.UTC(2026, 11, 12, 12, 0, 59, 900)))
    const tc = await transitChartRequest(api, 'tab-transit-input', topo, t, home).run('view')
    expect(sent).toHaveLength(1)
    expect(sent[0]!.input).toEqual(transitInput(home, t))
    expect(sent[0]!.opts).toEqual({ sensitivity: false })
    expect(tc.bodies.Mo.lon).toBe(chartAt(topo, t, home).bodies.Mo.lon)
  })

  it('S10-AV1 the next point is observed from the pins’ place (IR-AV §2.2): under topocentric positions AV1 is sent that place as its observer and keyed by it, an answer known at one place serving no other; under geocentric positions it is sent none and one key serves every place; the bottom-right row carries no birthplace title', async () => {
    const c = charts.ref
    const home: Place = { name: 'Reykjavík', lat: 64.1466, lon: -21.9426, elevation: 0, tz: 'Atlantic/Reykjavik' }
    const topo = { ...c, settings: mergeCalcSettings({ core: { positions: { topocentric: true } } }) }
    const sent: Record<string, unknown>[] = []
    const api = {
      nextKakshyaBindu: (req: Parameters<JyotishApi['nextKakshyaBindu']>[0]) => {
        sent.push(req as unknown as Record<string, unknown>)
        return Promise.resolve({ ok: true as const, value: nextKakshyaBindu(req) })
      },
    } as unknown as JyotishApi
    const tab = 'tab-av1-observer'
    // the place each mode reads (`transitPlace`), as the view and its prefetch pass it
    const at = (x: typeof c, picked: Place | null): Place => transitPlace(x, picked)
    // geocentric: no observer sent; the birthplace's key whatever the view's place
    const geoHome = nextRequest(api, tab, c, 'Mo', T, at(c, home))
    const geoBirth = nextRequest(api, tab, c, 'Mo', T, at(c, null))
    expect(geoHome.key).toBe(geoBirth.key)
    const geo = await geoHome.run('view')
    expect('observer' in sent[0]!).toBe(false)
    // topocentric: the place sent as the observer, and in the key
    const topoHome = nextRequest(api, tab, topo, 'Mo', T, at(topo, home))
    const topoBirth = nextRequest(api, tab, topo, 'Mo', T, at(topo, null))
    expect(topoHome.key).not.toBe(topoBirth.key)
    const fromHome = await topoHome.run('view')
    const fromBirth = await topoBirth.run('prefetch')
    expect(sent[1]!['observer']).toEqual(home)
    expect(sent[2]!['observer']).toEqual(c.input.place)
    expect(sent[2]!['prefetch']).toBe(true)
    // the answers differ by the Moon's parallax: the vector the request is for (IR-AV §2.2: hours between two observers)
    expect(fromHome.next && fromBirth.next).toBeTruthy()
    const hours = Math.abs(fromHome.next!.jdUt - fromBirth.next!.jdUt) * 24
    expect(fromHome.next!.jdUt).not.toBe(fromBirth.next!.jdUt)
    // an answer noted (by the run) holds its span at its own observer only: between the two entries, the place whose
    // entry is later reads its answer's instant, the other place the moment itself
    const [early, late] = fromHome.next!.jdUt < fromBirth.next!.jdUt ? [home, c.input.place] : [c.input.place, home]
    const between = (fromHome.next!.jdUt + fromBirth.next!.jdUt) / 2
    expect(nextInstant(tab, topo, 'Mo', late, between)).toBe(T)
    expect(nextInstant(tab, topo, 'Mo', early, between)).toBe(between)
    // geocentric: the answer noted at one place serves every place (no observer)
    const geoInside = T + (geo.next!.jdUt - T) / 2
    expect([nextInstant(tab, c, 'Mo', home, geoInside), nextInstant(tab, c, 'Mo', c.input.place, geoInside)]).toEqual([T, T])
    const where = (r: NextKakshyaBindu): string => `JD ${r.next!.jdUt.toFixed(5)} into ${signWords(r.next!.sign)} kakṣyā ${r.next!.slot + 1} (${r.next!.lord})`
    console.info(`S10-AV1 the Moon's next point at ${new Date(jdToMs(T)).toISOString()}, topocentric: from Reykjavík ${where(fromHome)}, from the birthplace ${where(fromBirth)} (${hours.toFixed(2)} h apart); geocentric ${where(geo)}, no observer sent`)
    // the bottom-right row: no title on `next point` (the birthplace title went with the observer)
    const inp = inputOf(c)
    const g = geomAt(inp, 488)
    const { sky } = skyOf(c, inp, T)
    const nexts: KxNext[] = [
      { kind: 'at', g: 'Ju', sign: 3, index: 2, lord: 'Ma', back: false, date: '2027-01-01', countdown: 'in 20 d', said: 'in 20 days', exact: '20 days', same: false },
      { kind: 'none', end: '2399-12-31' },
    ]
    for (const next of nexts) {
      const { scene } = draw(inp, g, rest('Ju', { p: 0, sky: { ...sky, next } }))
      const runs = scene.text.filter((t) => t.id.startsWith('cap-br0-') && t.text.startsWith('next point'))
      expect(runs.length, `${next.kind}`).toBeGreaterThan(0)
      for (const t of runs) expect(t.title, `${next.kind} ${t.text}`).toBeUndefined()
    }
  })

  it('S10-AV1 the registered prefetch (`prefetchAsks`, IN-kakshya §14) asks every key the view asks at rest: GO4’s bucket, the chart at the instant (the pins’) and AV1 for the tab’s focus graha at the place the view reads (the tab’s picked place, else the home place under topocentric positions), never the birthplace’s keys there; geocentric, the birthplace’s; under an unknown time the bucket and the chart', async () => {
    // the .tsx component module loads at run time (this test project has no JSX library)
    type Bus = { instant: number | 'now'; trialOffsetMs: number; place: Place | null; open: Record<string, boolean>; views: Record<string, { reference?: string }> }
    const { prefetchAsks } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/kakshya/Kakshya' + '.tsx')) as {
      prefetchAsks: (api: JyotishApi, c: { tabId: string; chart: ChartResult; bus: Bus; home: Place | null }) => { key: string }[]
    }
    const c = charts.ref
    const home: Place = { name: 'Reykjavík', lat: 64.1466, lon: -21.9426, elevation: 0, tz: 'Atlantic/Reykjavik' }
    const picked: Place = { name: 'Tromsø', lat: 69.6496, lon: 18.956, elevation: 0, tz: 'Europe/Oslo' }
    const topo = { ...c, settings: mergeCalcSettings({ core: { positions: { topocentric: true } } }) }
    const api = {} as JyotishApi
    const tab = 'tab-av1-prefetch'
    // the tab's focus graha the field last drew (`tabFocus`: the head of `reference`), and the view instant
    const bus = (place: Place | null): Bus => ({ instant: T, trialOffsetMs: 0, place, open: {}, views: { kakshya: { reference: 'Mo>Ju' } } })
    const t = minuteJd(T)
    const w = bucketWindow(t)!
    // the view's keys at rest at a place (useSky: `seriesRequest`, `transitChartRequest` and `nextRequest`, each at
    // `transitPlace(chart, picked ?? home)`; review 2 of wave 4 found the chart at the instant missing from the prefetch
    // and from these keys, so the pins stood pending after a press with the prefetcher on)
    const pinKeys = (x: ChartResult, at: Place): string[] => [seriesRequest(api, tab, x, w, at).key, transitChartRequest(api, tab, x, t, at).key]
    const viewKeys = (x: ChartResult, at: Place): string[] => [...pinKeys(x, at), nextRequest(api, tab, x, 'Mo', nextInstant(tab, x, 'Mo', at, t), at).key]
    const asked = (x: ChartResult, place: Place | null, h: Place | null): string[] => prefetchAsks(api, { tabId: tab, chart: x, bus: bus(place), home: h }).map((r) => r.key)
    // topocentric, a home place, none picked: the home place's keys, which are not the birthplace's
    expect(asked(topo, null, home)).toEqual(viewKeys(topo, home))
    expect(viewKeys(topo, home)).not.toEqual(viewKeys(topo, c.input.place))
    for (const k of asked(topo, null, home)) expect(viewKeys(topo, c.input.place)).not.toContain(k)
    // a place picked in the Transits view outranks the home place
    expect(asked(topo, picked, home)).toEqual(viewKeys(topo, picked))
    // no home place: the birthplace's
    expect(asked(topo, null, null)).toEqual(viewKeys(topo, c.input.place))
    // geocentric: one longitude wherever it is reckoned, so the birthplace's keys whatever the place
    expect(asked(c, null, home)).toEqual(viewKeys(c, c.input.place))
    // under an unknown time AV1 is not asked: the pins' two
    const unknown = { ...topo, input: { ...topo.input, timeKnown: false } }
    expect(asked(unknown, null, home)).toEqual(pinKeys(unknown, home))
    expect(pinKeys(unknown, home)[1]).toMatch(/^kx-chart\|/)
    // and held to the mounted view itself: the keys its server render reads from the cache (at the instant T, its tab's
    // bus at the defaults, the display's home place), so a request the view adds and the prefetch leaves out fails here.
    // Every prefetched key is one the view reads, and every `kx-` key the view reads (the chart at the instant, AV1) is
    // prefetched, with its bucket
    const { Kakshya } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/kakshya/Kakshya' + '.tsx')) as { Kakshya: (p: Record<string, unknown>) => ReturnType<typeof createElement> }
    const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReturnType<typeof createElement> }) => ReturnType<typeof createElement>
      NowProvider: (p: { fixedJd: number; children: ReturnType<typeof createElement> }) => ReturnType<typeof createElement>
    }
    const viewTab = 'tab-av1-prefetch-view'
    for (const x of [c, charts.unknown]) {
      const d = display()
      const spy = vi.spyOn(ENGINE_CACHE, 'entry')
      try {
        renderToStaticMarkup(
          createElement(AppProvider, {
            api,
            mock: true,
            initialSettings: { calc: mergeCalcSettings({}), display: d },
            children: createElement(NowProvider, { fixedJd: T, children: createElement(Kakshya, { chart: x, tabId: viewTab, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }) }),
          }),
        )
        const read = new Set(spy.mock.calls.map(([k]) => k).filter((k) => k.includes(`|${viewTab}|`)))
        const pre = prefetchAsks(api, { tabId: viewTab, chart: x, bus: { ...bus(null), instant: T, views: {} }, home: d.home.place }).map((r) => r.key)
        const name = x.input.timeKnown === false ? 'unknown time' : 'known time'
        expect(pre.filter((k) => !read.has(k)), `${name}: prefetched, not read by the view`).toEqual([])
        expect([...read].filter((k) => k.startsWith('kx-') && !pre.includes(k)), `${name}: read by the view, not prefetched`).toEqual([])
        expect(pre.map((k) => k.split('|')[0]), name).toEqual(x.input.timeKnown === false ? ['series', 'kx-chart'] : ['series', 'kx-chart', 'kx-av1'])
      } finally {
        spy.mockRestore()
      }
    }
  }, 60_000)
})

describe('S10-AV2: Śodhana’s branches (IN-kakshya §15)', () => {
  for (const key of ['ref', 'literal'] as const)
    it(`S10-AV2 ${key}: every branch the engine gives is worded; the account's totals are the step's row and its changes the signs whose number changed (T-EQ with the tables); trikoṇa reduces whole trines`, () => {
      const av = charts[key].ashtakavarga
      expect(av.shodhanaTrace).toBeDefined()
      for (const g of RINGS)
        for (const step of ['trikona', 'ekadhipatya'] as const) {
          const t = traceSummary(av, step, g)!
          const row = step === 'trikona' ? av.trikona[g] : av.ekadhipatya[g]
          const before = step === 'trikona' ? av.bav[g] : av.trikona[g]
          expect(t.total).toBe(sum(row))
          expect(t.changed.map((x) => [x.s, x.before, x.after])).toEqual(SIGNS.filter((s) => before[s] !== row[s]).map((s) => [s, before[s], row[s]]))
          if (step === 'trikona') expect(t.trines!.reduced + t.trines!.kept).toBe(4)
          for (const s of SIGNS) {
            const rec = av.shodhanaTrace![g]!.find((r) => r.sign === s)!
            const why = shodWhy(av, step, g, s)!
            // worded: never the engine's id itself
            expect(why.startsWith(step === 'trikona' ? rec.trikona.branch : rec.ekadhipatya.branch)).toBe(false)
            expect(t.words).toContain(`${signWords(s)} ${before[s]} to ${row[s]}, ${why}`)
          }
        }
      // Karka and Siṃha: one lord, never reduced
      expect(shodWhy(av, 'ekadhipatya', 'Su', 3)).toBe('one lord, never reduced')
      expect(shodWhy(av, 'ekadhipatya', 'Su', 4)).toBe('one lord, never reduced')
      expect(shodWhy(av, 'rest', 'Su', 0)).toBeNull()
    })

  for (const F of SIZES)
    it(`S10-AV2 F = ${F}: under a reduction the hub holds Śodhana's account in place of the loupe (no fan, no loupe wash), every line inside the hub and titled with the step's account (the conv chip its convention); the Unverified Badge after \`nodes count\` exactly where the nodes change a pair; the loupe at rest and raw BAV; the audit passes`, () => {
      const c = charts.ref
      const av = c.ashtakavarga
      const inp = inputOf(c)
      const g = geomAt(inp, F)
      // on the reference chart the nodes change a pair of Su's, Sa's and Mo's, and none of Ju's
      for (const focus of ['Su', 'Sa', 'Mo', 'Ju'] as const)
        for (const step of SHOD_STEPS) {
          const { scene } = draw(inp, g, rest(focus, { step }))
          const t = traceSummary(av, step, focus)
          const tx = scene.text.filter((x) => x.id.startsWith('shod'))
          if (!t) {
            expect(tx).toEqual([])
            expect(scene.counts.shodHub ?? 0).toBe(0)
            continue
          }
          expect(scene.counts.shodHub).toBe(1)
          expect(scene.counts.loupe ?? 0).toBe(0)
          expect(all(scene).some((m) => m.cls === 'kx-lpw')).toBe(false)
          const line = (i: number): string => tx.filter((x) => x.id.startsWith(`shod${i}-`)).map((x) => x.text).join(' ')
          expect(line(0)).toBe(`Śodhana · ${inp.labels.lord(focus)}`)
          expect(line(1)).toMatch(new RegExp(`· Σ ${t.total}$`))
          for (const x of tx) expect(reach(g, x.box), `${focus} ${step} ${x.text}`).toBeLessThanOrEqual(g.R.hub - 2 + 1e-6)
          for (const x of tx.filter((y) => !y.id.startsWith('shod0-') && !y.id.startsWith('shod1-'))) expect(x.title === t.words || x.title?.endsWith(`: ${CONV_WORDS}`)).toBe(true)
          // before and after joined by the shared arrow, one per changed sign where the long form is drawn (W3: no U+2192)
          for (const x of scene.text) expect(x.text, x.text).not.toContain('→')
          const arrows = all(scene).filter((m): m is PathMark => m.t === 'path' && m.cls === 'kx-arw')
          if (step === 'ekadhipatya') expect([0, t.changed.length]).toContain(arrows.length)
          else expect(arrows).toEqual([])
          // the Badge's word `Unverified` after the words it qualifies, on its own line, where the nodes change a pair (C102)
          const ub = tx.filter((x) => x.cls === 'kx-cap kx-ub-t')
          expect(ub.map((x) => x.text), `${focus} ${step}`).toEqual(t.nodes.length ? [BADGE_WORD] : [])
          if (ub.length) expect(tx.filter((x) => x.data?.line === ub[0]!.data?.line && x !== ub[0]).map((x) => x.text)).toEqual([expect.stringMatching(/^nodes( count)?$/)])
          audited(scene)
        }
    })

  it('S10-AV2 the rule tags per step: after trikoṇa the two-zeros rule alone (no occupancy rule, no node tag, under any setting or width); after ekādhipatya the three settings that decide a branch, short, each titled with its setting; one tag `Śodhana rules (3)` under 656 px; `nodes count`, a setting tag in the hub’s words (W17) whose title says the choice is unverified, where the occupants count the nodes; no tag the kit draws as its Unverified Badge at any step, width or setting (SCOPE C102: on the ladder’s short rungs the Badge stood after `rules (3)`, `BAV BPHS` or the kakṣyā statement)', () => {
    const s = charts.ref.settings
    const nodes = mergeCalcSettings({ strength: { ashtakavarga: { ekadhipatya: { occupants: 'planetsNodes' } } } })
    // trikoṇa reduces each trine on its three counts alone (layers review 3 found `rules (3)` and `nodes` on this step)
    for (const set of [s, nodes])
      for (const wide of [true, false]) {
        const tri = shodRuleTags(set, 'trikona', wide)
        expect(tri.map((x) => x.text)).toEqual([set.strength.ashtakavarga.trikona.twoZerosRule === 'zeroThird' ? 'two zeros: third made 0' : 'two zeros: no change'])
        expect(tri[0]).toMatchObject({ kind: 'variant' })
        expect(tri[0]!.title).toMatch(/^Setting in force\. .*In the trine reduction, a trine with two zeros\.$/)
      }
    const wide = shodRuleTags(s, 'ekadhipatya', true)
    expect(wide.slice(0, 3).map((x) => x.text)).toEqual([
      s.strength.ashtakavarga.trikona.twoZerosRule === 'zeroThird' ? 'two zeros: third made 0' : 'two zeros: no change',
      s.strength.ashtakavarga.ekadhipatya.emptyGreaterRule === 'makeEqual' ? 'empty greater: make equal' : 'empty greater: subtract',
      s.strength.ashtakavarga.ekadhipatya.equalOneOccupied === 'emptyToZero' ? 'equal, one occupied: empty made 0' : 'equal, one occupied: no change',
    ])
    // W3: no U+2192 in a tag, under either setting of each rule
    const other = mergeCalcSettings({ strength: { ashtakavarga: { trikona: { twoZerosRule: s.strength.ashtakavarga.trikona.twoZerosRule === 'zeroThird' ? 'noChange' : 'zeroThird' }, ekadhipatya: { equalOneOccupied: s.strength.ashtakavarga.ekadhipatya.equalOneOccupied === 'emptyToZero' ? 'noChange' : 'emptyToZero' } } } })
    for (const x of [...wide, ...shodRuleTags(other, 'ekadhipatya', true), ...shodRuleTags(other, 'trikona', true)]) expect(x.text).not.toContain('→')
    for (const x of wide) expect(x.title).toMatch(/^Setting in force\. /)
    const narrow = shodRuleTags(s, 'ekadhipatya', false)
    expect(narrow[0]).toMatchObject({ text: 'Śodhana rules (3)', short: 'rules (3)' })
    expect(narrow[0]!.title!.split('\n')).toHaveLength(3)
    for (const wide of [true, false]) {
      const tag = shodRuleTags(nodes, 'ekadhipatya', wide).at(-1)!
      expect(tag).toMatchObject({ text: 'nodes count', kind: 'variant' })
      expect(tag.short).toBeUndefined()
      expect(tagSaid(tag)).toBe('in force: nodes count')
      expect(tag.title).toMatch(/^Setting in force\. .*The north and south nodes count as occupants of a pair\. No published chart decides it \(unverified\)\.$/)
    }
    expect(shodRuleTags(nodes, 'ekadhipatya', false).map((x) => x.text)).toEqual(['Śodhana rules (3)', 'nodes count'])
    // no node tag where the occupants leave the nodes out
    for (const occupants of ['planetsLagna', 'planetsOnly'] as const) expect(shodRuleTags(mergeCalcSettings({ strength: { ashtakavarga: { ekadhipatya: { occupants } } } }), 'ekadhipatya', true).map((x) => x.text)).not.toContain('nodes count')
    // C102: no step, width or setting gives the line a tag the kit draws as its Badge (its word `Unverified` alone)
    // nor a title holding `; `, which parts the tags the ladder moves to the rule's title (kit `movedTagsText`)
    for (const set of [s, nodes, other])
      for (const step of ['trikona', 'ekadhipatya'] as const)
        for (const w of [true, false])
          for (const x of ruleTags('bphs', 'digit', shodRuleTags(set, step, w))) {
            expect(tagSaid(x).startsWith(BADGE_WORD), `${step} ${x.text}`).toBe(false)
            expect(x.title, `${step} ${x.text}`).not.toContain('; ')
          }
    // the rungs the kit's ladder makes of them (SCOPE C72): the tags short, then moved to the title, `nodes count` with
    // the rest, so the rung that moves them all draws no tag at all
    const tags = ruleTags('bphs', 'digit', shodRuleTags(nodes, 'ekadhipatya', false))
    const ladder = ruleLadder({ what: 'w', whatShort: 's', source: 'src', tags, checks: kxData(charts.ref.ashtakavarga, 'bphs').checks })
    expect(ladder.map((r) => r.tags)).toContain('short')
    expect(rungTags(tags, 'none')).toEqual([])
    expect(movedTagsText(tags, 'none')).toMatch(/^BAV BPHS \(Setting in force\. [^)]*\); Śodhana rules \(3\) \(.*\); nodes count \(Setting in force\. [^)]*\(unverified\)\.\); empty = blank \(Setting in force\. /s)
  })

  it('the step’s reduction rule stands between the BAV tables and the display’s `empty = …` (review 1 of wave 4), so the kit’s ladder, which moves the tags from the last, moves the convention to the title before the rule the drawn numerals follow', () => {
    const s = mergeCalcSettings({})
    const tri = ruleTags('bphs', 'digit', shodRuleTags(s, 'trikona', true))
    expect(tri.map((t) => t.text)).toEqual(['BAV BPHS', s.strength.ashtakavarga.trikona.twoZerosRule === 'zeroThird' ? 'two zeros: third made 0' : 'two zeros: no change', 'empty = blank'])
    // the rung that keeps two of the three: the BAV tables and the trine's rule drawn, the convention in the title
    expect(rungTags(tri, { kept: 2 }).map(({ tag }) => tag.text)).toEqual(tri.slice(0, 2).map((t) => t.text))
    expect(movedTagsText(tri, { kept: 2 })).toMatch(/^empty = blank \(Setting in force\. /)
    // and the rung that keeps one: the BAV tables alone, the rule and the convention in the title in the line's order
    expect(rungTags(tri, { kept: 1 }).map(({ tag }) => tag.text)).toEqual(['BAV BPHS'])
    expect(movedTagsText(tri, { kept: 1 })).toMatch(/^two zeros: .*; empty = blank \(/s)
    // at rest and in raw BAV no step rule: the two setting tags
    expect(ruleTags('bphs', 'digit').map((t) => t.text)).toEqual(['BAV BPHS', 'empty = blank'])
  })

  it('S10-AV2 the Unverified badge in the hub keeps the shared Badge’s corners (--r-xs) in the stylesheet', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/views/ashtakavarga.css'), 'utf8')
    const rule = css.slice(css.indexOf('.view-ashtakavarga .inst-svg .kx-ub {'), css.indexOf('}', css.indexOf('.view-ashtakavarga .inst-svg .kx-ub {')))
    expect(rule).toContain('rx: var(--r-xs);')
    expect(rule).toContain('ry: var(--r-xs);')
  })

  it('S10-AV2 outlined chips on neighbouring account lines (the conv chip, the Unverified badge) keep 2 px of background between their outlines, inside the hub, at every F; the badge’s word `Unverified` 4 px in, the Badge’s, a word space after the words it qualifies (`nodes count`, compact `nodes`; SCOPE C102)', () => {
    // a trace with four signs reduced by the convention (two lines of chips) and the nodes counted on another (the badge's line)
    const c = structuredClone(charts.ref)
    const recs = c.ashtakavarga.shodhanaTrace!.Su!
    for (const r of recs) r.ekadhipatya = [0, 1, 6, 7].includes(r.sign) ? { branch: 'emptyEqualToZero', before: 3, after: 0 } : { branch: 'occupiedKept', before: 2, after: 2 }
    recs.find((r) => r.sign === 9)!.ekadhipatya.nodes = { counted: ['Ra'], branch: 'bothEmptyUnequal', after: 1 }
    const inp = inputOf(c)
    const said: string[] = []
    for (const F of SIZES) {
      const g = geomAt(inp, F)
      const { scene } = draw(inp, g, rest('Su', { step: 'ekadhipatya' }))
      const chips = all(scene).filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && (m.cls === 'kx-cv' || m.cls === 'kx-ub'))
      const badge = chips.filter((m) => m.cls === 'kx-ub')
      expect(badge).toHaveLength(1)
      const bt = scene.text.find((t) => t.cls === 'kx-cap kx-ub-t')!
      // W6's word in the Badge, never the host's (the close-out wave found it drawing `nodes count` itself), and its drawn
      // left neighbour the words it qualifies, on its line, a word space before the outline (C102)
      expect(bt.text).toBe(BADGE_WORD)
      expect(bt.title).toContain('the north node counted as an occupant (unverified)')
      const line = scene.text.filter((t) => t.data?.hub === 'shod' && t.data.line === bt.data?.line && t !== bt)
      expect(line.map((t) => t.text)).toEqual([expect.stringMatching(/^nodes( count)?$/)])
      expect(line[0]!.cls).toBe('kx-cap')
      expect(line[0]!.title).toBe(bt.title)
      expect(badge[0]!.x - 0.5 - line[0]!.box.x1).toBeCloseTo(measure('0 0', RO_PX, 400) - measure('00', RO_PX, 400), 9)
      // the shared Badge's padding (controls.css `.badge`: 4 px), from its words to its outline's outer edge, each side
      expect(bt.box.x0 - (badge[0]!.x - 0.5)).toBeCloseTo(4, 9)
      expect(badge[0]!.x + badge[0]!.w + 0.5 - bt.box.x1).toBeCloseTo(4, 9)
      let least = Infinity
      for (const a of chips)
        for (const b of chips) {
          if (a === b || Math.abs(a.y - b.y) < 1e-6) continue
          const gap = Math.max(b.y - 0.5 - (a.y + a.h + 0.5), a.y - 0.5 - (b.y + b.h + 0.5))
          expect(gap).toBeGreaterThanOrEqual(2 - 1e-6)
          least = Math.min(least, gap)
        }
      // every chip's outline inside the hub (126·k − 2)
      for (const m of chips) expect(reach(g, { x0: m.x - 0.5, y0: m.y - 0.5, x1: m.x + m.w + 0.5, y1: m.y + m.h + 0.5 })).toBeLessThanOrEqual(g.R.hub - 2 + 1e-6)
      if (F === 600) expect(chips.filter((m) => m.cls === 'kx-cv')).toHaveLength(4)
      audited(scene)
      said.push(`F ${F}: ${chips.length} chips, least gap ${least === Infinity ? '-' : least.toFixed(2)}`)
    }
    console.info(`S10-AV2 chips: ${said.join('; ')}`)
  })

  it('S10-AV2 every outlined chip in the hub (the conv chip, the Badge) keeps 1 px of background from the em box of every other hub line, at every F, both reductions, every graha, the reference and the second chart and a trace of chips on neighbouring lines (the fix after verify 2 found the Badge’s outline on the descenders of `every sign kept` above it)', () => {
    const chipTrace = structuredClone(charts.ref)
    const recs = chipTrace.ashtakavarga.shodhanaTrace!.Su!
    for (const r of recs) r.ekadhipatya = [0, 1, 6, 7].includes(r.sign) ? { branch: 'emptyEqualToZero', before: 3, after: 0 } : { branch: 'occupiedKept', before: 2, after: 2 }
    recs.find((r) => r.sign === 9)!.ekadhipatya.nodes = { counted: ['Ra'], branch: 'bothEmptyUnequal', after: 1 }
    const second = computeChart(states.secondChart!.input, mergeCalcSettings({}))
    let least = Infinity
    let seen = 0
    for (const c of [charts.ref, second, chipTrace]) {
      const inp = inputOf(c)
      for (const F of SIZES) {
        const g = geomAt(inp, F)
        for (const focus of RINGS)
          for (const step of ['trikona', 'ekadhipatya'] as const) {
            const { scene } = draw(inp, g, rest(focus, { step }))
            const hub = scene.text.filter((t) => t.data?.hub === 'shod')
            const chips = all(scene).filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && (m.cls === 'kx-cv' || m.cls === 'kx-ub'))
            for (const m of chips) {
              const o = { x0: m.x - 0.5, y0: m.y - 0.5, x1: m.x + m.w + 0.5, y1: m.y + m.h + 0.5 }
              // the chip's own line: the texts whose middle lies within its outline's height
              for (const t of hub.filter((x) => (x.box.y0 + x.box.y1) / 2 < o.y0 || (x.box.y0 + x.box.y1) / 2 > o.y1)) {
                const gap = Math.max(t.box.x0 - o.x1, o.x0 - t.box.x1, t.box.y0 - o.y1, o.y0 - t.box.y1)
                expect(gap, `${c.input.name} F ${F} ${focus} ${step}: ${m.cls} and “${t.text}”`).toBeGreaterThanOrEqual(1 - 1e-9)
                least = Math.min(least, gap)
                seen++
              }
            }
          }
      }
    }
    expect(seen).toBeGreaterThan(0)
    console.info(`S10-AV2 chip outlines to the other hub lines: ${seen} pairs, the least ${least.toFixed(2)} px`)
  })

  it('S10-AV2 without a trace (an unknown birth time, IR-AV §3.5) the loupe stays in the hub at every step', () => {
    const c = charts.unknown
    expect(c.ashtakavarga.shodhanaTrace).toBeUndefined()
    const inp = inputOf(c)
    const g = geomAt(inp, 488)
    for (const step of SHOD_STEPS) {
      const { scene } = draw(inp, g, rest('Su', { step }))
      expect(scene.counts.shodHub ?? 0).toBe(0)
      expect(scene.counts.loupe).toBe(1)
    }
  })

  it('S10-AV2 without a trace, after ekādhipatya where the setting counts the nodes, the top-left rows end with `nodes` and the shared Unverified Badge (W6, W8; SCOPE C102: beside words of its own; the fix after verify 2 found no Badge anywhere while some drawn numerals rest on the nodes), its outline 1 px of background from every other text; none at any other step or where the nodes are not counted; the field where it stood; said in the spoken list', () => {
    // Delhi 1992-04-27, time unknown: Ketu in Gemini decides Mercury's pair, so the Moon's Virgo after ekādhipatya is 0
    // (`emptySmaller`; 1 without Ketu) and the engine does not list it as undetermined: a plain figure resting on the nodes
    const d92 = computeChart({ ...states.secondChart!.input, name: 'Delhi 1992-04-27, time unknown', dateTime: { year: 1992, month: 4, day: 27, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    expect(d92.ashtakavarga.shodhanaTrace).toBeUndefined()
    expect([d92.bodies.Ke.sign, d92.ashtakavarga.trikona.Mo[2], d92.ashtakavarga.trikona.Mo[5], d92.ashtakavarga.ekadhipatya.Mo[5]]).toEqual([2, 2, 1, 0])
    expect(inputOf(d92).cellVaries('ekadhipatya', 'Mo', 5)).toBe(false)
    const said: string[] = []
    for (const [name, c] of [['Delhi 1992', d92], ['Chennai 1980', charts.chennai1980], ['the unknown-time state', charts.unknown]] as const) {
      expect(c.ashtakavarga.shodhanaTrace).toBeUndefined()
      const inp = inputOf(c)
      expect(inp.nodesCount).toBe(true)
      const off: KxInput = { ...inp, nodesCount: false }
      for (const F of SIZES) {
        // the rows reserve the Badge's row as every other state: the field stands where it stood without it
        const [a, b] = [geomAt(inp, F), geomAt(off, F)]
        expect([a.F, a.cx, a.cy, a.offR, a.offB], `${name} F ${F}`).toEqual([b.F, b.cx, b.cy, b.offR, b.offB])
        for (const p of [0, 1])
          for (const step of SHOD_STEPS) {
            const { scene } = draw(inp, a, rest('Mo', { p, step }))
            const chips = all(scene).filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls === 'kx-ub')
            const ub = scene.text.filter((t) => t.cls === 'kx-cap kx-ub-t')
            expect(scene.counts.shodHub ?? 0, `${name} ${F} ${step}`).toBe(0)
            if (step !== 'ekadhipatya') {
              expect([chips.length, ub.length], `${name} ${F} p ${p} ${step}`).toEqual([0, 0])
              continue
            }
            expect([chips.length, ub.map((t) => t.text)], `${name} ${F} p ${p}`).toEqual([1, [BADGE_WORD]])
            // the last top-left row: `nodes`, a word space, the Badge; both titled with what is unverified and why no sign is named
            const tl = scene.text.filter((t) => t.id.startsWith('cap-tl'))
            const last = Math.max(...tl.map((t) => Number(/^cap-tl(\d+)/.exec(t.id)![1])))
            const row = tl.filter((t) => t.id.startsWith(`cap-tl${last}-`))
            expect(row.map((t) => [t.text, t.cls])).toEqual([
              ['nodes', 'kx-cap'],
              [BADGE_WORD, 'kx-cap kx-ub-t'],
            ])
            expect(row[0]!.box.x0).toBeCloseTo(0, 9)
            for (const t of row) expect(t.title).toBe(nodesUntracedTitle(false))
            expect(row[0]!.title).toMatch(/No published chart decides it \(unverified\)\. .*the birth time is unknown/)
            const o = { x0: chips[0]!.x - 0.5, y0: chips[0]!.y - 0.5, x1: chips[0]!.x + chips[0]!.w + 0.5, y1: chips[0]!.y + chips[0]!.h + 0.5 }
            expect(chips[0]!.x - 0.5 - row[0]!.box.x1).toBeCloseTo(measure('0 0', RO_PX, 400) - measure('00', RO_PX, 400), 9)
            // the outline keeps 1 px of background from every other text's em box (the rows 14 px apart, the chip 14.11 px tall)
            let least = Infinity
            for (const t of scene.text) {
              if (row.includes(t)) continue
              const gap = Math.max(t.box.x0 - o.x1, o.x0 - t.box.x1, t.box.y0 - o.y1, o.y0 - t.box.y1)
              least = Math.min(least, gap)
            }
            expect(least, `${name} F ${F} p ${p}`).toBeGreaterThanOrEqual(1 - 1e-9)
            // and the rim keeps the caption rows' 4 px (CAP_CLEAR) from the outline
            expect(Math.hypot(Math.max(o.x0 - a.cx, 0, a.cx - o.x1), Math.max(o.y0 - a.cy, 0, a.cy - o.y1))).toBeGreaterThanOrEqual(a.F / 2 + 4 - 1e-9)
            audited(scene)
            if (p === 0 && (F === 488 || F === 377)) said.push(`${name} F ${F}: “nodes ${BADGE_WORD}” on top-left row ${last}, its outline ${least.toFixed(2)} px from the nearest text`)
          }
        // where the setting leaves the nodes out, no Badge
        const { scene } = draw(off, b, rest('Mo', { step: 'ekadhipatya' }))
        expect(scene.text.filter((t) => t.cls === 'kx-cap kx-ub-t')).toEqual([])
      }
      const sky: KxSky = { status: 'pending', pins: {}, next: { kind: 'unknown' } }
      const words = (step: ShodStep, nodesCount: boolean): string[] => skyWords({ av: c.ashtakavarga, sky, stamp: null, drawn: 'Mo', field: false, step, natal: inp.natal, moves: inp.moves, movingSigns: inp.movingSigns, timeKnown: false, nodesCount })
      expect(words('ekadhipatya', true).slice(-2)).toEqual(['Reduction branches: not given, the birth time is unknown.', 'The north and south nodes count as occupants of a pair (unverified).'])
      expect(words('ekadhipatya', false).at(-1)).toBe('Reduction branches: not given, the birth time is unknown.')
      expect(words('trikona', true).at(-1)).toBe('Reduction branches: not given, the birth time is unknown.')
    }
    // a chart whose settings leave the nodes out draws none either
    expect(inputOf(computeChart(states.unknownTime!.input, mergeCalcSettings({ strength: { ashtakavarga: { ekadhipatya: { occupants: 'planetsLagna' } } } }))).nodesCount).toBe(false)
    console.info(`S10-AV2 nodes without a trace: ${said.join('; ')}`)
  })
})

describe('S10-AV3: the Stamp (IN-kakshya §16)', () => {
  it('S10-AV3 the identity is the engine’s flag (`bavOffsetsHold`, IR-AV §4.1, ruling C92), true on every chart the tests draw; the drops are the prastāra column’s signs', () => {
    // the card offers the Stamp iff the flag is true (the render below, in S10-AV4's block); the renderer turns no house
    for (const key of ['ref', 'literal', 'unknown', 'chennai1980'] as const) expect(charts[key].ashtakavarga.bavOffsetsHold, key).toBe(true)
    const av = charts.ref.ashtakavarga
    // the drops are the prastāra column's signs (D24: no house counted in the renderer), and every sign whose cell is open
    for (const g of RINGS)
      for (const C of KAKSHYA_ORDER) {
        expect(stampDrops(av, g, C, () => false)).toEqual(SIGNS.filter((s) => av.prastara[g][C][s] === 1))
        expect(stampDrops(av, g, C, () => true)).toEqual(SIGNS)
        expect(stampDrops(av, g, C, (s) => s === 0)).toEqual(SIGNS.filter((s) => s === 0 || av.prastara[g][C][s] === 1))
      }
    expect([stepStamp(null, 1), stepStamp(0, 1), stepStamp(STAMP_STEPS - 1, 1), stepStamp(0, -1), stepStamp(null, -1)]).toEqual([0, 1, null, null, null])
    expect(STAMP_STEPS).toBe(24)
  })

  for (const [F, foci] of [
    [600, ['Su', 'Sa']],
    [488, ['Su']],
    [388, ['Mo']],
  ] as const)
    it(`S10-AV3 F = ${F}: every step of the 24 (${foci.join(', ')}): the ring's 12 houses at the hub's edge, those the offsets give washed; turned the shorter way to the contributor's sign along the arc (radii fixed, house 1 at q·wrap180(30·sign)); the drops into the prastāra column's signs (T-EQ), each along its slot's longitude; the focus ring only the contributors stamped; no pins or bottom captions; the hub's lines inside the ring; the audit passes`, () => {
      const c = charts.ref
      const av = c.ashtakavarga
      const inp = inputOf(c)
      const g = geomAt(inp, F)
      const { sky } = skyOf(c, inp, T)
      const { rIn, rOut } = stampRadii(inp, g.k, measure)
      // the band holds a two-digit numeral's box at any angle (its diagonal) and 2 px
      expect(rOut - rIn).toBeGreaterThanOrEqual(Math.hypot(measure('12', 10, 600), EM * 10) + 2 - 1e-9)
      for (const focus of foci)
        for (let i = 0; i < STAMP_STEPS; i++) {
          const { c: ci, ph } = stampAt(i)
          const C = KAKSHYA_ORDER[ci]!
          for (const q of ph === 'rotate' ? [0, 0.25, 0.5, 0.75, 1] : [1]) {
            const { scene } = draw(inp, g, rest(focus, { sky, stamp: { i, q } }))
            const pat = all(scene).filter((m): m is SectorMark => m.t === 'sector' && m.cls.startsWith('kx-pat'))
            expect(pat).toHaveLength(12)
            const turn = stampTurn(inp, C, ph, q)
            expect(Math.abs(turn)).toBeLessThanOrEqual(180)
            for (const m of pat) {
              expect([m.r0, m.r1]).toEqual([rIn, rOut])
              expect(Math.abs(wrap180(m.a0 - circleTheta(g.f, turn + 30 * (Number(m.data?.pat) - 1))))).toBeLessThan(1e-9)
            }
            // the signed turn: the shorter way, wrap180(30° × sign) exactly (a deviation from T1-05's forward turn, IN-kakshya §16)
            if (ph !== 'appear') expect(stampTurn(inp, C, ph, 1)).toBe(wrap180(30 * inp.natal[C]))
            expect(pat.filter((m) => m.cls.includes('kx-pat-on')).map((m) => m.data?.pat)).toEqual([...av.bavOffsets!.table[focus]![C]!].sort((a, b) => a - b))
            const drop = paths(scene, 'kx-rk kx-g').find((m) => m.data?.drop === C)
            if (ph === 'drop') {
              const want = SIGNS.filter((s) => av.prastara[focus][C][s] === 1)
              const got = String(drop?.data?.signs ?? '').split(' ').filter(Boolean).map(Number)
              expect([...got].sort((a, b) => a - b)).toEqual(want)
              expect(drop!.pieces).toHaveLength(want.length)
              drop!.pieces.forEach((pc, j) => expect(Math.abs(wrap180(ang(g, pc[0]!) - circleTheta(g.f, slotMid(got[j]!, ci))))).toBeLessThan(1e-9))
            } else expect(drop).toBeUndefined()
            // an empty ring (before the first drop) draws no path
            const ring = ringPaths(scene, 'kx-rk kx-g').find((m) => m.data?.g === focus && m.data?.drop === undefined)
            expect(ring?.pieces.length ?? 0).toBe(sum(KAKSHYA_ORDER.slice(0, ci).map((x) => sum(av.prastara[focus][x]))))
            if (ring) expect(String(ring.data?.slots).replace(/-/g, '').length).toBe(12 * ci)
            expect(pinMarks(scene)).toEqual([])
            expect(scene.text.some((t) => t.id.startsWith('cap-bl') || t.id.startsWith('cap-br'))).toBe(false)
            const hub = scene.text.filter((t) => t.id.startsWith('stamp'))
            expect(hub.filter((t) => t.id.startsWith('stamp0-')).map((t) => t.text).join(' ')).toBe(`Stamp · ${inp.labels.lord(focus)}`)
            for (const t of hub) expect(reach(g, t.box), t.text).toBeLessThanOrEqual(rIn)
            expect(scene.counts.stampHub).toBe(1)
            audited(scene)
          }
        }
    })

  it('S10-AV3 a contributor whose sign moves (Chennai 1980, the Moon and the Lagna): never turned, its cells dotted --caution, its houses washed and numbered only as it appears and from its rotate step no cell washed and no house numeral (its houses in words), an open stroke dropped into each sign whose cell the engine lists and a stroke into each fixed point (ruling C9); the hub says its sign varies', () => {
    const c = charts.chennai1980
    const inp = inputOf(c)
    const cells = cellKeys(c)
    const g = geomAt(inp, 488)
    // the signs named where the engine lists them (UT-5 `moonSigns`: the Moon in Kumbha, then Mīna, on 1980-03-16), and
    // nowhere else: no engine field lists the Lagna's (Port-C wave 4; wave-3 review 2 asked for them)
    expect([inp.movingSigns('Mo'), inp.movingSigns('As'), inp.movingSigns('Su')]).toEqual([[10, 11], null, null])
    const refInp = inputOf(charts.ref)
    expect(KAKSHYA_ORDER.map((x) => refInp.movingSigns(x))).toEqual(KAKSHYA_ORDER.map(() => null))
    const signsSaid = (C: 'Mo' | 'As'): string => (C === 'Mo' ? ' (Aquarius, then Pisces)' : '')
    // Jupiter's houses from each (BPHS 66.53–55, the engine's table), said as a list (review 2 of wave 4: `the signs its
    // houses that give Jupiter a point (2, 5, 7, 9, 11) fall in change with it` read first as `fall in change`)
    const housesSaid = { Mo: '2, 5, 7, 9 and 11', As: '1, 2, 4, 5, 6, 7, 9, 10 and 11' } as const
    for (const C of ['Mo', 'As'] as const) {
      const ci = KAKSHYA_ORDER.indexOf(C)
      const houses = c.ashtakavarga.bavOffsets!.table.Ju![C]!
      expect(houses.join(', ')).toBe(housesSaid[C].replace(' and', ','))
      for (const ph of [0, 1, 2]) {
        const { scene } = draw(inp, g, rest('Ju', { stamp: { i: 3 * ci + ph, q: 1 } }))
        const pat = all(scene).filter((m): m is SectorMark => m.t === 'sector' && m.cls.startsWith('kx-pat'))
        expect(pat).toHaveLength(12)
        for (const m of pat) {
          expect(m.cls).toContain('kx-pat-o')
          expect(Math.abs(wrap180(m.a0 - circleTheta(g.f, 30 * (Number(m.data?.pat) - 1))))).toBeLessThan(1e-9)
        }
        // as it appears its houses are washed and 600, as every contributor's; never turned, it then washes none
        // (green-up review 2 found the Meṣa-based wash kept through the drop, over signs the strokes do not fall into)
        const washed = pat.filter((m) => m.cls.split(' ').includes('kx-pat-on')).map((m) => Number(m.data?.pat))
        const bold = scene.text.filter((t) => t.id.startsWith('pat-') && t.weight === 600).map((t) => Number(t.data?.pat))
        expect([washed, bold], `${C} phase ${ph}`).toEqual(ph === 0 ? [houses, houses] : [[], []])
        // wave-3 review 2: from the rotate step on the ring kept its numerals 1–12 (at 400), house 1 over Meṣa, so it
        // read as houses counted from Aries; never turned, it numbers no house
        expect(scene.text.filter((t) => t.id.startsWith('pat-')).map((t) => Number(t.data?.pat)), `${C} phase ${ph}`).toEqual(ph === 0 ? Array.from({ length: 12 }, (_, h) => h + 1) : [])
        if (ph === 0) continue
        const line1 = scene.text.filter((t) => t.id.startsWith('stamp1-'))
        expect(line1.map((t) => t.text).join(' ')).toBe(`${inp.labels.lord(C)} sign varies`)
        // `varies` is the shared Varies mark (W16): the word over its dotted rule, titled, a graha's with its houses in words
        const vy = line1.find((t) => t.text === 'varies')!
        expect(vy.title).toBe(C === 'As' ? inp.lagnaVariesTitle : `The birth time is unknown: the Moon’s sign changes over the birth day${signsSaid(C)}, so the signs of its houses ${housesSaid[C]}, which give Jupiter a point, change with it, and its slots stay open where that changes the point.`)
        const rule = lines(scene, 'kx-vy').find((l) => Math.abs(l.p0[0] - vy.box.x0) < 1e-9 && Math.abs(l.p1[0] - vy.box.x1) < 1e-9)
        expect(rule).toBeDefined()
        expect(rule!.p0[1]).toBeCloseTo(vy.y + VY_DROP, 9)
        const drop = paths(scene, 'kx-rk-o kx-g').find((m) => m.data?.drop === C)
        const solid = paths(scene, 'kx-rk kx-g').find((m) => m.data?.drop === C)
        const open = SIGNS.filter((s) => cells.has(`Ju.${C}.${s}`))
        const fixed = SIGNS.filter((s) => !cells.has(`Ju.${C}.${s}`) && c.ashtakavarga.prastara.Ju[C][s] === 1)
        expect(open.length).toBeGreaterThan(0)
        if (ph === 2) expect([String(drop?.data?.signs), String(solid?.data?.signs ?? '')]).toEqual([open.join(' '), fixed.join(' ')])
        else expect([drop, solid]).toEqual([undefined, undefined])
        audited(scene)
      }
      for (const ph of [1, 2]) expect(stampWords(c.ashtakavarga, 'Ju', 3 * ci + ph, inp.natal, inp.moves, inp.movingSigns)).toBe(`Stamp, step ${3 * ci + ph + 1} of 24: the ${C === 'Mo' ? 'Moon' : 'Lagna'}’s sign changes over the birth day${signsSaid(C)}, so the signs of its houses ${housesSaid[C]}, which give Jupiter a point, change with it, and its slots stay open where that changes the point`)
    }
    // the words name the houses in the plural (model `movesWords`): every BAV table in force gives each graha points from
    // each contributor in three houses or more
    for (const v of ['bphs', 'varahamihira', 'bphsLiteralText'] as const) for (const T of RINGS) for (const C of KAKSHYA_ORDER) expect(bavTable(v)[T][C].length, `${v} ${T}←${C}`).toBeGreaterThanOrEqual(3)
  })

  // the ring as drawn and the strokes it drops agree (green-up review 2: the Moon's ring on Chennai stayed washed at
  // Meṣa-based signs while its strokes fell elsewhere, six of seven from unwashed cells)
  it('S10-AV3 at every drop step the washed cells of the ring as drawn cover exactly the signs its strokes fall into (a turned contributor), and a contributor whose sign moves washes none (every graha and contributor, the reference chart and Chennai 1980)', () => {
    let turned = 0
    let moving = 0
    for (const key of ['ref', 'chennai1980'] as const) {
      const c = charts[key]
      const inp = inputOf(c)
      const g = geomAt(inp, 488)
      for (const focus of RINGS)
        for (const [ci, C] of KAKSHYA_ORDER.entries()) {
          const { scene } = draw(inp, g, rest(focus, { stamp: { i: 3 * ci + 2, q: 1 } }))
          const pat = all(scene).filter((m): m is SectorMark => m.t === 'sector' && m.cls.startsWith('kx-pat'))
          // the sign each drawn cell stands over, from its start angle
          const over = (m: SectorMark): number => SIGNS.find((x) => Math.abs(wrap180(m.a0 - circleTheta(g.f, 30 * x))) < 1e-9)!
          const washed = pat.filter((m) => m.cls.split(' ').includes('kx-pat-on')).map(over)
          const dropped = all(scene)
            .filter((m): m is PathMark => m.t === 'path' && m.data?.drop === C)
            .flatMap((m) => String(m.data?.signs).split(' ').map(Number))
          const at = `${key} ${focus} from ${C}`
          if (inp.moves(C)) {
            expect(washed, at).toEqual([])
            moving++
          } else {
            expect([...washed].sort((a, b) => a - b), at).toEqual([...dropped].sort((a, b) => a - b))
            turned++
          }
        }
    }
    // the reference chart's 56 and Chennai's 42 turned (its Moon and Lagna move: 14)
    expect([turned, moving]).toEqual([98, 14])
  })

  it('S10-AV3 the step in words: the houses, the turn, the drop with the points so far of the BAV', () => {
    const c = charts.ref
    const av = c.ashtakavarga
    const inp = inputOf(c)
    const h = av.bavOffsets!.table.Su!.Sa!
    expect(stampWords(av, 'Su', 0, inp.natal, inp.moves, inp.movingSigns)).toBe(`Stamp, step 1 of 24: the houses from Saturn that give the Sun a point, ${h.join(', ')}`)
    expect(stampWords(av, 'Su', 1, inp.natal, inp.moves, inp.movingSigns)).toBe(`Stamp, step 2 of 24: Saturn’s houses turned to its sign, ${signWords(inp.natal.Sa)}`)
    expect(stampWords(av, 'Su', 2, inp.natal, inp.moves, inp.movingSigns)).toBe(`Stamp, step 3 of 24: ${pointsWords(h.length)} dropped into Saturn’s slots, ${h.length} of ${av.expectedTotals.bav.Su} so far`)
    expect(stampWords(av, 'Su', 23, inp.natal, inp.moves, inp.movingSigns)).toMatch(new RegExp(`, ${av.expectedTotals.bav.Su} of ${av.expectedTotals.bav.Su} so far$`))
  })
})

describe('S10-AV1 the next point’s row and its words (IN-kakshya §8, §14)', () => {
  it('S10-AV1 the row waits on AV1 and the pins both (R-R: its verb reads the graha’s slot from the pins; layers review 3 found it landing on AV1 alone, `enters` turning to `re-enters`): pending until both land, failed where either failed, `unknown` under an unknown time and nothing asked; `re-enters` where the pins put the graha in that slot; the countdown drawn and said', () => {
    const c = charts.ref
    const inp = inputOf(c)
    const { sky } = skyOf(c, inp, T)
    const d = display()
    const zone = displayZone(c.input, c.time, d)
    const pin = sky.pins.Su!
    const answer = (sign: number, slot: number): NextKakshyaBindu => ({ body: 'Su', jdUt: T, searchEnd: T + 3650, next: { jdUt: T + 8.5, sign, slot, lord: KAKSHYA_ORDER[slot]!, motion: 'direct' } })
    const base = { timeKnown: true, nx: answer(pin.sign, pin.index), nxFailed: false, pins: sky.pins, pinsFailed: false, g: 'Su' as const, t: T, zone, display: d }
    expect([nextRow({ ...base, pins: null }), nextRow({ ...base, nx: null }), nextRow({ ...base, nx: null, pins: null })].map((x) => x.kind)).toEqual(['pending', 'pending', 'pending'])
    expect([nextRow({ ...base, pins: null, pinsFailed: true }), nextRow({ ...base, nx: null, nxFailed: true })].map((x) => x.kind)).toEqual(['failed', 'failed'])
    expect(nextRow({ ...base, timeKnown: false, nx: null, pins: null }).kind).toBe('unknown')
    const re = nextRow(base)
    const other = nextRow({ ...base, nx: answer((pin.sign + 6) % 12, 2) })
    expect([re.kind === 'at' && re.same, other.kind === 'at' && other.same]).toEqual([true, false])
    // the countdown counts civil days in the chart's zone (shared/format): `in 9 d` here, said `in 9 days`
    expect(re.kind === 'at' ? [re.date, re.countdown, re.said, re.exact] : null).toEqual([fmtDate(T + 8.5, zone, d), 'in 9 d', 'in 9 days', formatCountdown(T, T + 8.5, zone).exact])
    expect(nextRow({ ...base, nx: { ...base.nx, next: null } })).toEqual({ kind: 'none', end: fmtDate(T + 3650, zone, d) })
    // the spoken list says the countdown in words, the drawn caption keeps its abbreviation (§8)
    const words = skyWords({ av: c.ashtakavarga, sky: { ...sky, next: re }, stamp: null, drawn: 'Su', field: false, step: 'rest', natal: inp.natal, moves: inp.moves, movingSigns: inp.movingSigns, timeKnown: true, nodesCount: inp.nodesCount })
    expect(words.find((w) => w.startsWith('The Sun’s next point: '))).toContain('(in 9 days)')
    expect(words.join(' ')).not.toMatch(/\bin \d+ d\b/)
  })

  it('S10-AV1 a countdown in words: days, hours and minutes, the singular for one, `under a minute`, `ago` kept', () => {
    expect(['in 8 d', 'in 1 d', 'in 13h 42m', 'in 1h 01m', 'in 49m', 'in 1m', 'in <1m', '8 d ago', '13h 05m ago', '<1m ago'].map(countdownWords)).toEqual(['in 8 days', 'in 1 day', 'in 13 hours 42 minutes', 'in 1 hour 1 minute', 'in 49 minutes', 'in 1 minute', 'in under a minute', '8 days ago', '13 hours 5 minutes ago', 'under a minute ago'])
  })
})

describe('the field’s grid of cells (IK.md §4 Grid; IN-kakshya §8)', () => {
  it('every cell has its ring’s graha as its row: in Field the seven rows outer to inner (Sa … Mo), in Graha the drawn ring’s alone; each row’s cells in sign order Ar to Pi (the order → walks); no cell outside a row', () => {
    for (const key of ['ref', 'chennai1980'] as const) {
      const inp = inputOf(charts[key])
      for (const F of [600, 488, 388]) {
        const g = geomAt(inp, F)
        for (const p of [0, 1] as const) {
          const { rows, loose } = hitRows(draw(inp, g, rest('Ju', { p })).scene.hit)
          expect(loose).toEqual([])
          expect(rows.map(([r]) => r)).toEqual(p ? [...RINGS] : ['Ju'])
          for (const [r, hs] of rows) expect(hs.map((h) => h.key)).toEqual(SIGNS.map((s) => `${r}:${s}`))
        }
      }
    }
  })
})

// The host's prastāra beside the field (IN-kakshya §9, §11; ruling C9): a cell the engine lists
// (`ashtakavarga.prastara.<P>.<C>.<s>`) is undetermined, every other cell its point. Review 1 of the green-up found the
// cells printing their noon points under a marked row head.
describe('S10-AV6 the prastāra beside the field, per cell (IN-kakshya §9)', () => {
  type El = ReturnType<typeof createElement>
  let Ashtakavarga: (p: { chart: ChartResult }) => El
  let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
  beforeAll(async () => {
    ;({ Ashtakavarga } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Ashtakavarga' + '.tsx')) as { Ashtakavarga: typeof Ashtakavarga })
    ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  }, 60_000)

  it('S10-AV6 the host step’s chart, Chennai 1980-03-15, time unknown: the Sun’s prastāra marks undetermined exactly the cells the engine lists (Saturn’s row at Cn, Le, Li, Sc, Sg and Aq, the Lagna’s in all twelve), titled and said so, and every other cell its point', () => {
    const c = computeChart({ ...states.unknownTime!.input, name: 'Chennai 1980-03-15, time unknown', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const cells = cellKeys(c)
    // the vector, derived by hand (provenance: derived): Saturn moves from Vi into Le that day, and BPHS's Su←Sa houses
    // are 1, 2, 4, 7, 8, 9, 10 and 11, so from Vi the points fall in Vi Li Sg Pi Ar Ta Ge Cn and from Le in Le Vi Sc Aq
    // Pi Ar Ta Ge: Cn, Le, Li, Sc, Sg and Aq differ over the day, Ar Ta Ge Vi Pi hold a point all day and Cp none
    expect(SIGNS.filter((s) => cells.has(`Su.Sa.${s}`))).toEqual([3, 4, 6, 7, 8, 10])
    expect(SIGNS.filter((s) => cells.has(`Su.As.${s}`))).toEqual(SIGNS)
    vi.stubGlobal('window', { devicePixelRatio: 1 })
    let html: string
    try {
      html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: mergeCalcSettings({}), display: display() }, children: createElement(Ashtakavarga, { chart: c }) }))
    } finally {
      vi.unstubAllGlobals()
    }
    const at = html.indexOf('<section class="panel av-pr"')
    expect(at).toBeGreaterThan(0)
    const pr = html.slice(at, html.indexOf('</section>', at))
    // the Sun's prastāra (the view's first), its columns by sign, Ar to Pi
    expect(pr).toMatch(/aria-label="Prastāra of [^:"]+: contributors in kakṣyā order by sign"/)
    expect(pr).toContain('<span class="who" title="')
    const rows = (/<tbody>([\s\S]*)<\/tbody>/.exec(pr)?.[1] ?? '').split('<tr').slice(1, 1 + KAKSHYA_ORDER.length)
    expect(rows).toHaveLength(KAKSHYA_ORDER.length)
    const said: string[] = []
    KAKSHYA_ORDER.forEach((C, i) => {
      const tds = [...rows[i]!.matchAll(/<td class="(ud|on|off)"(?: title="([^"]*)")?>([\s\S]*?)<\/td>/g)]
      expect(tds.map((m) => m[1] === 'ud'), C).toEqual(SIGNS.map((s) => cells.has(`Su.${C}.${s}`)))
      for (const s of SIGNS) {
        const [, cls, title, inner] = tds[s]!
        if (cls === 'ud') {
          expect(title).toBe(UNDETERMINED_TITLE)
          // the shared Varies mark, a figure wide, no point and no digit; said `undetermined, varies with birth time`
          expect(inner).toBe('<span class="vy">\u2007<span class="visually-hidden sr-text">undetermined, varies with birth time</span></span>')
        } else {
          expect([cls, title]).toEqual([c.ashtakavarga.prastara.Su[C][s] === 1 ? 'on' : 'off', undefined])
        }
      }
      said.push(`${C} ${tds.filter((m) => m[1] === 'ud').length}`)
    })
    console.info(`S10-AV6 the Sun's prastāra on 1980-03-15, the undetermined cells per row: ${said.join(', ')}`)
  })
})

describe('S10-AV4: the rule line’s source is the engine’s (IN-kakshya §17)', () => {
  type El = ReturnType<typeof createElement>
  let Kakshya: (p: Record<string, unknown>) => El
  let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
  beforeAll(async () => {
    // the .tsx components load at run time (the kit tests' pattern: this test project has no JSX library)
    ;({ Kakshya } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/kakshya/Kakshya' + '.tsx')) as { Kakshya: typeof Kakshya })
    ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  }, 60_000)
  /** The card's rule line as drawn (its statement and source, `… · <source>`, the IAST runs' tags left out), rendered for a chart. */
  const ruleOf = (c: ChartResult): string => {
    const html = renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: display() },
        children: createElement(Kakshya, { chart: c, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
      }),
    )
    const i = html.indexOf('inst-rl-what')
    expect(i, 'the rule line is drawn').toBeGreaterThan(0)
    return html.slice(i, html.indexOf('<span class="visually-hidden sr-text">', i)).replace(/<[^>]+>/g, '')
  }

  it('S10-AV4 the source follows chart.ashtakavarga.kakshyaSource: the engine’s, a changed one, and where it is absent the words that say so (no constant of the renderer’s)', () => {
    const c = charts.ref
    const ENGINE = 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'
    expect(c.ashtakavarga.kakshyaSource).toBe(ENGINE)
    expect(ruleOf(c)).toContain(` · ${ENGINE}`)
    const changed = { ...c, ashtakavarga: { ...c.ashtakavarga, kakshyaSource: 'A changed source 1.2–3' } }
    const r1 = ruleOf(changed)
    expect(r1).toContain(' · A changed source 1.2–3')
    expect(r1).not.toContain('Phaladīpikā')
    const { kakshyaSource: dropped, ...withoutSource } = c.ashtakavarga
    expect(dropped).toBe(ENGINE)
    const r2 = ruleOf({ ...c, ashtakavarga: withoutSource as AshtakavargaResult })
    expect(r2).toContain(' · the order’s source was not given')
    expect(r2).not.toContain('Phaladīpikā')
  })

  // IN-kakshya §7, §8 (in this block for its render): the order's lords drawn as the captions write a graha (the label
  // mode's `grahaShort`), and heard by their English names through the kit's `whatSaid`. Review 2 of wave 4 found the
  // line heard `in the order Sa Ju Ma …` (a screen reader reads `As`, `Me`, `Ma` as words) and drawn in Latin codes under
  // Devanagari labels beside the captions' names
  it('the rule line draws the kakṣyā order’s lords as the captions write them (`Sa Ju … As`; under Devanagari labels their names, one sa-Deva run, no Latin code) and is heard with their English names in both, its hidden words naming no lord by an abbreviation', () => {
    const ENGINE = 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'
    const statement = (order: string): string => `Kakṣyā 8 × 3°45′ in the order ${order} · ring = whose BAV · stroke = a point from the kakṣyā’s lord`
    const SAID = `Rule · Kakṣyā 8 × 3 degrees 45 minutes in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna · ring = whose BAV · stroke = a point from the kakṣyā’s lord · ${ENGINE}`
    const CODES = /\b(Sa|Ju|Ma|Su|Ve|Me|Mo|As)\b/
    const lineOf = (d: DisplaySettings): { html: string; drawn: string; said: string } => {
      const page = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: mergeCalcSettings({}), display: d },
          children: createElement(Kakshya, { chart: charts.ref, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
        }),
      )
      const i = page.indexOf('<span class="inst-rl-what"')
      const hidden = page.indexOf('<span class="visually-hidden sr-text">', i)
      const html = page.slice(i, hidden)
      return { html, drawn: html.replace(/<[^>]+>/g, ''), said: page.slice(hidden, page.indexOf('</span></span>', hidden)).replace(/<[^>]+>/g, '') }
    }
    // the Latin label modes: the codes the captions write, drawn; the names heard
    const latin = lineOf(display())
    expect(latin.drawn).toBe(`Rule · ${statement('Sa Ju Ma Su Ve Me Mo As')} · ${ENGINE}`)
    expect(latin.said).toBe(SAID)
    // under Devanagari labels the names, as `labels.lord` gives them to the captions (`outer to inner: शनि …`), in one
    // run tagged sa-Deva; heard as in the Latin modes
    const d = display({ script: 'hi' })
    const inp = inputOf(charts.ref, d)
    const names = KAKSHYA_ORDER.map(inp.labels.lord).join(' ')
    expect(names).toBe('शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न')
    const deva = lineOf(d)
    expect(deva.drawn).toBe(`Rule · ${statement(names)} · ${ENGINE}`)
    expect(deva.html).toContain(`<span lang="sa-Deva">${names}</span>`)
    expect(deva.drawn).not.toMatch(CODES)
    expect(deva.said).toBe(SAID)
    for (const l of [latin, deva]) expect(l.said).not.toMatch(CODES)
    // the title, wherever the ladder leaves words out, is the whole rule as drawn (the kit's `ruleText`), so it names the
    // lords as the line does
    expect(ruleText({ what: ruleWhat(inp.labels.lord), source: ENGINE })).toBe(deva.drawn)
    console.info(`the rule line under Devanagari labels: drawn “${deva.drawn}”; heard “${deva.said}”`)
  })

  // ruling C92 (in this block for its render, a case of S10-AV3): the card offers the Stamp iff the engine's
  // `bavOffsetsHold` is true; false or absent, it is not offered (fail closed), while Śodhana still is
  it('S10-AV3 the Stamp is offered on a chart whose `bavOffsetsHold` is true, and not where it is false or absent (ruling C92; IR-AV §4.1)', () => {
    const buttons = (av: AshtakavargaResult): string[] => {
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: mergeCalcSettings({}), display: display() },
          children: createElement(Kakshya, { chart: { ...charts.ref, ashtakavarga: av }, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
        }),
      )
      return [...html.matchAll(/<button [^>]*class="btn small (kx-shod|kx-stamp)[" ]/g)].map((m) => m[1]!)
    }
    const av = charts.ref.ashtakavarga
    expect(av.bavOffsetsHold).toBe(true)
    const { bavOffsetsHold: held, ...without } = av
    expect(held).toBe(true)
    const said = [
      ['true', buttons(av)],
      ['false', buttons({ ...av, bavOffsetsHold: false })],
      ['absent', buttons(without as AshtakavargaResult)],
    ] as const
    expect(said.map(([k, b]) => `${k}: ${b.join(' ')}`)).toEqual(['true: kx-shod kx-stamp', 'false: kx-shod', 'absent: kx-shod'])
    console.info(`S10-AV3 the Stamp offered by the flag: ${said.map(([k, b]) => `${k} → ${b.includes('kx-stamp') ? 'offered' : 'not offered'}`).join('; ')}`)
  })

  // SCOPE C57, C21, C64, C72 (in this block for its render, not a case of S10-AV4): before the card's width is read it
  // stands as the narrowest (the 1280 card): the gloss is left out of the title and listed, and the rule line is given
  // every tag and check, for the kit's ladder to fit
  it('SCOPE C57 (C21, C64, C72) the card at its narrowest: no gloss in the title; the note `+1` titled with what was left out; the spoken list and Copy as text saying it with the gloss; the rule line given every tag and check', () => {
    const html = renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: display() },
        children: createElement(Kakshya, { chart: charts.ref, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
      }),
    )
    expect(html).not.toContain('class="inst-deva"')
    expect(html).not.toContain('कक्ष्या</span></h2>')
    const at = html.indexOf('<span class="inst-note">')
    expect(at, 'the card has a note').toBeGreaterThan(0)
    const note = html.slice(at, html.indexOf('<span class="inst-grow">', at))
    expect(note).toContain('<span class="kx-gloss-left" title="Not drawn for want of room: the name in Devanagari">')
    expect(note.replace(/<[^>]+>/g, '')).toBe('+1')
    const ul = html.slice(html.indexOf('inst-spoken'), html.indexOf('</ul>', html.indexOf('inst-spoken')))
    const lines = ul.split('<li').slice(1).map((l) => l.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ''))
    expect(lines.at(-1)).toBe(glossLine())
    // the gloss's run tagged as Devanagari for a screen reader (A11Y-008)
    expect(ul.split('<li').at(-1)).toContain('<span lang="sa-Deva">कक्ष्या</span>')
    // every tag, drawn or in the line's title (the kit's ladder places them; SCOPE C72), and each check
    for (const t of ['BAV BPHS', 'empty = blank']) expect(html, t).toContain(t)
    // each check's label drawn (its runs' tags left out: `7 × 96 <span lang="sa-Latn">kakṣyā</span>`), titled and heard
    // in its words (`7 rings of 96 slots: holds`)
    const text = html.replace(/<[^>]+>/g, '')
    for (const c of kxData(charts.ref.ashtakavarga, 'bphs').checks) {
      expect(text, c.label).toContain(c.label)
      expect(html, c.text).toContain(`title="${c.text}"`)
    }
  })

  // SCOPE C23: a citation stays in Latin digits everywhere, the rule line's title and spoken words included: it names an
  // edition's verse and is copied and searched as printed (green-up review 1 found `Phaladīpikā २३.१६–१९` there)
  it('S10-AV4 under Devanagari numerals the source keeps its Latin digits, drawn and in the rule’s title, while the checks take the numerals', () => {
    const ENGINE = 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'
    const html = renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: display({ numerals: 'devanagari' }) },
        children: createElement(Kakshya, { chart: charts.ref, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
      }),
    )
    const i = html.indexOf('inst-rl-what')
    const hidden = html.indexOf('<span class="visually-hidden sr-text">', i)
    const drawn = html.slice(i, hidden).replace(/<[^>]+>/g, '')
    expect(drawn).toContain(` · ${ENGINE}`)
    // the rule's whole text (`ruleText`: its title once the line steps down a rung, and what a screen reader hears)
    const said = html.slice(hidden, html.indexOf('</span></span>', hidden)).replace(/<[^>]+>/g, '')
    expect(said.startsWith('Rule · ') && said.endsWith(` · ${ENGINE}`), said).toBe(true)
    // no citation in Devanagari digits (the Phaladīpikā's 23.16, the Sūrya Siddhānta's 12.31)
    for (const n of ['२३.१६', '१२.३१']) expect(html).not.toContain(n)
    // the checks take the display's numerals (the SAV sum's 337)
    expect(html).toContain('SAV sum ३३७')
    // and so do the tags' words and titles, which the kit's ladder may move into the rule's words (SCOPE C72; the wave-3
    // e2e found `The digit 1` there under Devanagari numerals)
    expect(html).toContain('Prastāra marks: The digit १.')
    expect(html).not.toContain('The digit 1')
  })

  // SCOPE C173(a): every spoken angle in the display's numerals. The model says the slot in TRUNCATED's Latin digits
  // (`spokenLines`), and the card sets the whole spoken list in the display's numerals (`n`), so the list a screen
  // reader hears and Copy as text say `८ slots of ३ degrees ४५ minutes`
  it('under Devanagari numerals the spoken list says the slot’s angle in the display’s digits', () => {
    const html = renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: display({ numerals: 'devanagari' }) },
        children: createElement(Kakshya, { chart: charts.ref, tabId: null, focus: 'Su', selected: null, onSelect: () => undefined, link: null, onHover: () => undefined, step: 'rest', onStep: () => undefined }),
      }),
    )
    const list = html.slice(html.indexOf('class="visually-hidden inst-spoken"'))
    const first = /<li>(.*?)<\/li>/.exec(list)?.[1]?.replace(/<[^>]+>/g, '') ?? ''
    expect(first).toContain('each sign in ८ slots of ३ degrees ४५ minutes, one per lord')
    expect(first).not.toMatch(/[0-9]/)
  })
})
