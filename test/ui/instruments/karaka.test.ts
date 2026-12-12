/**
 * The Kāraka Ladder (T1-07; docs/spec/redesign/IN-karaka.md; INSTRUMENTS-PORT §6.3 unit tests). Every chart is the
 * engine's own (computeChart on test/fixtures/instrument-states.json's reference and unknown-time inputs, under each
 * kāraka scheme), plus three instants on the reference place: INSTRUMENTS T1-07's golden instant JD 2416075.28631
 * (verdict I13), and two instants the prototype's JA1 scan found Moon's advancement crossing Rāhu's (AmK) and Saturn's
 * (the AK), read from `docs/plan/design/prototype/instruments/data/07-karaka-ladder.js` (`cases.tie`, `cases.aktie`:
 * instants only; every expected value here is the engine's, formatted).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, DisplaySettings, PlanetId } from '@shared/types'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { rulerX } from '../../../src/renderer/src/instruments/kit/frames'
import { noonFindings } from '../../../src/renderer/src/instruments/kit/format'
import { tokenEase, tokenMs, type MotionFrame } from '../../../src/renderer/src/instruments/kit/motion'
import type { Mark, Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { angleFmt, angleText } from '../../../src/renderer/src/components/planetFacts'
import { arcInSignText, KARAKA_SCHEME_TEXT, karakaRows, karakaSchemeUnverified, UNDETERMINED_MARKED } from '../../../src/renderer/src/model/jaiminiView'
import { UNDETERMINED_TITLE } from '../../../src/renderer/src/model/vargaView'
import { labelModeOf } from '../../../src/renderer/src/model/names'
import {
  bodyHeight,
  CHECK_RANKS,
  CHECK_TIES,
  columns,
  deriveCaption,
  foldLanes,
  foldList,
  foldRuns,
  followKey,
  hitKeys,
  karakaModel,
  klLabels,
  KL_MIN_W,
  KL_WIDE_MIN,
  layoutKaraka,
  marginOf,
  motionPlan,
  motionWindow,
  RULE_SOURCE,
  rowSpoken,
  ruleTags,
  ruleWhat,
  spokenLines,
  stateKaraka,
  stepOfMode,
  type KlModel,
} from '../../../src/renderer/src/instruments/karaka/layout'

const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
const ref = states.reference!.input

/** A chart at the reference place at a UT instant (JD), through a fixed offset of 0 less the instant's fraction of a second. */
function atJd(jd: number, patch: object = {}): ChartResult {
  const ms = Math.round((jd - 2440587.5) * 86400000)
  const d = new Date(ms)
  const frac = (((ms % 1000) + 1000) % 1000) / 1000
  return computeChart(
    {
      ...ref,
      name: `JD ${jd}`,
      dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() },
      timeMode: 'fixedOffset',
      fixedOffsetMinutes: -frac / 60,
      offsetChoice: null,
    },
    mergeCalcSettings(patch),
  )
}

const GOLDEN_JD = 2416075.28631
const TIE_JD = 2447030.5325196506
const AKTIE_JD = 2447030.6399696656

const charts = {} as Record<'ref' | 'unknown' | 'sevenMatruPutraSame' | 'sevenNoPitri' | 'golden' | 'tie' | 'tieFull' | 'aktie', ChartResult>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const s = mergeCalcSettings({})
  charts.ref = computeChart(ref, s)
  charts.unknown = computeChart(states.unknownTime!.input, s)
  for (const scheme of ['sevenMatruPutraSame', 'sevenNoPitri'] as const) charts[scheme] = computeChart(ref, mergeCalcSettings({ jaimini: { karaka: { scheme } } }))
  charts.golden = atJd(GOLDEN_JD)
  const arcsecond = { jaimini: { karaka: { tiePrecision: 'arcsecond' } } }
  charts.tie = atJd(TIE_JD, arcsecond)
  charts.tieFull = atJd(TIE_JD)
  charts.aktie = atJd(AKTIE_JD, arcsecond)
})

const display = (patch: { script?: 'en' | 'hi'; nameStyle?: 'simple' | 'iast'; numerals?: 'latin' | 'devanagari' } = {}): DisplaySettings => ({
  ...DEFAULT_DISPLAY_SETTINGS,
  labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: patch.script ?? 'en' },
  nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: patch.nameStyle ?? 'iast' },
  format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: patch.numerals ?? 'latin' },
})
const model = (c: ChartResult, d: DisplaySettings = display()): KlModel => karakaModel(c, klLabels(d, labelModeOf(d)))

/**
 * Body sizes: P = 726 and 566 as T1-07 names them (1066, 906); the app's own bodies at the 1440 and 1280 windows, 1057
 * and 897 (P = 717, 557; IN-karaka §1); the narrow form; the least width.
 */
const WIDE = [1066, 1057, 906, 897]
const ALL_W = [1089, 1066, 1057, 929, 906, 897, 700, 699, 520, KL_MIN_W]
const box = (m: KlModel, w: number): { w: number; h: number } => ({ w, h: bodyHeight(m.rows.length) })

/** The kit's tick lines (`rulerMark`: `.inst-tk`, keyed by graha in `data-id`) of a scene. */
const ticks = (s: Scene): Extract<Mark, { t: 'line' }>[] => s.static.filter((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && m.cls === 'inst-tk')
const tickOf = (s: Scene, p: PlanetId): Extract<Mark, { t: 'line' }> => {
  const t = ticks(s).filter((m) => m.data?.id === p)
  expect(t, `one tick for ${p}`).toHaveLength(1)
  return t[0]!
}
const texts = (s: Scene): string[] => s.text.map((t) => t.text)

describe('Kāraka Ladder: the F6 ruler (T-ANG)', () => {
  it('draws each tick at x0 + P·advancement/30 within 0.01° × P/30 at P = 726, 717, 566 and 557, and the scene reads every mark back', () => {
    const m = model(charts.ref)
    for (const w of WIDE) {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      const f = columns(w).f
      expect(f.P).toBe(w - 340)
      for (const a of charts.ref.karakas.assignments) {
        const t = tickOf(s, a.planet!)
        expect(Math.abs(t.p0[0] - (f.x0 + (f.P * a.advancement!) / 30))).toBeLessThanOrEqual((0.01 * f.P) / 30)
        expect(t.frame).toEqual({ name: 'kl', v: a.advancement })
      }
      const audit = auditScene(s)
      expect(audit.frames.kl!.unread).toBe(0)
      expect(audit.frames.kl!.errMax).toBeLessThanOrEqual(0.01)
    }
  })

  it("places Rāhu's tick at the engine's advancement (30° − d never recomputed) and its circle at its degree in the sign", () => {
    const c = charts.ref
    const ra = c.karakas.assignments.find((a) => a.planet === 'Ra')!
    const m = model(c)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    const f = columns(1066).f
    expect(tickOf(s, 'Ra').p0[0]).toBe(rulerX(f, ra.advancement!))
    const circle = s.static.find((x) => x.t === 'circle' && x.cls === 'kl-ra')
    expect(circle && circle.t === 'circle' && circle.cx).toBe(rulerX(f, c.bodies.Ra.degInSign))
    expect(s.counts.rahu).toBe(1)
    // the construction's labels, where the gap holds them, sit between the circle and the tick
    for (const t of s.text.filter((x) => x.id === 'p:rr' || x.id === 'p:rd')) {
      const [lo, hi] = [Math.min(rulerX(f, c.bodies.Ra.degInSign), rulerX(f, ra.advancement!)), Math.max(rulerX(f, c.bodies.Ra.degInSign), rulerX(f, ra.advancement!))]
      expect(t.box.x0).toBeGreaterThan(lo)
      expect(t.box.x1).toBeLessThan(hi)
    }
  })

  it("states Rāhu's truncation where its two figures stand together: truncated apart, they sum to 30° or 1″ less", () => {
    const c = charts.ref
    const ra = c.karakas.assignments.find((a) => a.planet === 'Ra')!
    // the figures as printed: each truncated to the whole second on its own (the review's case: 10°25′16″ and 19°34′43″)
    const sec = (x: number): number => Math.floor(x * 3600 + 1e-9)
    expect(108000 - (sec(c.bodies.Ra.degInSign) + sec(ra.advancement!))).toBe(1)
    const m = model(c)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    const cons = s.text.filter((t) => t.id === 'p:rr' || t.id === 'p:rd')
    expect(cons.map((t) => t.text)).toEqual(['30° − d', `d ${arcInSignText(c.bodies.Ra.degInSign, display())}`])
    for (const t of cons) expect(t.title).toBe('Each figure is truncated as computed: Ra’s advancement is 30° − d at full precision, then truncated, so it and d as written sum to 30° or to 1″ less.')
    const said = rowSpoken(m, m.rows.find((r) => r.planet === 'Ra')!)
    expect(said).toContain('30 degrees less its 10 degrees 25 minutes 16 seconds in the sign, each figure truncated as computed, so the two sum to 30 degrees or 1 second less')
    expect(layoutKaraka(m, box(m, 1066), 4, measure).hit.find((h) => h.key === 'g:Ra')?.label).toMatch(/counted 30 degrees less: 19 degrees 34 minutes 43 seconds, each figure truncated as computed/)
  })

  it('labels the axis every 5° in the display numerals, its 1° ticks where a degree is 4 px or more', () => {
    for (const numerals of ['latin', 'devanagari'] as const) {
      const m = model(charts.ref, display({ numerals }))
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      const ax = s.text.filter((t) => /^p:ax\d+$/.test(t.id)).map((t) => t.text)
      expect(ax).toEqual([0, 5, 10, 15, 20, 25, 30].map((d) => (numerals === 'latin' ? `${d}°` : `${d}°`.replace(/\d/g, (x) => '०१२३४५६७८९'[Number(x)]!))))
      expect(s.counts.axisTicks).toBe(31)
    }
    const narrow = model(charts.ref)
    expect(layoutKaraka(narrow, box(narrow, KL_MIN_W), 0, measure).counts.axisTicks).toBe(31)
  })

  it("reads the strip's 0–360° under Show how 1, a tick at each sign boundary, labels every 30° or wider where 30° would not fit", () => {
    const m = model(charts.ref)
    // at the least width a sign is 208/12 px: 60° would set "300°" (centred) and "360°" (anchored at the end) under 4 px
    // apart, so the labels go every 90°
    const narrowSeg = columns(KL_MIN_W).f.P / 12
    expect(measure('300°', 10, 400) / 2 + measure('360°', 10, 400) + 4).toBeGreaterThan(2 * narrowSeg)
    for (const [w, every] of [
      [1066, 30],
      [KL_MIN_W, 90],
    ] as const) {
      const b = box(m, w)
      const s = layoutKaraka(m, b, 1, measure)
      const f = s.frames['kl-strip']
      expect(f?.kind).toBe('ruler')
      const labels = s.text.filter((t) => t.id.startsWith('p:ax'))
      expect(labels.map((t) => t.text)).toEqual(Array.from({ length: 360 / every + 1 }, (_, i) => `${i * every}°`))
      expect(labels.map((t) => t.id)).toEqual(labels.map((t) => `p:axs${parseInt(t.text, 10)}`))
      if (f?.kind === 'ruler') for (const t of labels) expect(t.x).toBeCloseTo(rulerX(f.f, parseInt(t.text, 10)), 6)
      labels.slice(1).forEach((t, i) => expect(t.box.x0 - labels[i]!.box.x1).toBeGreaterThanOrEqual(4))
      const ticks = s.static.filter((mk) => mk.frame?.name === 'kl-strip' && mk.cls === 'inst-fr')
      expect(ticks.map((mk) => (mk.frame && 'v' in mk.frame ? mk.frame.v : null))).toEqual(Array.from({ length: 13 }, (_, i) => 30 * i))
      expect(s.static.some((mk) => mk.frame?.name === 'kl')).toBe(false)
      expect(s.counts.axisTicks).toBe(13)
      expect(auditPasses(auditScene(s))).toBe(true)
    }
  })
})

describe('Kāraka Ladder: rows (T-COUNT, T-EQ order)', () => {
  it("has the table's rows in its order, one per tie holder: the engine's assignments, 7 or 8, the MK/PK row under sevenMatruPutraSame, and a vacant PiK after MK under sevenNoPitri", () => {
    for (const k of ['ref', 'sevenMatruPutraSame', 'sevenNoPitri', 'tie', 'aktie'] as const) {
      const c = charts[k]
      const m = model(c)
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      const table = karakaRows(c.karakas)
      const ks = table.flatMap((r) => (r.planets.length ? r.planets.map(() => r.karaka) : [r.karaka]))
      expect(s.hit.map((h) => h.data?.k)).toEqual(ks)
      expect(s.hit.map((h) => h.data?.p)).toEqual(table.flatMap((r) => (r.planets.length ? r.planets : [''])))
      expect(s.text.filter((t) => t.id.startsWith('p:k:')).map((t) => t.text)).toEqual(ks)
      expect(s.counts.grahaTicks).toBe(c.karakas.assignments.filter((a) => a.planet).length)
      if (k !== 'sevenNoPitri') expect(ks).toEqual(c.karakas.assignments.map((a) => a.karaka))
    }
    expect(charts.ref.karakas.assignments).toHaveLength(8)
    expect(charts.sevenNoPitri.karakas.assignments).toHaveLength(7)
    expect(charts.sevenNoPitri.karakas.assignments.map((a) => a.karaka)).not.toContain('PiK')
    const seven = layoutKaraka(model(charts.sevenNoPitri), box(model(charts.sevenNoPitri), 1066), 0, measure)
    expect(seven.hit.map((h) => h.data?.k)).toEqual(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'])
    const pik = seven.text.filter((t) => t.data?.k === 'PiK')
    expect(pik.map((t) => t.text)).toEqual(['PiK', 'vacant', '· not in this scheme'])
    expect(seven.hit.find((h) => h.data?.k === 'PiK')?.label).toBe('PiK, vacant: this scheme has no PiK')
    expect(charts.sevenMatruPutraSame.karakas.assignments.map((a) => a.karaka)).toContain('MK/PK')
  })

  it("writes each advancement as the table does (arcInSignText) and each margin as the difference of two engine values, truncated to the minute", () => {
    const d = display()
    const m = model(charts.ref, d)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    const as = charts.ref.karakas.assignments
    for (const a of as) expect(s.text.find((t) => t.id === `p:a:${a.planet}`)?.text).toBe(arcInSignText(a.advancement!, d))
    as.slice(0, -1).forEach((a, i) => {
      const want = angleText(a.advancement! - as[i + 1]!.advancement!, { ...angleFmt(d), rounding: 'truncate', decimals: 0 }, { unit: 'dm' })
      expect(s.text.find((t) => t.id === `p:d:${i}`)?.text).toBe(want)
    })
    expect(s.text.find((t) => t.id === `p:d:${as.length - 1}`)).toBeUndefined()
    expect(s.counts.margins).toBe(as.length - 1)
  })

  it('writes a margin under 1′ to the second and one under 1″ as `under 1″`, never `0°00′` (IN-karaka §2)', () => {
    const l = model(charts.ref).labels
    expect(marginOf(l, 10 + 76 / 60 + 1e-9, 10)).toEqual({ text: '1°16′', spoken: '1 degree 16 minutes' })
    expect(marginOf(l, 10 + 41.5 / 3600, 10)).toEqual({ text: '0°00′41″', spoken: '41 seconds' })
    // under 1″ across a whole second, and within one: the title says which, in Latin letters only (an SVG title)
    expect(marginOf(l, 10 + 3.2 / 3600, 10 + 2.8 / 3600)).toEqual({ text: 'under 1″', spoken: 'under 1 second', title: 'The two advancements differ by less than 1″.' })
    const same = marginOf(l, 10 + 2.7 / 3600, 10 + 2.3 / 3600)
    expect([same.text, same.spoken]).toEqual(['under 1″', 'under 1 second, the same to the whole second'])
    expect(same.title).toBe(
      'The two advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision. Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole seconds of arc” ranks them so (jaimini-misc section 6.1).',
    )
    expect(same.title).not.toMatch(/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/)
    // in the display numerals
    expect(marginOf(model(charts.ref, display({ numerals: 'devanagari' })).labels, 10 + 0.5 / 3600, 10).text).toBe('under १″')
    // a sweep of 0 to 2′ in tenths of a second: never a zero reading
    for (let k = 0; k <= 1200; k++) {
      const mg = marginOf(l, 20 + (k * 0.1) / 3600, 20)
      expect(mg.text, `${k / 10}″`).not.toMatch(/^0°00′$|^0°00′00″$/)
      expect(mg.spoken, `${k / 10}″`).not.toMatch(/^0 degrees 0 minutes|^0 seconds/)
    }
  })

  it('shows the e2e tie chart at full precision (the default): AmK and BK under 1″ apart, the same to the whole second, ranked, no tie', () => {
    const c = charts.tieFull
    expect(c.warnings.filter((w) => w.code === 'KARAKA_TIE')).toEqual([])
    const m = model(c)
    const amk = m.rows.find((r) => r.karaka === 'AmK')!
    const bk = m.rows.find((r) => r.karaka === 'BK')!
    expect([amk.planet, bk.planet]).toEqual(['Ra', 'Mo'])
    expect((amk.advancement! - bk.advancement!) * 3600).toBeLessThan(1)
    expect(Math.floor(amk.advancement! * 3600)).toBe(Math.floor(bk.advancement! * 3600))
    expect([arcInSignText(amk.advancement!, display()), arcInSignText(bk.advancement!, display())]).toEqual(['19°34′54″', '19°34′54″'])
    for (const w of ALL_W) {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      const d = s.text.find((t) => t.id === `p:d:${amk.i}`)
      if (w >= KL_WIDE_MIN) {
        expect(d?.text).toBe('under 1″')
        expect(d?.title).toMatch(/^The two advancements are the same to the whole second/)
      }
      expect(s.text.some((t) => t.text === 'tie' || t.text === 'vacant')).toBe(false)
      expect(auditScene(s).problems).toEqual([])
    }
    expect(rowSpoken(m, amk)).toMatch(/, margin to the next under 1 second, the same to the whole second$/)
  })

  it('keeps the body at the eight-row height under a seven-kāraka scheme', () => {
    expect(bodyHeight(7)).toBe(bodyHeight(8))
    expect(bodyHeight(8)).toBe(28 + 28 * 8 + 28 + 20)
    expect(bodyHeight(9)).toBe(bodyHeight(8) + 28)
  })
})

describe('Kāraka Ladder: ties as the engine flags them (golden instant, real ties)', () => {
  it('reaches the golden instant JD 2416075.28631 and shows its near-tie exactly as the engine flags it', () => {
    const c = charts.golden
    expect(Math.abs(c.time.jdUt - GOLDEN_JD) * 86400).toBeLessThan(0.002)
    const flagged = c.warnings.filter((w) => w.code === 'KARAKA_TIE')
    const m = model(c)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    const drawnTies = s.text.filter((t) => t.text === 'tie').length
    expect(drawnTies).toBe(flagged.reduce((n, w) => n + String(w.data?.planets ?? '').split(',').length - 1, 0))
    expect(m.checks.every((x) => x.ok)).toBe(true)
    // the AK and AmK ticks, a near-tie, are drawn at their own engine advancements and in rank order
    const [ak, amk] = c.karakas.assignments
    expect(tickOf(s, ak!.planet!).p0[0]).toBeGreaterThanOrEqual(tickOf(s, amk!.planet!).p0[0])
    if (!flagged.length) expect(s.text.find((t) => t.id === 'p:d:0')?.text).toBe(angleText(ak!.advancement! - amk!.advancement!, { rounding: 'truncate', decimals: 0, numerals: 'latin' }, { unit: 'dm' }))
  })

  it('draws a tie on one x with "tie" in the Margin column and the vacant role after it (AmK at the Mo/Ra crossing, AK at the Mo/Sa crossing)', () => {
    for (const k of ['tie', 'aktie'] as const) {
      const c = charts[k]
      const flagged = c.warnings.filter((w) => w.code === 'KARAKA_TIE')
      expect(flagged, `${k}: the engine flags one tie`).toHaveLength(1)
      const karaka = String(flagged[0]!.data!.karaka)
      const m = model(c)
      expect(m.checks.map((x) => x.ok)).toEqual([true, true])
      for (const w of ALL_W) {
        const s = layoutKaraka(m, box(m, w), 0, measure)
        const held = c.karakas.assignments.filter((a) => a.karaka === karaka)
        expect(held).toHaveLength(2)
        // one x to the engine's tie precision: the ticks stand at their own engine advancements, under 1″ apart
        const xs = held.map((a) => tickOf(s, a.planet!).p0[0])
        expect(Math.abs(xs[0]! - xs[1]!)).toBeLessThanOrEqual(columns(w).f.P / 30 / 3600)
        const first = c.karakas.assignments.findIndex((a) => a.karaka === karaka)
        expect(s.text.find((t) => t.id === `p:d:${first}`)?.text).toBe('tie')
        expect(s.text.filter((t) => t.text === 'vacant')).toHaveLength(1)
        expect(auditScene(s).problems).toEqual([])
      }
      if (k === 'aktie') expect(m.karakamsha?.candidates.length).toBe(2)
    }
  })
})

describe('Kāraka Ladder: a tie and its vacant role, as T1-07 words them', () => {
  it("writes `vacant · use sthira kāraka` where it ends before the plot, `vacant` alone in the narrow form, and speaks the advice", () => {
    for (const k of ['tie', 'aktie'] as const) {
      const m = model(charts[k])
      const row = m.rows.find((r) => !r.planet)!
      const rowTexts = (s: Scene): string[] => s.text.filter((t) => t.data?.row === row.i && t.data?.col !== 'k').map((t) => t.text)
      const wide = layoutKaraka(m, box(m, 1066), 0, measure)
      expect(rowTexts(wide)).toEqual(['vacant', '· use', 'sthira kāraka'])
      expect(wide.text.find((t) => t.text === 'sthira kāraka')?.lang).toBe('sa-Latn')
      const end = Math.max(...wide.text.filter((t) => t.data?.row === row.i).map((t) => t.box.x1))
      expect(end).toBeLessThanOrEqual(columns(1066).f.x0 - 4)
      for (const w of [699, 520, KL_MIN_W]) expect(rowTexts(layoutKaraka(m, box(m, w), 0, measure)), `${k} at ${w}`).toEqual(['vacant'])
      expect(rowSpoken(m, row)).toBe(`${row.karaka}, vacant after a tie: use the fixed (sthira) significator`)
    }
    const seven = model(charts.sevenNoPitri)
    const pik = seven.rows.find((r) => r.karaka === 'PiK')!
    expect(layoutKaraka(seven, box(seven, 1066), 0, measure).text.filter((t) => t.data?.row === pik.i && t.data?.col !== 'k').map((t) => t.text)).toEqual(['vacant', '· not in this scheme'])
  })

  it("titles `tie` with the engine's KARAKA_TIE warning in codes and words (its code never shown), and speaks the last holder's margin to the next rank", () => {
    for (const k of ['tie', 'aktie'] as const) {
      const c = charts[k]
      const w = c.warnings.find((x) => x.code === 'KARAKA_TIE')!
      const karaka = String(w.data!.karaka)
      const planets = String(w.data!.planets).split(',')
      const m = model(c)
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      const held = m.rows.filter((r) => r.karaka === karaka)
      const adv = arcInSignText(held[0]!.advancement!, display())
      const vacant = String(w.data!.vacant)
      expect(s.text.find((t) => t.text === 'tie')?.title).toBe(`${planets.join(' and ')} have the same advancement, ${adv}: both are ${karaka}; ${vacant} has no graha. The engine warns of this tie (jaimini-misc section 6.1)`)
      // the first holder: the tie alone; the last: the tie and the margin it draws to the next assigned row
      const last = held[held.length - 1]!
      const next = m.rows[last.next!]!
      expect(rowSpoken(m, held[0]!)).toMatch(new RegExp(`, tie with ${last.planet}$`))
      const margin = s.text.find((t) => t.id === `p:d:${last.i}`)!
      expect(margin.text).toBe(angleText(last.advancement! - next.advancement!, { rounding: 'truncate', decimals: 0, numerals: 'latin' }, { unit: 'dm' }))
      expect(rowSpoken(m, last)).toMatch(new RegExp(`, tie with ${held[0]!.planet}, margin to the next \\d+ degrees? \\d+ minutes?$`))
    }
  })
})

describe('Kāraka Ladder: Show how (Derive)', () => {
  const c = (): ChartResult => charts.ref
  it('step 1: each graha at x0 + P·λ/360 on the strip frame, read back within 0.01°', () => {
    const m = model(c())
    const s = layoutKaraka(m, box(m, 1066), 1, measure)
    const f = columns(1066).f
    for (const x of m.participants) {
      const t = tickOf(s, x.p)
      expect(Math.abs(t.p0[0] - (f.x0 + (f.P * c().bodies[x.p].lon) / 360))).toBeLessThan(1e-9)
      expect(t.frame).toEqual({ name: 'kl-strip', v: c().bodies[x.p].lon })
    }
    const a = auditScene(s)
    expect(a.frames['kl-strip']!.errMax).toBeLessThanOrEqual(0.01)
    // the grahas' ticks, the thirteen sign boundaries and the axis's thirteen ticks
    expect(a.frames['kl-strip']!.marks).toBe(m.participants.length + 13 + 13)
  })

  it("step 2: each graha's tick stands in the row of its engine D1 sign at its degree in the sign", () => {
    const m = model(c())
    const s = layoutKaraka(m, box(m, 1066), 2, measure)
    const f = columns(1066).f
    const h = (28 * 8) / 12
    for (const x of m.participants) {
      const t = tickOf(s, x.p)
      const sign = c().vargas.charts.D1!.positions[x.p]!.sign
      expect(t.p0[1]).toBeGreaterThan(28 + h * sign)
      expect(t.p1[1]).toBeLessThan(28 + h * (sign + 1))
      expect(t.p0[0]).toBe(rulerX(f, c().bodies[x.p].degInSign))
    }
  })

  it("step 1 sets the twelve signs on the header's one baseline, clear of the sign boundaries below them", () => {
    const m = model(charts.ref)
    for (const w of [1066, 906]) {
      const s = layoutKaraka(m, box(m, w), 1, measure)
      const head = s.text.filter((t) => t.id === 'p:hg' || t.id.startsWith('p:ss:'))
      expect(head.length).toBe(13)
      expect(new Set(head.map((t) => t.y)).size).toBe(1)
      const top = Math.min(...s.static.filter((mk) => mk.cls === 'kl-gd' && mk.t === 'line').map((mk) => (mk.t === 'line' ? Math.min(mk.p0[1], mk.p1[1]) : Infinity)))
      for (const t of head) expect(t.box.y1).toBeLessThan(top)
    }
  })

  it('step 2 gives each graha a tick of its own: ticks under 3 px apart in one sign row take lanes', () => {
    expect(foldLanes([10, 11.9, 30, 31, 32.5, 50])).toEqual([
      { lane: 0, of: 2 },
      { lane: 1, of: 2 },
      { lane: 0, of: 3 },
      { lane: 1, of: 3 },
      { lane: 2, of: 3 },
      { lane: 0, of: 1 },
    ])
    const m = model(charts.ref)
    const h = (28 * 8) / 12
    for (const w of ALL_W) {
      const s = layoutKaraka(m, box(m, w), 2, measure)
      for (const sign of new Set(m.participants.map((x) => x.sign))) {
        const row = m.participants.filter((x) => x.sign === sign).map((x) => tickOf(s, x.p))
        for (const t of row) {
          expect(t.p0[1]).toBeGreaterThanOrEqual(28 + h * sign + 3 - 1e-9)
          expect(t.p1[1]).toBeLessThanOrEqual(28 + h * (sign + 1) - 3 + 1e-9)
        }
        // two ticks under 3 px apart never share a height (Ve and Su in Le stand 1.9 px apart at 1440)
        for (const [i, a] of row.entries())
          for (const b of row.slice(i + 1)) if (Math.abs(a.p0[0] - b.p0[0]) < 3) expect(a.p1[1] <= b.p0[1] || b.p1[1] <= a.p0[1], `${w}: ${a.data?.id} and ${b.data?.id}`).toBe(true)
      }
    }
    const ve = tickOf(layoutKaraka(m, box(m, 1057), 2, measure), 'Ve')
    const su = tickOf(layoutKaraka(m, box(m, 1057), 2, measure), 'Su')
    expect(Math.abs(ve.p0[0] - su.p0[0])).toBeLessThan(3)
    expect(ve.p1[1]).toBeLessThan(su.p0[1])
  })

  it("step 2 never drops a sign row's grahas: the codes where they fit, else the first ones and +n, the whole list in the title", () => {
    const width = (t: string): number => measure(t, 10, 600)
    expect(foldList(['Ve', 'Su', 'Ma', 'Me'], 200, width, (x) => x)).toEqual({ text: 'Ve Su Ma Me' })
    expect(foldList(['Ve', 'Su', 'Ma', 'Me'], width('Ve +3'), width, (x) => x)).toEqual({ text: 'Ve +3', title: 'Ve Su Ma Me' })
    expect(foldList(['Ve', 'Su', 'Ma', 'Me'], 1, width, (x) => x)).toEqual({ text: '+4', title: 'Ve Su Ma Me' })
    for (const d of [display(), display({ script: 'hi' })]) {
      const m = model(charts.ref, d)
      for (const w of ALL_W) {
        const s = layoutKaraka(m, box(m, w), 2, measure)
        const room = (columns(w).narrow ? columns(w).f.x0 - 8 : columns(w).aEnd) - columns(w).gx
        for (const sign of new Set(m.participants.map((x) => x.sign))) {
          const t = s.text.find((x) => x.id === `p:fg:${sign}`)
          const names = m.participants
            .filter((x) => x.sign === sign)
            .sort((a, b) => a.degInSign - b.degInSign)
            .map((x) => (m.labels.solo ? m.labels.name(x.p) : m.labels.ab(x.p)))
          expect(t, `${w}: sign ${sign}`).toBeDefined()
          expect(t!.w).toBeLessThanOrEqual(room)
          expect(t!.title ?? t!.text).toBe(names.join(' '))
        }
      }
    }
    // the narrow form's Le row is shortened (the review's case: four grahas in a 44 px column)
    const narrow = layoutKaraka(model(charts.ref), box(model(charts.ref), 520), 2, measure)
    expect(narrow.text.find((t) => t.id === `p:fg:${charts.ref.vargas.charts.D1!.positions.Su!.sign}`)?.text).toMatch(/\+\d$/)
  })

  it("step 3's caption says where each stands, not how far each has advanced (Rāhu's advancement comes at step 4)", () => {
    expect(deriveCaption(3, model(charts.ref), true)).toBe('one ruler for all: the degree each stands at in its sign')
  })

  it("step 4's caption counts Rāhu's advancement from the end of its sign; step 5's names the ranks, its spoken form in Latin letters", () => {
    const m = model(charts.ref)
    expect(deriveCaption(4, m, true)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, 30° − d')
    expect(deriveCaption(4, m, false)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, 30 degrees less d')
    expect(deriveCaption(4, model(charts.ref, display({ numerals: 'devanagari' })), true)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, ३०° − d')
    expect(deriveCaption(5, m, true)).toBe('sorted by degrees advanced: the kāraka ranks')
    expect(deriveCaption(5, m, false)).toBe('sorted by degrees advanced: the ranks of the roles')
    expect(spokenLines(m, 5).at(-1)).toBe('Show how, step 5 of 5: sorted by degrees advanced: the ranks of the roles')
  })

  it('keeps the roving cursor on its graha across the steps (followKey): its own row, its sign’s run, its first rank row', () => {
    for (const k of ['ref', 'aktie', 'tie', 'sevenNoPitri'] as const) {
      const m = model(charts[k])
      // every followed key is a target of the step it goes to
      for (let from = 0; from <= 5; from++)
        for (const key of hitKeys(m, from))
          for (let to = 0; to <= 5; to++) {
            const f = followKey(m, key, to)
            if (f !== null) expect(hitKeys(m, to), `${k}: ${key} to ${to}`).toContain(f)
          }
      for (const r of m.rows.filter((x) => x.planet)) {
        const p = r.planet!
        const x = m.participants.find((y) => y.p === p)!
        const first = m.rows.find((y) => y.planet === p)!
        for (const to of [1, 3, 4]) expect(followKey(m, `r${r.i}`, to)).toBe(`g:${p}`)
        expect(followKey(m, `r${r.i}`, 2)).toBe(`s:${foldRuns(m).find((run) => run.includes(x.sign))![0]}`)
        for (const to of [0, 5]) expect(followKey(m, `g:${p}`, to)).toBe(`r${first.i}`)
      }
      // a run's first graha, in its row's degree order, goes on to its own row
      for (const run of foldRuns(m)) {
        const lead = m.participants.filter((x) => x.sign === run[0]).sort((a, b) => a.degInSign - b.degInSign)[0]!
        expect(followKey(m, `s:${run[0]}`, 3)).toBe(`g:${lead.p}`)
      }
      // a row that names no graha keeps the index (goStep): no key to follow
      for (const r of m.rows.filter((x) => !x.planet)) expect(followKey(m, `r${r.i}`, 1)).toBeNull()
    }
    // review round 2's case: ↓ to the second row, then D, lands on that row's graha, not the second participant
    const m = model(charts.ref)
    const second = m.rows[1]!
    expect(followKey(m, 'r1', 1)).toBe(`g:${second.planet}`)
    expect(hitKeys(m, 1).indexOf(`g:${second.planet}`)).not.toBe(1)
    // an undetermined holder names no graha
    const u = model(charts.unknown)
    for (const r of u.rows.filter((x) => x.holderUndetermined)) expect(followKey(u, `r${r.i}`, 0)).toBeNull()
  })

  it('step 3 keeps each x within its sign; step 4 moves Rāhu alone, to its engine advancement; step 5 is rest', () => {
    const m = model(c())
    const b = box(m, 1066)
    const s2 = layoutKaraka(m, b, 2, measure)
    const s3 = layoutKaraka(m, b, 3, measure)
    const s4 = layoutKaraka(m, b, 4, measure)
    for (const x of m.participants) expect(tickOf(s3, x.p).p0[0]).toBe(tickOf(s2, x.p).p0[0])
    const ra = c().karakas.assignments.find((a) => a.planet === 'Ra')!
    for (const x of m.participants) expect(tickOf(s4, x.p).p0[0]).toBe(x.p === 'Ra' ? rulerX(columns(1066).f, ra.advancement!) : tickOf(s3, x.p).p0[0])
    expect(layoutKaraka(m, b, 5, measure)).toEqual(layoutKaraka(m, b, 0, measure))
    // step 5's ranks are the assignments
    expect(layoutKaraka(m, b, 5, measure).hit.map((h) => h.data?.k)).toEqual(c().karakas.assignments.map((a) => a.karaka))
  })

  it('step 4 under a seven-kāraka scheme moves nothing and says Ra is not ranked', () => {
    const m = model(charts.sevenNoPitri)
    const b = box(m, 1066)
    const s3 = layoutKaraka(m, b, 3, measure)
    const s4 = layoutKaraka(m, b, 4, measure)
    expect(ticks(s4).map((t) => t.p0)).toEqual(ticks(s3).map((t) => t.p0))
    expect(deriveCaption(4, m, true)).toBe('Ra is not ranked under this scheme: nothing reflects')
  })

  // The tween's eased progress (kit/motion `tween` draws eased p) and the frames' window (IN-karaka §4): DERIVE and
  // SHIFT under the tokens' easing, the changed labels' cross-fade in --dur-fast.
  const ease = tokenEase('standard')
  const windowOf = (verb: 'explain' | 'shift'): ReturnType<typeof motionWindow> => motionWindow(tokenMs(verb), tokenMs('fast'), ease)
  /** What a motion frame puts on screen: its marks and its texts above opacity 0, and the committed scene's texts it does not hide. */
  const onScreen = (a: Scene, b: Scene, f: MotionFrame): Scene => {
    const hidden = new Set(f.hideTexts ?? [])
    return { ...b, static: f.marks ?? [], dynamic: [], text: [...b.text.filter((t) => !hidden.has(t.id)), ...(f.texts ?? []).filter((t) => (t.opacity ?? 1) > 0)], frames: {}, regions: { ...a.regions, ...b.regions } }
  }

  it('motionWindow: the changed labels fade out over the first --dur-fast of the tween and in over its last, as eased progress', () => {
    const linear = (t: number): number => t
    expect(motionWindow(480, 120, linear)).toEqual({ out: 0.25, in: 0.75 })
    expect(motionWindow(200, 120, linear)).toEqual({ out: 0.5, in: 0.5 })
    expect(motionWindow(0, 120, linear)).toEqual({ out: 0.5, in: 0.5 })
    expect(windowOf('explain')).toEqual({ out: ease(120 / 480), in: ease(360 / 480) })
    expect(windowOf('shift')).toEqual({ out: ease(120 / 320), in: ease(200 / 320) })
  })

  it('each step is a cold layout: a motion frame starts on the source poses and ends on the target poses', () => {
    const m = model(c())
    const b = box(m, 1066)
    for (let step = 0; step < 5; step++) {
      const a = layoutKaraka(m, b, step, measure)
      const z = layoutKaraka(m, b, step + 1, measure)
      const frame = motionPlan(a, z, windowOf('explain'))
      const at = (p: number, g: PlanetId): readonly [number, number] => {
        const t = (frame(p).marks ?? []).find((mk) => mk.t === 'line' && mk.cls === 'inst-tk' && mk.data?.id === g)
        return t && t.t === 'line' ? t.p0 : [NaN, NaN]
      }
      for (const x of m.participants) {
        expect(at(0, x.p)).toEqual(tickOf(a, x.p).p0)
        const end = at(1 - 1e-12, x.p)
        expect(Math.abs(end[0] - tickOf(z, x.p).p0[0])).toBeLessThan(1e-6)
        expect(Math.abs(end[1] - tickOf(z, x.p).p0[1])).toBeLessThan(1e-6)
      }
      const f = frame(0.5)
      expect(f.replaces).toEqual(['static', 'dynamic'])
      expect(new Set(f.hideTexts)).toEqual(new Set(z.text.filter((t) => t.id.startsWith('p:')).map((t) => t.id)))
      expect((f.marks ?? []).every((mk) => !mk.frame)).toBe(true)
      // the first frame is the source scene's drawing: its own marks and every one of its pose texts, at full opacity
      const first = frame(0)
      expect(new Set((first.texts ?? []).map((t) => t.id.replace(/-(m|out)$/, '')))).toEqual(new Set(a.text.filter((t) => t.id.startsWith('p:')).map((t) => t.id)))
      expect((first.texts ?? []).every((t) => (t.opacity ?? 1) === 1)).toBe(true)
    }
  })

  it('M16: no frame of any step or scheme change overprints: no two texts within 1 px, no tick across a text, old and new never together (at 1/4, 1/2 and 3/4 of the time, and every 1/200)', () => {
    const times = [0.25, 0.5, 0.75, ...Array.from({ length: 201 }, (_, k) => k / 200)]
    const cases: [string, KlModel, number, KlModel, number, 'explain' | 'shift'][] = []
    for (const d of [display(), display({ script: 'hi' })]) {
      const tag = d.labels.script
      const m = model(c(), d)
      for (let n = 0; n < 5; n++) cases.push([`${tag} ${n}→${n + 1}`, m, n, m, n + 1, 'explain'])
      for (let n = 1; n <= 5; n++) cases.push([`${tag} ${n}→${n - 1}`, m, n, m, n - 1, 'explain'])
      for (let n = 2; n <= 4; n++) cases.push([`${tag} esc ${n}→0`, m, n, m, 0, 'explain'])
      for (const k of ['sevenNoPitri', 'sevenMatruPutraSame'] as const) {
        const o = model(charts[k], d)
        cases.push([`${tag} ref→${k}`, m, 0, o, 0, 'shift'], [`${tag} ${k}→ref`, o, 0, m, 0, 'shift'])
      }
      const t = model(charts.aktie, d)
      for (let n = 0; n < 5; n++) cases.push([`${tag} aktie ${n}→${n + 1}`, t, n, t, n + 1, 'explain'])
    }
    for (const [name, ma, sa, mb, sb, verb] of cases)
      for (const w of [1066, 1057, 906, 897, 520]) {
        const a = layoutKaraka(ma, box(ma, w), sa, measure)
        const b = layoutKaraka(mb, box(mb, w), sb, measure)
        const win = windowOf(verb)
        const frame = motionPlan(a, b, win)
        for (const t of times) {
          const p = ease(t)
          const f = frame(p)
          const audit = auditScene(onScreen(a, b, f))
          const where = `${name} at ${w}, t ${t}`
          expect(audit.problems.filter((x) => x.startsWith('overlap') || (x.startsWith('crossing') && x.includes('.inst-tk'))), where).toEqual([])
          // a changed label is gone by the first --dur-fast and comes in the last; never both forms at once
          const ids = (f.texts ?? []).map((x) => x.id)
          for (const id of ids.filter((x) => x.endsWith('-out'))) expect(ids, where).not.toContain(id.replace(/-out$/, '-in'))
          if (p >= win.out) expect(ids.filter((x) => x.endsWith('-out')), where).toEqual([])
          if (p <= win.in) expect(ids.filter((x) => x.endsWith('-in')), where).toEqual([])
        }
      }
  })

  it("M16: Rāhu's construction comes with its tick's arrival at step 4, never before", () => {
    const m = model(c())
    for (const w of [1066, 897]) {
      const a = layoutKaraka(m, box(m, w), 3, measure)
      const b = layoutKaraka(m, box(m, w), 4, measure)
      const win = windowOf('explain')
      const frame = motionPlan(a, b, win)
      const cons = b.static.filter((mk) => !a.static.some((x) => JSON.stringify(x) === JSON.stringify(mk)) && mk.cls !== 'inst-tk')
      expect(cons.length, 'the step draws a construction').toBeGreaterThan(0)
      const newTexts = b.text.filter((t) => !a.text.some((u) => u.id === t.id && u.text === t.text && u.x === t.x && u.y === t.y))
      for (const t of [0.25, 0.5, 0.75]) {
        const f = frame(ease(t))
        // no construction stroke before the end, and its words only as the tick arrives (after --dur-explain less --dur-fast)
        expect((f.marks ?? []).filter((mk) => cons.some((x) => x.cls === mk.cls && mk.cls !== 'kl-rr' && JSON.stringify({ ...x, frame: undefined }) === JSON.stringify({ ...mk, frame: undefined }))), `t ${t}`).toEqual([])
        expect((f.texts ?? []).filter((x) => x.id.endsWith('-in') && newTexts.some((n) => `${n.id}-in` === x.id)), `t ${t}`).toEqual([])
      }
    }
  })

  it('keeps the step per tab as derive-<n>', () => {
    expect([undefined, 'derive-1', 'derive-5', 'derive-6', 'x'].map(stepOfMode)).toEqual([0, 1, 5, 0, 0])
  })

  it("roves over exactly the step's hit targets, in drawing order (rank rows, grahas, or the occupied signs)", () => {
    let merged = 0
    for (const k of ['ref', 'sevenNoPitri', 'golden', 'tie', 'aktie', 'unknown'] as const) {
      const m = model(charts[k])
      merged += foldRuns(m).filter((run) => run.length > 1).length
      for (const step of charts[k].unknownTime ? [0] : [0, 1, 2, 3, 4, 5]) {
        const s = layoutKaraka(m, box(m, 1066), step, measure)
        expect(s.hit.map((h) => h.key), `${k} step ${step}`).toEqual(hitKeys(m, step))
        // a hit is a whole row (24 px and more) and the hits never overlap
        const hs = [...s.hit].sort((a, b) => a.box.y0 - b.box.y0)
        for (const [i, h] of hs.entries()) {
          expect(h.box.y1 - h.box.y0).toBeGreaterThanOrEqual(24)
          if (i > 0) expect(h.box.y0).toBeGreaterThanOrEqual(hs[i - 1]!.box.y1)
        }
      }
    }
    // the fold's sign rows (18.7 px) take adjacent occupied signs as one target: the cases include such a run
    expect(merged).toBeGreaterThan(0)
  })
})

describe('Kāraka Ladder: the audits at every width, scheme, step and label mode', () => {
  it('has no overlap, clip, crossing or small text, and every frame reading within 0.01°', () => {
    const cases: [string, ChartResult, DisplaySettings][] = []
    for (const k of ['ref', 'sevenMatruPutraSame', 'sevenNoPitri', 'golden', 'tie', 'aktie', 'unknown'] as const) cases.push([k, charts[k], display()])
    cases.push(['ref en', charts.ref, display({ nameStyle: 'simple' })])
    cases.push(['ref hi', charts.ref, display({ script: 'hi' })])
    cases.push(['ref devanagari numerals', charts.ref, display({ numerals: 'devanagari' })])
    cases.push(['aktie hi', charts.aktie, display({ script: 'hi' })])
    for (const [name, c, d] of cases) {
      const m = model(c, d)
      for (const w of ALL_W)
        for (const step of c.unknownTime ? [0] : [0, 1, 2, 3, 4]) {
          const s = layoutKaraka(m, box(m, w), step, measure)
          const a = auditScene(s)
          expect(a.problems, `${name} at ${w}, step ${step}`).toEqual([])
          expect(auditPasses(a)).toBe(true)
          expect(s.text.every((t) => t.size >= 10)).toBe(true)
          // every graha is drawn: a label per assigned or participant graha
          const want = step === 0 ? c.karakas.assignments.filter((x) => x.planet).length : step === 2 ? 0 : m.participants.length
          expect(s.text.filter((t) => t.id.startsWith('p:g:') || t.id.startsWith('p:gu:')).length).toBe(want)
        }
    }
  })

  it("keeps a word's gap between the kārakāṃśa row's pieces where a space alone measures 0 (the app's SVG measure)", () => {
    const svgMeasure = (t: string, size: number, weight: 400 | 500 | 600): number => (t.trim() === '' ? 0 : measure(t, size, weight))
    for (const c of [charts.ref, charts.aktie]) {
      const m = model(c)
      const kk = layoutKaraka(m, box(m, 1066), 0, svgMeasure)
        .text.filter((t) => /^kk-/.test(t.id))
        .sort((a, b) => a.box.x0 - b.box.x0)
      expect(kk.length).toBeGreaterThanOrEqual(4)
      for (let i = 1; i < kk.length; i++) expect(kk[i]!.box.x0 - kk[i - 1]!.box.x1, `${kk[i - 1]!.text} | ${kk[i]!.text}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('draws the narrow form below 700 px without the Advanced column or the names', () => {
    const m = model(charts.ref)
    expect(columns(KL_WIDE_MIN - 1).narrow).toBe(true)
    expect(columns(KL_WIDE_MIN).narrow).toBe(false)
    const s = layoutKaraka(m, box(m, KL_MIN_W), 0, measure)
    expect(s.text.some((t) => t.id.startsWith('p:a:') || t.id.startsWith('p:gn:') || t.text === 'Advanced')).toBe(false)
    expect(columns(KL_MIN_W).f.P).toBe(208)
  })
})

describe('Kāraka Ladder: the state layer', () => {
  it("washes the selected graha's rows and a linked kāraka's rows over the base, adding no static mark", () => {
    const m = model(charts.tie)
    const base = layoutKaraka(m, box(m, 1066), 0, measure)
    const amk = charts.tie.karakas.assignments.filter((a) => a.karaka === 'AmK')
    const st = stateKaraka(base, m, 0, amk[0]!.planet, 'AmK', measure)
    expect(st.static).toBe(base.static)
    expect(st.text).toBe(base.text)
    expect(st.dynamic.filter((x) => x.cls === 'kl-hov')).toHaveLength(2)
    expect(st.dynamic.filter((x) => x.cls === 'kl-sel')).toHaveLength(1)
    expect(st.dynamic.filter((x) => x.cls === 'kl-edge')).toHaveLength(1)
    // in Show how, the wash follows the graha to its step's row
    const s2 = layoutKaraka(m, box(m, 1066), 2, measure)
    const sel = stateKaraka(s2, m, 2, 'Sa', null, measure).dynamic.find((x) => x.cls === 'kl-sel')
    const h = (28 * Math.max(8, m.rows.length)) / 12
    expect(sel && sel.t === 'rect' && sel.y).toBeCloseTo(28 + h * charts.tie.vargas.charts.D1!.positions.Sa!.sign, 9)
  })
})

describe('Kāraka Ladder: checks (fail closed, T-FAIL)', () => {
  it('fails "ranks follow advancement" on a rank out of order, with its numbers', () => {
    const c = charts.ref
    const as = c.karakas.assignments.map((a) => ({ ...a }))
    const tmp = as[2]!.advancement
    as[2]!.advancement = as[3]!.advancement
    as[3]!.advancement = tmp
    const m = model({ ...c, karakas: { ...c.karakas, assignments: as } })
    const r = m.checks.find((x) => x.label === CHECK_RANKS)!
    expect(r.ok).toBe(false)
    expect(r.withheldText).toContain(arcInSignText(as[3]!.advancement!, display()))
  })

  it('fails "ties flagged" on a shared kāraka without its warning and on a warning without a shared kāraka', () => {
    const c = charts.tie
    const unflagged = model({ ...c, warnings: c.warnings.filter((w) => w.code !== 'KARAKA_TIE') })
    expect(unflagged.checks.find((x) => x.label === CHECK_TIES)!.ok).toBe(false)
    const stray = model({ ...charts.ref, warnings: [...charts.ref.warnings, { ...c.warnings.find((w) => w.code === 'KARAKA_TIE')! }] })
    expect(stray.checks.find((x) => x.label === CHECK_TIES)!.ok).toBe(false)
    expect(stray.checks.find((x) => x.label === CHECK_TIES)!.withheldText).toContain('AmK')
  })
})

describe('Kāraka Ladder: unknown birth time (R-K, before JA4)', () => {
  const allWords = (m: KlModel, s: Scene): string => [...texts(s), ...s.text.map((t) => t.title ?? ''), ...s.hit.map((h) => h.label), ...spokenLines(m, 0)].join('\n')

  it('names the holders where the engine does not list karakas, with no tick, margin or figure; every advancement undetermined', () => {
    const c: ChartResult = { ...charts.unknown, indeterminate: (charts.unknown.indeterminate ?? []).filter((k) => k !== 'karakas' && !k.startsWith('karakas.')) }
    const m = model(c)
    for (const w of ALL_W) {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      expect(s.counts.grahaTicks ?? 0).toBe(0)
      expect(s.counts.margins ?? 0).toBe(0)
      expect(s.counts.rahu ?? 0).toBe(0)
      expect(s.text.filter((t) => t.id.startsWith('p:g:')).length).toBe(c.karakas.assignments.filter((a) => a.planet).length)
      expect(s.text.filter((t) => t.id.startsWith('p:a:')).every((t) => t.text === 'undetermined')).toBe(true)
      if (w >= KL_WIDE_MIN) expect(s.text.filter((t) => t.id.startsWith('p:a:')).length).toBe(c.karakas.assignments.filter((a) => a.planet).length)
      expect(noonFindings(allWords(m, s), c)).toEqual([])
    }
    expect(m.derivable).toBe(false)
  })

  it("reads every rank and the kārakāṃśa undetermined where the engine lists karakas as a whole", () => {
    const c: ChartResult = { ...charts.unknown, indeterminate: [...(charts.unknown.indeterminate ?? []).filter((k) => !k.startsWith('karakas')), 'karakas'] }
    const m = model(c)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    expect(s.text.filter((t) => t.id.startsWith('p:g:'))).toHaveLength(0)
    expect(s.text.filter((t) => t.id.startsWith('p:gu:')).length).toBe(c.karakas.assignments.filter((a) => a.planet).length)
    expect(s.text.find((t) => t.id === 'kk-u')?.text).toBe('undetermined')
    expect(s.text.filter((t) => t.text === 'undetermined').every((t) => t.title === 'The birth time is unknown: this changes within the birth day, so no value is shown.')).toBe(true)
    expect(noonFindings(allWords(m, s), c)).toEqual([])
  })

  it('names the noon holder nowhere in an undetermined row: no graha in its hit or data, no wash or link from that graha', () => {
    const c = charts.unknown
    const m = model(c)
    const und = m.rows.filter((r) => r.holderUndetermined)
    expect(und.length).toBeGreaterThan(0)
    const noonAk = c.karakas.assignments[0]!.planet!
    expect(und.map((r) => r.karaka)).toContain(c.karakas.assignments[0]!.karaka)
    const s = layoutKaraka(m, box(m, 1066), 0, measure)
    for (const r of und) {
      expect(s.hit.find((h) => h.key === `r${r.i}`)?.data?.p).toBe('')
      expect(s.text.filter((t) => t.data?.row === r.i).every((t) => t.data?.p === '')).toBe(true)
    }
    // the rows that hold all day keep their graha
    for (const r of m.rows.filter((x) => x.planet && !x.holderUndetermined)) expect(s.hit.find((h) => h.key === `r${r.i}`)?.data?.p).toBe(r.planet)
    // selecting or hovering the noon AK washes nothing in the ladder
    const st = stateKaraka(s, m, 0, noonAk, null, measure)
    expect(st.dynamic.filter((x) => x.cls === 'kl-sel' || x.cls === 'kl-edge')).toHaveLength(0)
    expect(stateKaraka(s, m, 0, null, c.karakas.assignments[0]!.karaka, measure).dynamic.filter((x) => x.cls === 'kl-hov')).toHaveLength(0)
  })

  it('runs no check on the noon advancements: none on the rule line, the spoken list says so, nothing withheld', () => {
    const m = model(charts.unknown)
    expect(m.checks).toEqual([])
    expect(spokenLines(m, 0)).toContain('checks not run: the birth time is unknown')
    expect(model(charts.ref).checks.map((x) => x.ok)).toEqual([true, true])
  })

  it('M3: one treatment of a role on the Cara kāraka table, the Kārakāṃśa card and the ladder (T-EQ holders, R-U)', async () => {
    type El = ReturnType<typeof createElement>
    const { Jaimini } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Jaimini' + '.tsx')) as { Jaimini: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const render = (chart: ChartResult): string => {
      vi.stubGlobal('window', { devicePixelRatio: 1 })
      try {
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Jaimini, { chart }) }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
    const section = (h: string, cls: string): string => {
      const i = h.indexOf(`<section class="panel ${cls}"`)
      return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i))
    }
    const und = `<span class="vy" title="${UNDETERMINED_TITLE}">undetermined</span>`
    const own = charts.unknown.indeterminate ?? []
    const states: [string, ChartResult][] = [
      ['known', charts.ref],
      ['tie', charts.tie],
      ['per role', charts.unknown],
      ['whole', { ...charts.unknown, indeterminate: [...own.filter((k) => !k.startsWith('karakas')), 'karakas'] }],
      ['not listed', { ...charts.unknown, indeterminate: own.filter((k) => !k.startsWith('karakas')) }],
    ]
    for (const [name, c] of states) {
      const h = render(c)
      const m = model(c)
      // the table's holders, row by row (a tie's holders in one cell), against the ladder's
      const rows = section(h, 'jm-k')
        .split('<tr')
        .filter((r) => r.includes('<th scope="row"'))
      const table = rows.map((r) => {
        const cell = r.slice(r.indexOf('</th>'), r.indexOf('</td>'))
        return cell.includes(und) ? 'undetermined' : cell.includes('class="vacant"') ? 'vacant' : [...cell.matchAll(/data-graha="([^"]+)"/g)].map((x) => x[1]).join(' ')
      })
      const ladder = karakaRows(c.karakas).map((r) => {
        const held = m.rows.filter((x) => x.karaka === r.karaka)
        return !r.planets.length ? 'vacant' : held.every((x) => x.holderUndetermined) ? 'undetermined' : held.map((x) => x.planet).join(' ')
      })
      expect(table, name).toEqual(ladder)
      // every advancement undetermined under an unknown time (no engine day range), none printed at the working instant
      const advs = rows.map((r) => r.slice(r.indexOf('</td>')))
      if (c.unknownTime) expect(advs.filter((r) => r.includes(und)).length, name).toBe(m.rows.filter((x) => x.advancement !== null).length)
      else expect(h, name).not.toContain(und)
      // the Kārakāṃśa card's Ātmakāraka and kārakāṃśa as the ladder's AK row and kārakāṃśa row
      const kk = section(h, 'jm-kk')
      const akOpen = m.rows[0]!.holderUndetermined
      expect((kk.match(new RegExp(und, 'g')) ?? []).length, name).toBe((akOpen ? 1 : 0) + (m.karakamshaUndetermined ? 1 : 0))
      // the head tag over undetermined values says so; a record judged only as a whole keeps its own words
      const tag = /<span class="tag varies"[^>]*title="([^"]*)"/.exec(section(h, 'jm-k'))?.[1] ?? null
      if (!c.unknownTime) expect(tag, name).toBeNull()
      else if (name === 'whole') expect(tag, name).toMatch(/so any of these values may change\.$/)
      else expect(tag, name).toBe(UNDETERMINED_MARKED)
    }
  })

  it('T-FAIL: the noon scan catches an advancement printed at the working instant', () => {
    const c = charts.unknown
    const known = model({ ...c, unknownTime: undefined })
    const s = layoutKaraka(known, box(known, 1066), 0, measure)
    expect(noonFindings(allWords(known, s), c).length).toBeGreaterThan(0)
  })
})

describe('Kāraka Ladder: words', () => {
  it('speaks a line per rank row, the kārakāṃśa, the checks and the step, in Latin letters and the display numerals, at every step', () => {
    // the spoken list is Copy as text too (InstrumentCard copies the same lines); a hit target's aria-label and the
    // drawing's group cannot tag an IAST run either (A11Y-008)
    const latinOnly = (line: string, devanagari: boolean, where: string): void => {
      expect(line, where).not.toMatch(/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/)
      expect(line, where).not.toMatch(/[ऀ-॥॰-ॿ]/)
      expect(line, where).not.toMatch(/[°′″→]/)
      if (devanagari) expect(line.replace(/\bD9\b/g, ''), where).not.toMatch(/[0-9]/)
    }
    for (const k of ['ref', 'aktie', 'tieFull', 'sevenNoPitri', 'unknown'] as const)
      for (const numerals of ['latin', 'devanagari'] as const) {
        const m = model(charts[k], display({ script: 'hi', numerals }))
        for (let step = 0; step <= 5; step++) {
          if (step > 0 && !m.derivable) continue
          const lines = spokenLines(m, step)
          expect(lines).toHaveLength(m.rows.length + (step > 0 ? 4 : 3))
          for (const line of lines) latinOnly(line, numerals === 'devanagari', `${k} step ${step}`)
          for (const h of layoutKaraka(m, box(m, 1066), step, measure).hit) latinOnly(h.label, numerals === 'devanagari', `${k} step ${step} hit ${h.key}`)
        }
        const ra = m.rows.find((r) => r.planet === 'Ra')
        if (ra && !m.unknown) expect(rowSpoken(m, ra)).toMatch(/degrees less its/)
      }
  })

  it('writes no U+2192 in any text or name: the kārakāṃśa arrow is the shared icon path', () => {
    for (const k of ['ref', 'aktie', 'unknown'] as const) {
      const m = model(charts[k])
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      expect([...texts(s), ...s.hit.map((h) => h.label), ...spokenLines(m, 0)].join('')).not.toContain('→')
      if (!charts[k].unknownTime) expect(s.static.filter((x) => x.cls === 'kl-arw').length).toBe(charts[k].karakas.karakamsha!.candidates.length)
    }
  })

  it('tags every IAST and Devanagari text with its lang', () => {
    for (const d of [display(), display({ script: 'hi' }), display({ nameStyle: 'simple' })]) {
      const m = model(charts.aktie, d)
      for (const step of [0, 1, 2, 3, 4]) {
        const s = layoutKaraka(m, box(m, 1066), step, measure)
        for (const t of s.text) {
          if (/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/.test(t.text)) expect(t.lang, t.text).toMatch(/^sa/)
          if (/[ऀ-ॿ]/.test(t.text.replace(/[०-९]/g, ''))) expect(t.lang, t.text).toBe('sa-Deva')
        }
      }
    }
  })

  it("tags the rule with the scheme in the companion head's wording, Unverified where the engine flags the scheme, and the kārakāṃśa rule in words", () => {
    const ref = model(charts.ref)
    const kk = charts.ref.karakas.karakamsha!.ruleId
    expect(kk).toBe('jaimini.karakamsha.rath-pvr')
    // every space in a tag a no-break space (a flex tag drops an ordinary space at an IAST run's edge: `8kārakas`)
    const nb = (t: string): string => t.replace(/ /g, '\u00a0')
    const rathPvr = {
      text: nb('kārakāṃśa: Narasimha Rao'),
      kind: 'variant',
      title:
        'The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual longitude, Rāhu’s included (P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 7.3.6; Bṛhat Parāśara Horā Śāstra 33.1; jaimini-misc section 6.2).',
    }
    expect(ruleTags(ref)).toEqual([{ text: nb(KARAKA_SCHEME_TEXT.eight.short), kind: 'variant', title: 'Eight cara kārakas, Rāhu included (Bṛhat Parāśara Horā Śāstra 32.13–17).' }, rathPvr])
    expect(ruleTags(ref)[0]!.text).toBe('8\u00a0kārakas')
    expect(KARAKA_SCHEME_TEXT.eight.short).toBe('8 kārakas')
    for (const c of [charts.ref, charts.sevenNoPitri, charts.sevenMatruPutraSame]) for (const t of ruleTags(model(c))) expect(t.text, t.text).not.toContain(' ')
    const ak = charts.ref.karakas.karakamsha!.candidates[0]!.planet
    const kkLine = (m: KlModel): string | undefined => spokenLines(m, 0).find((l) => l.startsWith('D9 sign of the AK, '))
    expect(kkLine(ref)).toMatch(new RegExp(`^D9 sign of the AK, ${ak}: [A-Z][a-z], as Narasimha Rao defines it, following Sanjay Rath$`))
    // the engine's warning names the scheme by its settings id; the title says why in words, its source's § as "section"
    for (const [scheme, source, title] of [
      [
        'sevenNoPitri',
        'jaimini-misc §6.1, §15.4',
        'Unverified: the seven-kāraka scheme without a Pitṛkāraka is attributed to B. V. Raman, Studies in Jaimini Astrology, pp. 6–9, by secondary sources only (jaimini-misc section 6.1, section 15.4).',
      ],
      [
        'sevenMatruPutraSame',
        'jaimini-misc §6.1',
        'Unverified: Bṛhat Parāśara Horā Śāstra 32.13–17 says that some take the Mātṛ and Putra kārakas as one; reading that as a seven-kāraka scheme is an interpretation (jaimini-misc section 6.1).',
      ],
    ] as const) {
      const c = charts[scheme]
      const w = c.warnings.find((x) => x.code === 'UNVERIFIED_RULE' && x.message.includes(scheme))!
      expect(w.source).toBe(source)
      const tags = ruleTags(model(c))
      expect(tags.map((t) => [t.text, t.kind])).toEqual([
        [nb(KARAKA_SCHEME_TEXT[scheme].short), 'variant'],
        ['Unverified', 'unverified'],
        [rathPvr.text, 'variant'],
      ])
      expect(tags[1]!.title).toBe(title)
      expect(karakaSchemeUnverified(c.warnings, scheme)).toBe(title)
      expect(spokenLines(model(c), 0)[0]).toMatch(/, unverified$/)
    }
    // a scheme the app has no reason words for still carries the warning's source; no warning, no tag
    expect(karakaSchemeUnverified(charts.sevenNoPitri.warnings, 'eight')).toBe('Unverified: the engine flags this kāraka scheme unverified (jaimini-misc section 6.1, section 15.4).')
    expect(karakaSchemeUnverified(charts.ref.warnings, 'eight')).toBeNull()
    expect(spokenLines(ref, 0)[0]).toBe('Ranks by degrees advanced in the sign, 8 roles')
    // the display numerals in the tag; a rule id the app does not know is said to be one, never shown
    expect(ruleTags(model(charts.ref, display({ numerals: 'devanagari' })))[0]!.text).toBe('८\u00a0kārakas')
    const other = { ...ref, ruleId: 'jaimini.karakamsha.other' }
    expect(ruleTags(other)[1]).toEqual({ text: nb('kārakāṃśa: another rule'), kind: 'variant', title: 'The engine reports a kārakāṃśa rule the app has no words for.' })
    expect(kkLine(other)).toMatch(new RegExp(`^D9 sign of the AK, ${ak}: [A-Z][a-z], by a rule the app does not name$`))
  })

  it('shows no developer string: no engine id, warning code, settings value or § in any text, title, tag or spoken line', () => {
    // the e2e audit's patterns (harness devStringHits) for what a unit can reach: a camelCase token, a SCREAMING_CASE
    // code, the varga method id `pvr`, a dotted engine id, the section sign
    const DEV = /§|\b[a-z]+[A-Z][A-Za-z0-9]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|\bpvr\b|\bjaimini\.[a-z]/
    const seen: string[] = []
    for (const key of ['ref', 'unknown', 'sevenMatruPutraSame', 'sevenNoPitri', 'golden', 'tie', 'aktie'] as const) {
      for (const d of [display(), display({ script: 'hi', numerals: 'devanagari' })]) {
        const m = model(charts[key], d)
        const words = [...ruleTags(m).flatMap((t) => [t.text, t.title ?? '']), ruleWhat(m).what, ...Object.values(m.tieNotes)]
        for (const step of [0, 1, 2, 3, 4, 5]) {
          if (step > 0 && !m.derivable) continue
          words.push(...spokenLines(m, step))
          for (const w of [1066, 700]) {
            const s = layoutKaraka(m, box(m, w), step, measure)
            words.push(...s.text.flatMap((t) => [t.text, t.title ?? '']), ...s.hit.map((h) => h.label))
          }
        }
        for (const t of words) {
          seen.push(t)
          expect(DEV.test(t), `${key}: "${t}"`).toBe(false)
        }
      }
    }
    expect(seen.length).toBeGreaterThan(500)
  })

  it('cites the rule as Bṛhat Parāśara Horā Śāstra 32.3–8, where it ranks by degrees, minutes and seconds and counts Rāhu from 30°', () => {
    expect(RULE_SOURCE).toBe('Bṛhat Parāśara Horā Śāstra 32.3–8')
  })

  it("sets the graha names on one rail and the kārakāṃśa's value on the Graha column's edge (the wide form)", () => {
    for (const d of [display(), display({ nameStyle: 'simple' })])
      for (const w of [1066, 1057, 906, 897, 700]) {
        const m = model(charts.ref, d)
        const s = layoutKaraka(m, box(m, w), 0, measure)
        const names = s.text.filter((t) => t.id.startsWith('p:gn:'))
        expect(names.length, `${w}`).toBe(m.rows.filter((r) => r.planet && m.labels.name(r.planet) !== m.labels.ab(r.planet)).length)
        expect(new Set(names.map((t) => t.box.x0)).size, `${w}: one rail`).toBe(1)
        const abs = s.text.filter((t) => t.id.startsWith('p:g:'))
        expect(Math.min(...names.map((t) => t.box.x0)) - Math.max(...abs.map((t) => t.box.x1))).toBeGreaterThanOrEqual(4)
        expect(s.text.find((t) => t.id === 'kk-k0')?.box.x0, `${w}`).toBeCloseTo(columns(w).gx, 9)
      }
  })

  it('states the rule in the display numerals', () => {
    const m = model(charts.ref, display({ numerals: 'devanagari' }))
    expect(ruleWhat(m).what).toBe('Rank by degrees advanced in sign · Rāhu counted ३०° − d · Ketu excluded')
    expect(ruleWhat(model(charts.sevenNoPitri)).what).toBe('Rank by degrees advanced in sign · Rāhu and Ketu excluded')
  })
})
