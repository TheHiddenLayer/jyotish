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
import { advancementRange, computeChart, initEphemeris, karakaDay, karakaOrderStability, mergeCalcSettings } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { AdvancementRange, ChartInput, ChartResult, DisplaySettings, KarakaDay, KarakaOrderStability, PlanetId } from '@shared/types'
import { auditPasses, auditScene, plusAfterFigure } from '../../../src/renderer/src/instruments/kit/audit'
import { ruleRuns, ruleSaid, ruleText } from '../../../src/renderer/src/instruments/kit/rule'
import { rulerX, timeX, timeXInv, type TimeFrame } from '../../../src/renderer/src/instruments/kit/frames'
import { noonFindings } from '../../../src/renderer/src/instruments/kit/format'
import { tokenEase, tokenMs, type MotionFrame } from '../../../src/renderer/src/instruments/kit/motion'
import type { Box, Mark, Scene, SceneText } from '../../../src/renderer/src/instruments/kit/scene'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { angleFmt, angleText, VARIES_SR } from '../../../src/renderer/src/components/planetFacts'
import { arcInSignAt, arcInSignText, KARAKA_DAY_TITLE, KARAKA_SCHEME_TEXT, D9_CHART_MARKED, KARAKAMSHA_DAY_MARKED, KARAKAMSHA_UNDETERMINED_MARKED, karakamshaTag, karakaFmt, karakaRows, karakaSchemeUnverified, KARAKA_VACANT_NO_PITRI, KARAKA_VACANT_NO_PITRI_SHORT, KARAKA_VACANT_TIE, KARAKA_VACANT_TIE_SHORT, UNDETERMINED_MARKED } from '../../../src/renderer/src/model/jaiminiView'
import { UNDETERMINED_TITLE } from '../../../src/renderer/src/model/vargaView'
import { chartTokenSet } from '../../../src/renderer/src/model/labels'
import { labelModeOf, signAbbr, signName } from '../../../src/renderer/src/model/names'
import { displayZone, fmtTime } from '../../../src/renderer/src/model/time'
import { CHANGES_LABEL, DAY_LABEL, dayRequest, JA1_WINDOW_SEC, RANGES_LABEL, uncertaintySecOf } from '../../../src/renderer/src/instruments/karaka/requests'
import { ENGINE_CACHE } from '../../../src/renderer/src/instruments/kit/cache'
import {
  BAND_MIN,
  bodyHeight,
  CAP_CLEAR,
  CAP_MIN,
  cardNote,
  CHECK_DAY,
  CHECK_RANKS,
  CHECK_TIES,
  columns,
  DAY_WASH_GAP_MIN_PX,
  geometry,
  dayCheck,
  holdersWords,
  karakamshaDayWords,
  dayOf,
  flagWords,
  DERIVE_STEPS,
  deriveCaption,
  foldLanes,
  foldLaneSize,
  foldList,
  foldRuns,
  foldTop,
  followKey,
  hitKeys,
  karakaModel,
  karakamshaGroups,
  karakamshaVaries,
  klLabels,
  KL_BLEED,
  KL_MIN_W,
  KL_ROW,
  KL_WIDE_MIN,
  layerNoteRungs,
  layerWords,
  layoutKaraka,
  leftOut,
  leftOutSpoken,
  magnifierOf,
  magZoom,
  marginOf,
  MARKED,
  motionPlan,
  motionWindow,
  NO_LAYERS,
  noteSpoken,
  pendingAreas,
  poseChange,
  RULE_SOURCE,
  rowSpoken,
  ruleTags,
  ruleWhat,
  spokenLines,
  stateKaraka,
  stepOfMode,
  UNKNOWN_NOTE,
  washesAt,
  ZONE_KNOCK_PX,
  type KlDay,
  type KlDayRank,
  type KlDayRun,
  type KlLayerInput,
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
 * Content widths (the card's content box; the drawing is KL_BLEED wider on either side, IN-karaka §1): P = 726 and 566
 * as T1-07 names them (1066, 906); the app's own at the 1440 and 1280 windows, 1061 and 901 (P = 721, 561; the card keeps the view's 14 px inset, jaimini.css); the narrow
 * form; the least width. `box` and `cols` take a content width and give the drawing's.
 */
const WIDE = [1066, 1061, 906, 901]
const ALL_W = [1089, 1066, 1061, 929, 906, 901, 700, 699, 520, KL_MIN_W]
const drawW = (w: number): number => w + 2 * KL_BLEED
const box = (m: KlModel, w: number): { w: number; h: number } => ({ w: drawW(w), h: bodyHeight(m.rows.length) })
const cols = (w: number): ReturnType<typeof columns> => columns(drawW(w))

/** The kit's tick lines (`rulerMark`: `.inst-tk`, keyed by graha in `data-id`) of a scene. */
const ticks = (s: Scene): Extract<Mark, { t: 'line' }>[] => s.static.filter((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && m.cls === 'inst-tk')
const tickOf = (s: Scene, p: PlanetId): Extract<Mark, { t: 'line' }> => {
  const t = ticks(s).filter((m) => m.data?.id === p)
  expect(t, `one tick for ${p}`).toHaveLength(1)
  return t[0]!
}
const texts = (s: Scene): string[] => s.text.map((t) => t.text)

/** The unknown-time fixture's input (Chennai, time unknown) on another day, computed (review 1 of the S11 wave 3). */
function unknownOn(year: number, month: number, day: number): ChartResult {
  const base = states.unknownTime!.input
  return computeChart({ ...base, name: `unknown ${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, dateTime: { ...base.dateTime, year, month, day } }, mergeCalcSettings({}))
}

/**
 * The texts of a piece of static markup in order, each with the classes of the elements that hold it (`in`), whether a
 * Varies mark (`.vy`) holds it, and the `data-kk` of the nearest element that has one (null for none).
 */
function markedTexts(html: string): { text: string; in: string[]; vy: boolean; kk: string | null }[] {
  const out: { text: string; in: string[]; vy: boolean; kk: string | null }[] = []
  const open: { cls: string[]; kk: string | null }[] = []
  for (const tok of html.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (!tok.startsWith('<')) {
      const cls = open.flatMap((e) => e.cls)
      out.push({ text: tok, in: cls, vy: cls.includes('vy'), kk: [...open].reverse().find((e) => e.kk !== null)?.kk ?? null })
      continue
    }
    if (tok.startsWith('</')) {
      open.pop()
      continue
    }
    if (tok.endsWith('/>')) continue
    open.push({ cls: (/\sclass="([^"]*)"/.exec(tok)?.[1] ?? '').split(/\s+/).filter(Boolean), kk: /\sdata-kk="([^"]*)"/.exec(tok)?.[1] ?? null })
  }
  return out
}

/** The words a screen reader hears in a piece of static markup: its texts outside every `aria-hidden="true"` element. */
function heardText(html: string): string {
  let out = ''
  const hidden: boolean[] = []
  for (const tok of html.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (!tok.startsWith('<')) {
      if (!hidden.includes(true)) out += tok
      continue
    }
    if (tok.startsWith('</')) hidden.pop()
    else if (!tok.endsWith('/>')) hidden.push(/\saria-hidden="true"/.test(tok))
  }
  return out.replace(/\s+/g, ' ').trim()
}

describe('Kāraka Ladder: the F6 ruler (T-ANG)', () => {
  it('draws each tick at x0 + P·advancement/30 within 0.01° × P/30 at P = 726, 721, 566 and 561, and the scene reads every mark back', () => {
    const m = model(charts.ref)
    for (const w of WIDE) {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      const f = cols(w).f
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
    const f = cols(1066).f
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

  it("review 2 of the S11 wave 3: where d to the second does not fit Rāhu's span it stands beyond his circle; only where neither holds it is d written to the minute, its full figure in the title; only then is a label dropped", () => {
    const m = model(charts.ref)
    const full = `d ${arcInSignText(charts.ref.bodies.Ra.degInSign, display())}`
    const convention = 'Each figure is truncated as computed: Ra’s advancement is 30° − d at full precision, then truncated, so it and d as written sum to 30° or to 1″ less.'
    /** Each label, and where it stands: inside the span between the circle and the tick, or beyond its own mark. */
    const cons = (w: number): { text: string; title?: string; at: 'in' | 'out' }[] => {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      const ra = s.static.find((x): x is Extract<Mark, { t: 'circle' }> => x.t === 'circle' && x.cls === 'kl-ra')!
      const xt = tickOf(s, 'Ra').p0[0]
      const [c0, c1] = [Math.min(ra.cx, xt), Math.max(ra.cx, xt)]
      return s.text.filter((t) => t.id === 'p:rr' || t.id === 'p:rd').map((t) => ({ text: t.text, title: t.title, at: t.box.x0 >= c0 && t.box.x1 <= c1 ? 'in' : 'out' }))
    }
    expect(full).toBe('d 10°25′16″')
    // P = 726 (content 1066): both figures to the second, inside the span
    expect(cons(1066)).toEqual([
      { text: '30° − d', title: convention, at: 'in' },
      { text: full, title: convention, at: 'in' },
    ])
    // P = 400 (content 740): the span holds `30° − d` but not `d 10°25′16″`, which stands beyond the circle, to the second
    // (review 2: it fell back to the minute form, then was dropped, with the room outside the span empty)
    expect(cons(740)).toEqual([
      { text: '30° − d', title: convention, at: 'in' },
      { text: full, title: convention, at: 'out' },
    ])
    // the least width (P = 192): neither the span nor the room beyond the circle holds d to the second; to the minute,
    // beyond the circle, the full figure in both titles, and `30° − d` beyond the tick
    expect(cons(KL_MIN_W)).toEqual([
      { text: '30° − d', title: `d is 10°25′16″, written beside the circle to the minute. ${convention}`, at: 'out' },
      { text: 'd 10°25′', title: `d is 10°25′16″, written beside the circle to the minute. ${convention}`, at: 'out' },
    ])
  })

  it("states Rāhu's convention in the display's angle rule (rounded, or truncated to 0.1″ or 0.01″), and the printed pair keeps it", () => {
    const c = charts.ref
    const ra = c.karakas.assignments.find((a) => a.planet === 'Ra')!
    const d = c.bodies.Ra.degInSign
    /** A printed figure (`19°34′43.4″`) in seconds of arc. */
    const secs = (t: string): number => {
      const x = /^(\d+)°(\d\d)′(\d\d(?:\.\d+)?)″$/.exec(t)!
      return (Number(x[1]) * 60 + Number(x[2])) * 60 + Number(x[3])
    }
    for (const [format, rule, verb, sum, spoken, short] of [
      [{ angleRounding: 'round-sec-keep-sign', secondsDecimals: 0 }, 'rounded to the second', 'rounded', 'sum to 30° or differ from it by 1″', 'each figure rounded to the second as computed, so the two sum to 30 degrees or differ from it by 1 second', [-1, 0, 1]],
      [{ angleRounding: 'truncate', secondsDecimals: 1 }, 'truncated to 0.1″', 'truncated', 'sum to 30° or to 0.1″ less', 'each figure truncated to a tenth of a second as computed, so the two sum to 30 degrees or a tenth of a second less', [-0.1, 0]],
      [{ angleRounding: 'truncate', secondsDecimals: 2 }, 'truncated to 0.01″', 'truncated', 'sum to 30° or to 0.01″ less', 'each figure truncated to a hundredth of a second as computed, so the two sum to 30 degrees or a hundredth of a second less', [-0.01, 0]],
    ] as const) {
      const dd: DisplaySettings = { ...display(), format: { ...display().format, ...format } }
      const m = model(c, dd)
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      const cons = s.text.filter((t) => t.id === 'p:rr' || t.id === 'p:rd')
      expect(cons.map((t) => t.text)).toEqual(['30° − d', `d ${arcInSignText(d, dd)}`])
      for (const t of cons) expect(t.title, rule).toBe(`Each figure is ${rule} as computed: Ra’s advancement is 30° − d at full precision, then ${verb}, so it and d as written ${sum}.`)
      // the figures as printed keep the stated sum: Ra's Advanced cell and d beside the circle, each in the display's rule
      const adv = s.text.find((t) => t.id === 'p:a:Ra')!.text
      expect(adv).toBe(arcInSignText(ra.advancement!, dd))
      const off = Math.round((secs(adv) + secs(arcInSignText(d, dd)) - 108000) * 100) / 100
      expect(short as readonly number[], `${rule}: ${adv} + ${arcInSignText(d, dd)}`).toContain(off)
      expect(rowSpoken(m, m.rows.find((r) => r.planet === 'Ra')!)).toContain(spoken)
    }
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
    const narrowSeg = cols(KL_MIN_W).f.P / 12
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
    expect(pik.map((t) => t.text)).toEqual(['PiK', 'vacant:', 'not', 'in', 'this', 'scheme', '—'])
    expect(seven.hit.find((h) => h.data?.k === 'PiK')?.label).toBe('PiK, vacant: the seven-role scheme has no PiK')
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
    // W15: the least advanced row's Margin cell is `—`, its title saying why; no staircase is drawn from it
    const last = s.text.find((t) => t.id === `p:d:${as.length - 1}`)
    expect([last?.text, last?.title]).toEqual(['—', 'The least advanced: no rank below it to measure a margin to.'])
    expect(rowSpoken(m, m.rows[as.length - 1]!)).toMatch(/, the least advanced, no margin$/)
    expect(s.counts.margins).toBe(as.length - 1)
  })

  it('writes a margin under 1′ to the second and one under 1″ as `under 1″`, never `0°00′` (IN-karaka §2)', () => {
    const l = model(charts.ref).labels
    expect(marginOf(l, 10 + 76 / 60 + 1e-9, 10)).toEqual({ text: '1°16′', spoken: '1 degree 16 minutes' })
    expect(marginOf(l, 10 + 41.5 / 3600, 10)).toEqual({ text: '0°00′41″', spoken: '41 seconds' })
    // spoken without a zero unit (IN-karaka §5): `41 minutes`, `2 degrees`, never `0 degrees 41 minutes` or `2 degrees 0 minutes`
    expect(marginOf(l, 10 + 41 / 60 + 1e-9, 10)).toEqual({ text: '0°41′', spoken: '41 minutes' })
    expect(marginOf(l, 12 + 1e-9, 10)).toEqual({ text: '2°00′', spoken: '2 degrees' })
    expect(marginOf(l, 11 + 1 / 60 + 1e-9, 10).spoken).toBe('1 degree 1 minute')
    // under Devanagari numerals `angleSpoken` writes the zero unit `०`, dropped alike (SCOPE C173(a): `० degrees ४१ minutes`
    // and `२ degrees ० minutes` once it followed the numerals), and every spoken figure is the display's
    const deva = model(charts.ref, display({ numerals: 'devanagari' })).labels
    expect(marginOf(deva, 10 + 41 / 60 + 1e-9, 10).spoken).toBe('४१ minutes')
    expect(marginOf(deva, 12 + 1e-9, 10).spoken).toBe('२ degrees')
    expect(marginOf(deva, 11 + 16 / 60 + 1e-9, 10).spoken).toBe('१ degree १६ minutes')
    expect([deva.advSpoken(16 + 28 / 60 + 7.5 / 3600), deva.lonSpoken(310.25)]).toEqual(['१६ degrees २८ minutes ७ seconds', '३१० degrees १५ minutes'])
    // under 1″ across a whole second, and within one: the title says which, in Latin letters only (an SVG title)
    expect(marginOf(l, 10 + 3.2 / 3600, 10 + 2.8 / 3600)).toEqual({ text: 'under 1″', spoken: 'under 1 second', title: 'The two advancements differ by less than 1″.' })
    const same = marginOf(l, 10 + 2.7 / 3600, 10 + 2.3 / 3600)
    expect([same.text, same.spoken]).toEqual(['under 1″', 'under 1 second, the same to the whole second'])
    expect(same.title).toBe(
      'The two advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision. Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole seconds of arc” ranks them so (BPHS 32.3–8).',
    )
    expect(same.title).not.toMatch(/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/)
    // in the display numerals
    expect(marginOf(model(charts.ref, display({ numerals: 'devanagari' })).labels, 10 + 0.5 / 3600, 10).text).toBe('under १″')
    // a sweep of 0 to 2′ in tenths of a second: never a zero reading
    for (let k = 0; k <= 1200; k++) {
      const mg = marginOf(l, 20 + (k * 0.1) / 3600, 20)
      expect(mg.text, `${k / 10}″`).not.toMatch(/^0°00′$|^0°00′00″$/)
      expect(mg.spoken, `${k / 10}″`).not.toMatch(/^0 degrees|^0 seconds| 0 minutes$/)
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
    // IR-JA JA1-D-02 (§11 Q16): at t₀ no tie is flagged; Rāhu is AK and the Moon AmK, 66″ behind it, the margin 0°01′ (the
    // AK swap comes 115 841 ms later, JA1's to draw)
    expect(flagged).toEqual([])
    expect([ak!.karaka, ak!.planet, amk!.karaka, amk!.planet]).toEqual(['AK', 'Ra', 'AmK', 'Mo'])
    expect(Math.floor((ak!.advancement! - amk!.advancement!) * 3600)).toBe(66)
    expect(s.text.filter((t) => t.text === 'tie')).toEqual([])
    expect(s.text.find((t) => t.id === 'p:d:0')?.text).toBe('0°01′')
    expect(rowSpoken(m, m.rows[0]!)).toMatch(/, margin to the next 1 minute$/)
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
        expect(Math.abs(xs[0]! - xs[1]!)).toBeLessThanOrEqual(cols(w).f.P / 30 / 3600)
        const first = c.karakas.assignments.findIndex((a) => a.karaka === karaka)
        expect(s.text.find((t) => t.id === `p:d:${first}`)?.text).toBe('tie')
        expect(s.text.filter((t) => t.id.startsWith('p:v:'))).toHaveLength(1)
        expect(auditScene(s).problems).toEqual([])
      }
      if (k === 'aktie') expect(m.karakamsha?.candidates.length).toBe(2)
    }
  })
})

describe('Kāraka Ladder: a tie and its vacant role, as T1-07 words them', () => {
  it("writes the companion's wording in its short form (`vacant: use sthira kāraka`) where it ends before the plot, `vacant` alone in the narrow form, `—` for its margin, and speaks the advice", () => {
    expect(KARAKA_VACANT_TIE_SHORT).toBe('vacant: use sthira kāraka')
    expect(KARAKA_VACANT_NO_PITRI_SHORT).toBe('vacant: not in this scheme')
    for (const k of ['tie', 'aktie'] as const) {
      const m = model(charts[k])
      const row = m.rows.find((r) => !r.planet)!
      const rowTexts = (s: Scene): string[] => s.text.filter((t) => t.data?.row === row.i && t.data?.col !== 'k' && t.data?.col !== 'd').map((t) => t.text)
      const wide = layoutKaraka(m, box(m, 1066), 0, measure)
      expect(rowTexts(wide).join(' ')).toBe(KARAKA_VACANT_TIE_SHORT)
      // the IAST word tagged, the rest not (as Txt tags a run)
      expect(wide.text.filter((t) => t.data?.row === row.i && t.lang).map((t) => [t.text, t.lang])).toEqual([['kāraka', 'sa-Latn']])
      const dash = wide.text.find((t) => t.id === `p:d:${row.i}`)
      expect([dash?.text, dash?.title]).toEqual(['—', 'A vacant role has no advancement, so no margin.'])
      const end = Math.max(...wide.text.filter((t) => t.data?.row === row.i && t.data?.col !== 'd').map((t) => t.box.x1))
      expect(end).toBeLessThanOrEqual(cols(1066).f.x0 - 4)
      for (const w of [699, 520, KL_MIN_W]) expect(rowTexts(layoutKaraka(m, box(m, w), 0, measure)), `${k} at ${w}`).toEqual(['vacant'])
      // the target's name in Latin letters (A11Y-008); the spoken list's line, rendered through Txt, in the companion's words
      expect(rowSpoken(m, row)).toBe(`${row.karaka}, vacant after a tie: use the fixed (sthira) significator`)
      expect(rowSpoken(m, row, 'line')).toBe(`${row.karaka}, ${KARAKA_VACANT_TIE}`)
      expect(spokenLines(m, 0)).toContain(`${row.karaka}, vacant after a tie: use the sthira kāraka`)
    }
    const seven = model(charts.sevenNoPitri)
    const pik = seven.rows.find((r) => r.karaka === 'PiK')!
    expect(layoutKaraka(seven, box(seven, 1066), 0, measure).text.filter((t) => t.data?.row === pik.i && t.data?.col !== 'k' && t.data?.col !== 'd').map((t) => t.text).join(' ')).toBe(KARAKA_VACANT_NO_PITRI_SHORT)
    expect(rowSpoken(seven, pik)).toBe('PiK, vacant: the seven-role scheme has no PiK')
    expect(spokenLines(seven, 0)).toContain('PiK, vacant: the seven-kāraka scheme has no Pitṛkāraka')
  })

  it("writes a tied role's one figure on every holder's row and in the table, to the whole second as the engine compares it, under any angle rule", () => {
    // the tie chart under whole seconds of arc: Ra 70494.599″ and Mo 70494.030″, tied at 19°34′54″; rounded, Ra alone
    // would read 19°34′55″, and to 0.1″ the two would read 54.5″ and 54.0″
    const c = charts.tie
    const held = c.karakas.assignments.filter((a) => a.karaka === 'AmK')
    expect(held.map((a) => a.planet)).toEqual(['Mo', 'Ra'])
    for (const format of [{}, { angleRounding: 'round-sec-keep-sign' }, { secondsDecimals: 1 }, { secondsDecimals: 2 }] as const) {
      const dd: DisplaySettings = { ...display(), format: { ...display().format, ...format } }
      const m = model(c, dd)
      const s = layoutKaraka(m, box(m, 1066), 0, measure)
      const figs = held.map((a) => s.text.find((t) => t.id === `p:a:${a.planet}`)?.text)
      const table = karakaRows(c.karakas).find((r) => r.karaka === 'AmK')!
      expect(figs, JSON.stringify(format)).toEqual(['19°34′54″', '19°34′54″'])
      expect(arcInSignAt(table.advancement!, karakaFmt(dd, true))).toBe('19°34′54″')
      expect(m.tieNotes.AmK).toBe('Mo and Ra have the same advancement, 19°34′54″: both are AmK; BK has no graha (BPHS 32.13–17).')
      // Rāhu's construction is written in the same rule as his tied figure, and says so
      expect(s.text.find((t) => t.id === 'p:rd')?.text).toBe(`d ${arcInSignAt(c.bodies.Ra.degInSign, karakaFmt(dd, true))}`)
      for (const t of s.text.filter((x) => x.id === 'p:rr' || x.id === 'p:rd')) expect(t.title).toMatch(/^Each figure is truncated as computed: .* sum to 30° or to 1″ less\.$/)
      for (const a of held) expect(rowSpoken(m, m.rows.find((r) => r.planet === a.planet)!)).toContain('advanced 19 degrees 34 minutes 54 seconds')
    }
    // an untied role keeps the display's rule
    const rounded: DisplaySettings = { ...display(), format: { ...display().format, angleRounding: 'round-sec-keep-sign', secondsDecimals: 0 } }
    const ak = c.karakas.assignments[0]!
    expect(layoutKaraka(model(c, rounded), box(model(c, rounded), 1066), 0, measure).text.find((t) => t.id === `p:a:${ak.planet}`)?.text).toBe(arcInSignText(ak.advancement!, rounded))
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
      // the source a jyotiṣī can look up (BPHS 32.13–17: a tie leaves a deficit of one kāraka), never the app's own spec
      expect(s.text.find((t) => t.text === 'tie')?.title).toBe(`${planets.join(' and ')} have the same advancement, ${adv}: both are ${karaka}; ${vacant} has no graha (BPHS 32.13–17).`)
      // the first holder: the tie alone; the last: the tie and the margin it draws to the next assigned row
      const last = held[held.length - 1]!
      const next = m.rows[last.next!]!
      expect(rowSpoken(m, held[0]!)).toMatch(new RegExp(`, tie with ${last.planet}$`))
      const margin = s.text.find((t) => t.id === `p:d:${last.i}`)!
      expect(margin.text).toBe(angleText(last.advancement! - next.advancement!, { rounding: 'truncate', decimals: 0, numerals: 'latin' }, { unit: 'dm' }))
      expect(rowSpoken(m, last)).toMatch(new RegExp(`, tie with ${held[0]!.planet}, margin to the next (?:\\d+ degrees?(?: \\d+ minutes?)?|\\d+ minutes?)$`))
    }
  })
})

describe('Kāraka Ladder: Show how (Derive)', () => {
  const c = (): ChartResult => charts.ref
  it('step 1: each graha at x0 + P·λ/360 on the strip frame, read back within 0.01°', () => {
    const m = model(c())
    const s = layoutKaraka(m, box(m, 1066), 1, measure)
    const f = cols(1066).f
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
    const f = cols(1066).f
    const g = geometry(m, box(m, 1066))
    for (const x of m.participants) {
      const t = tickOf(s, x.p)
      const sign = c().vargas.charts.D1!.positions[x.p]!.sign
      expect(t.p0[1]).toBeGreaterThan(foldTop(g, sign))
      expect(t.p1[1]).toBeLessThan(foldTop(g, sign + 1))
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
    const g = geometry(m, box(m, 1066))
    for (const w of ALL_W) {
      const s = layoutKaraka(m, box(m, w), 2, measure)
      for (const sign of new Set(m.participants.map((x) => x.sign))) {
        const row = m.participants.filter((x) => x.sign === sign).map((x) => tickOf(s, x.p))
        for (const t of row) {
          expect(t.p0[1]).toBeGreaterThanOrEqual(foldTop(g, sign) + 3 - 1e-9)
          expect(t.p1[1]).toBeLessThanOrEqual(foldTop(g, sign + 1) - 3 + 1e-9)
        }
        // two ticks under 3 px apart never share a height (Ve and Su in Le stand 1.9 px apart at 1440)
        for (const [i, a] of row.entries())
          for (const b of row.slice(i + 1)) if (Math.abs(a.p0[0] - b.p0[0]) < 3) expect(a.p1[1] <= b.p0[1] || b.p1[1] <= a.p0[1], `${w}: ${a.data?.id} and ${b.data?.id}`).toBe(true)
      }
    }
    const ve = tickOf(layoutKaraka(m, box(m, 1061), 2, measure), 'Ve')
    const su = tickOf(layoutKaraka(m, box(m, 1061), 2, measure), 'Su')
    expect(Math.abs(ve.p0[0] - su.p0[0])).toBeLessThan(3)
    // two lanes 3 px apart, so they read as two marks, not one broken stroke (review: 1 px apart read as one)
    expect(su.p0[1] - ve.p1[1]).toBeGreaterThanOrEqual(3)
    // a run too many for 3 px gaps keeps lanes of 2 px and narrows its gaps, never below 0
    expect(foldLaneSize(19, 2)).toEqual({ laneH: 5, gap: 3 })
    expect(foldLaneSize(18, 4)).toEqual({ laneH: 2, gap: 4 / 3 })
    expect(foldLaneSize(18, 8).gap).toBe(0)
  })

  it('step 2 sets each sign row on whole pixels, so every rule between two signs is crisp', () => {
    for (const k of ['ref', 'sevenMatruPutraSame'] as const) {
      const m = model(charts[k])
      const g = geometry(m, box(m, 1061))
      const tops = Array.from({ length: 13 }, (_, i) => foldTop(g, i))
      expect(tops.every((y) => Number.isInteger(y))).toBe(true)
      expect([tops[0], tops[12]]).toEqual([28, 28 + g.rowsH])
      const s = layoutKaraka(m, box(m, 1061), 2, measure)
      const rules = s.static.filter((mk) => mk.t === 'line' && (mk.cls === 'kl-rr' || mk.cls === 'kl-hr'))
      expect(rules.every((mk) => mk.t === 'line' && Number.isInteger(mk.p0[1]) && mk.p0[1] === mk.p1[1])).toBe(true)
      expect(rules).toHaveLength(13)
    }
  })

  it('step 2 grows a lone run at Ar down and one at Pi up: no target over the head rule or past the last sign row, none overlapping', () => {
    // review S11-lane r1: Ar's target, grown alike both ways, stood 2.5 px over the head rule. The grahas moved to Ar
    // and Pi alone, the rest to Vi, so the runs are Ar, Vi and Pi, each one sign row (18.7 px) under the 24 px a target needs
    const m0 = model(charts.ref)
    const m: KlModel = { ...m0, participants: m0.participants.map((x, i) => ({ ...x, sign: i === 0 ? 0 : i === 1 ? 11 : 5 })) }
    for (const w of ALL_W) {
      const g = geometry(m, box(m, w))
      const runs = layoutKaraka(m, box(m, w), 2, measure).hit.filter((h) => h.key.startsWith('s:'))
      expect(runs.map((h) => h.key), `${w}`).toEqual(['s:0', 's:5', 's:11'])
      for (const h of runs) {
        expect(h.box.y1 - h.box.y0, `${w} ${h.key}`).toBeGreaterThanOrEqual(24 - 1e-9)
        expect(h.box.y0, `${w} ${h.key}`).toBeGreaterThanOrEqual(foldTop(g, 0) + 1)
        expect(h.box.y1, `${w} ${h.key}`).toBeLessThanOrEqual(foldTop(g, 12) - 1)
      }
      for (let i = 1; i < runs.length; i++) expect(runs[i]!.box.y0, `${w}`).toBeGreaterThanOrEqual(runs[i - 1]!.box.y1)
    }
  })

  it("step 2 draws each run's focus ring on its own sign rows, clear of every other sign's label (the grown box is the pointer's alone)", () => {
    // review b2 of the S11 green-up: the ring was the grown box's edge, so Pi's ran through `Aq` and Ar's through `Ta`.
    // The ring is the outline's 2 px stroke; held here with the stroke's whole width beyond the outline each way
    const ringBox = (d: string): Box => {
      const xs = [...d.matchAll(/-?[\d.]+/g)].map((n) => Number(n[0]))
      const px = xs.filter((_, i) => i % 2 === 0)
      const py = xs.filter((_, i) => i % 2 === 1)
      return { x0: Math.min(...px) - 2, y0: Math.min(...py) - 2, x1: Math.max(...px) + 2, y1: Math.max(...py) + 2 }
    }
    const m0 = model(charts.ref)
    const lone: KlModel = { ...m0, participants: m0.participants.map((x, i) => ({ ...x, sign: i === 0 ? 0 : i === 1 ? 11 : 5 })) }
    for (const [name, m] of [
      ['Ar, Vi and Pi alone', lone],
      ['the reference chart', m0],
      ['seven kārakas, MK/PK', model(charts.sevenMatruPutraSame)],
    ] as const)
      for (const w of ALL_W) {
        const g = geometry(m, box(m, w))
        const s = layoutKaraka(m, box(m, w), 2, measure)
        const runs = foldRuns(m)
        const hits = s.hit.filter((h) => h.key.startsWith('s:'))
        expect(hits.map((h) => h.key), `${name} at ${w}`).toEqual(runs.map((r) => `s:${r[0]}`))
        for (const [k, h] of hits.entries()) {
          const run = runs[k]!
          expect(h.outline, `${name} at ${w}: ${h.key}`).toBeDefined()
          const ring = ringBox(h.outline!)
          // the ring on the run's own rows: its sign rows' rules, inset 1 px, so its stroke stays between them
          expect(ring.y0 + 2, `${name} at ${w}: ${h.key}`).toBeCloseTo(foldTop(g, run[0]!) + 1, 9)
          expect(ring.y1 - 2, `${name} at ${w}: ${h.key}`).toBeCloseTo(foldTop(g, run[run.length - 1]! + 1) - 1, 9)
          for (const t of s.text.filter((x) => /^p:fs:\d+$/.test(x.id) && !run.includes(Number(x.id.slice(5)))))
            expect(t.box.y1 <= ring.y0 || t.box.y0 >= ring.y1 || t.box.x1 <= ring.x0 || t.box.x0 >= ring.x1, `${name} at ${w}: ${h.key}'s ring meets “${t.text}”`).toBe(true)
        }
      }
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
        const room = (cols(w).narrow ? cols(w).f.x0 - 8 : cols(w).aEnd) - cols(w).gx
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

  it("step 4's caption counts Rāhu's advancement from the end of its sign; step 5's names the kāraka ranks, spoken in the card's words", () => {
    const m = model(charts.ref)
    expect(deriveCaption(4, m, true)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, 30° − d')
    expect(deriveCaption(4, m, false)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, 30 degrees less d')
    expect(deriveCaption(4, model(charts.ref, display({ numerals: 'devanagari' })), true)).toBe('Ra moves backwards: its advancement is counted from the end of its sign, ३०° − d')
    expect(deriveCaption(5, m, true)).toBe('sorted by degrees advanced: the kāraka ranks')
    expect(deriveCaption(5, m, false)).toBe('sorted by degrees advanced: the kāraka ranks')
    expect(spokenLines(m, 5).at(-1)).toBe('Show how, step 5 of 5: sorted by degrees advanced: the kāraka ranks')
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
    for (const x of m.participants) expect(tickOf(s4, x.p).p0[0]).toBe(x.p === 'Ra' ? rulerX(cols(1066).f, ra.advancement!) : tickOf(s3, x.p).p0[0])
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
      // the first frame is the source scene's static layer and the last the target's, every mark of each (review 3 of the
      // JA layers: the last frame lacked the target's own marks, so the 100 % frame was not the cold render)
      const bare = (ms: readonly Mark[]): string[] => ms.map((mk) => JSON.stringify(mk, (k, v: unknown) => (k === 'frame' ? undefined : v)))
      expect(bare(frame(0).marks ?? [])).toEqual(bare(a.static))
      expect(bare(frame(1).marks ?? [])).toEqual(bare(z.static))
      // the first frame is the source scene's drawing: its own marks and every one of its pose texts, at full opacity
      const first = frame(0)
      expect(new Set((first.texts ?? []).map((t) => t.id.replace(/-(m|out)$/, '')))).toEqual(new Set(a.text.filter((t) => t.id.startsWith('p:')).map((t) => t.id)))
      expect((first.texts ?? []).every((t) => (t.opacity ?? 1) === 1)).toBe(true)
      // the last frame is the target scene's drawing: every one of its pose texts, at full opacity, a label that comes at
      // the end included (the IK green-up: Rāhu's `30° − d` was missing from the frame at p = 1 of step 3 to 4)
      const last = frame(1)
      expect(new Set((last.texts ?? []).map((t) => t.id.replace(/-(m|in)$/, ''))), `step ${step} to ${step + 1}`).toEqual(new Set(z.text.filter((t) => t.id.startsWith('p:')).map((t) => t.id)))
      expect((last.texts ?? []).every((t) => (t.opacity ?? 1) === 1)).toBe(true)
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
      for (const w of [1066, 1061, 906, 901, 520]) {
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
    for (const w of [1066, 901]) {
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

  it("review 1 of the S11 wave 3: Rāhu's construction labels never travel without his circle; they fade with it (at 1/4, 1/2 and 3/4 of the time, and every 1/200)", () => {
    // the derive strip's step 4 to 5 showed `d 16°47′36″` moving with his row while his circle faded out at the old row
    // and in at the new: in every frame a drawn construction label has his circle in its row, at least as opaque
    const times = [0.25, 0.5, 0.75, ...Array.from({ length: 201 }, (_, k) => k / 200)]
    const m = model(c())
    const cases: [string, number, number][] = []
    for (let n = 0; n < 5; n++) cases.push([`${n}→${n + 1}`, n, n + 1], [`${n + 1}→${n}`, n + 1, n])
    let rows = 0
    for (const [name, sa, sb] of cases)
      for (const w of [1066, 1061, 906, 901]) {
        const a = layoutKaraka(m, box(m, w), sa, measure)
        const b = layoutKaraka(m, box(m, w), sb, measure)
        const ra = (s: Scene): number | undefined => s.static.flatMap((mk) => (mk.t === 'circle' && mk.cls === 'kl-ra' ? [mk.cy] : []))[0]
        if (ra(a) !== undefined && ra(b) !== undefined && ra(a) !== ra(b)) rows++
        const frame = motionPlan(a, b, windowOf('explain'))
        for (const t of times) {
          const f = frame(ease(t))
          const where = `${name} at ${w}, t ${t}`
          const circles = (f.marks ?? []).flatMap((mk) => (mk.t === 'circle' && mk.cls === 'kl-ra' ? [{ cy: mk.cy, o: (mk as { opacity?: number }).opacity ?? 1 }] : []))
          for (const x of (f.texts ?? []).filter((x) => x.cls === 'kl-cn' && (x.opacity ?? 1) > 0)) {
            const mid = (x.box.y0 + x.box.y1) / 2
            const o = x.opacity ?? 1
            expect(
              circles.some((cr) => Math.abs(cr.cy - mid) < KL_ROW / 2 && cr.o >= o - 1e-9),
              `${where}: ${x.id} ${x.text} at y ${mid.toFixed(1)}, opacity ${o.toFixed(2)}; circles ${JSON.stringify(circles)}`,
            ).toBe(true)
          }
        }
      }
    // the sweep sees Rāhu's row move between steps (the case the review found)
    expect(rows).toBeGreaterThan(0)
  })

  it('review 1 of the S11 wave 3, the fix\'s motion run: a text two poses share keeps its attributes, so a pose change leaves the DOM a cold mount draws', () => {
    // React updates a kept node's attributes in place and appends one a later pose adds (a new node writes `style`
    // last): the graha labels carried `data-p` alone at Show how's steps and `data-k`, `data-p`, `data-row` at rest, so
    // the DOM after step 4 to 5, or after esc to rest, listed them in another order than the cold mount's
    const attrs = (t: SceneText): string => JSON.stringify([Object.keys(t.data ?? {}), t.anchor !== undefined, t.lang !== undefined, t.title !== undefined])
    for (const [name, m] of [
      ['ref', model(c())],
      ['aktie', model(charts.aktie)],
      ['ref, Devanagari', model(c(), display({ script: 'hi' }))],
    ] as const)
      for (const w of [1066, 901]) {
        const scenes = Array.from({ length: 6 }, (_, n) => layoutKaraka(m, box(m, w), n, measure))
        for (let a = 0; a < 6; a++)
          for (let b = a + 1; b < 6; b++) {
            const by = new Map(scenes[b]!.text.map((t) => [t.id, t]))
            const bad = scenes[a]!.text.filter((t) => by.has(t.id) && attrs(t) !== attrs(by.get(t.id)!)).map((t) => `${t.id} ${attrs(t)} → ${attrs(by.get(t.id)!)}`)
            expect(bad, `${name} at ${w}, steps ${a} and ${b}`).toEqual([])
          }
      }
  })

  it('poseChange: a step is a DERIVE, a new scheme at rest a SHIFT, and a layer that lands mid-tween retargets it (IN-karaka §4)', () => {
    const eight = { scheme: 'eight' } as const
    const seven = { scheme: 'sevenNoPitri' } as const
    // the same model: a step, none back to rest from the last step; the same step (the selection or the shared hover
    // changed) plans a running tween's washes again, so its frame at p = 1 is the commit's (IK's wave 3: the hover wash
    // REVEALed by the restored focus one render after the step stood in the frames and not in the commit), and draws
    // nothing with no tween running
    expect(poseChange({ m: eight, step: 1 }, eight, 2, false)).toBe('explain')
    expect(poseChange({ m: eight, step: DERIVE_STEPS }, eight, 0, false)).toBeNull()
    expect(poseChange({ m: eight, step: 2 }, eight, 2, true)).toBe('retarget')
    expect(poseChange({ m: eight, step: 2 }, eight, 2, false)).toBeNull()
    // a new scheme: a SHIFT at rest only
    expect(poseChange({ m: eight, step: 0 }, seven, 0, false)).toBe('shift')
    expect(poseChange({ m: eight, step: 0 }, seven, 0, true)).toBe('shift')
    expect(poseChange({ m: eight, step: 2 }, seven, 2, true)).toBeNull()
    // a new model of the scheme at the same step (JA4 of the chart just recomputed): the running tween goes on to it,
    // and with no tween running it is drawn at once (the IK green-up: the SHIFT to seven kārakas ended without the Changes
    // column, which came only at the commit)
    const sevenWithJa4 = { scheme: 'sevenNoPitri' } as const
    expect(poseChange({ m: seven, step: 0 }, sevenWithJa4, 0, true)).toBe('retarget')
    expect(poseChange({ m: seven, step: 3 }, sevenWithJa4, 3, true)).toBe('retarget')
    expect(poseChange({ m: seven, step: 0 }, sevenWithJa4, 0, false)).toBeNull()
    expect(poseChange({ m: seven, step: 2 }, sevenWithJa4, 3, true)).toBeNull()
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
        .text.filter((t) => /^p:kk-/.test(t.id))
        .sort((a, b) => a.box.x0 - b.box.x0)
      expect(kk.length).toBeGreaterThanOrEqual(4)
      for (let i = 1; i < kk.length; i++) expect(kk[i]!.box.x0 - kk[i - 1]!.box.x1, `${kk[i - 1]!.text} | ${kk[i]!.text}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('draws the narrow form below 700 px without the Advanced column or the names', () => {
    const m = model(charts.ref)
    expect(cols(KL_WIDE_MIN - 1).narrow).toBe(true)
    expect(cols(KL_WIDE_MIN).narrow).toBe(false)
    const s = layoutKaraka(m, box(m, KL_MIN_W), 0, measure)
    expect(s.text.some((t) => t.id.startsWith('p:a:') || t.id.startsWith('p:gn:') || t.text === 'Advanced')).toBe(false)
    expect(cols(KL_MIN_W).f.P).toBe(192)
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
    expect(sel && sel.t === 'rect' && sel.y).toBe(foldTop(geometry(m, box(m, 1066)), charts.tie.vargas.charts.D1!.positions.Sa!.sign))
    // the wash and its edge span the row as its rules do, 8 px beyond the content on either side
    expect(sel && sel.t === 'rect' && [sel.x, sel.x + sel.w]).toEqual([KL_BLEED - 8, drawW(1066) - KL_BLEED + 8])
  })

  it('moves the washes with their rows through a tween, never leaving a frame without them (review 1 of Port-C)', () => {
    // the motion frame stands in for the state layer: the selected graha's and the linked kāraka's washes are frame marks
    const m = model(charts.tie)
    const b = box(m, 1066)
    const amk = charts.tie.karakas.assignments.find((a) => a.karaka === 'AmK')!.planet!
    const win = motionWindow(tokenMs('explain'), tokenMs('fast'), tokenEase('standard'))
    const set = (ms: readonly Mark[]): string[] => ms.map((mk) => JSON.stringify(mk)).sort()
    for (const [from, to] of [
      [0, 1],
      [1, 2],
      [4, 5],
    ] as const) {
      const a = layoutKaraka(m, b, from, measure)
      const z = layoutKaraka(m, b, to, measure)
      const wash = { a: stateKaraka(a, m, from, amk, 'AmK', measure).dynamic, b: stateKaraka(z, m, to, amk, 'AmK', measure).dynamic }
      expect(wash.a.some((mk) => mk.cls === 'kl-sel') && wash.b.some((mk) => mk.cls === 'kl-sel')).toBe(true)
      const frame = motionPlan(a, z, win, wash)
      const washes = (q: number): Mark[] => (frame(q).marks ?? []).filter((mk) => mk.cls === 'kl-sel' || mk.cls === 'kl-hov' || mk.cls === 'kl-edge')
      // at the end the committed scene's washes exactly; at the start the first pose's (those of its rows the other pose keeps)
      expect(set(washes(1)), `${from}→${to}`).toEqual(set(wash.b))
      expect(set(washes(0)), `${from}→${to}`).toEqual(set(washesAt(wash.a, wash.b, 0)))
      for (const mk of washesAt(wash.a, wash.b, 0)) expect(set(wash.a)).toContain(JSON.stringify(mk))
      // and a selection wash in every frame between, its first row's box halfway at the half
      for (const q of [0.25, 0.5, 0.75]) expect(washes(q).some((mk) => mk.cls === 'kl-sel'), `${from}→${to} at ${q}`).toBe(true)
      const ys = (ms: readonly Mark[]): number[] => ms.flatMap((mk) => (mk.cls === 'kl-sel' && mk.t === 'rect' ? [mk.y] : []))
      expect(ys(washes(0.5))[0]).toBeCloseTo((ys(wash.a)[0]! + ys(wash.b)[0]!) / 2, 9)
    }
    // a rect with no partner stands in its own half of the tween
    const r = (y: number, cls: string): Mark => ({ t: 'rect', x: 0, y, w: 10, h: 28, cls, stroked: false })
    expect(washesAt([r(0, 'kl-hov'), r(28, 'kl-hov')], [r(56, 'kl-hov')], 0.25)).toEqual([r(14, 'kl-hov'), r(28, 'kl-hov')])
    expect(washesAt([r(0, 'kl-hov'), r(28, 'kl-hov')], [r(56, 'kl-hov')], 0.5)).toEqual([r(28, 'kl-hov')])
    expect(washesAt([], [r(56, 'kl-sel')], 0.5)).toEqual([r(56, 'kl-sel')])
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
    expect(s.text.find((t) => t.id === 'p:kk-u')?.text).toBe('undetermined')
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
      // under an unknown time the day ranges' 112 px Advanced column from the first paint, before JA4 lands (IN-karaka
      // §13.6; review of the S11 wave 3: keyed on JA4's landing, the column grew as the layer landed, R-R, C62)
      const kt = (/<table class="([^"]*)"><colgroup><col class="c-k"/.exec(h)?.[1] ?? '').split(' ')
      expect(kt, name).toContain('jm-kt')
      expect(kt.includes('kt-day'), name).toBe(c.unknownTime !== undefined)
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
      // the Kārakāṃśa card's head, before JA4: tagged where its AK or kārakāṃśa is undetermined, its title the kāraka
      // lines' meaning and, where the card's D9 chart marks a value, that chart's (review 2 of the S11 wave 3: the title
      // gave the kāraka lines' meaning alone over the D9 chart's marks too)
      const kkTag = /<span class="tag varies"[^>]*title="([^"]*)"/.exec(kk.slice(0, kk.indexOf('</header>')))?.[1] ?? null
      const d9 = chartTokenSet(c, 'D9', 'lagna', DEFAULT_DISPLAY_SETTINGS)
      const d9Marked = d9 !== null && (d9.lagnaVaries || d9.tokens.some((t) => t.varies))
      expect(d9Marked, name).toBe(c.unknownTime !== undefined)
      if (!akOpen && !m.karakamshaUndetermined) expect(kkTag, name).toBeNull()
      else if (name === 'whole') expect(kkTag, name).toMatch(new RegExp(`so any of these values may change\\. ${D9_CHART_MARKED}$`))
      else expect(kkTag, name).toBe(karakamshaTag(KARAKAMSHA_UNDETERMINED_MARKED, d9Marked))
    }
  })

  it('T-FAIL: the noon scan catches an advancement printed at the working instant', () => {
    const c = charts.unknown
    const known = model({ ...c, unknownTime: undefined })
    const s = layoutKaraka(known, box(known, 1066), 0, measure)
    expect(noonFindings(allWords(known, s), c).length).toBeGreaterThan(0)
  })
})

describe('Kāraka Ladder: one table with its companion (review round C)', () => {
  const W = 1061
  it("sets its texts on the card's content edges and its rules, washes and hit rows 8 px beyond them, as the companion table's", () => {
    for (const k of ['ref', 'tie', 'sevenNoPitri'] as const) {
      const m = model(charts[k])
      const s = layoutKaraka(m, box(m, W), 0, measure)
      const kx = KL_BLEED
      const right = drawW(W) - KL_BLEED
      expect(cols(W)).toMatchObject({ kx, dEnd: right, l: kx - 8, r: right + 8 })
      for (const t of s.text.filter((x) => x.id.startsWith('p:k:') || x.id === 'p:hk' || x.id === 'p:kk')) expect(t.box.x0, t.id).toBe(kx)
      for (const t of s.text.filter((x) => x.id.startsWith('p:d:') || x.id === 'p:hd')) expect(t.box.x1, t.id).toBeCloseTo(right, 9)
      const rules = s.static.filter((mk) => mk.t === 'line' && (mk.cls === 'kl-rr' || mk.cls === 'kl-hr'))
      expect(rules.every((mk) => mk.t === 'line' && mk.p0[0] === kx - 8 && mk.p1[0] === right + 8)).toBe(true)
      expect(s.hit.every((h) => h.box.x0 === kx - 8 && h.box.x1 === right + 8)).toBe(true)
    }
    // the drawing's least width is the content's and the bleed
    expect(cols(KL_MIN_W).f.P).toBe(192)
  })

  it("writes the companion's type: rows 12 px, every kāraka code 600 in one ink, heads 11 px 500 over a --line rule", () => {
    const m = model(charts.ref)
    const s = layoutKaraka(m, box(m, W), 0, measure)
    const codes = s.text.filter((t) => t.id.startsWith('p:k:'))
    expect(codes.map((t) => [t.size, t.weight, t.cls])).toEqual(codes.map(() => [12, 600, 'kl-k']))
    for (const id of ['p:g:', 'p:gn:', 'p:a:', 'p:d:']) expect(s.text.filter((t) => t.id.startsWith(id)).every((t) => t.size === 12), id).toBe(true)
    const heads = s.text.filter((t) => /^p:h[kgapd]$/.test(t.id))
    expect(heads.map((t) => t.text)).toEqual(['Kāraka', 'Graha', 'Advanced', '0–30° in sign', 'Margin'])
    expect(heads.every((t) => t.size === 11 && t.weight === 500 && t.cls === 'kl-h')).toBe(true)
    expect(s.static.filter((mk) => mk.cls === 'kl-hr')).toHaveLength(1)
  })

  it("sets the kārakāṃśa row on one baseline, its AK in the codes' face, directly under the last rank row", () => {
    for (const k of ['ref', 'sevenMatruPutraSame', 'aktie'] as const) {
      const m = model(charts[k])
      const s = layoutKaraka(m, box(m, W), 0, measure)
      const kk = s.text.filter((t) => t.id.startsWith('p:kk'))
      expect(new Set(kk.map((t) => t.y)).size, k).toBe(1)
      expect(kk.find((t) => t.id === 'p:kk')).toMatchObject({ text: 'Kārakāṃśa', size: 11, weight: 500, lang: 'sa-Latn' })
      expect(kk.find((t) => t.id === 'p:kk-k0')).toMatchObject({ text: 'AK', size: 12, weight: 600, cls: 'kl-k' })
      // each candidate's graha and the engine's navāṃśa sign (`karakamsha.candidates[].d9Sign`), the sign the kārakāṃśa's
      // value (data-col "kk", as the e2e reads it against the Kārakāṃśa card); its name beside it where there is one
      const cands = charts[k].karakas.karakamsha!.candidates
      expect(cands.map((c, i) => [kk.find((t) => t.id === `p:kk-g${i}`)?.text, kk.find((t) => t.id === `p:kk-s${i}`)?.text, kk.find((t) => t.id === `p:kk-s${i}`)?.data?.col])).toEqual(cands.map((c) => [c.planet, signAbbr(c.d9Sign, 'en'), 'kk']))
      expect(kk.find((t) => t.id === 'p:kk-n0')?.text ?? null).toBe(cands.length === 1 ? signName(cands[0]!.d9Sign, labelModeOf(display())) : null)
      if (k === 'ref') {
        // derived by hand (provenance 'derived'), independent of the engine's d9Sign: the reference chart's AK is Sa in
        // Sc, a fixed sign, whose nine navāṃśas run from the 9th sign from it, Cn (Cn Le Vi Li Sc Sg Cp Aq Pi, 3°20′
        // each); Sa stands 20°51′35″ into Sc, in the 7th (20°00′ to 23°20′): Cp
        const sa = charts.ref.karakas.assignments[0]!
        expect([sa.karaka, sa.planet, charts.ref.vargas.charts.D1!.positions.Sa!.sign, Math.floor(sa.advancement! / (10 / 3))]).toEqual(['AK', 'Sa', 7, 6])
        expect(kk.find((t) => t.id === 'p:kk-s0')?.text).toBe('Cp')
      }
      const g = geometry(m, box(m, W))
      expect(g.kkTop, k).toBe(28 + 28 * m.rows.length)
      expect(kk[0]!.y).toBeGreaterThan(g.kkTop)
      expect(kk[0]!.y).toBeLessThan(g.kkTop + 28)
      // the axis keeps its place at the foot (the body's height never changes with the scheme)
      expect(g.axisY).toBe(bodyHeight(m.rows.length) - 20)
    }
  })

  it('heads Show how 2’s sign column Rāśi (the view’s word), and no head of any step reads Sign', () => {
    const m = model(charts.ref)
    for (let step = 0; step <= 5; step++) {
      const s = layoutKaraka(m, box(m, W), step, measure)
      expect(s.text.filter((t) => /^p:h/.test(t.id) && /^Signs?$/.test(t.text)), `step ${step}`).toEqual([])
    }
    expect(layoutKaraka(m, box(m, W), 2, measure).text.find((t) => t.id === 'p:hk')).toMatchObject({ text: 'Rāśi', lang: 'sa-Latn', size: 11, weight: 500 })
  })

  it('hides the conclusion while Show how derives it: no kārakāṃśa row at steps 1–4, back at step 5', () => {
    for (const k of ['ref', 'aktie'] as const) {
      const m = model(charts[k])
      for (let step = 0; step <= 5; step++) {
        const s = layoutKaraka(m, box(m, W), step, measure)
        const kk = s.text.filter((t) => t.id.startsWith('p:kk'))
        const arrows = s.static.filter((mk) => mk.cls === 'kl-arw')
        if (step === 0 || step === 5) expect([kk.length > 0, arrows.length], `${k} step ${step}`).toEqual([true, m.karakamsha!.candidates.length])
        else expect([kk.length, arrows.length], `${k} step ${step}`).toEqual([0, 0])
      }
    }
  })

  it("says what step 1 draws: the grahas that take part, Ke never, Ra only under the eight-kāraka scheme", () => {
    const eight = model(charts.ref)
    expect(eight.participants.map((x) => x.p)).not.toContain('Ke')
    expect(deriveCaption(1, eight, true)).toBe('each graha that takes part, at its longitude, 0–360° (Ke excluded)')
    expect(deriveCaption(1, eight, false)).toBe('each graha that takes part, at its longitude, 0 to 360 degrees (Ke excluded)')
    for (const k of ['sevenNoPitri', 'sevenMatruPutraSame'] as const) {
      const m = model(charts[k])
      expect(m.participants.map((x) => x.p)).not.toContain('Ra')
      expect(deriveCaption(1, m, true)).toBe('each graha that takes part, at its longitude, 0–360° (Ra and Ke excluded)')
    }
    expect(deriveCaption(1, model(charts.ref, display({ numerals: 'devanagari' })), true)).toBe('each graha that takes part, at its longitude, ०–३६०° (Ke excluded)')
  })

  it('under an unknown time draws no empty plot: no axis, no plot or Margin head, one note where the axis stood, inside the content', () => {
    const m = model(charts.unknown)
    for (const w of ALL_W) {
      const s = layoutKaraka(m, box(m, w), 0, measure)
      expect(s.counts.axisTicks ?? 0, `${w}`).toBe(0)
      expect(s.text.filter((t) => /^p:ax|^p:h[pd]$|^p:d:/.test(t.id)), `${w}`).toEqual([])
      expect(s.static.filter((mk) => mk.cls === 'inst-fr' || mk.cls === 'inst-fu')).toEqual([])
      const note = s.text.filter((t) => t.text === UNKNOWN_NOTE)
      expect(note, `${w}`).toHaveLength(1)
      expect(note[0]!.box.x0).toBeGreaterThanOrEqual(cols(w).kx)
      expect(note[0]!.box.x1).toBeLessThanOrEqual(cols(w).dEnd + 1e-9)
      expect(note[0]!.size).toBeGreaterThanOrEqual(10)
      expect(note[0]!.box.y0).toBeGreaterThanOrEqual(geometry(m, box(m, w)).axisY)
      if (w >= KL_WIDE_MIN) expect(note[0]!.x).toBeCloseTo(cols(w).f.x0 + cols(w).f.P / 2, 9)
    }
    expect(UNKNOWN_NOTE).toBe('Birth time unknown: no advancement is drawn')
  })
})

describe('Kāraka Ladder: words', () => {
  it("speaks a line per rank row, the kārakāṃśa, the checks and the step in the display numerals at every step: the names in Latin letters, the lines in the card's words", () => {
    // a hit target's aria-label cannot tag an IAST run (A11Y-008): Latin letters only. The spoken list (Copy as text too)
    // renders each line through Txt, which tags an IAST run, so it speaks the card's words (`8 kārakas`); never
    // Devanagari (Txt tags no Devanagari run), and never ° ′ ″, ×, − or an arrow (DESIGN §6, IN-karaka §5)
    const spoken = (line: string, devanagari: boolean, where: string): void => {
      expect(line, where).not.toMatch(/[ऀ-॥॰-ॿ]/)
      expect(line, where).not.toMatch(/[°′″×−→]/)
      if (devanagari) expect(line.replace(/\bD9\b/g, ''), where).not.toMatch(/[0-9]/)
    }
    const latinOnly = (line: string, devanagari: boolean, where: string): void => {
      expect(line, where).not.toMatch(/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/)
      spoken(line, devanagari, where)
    }
    // 18 January 1990 04:52 at the least width: Rāhu's d has no room, so the list's last line says what was left out
    // (review 2 of the S11 wave 3: this test never passed `left`, and the line carried `d 16°12′37″ of Ra; 30° − d of Ra`)
    const jan18 = computeChart({ ...ref, name: '1990-1-18 04:52', dateTime: { ...ref.dateTime, year: 1990, month: 1, day: 18 } }, mergeCalcSettings({}))
    let named = 0
    for (const [k, c] of [...(['ref', 'aktie', 'tieFull', 'sevenNoPitri', 'unknown'] as const).map((k) => [k, charts[k]] as const), ['1990-01-18', jan18] as const])
      for (const numerals of ['latin', 'devanagari'] as const) {
        const m = model(c, display({ script: 'hi', numerals }))
        for (let step = 0; step <= 5; step++) {
          if (step > 0 && !m.derivable) continue
          for (const w of [1066, KL_MIN_W]) {
            const left = leftOutSpoken(m, geometry(m, box(m, w)), step, measure)
            const lines = spokenLines(m, step, left)
            // the rule, the rows, the kārakāṃśa (at steps 1–4 the line saying when it and the checks come), the checks
            // (none at steps 1–4), the step, what was left out
            expect(lines).toHaveLength(m.rows.length + (step === DERIVE_STEPS ? 4 : 3) + (left.length ? 1 : 0))
            for (const line of lines) spoken(line, numerals === 'devanagari', `${k} step ${step} at ${w}`)
            if (left.length) named += 1
          }
          for (const h of layoutKaraka(m, box(m, 1066), step, measure).hit) latinOnly(h.label, numerals === 'devanagari', `${k} step ${step} hit ${h.key}`)
        }
        const ra = m.rows.find((r) => r.planet === 'Ra')
        if (ra && !m.unknown) expect(rowSpoken(m, ra)).toMatch(/degrees less its/)
      }
    expect(named, 'a list that names what was left out').toBeGreaterThan(0)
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
    // the tags' words with ordinary spaces: the rule line sets each tag's words in one inline element (IK), so a space
    // at an IAST run's edge is kept; one citation form in every title, the Jaimini view's (`BPHS 32.13–17`)
    // a modern author's reading, tagged `modern` as the River tags K. N. Rao's aspects (IK's wave-3 request #6: as a
    // `variant` it was heard `in force`)
    const rathPvr = {
      text: 'kārakāṃśa: Narasimha Rao',
      kind: 'modern',
      title:
        'The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual longitude, Rāhu’s included (P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 7.3.6; BPHS 33.1).',
    }
    // the eight names and their order are BPHS 32.13–17; Rāhu among them, 32.1–2 (jaimini-misc §6)
    expect(ruleTags(ref)).toEqual([{ text: KARAKA_SCHEME_TEXT.eight.short, kind: 'variant', title: 'Eight cara kārakas (BPHS 32.13–17), Rāhu included (BPHS 32.1–2).' }, rathPvr])
    expect(KARAKA_SCHEME_TEXT.eight.short).toBe('8 kārakas')
    for (const c of [charts.ref, charts.sevenNoPitri, charts.sevenMatruPutraSame]) for (const t of ruleTags(model(c))) expect(t.text, t.text).not.toContain('\u00a0')
    // the kārakāṃśa line names the engine's sign (`d9Sign`) as the drawn row does
    const ak = charts.ref.karakas.karakamsha!.candidates[0]!
    const kkLine = (m: KlModel): string | undefined => spokenLines(m, 0).find((l) => l.startsWith('D9 sign of the AK, '))
    expect(kkLine(ref)).toBe(`D9 sign of the AK, ${ak.planet}: ${signAbbr(ak.d9Sign, 'en')}, as Narasimha Rao defines it, following Sanjay Rath`)
    // the engine's warning names the scheme by its settings id and cites the app's spec; the title says why in words, with
    // the published sources a jyotiṣī can look up (never jaimini-misc)
    for (const [scheme, source, title] of [
      [
        'sevenNoPitri',
        'jaimini-misc §6.1, §15.4',
        'Unverified: BPHS 32.1–2 takes the kārakas from the seven grahas, the Sun to Saturn; leaving out the Pitṛkāraka in particular is attributed to B. V. Raman, Studies in Jaimini Astrology, pp. 6–9, by secondary sources only.',
      ],
      [
        'sevenMatruPutraSame',
        'jaimini-misc §6.1',
        'Unverified: BPHS 32.13–17 says that some take the Mātṛ and Putra kārakas as one; reading that as a seven-kāraka scheme is an interpretation.',
      ],
    ] as const) {
      const c = charts[scheme]
      const w = c.warnings.find((x) => x.code === 'UNVERIFIED_RULE' && x.message.includes(scheme))!
      expect(w.source).toBe(source)
      const tags = ruleTags(model(c))
      expect(tags.map((t) => [t.text, t.kind])).toEqual([
        [KARAKA_SCHEME_TEXT[scheme].short, 'variant'],
        ['Unverified', 'unverified'],
        [rathPvr.text, 'modern'],
      ])
      expect(tags[1]!.title).toBe(title)
      expect(karakaSchemeUnverified(c.warnings, scheme)).toBe(title)
      expect(spokenLines(model(c), 0)[0]).toMatch(/, unverified$/)
    }
    // a scheme the app has no reason words for says the engine flags it (the warning's own source is the app's spec, not
    // shown); no warning, no tag
    expect(karakaSchemeUnverified(charts.sevenNoPitri.warnings, 'eight')).toBe('Unverified: the engine flags this kāraka scheme unverified.')
    expect(karakaSchemeUnverified(charts.ref.warnings, 'eight')).toBeNull()
    // the spoken list's first line in the card's wording (IN-karaka §5)
    expect(spokenLines(ref, 0)[0]).toBe('Ranks by degrees advanced in the sign, 8 kārakas')
    expect(spokenLines(model(charts.sevenNoPitri), 0)[0]).toBe('Ranks by degrees advanced in the sign, 7 kārakas, no PiK, unverified')
    expect(spokenLines(model(charts.sevenMatruPutraSame), 0)[0]).toBe('Ranks by degrees advanced in the sign, 7 kārakas, MK and PK one kāraka, unverified')
    // the display numerals in the tag; a rule id the app does not know is said to be one, never shown
    expect(ruleTags(model(charts.ref, display({ numerals: 'devanagari' })))[0]!.text).toBe('८ kārakas')
    const other = { ...ref, ruleId: 'jaimini.karakamsha.other' }
    expect(ruleTags(other)[1]).toEqual({ text: 'kārakāṃśa: another rule', kind: 'variant', title: 'The engine reports a kārakāṃśa rule the app has no words for.' })
    expect(kkLine(other)).toBe(`D9 sign of the AK, ${ak.planet}: ${signAbbr(ak.d9Sign, 'en')}, by a rule the app does not name`)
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

  it('cites the rule as BPHS 32.3–8 (the view\'s citation form), where it ranks by degrees, minutes and seconds and counts Rāhu from 30°; no title cites the app\'s spec', () => {
    expect(RULE_SOURCE).toBe('BPHS 32.3–8')
    for (const k of ['ref', 'tie', 'aktie', 'tieFull', 'sevenNoPitri', 'sevenMatruPutraSame'] as const) {
      const m = model(charts[k])
      const words = [...ruleTags(m).map((t) => t.title), ...Object.values(m.tieNotes), ...[0, 1, 2, 3, 4].flatMap((st) => layoutKaraka(m, box(m, 1066), st, measure).text.map((t) => t.title ?? ''))]
      expect(words.filter((t) => /jaimini-misc/.test(t)), k).toEqual([])
    }
  })

  it("sets the graha names on one rail and the kārakāṃśa's value on the Graha column's edge (the wide form)", () => {
    for (const d of [display(), display({ nameStyle: 'simple' })])
      for (const w of [1066, 1061, 906, 901, 700]) {
        const m = model(charts.ref, d)
        const s = layoutKaraka(m, box(m, w), 0, measure)
        const names = s.text.filter((t) => t.id.startsWith('p:gn:'))
        expect(names.length, `${w}`).toBe(m.rows.filter((r) => r.planet && m.labels.name(r.planet) !== m.labels.ab(r.planet)).length)
        expect(new Set(names.map((t) => t.box.x0)).size, `${w}: one rail`).toBe(1)
        const abs = s.text.filter((t) => t.id.startsWith('p:g:'))
        expect(Math.min(...names.map((t) => t.box.x0)) - Math.max(...abs.map((t) => t.box.x1))).toBeGreaterThanOrEqual(4)
        expect(s.text.find((t) => t.id === 'p:kk-k0')?.box.x0, `${w}`).toBeCloseTo(cols(w).gx, 9)
      }
  })

  it('states the rule in the display numerals, Rāhu and Ketu in the label mode', () => {
    const m = model(charts.ref, display({ numerals: 'devanagari' }))
    expect(ruleWhat(m).what).toBe('Rank by degrees advanced in sign · Rāhu counted ३०° − d · Ketu excluded')
    expect(ruleWhat(model(charts.sevenNoPitri)).what).toBe('Rank by degrees advanced in sign · Rāhu and Ketu excluded')
    // under Devanagari labels the rule names them as the head and the plate do (IK's wave-3 requests #5, #12, #32: the
    // rule read `Rāhu counted 30° − d` beside राहु); the rule line's ScriptTxt tags each Devanagari run `sa-Deva`
    const hi = model(charts.ref, display({ script: 'hi' }))
    expect(ruleWhat(hi).what).toBe('Rank by degrees advanced in sign · राहु counted 30° − d · केतु excluded')
    expect(ruleWhat(model(charts.sevenNoPitri, display({ script: 'hi', numerals: 'devanagari' }))).what).toBe('Rank by degrees advanced in sign · राहु and केतु excluded')
    expect(ruleRuns(ruleWhat(hi).what).flatMap((r) => (r.deva ? [r.text] : []))).toEqual(['राहु', 'केतु'])
  })

  it('review 2 of the S11 wave 4: the rule is heard `30 degrees less d`, as the rows and the spoken list say it, never with U+2212 (W17)', () => {
    const said = (m: KlModel): string => ruleSaid({ ...ruleWhat(m), source: RULE_SOURCE })
    expect(said(model(charts.ref))).toBe('Rule · Rank by degrees advanced in sign · Rāhu counted 30 degrees less d · Ketu excluded · BPHS 32.3–8')
    expect(said(model(charts.ref, display({ numerals: 'devanagari' })))).toBe('Rule · Rank by degrees advanced in sign · Rāhu counted ३० degrees less d · Ketu excluded · BPHS 32.3–8')
    expect(said(model(charts.ref, display({ script: 'hi' })))).toBe('Rule · Rank by degrees advanced in sign · राहु counted 30 degrees less d · केतु excluded · BPHS 32.3–8')
    expect(said(model(charts.sevenNoPitri))).toBe('Rule · Rank by degrees advanced in sign · Rāhu and Ketu excluded · BPHS 32.3–8')
    // the rows say it so (rowSpoken: `30 degrees less its …`); the drawn rule keeps `30° − d`
    expect(said(model(charts.ref))).not.toContain('−')
    expect(ruleText({ what: ruleWhat(model(charts.ref)).what, source: RULE_SOURCE })).toContain('30° − d')
    expect(rowSpoken(model(charts.ref), model(charts.ref).rows.find((r) => r.planet === 'Ra')!)).toContain('30 degrees less its')
  })
})

// ---------------------------------------------------------------------------------------------- the JA layers (2A-4)

/**
 * The JA layers (IN-karaka §13) on the engine's own records: JA1 `karakaOrderStability` over the birth ± W, JA2
 * `advancementRange` over the birth ± U, JA3 `karakas.alternates`, JA4 `karakaDay` under an unknown time, each called
 * here as the app's IPC calls it.
 */
describe('Kāraka Ladder: the JA layers (IN-karaka §13)', () => {
  const ja1 = new Map<ChartResult, KarakaOrderStability>()
  const ja2 = new Map<string, AdvancementRange>()
  let ja4: KarakaDay
  const stability = (c: ChartResult): KarakaOrderStability => {
    if (!ja1.has(c)) ja1.set(c, karakaOrderStability({ input: c.input, settings: c.settings, windowSec: JA1_WINDOW_SEC }))
    return ja1.get(c)!
  }
  const ranges = (c: ChartResult, u: number): AdvancementRange => {
    const k = `${c.input.name}|${c.settings.jaimini.karaka.scheme}|${u}`
    if (!ja2.has(k)) ja2.set(k, advancementRange({ input: c.input, settings: c.settings, uncertaintySec: u }))
    return ja2.get(k)!
  }
  beforeAll(() => {
    ja4 = karakaDay({ input: charts.unknown.input, settings: charts.unknown.settings })
  })
  const clockOf =
    (c: ChartResult, d: DisplaySettings): ((jd: number, seconds?: boolean) => string) =>
    (jd, seconds = false) =>
      fmtTime(jd, displayZone(c.input, c.time, d), d, seconds)
  /** A chart's layers as the host hands them, every request landed (U: the chart's, or `u` in its place). */
  const layers = (c: ChartResult, d: DisplaySettings = display(), u: number = uncertaintySecOf(c)): KlLayerInput =>
    c.unknownTime
      ? { ...NO_LAYERS, ja4: { s: 'done', v: ja4 }, clock: clockOf(c, d) }
      : { ...NO_LAYERS, ja1: { s: 'done', v: stability(c) }, ja2: u > 0 ? { s: 'done', v: ranges(c, u) } : { s: 'off' }, ja3: true, uSec: u, uSource: c.sensitivity?.uncertaintySource ?? null, clock: clockOf(c, d) }
  const layered = (c: ChartResult, d: DisplaySettings = display(), u?: number): KlModel => karakaModel(c, klLabels(d, labelModeOf(d)), layers(c, d, u))
  const scene = (m: KlModel, w = 1061): Scene => layoutKaraka(m, box(m, w), 0, measure)
  const frameOf = (s: Scene, name: string): TimeFrame => {
    const f = s.frames[name]
    if (f?.kind !== 'time') throw new Error(`no time frame ${name}`)
    return f.f
  }
  const diamonds = (s: Scene): Extract<Mark, { t: 'path' }>[] => s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls.split(' ').includes('kl-ev'))
  /** A diamond's instant, read back from its top vertex on its frame. */
  const diamondJd = (f: TimeFrame, d: Extract<Mark, { t: 'path' }>): number => timeXInv(f, d.pieces[0]![0]![0])
  /** A change mark's events (§13.3): each key (`data-ids`, else `data-id`) and its instant, read back from its top vertex. */
  const markEvents = (f: TimeFrame, d: Extract<Mark, { t: 'path' }>): { key: string; jd: number }[] =>
    String(d.data?.ids ?? d.data?.id)
      .split(' ')
      .map((key, i) => ({ key, jd: timeXInv(f, d.pieces[0]![i]![0]) }))

  it('lays out the Changes and Other schemes columns where the plot keeps 360 px: P = 521 at 1440 and 361 at 1280 (§13.2)', () => {
    expect(columns(drawW(1061), { tl: true, alt: true }).f.P).toBe(521)
    expect(columns(drawW(901), { tl: true, alt: true }).f.P).toBe(361)
    expect(columns(drawW(1061), { tl: true }).f.P).toBe(637)
    expect(columns(drawW(901), { tl: true }).f.P).toBe(477)
    // the narrow form has neither; the Margin column's end moves left with the Changes column
    expect(columns(drawW(699), { tl: true, alt: true })).toMatchObject({ tl: null, alt: null })
    const c = columns(drawW(1061), { tl: true, alt: true })
    expect(c.tl).toEqual({ x0: KL_BLEED + 1061 - 72, x1: KL_BLEED + 1061 })
    expect(c.dEnd).toBe(KL_BLEED + 1061 - 84)
    // the plot ends MARGIN_GUTTER before the Margin column (§1)
    expect(c.f.x0 + c.f.P).toBe(c.dEnd - 72 - 8)
  })

  it('JA1-D-02, T-TIME: the golden instant shows no tie mark at t₀ and the AK swap diamond at +115 841 ms, read back within 1 s', () => {
    const m = layered(charts.golden)
    const s = scene(m)
    const r = stability(charts.golden)
    const ak = r.events.find((e) => Math.abs(e.atMs - 115_841) <= r.epsMs)
    expect(ak, 'JA1 records the AK swap at +115 841 ms').toBeDefined()
    // no tie at t₀: AK and AmK are ranked, the AK row's margin is flagged as the swap within ±U, not `tie`
    expect(texts(s)).not.toContain('tie')
    expect(m.rows[0]!.tie).toBe(false)
    const f = frameOf(s, 'kl-t')
    const onAk = diamonds(s).filter((d) => d.data?.b === 0 && d.data?.ms === ak!.atMs)
    expect(onAk).toHaveLength(1)
    expect(Math.abs(diamondJd(f, onAk[0]!) - ak!.jdUt) * 86400).toBeLessThanOrEqual(1)
    // within ±U (5 min, the settings' tolerance): caution, and the AK row's Margin cell says so
    expect(onAk[0]!.cls).toBe('kl-ev kl-cau')
    const d0 = s.text.find((t) => t.id === 'p:d:0')!
    expect(d0.text).toBe('may swap')
    expect(d0.cls).toBe('kl-dl kl-cau')
    expect(d0.title).toBe(`Within ±5\u00a0min of the birth (assumed): Mo passes Ra at +1\u00a0min 55\u00a0s. The margin at the birth is ${marginOf(m.labels, m.rows[0]!.advancement!, m.rows[1]!.advancement!).text}.`)
  })

  it('T-TIME, T-COUNT: a diamond at each JA1 event on each boundary it crosses, at timeX of its jdUt, every frame read back by the audit', () => {
    for (const k of ['ref', 'golden', 'sevenNoPitri', 'sevenMatruPutraSame', 'aktie'] as const) {
      const c = charts[k]
      const m = layered(c)
      const s = scene(m)
      const r = stability(c)
      const want = r.events.reduce((n, e) => n + new Set(e.moves.flatMap((mv) => Array.from({ length: Math.abs(mv.toRank - mv.fromRank) }, (_, i) => Math.min(mv.fromRank, mv.toRank) + i))).size, 0)
      const ds = diamonds(s)
      const f = frameOf(s, 'kl-t')
      expect((f.t1 - f.t0) * 86400).toBeCloseTo(2 * r.windowSec, 3)
      // every event on every boundary it crosses is drawn once: the marks' events, each read back to its jdUt
      const evs = ds.flatMap((d) => markEvents(f, d))
      expect(evs.length, k).toBe(want)
      expect(new Set(evs.map((e) => e.key)).size, k).toBe(want)
      expect(s.counts.changes ?? 0, k).toBe(want)
      expect(s.counts.changeMarks ?? 0, k).toBe(ds.length)
      for (const { key, jd } of evs) {
        const e = r.events.find((x) => key.endsWith(`@${x.atMs}`))!
        expect(Math.abs(jd - e.jdUt) * 86400, `${k} ${key}`).toBeLessThanOrEqual(1)
      }
      // review 2: no two marks on a line meet (7 px apart or more), and a mark of n events writes ×n beside it
      for (const b of new Set(ds.map((d) => d.data?.b))) {
        const on = ds.filter((d) => d.data?.b === b).map((d) => markEvents(f, d).map((e) => timeX(f, e.jd)))
        for (let i = 1; i < on.length; i++) expect(on[i]![0]! - on[i - 1]![on[i - 1]!.length - 1]!, `${k} b ${String(b)}`).toBeGreaterThanOrEqual(7 - 1e-6)
      }
      for (const d of ds) expect(s.text.filter((t) => t.id.startsWith('p:tln:') && t.title === d.title).map((t) => t.text), `${k} ${String(d.data?.id)}`).toEqual(d.data?.n ? [`×${String(d.data.n)}`] : [])
      expect(auditScene(s).problems, k).toEqual([])
    }
  })

  it('R8: a Margin cell reads may swap only where JA1 has an event within ±U on its boundary; the note says the ranks hold, or which may change', () => {
    // the reference chart's one change is +1 h 24 min 50 s away, outside the assumed ±5 min: no cell flagged
    const ref5 = layered(charts.ref)
    expect(stability(charts.ref).events.map((e) => e.atMs)).toEqual([5_090_154])
    expect(scene(ref5).text.filter((t) => t.cls.includes('kl-cau'))).toEqual([])
    expect(layerWords(ref5)).toBe('ranks hold within the assumed ±5 min · nearest change +1 h 24 min 50 s')
    expect(layerWords(ref5, true)).toBe('ranks hold within the assumed plus or minus 5 minutes · nearest change 1 hour 24 minutes 50 seconds after the birth')
    // with U = 100 min the same record flags the AmK row (Mo passes Ra), its figure in the title, and the row says so
    const ref100 = layered(charts.ref, display(), 6000)
    const s = scene(ref100)
    const amk = ref100.rows.findIndex((r) => r.karaka === 'AmK')
    expect([...(ref100.changes.s === 'done' ? ref100.changes.v.flags.keys() : [])]).toEqual([amk])
    expect(s.text.find((t) => t.id === `p:d:${amk}`)).toMatchObject({ text: 'may swap', cls: 'kl-dl kl-cau' })
    expect(rowSpoken(ref100, ref100.rows[amk]!)).toContain('may swap within plus or minus 100 minutes: Mo passes Ra 1 hour 24 minutes 50 seconds after the birth')
    expect(layerWords(ref100)).toBe('AmK and BK may change within the assumed ±100 min · nearest change +1 h 24 min 50 s')
    // colour is not the only signal: the words replace the figure
    expect(s.text.filter((t) => t.cls.includes('kl-cau')).every((t) => /^may (swap|tie|change)$/.test(t.text) || t.id === 'p:tlx')).toBe(true)
    // a flagged figure with its own title keeps it: the tie chart at full precision, Mo passing Ra under 1 s after the
    // birth (JA1's one event at +456 ms), the side said
    expect(stability(charts.tieFull).events.map((e) => e.atMs)).toEqual([456])
    const tie = layered(charts.tieFull)
    const ti = tie.rows.findIndex((r) => r.karaka === 'AmK')
    const own = marginOf(tie.labels, tie.rows[ti]!.advancement!, tie.rows[ti + 1]!.advancement!)
    expect(own.text).toBe('under 1″')
    expect(scene(tie).text.find((t) => t.id === `p:d:${ti}`)).toMatchObject({ text: 'may swap', title: `Within ±5\u00a0min of the birth (assumed): Mo passes Ra under 1\u00a0s after the birth. The margin at the birth is under 1″. ${own.title}` })
    expect(rowSpoken(tie, tie.rows[ti]!)).toContain('may swap within plus or minus 5 minutes: Mo passes Ra under 1 second after the birth')
  })

  it('review 1 of the JA layers: on the tie chart under whole seconds, a tie that straddles the birth may change, and the note names the roles the events move (AmK and BK), never MK', () => {
    // JA1: Mo and Ra tie from 758 ms before the birth to 1 259 ms after it (Mo BK → AmK, then Ra AmK → BK)
    const r = stability(charts.tie)
    expect(r.events.map((e) => [e.atMs, e.tiesStarted, e.tiesEnded, e.moves.map((mv) => `${mv.graha} ${mv.fromRank}→${mv.toRank}`)])).toEqual([
      [-758, [['Mo', 'Ra']], [], ['Mo 2→1']],
      [1259, [], [['Mo', 'Ra']], ['Ra 1→2']],
    ])
    const m = layered(charts.tie)
    const s = scene(m)
    expect(m.rows.map((x) => `${x.karaka} ${x.planet ?? '-'}`).slice(1, 5)).toEqual(['AmK Mo', 'AmK Ra', 'BK -', 'MK Me'])
    // the tied pair: Ra's cell `may change` (tied at the birth: the tie ends going back and going on), never `may tie`;
    // review 2: the tie (Mo's `tie`) and the role it leaves vacant (BK's `—`) stand only while the tie does, so both are
    // flagged too, and each cell names every event within ±U that it reads, in time order; review 3: the tie keeps its
    // `tie` (the tie mark), inked --caution, and the vacancy reads `may change`
    const both = 'Mo and Ra tie under 1\u00a0s before the birth; the tie of Mo and Ra ends at +1\u00a0s'
    const bothSaid = 'Mo and Ra tie under 1 second before the birth; the tie of Mo and Ra ends 1 second after the birth'
    expect(s.text.find((t) => t.id === 'p:d:1')).toMatchObject({ text: 'tie', cls: 'kl-dl kl-tie kl-cau', title: `Within ±5\u00a0min of the birth (assumed): ${both}. At the birth ${m.tieNotes.AmK!}` })
    expect(s.counts.flags).toBe(3)
    expect(s.text.find((t) => t.id === 'p:d:3')).toMatchObject({ text: 'may change', cls: 'kl-dl kl-cau', title: `Within ±5\u00a0min of the birth (assumed): ${both}. At the birth BK has no graha, so no advancement and no margin.` })
    const ra = s.text.find((t) => t.id === 'p:d:2')!
    expect(ra).toMatchObject({ text: 'may change', cls: 'kl-dl kl-cau' })
    expect(ra.title).toBe(`Within ±5\u00a0min of the birth (assumed): ${both}. The margin at the birth is ${marginOf(m.labels, m.rows[2]!.advancement!, m.rows[4]!.advancement!).text}.`)
    for (const i of [1, 2, 3]) expect(rowSpoken(m, m.rows[i]!), `row ${i}`).toContain(`may change within plus or minus 5 minutes: ${bothSaid}`)
    // with U = 0 nothing is flagged: Mo's cell is the tie's
    const u0 = scene(layered(charts.tie, display(), 0))
    expect(u0.text.find((t) => t.id === 'p:d:1')).toMatchObject({ text: 'tie', cls: 'kl-dl kl-tie' })
    expect(u0.text.filter((t) => t.cls.includes('kl-cau'))).toEqual([])
    // the note: the roles the moves touch, AmK and BK; MK (Me, 2°05′ clear of PiK and 11° below Ra) holds; an offset
    // under 1 s keeps its side (review 2)
    expect(layerWords(m)).toBe('AmK and BK may change within the assumed ±5\u00a0min · nearest change under 1\u00a0s before the birth')
    expect(layerWords(m, true)).toBe('AmK and BK may change within the assumed plus or minus 5 minutes · nearest change under 1 second before the birth')
    // the dotted step ends on Ra's lower rule (AmK|BK); the rest, down through the vacant BK row to MK's tick, is solid
    const steps = s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls.split(' ').includes('kl-mg'))
    const dotted = steps.filter((x) => x.cls === 'kl-mg kl-vary')
    expect(dotted).toHaveLength(1)
    const yRa = KL_HEAD_ + 28 * 3
    expect(Math.max(...dotted[0]!.pieces.flat().map((pt) => pt[1]))).toBe(yRa)
    const x1 = dotted[0]!.pieces[0]![dotted[0]!.pieces[0]!.length - 1]![0]
    const rest = steps.find((x) => x.cls === 'kl-mg' && x.pieces[0]![0]![0] === x1 && x.pieces[0]![0]![1] === yRa)
    expect(rest?.pieces, 'the solid rest of the step, to MK’s tick').toEqual([
      [
        [x1, yRa],
        [x1, KL_HEAD_ + 28 * 4 + 6],
      ],
    ])
    expect(Math.abs(x1 - rulerX(geometry(m, box(m, 1061)).cols.f, m.rows[4]!.advancement!))).toBeLessThan(1e-9)
    expect(auditScene(s).problems).toEqual([])
  })

  it('flagWords reads an event from the birth: one at or before it backward, so a tie it starts there ends, and one it ends starts', () => {
    const e = (atMs: number, kind: 'cross' | 'wrap', started: boolean, ended: boolean): Parameters<typeof flagWords>[0] => ({ atMs, kind, tiesStarted: started ? [['Mo', 'Ra']] : [], tiesEnded: ended ? [['Mo', 'Ra']] : [] })
    expect(flagWords(e(1259, 'cross', false, false))).toBe('may swap')
    expect(flagWords(e(-1259, 'cross', false, false))).toBe('may swap')
    // after the birth: a tie that starts ties (untied at the birth), one that ends changes
    expect(flagWords(e(1259, 'cross', true, false))).toBe('may tie')
    expect(flagWords(e(1259, 'cross', false, true))).toBe('may change')
    // at or before the birth: the birth already has the event's after, so a tie it started holds and may end
    expect(flagWords(e(-758, 'cross', true, false))).toBe('may change')
    expect(flagWords(e(0, 'cross', true, false))).toBe('may change')
    expect(flagWords(e(-758, 'cross', false, true))).toBe('may tie')
    expect(flagWords(e(-758, 'wrap', false, false))).toBe('may change')
    expect(flagWords(e(758, 'wrap', false, false))).toBe('may change')
  })

  it('review 1 of the JA layers: with U wider than JA1’s ±2 h the note says what was not examined, and the ±U zone stays inside the Changes column', () => {
    // the reference chart at 03:46:50 IST: JA1 finds nothing within ±2 h; Mo passes Ra about 2 h 30 min later, inside ±3 h
    const c = computeChart({ ...ref, dateTime: { ...ref.dateTime, hour: 3, minute: 46, second: 50 } }, mergeCalcSettings({}))
    expect(stability(c).events).toEqual([])
    const m = layered(c, display(), 10_800)
    // W in U's unit (review 2: `±2 h … ±180 min` named one span in two units, and the spoken list said `3 hours`)
    expect(layerWords(m)).toBe('no change within ±120\u00a0min; not examined from ±120\u00a0min to the assumed ±180\u00a0min')
    expect(layerWords(m, true)).toBe('no change within plus or minus 120 minutes; not examined from plus or minus 120 minutes to the assumed plus or minus 180 minutes')
    expect(layerWords(m)).not.toContain('ranks hold')
    // an event found within ±2 h is named, and the rest of ±U still said unexamined
    const r100 = layered(charts.ref, display(), 10_800)
    expect(layerWords(r100)).toBe('AmK and BK may change within ±120\u00a0min; not examined from ±120\u00a0min to the assumed ±180\u00a0min · nearest change +1\u00a0h 24\u00a0min 50\u00a0s')
    for (const w of WIDE) {
      const s = scene(m, w)
      const tl = geometry(m, box(m, w)).cols.tl!
      const zone = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-uz')
      expect(zone.map((z) => [z.x, z.x + z.w]), `at ${w}`).toEqual([[tl.x0, tl.x1]])
      // ±U lies outside the column: no cap is drawn on it
      expect(s.static.filter((x) => x.cls === 'kl-band-e' && x.frame?.name === 'kl-t'), `at ${w}`).toEqual([])
      expect(auditScene(s).problems, `at ${w}`).toEqual([])
    }
  })

  it('review 1 of the JA layers: the ±U zone is drawn from 3 px, exactly 3 px at the default U = 5 min (2U of 72 px over ±2 h), not under it', () => {
    const zoneOf = (u: number): { rects: Extract<Mark, { t: 'rect' }>[]; caps: number; count: number } => {
      const s = scene(layered(charts.ref, display(), u))
      return {
        rects: s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-uz'),
        caps: s.static.filter((x) => x.cls === 'kl-band-e' && x.frame?.name === 'kl-t').length,
        count: s.counts.uZone ?? 0,
      }
    }
    const at5 = zoneOf(300)
    // cut 1.5 px about the nearest change's label, which stands across it (review 2: drawn whole, over the hairlines)
    const label = scene(layered(charts.ref, display(), 300)).text.find((t) => t.id === 'p:tlx')!
    expect(at5.rects).toHaveLength(2)
    for (const r of at5.rects) expect(r.w).toBeCloseTo(3, 6)
    expect(at5.rects[0]!.y + at5.rects[0]!.h).toBeCloseTo(label.box.y0 - 1.5, 9)
    expect(at5.rects[1]!.y).toBeCloseTo(label.box.y1 + 1.5, 9)
    // its caps would stand 1.5 px from the birth rule: none (review 2 of the S11 wave 4), the wash alone
    expect([at5.caps, at5.count]).toEqual([0, 1])
    // 4 min 59 s gives 2.99 px: not drawn
    expect(zoneOf(299)).toEqual({ rects: [], caps: 0, count: 0 })
    // 10 min gives 6 px, still no cap; 15 min 9 px, full-height caps 4 px from the rule's stroke
    expect(zoneOf(600).rects[0]!.w).toBeCloseTo(6, 6)
    expect(zoneOf(600).caps).toBe(0)
    expect(zoneOf(900).caps).toBe(2)
  })

  it('review 2 of the S11 wave 4: the Changes column’s ±U caps stand CAP_CLEAR or more from the birth rule’s stroke, full height, or are not drawn (no `|||` knot at the rule’s ends), at U 5, 10, 15 and 30 min at 1061 and 901', () => {
    const drawn: string[] = []
    for (const [u, want] of [
      [300, 0],
      [600, 0],
      [900, 2],
      [1800, 2],
    ] as const)
      for (const w of [1061, 901]) {
        const m = layered(charts.ref, display(), u)
        const s = scene(m, w)
        const birth = s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-t0')
        expect(birth, `U ${u} s at ${w}`).toHaveLength(1)
        const x0 = birth[0]!.pieces[0]![0]![0]
        const ys = birth[0]!.pieces.flat().map((p) => p[1])
        const caps = s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-band-e' && x.frame?.name === 'kl-t')
        expect(caps, `U ${u} s at ${w}`).toHaveLength(want)
        for (const c of caps) {
          const xs = new Set(c.pieces.flat().map((p) => p[0]))
          expect(xs.size, `U ${u} s at ${w}: a vertical cap`).toBe(1)
          const x = [...xs][0]!
          // the cap's line 4 px or more from the 1 px rule's stroke edge, as a plot cap from its tick's
          expect(Math.abs(x - x0) - 0.5, `U ${u} s at ${w}: the cap at ${x.toFixed(2)}, the rule at ${x0.toFixed(2)}`).toBeGreaterThanOrEqual(CAP_CLEAR - 1e-6)
          // full height: from the rule's top to its bottom, as the rule (both break about the same labels)
          const cy = c.pieces.flat().map((p) => p[1])
          expect([Math.min(...cy), Math.max(...cy)], `U ${u} s at ${w}`).toEqual([Math.min(...ys), Math.max(...ys)])
          drawn.push(`${u} ${w} ${(Math.abs(x - x0) - 0.5).toFixed(2)}`)
        }
        expect(auditScene(s).problems, `U ${u} s at ${w}`).toEqual([])
      }
    // ±15 min: the caps 4.5 px from the rule's middle at both widths (72 px over ±2 h, 18 px an hour)
    expect(drawn.filter((d) => d.startsWith('900 '))).toEqual(['900 1061 4.00', '900 1061 4.00', '900 901 4.00', '900 901 4.00'])
  })

  it('review b2r2 of the S11 green-up: the ±U zone is cut 1.5 px about each label and count across and along, so the wash stands beside a label narrower than it; no piece under 1 px, none overlapping', () => {
    let beside = 0
    for (const [name, c, u] of [
      ['ref U 3 h', charts.ref, 10_800],
      ['ref U 100 min', charts.ref, 6000],
      ['ref', charts.ref, 300],
      ['tie U 3 h', charts.tie, 10_800],
      ['golden U 3 h', charts.golden, 10_800],
    ] as const) {
      const m = layered(c, display(), u)
      for (const w of WIDE) {
        const s = scene(m, w)
        const at = `${name} at ${w}`
        const rects = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-uz')
        expect(rects.length, at).toBeGreaterThan(0)
        // the zone: its x as drawn, from 7 px above the first hairline to 7 px below the last (§13.3)
        const ys = s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-tl').map((x) => x.p0[1])
        const zone = { x0: Math.min(...rects.map((r) => r.x)), x1: Math.max(...rects.map((r) => r.x + r.w)), y0: Math.min(...ys) - 7, y1: Math.max(...ys) + 7 }
        // the labels and counts inside the Changes column
        const labels = s.text.filter((t) => /^p:(tln|tlx|tlk)/.test(t.id)).map((t) => t.box)
        for (const r of rects) {
          expect(r.w >= 1 && r.h >= 1, `${at}: a piece ${r.w} × ${r.h}`).toBe(true)
          expect(r.x >= zone.x0 - 1e-9 && r.x + r.w <= zone.x1 + 1e-9 && r.y >= zone.y0 - 1e-9 && r.y + r.h <= zone.y1 + 1e-9, `${at}: inside the zone`).toBe(true)
          for (const b of labels) expect(r.x >= b.x1 + ZONE_KNOCK_PX - 1e-9 || r.x + r.w <= b.x0 - ZONE_KNOCK_PX + 1e-9 || r.y >= b.y1 + ZONE_KNOCK_PX - 1e-9 || r.y + r.h <= b.y0 - ZONE_KNOCK_PX + 1e-9, `${at}: a piece within 1.5 px of a label`).toBe(true)
        }
        for (let i = 0; i < rects.length; i++)
          for (let j = i + 1; j < rects.length; j++) {
            const [p, q] = [rects[i]!, rects[j]!]
            expect(p.x >= q.x + q.w - 1e-9 || q.x >= p.x + p.w - 1e-9 || p.y >= q.y + q.h - 1e-9 || q.y >= p.y + p.h - 1e-9, `${at}: two pieces overlap`).toBe(true)
          }
        // every point of the zone 3.5 px or more from every label (1.5 px, and under 2 px a cut takes in past it) is washed
        const far = (x: number, y: number): boolean => labels.every((b) => Math.max(b.x0 - x, x - b.x1, b.y0 - y, y - b.y1) > ZONE_KNOCK_PX + 2)
        for (let x = zone.x0 + 0.25; x < zone.x1; x += 0.5)
          for (let y = zone.y0 + 0.25; y < zone.y1; y += 0.5) if (far(x, y)) expect(rects.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h), `${at}: (${x}, ${y}) washed`).toBe(true)
        // a label narrower than the zone by 8 px or more has the wash on its left or right at its middle (review b2r2:
        // a 12 px count cut a stripe across the whole 72 px zone)
        for (const b of labels.filter((x) => x.x1 - x.x0 <= zone.x1 - zone.x0 - 8)) {
          const mid = (b.y0 + b.y1) / 2
          const washed = (x: number): boolean => rects.some((r) => x >= r.x && x <= r.x + r.w && mid >= r.y && mid <= r.y + r.h)
          expect(washed(b.x0 - 4) || washed(b.x1 + 4), `${at}: the wash beside the label at y ${mid}`).toBe(true)
          beside++
        }
        expect(auditScene(s).problems, at).toEqual([])
      }
    }
    // the case the review found: a label narrower than the zone
    expect(beside).toBeGreaterThan(0)
  })

  it('review 2 of the JA layers: the ±U zone lies under the hairlines and is cut about every label; the birth rule is labelled at its head, the axis at its ends', () => {
    const sp = (t: string | undefined): string | undefined => t?.replace(/\u00a0/g, ' ')
    for (const [name, c, u] of [
      ['ref', charts.ref, 300],
      ['ref U 100 min', charts.ref, 6000],
      ['tie', charts.tie, 300],
      ['golden', charts.golden, 300],
      ['ref U 0', charts.ref, 0],
    ] as const) {
      const m = layered(c, display(), u)
      for (const w of WIDE) {
        const s = scene(m, w)
        const at = `${name} at ${w}`
        const tl = geometry(m, box(m, w)).cols.tl!
        // the wash first (review 2: drawn after the hairlines it painted over them), never over a text
        const zone = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-uz')
        const lastZone = s.static.reduce((n, x, i) => (x.cls === 'kl-uz' ? i : n), -1)
        expect(lastZone, at).toBeLessThan(s.static.findIndex((x) => x.cls === 'kl-tl'))
        for (const z of zone) for (const t of s.text) expect(z.x >= t.box.x1 || z.x + z.w <= t.box.x0 || z.y >= t.box.y1 || z.y + z.h <= t.box.y0, `${at}: the wash under ${t.id}`).toBe(true)
        // `birth ±5 min` above the first boundary, inside the column (`birth` where U does not fit beside it, as
        // `±100 min` does not in 72 px, or U = 0); the axis `−2 h` and `+2 h` alone
        const head = s.text.find((t) => t.id === 'p:tlb')!
        expect(sp(head.text), at).toBe(u === 300 ? 'birth ±5 min' : 'birth')
        const birth = s.static.find((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-t0')!
        expect(head.box.y1, at).toBeLessThanOrEqual(Math.min(...birth.pieces.flat().map((pt) => pt[1])) - 2 + 1e-9)
        expect(head.box.x0 >= tl.x0 - 1e-9 && head.box.x1 <= tl.x1 + 1e-9, at).toBe(true)
        expect(s.text.filter((t) => t.id.startsWith('p:tla')).map((t) => t.text), at).toEqual(['−2\u00a0h', '+2\u00a0h'])
        expect(s.text.find((t) => t.id === 'p:tlam'), at).toBeUndefined()
        expect(auditScene(s).problems, at).toEqual([])
      }
    }
    // review 1 of the JA layers: the birth's label stood between the axis ends only where it fitted there, so the
    // Latin numerals left the rule bare and the Devanagari ones labelled it; at the rule's head it stands in both
    for (const numerals of ['latin', 'devanagari'] as const) {
      const m = layered(charts.ref, display({ numerals }))
      for (const w of WIDE) expect(sp(scene(m, w).text.find((t) => t.id === 'p:tlb')?.text), `${numerals} at ${w}`).toBe(numerals === 'latin' ? 'birth ±5 min' : 'birth ±५ min')
    }
  })

  it('review 2 of the JA layers: events whose diamonds would meet are one mark, with its count, its title and its target', () => {
    // the tie chart under whole seconds: Mo and Ra tie 758 ms before the birth and untie 1 259 ms after it, on AmK|BK
    const m = layered(charts.tie)
    const title = 'AmK and BK, 2 changes: Mo and Ra tie under 1\u00a0s before the birth; the tie of Mo and Ra ends at +1\u00a0s.'
    for (const w of WIDE) {
      const s = scene(m, w)
      const at = `at ${w}`
      const on = diamonds(s).filter((d) => d.data?.b === 1)
      expect(on.map((d) => [d.data?.ids, d.data?.n, d.title]), at).toEqual([['1@-758 1@1259', 2, title]])
      // `×2` beside the mark and above its line, clear of it
      const count = s.text.find((t) => t.id.startsWith('p:tln:1:'))!
      expect(count, at).toMatchObject({ text: '×2', cls: 'kl-evt kl-cau', title })
      const xs = on[0]!.pieces[0]!.map((pt) => pt[0])
      expect(count.box.x0 >= Math.max(...xs) + 1.5 - 1e-9 || count.box.x1 <= Math.min(...xs) - 1.5 + 1e-9, at).toBe(true)
      expect(count.box.y1, at).toBeLessThanOrEqual(KL_HEAD_ + 28 * 3 - 1.5 + 1e-9)
      // its target, over the rows' and out of their roving order, names it in words and is titled with the mark's words
      const k = s.hit.findIndex((h) => h.key === 'ev:1@-758')
      expect(s.hit[k]?.label, at).toBe('AmK and BK, 2 changes: Mo and Ra tie under 1 second before the birth; the tie of Mo and Ra ends 1 second after the birth')
      expect(s.hit[k]?.title, at).toBe(title)
      expect(k, at).toBeGreaterThan(Math.max(...s.hit.flatMap((h, i) => (/^r\d+$/.test(h.key) ? [i] : []))))
      expect(hitKeys(m, 0)).not.toContain('ev:1@-758')
      // the nearest change's label keeps its side
      expect(s.text.find((t) => t.id === 'p:tlx')?.text.replace(/\u00a0/g, ' '), at).toMatch(/^−under 1 s/)
      expect(auditScene(s).problems, at).toEqual([])
    }
  })

  it('review 2 of the JA layers: a change of the AK that is not the nearest change is named in the note, the spoken list and the column (1980 chart)', () => {
    const c = computeChart({ ...ref, name: '1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 } } as ChartInput, mergeCalcSettings({}))
    const r = stability(c)
    // JA1: a sign change gives Sa the AK from Ra 1 h 37 min 20 s before the birth; Mo passes Ma 2 min 35 s after it
    const wrap = r.events.find((e) => e.kind === 'wrap')!
    expect(wrap.atMs).toBe(-5_840_710)
    expect(wrap.moves.filter((mv) => mv.toRank === 0 || mv.fromRank === 0).map((mv) => `${mv.graha} ${mv.fromRank}→${mv.toRank}`)).toEqual(['Sa 7→0', 'Ra 0→1'])
    const m = layered(c)
    expect(layerWords(m)).toBe('ranks hold within the assumed ±5\u00a0min · Sa takes AK from Ra (a sign change) at −1\u00a0h 37\u00a0min 20\u00a0s · nearest change −1\u00a0h 34\u00a0min 45\u00a0s')
    expect(spokenLines(m, 0)).toContain('ranks hold within the assumed plus or minus 5 minutes · Sa takes AK from Ra (a sign change) 1 hour 37 minutes 20 seconds before the birth · nearest change 1 hour 34 minutes 45 seconds before the birth')
    for (const w of WIDE) {
      const s = scene(m, w)
      // labelled under the AK|AmK mark, between the first two boundaries
      const k0 = s.text.find((t) => t.id === 'p:tlk0')!
      expect(k0.text.replace(/\u00a0/g, ' '), `at ${w}`).toMatch(/^−1 h 37 min/)
      expect(k0.title, `at ${w}`).toMatch(/^A change of the AK: a sign change moves Sa from DK to AK, Ra from AK to AmK/)
      expect(k0.box.y0 > KL_HEAD_ + 28 && k0.box.y1 < KL_HEAD_ + 28 * 2, `at ${w}`).toBe(true)
      expect(diamonds(s).some((d) => d.data?.id === '0@-5840710')).toBe(true)
      expect(auditScene(s).problems, `at ${w}`).toEqual([])
    }
  })

  it('review 3 of the JA layers: a nearest change that changes the AK is said in the AK’s words, and the side’s AK label is not repeated (golden chart)', () => {
    const m = layered(charts.golden)
    expect(m.changes.s === 'done' ? m.changes.v.ak.map((e) => e.atMs) : null).not.toContain(m.changes.s === 'done' ? m.changes.v.nearest?.atMs : 0)
    expect(layerWords(m)).toBe('AK and AmK may change within the assumed ±5\u00a0min · nearest change: Mo takes AK from Ra at +1\u00a0min 55\u00a0s')
    expect(spokenLines(m, 0)).toContain('AK and AmK may change within the assumed plus or minus 5 minutes · nearest change: Mo takes AK from Ra 1 minute 55 seconds after the birth')
    for (const w of WIDE) expect(scene(m, w).text.filter((t) => /^p:tlk\d$/.test(t.id)).map((t) => t.title), `at ${w}`).not.toContainEqual(expect.stringMatching(/\+1\u00a0min 55/))
  })

  it('review 3 of the JA layers: the note names its grahas in the Graha column’s form and lang, and is a fit ladder (1980 chart, U wider than W)', () => {
    const c = computeChart({ ...ref, name: '1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 } } as ChartInput, mergeCalcSettings({}))
    const join = (parts: readonly { text: string }[]): string => parts.map((x) => x.text).join('')
    // English: the codes, untagged; the rungs drop `(a sign change)`, then the nearest change, then the AK change
    const en = layered(c)
    expect(layerNoteRungs(en).map(join)).toEqual([
      layerWords(en),
      'ranks hold within the assumed ±5\u00a0min · Sa takes AK from Ra at −1\u00a0h 37\u00a0min 20\u00a0s · nearest change −1\u00a0h 34\u00a0min 45\u00a0s',
      'ranks hold within the assumed ±5\u00a0min · Sa takes AK from Ra at −1\u00a0h 37\u00a0min 20\u00a0s',
      'ranks hold within the assumed ±5\u00a0min',
    ])
    expect(layerNoteRungs(en).flat().every((x) => x.lang === undefined)).toBe(true)
    // Devanagari: each graha the rows' Devanagari name, tagged sa-Deva; no Latin code in the note; the spoken line keeps
    // the codes (Latin letters only)
    const d = display({ script: 'hi' })
    const hi = karakaModel(c, klLabels(d, 'hi'), layers(c, d))
    const sa = hi.rows.find((r) => r.planet === 'Sa')!
    const row = scene(hi).text.find((t) => t.id === 'p:g:Sa')!
    for (const parts of layerNoteRungs(hi).slice(0, 3)) {
      const named = parts.filter((x) => x.lang)
      expect(named.map((x) => [x.text, x.lang])).toContainEqual([row.text, 'sa-Deva'])
      expect(join(parts.filter((x) => !x.lang))).not.toMatch(/\b(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/)
    }
    expect(sa.karaka).toBe('AK')
    expect(layerWords(hi)).toContain('Sa takes AK from Ra')
    // U of 3 h over JA1's ±2 h: the not-examined clause has a short form on the third rung
    const wide = layered(c, display(), 10_800)
    const rungs = layerNoteRungs(wide).map(join)
    expect(rungs[0]).toContain('; not examined from ±120\u00a0min to the assumed ±180\u00a0min')
    expect(rungs.slice(2).every((r) => r.includes('; not examined beyond it') && !r.includes('±180'))).toBe(true)
    expect(rungs[rungs.length - 1]).toMatch(/^[A-Za-z, ]+ may change within ±120\u00a0min; not examined beyond it$/)
    // and both draw clean at every wide width: U of 3 h (its Margin cells flagged) and the Devanagari labels
    for (const w of WIDE) {
      expect(auditScene(scene(wide, w)).problems, `U of 3 h at ${w}`).toEqual([])
      expect(auditScene(scene(hi, w)).problems, `Devanagari at ${w}`).toEqual([])
    }
  })

  it('review 3 of the JA layers: a run under a second is said `for under 1 s`, never with an end its neighbour shares', () => {
    const clock: (jd: number, seconds?: boolean) => string = (jd, sec = false) => fmtTime(jd, { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }, display(), sec)
    const t0 = 2447030.5
    const at = (s: number): number => t0 + s / 86_400
    const run = (a: number, b: number, planets: PlanetId[]): KlDayRun => ({ start: at(a), end: at(b), planets, ranges: [] })
    const rk: KlDayRank = { karaka: 'GK', lo: null, hi: null, runs: [run(0, 42_963.2, ['Su']), run(42_963.2, 42_963.6, ['Su', 'Ve']), run(42_963.6, 42_963.9, ['Ve']), run(42_963.9, 50_000, []), run(50_000, 86_400, ['Ve'])] }
    expect(holdersWords(clock, rk)).toBe('held by Su until 11:56:03, then Su and Ve tied for under 1 s, then Ve for under 1 s, then no graha until 13:53:20, then Ve')
  })

  it('review 3 of the JA layers: a scheme change keeps the chrome both poses draw (the birth rule, its ±U wash) in every frame, broken about the moving labels', () => {
    const a = scene(layered(charts.ref))
    const b = scene(layered(charts.sevenNoPitri))
    const frame = motionPlan(a, b, motionWindow(tokenMs('shift'), tokenMs('fast'), tokenEase('standard')))
    const vSpan = (ms: readonly Mark[], cls: string): [number, number][] =>
      ms.flatMap((mk): [number, number][] => (mk.cls !== cls ? [] : mk.t === 'line' ? [[Math.min(mk.p0[1], mk.p1[1]), Math.max(mk.p0[1], mk.p1[1])]] : mk.t === 'path' ? mk.pieces.map((pc): [number, number] => [Math.min(...pc.map((q) => q[1])), Math.max(...pc.map((q) => q[1]))]) : mk.t === 'rect' ? [[mk.y, mk.y + mk.h]] : []))
    const length = (xs: readonly [number, number][]): number => xs.reduce((n, [u, v]) => n + v - u, 0)
    const inside = (x: readonly [number, number], ys: readonly [number, number][]): boolean => ys.some(([u, v]) => x[0] >= u - 1e-9 && x[1] <= v + 1e-9)
    for (const cls of ['kl-t0', 'kl-uz']) {
      expect(length(vSpan(a.static, cls)), cls).toBeGreaterThan(0)
      for (const p of [0.25, 0.5, 0.75]) {
        const mid = vSpan(frame(p).marks ?? [], cls)
        // what stays is what both poses draw, and most of it (each pose breaks it about its own few labels)
        expect(mid.every((x) => inside(x, vSpan(a.static, cls)) && inside(x, vSpan(b.static, cls))), `${cls} at ${p}`).toBe(true)
        expect(length(mid), `${cls} at ${p}`).toBeGreaterThan(0.5 * Math.min(length(vSpan(a.static, cls)), length(vSpan(b.static, cls))))
      }
    }
  })

  it('review 2 of the S11 wave 3: a scheme change keeps each birth line both poses draw at full ink over the extent both draw, broken only about a text the frame draws there', () => {
    // eight to seven and back at 1440 and 1280: the Changes column's birth line, broken about the nearest change's
    // label in the eight-kāraka pose alone, blinked out mid-tween (the eight's part faded by w.out, the seven's came
    // from w.in: at 50 % neither stood)
    const win = motionWindow(tokenMs('shift'), tokenMs('fast'), tokenEase('standard'))
    /** Each vertical kl-t0 stroke's pieces at full ink, by x. */
    const byX = (ms: readonly (Mark & { opacity?: number })[]): Map<number, [number, number][]> => {
      const out = new Map<number, [number, number][]>()
      const add = (x: number, y0: number, y1: number): void => {
        const k = Math.round(x * 1000) / 1000
        out.set(k, [...(out.get(k) ?? []), [Math.min(y0, y1), Math.max(y0, y1)]])
      }
      for (const mk of ms) {
        if (mk.cls !== 'kl-t0' || (mk.opacity ?? 1) < 1) continue
        if (mk.t === 'line' && Math.abs(mk.p0[0] - mk.p1[0]) < 1e-9) add(mk.p0[0], mk.p0[1], mk.p1[1])
        if (mk.t === 'path') for (const pc of mk.pieces) if (pc.every((q) => Math.abs(q[0] - pc[0]![0]) < 1e-9)) add(pc[0]![0], Math.min(...pc.map((q) => q[1])), Math.max(...pc.map((q) => q[1])))
      }
      return out
    }
    let lines = 0
    for (const w of [1061, 901])
      for (const [a, b] of [
        [scene(layered(charts.ref), w), scene(layered(charts.sevenNoPitri), w)],
        [scene(layered(charts.sevenNoPitri), w), scene(layered(charts.ref), w)],
      ] as const) {
        const [xa, xb] = [byX(a.static), byX(b.static)]
        const frame = motionPlan(a, b, win)
        for (const [x, ia] of xa) {
          const ib = xb.get(x)
          if (!ib) continue
          const lo = Math.max(Math.min(...ia.map((v) => v[0])), Math.min(...ib.map((v) => v[0])))
          const hi = Math.min(Math.max(...ia.map((v) => v[1])), Math.max(...ib.map((v) => v[1])))
          if (hi - lo < 1) continue
          lines += 1
          // each hundredth of the eased progress (the motion step reads 25, 50 and 75 % of the tween's time)
          for (let k = 1; k < 100; k++) {
            const p = k / 100
            const at = `${w}, the line at x ${x}, at ${p}`
            const f = frame(p)
            const ink = byX(f.marks ?? []).get(x) ?? []
            // every stretch of [lo, hi] the frame leaves bare lies under a text it draws there (as the scenes break it)
            const texts = (f.texts ?? []).filter((t) => (t.opacity ?? 1) > 0 && t.box.x0 - 1.5 <= x && x <= t.box.x1 + 1.5)
            const bare = [...ink].sort((u, v) => u[0] - v[0]).reduce<[number, number][]>((acc, [u, v]) => acc.flatMap(([s0, s1]): [number, number][] => [...(u > s0 ? [[s0, Math.min(s1, u)] as [number, number]] : []), ...(v < s1 ? [[Math.max(s0, v), s1] as [number, number]] : [])]).filter(([s0, s1]) => s1 - s0 > 1e-6), [[lo, hi]])
            for (const [s0, s1] of bare) expect(texts.some((t) => t.box.y0 - 1.5 <= s0 + 1e-6 && s1 - 1e-6 <= t.box.y1 + 1.5), `${at}: ${s0}–${s1} bare`).toBe(true)
            expect(ink.length, `${at}: drawn`).toBeGreaterThan(0)
          }
        }
      }
    expect(lines, 'the Changes column’s birth line, at each width each way').toBe(4)
  })

  it('review 3 of the JA layers, rerun: each pose’s own marks fade with its changed labels, the old by w.out and the new from w.in, so the frame before the commit draws the new pose whole', () => {
    // seven to eight: Rāhu's tick, circle and line, the staircase steps about him and his `30° − d` come; none waits for
    // the commit while its labels fade in (the e2e strip's 75 and 100 % frames showed `30° − d` alone)
    const a = scene(layered(charts.sevenNoPitri))
    const b = scene(layered(charts.ref))
    const win = motionWindow(tokenMs('shift'), tokenMs('fast'), tokenEase('standard'))
    const frame = motionPlan(a, b, win)
    const ra = (f: MotionFrame): (number | undefined)[] => (f.marks ?? []).filter((mk) => mk.cls === 'kl-ra' || mk.cls === 'kl-cons' || (mk.cls === 'inst-tk' && mk.data?.id === 'Ra')).map((mk) => (mk as { opacity?: number }).opacity)
    const rr = (f: MotionFrame): (number | undefined)[] => (f.texts ?? []).filter((t) => t.id === 'p:rr-in').map((t) => t.opacity)
    expect(b.static.filter((mk) => mk.cls === 'inst-tk' && mk.data?.id === 'Ra')).toHaveLength(1)
    expect(ra(frame(win.in)), 'none before w.in').toEqual([])
    const half = (win.in + 1) / 2
    expect(ra(frame(half)).length, 'his tick, circle and line half in').toBeGreaterThanOrEqual(3)
    expect(ra(frame(half)).every((o) => Math.abs(o! - 0.5) < 1e-9), 'with his label').toBe(true)
    expect(rr(frame(half))).toEqual([0.5])
    // the old pose's own marks fade as its changed labels do, gone by w.out (before the new pose's come)
    const fading = (f: MotionFrame): (number | undefined)[] => (f.marks ?? []).filter((mk) => 'opacity' in mk).map((mk) => (mk as { opacity?: number }).opacity)
    expect(fading(frame(win.out / 2)).length).toBeGreaterThan(0)
    expect(fading(frame(win.out / 2)).every((o) => Math.abs(o! - 0.5) < 1e-9)).toBe(true)
    expect(fading(frame(win.out))).toEqual([])
    // just before the commit the frame draws the new pose's every class, each with the new pose's ink (stroke length,
    // rect area, mark count)
    const ink = (ms: readonly Mark[]): Map<string, number> => {
      const by = new Map<string, number>()
      const add = (k: string, v: number): void => void by.set(k, (by.get(k) ?? 0) + v)
      for (const mk of ms) {
        if (mk.t === 'line') add(mk.cls, Math.hypot(mk.p1[0] - mk.p0[0], mk.p1[1] - mk.p0[1]))
        else if (mk.t === 'path' && !mk.closed) for (const pc of mk.pieces) pc.slice(1).forEach((q, i) => add(mk.cls, Math.hypot(q[0] - pc[i]![0], q[1] - pc[i]![1])))
        else if (mk.t === 'rect') add(mk.cls, mk.w * mk.h)
        else add(`${mk.cls} ${mk.t}`, 1)
      }
      return by
    }
    const want = ink(b.static)
    const got = ink((frame(1 - 1e-9).marks ?? []).filter((mk) => !['kl-hov', 'kl-sel', 'kl-edge'].includes(mk.cls)))
    expect(new Set(got.keys())).toEqual(new Set(want.keys()))
    for (const [k, v] of want) expect(Math.abs(got.get(k)! - v), k).toBeLessThan(1e-6)
  })

  it('review 2 of the JA layers: the magnifier’s zoom keeps a pair 35.2 px apart or more however close (1, 2 and 5 times each power of ten from 10)', () => {
    expect([magZoom(0), magZoom(-1), magZoom(44.01)]).toEqual([null, null, null])
    expect([magZoom(44), magZoom(11), magZoom(8.8), magZoom(1), magZoom(0.00275)]).toEqual([2, 8, 10, 50, 20_000])
    for (let gap = 44; gap > 1e-7; gap /= 1.37) {
      const z = magZoom(gap)!
      expect(gap * z, `${gap}`).toBeLessThanOrEqual(88 + 1e-9)
      expect(gap * z, `${gap}`).toBeGreaterThanOrEqual(88 / 2.5 - 1e-9)
    }
  })

  it('review 1 of the JA layers: the nearest change names its graha in the Graha column’s form and lang (Devanagari names under hi)', () => {
    // a narrower measure than the tests', so the name fits the 72 px column beside its offset
    const narrow: typeof measure = (t, size, weight) => 0.5 * measure(t, size, weight)
    for (const d of [display(), display({ script: 'hi' })]) {
      const m = layered(charts.golden, d)
      const s = layoutKaraka(m, box(m, 1061), 0, narrow)
      const label = s.text.find((t) => t.id === 'p:tlx')!
      const mo = s.text.find((t) => t.id === 'p:g:Mo')!
      expect(label.text, d.labels.script).toBe(`+1\u00a0min ${mo.text}`)
      expect(label.lang, d.labels.script).toBe(mo.lang)
    }
  })

  it('review 1 of the JA layers: the Other schemes heads stand over their cells, at rest only, never over empty columns in Show how', () => {
    const m = layered(charts.ref)
    for (const w of WIDE) {
      const heads = (step: number): string[] => layoutKaraka(m, box(m, w), step, measure).text.filter((t) => t.id.startsWith('p:hx')).map((t) => t.text)
      const cells = (step: number): number => layoutKaraka(m, box(m, w), step, measure).text.filter((t) => /^alt\d$/.test(String(t.data?.col ?? ''))).length
      expect(heads(0), `at ${w}`).toEqual(['no PiK', 'MK/PK'])
      expect(cells(0), `at ${w}`).toBe(2 * m.rows.length)
      for (const step of [1, 2, 3, 4]) expect([heads(step), cells(step)], `step ${step} at ${w}`).toEqual([[], 0])
    }
  })

  it('review 2 of the S11 wave 4: the inset’s frame stands 3 px or more clear of its rows’ outer rules and of the margin steps along them, stroke edge to stroke edge (no doubled rule)', () => {
    const on1990 = (month: number, day: number): KlModel => layered(computeChart({ ...ref, name: `1990-${month}-${day} 04:52`, dateTime: { ...ref.dateTime, year: 1990, month, day } }, mergeCalcSettings({})))
    let insets = 0
    for (const [name, m] of [
      ['golden', layered(charts.golden)],
      ['tie at full precision', layered(charts.tieFull)],
      ['1990-02-13', on1990(2, 13)],
      ['1990-06-30', on1990(6, 30)],
      ['1990-08-13', on1990(8, 13)],
    ] as const)
      for (const w of WIDE) {
        const s = scene(m, w)
        // every horizontal 1 px stroke of a row boundary: the head and row rules and the margin steps' legs
        const rules: { y: number; x0: number; x1: number; cls: string }[] = []
        for (const x of s.static) {
          if (x.t === 'line' && (x.cls === 'kl-rr' || x.cls === 'kl-hr') && x.p0[1] === x.p1[1]) rules.push({ y: x.p0[1], x0: Math.min(x.p0[0], x.p1[0]), x1: Math.max(x.p0[0], x.p1[0]), cls: x.cls })
          if (x.t === 'path' && x.cls.split(' ').includes('kl-mg'))
            for (const pc of x.pieces) for (let k = 1; k < pc.length; k++) if (pc[k - 1]![1] === pc[k]![1]) rules.push({ y: pc[k]![1], x0: Math.min(pc[k - 1]![0], pc[k]![0]), x1: Math.max(pc[k - 1]![0], pc[k]![0]), cls: x.cls })
        }
        for (const b of s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')) {
          insets++
          for (const edge of [b.y, b.y + b.h])
            for (const r of rules.filter((q) => q.x1 > b.x && q.x0 < b.x + b.w))
              expect(Math.abs(edge - r.y) - 1, `${name} at ${w}: the inset's edge at ${edge} and the ${r.cls} at ${r.y}`).toBeGreaterThanOrEqual(3 - 1e-9)
        }
      }
    // the golden chart's and the tie's at each wide width, and 1990's (13 Feb at both widths of each tier; 30 June and
    // 13 August where the plot holds one)
    expect(insets).toBeGreaterThanOrEqual(8)
  })

  it('INSTRUMENTS-PORT §6.3: the magnifier is drawn only for pairs the engine flags (may swap within ±U), its ticks on its own ×Z ruler', () => {
    const flagged = (m: KlModel): number[] => (m.changes.s === 'done' ? [...m.changes.v.flags].filter(([, f]) => f.words === 'may swap').map(([i]) => i) : [])
    for (const [name, m] of [
      ['ref', layered(charts.ref)],
      ['ref U 100 min', layered(charts.ref, display(), 6000)],
      ['golden', layered(charts.golden)],
      ['sevenNoPitri', layered(charts.sevenNoPitri)],
      ['tie at full precision', layered(charts.tieFull)],
    ] as const) {
      for (const w of WIDE) {
        const s = scene(m, w)
        const g = geometry(m, box(m, w))
        const mags = s.static.filter((x) => x.cls === 'kl-mag')
        const want = flagged(m).filter((i) => magnifierOf(m, g, m.rows[i]!) !== null)
        expect(mags.length, `${name} at ${w}`).toBe(want.length)
        expect(s.counts.magnifiers ?? 0).toBe(want.length)
        for (const i of want) {
          const mg = magnifierOf(m, g, m.rows[i]!)!
          expect(mg.Z).toBeGreaterThanOrEqual(2)
          expect(s.text.find((t) => t.id === `p:mag:${i}`)?.text).toBe(`×${mg.Z}`)
          // the pair's ticks on the ×Z ruler, 88 px apart or less, inside the inset
          const tks = s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-mag-tk')
          expect(tks.map((t) => t.p0[0])).toEqual([rulerX(mg.f, mg.r.advancement!), rulerX(mg.f, mg.n.advancement!)])
          expect(Math.abs(tks[0]!.p0[0] - tks[1]!.p0[0])).toBeLessThanOrEqual(88 + 1e-9)
          for (const t of tks) expect(t.p0[0] > mg.box.x0 && t.p0[0] < mg.box.x1).toBe(true)
        }
        expect(auditScene(s).problems, `${name} at ${w}`).toEqual([])
      }
    }
    // the golden instant's AK pair (Ra 66″ ahead of Mo) is flagged, and its inset stands at every wide width (review 2
    // of the S11 wave 3: it gave way to Rāhu's labels, the note saying `Not drawn for want of room` over an empty plot;
    // his labels now make room for it); the reference chart's pairs are not flagged
    expect(flagged(layered(charts.golden))).toEqual([0])
    for (const w of WIDE) expect(scene(layered(charts.golden), w).static.filter((x) => x.cls === 'kl-mag'), `golden at ${w}`).toHaveLength(1)
    expect(scene(layered(charts.ref)).static.filter((x) => x.cls === 'kl-mag')).toHaveLength(0)
    // the tie chart's AmK pair, under 1″ apart, zoomed until it stands 88 / 2.5 = 35.2 px apart or more, at every wide
    // width (the e2e tie step's inset; review 2: at ×1000, the old ladder's last, it stood under 3 px apart)
    const tf = layered(charts.tieFull)
    for (const w of WIDE) {
      const mg = magnifierOf(tf, geometry(tf, box(tf, w)), tf.rows[flagged(tf)[0]!]!)!
      const pitch = Math.abs(rulerX(mg.f, mg.r.advancement!) - rulerX(mg.f, mg.n.advancement!))
      expect(mg.Z, `the tie at ${w}`).toBeGreaterThan(1000)
      expect(pitch, `the tie at ${w}`).toBeGreaterThanOrEqual(88 / 2.5)
      expect(pitch, `the tie at ${w}`).toBeLessThanOrEqual(88)
      expect(scene(tf, w).static.filter((x) => x.cls === 'kl-mag'), `the tie at ${w}`).toHaveLength(1)
    }
    // the tie chart's pair and the golden chart's hold Rāhu, whose construction runs across the plot: at each width the
    // inset stands exactly 12 px from the pair's ticks and bands (review 3: 165 px on the tie chart at 1440, slid past
    // his construction), 4 px or more from his circle and labels, and his line stops 3 px short of it on either side; both his labels stand, the
    // golden chart's `30° − d` before the inset, 4 px clear of it (review 2 of the S11 wave 3: §13.4, his labels make
    // room for the inset)
    for (const [name, m] of [
      ['the tie', tf],
      ['golden', layered(charts.golden)],
    ] as const)
      for (const w of WIDE) {
        const at = `${name} at ${w}`
        const gs = scene(m, w)
        const g = geometry(m, box(m, w))
        const f = g.cols.f
        const mg = magnifierOf(m, g, m.rows[flagged(m)[0]!]!)!
        const xs = [mg.r, mg.n].flatMap((r) => [rulerX(f, r.advancement!), ...(m.ranges.s === 'done' ? (m.ranges.v.byPlanet[r.planet!]?.intervals ?? []) : []).filter(([lo, hi]) => rulerX(f, hi) - rulerX(f, lo) >= BAND_MIN).flatMap(([lo, hi]) => [rulerX(f, lo), rulerX(f, hi)])])
        const [lo, hi] = [Math.min(...xs) - 1, Math.max(...xs) + 1]
        const inset = gs.static.find((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')
        expect(inset, at).toBeDefined()
        const gap = inset!.x >= hi ? inset!.x - hi : lo - (inset!.x + inset!.w)
        expect(Math.abs(gap - 12), `${at}: ${gap} px from the pair`).toBeLessThan(1e-9)
        // review 2 of the S11 wave 3: the tie's on the left at 1440, the side with more of the plot, now that his labels
        // make room for it (review 3 of the JA layers had set it on the right, clear of them)
        if (name === 'the tie' && w === 1061) expect(inset!.x + inset!.w <= lo, 'the tie at 1440: on the left').toBe(true)
        const [a, b] = [inset!.x, inset!.x + inset!.w]
        const ra = gs.static.find((x): x is Extract<Mark, { t: 'circle' }> => x.t === 'circle' && x.cls === 'kl-ra')!
        expect(ra.cx + ra.r <= a - 4 || ra.cx - ra.r >= b + 4, at).toBe(true)
        const labels = gs.text.filter((x) => x.id === 'p:rr' || x.id === 'p:rd')
        expect(labels.map((t) => t.id), at).toEqual(['p:rr', 'p:rd'])
        for (const t of labels) expect(t.box.x1 <= a - 4 + 1e-9 || t.box.x0 >= b + 4 - 1e-9, `${t.id} at ${w}`).toBe(true)
        const cons = gs.static.find((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-cons')!
        for (const pc of cons.pieces) expect(Math.max(pc[0]![0], pc[1]![0]) <= a - 3 + 1e-9 || Math.min(pc[0]![0], pc[1]![0]) >= b + 3 - 1e-9, `${at}: a line piece ${pc[0]![0]}–${pc[1]![0]}`).toBe(true)
        // and his line runs between his circle and his tick only (review 3 rerun: an inset beyond the tick drew the line
        // on through the tick to the inset)
        const xt = rulerX(f, m.rows.find((r) => r.planet === 'Ra')!.advancement!)
        const [c0, c1] = [Math.min(ra.cx, xt), Math.max(ra.cx, xt)]
        for (const pc of cons.pieces) expect(Math.min(pc[0]![0], pc[1]![0]) >= c0 && Math.max(pc[0]![0], pc[1]![0]) <= c1, `${at}: a line piece ${pc[0]![0]}–${pc[1]![0]} between ${c0} and ${c1}`).toBe(true)
        expect(auditScene(gs).problems, at).toEqual([])
      }
  })

  /** The 1980 chart under U of 3 h (the e2e's `karaka-u-wide-1280` state): its PK–GK pair magnified at ×5. */
  const uWide = (): KlModel => layered(computeChart({ ...ref, name: '1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 } } as ChartInput, mergeCalcSettings({})), display(), 10_800)

  it('review b2 of the S11 green-up: the magnifier draws each band as the plot does at ×Z, 4 px inside its frame, a clipped end open (a chevron, no cap), and the gap figure', () => {
    const lines = (s: Scene): Extract<Mark, { t: 'line' }>[] => s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line')
    let brackets = 0
    let open = 0
    for (const [name, m] of [
      ['ref U 100 min', layered(charts.ref, display(), 6000)],
      ['tie at full precision', layered(charts.tieFull)],
      ['1980 at U 3 h', uWide()],
    ] as const) {
      const ranges = m.ranges.s === 'done' ? m.ranges.v : null
      for (const w of WIDE) {
        const s = scene(m, w)
        const g = geometry(m, box(m, w))
        const insets = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')
        expect(insets.length, `${name} at ${w}`).toBe(s.counts.magnifiers ?? 0)
        let openHere = 0
        for (const inset of insets) {
          const ib: Box = { x0: inset.x, y0: inset.y, x1: inset.x + inset.w, y1: inset.y + inset.h }
          const zt = s.text.find((t) => /^p:mag:\d+$/.test(t.id) && t.box.x0 >= ib.x0 && t.box.x1 <= ib.x1)!
          const mg = magnifierOf(m, g, m.rows[Number(zt.id.slice(6))]!)!
          const within = (x: number): boolean => x >= ib.x0 && x <= ib.x1
          for (const [row, w0] of [
            [mg.r, zt.box.x1 + 4],
            [mg.n, ib.x0 + 4],
          ] as const) {
            const top = KL_HEAD_ + 28 * row.i
            const mid = top + 14
            const w1 = ib.x1 - 4
            const washes = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-band' && x.y === top + 6 && within(x.x))
            // nothing of a band within 4 px of the frame, nor of `×Z`
            for (const x of washes) expect(x.x >= w0 - 1e-9 && x.x + x.w <= w1 + 1e-9, `${name} at ${w}: a wash ${x.x}–${x.x + x.w} in ${w0}–${w1}`).toBe(true)
            const xt = rulerX(mg.f, row.advancement!)
            for (const [lo, hi] of ranges!.byPlanet[row.planet!]!.intervals) {
              const [ua, ub] = [rulerX(mg.f, lo), rulerX(mg.f, hi)]
              const [xa, xb] = [Math.max(ua, w0), Math.min(ub, w1)]
              if (ub - ua < BAND_MIN || xb - xa < BAND_MIN) continue
              const wash = washes.find((x) => Math.abs(x.x - xa) < 1e-9)
              // a wash only where the interval is 6 px or more and each end 4 px or more from the tick's 2 px stroke
              if (ub - ua < CAP_MIN || Math.min(Math.abs(ua - xt), Math.abs(ub - xt)) - 1 < CAP_CLEAR) {
                // the plot's bracket, never a full-height wash between two caps (review: cap, tick, cap read as three ticks)
                expect(wash, `${name} at ${w}: ${row.planet}'s ${(ub - ua).toFixed(1)} px interval`).toBeUndefined()
                expect(lines(s).some((x) => x.cls === 'kl-band-e' && x.p0[1] === mid && x.p1[1] === mid && Math.abs(x.p0[0] - xa) < 1e-9 && Math.abs(x.p1[0] - xb) < 1e-9), `${name} at ${w}: ${row.planet}'s bracket`).toBe(true)
                brackets++
              } else expect(wash && Math.abs(wash.x + wash.w - xb) < 1e-9, `${name} at ${w}: ${row.planet}'s wash`).toBe(true)
              // each end: the range's own a cap; one past the window open, a chevron at the window's edge and no cap
              for (const [x, v, outside] of [
                [xa, lo, ua < w0],
                [xb, hi, ub > w1],
              ] as const) {
                const cap = lines(s).some((c) => c.cls === 'kl-band-e' && c.p0[0] === x && c.p1[0] === x && !!c.frame && 'v' in c.frame && c.frame.v === v)
                const chevron = s.static.some((c) => c.t === 'path' && c.cls === 'kl-band-e kl-band-o' && c.pieces[0]![1]![0] === x && c.pieces[0]![1]![1] === mid)
                expect([cap, chevron], `${name} at ${w}: ${row.planet}'s end at ${x.toFixed(1)} (${outside ? 'past the window' : 'its own'})`).toEqual([!outside, outside])
                if (outside) openHere++
              }
            }
          }
          // the gap figure: the margin as the Margin column writes it, inside the window, 4 px clear of the ticks
          const fig = s.text.find((t) => t.id === `p:magd:${mg.r.i}`)
          const margin = marginOf(m.labels, mg.r.advancement!, mg.n.advancement!)
          expect(fig, `${name} at ${w}: the gap figure`).toMatchObject({ text: margin.text, cls: 'kl-dl kl-mag-d' })
          expect(fig!.title, `${name} at ${w}`).toBe(`${mg.r.planet} and ${mg.n.planet} are ${margin.text} apart at the birth.${margin.title ? ` ${margin.title}` : ''}`)
          expect(fig!.box.x0 >= ib.x0 + 4 && fig!.box.x1 <= ib.x1 - 4, `${name} at ${w}: the figure inside the window`).toBe(true)
          for (const t of s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-mag-tk'))
            if (t.p0[1] < fig!.box.y1 && t.p1[1] > fig!.box.y0) expect(t.p0[0] + 1 <= fig!.box.x0 - 4 || t.p0[0] - 1 >= fig!.box.x1 + 4, `${name} at ${w}: the figure clear of a tick`).toBe(true)
        }
        expect(s.counts.magOpenEnds ?? 0, `${name} at ${w}`).toBe(openHere)
        open += openHere
        expect(auditScene(s).problems, `${name} at ${w}`).toEqual([])
      }
    }
    // the review's cases: the 1980 chart's GK Ma, about 5 px at ×5, a bracket; the tie's Mo and Ra, open past the window
    expect(brackets).toBeGreaterThan(0)
    expect(open).toBeGreaterThan(0)
    // the e2e's tie at 1440: the figure `under 1″` titled with the pair, both bands open past the window
    const tie = scene(layered(charts.tieFull))
    const tieFig = tie.text.find((t) => /^p:magd:/.test(t.id))
    expect(tieFig?.text).toBe('under 1″')
    expect(tieFig?.title?.startsWith('Ra and Mo are under 1″ apart at the birth.')).toBe(true)
    expect(tie.counts.magOpenEnds ?? 0).toBeGreaterThan(0)
  })

  /**
   * 1990 at the reference place and time (04:52, Chennai), every day, with JA1 and JA2 landed: the year review 1 of the
   * S11 wave 4 swept for insets (computed once, for both of its tests).
   */
  let year: { day: string; m: KlModel }[] | null = null
  const year1990 = (): { day: string; m: KlModel }[] => {
    year ??= Array.from({ length: 365 }, (_, k) => {
      const d = new Date(Date.UTC(1990, 0, 1 + k))
      const [month, day] = [d.getUTCMonth() + 1, d.getUTCDate()]
      const c = computeChart({ ...ref, name: `1990-${month}-${day} 04:52`, dateTime: { ...ref.dateTime, year: 1990, month, day } }, mergeCalcSettings({}))
      return { day: `1990-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, m: layered(c) }
    })
    return year
  }
  type Line = Extract<Mark, { t: 'line' }>
  /**
   * The strokes of an inset's row as x-extents (§13.4): the tick's 2 px stroke, each cap's and bracket's line, each
   * chevron; and the upper row's `×Z`. Read from the scene: the inset's own marks, those inside its box in the row.
   */
  const insetStrokes = (s: Scene, ib: Box, top: number, zBox: Box | null): [number, number][] => {
    const inRow = (y0: number, y1: number): boolean => y1 > top + 1 && y0 < top + KL_ROW - 1
    const inBox = (x0: number, x1: number): boolean => x0 >= ib.x0 && x1 <= ib.x1
    const out: [number, number][] = []
    for (const x of s.static) {
      if (x.t === 'line' && (x.cls === 'kl-mag-tk' || x.cls === 'kl-band-e')) {
        const [x0, x1] = [Math.min(x.p0[0], x.p1[0]), Math.max(x.p0[0], x.p1[0])]
        const half = x.cls === 'kl-mag-tk' ? 1 : 0
        if (inBox(x0, x1) && inRow(Math.min(x.p0[1], x.p1[1]), Math.max(x.p0[1], x.p1[1]))) out.push([x0 - half, x1 + half])
      }
      if (x.t === 'path' && x.cls === 'kl-band-e kl-band-o') {
        const xs = x.pieces[0]!.map((q) => q[0])
        const ys = x.pieces[0]!.map((q) => q[1])
        if (inBox(Math.min(...xs), Math.max(...xs)) && inRow(Math.min(...ys), Math.max(...ys))) out.push([Math.min(...xs), Math.max(...xs)])
      }
    }
    if (zBox) out.push([zBox.x0, zBox.x1])
    return out
  }
  /** The stretches of [w0, w1] that stand 4 px clear of every stroke and hold `fw` px. */
  const slots = (strokes: readonly [number, number][], w0: number, w1: number, fw: number): [number, number][] => {
    const out: [number, number][] = []
    let x = w0
    for (const [a, b] of [...strokes.map(([u, v]): [number, number] => [u - 4, v + 4]).sort((p, q) => p[0] - q[0]), [w1, w1] as [number, number]]) {
      if (Math.min(a, w1) - x >= fw) out.push([x, Math.min(a, w1)])
      x = Math.max(x, b)
    }
    return out
  }

  it('review 1 of the S11 wave 4: an inset writes its gap figure wherever a row’s window holds it 4 px clear of that row’s strokes, past its tick’s bracket or caps (every day of 1990 at 04:52 Chennai, at 1061 and 901)', { timeout: 180_000 }, () => {
    const pinned: Record<string, string> = {}
    let insets = 0
    for (const { day, m } of year1990())
      for (const w of [1061, 901]) {
        const s = scene(m, w)
        const g = geometry(m, box(m, w))
        for (const inset of s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')) {
          insets++
          const ib: Box = { x0: inset.x, y0: inset.y, x1: inset.x + inset.w, y1: inset.y + inset.h }
          const zt = s.text.find((t) => /^p:mag:\d+$/.test(t.id) && t.box.x0 >= ib.x0 && t.box.x1 <= ib.x1)!
          const mg = magnifierOf(m, g, m.rows[Number(zt.id.slice(6))]!)!
          const margin = marginOf(m.labels, mg.r.advancement!, mg.n.advancement!)
          const fw = measure(margin.text, 10, 400)
          const rows = [
            { r: mg.r, strokes: insetStrokes(s, ib, KL_HEAD_ + KL_ROW * mg.r.i, zt.box) },
            { r: mg.n, strokes: insetStrokes(s, ib, KL_HEAD_ + KL_ROW * mg.n.i, null) },
          ]
          const room = rows.flatMap((row) => slots(row.strokes, ib.x0 + 4, ib.x1 - 4, fw))
          const fig = s.text.find((t) => t.id === `p:magd:${mg.r.i}`)
          const at = `${day} at ${w}: ${mg.r.planet}/${mg.n.planet} ×${mg.Z}`
          // where a row has room the figure is drawn, inside the window and 4 px clear of its row's strokes
          if (room.length) expect(fig, `${at}: room at ${room.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)}`).join(', ')}`).toBeDefined()
          if (!fig) continue
          expect(fig.text, at).toBe(margin.text)
          const row = rows.find((x) => fig.box.y0 >= KL_HEAD_ + KL_ROW * x.r.i && fig.box.y1 <= KL_HEAD_ + KL_ROW * (x.r.i + 1))!
          expect(row, `${at}: the figure in one of the pair's rows`).toBeDefined()
          expect(fig.box.x0 >= ib.x0 + 4 - 1e-9 && fig.box.x1 <= ib.x1 - 4 + 1e-9, `${at}: the figure inside the window`).toBe(true)
          for (const [u, v] of row.strokes) expect(v <= fig.box.x0 - 4 + 1e-9 || u >= fig.box.x1 + 4 - 1e-9, `${at}: the figure ${fig.box.x0.toFixed(1)}–${fig.box.x1.toFixed(1)} 4 px clear of a stroke at ${u.toFixed(1)}–${v.toFixed(1)}`).toBe(true)
          if (['1990-06-30 at 901', '1990-08-13 at 1061', '1990-08-13 at 901'].includes(`${day} at ${w}`)) {
            pinned[`${day} at ${w}`] = `${mg.r.planet}/${mg.n.planet} ×${mg.Z} ${fig.text}`
            // the review's cases: 4 px past the tick's stroke on either side, the only places tried before, meets a
            // stroke (the tick's bracket or caps) in both rows, so the figure was left out
            for (const x of rows)
              for (const x0 of [rulerX(mg.f, x.r.advancement!) + 1 + 4, rulerX(mg.f, x.r.advancement!) - 1 - 4 - fw])
                expect(x0 >= ib.x0 + 4 && x0 + fw <= ib.x1 - 4 && x.strokes.every(([u, v]) => v <= x0 - 4 || u >= x0 + fw + 4), `${at}: the place at ${x0.toFixed(1)} beside ${x.r.planet}'s tick`).toBe(false)
          }
        }
      }
    expect(insets).toBeGreaterThan(0)
    expect(pinned).toEqual({ '1990-06-30 at 901': 'Mo/Ra ×1000 0°00′17″', '1990-08-13 at 1061': 'Mo/Ra ×1000 0°00′12″', '1990-08-13 at 901': 'Mo/Ra ×2000 0°00′12″' })
  })

  it('review 2 of the S11 wave 4: a ±U range that wraps the sign is drawn one way in both of its pieces, capped at its own ends only, never at 0° or 30° (the review’s eight cases, 1990 at 04:52 Chennai, U = 60 min)', () => {
    const cases = [
      ['1990-01-03', 901],
      ['1990-01-16', 901],
      ['1990-01-21', 901],
      ['1990-03-26', 901],
      ['1990-04-13', 1061],
      ['1990-04-18', 1061],
      ['1990-06-09', 1061],
      ['1990-08-16', 1061],
    ] as const
    const seen: string[] = []
    for (const [day, w] of cases) {
      const [y, mo, d] = day.split('-').map(Number) as [number, number, number]
      const c = computeChart({ ...ref, name: `${day} 04:52`, dateTime: { ...ref.dateTime, year: y, month: mo, day: d } }, mergeCalcSettings({}))
      const m = layered(c, display(), 3600)
      const s = scene(m, w)
      const f = geometry(m, box(m, w)).cols.f
      const row = m.rows.find((r) => r.planet === 'Mo')!
      const range = ranges(c, 3600).byPlanet.Mo!
      const at = `${day} at ${w}`
      expect([range.wraps, range.intervals.length], at).toEqual([true, 2])
      const top = KL_HEAD_ + KL_ROW * row.i
      const inRow = (x: Mark): boolean => x.t === 'line' && Math.min(x.p0[1], x.p1[1]) >= top && Math.max(x.p0[1], x.p1[1]) <= top + KL_ROW
      const caps = s.static.filter((x): x is Line => inRow(x) && x.t === 'line' && x.cls === 'kl-band-e' && x.p0[0] === x.p1[0])
      // no cap at the sign's edges, where the range runs on across the wrap
      expect(caps.filter((x) => Math.abs(x.p0[0] - f.x0) < 1e-6 || Math.abs(x.p0[0] - (f.x0 + f.P)) < 1e-6), at).toEqual([])
      // the pieces drawn (2.5 px or wider) all washes: the review found the piece with the tick a bracket beside a wash
      const drawn = range.intervals.filter(([lo, hi]) => rulerX(f, hi) - rulerX(f, lo) >= BAND_MIN)
      const washes = s.static.filter((x) => x.t === 'rect' && x.cls === 'kl-band' && x.data?.p === 'Mo')
      const brackets = s.static.filter((x): x is Line => inRow(x) && x.t === 'line' && x.cls === 'kl-band-e' && x.p0[1] === x.p1[1])
      expect([washes.length, brackets.length], at).toEqual([drawn.length, 0])
      // a full-height cap at each own end drawn, keyed for T-ANG: the first piece's high end, the second's low end
      const keys = caps.map((x) => String(x.data?.id ?? '')).sort()
      expect(keys, at).toEqual(['Mo:hi0', 'Mo:lo1'].filter((k) => drawn.includes(range.intervals[Number(k.slice(-1))]!)).sort())
      for (const x of caps) expect([x.p0[1], x.p1[1]].sort((a, b) => a - b), at).toEqual([top + 6, top + 22])
      expect(auditScene(s).problems, at).toEqual([])
      seen.push(`${day} ${drawn.length}`)
    }
    // on 3 and 16 and 21 January the piece at 0° is under 2.5 px and not drawn
    expect(seen).toEqual(['1990-01-03 1', '1990-01-16 1', '1990-01-21 1', '1990-03-26 2', '1990-04-13 2', '1990-04-18 2', '1990-06-09 2', '1990-08-16 2'])
  })

  it('review 1 of the S11 wave 4: a ±U interval is a wash with full-height caps only where each cap stands 4 px or more from the tick’s stroke, in the plot and in an inset alike (every day of 1990 at 04:52 Chennai, at 1061 and 901)', { timeout: 180_000 }, () => {
    const brackets: string[] = []
    for (const { day, m } of year1990())
      for (const w of [1061, 901]) {
        const s = scene(m, w)
        const ticks = s.static.filter((x): x is Line => x.t === 'line' && (x.cls === 'inst-tk' || x.cls === 'kl-mag-tk'))
        // the full-height caps (a clipped end in an inset has a chevron instead)
        const caps = s.static.filter((x): x is Line => x.t === 'line' && x.cls === 'kl-band-e' && x.p0[0] === x.p1[0] && Math.abs(x.p1[1] - x.p0[1]) > 8)
        // every wash about a tick: each of its capped ends 4 px or more from the tick's 2 px stroke
        for (const r of s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-band'))
          for (const t of ticks.filter((k) => k.p0[0] > r.x && k.p0[0] < r.x + r.w && k.p0[1] < r.y + r.h && k.p1[1] > r.y))
            for (const xe of [r.x, r.x + r.w])
              if (caps.some((c) => Math.abs(c.p0[0] - xe) < 1e-9 && Math.min(c.p0[1], c.p1[1]) === r.y))
                expect(Math.abs(xe - t.p0[0]) - 1, `${day} at ${w}: a cap at ${xe.toFixed(1)} of a wash about the tick at ${t.p0[0].toFixed(1)}`).toBeGreaterThanOrEqual(CAP_CLEAR - 1e-9)
        // the review's cases: Rāhu's interval in the inset about his tick, 6 px or more (a wash before), now a bracket
        if (!['1990-02-13', '1990-06-30', '1990-08-13'].includes(day)) continue
        const g = geometry(m, box(m, w))
        for (const inset of s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')) {
          const zt = s.text.find((t) => /^p:mag:\d+$/.test(t.id) && t.box.x0 >= inset.x && t.box.x1 <= inset.x + inset.w)!
          const mg = magnifierOf(m, g, m.rows[Number(zt.id.slice(6))]!)!
          const ra = [mg.r, mg.n].find((r) => r.planet === 'Ra')
          if (!ra || m.ranges.s !== 'done') continue
          const xt = rulerX(mg.f, ra.advancement!)
          const mid = KL_HEAD_ + KL_ROW * ra.i + KL_ROW / 2
          for (const [lo, hi] of m.ranges.v.byPlanet.Ra!.intervals) {
            const [ua, ub] = [rulerX(mg.f, lo), rulerX(mg.f, hi)]
            if (ub - ua < CAP_MIN || xt < ua || xt > ub) continue
            const bracket = s.static.some((x) => x.t === 'line' && x.cls === 'kl-band-e' && x.p0[1] === mid && x.p1[1] === mid && x.p0[0] <= xt && x.p1[0] >= xt)
            const wash = s.static.some((x) => x.t === 'rect' && x.cls === 'kl-band' && x.x < xt && x.x + x.w > xt && x.y === mid - KL_ROW / 2 + 6)
            if (Math.min(xt - ua, ub - xt) - 1 < CAP_CLEAR) {
              expect([bracket, wash], `${day} at ${w}: Ra's ${(ub - ua).toFixed(2)} px interval about his inset tick`).toEqual([true, false])
              brackets.push(`${day} at ${w} ${(ub - ua).toFixed(2)}`)
            }
          }
        }
      }
    // each of the review's four: 6.39 px at 1061 on the three days, 8.86 px at 901 on 13 August
    expect(brackets).toEqual(['1990-02-13 at 1061 6.39', '1990-06-30 at 1061 6.39', '1990-08-13 at 1061 6.39', '1990-08-13 at 901 8.86'])
  })

  it('review b2 of the S11 green-up: every Margin text stands 8 px or more after the plot’s end, at every width (no tick at 30° touches `may change`)', () => {
    for (const [name, m] of [
      ['1980 at U 3 h', uWide()],
      ['ref', layered(charts.ref)],
      ['tie', layered(charts.tie)],
      ['ref, Devanagari numerals', karakaModel(charts.ref, klLabels(display({ numerals: 'devanagari' }), labelModeOf(display({ numerals: 'devanagari' }))), layers(charts.ref, display({ numerals: 'devanagari' })))],
      ['unknown (Held)', layered(charts.unknown)],
    ] as const)
      for (const w of ALL_W) {
        const s = scene(m, w)
        const f = geometry(m, box(m, w)).cols.f
        const cells = s.text.filter((t) => /^p:d:\d+$/.test(t.id))
        expect(cells.length, `${name} at ${w}`).toBeGreaterThan(0)
        for (const t of cells) expect(t.box.x0, `${name} at ${w}: “${t.text}”`).toBeGreaterThanOrEqual(f.x0 + f.P + 8 - 1e-9)
      }
    // the review's case: `may change` on the 1980 chart's flagged rows
    expect(scene(uWide(), 901).text.filter((t) => /^p:d:\d+$/.test(t.id) && t.text === 'may change').length).toBeGreaterThan(0)
  })

  it('JA2: each ±U band spans its interval within 0.01° × P/30 (a wash and caps from 6 px with each cap 4 px or more from the tick’s stroke, else a bracket from 2.5 px, none under it)', () => {
    for (const u of [300, 3600, 6000]) {
      const m = layered(charts.ref, display(), u)
      const s = scene(m)
      const f = geometry(m, box(m, 1061)).cols.f
      const tol = (0.01 * f.P) / 30
      const rng = ranges(charts.ref, u)
      let wash = 0
      let bracket = 0
      for (const r of m.rows) {
        if (!r.planet) continue
        const xt = rulerX(f, r.advancement!)
        for (const [lo, hi] of rng.byPlanet[r.planet]!.intervals) {
          const w = rulerX(f, hi) - rulerX(f, lo)
          const top = KL_HEAD_ + 28 * r.i
          const rect = s.static.find((x) => x.t === 'rect' && x.cls === 'kl-band' && x.data?.p === r.planet && x.y === top + 6)
          const clear = Math.min(Math.abs(rulerX(f, lo) - xt), Math.abs(rulerX(f, hi) - xt)) - 1 >= CAP_CLEAR
          if (w >= CAP_MIN && clear) {
            wash++
            expect(rect && rect.t === 'rect' && Math.abs(rect.x - rulerX(f, lo)) <= tol && Math.abs(rect.x + rect.w - rulerX(f, hi)) <= tol, `${r.planet} at ±${u}`).toBe(true)
          } else expect(rect, `${r.planet} at ±${u}`).toBeUndefined()
          if (w >= BAND_MIN && !(w >= CAP_MIN && clear)) bracket++
        }
      }
      expect(s.counts.bands ?? 0).toBe(wash)
      expect(s.counts.brackets ?? 0).toBe(bracket)
      expect(auditScene(s).problems, `±${u}`).toEqual([])
    }
  })

  it('JA3: the Other schemes cells are the engine’s alternates, `—` where the graha holds no role there; heads in the companion’s wording', () => {
    for (const k of ['ref', 'sevenNoPitri', 'sevenMatruPutraSame'] as const) {
      const c = charts[k]
      const m = layered(c)
      const s = scene(m)
      const alts = c.karakas.alternates!
      expect(alts.map((a) => a.scheme)).toEqual((['eight', 'sevenNoPitri', 'sevenMatruPutraSame'] as const).filter((x) => x !== c.karakas.scheme))
      alts.forEach((a, i) => {
        expect(s.text.find((t) => t.id === `p:hx${i}`)?.text).toBe({ eight: 'with Ra', sevenNoPitri: 'no PiK', sevenMatruPutraSame: 'MK/PK' }[a.scheme])
        for (const r of m.rows) {
          const cell = s.text.find((t) => t.id === `p:x${i}:${r.i}`)!
          const want = r.planet ? (a.assignments.find((x) => x.planet === r.planet)?.karaka ?? '—') : '—'
          expect(cell.text, `${k} ${a.scheme} ${r.karaka}`).toBe(want)
        }
      })
    }
    // none under an unknown time (the engine gives no alternates there)
    expect(layered(charts.unknown).alternates).toBeNull()
  })

  it('JA4: each rank’s holders and change times equal JA4’s stretches, and its caution washes span lo–hi within 0.01° × P/30', () => {
    const m = layered(charts.unknown)
    expect(m.checks.map((x) => [x.text.startsWith(CHECK_DAY), x.ok])).toEqual([[true, true]])
    for (const w of WIDE) {
      const s = scene(m, w)
      const g = geometry(m, box(m, w))
      const f = g.cols.f
      const tol = (0.01 * f.P) / 30
      const fd = frameOf(s, 'kl-day')
      expect([fd.t0, fd.t1]).toEqual([ja4.window.start, ja4.window.end])
      expect(m.rows.map((r) => r.karaka)).toEqual(ja4.ranks.map((x) => x.karaka))
      for (const rk of ja4.ranks) {
        const r = m.rows.find((x) => x.karaka === rk.karaka)!
        // the runs of holders, in turn: the stretches grouped by their interval
        const grouped: { start: number; who: string[] }[] = []
        for (const st of rk.stretches) {
          const last = grouped[grouped.length - 1]
          if (last && last.start === st.start) last.who.push(st.planet ?? '-')
          else grouped.push({ start: st.start, who: [st.planet ?? '-'] })
        }
        const runs = grouped.map((x) => x.who.join('/'))
        if (runs.length === 1 && !runs[0]!.includes('/')) {
          expect(r.planet, rk.karaka).toBe(runs[0])
          expect(s.text.find((t) => t.id === `p:g:${r.planet}` && t.data?.row === r.i)?.text).toBe(r.planet)
          expect(s.text.find((t) => t.id === `p:d:${r.i}`)?.text).toBe('all day')
        } else {
          expect(r.planet, rk.karaka).toBeNull()
          expect(s.text.find((t) => t.id === `p:gh0:${r.i}`)?.data?.holders, rk.karaka).toBe(runs.join(' '))
          expect(s.text.find((t) => t.id === `p:d:${r.i}`)).toMatchObject({ text: `${runs.length - 1} change${runs.length === 2 ? '' : 's'}`, cls: 'kl-dl kl-cau' })
        }
        // a change mark at each change of holder on the row's day line, within 1 s, keyed by its run; those that would
        // meet one mark with its count (review 2), titled to the second
        const starts = grouped.map((x) => x.start).slice(1)
        const ds = diamonds(s).filter((d) => d.data?.k === rk.karaka)
        const evs = ds.flatMap((d) => markEvents(fd, d))
        expect(evs.map((e) => e.key), rk.karaka).toEqual(starts.map((_, i) => `${rk.karaka}:${i + 1}`))
        evs.forEach((e, i) => expect(Math.abs(e.jd - starts[i]!) * 86400, rk.karaka).toBeLessThanOrEqual(1))
        for (const d of ds) expect(d.title, rk.karaka).toMatch(new RegExp(`^${rk.karaka}(, \\d+ changes)?: .+ at \\d\\d:\\d\\d:\\d\\d\\.$`))
        // holders in turn stand in the Varies mark (review 2), from the first code to the last text, broken at each arrow
        // as the table's and the card's underline is (review b2 of the S11 green-up): one piece per holder, its `tie`
        // and, after the last one drawn, its `+n`
        if (runs.length > 1) {
          const y = s.text.find((t) => t.id === `p:gh0:${r.i}`)!.y + 3
          const at = (id: string): Box | undefined => s.text.find((t) => t.id === `${id}:${r.i}`)?.box
          const last = Math.max(...s.text.filter((t) => t.data?.row === r.i && /^p:gh(\d+|\+):/.test(t.id)).map((t) => t.box.x1))
          const drawn = s.text.filter((t) => new RegExp(`^p:gh\\d+:${r.i}$`).test(t.id)).length
          const pieces = Array.from({ length: drawn }, (_, i) => [at(`p:gh${i}`)!.x0, Math.max(at(`p:gh${i}`)!.x1, at(`p:ght${i}`)?.x1 ?? -Infinity, i === drawn - 1 ? (at('p:gh+')?.x1 ?? -Infinity) : -Infinity)])
          const rule = s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-vyr' && x.p0[1] === y && x.p0[0] < last)
          expect(pieces[0]![0], rk.karaka).toBe(g.cols.gx)
          expect(rule.map((x) => [x.p0[0], x.p1[0]]), rk.karaka).toEqual(pieces)
          // no piece runs under an arrow
          const arrows = s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-arw' && Math.abs(x.pieces[0]![0]![1] - (KL_HEAD_ + 28 * r.i + 14)) < 1e-9)
          expect(arrows, rk.karaka).toHaveLength(drawn - 1)
          for (const a of arrows) for (const [x0, x1] of pieces) expect(a.pieces[0]![0]![0] >= x1! || a.pieces[0]![1]![0] <= x0!, rk.karaka).toBe(true)
        }
        // the washes cover lo–hi of the rank, each pixel once, the ends capped
        const lo = Math.min(...rk.stretches.map((x) => x.advancement!.lo))
        const hi = Math.max(...rk.stretches.map((x) => x.advancement!.hi))
        const top = KL_HEAD_ + 28 * r.i
        const washes = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-band' && x.data?.k === rk.karaka)
        // every rank of this day is CAP_MIN wide or more on the plot, so washed (a narrower one is a bracket, below)
        expect(rulerX(f, hi) - rulerX(f, lo), rk.karaka).toBeGreaterThanOrEqual(CAP_MIN)
        expect(washes.length, rk.karaka).toBeGreaterThan(0)
        expect(Math.abs(Math.min(...washes.map((x) => x.x)) - rulerX(f, lo)), rk.karaka).toBeLessThanOrEqual(tol)
        expect(Math.abs(Math.max(...washes.map((x) => x.x + x.w)) - rulerX(f, hi)), rk.karaka).toBeLessThanOrEqual(tol)
        // one wash per connected stretch of the union, keyed by the rank: no two abut or stand under 1 px apart, so no
        // seam stands between holders (review 3 of the JA layers: a wash per holder's stretch met its neighbour at
        // fractional x, a lighter seam; review b2r2 of the S11 green-up: two 1.9e-7 px apart passed a strict order)
        const sorted = [...washes].sort((a, b) => a.x - b.x)
        for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.x - (sorted[i - 1]!.x + sorted[i - 1]!.w), rk.karaka).toBeGreaterThanOrEqual(DAY_WASH_GAP_MIN_PX)
        for (const x of washes) expect(x.data, rk.karaka).toEqual({ k: rk.karaka })
        const caps = s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-band-e' && x.p0[1] === top + 6)
        expect(caps.some((x) => Math.abs(x.p0[0] - rulerX(f, lo)) <= tol), rk.karaka).toBe(true)
        expect(caps.some((x) => Math.abs(x.p0[0] - rulerX(f, hi)) <= tol), rk.karaka).toBe(true)
        // the Advanced cell: the rank's range, truncated to the minute
        if (!g.cols.narrow) expect(s.text.find((t) => t.id === `p:a:${r.i}`)?.text, rk.karaka).toBe(karakaDayRangeOf(lo, hi))
      }
      expect(auditScene(s).problems, `JA4 at ${w}`).toEqual([])
    }
  })

  it('review 2 of the S11 wave 4: a rank’s day range under 6 px is the ±U bracket’s form (a line at the row’s middle, 4 px caps at its ends), under 2.5 px one full-height cap; 6 px or more a wash with full-height caps (1 March and 19 January 1986, Chennai, time unknown, at 1061 and 901)', () => {
    const dayModelOf = (c: ChartResult): KlModel => karakaModel(c, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: karakaDay({ input: c.input, settings: c.settings }) }, clock: clockOf(c, display()) })
    const mar = dayModelOf(unknownOn(1986, 3, 1))
    const jan = dayModelOf(unknownOn(1986, 1, 19))
    const forms: string[] = []
    for (const [name, m, k] of [
      ['1986-03-01', mar, 'GK'],
      ['1986-03-01', mar, 'DK'],
      ['1986-01-19', jan, 'PK'],
    ] as const)
      for (const w of [1061, 901]) {
        const s = scene(m, w)
        const f = geometry(m, box(m, w)).cols.f
        const r = m.rows.find((x) => x.karaka === k)!
        const rk = r.day!
        const [xa, xb] = [rulerX(f, rk.lo!), rulerX(f, rk.hi!)]
        const top = KL_HEAD_ + KL_ROW * r.i
        const mid = top + KL_ROW / 2
        const at = `${name} ${k} (${r.planet}) at ${w}, ${(xb - xa).toFixed(2)} px`
        const marks = s.static.filter((x) => x.data?.k === k && (x.cls === 'kl-band' || x.cls === 'kl-band-e'))
        const washes = marks.filter((x) => x.t === 'rect')
        const lines = marks.filter((x): x is Line => x.t === 'line')
        const across = lines.filter((x) => x.p0[1] === x.p1[1])
        const caps = lines.filter((x) => x.p0[0] === x.p1[0])
        // each cap frame-tagged with the end it stands for, so T-ANG reads it
        const capAt = (x: number, y0: number, y1: number, v: number): boolean => caps.some((c) => c.p0[0] === x && Math.min(c.p0[1], c.p1[1]) === y0 && Math.max(c.p0[1], c.p1[1]) === y1 && !!c.frame && 'v' in c.frame && c.frame.v === v)
        if (xb - xa >= CAP_MIN) {
          expect([washes.length > 0, across.length, caps.length], at).toEqual([true, 0, 2])
          expect([capAt(xa, top + 6, top + 22, rk.lo!), capAt(xb, top + 6, top + 22, rk.hi!)], at).toEqual([true, true])
          forms.push(`${name} ${k} ${w} wash`)
        } else if (xb - xa >= BAND_MIN) {
          expect([washes.length, caps.length], at).toEqual([0, 2])
          expect(across.length, at).toBeGreaterThan(0)
          for (const x of across) expect(x.p0[1], at).toBe(mid)
          expect([Math.min(...across.map((x) => x.p0[0])), Math.max(...across.map((x) => x.p1[0]))], at).toEqual([xa, xb])
          expect([capAt(xa, mid - 2, mid + 2, rk.lo!), capAt(xb, mid - 2, mid + 2, rk.hi!)], at).toEqual([true, true])
          forms.push(`${name} ${k} ${w} bracket`)
        } else {
          expect([washes.length, across.length, caps.length], at).toEqual([0, 0, 1])
          expect(capAt(xa, top + 6, top + 22, rk.lo!), at).toBe(true)
          forms.push(`${name} ${k} ${w} cap`)
        }
        expect(auditScene(s).problems, at).toEqual([])
      }
    // Ju 8°16′–8°31′ (5.1 and 3.8 px; the review's `||`), Me 4°17′–5°12′, Sa 13°13′–13°18′ (1.9 and 1.4 px)
    expect(forms).toEqual(['1986-03-01 GK 1061 bracket', '1986-03-01 GK 901 bracket', '1986-03-01 DK 1061 wash', '1986-03-01 DK 901 wash', '1986-01-19 PK 1061 cap', '1986-01-19 PK 901 cap'])
  })

  it('review b2r2 of the S11 green-up: a rank’s day ranges under 1 px apart on the plot make one wash (no seam); 2 px apart, two washes 1 px or more apart', () => {
    // a rank of two holders in turn, its two ranges set to meet: the second's low end 1e-6° and 1′ past the first's high
    // end (both under 1 px at the app's widths), then 2 px past it
    const rk = ja4.ranks.find((x) => x.stretches.length === 2 && x.stretches[0]!.start !== x.stretches[1]!.start && x.stretches.every((st) => st.planet !== null && st.advancement !== null))
    expect(rk, 'a rank of two holders in turn').toBeDefined()
    const [a, b] = rk!.stretches
    const bandsAt = (delta: number, w: number): Extract<Mark, { t: 'rect' }>[] => {
      const day: KarakaDay = { ...ja4, ranks: ja4.ranks.map((x) => (x !== rk ? x : { ...x, stretches: [{ ...a!, advancement: { lo: 10, hi: 12 } }, { ...b!, advancement: { lo: 12 + delta, hi: 14 } }] })) }
      const m = karakaModel(charts.unknown, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: day }, clock: clockOf(charts.unknown, display()) })
      return scene(m, w)
        .static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-band' && x.data?.k === rk!.karaka)
        .sort((p, q) => p.x - q.x)
    }
    for (const w of WIDE) {
      const f = geometry(layered(charts.unknown), box(layered(charts.unknown), w)).cols.f
      for (const delta of [1e-6, 1 / 60]) {
        expect((delta * f.P) / 30, `at ${w}: ${delta}° under 1 px`).toBeLessThan(DAY_WASH_GAP_MIN_PX)
        const one = bandsAt(delta, w)
        expect(one.map((x) => [x.x, x.x + x.w]), `at ${w}: ${delta}° apart`).toEqual([[rulerX(f, 10), rulerX(f, 14)]])
      }
      const two = bandsAt((2 * 30) / f.P, w)
      expect(two, `at ${w}: 2 px apart`).toHaveLength(2)
      expect(two[1]!.x - (two[0]!.x + two[0]!.w), `at ${w}: 2 px apart`).toBeCloseTo(2, 9)
    }
  })

  it('review b2r2 of the S11 green-up and reviews 1 and 2 of the S11 wave 3: the Kārakāṃśa card’s day marks each fact that varies, each mark speaking `varies`, its `D9` and ` · ` outside every mark; its head tagged only where a kāraka fact varies, its title true of every mark under it (W8, W14, W16)', async () => {
    type El = ReturnType<typeof createElement>
    const { Jaimini } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Jaimini' + '.tsx')) as { Jaimini: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    // the 1987 chart (its AK and its sign both change), 1986-01-14 (the AK changes, its sign holds), 1986-03-01 (the AK
    // holds, its sign changes) and 1986-01-03 (review 2: Jupiter AK all day in D9 Le, the head tagged all the same)
    for (const [c, day, want] of [
      [charts.unknown, ja4, { grahas: true, signs: true }],
      [unknownOn(1986, 1, 14), null, { grahas: true, signs: false }],
      [unknownOn(1986, 3, 1), null, { grahas: false, signs: true }],
      [unknownOn(1986, 1, 3), null, { grahas: false, signs: false }],
    ] as const) {
      const v = day ?? karakaDay({ input: c.input, settings: c.settings })
      const where = c.input.name
      await ENGINE_CACHE.request(dayRequest({ karakaDay: () => Promise.resolve({ ok: true, value: v }) } as unknown as JyotishApi, 'none', c))
      vi.stubGlobal('window', { devicePixelRatio: 1 })
      let h: string
      try {
        h = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Jaimini, { chart: c }) }))
      } finally {
        vi.unstubAllGlobals()
      }
      const i = h.indexOf('<dd class="kk"')
      const dd = h.slice(i, h.indexOf('</dd>', i) + 5)
      const d = dayOf(v)
      const groups = karakamshaGroups(d)
      expect(karakamshaVaries(d), where).toEqual(want)
      // the drawn texts (screen-reader words left out), each with whether a mark holds it
      const runs = markedTexts(dd).filter((x) => !x.in.includes('sr-text') && !x.in.includes('visually-hidden') && x.text.trim())
      const seps = runs.filter((x) => x.text.trim() === '·')
      const d9s = runs.filter((x) => x.text.trim() === 'D9')
      expect([seps.length, d9s.length], where).toEqual([groups.length - 1, groups.filter((gp) => gp.signs.length > 0).length])
      for (const x of [...seps, ...d9s]) expect(x.vy, `${where}: “${x.text}” outside every mark`).toBe(false)
      // each graha code marked where the grahas vary, each sign where the signs do; a tie's `tie` with the grahas
      const codes = runs.filter((x) => x.in.includes('gab'))
      const signs = runs.filter((x) => x.kk !== null && x.kk !== 'tie')
      const ties = runs.filter((x) => x.kk === 'tie')
      expect(codes.length, where).toBe(groups.reduce((n, gp) => n + gp.planets.length, 0))
      expect(signs.length, where).toBe(groups.reduce((n, gp) => n + gp.signs.length, 0))
      for (const x of codes) expect(x.vy, `${where}: the code “${x.text}”`).toBe(want.grahas)
      for (const x of signs) expect(x.vy, `${where}: the sign “${x.text}”`).toBe(want.signs)
      for (const x of ties) expect(x.vy, `${where}: \`tie\``).toBe(want.grahas)
      // one mark per fact that varies (a tie's `tie` in its grahas' mark), each a child of the dd, titled as a marked
      // value, holding drawn text and saying `varies` once (review 2: the dd said it once for all its marks, after the
      // signs whichever fact varied; and a tie's item drew an empty titled mark where the signs vary)
      const [before, ...marks] = dd.split('<span class="vy"')
      expect(marks.length, where).toBe(groups.reduce((n, gp) => n + (want.grahas ? 1 : 0) + (want.signs && gp.signs.length ? 1 : 0), 0))
      expect(before, `${where}: no \`varies\` outside a mark`).not.toContain(VARIES_SR)
      for (const mk of marks) {
        // each from its start to the next: its title, its drawn text, then its one `varies` (marks do not nest)
        expect(/^ title="([^"]*)"/.exec(mk)?.[1], where).toContain(KARAKA_DAY_TITLE)
        expect(mk.split(VARIES_SR).length - 1, `${where}: one \`varies\` in a mark`).toBe(1)
        expect(mk.slice(mk.indexOf('>') + 1, mk.indexOf(VARIES_SR)).replace(/<[^>]*>/g, '').trim(), `${where}: a mark holds drawn text`).not.toBe('')
      }
      expect(dd.includes(KARAKA_DAY_TITLE), where).toBe(want.grahas || want.signs)
      // heard: each item's signs after ` in navāṃśa `, set off by `;` from the grahas' own `varies` (review 1 of the S11
      // wave 4: `Sa, varies with birth time in navāṃśa Cp` said that Sa varies within the sign)
      const heard = heardText(dd)
      const withSigns = groups.filter((gp) => gp.signs.length > 0).length
      expect((heard.match(/ in navāṃśa /g) ?? []).length, `${where}: “${heard}”`).toBe(withSigns)
      expect(heard, where).not.toMatch(/varies with birth time in navāṃśa/)
      expect((heard.match(/varies with birth time; in navāṃśa /g) ?? []).length, `${where}: “${heard}”`).toBe(want.grahas ? withSigns : 0)
      // the head: tagged where the AK or the kārakāṃśa varies over the day (review 2: the tag stood on a steady day),
      // its title the kāraka lines' meaning, and the D9 chart's where that chart marks a value
      const k = h.indexOf('<section class="panel jm-kk"')
      const head = h.slice(k, h.indexOf('</header>', k))
      const tag = /<span class="tag varies" title="([^"]*)">/.exec(head)
      const d9 = chartTokenSet(c, 'D9', 'lagna', DEFAULT_DISPLAY_SETTINGS)
      const d9Marked = d9 !== null && (d9.lagnaVaries || d9.tokens.some((t) => t.varies))
      expect(d9Marked, `${where}: the D9 chart marks a value`).toBe(true)
      expect(tag?.[1] ?? null, where).toBe(want.grahas || want.signs ? karakamshaTag(KARAKAMSHA_DAY_MARKED, d9Marked) : null)
    }
  })

  it('review 1 of the JA layers: a role vacant at the noon working instant (a tie) reads its holders over the day on the Cara kāraka table, as the ladder’s row', async () => {
    // an unknown birth time whose noon (LMT at 168.2929° E) falls inside the Mo–Ra tie under whole seconds of arc
    const input = { ...states.unknownTime!.input, name: 'noon tie', timeMode: 'fixedOffset', fixedOffsetMinutes: 12 * 60 - 2809.698 / 60, offsetChoice: null } as ChartInput
    const c = computeChart(input, mergeCalcSettings({ jaimini: { karaka: { tiePrecision: 'arcsecond' } } }))
    expect(c.unknownTime).toBeDefined()
    expect(karakaRows(c.karakas).find((r) => r.karaka === 'BK')?.vacant).toBeTruthy()
    const day = karakaDay({ input: c.input, settings: c.settings })
    const m = karakaModel(c, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: day }, clock: clockOf(c, display()) })
    const holders = (k: string): string => (m.rows.find((r) => r.karaka === k)!.day!.runs.map((x) => x.planets.join('/') || '-').join(' '))
    expect(holders('BK')).toBe('Mo - Ra')
    // the table, with JA4 in the kit's cache under the view's key (tab `none`: a view with no tab id)
    const req = dayRequest({ karakaDay: () => Promise.resolve({ ok: true, value: day }) } as unknown as JyotishApi, 'none', c)
    await ENGINE_CACHE.request(req)
    type El = ReturnType<typeof createElement>
    const { Jaimini } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Jaimini' + '.tsx')) as { Jaimini: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    vi.stubGlobal('window', { devicePixelRatio: 1 })
    let h: string
    try {
      h = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Jaimini, { chart: c }) }))
    } finally {
      vi.unstubAllGlobals()
    }
    const i = h.indexOf('<section class="panel jm-k"')
    const rows = h
      .slice(i, h.indexOf('</section>', i))
      .split('<tr')
      .filter((r) => r.includes('<th scope="row"'))
    const cell = (k: string): string => {
      const r = rows.find((x) => x.includes(`data-k="${k}"`))!
      return r.slice(r.indexOf('</th>'), r.indexOf('</td>'))
    }
    // BK: Mo, vacant, then Ra, in the Varies mark, never the noon `vacant after a tie` as a known value
    expect(cell('BK')).toContain(`data-holders="${holders('BK')}"`)
    expect(cell('BK')).not.toContain('class="vacant"')
    // every role of the scheme as the ladder's row
    for (const r of m.rows.filter((x) => x.day)) {
      const got = cell(r.karaka)
      if (r.planet) expect(got, r.karaka).toContain(`data-graha="${r.planet}"`)
      else expect(got, r.karaka).toContain(`data-holders="${holders(r.karaka)}"`)
    }
  })

  it('T-STATE (R-K): with JA4 landed no text, title, name or spoken line holds a working-instant value, and none reads undetermined', () => {
    for (const d of [display(), display({ script: 'hi' }), display({ numerals: 'devanagari' })]) {
      const m = layered(charts.unknown, d)
      for (const w of ALL_W) {
        const s = scene(m, w)
        expect(noonFindings(allWordsOf(m, s), charts.unknown), `at ${w}`).toEqual([])
        expect(texts(s)).not.toContain('undetermined')
      }
    }
  })

  it('JA4: the Margin column is headed `Held` (its cells count the changes of hands), and the day axis reads 0 h and 24 h with no-break spaces', () => {
    const m = layered(charts.unknown)
    for (const w of WIDE) {
      const s = scene(m, w)
      expect(s.text.find((t) => t.id === 'p:hd')?.text, `${w}`).toBe('Held')
      expect(['p:tla0', 'p:tla1'].map((id) => s.text.find((t) => t.id === id)?.text), `${w}`).toEqual(['0\u00a0h', '24\u00a0h'])
    }
  })

  it('review 3 of the JA layers: no two change targets overlap once grown to 24 px; marks whose targets would share one that tells all their events', () => {
    let shared = 0
    for (const k of ['ref', 'golden', 'sevenNoPitri', 'sevenMatruPutraSame', 'aktie', 'tie', 'tieFull', 'unknown'] as const) {
      const m = layered(charts[k])
      for (const w of WIDE) {
        const s = scene(m, w)
        const ds = diamonds(s)
        const evs = s.hit.filter((h) => h.data?.ev !== undefined)
        // every event drawn is told by exactly one target, keyed by its first event, its title telling each once
        const drawn = ds.flatMap((d) => String(d.data?.ids ?? d.data?.id).split(' '))
        const told = evs.flatMap((h) => String(h.data!.ev).split(' '))
        expect([...told].sort(), `${k} at ${w}`).toEqual([...drawn].sort())
        for (const h of evs) {
          const ids = String(h.data!.ev).split(' ')
          expect(h.key, `${k} at ${w}`).toBe(`ev:${ids[0]!}`)
          expect(h.label.slice(h.label.indexOf(': ') + 2).split('; '), `${k} at ${w}: ${h.label}`).toHaveLength(ids.length)
          // the pointer's words are the target's own title (`titleHit`), the kit's `<title>` child: none passed by
          // hitProps survives the kit's (IK's wave-4 run: every change target under the pointer told ""); its name is
          // the same events spoken (review 1 of the S11 wave 4)
          expect(h.title?.slice(h.title.indexOf(': ') + 2).split('; '), `${k} at ${w}: ${h.title}`).toHaveLength(ids.length)
          expect(h.label.slice(0, h.label.indexOf(': ')), `${k} at ${w}: ${h.key}`).toBe(h.title?.slice(0, h.title.indexOf(': ')))
          expect([h.box.x1 - h.box.x0, h.box.y1 - h.box.y0].every((d) => d >= 24 - 1e-9), `${k} at ${w}: ${h.key}`).toBe(true)
          const marks = ds.filter((d) => ids.includes(String(d.data?.id)))
          if (marks.length > 1) shared++
          // a target of one mark has the mark's title
          else expect(h.title, `${k} at ${w}: ${h.key}`).toBe(marks[0]!.title)
        }
        for (let i = 0; i < evs.length; i++)
          for (let j = i + 1; j < evs.length; j++) {
            const [a, b] = [evs[i]!.box, evs[j]!.box]
            expect(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${k} at ${w}: ${evs[i]!.key} and ${evs[j]!.key} overlap`).toBe(true)
          }
      }
    }
    // the unknown-time chart's AmK and DK diamonds stand 8 px apart at 1061 (review 3): their marks share a target
    expect(shared).toBeGreaterThan(0)
  })

  it('review 1 of the S11 wave 4: a change target is named in words (no ° ′ ″, × or −; its figures in the display’s numerals), each name on a line its own, a sign change by the moves across the target’s boundary alone; its title written', () => {
    const c1980 = computeChart({ ...ref, name: '1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 } } as ChartInput, mergeCalcSettings({}))
    for (const [k, c] of [
      ['ref', charts.ref],
      ['tie', charts.tie],
      ['tieFull', charts.tieFull],
      ['golden', charts.golden],
      ['1980', c1980],
      ['unknown', charts.unknown],
    ] as const)
      for (const numerals of ['latin', 'devanagari'] as const) {
        const m = layered(c, display({ numerals }))
        for (const w of WIDE) {
          const at = `${k} ${numerals} at ${w}`
          const evs = scene(m, w).hit.filter((h) => h.data?.ev !== undefined)
          expect(evs.length, at).toBeGreaterThan(0)
          for (const h of evs) {
            expect(h.label, `${at}: ${h.label}`).not.toMatch(/[°′″×−→]/)
            if (numerals === 'devanagari') expect(h.label, `${at}: ${h.label}`).not.toMatch(/[0-9]/)
            // the title the pointer shows keeps the written words: on JA1's lines the signed offset or `at the birth`
            expect(h.title, `${at}: ${h.key}`).toMatch(m.unknown ? / at / : /[+−]|under |at the birth/)
          }
          // no two targets of one line share a name (review: the 1980 chart's sign change named seven targets alike)
          const byLine = new Map<string, string[]>()
          for (const h of evs) {
            const line = String(h.data!.ev).split(' ')[0]!.split(/[@:]/)[0]!
            byLine.set(line, [...(byLine.get(line) ?? []), h.label])
          }
          for (const [line, names] of byLine) expect(new Set(names).size, `${at}: line ${line}`).toBe(names.length)
          expect(new Set(evs.map((h) => h.label)).size, `${at}: every target's name its own`).toBe(evs.length)
        }
      }
    // the 1980 chart's sign change 1 h 37 min 20 s before the birth: each boundary it crosses has a target naming the
    // moves across that boundary alone
    const m = layered(c1980)
    const wrap = stability(c1980).events.find((e) => e.kind === 'wrap' && Math.floor(-e.atMs / 1000) === 5840)!
    const crosses = (mv: { fromRank: number; toRank: number }, b: number): boolean => Math.min(mv.fromRank, mv.toRank) <= b && b < Math.max(mv.fromRank, mv.toRank)
    const bounds = [...new Set(wrap.moves.flatMap((mv) => m.names.map((_, b) => b).filter((b) => crosses(mv, b))))].sort((a, b) => a - b)
    expect(bounds.length).toBeGreaterThan(1)
    const s = scene(m)
    for (const b of bounds) {
      const h = s.hit.find((x) => String(x.data?.ev ?? '').split(' ').includes(`${b}@${wrap.atMs}`))!
      const item = h.label.slice(h.label.indexOf(': ') + 2).split('; ').find((x) => x.startsWith('a sign change moves '))!
      expect(h.label.startsWith(`${m.names[b]} and ${m.names[b + 1]}`), h.label).toBe(true)
      expect(item, `boundary ${b}`).toBe(`a sign change moves ${wrap.moves.filter((mv) => crosses(mv, b)).map((mv) => `${mv.graha} from ${m.names[mv.fromRank]} to ${m.names[mv.toRank]}`).join(', ')} 1 hour 37 minutes 20 seconds before the birth`)
    }
  })

  it('T-A11Y: the spoken list with the JA layers: every figure in the display numerals, the conclusion held back at steps 1–4, JA3’s schemes in the companion’s words', () => {
    for (const k of ['ref', 'golden', 'tieFull', 'sevenNoPitri', 'unknown'] as const)
      for (const numerals of ['latin', 'devanagari'] as const) {
        const m = layered(charts[k], display({ script: 'hi', numerals }))
        const layers = layerWords(m, true) ? 1 : 0
        for (let step = 0; step <= 5; step++) {
          if (step > 0 && !m.derivable) continue
          const left = leftOutSpoken(m, geometry(m, box(m, KL_MIN_W)), step, measure)
          const lines = spokenLines(m, step, left)
          const where = `${k} ${numerals} step ${step}`
          // review 2 of the S11 wave 3: what was left out, spoken (never ° ′ ″, ×, − or an arrow, IN-karaka §5)
          for (const line of lines) expect(line, `${where}: ${line}`).not.toMatch(/[°′″×−→]/)
          // review 3 of the JA layers: the spoken window read `plus or minus 2 hours` beside `plus or minus ५ minutes`
          if (numerals === 'devanagari') for (const line of lines) expect(line.replace(/\bD9\b/g, ''), `${where}: ${line}`).not.toMatch(/[0-9]/)
          // review S11-lane r1: the list said the kārakāṃśa and the checks before Show how derived them
          const held = step > 0 && step < DERIVE_STEPS
          expect(lines, where).toHaveLength(m.rows.length + layers + (step === DERIVE_STEPS ? 4 : 3) + (left.length ? 1 : 0))
          expect(lines.some((x) => x.startsWith('D9 sign of the AK')), where).toBe(!held)
          expect(lines.filter((x) => x === `the kārakāṃśa and the checks come at step ${m.labels.num('5')}`), where).toHaveLength(held ? 1 : 0)
          if (held) expect(lines, where).not.toContain(m.checks.map((c) => c.text).join(', '))
          // the note's live region says the note as the list does, the step's line or the layers', then what was left
          // out (review 1 of the S11 wave 4: it said the written note, `0–30° each`, `30° − d`)
          const said = noteSpoken(m, step, left)
          expect(said, where).toBe([step > 0 ? lines.find((x) => x.startsWith('Show how, step'))! : layerWords(m, true), ...(left.length ? [lines[lines.length - 1]!] : [])].filter(Boolean).join('. '))
          expect(said, where).not.toMatch(/[°′″×−→]/)
        }
      }
    // JA3 (review 3 of the JA layers): the spoken list names each other scheme as the companion does (its tags'
    // `kārakas`, its `seven-kāraka scheme has no Pitṛkāraka`), a row's name in Latin letters keeps `role`
    const ref = layered(charts.ref)
    const ak = ref.rows[0]!
    expect(rowSpoken(ref, ak, 'line')).toContain(`, ${ref.alternates![0]!.byPlanet[ak.planet!]} in the seven-kāraka scheme with no Pitṛkāraka`)
    expect(rowSpoken(ref, ak, 'line')).toContain('in the seven-kāraka scheme with Mātṛ and Putra one kāraka')
    expect(rowSpoken(ref, ak)).toContain('in the seven-role scheme with no PiK')
    expect(rowSpoken(ref, ref.rows.find((r) => r.planet === 'Ra')!, 'line')).toContain('no kāraka in the seven-kāraka scheme with no Pitṛkāraka')
    const seven = layered(charts.sevenNoPitri)
    expect(rowSpoken(seven, seven.rows[0]!, 'line')).toMatch(/, [A-Za-z]+ in the eight-kāraka scheme/)
    for (const m of [ref, seven]) for (const line of spokenLines(m, 0)) expect(line).not.toMatch(/\brole\b/)
    expect(KARAKA_VACANT_NO_PITRI).toContain('the seven-kāraka scheme has no Pitṛkāraka')
  })

  it('T-A11Y: the day ladder writes no U+2192: its arrows are the shared icon path, `then` in its words', () => {
    const m = layered(charts.unknown)
    const s = scene(m)
    const words = [...texts(s), ...s.text.map((t) => t.title ?? ''), ...s.hit.map((h) => h.label), ...spokenLines(m, 0)].join('\n')
    expect(words).not.toContain('→')
    const moving = m.rows.filter((r) => r.day && !r.planet)
    expect(s.static.filter((x) => x.cls === 'kl-arw').length).toBeGreaterThanOrEqual(moving.length)
    for (const r of moving) expect(rowSpoken(m, r)).toMatch(/held by \w+(?: and \w+)* until [^,]+, then /)
    // a row that changes hands names no single graha: its target is not a graha's
    for (const r of moving) expect(s.hit.find((h) => h.key === `r${r.i}`)?.data?.p).toBe('')
  })

  it('review 2 of the JA layers: a run in turn under a minute is told to the second, and a tie for the AK is its own item (`Mo/Sa tie`)', () => {
    // the noon-tie chart: BK vacant for 2 s across 12:00, the AK tied for 2 s inside 14:34, PK tied for 19 s across 19:37
    const input = { ...states.unknownTime!.input, name: 'noon tie', timeMode: 'fixedOffset', fixedOffsetMinutes: 12 * 60 - 2809.698 / 60, offsetChoice: null } as ChartInput
    const c = computeChart(input, mergeCalcSettings({ jaimini: { karaka: { tiePrecision: 'arcsecond' } } }))
    const clock = clockOf(c, display())
    const m = karakaModel(c, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: karakaDay({ input: c.input, settings: c.settings }) }, clock })
    const rank = (k: string): NonNullable<KlModel['rows'][number]['day']> => m.rows.find((r) => r.karaka === k)!.day!
    expect(holdersWords(clock, rank('BK'))).toBe('held by Mo until 11:59:58, then no graha until 12:00:00, then Ra')
    // a tied run is said `tied`, as the kārakāṃśa's `tied as AK` (review 3 of the JA layers: one form)
    expect(holdersWords(clock, rank('AK'))).toBe('held by Sa until 14:34:42, then Mo and Sa tied until 14:34:44, then Mo')
    expect(holdersWords(clock, rank('PK'))).toBe('held by Ju until 19:36:48, then Ju and Ve tied until 19:37:07, then Ve')
    // the kārakāṃśa: the tie its own item, said `tied as AK`, never `Mo tie` and `Sa tie`
    const d = m.day.s === 'done' ? m.day.v : null
    expect(karakamshaDayWords(clock, d!)).toBe('D9 sign of the AK over the birth day: Sa Cp until 14:34:42, then Mo and Sa tied as AK until 14:34:44, then Mo Cp until 19:33:37, then Mo Aq')
    for (const w of WIDE) {
      const s = scene(m, w)
      expect(s.text.filter((t) => /^p:kk-(g|t)\d+$/.test(t.id)).map((t) => t.text), `at ${w}`).toEqual(['Sa', 'Mo/Sa', 'tie', 'Mo'])
      expect(auditScene(s).problems, `at ${w}`).toEqual([])
      // the holders' tied run is followed by `tie` too, in the Varies grey with its codes (review 3): where they fit (a
      // narrower measure than the tests'; at the tests' the column holds `Sa +2`)
      const ak = m.rows.find((r) => r.karaka === 'AK')!
      const narrow = layoutKaraka(m, box(m, w), 0, (t, size, weight) => 0.5 * measure(t, size, weight))
      expect(narrow.text.filter((t) => new RegExp(`^p:gh(t?)\\d+:${ak.i}$`).test(t.id)).map((t) => [t.text, t.cls]), `at ${w}`).toEqual([
        ['Sa', 'kl-vy'],
        ['Mo/Sa', 'kl-vy'],
        ['tie', 'kl-vy kl-tie'],
        ['Mo', 'kl-vy'],
      ])
      expect(s.text.find((t) => t.id === `p:gh0:${ak.i}`)?.cls, `at ${w}`).toBe('kl-vy')
    }
    // a day of runs a minute or longer is told to the minute
    const u = layered(charts.unknown)
    for (const r of u.rows.filter((x) => x.day && x.day.runs.length > 1)) expect(holdersWords(u.clock, r.day!), r.karaka).not.toMatch(/\d\d:\d\d:\d\d/)
  })

  it('review b2 and b2r2 of the S11 green-up and review 1 of the S11 wave 3: the kārakāṃśa row’s Varies rule lies under the facts that vary alone, never under `AK`, `D9`, ` · ` or a fact that holds all day, broken at each arrow, as the card’s', () => {
    const dayModel = (c: ChartResult): KlModel => karakaModel(c, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: karakaDay({ input: c.input, settings: c.settings }) }, clock: clockOf(c, display()) })
    // 1986-01-14: the Sun hands AK to Venus at the Makara saṃkrānti, both in D9 Sg all day; 1986-03-01: Venus is AK all
    // day, in D9 Ta until 14:49 IST and Ge after (review 1 of the S11 wave 3: both rows were marked whole)
    const jan = dayModel(unknownOn(1986, 1, 14))
    const mar = dayModel(unknownOn(1986, 3, 1))
    // 1986-01-03: Jupiter is AK all day, in D9 Le all day: nothing in the row is marked (review 2 of the S11 wave 3)
    const steady = dayModel(unknownOn(1986, 1, 3))
    expect(steady.rows[0]!.planet).toBe('Ju')
    const dayOfModel = (m: KlModel): KlDay => (m.day.s === 'done' ? m.day.v : dayOf(ja4))
    expect(karakamshaGroups(dayOfModel(jan))).toEqual([
      { planets: ['Su'], signs: [8] },
      { planets: ['Ve'], signs: [8] },
    ])
    expect(karakamshaGroups(dayOfModel(mar))).toEqual([{ planets: ['Ve'], signs: [1, 2] }])
    expect(karakamshaGroups(dayOfModel(steady))).toEqual([{ planets: ['Ju'], signs: [4] }])
    expect(karakamshaDayWords(mar.clock, dayOfModel(mar))).toBe('D9 sign of the AK over the birth day: Ve Ta until 14:49, then Ve Ge')
    // the AK row agrees with the kārakāṃśa row: Venus held all day on 1 March, Su then Ve on 14 January
    expect(mar.rows[0]!.planet).toBe('Ve')
    expect(holdersWords(jan.clock, jan.rows[0]!.day!)).toMatch(/^held by Su until \d\d:\d\d, then Ve$/)
    const unknown = layered(charts.unknown)
    expect(karakamshaVaries(dayOfModel(unknown))).toEqual({ grahas: true, signs: true })
    for (const [name, m, want] of [
      ['1987', unknown, { grahas: true, signs: true }],
      ['1986-01-14', jan, { grahas: true, signs: false }],
      ['1986-03-01', mar, { grahas: false, signs: true }],
      ['1986-01-03', steady, { grahas: false, signs: false }],
    ] as const) {
      expect(karakamshaVaries(dayOfModel(m)), name).toEqual(want)
      for (const w of ALL_W) {
        const s = scene(m, w)
        const at = `${name} at ${w}`
        const ak = s.text.find((t) => t.id === 'p:kk-k0')!
        // the facts (the grahas, the signs, `tie`), each marked or not by what varies, and the texts that cannot vary
        const grahas = s.text.filter((t) => /^p:kk-g\d+$/.test(t.id))
        const signs = s.text.filter((t) => /^p:kk-s\d+-\d+$/.test(t.id))
        const ties = s.text.filter((t) => /^p:kk-t\d+$/.test(t.id))
        const marked = [...grahas.filter(() => want.grahas), ...ties.filter(() => want.grahas), ...signs.filter(() => want.signs)]
        const plain = [...grahas.filter(() => !want.grahas), ...ties.filter(() => !want.grahas), ...signs.filter(() => !want.signs)]
        const fixed = s.text.filter((t) => /^p:kk-(k0|v\d+|sep\d+)$/.test(t.id))
        expect(fixed.map((t) => t.text).filter((x) => x === 'D9').length, `${at}: a D9`).toBeGreaterThan(0)
        expect(signs.length, `${at}: its signs`).toBeGreaterThan(0)
        for (const t of marked) expect(t.cls.split(' ')[0], `${at}: “${t.text}” in the Varies grey`).toBe('kl-vy')
        for (const t of plain) expect(t.cls.split(' ')[0], `${at}: “${t.text}” in the row’s ink`).toBe(t.id.startsWith('p:kk-t') ? 'kl-h' : 'kl-g')
        const y = ak.y + 3
        const rule = s.static.filter((x): x is Extract<Mark, { t: 'line' }> => x.t === 'line' && x.cls === 'kl-vyr' && x.p0[1] === y).map((x) => [x.p0[0], x.p1[0]] as const)
        const arrows = s.static.filter((x): x is Extract<Mark, { t: 'path' }> => x.t === 'path' && x.cls === 'kl-arw' && Math.abs(x.pieces[0]![0]![1] - (m.rows.length * 28 + KL_HEAD_ + 14)) < 1e-9)
        // one piece per run of marked texts between two breaks: a new piece after each arrow, fixed or plain text
        const breaks = [...arrows.map((a) => a.pieces[0]![0]![0]), ...fixed.map((t) => t.box.x0), ...plain.map((t) => t.box.x0)]
        const runs = new Set(marked.map((t) => breaks.filter((x) => x < t.box.x0).length))
        expect(rule.length, at).toBe(runs.size)
        // the role is not marked (W8): the rule starts at the first marked text, after `AK`
        if (rule.length) {
          expect(rule[0]![0], at).toBeGreaterThanOrEqual(ak.box.x1)
          expect(rule[0]![0], at).toBe(Math.min(...marked.map((t) => t.box.x0)))
        }
        // none under an arrow, a fixed text or a fact that holds all day; every marked text under one
        for (const a of arrows) for (const [x0, x1] of rule) expect(a.pieces[0]![0]![0] >= x1 || a.pieces[0]![1]![0] <= x0, at).toBe(true)
        for (const t of [...fixed, ...plain]) for (const [x0, x1] of rule) expect(t.box.x0 >= x1 - 1e-9 || t.box.x1 <= x0 + 1e-9, `${at}: “${t.text}” (${t.id}) outside the rule`).toBe(true)
        for (const t of marked) expect(rule.some(([x0, x1]) => t.box.x0 >= x0 - 1e-9 && t.box.x1 <= x1 + 1e-9), `${at}: “${t.text}” under the rule`).toBe(true)
        expect(auditScene(s).problems, at).toEqual([])
      }
    }
  })

  it('review 2 of the JA layers: the day note names the roles that hold all day and those that change hands, never the scheme’s vacant PiK', () => {
    const c = computeChart(states.unknownTime!.input, mergeCalcSettings({ jaimini: { karaka: { scheme: 'sevenNoPitri' } } }))
    const m = karakaModel(c, klLabels(display(), labelModeOf(display())), { ...NO_LAYERS, ja4: { s: 'done', v: karakaDay({ input: c.input, settings: c.settings }) }, clock: clockOf(c, display()) })
    expect(layerWords(m)).toBe('BK and MK hold all day; AK, AmK, PK, GK and DK change hands')
    expect(spokenLines(m, 0)).toContain('BK and MK hold all day; AK, AmK, PK, GK and DK change hands')
  })

  it('R-R: the layer columns and the rows stand from the first paint; a pending series is a held area that the landed one fills', () => {
    const pend = { s: 'pending' } as const
    for (const [c, landed, pending] of [
      [charts.ref, layers(charts.ref), { ...layers(charts.ref), ja1: pend, ja2: pend }],
      [charts.unknown, layers(charts.unknown), { ...layers(charts.unknown), ja4: pend }],
    ] as const) {
      const a = karakaModel(c, klLabels(display(), labelModeOf(display())), pending)
      const b = karakaModel(c, klLabels(display(), labelModeOf(display())), landed)
      for (const w of WIDE) {
        expect(geometry(a, box(a, w)), `${c.input.name} at ${w}`).toEqual(geometry(b, box(b, w)))
        const sa = scene(a, w)
        const sb = scene(b, w)
        // every text the pending layout draws stands where the landed one draws it (the heads, the kāraka codes)
        const at = new Map(sb.text.map((t) => [t.id, t]))
        for (const t of sa.text.filter((x) => /^p:(h|k:)/.test(x.id))) expect([at.get(t.id)?.x, at.get(t.id)?.y], t.id).toEqual([t.x, t.y])
        const held = pendingAreas(a, geometry(a, box(a, w)))
        expect(held.map((p) => p.label)).toEqual(c.unknownTime ? [DAY_LABEL] : [CHANGES_LABEL, RANGES_LABEL])
        expect(pendingAreas(b, geometry(b, box(b, w)))).toEqual([])
        // nothing of a pending series is drawn: no diamond, band, holder or day line
        expect(sa.static.filter((x) => /kl-(ev|band|tl|uz|t0)\b/.test(x.cls))).toEqual([])
        expect(auditScene(sa).problems).toEqual([])
      }
      expect(layerWords(a)).toBe(c.unknownTime ? `${DAY_LABEL}: computing` : `${CHANGES_LABEL}: computing · ${RANGES_LABEL}: computing`)
      expect(spokenLines(a, 0)).toContain(layerWords(a, true))
    }
    // a failed series is absent and said so; the base drawing stands (the unknown time's §7 rendering)
    const failed = karakaModel(charts.unknown, klLabels(display(), labelModeOf(display())), { ...layers(charts.unknown), ja4: { s: 'failed' } })
    expect(layerWords(failed)).toBe(`${DAY_LABEL} could not be computed`)
    expect(texts(scene(failed))).toContain('undetermined')
  })

  it('T-FAIL: "holders tile the day" fails closed on a rank whose holders leave a gap, and on ranks that are not the scheme’s', () => {
    const m = layered(charts.unknown)
    const d = dayOf(ja4)
    expect(dayCheck(d, m.rows, m.names).ok).toBe(true)
    const ak = d.ranks.get('AK')!
    const gap = { ...d, ranks: new Map([...d.ranks, ['AK', { ...ak, runs: ak.runs.slice(1) }]]) }
    expect(dayCheck(gap, m.rows, m.names)).toMatchObject({ ok: false })
    expect(dayCheck(gap, m.rows, m.names).text).toMatch(new RegExp(`^${CHECK_DAY}: `))
    expect(dayCheck(gap, m.rows, m.names).withheldText).toContain("AK's holders do not tile the day")
    const short = { ...d, ranks: new Map([...d.ranks].slice(0, -1)) }
    expect(dayCheck(short, m.rows, m.names).ok).toBe(false)
  })

  /** The reference place and time (Chennai, 04:52 IST) on a day of 1990. */
  const at1990 = (month: number, day: number): ChartResult => computeChart({ ...ref, name: `1990-${month}-${day} 04:52`, dateTime: { ...ref.dateTime, year: 1990, month, day } }, mergeCalcSettings({}))
  const joinParts = (parts: readonly { text: string }[]): string => parts.map((x) => x.text).join('')

  /** Rāhu's construction labels drawn, `30° − d` first. */
  const consOf = (s: Scene): SceneText[] => s.text.filter((t) => t.id === 'p:rr' || t.id === 'p:rd')
  const raCircle = (s: Scene): Extract<Mark, { t: 'circle' }> => s.static.find((x): x is Extract<Mark, { t: 'circle' }> => x.t === 'circle' && x.cls === 'kl-ra')!
  /** The note as the card builds it at a step, with what the drawing left out (its rungs joined, and its full words). */
  const noteOf = (m: KlModel, w: number, step = 0): { rungs: string[]; full: string } => {
    const g = geometry(m, box(m, w))
    const n = cardNote(m, step, { codes: leftOut(m, g, step, measure), marked: leftOut(m, g, step, measure, MARKED) })
    return { rungs: n.rungs.map(joinParts), full: n.full }
  }

  it('SCOPE C21 (review 2 of the S11 wave 3): Rāhu’s construction labels stand inside his span, else beyond his own mark, d beyond the circle and `30° − d` beyond the tick', () => {
    // 11 and 23 June 1990 (Ra PK, d 16°12′37″; Ra PiK, d 15°34′28″): the span between his circle and his tick holds
    // neither label at 1440 or 1280 (review 1 found both dropped with no word; review 2 found them named as not drawn
    // for want of room, with the row empty beyond the span); 20 and 31 May (review 1: d alone, both) likewise
    for (const [name, m] of [
      ['1990-05-20', layered(at1990(5, 20))],
      ['1990-05-31', layered(at1990(5, 31))],
      ['1990-06-11', layered(at1990(6, 11))],
      ['1990-06-23', layered(at1990(6, 23))],
    ] as const) {
      const ra = m.rows.find((r) => r.planet === 'Ra')!
      expect(ra.advancement, name).not.toBeNull()
      for (const w of WIDE) {
        const at = `${name} at ${w}`
        const s = scene(m, w)
        const c = raCircle(s)
        const xt = tickOf(s, 'Ra').p0[0]
        const [rr, rd] = consOf(s)
        expect([rr?.text, rd?.text], at).toEqual(['30° − d', `d ${m.labels.adv(m.rahuD!, ra.tie)}`])
        // each inside the span, or beyond its own mark: never past the other mark
        const [c0, c1] = [Math.min(c.cx, xt), Math.max(c.cx, xt)]
        const inSpan = (t: SceneText): boolean => t.box.x0 >= c0 && t.box.x1 <= c1
        const beyond = (t: SceneText, x: number, other: number): boolean => (x < other ? t.box.x1 <= x : t.box.x0 >= x)
        expect(inSpan(rd!) || beyond(rd!, c.cx - Math.sign(xt - c.cx) * (c.r + 3), xt), `${at}: d`).toBe(true)
        expect(inSpan(rr!) || beyond(rr!, xt - Math.sign(c.cx - xt) * 4, c.cx), `${at}: 30° − d`).toBe(true)
        expect(leftOut(m, geometry(m, box(m, w)), 0, measure), at).toEqual([])
        expect(auditScene(s).problems, at).toEqual([])
      }
      expect(consOf(scene(m, 901)).some((t) => t.box.x1 < Math.min(raCircle(scene(m, 901)).cx, tickOf(scene(m, 901), 'Ra').p0[0]) || t.box.x0 > Math.max(raCircle(scene(m, 901)).cx, tickOf(scene(m, 901), 'Ra').p0[0])), `${name} at 1280: a label beyond the span`).toBe(true)
    }
  })

  it('IN-karaka §2 (review 2 of the S11 wave 3, the fix’s run): an inset in Rāhu’s span sets a label past it only where neither its own end nor beyond its own mark holds it', () => {
    // 13 February 1990 04:52 (Ra MK, d 22°27′48″): the Ra–Me inset stands in his span beside his tick; set past it,
    // `30° − d` stood 128 px from the tick and, at 1280, 6 px from the circle, and read as the circle's
    const feb = layered(at1990(2, 13))
    const golden = layered(charts.golden)
    for (const w of WIDE) {
      const at = `13 February 1990 at ${w}`
      const s = scene(feb, w)
      const c = raCircle(s)
      const xt = tickOf(s, 'Ra').p0[0]
      const insets = s.static.filter((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')
      expect(insets, at).toHaveLength(1)
      const mag = insets[0]!
      expect(xt < mag.x && mag.x + mag.w < c.cx, `${at}: the inset in his span, the circle right of the tick`).toBe(true)
      const [rr, rd] = consOf(s)
      expect([rr?.text, rd?.text], at).toEqual(['30° − d', 'd 22°27′48″'])
      // `30° − d` beyond his tick, 3 px clear of it; d beside the circle, at its own end of the span past the inset (at
      // 1440) or beyond the circle (at 1280, where the span past the inset is narrower than d)
      expect(rr!.box.x1, `${at}: 30° − d beyond the tick`).toBeCloseTo(xt - 1 - 3, 6)
      const dIn = Math.abs(rd!.box.x1 - (c.cx - c.r - 3)) < 1e-6 && rd!.box.x0 >= mag.x + mag.w + 4 - 1e-9
      const dOut = Math.abs(rd!.box.x0 - (c.cx + c.r + 3)) < 1e-6
      expect(dIn || dOut, `${at}: d beside the circle`).toBe(true)
      expect(dIn, `${at}: d inside the span`).toBe(w > 1000)
      expect(leftOut(feb, geometry(feb, box(feb, w)), 0, measure), at).toEqual([])
      expect(auditScene(s).problems, at).toEqual([])
    }
    // the golden chart: his tick at 29°11′58″ leaves no room beyond it on the plot, so `30° − d` stands past the inset
    for (const w of WIDE) {
      const at = `the golden chart at ${w}`
      const s = scene(golden, w)
      const c = raCircle(s)
      const xt = tickOf(s, 'Ra').p0[0]
      const mag = s.static.find((x): x is Extract<Mark, { t: 'rect' }> => x.t === 'rect' && x.cls === 'kl-mag')!
      const [rr, rd] = consOf(s)
      expect([rr?.text, rd?.text], at).toEqual(['30° − d', 'd 0°48′02″'])
      const f = geometry(golden, box(golden, w)).cols.f
      expect(xt + 1 + 3 + (rr!.box.x1 - rr!.box.x0), `${at}: no room beyond the tick on the plot`).toBeGreaterThan(f.x0 + f.P)
      expect(c.cx < rr!.box.x0 && rr!.box.x1 + 4 <= mag.x + 1e-9 && mag.x + mag.w < xt, `${at}: 30° − d in his span, before the inset`).toBe(true)
      expect(rd!.box.x0, `${at}: d at the circle`).toBeCloseTo(c.cx + c.r + 3, 6)
      expect(auditScene(s).problems, at).toEqual([])
    }
  })

  it('SCOPE C21, C64 (reviews 1 and 2 of the S11 wave 3): a Rāhu label with no room is named in the note, written, in the spoken list, spoken, and in the construction’s titles, never dropped silently', () => {
    // 30 June 1990 04:52: the Mo–Ra inset over his row stands beyond his tick at 1440 and beyond his circle at 1280, so
    // `30° − d`, then d, has room neither in his span nor beyond its mark
    const m = layered(at1990(6, 30))
    const d = m.labels.adv(m.rahuD!, false)
    expect(d).toBe('15°12′12″')
    const convention = 'Each figure is truncated as computed: Ra’s advancement is 30° − d at full precision, then truncated, so it and d as written sum to 30° or to 1″ less.'
    for (const [w, drawn, words, spoken] of [
      [1061, `d ${d}`, '30° − d of Ra', '30 degrees less d of Ra'],
      [901, '30° − d', `d ${d} of Ra`, 'd 15 degrees 12 minutes 12 seconds of Ra'],
    ] as const) {
      const at = `30 June 1990 at ${w}`
      const s = scene(m, w)
      const g = geometry(m, box(m, w))
      expect(s.static.filter((x) => x.cls === 'kl-mag'), at).toHaveLength(1)
      expect(consOf(s).map((t) => t.text), at).toEqual([drawn])
      expect(leftOut(m, g, 0, measure), at).toEqual([words])
      expect(leftOutSpoken(m, g, 0, measure), at).toEqual([spoken])
      // the note: the layers' words with the left-out words first, then the count, and `+1` last, alone; its title whole
      const note = noteOf(m, w)
      expect(note.rungs[0], at).toBe(`${layerWords(m)} · Not drawn for want of room: ${words}`)
      expect(note.rungs, at).toContain(`${layerWords(m)} · 1 not drawn for want of room`)
      expect(note.rungs.at(-1), at).toBe('+1')
      expect(note.full, at).toBe(`${layerWords(m)} · Not drawn for want of room: ${words}`)
      // the spoken list (and so Copy as text) says it spoken in its last line (§5; review 2: `d 16°12′37″ of Ra; 30° − d
      // of Ra` stood there), and still states d in Rāhu's row
      const lines = spokenLines(m, 0, leftOutSpoken(m, g, 0, measure))
      expect(lines.at(-1), at).toBe(`Not drawn for want of room: ${spoken}`)
      for (const x of lines) expect(x, at).not.toMatch(/[°′″×−→]/)
      expect(lines.find((x) => x.startsWith(`${m.rows.find((r) => r.planet === 'Ra')!.karaka},`)), at).toContain('30 degrees less its')
      // the circle carries d to the second; his span (7 px at 1440, 5 px at 1280) draws no line
      expect(raCircle(s).title, at).toBe(`d is ${d}, Ra’s degree in its sign. ${convention}`)
      expect(s.static.some((x) => x.cls === 'kl-cons'), at).toBe(false)
      // `30° − d` drawn without d says d to the second first, as d is written nowhere in the drawing (review 2)
      expect(consOf(s)[0]!.title, at).toBe(drawn === '30° − d' ? `d is ${d}, not drawn for want of room. ${convention}` : convention)
      expect(auditScene(s).problems, at).toEqual([])
    }
    // at the least width, the span and the room beyond the circle hold neither form of d on 18 January 1990: the note
    // names it at rest and at Show how step 4, which lays out his construction in his participant's row
    const jan18 = layered(at1990(1, 18))
    const d18 = `d ${jan18.labels.adv(jan18.rahuD!, false)} of Ra`
    expect(d18).toBe('d 23°50′28″ of Ra')
    for (const step of [0, 4]) {
      const s = layoutKaraka(jan18, box(jan18, KL_MIN_W), step, measure)
      expect(consOf(s).map((t) => t.text), `step ${step}`).toEqual(['30° − d'])
      expect(leftOut(jan18, geometry(jan18, box(jan18, KL_MIN_W)), step, measure), `step ${step}`).toEqual([d18])
      expect(noteOf(jan18, KL_MIN_W, step).full, `step ${step}`).toMatch(new RegExp(` · Not drawn for want of room: ${d18}$`))
      // the circle and the line carry d to the second; the line names what was left out, written
      const circle = raCircle(s)
      expect(circle.title, `step ${step}`).toBe(`d is 23°50′28″, Ra’s degree in its sign. ${convention}`)
      expect(s.static.find((x) => x.cls === 'kl-cons')?.title, `step ${step}`).toBe(`${circle.title!} Not drawn for want of room: ${d18}.`)
      expect(consOf(s)[0]!.title, `step ${step}`).toBe(`d is 23°50′28″, not drawn for want of room. ${convention}`)
      expect(auditScene(s).problems, `step ${step}`).toEqual([])
    }
    // in the Devanagari mode the note at rest names Rāhu by his name, tagged, and the figures in the display's numerals
    const hi = layered(at1990(1, 18), display({ script: 'hi', numerals: 'devanagari' }))
    const gh = geometry(hi, box(hi, KL_MIN_W))
    const first = cardNote(hi, 0, { codes: leftOut(hi, gh, 0, measure), marked: leftOut(hi, gh, 0, measure, MARKED) }).rungs[0]!
    expect(first.filter((x) => x.lang === 'sa-Deva').map((x) => x.text)).toContain(hi.labels.name('Ra'))
    expect(joinParts(first)).not.toMatch(/[0-9]/)
  })

  it('review 2 of the S11 wave 3: at a Show how step the note names every graha by its code, the caption’s and the left-out ones alike, as its title does', () => {
    // under the Devanagari labels, step 4 read `Ra moves backwards …` and `d 16°12′37″ of राहु` in one rung
    for (const numerals of ['latin', 'devanagari'] as const) {
      const hi = layered(at1990(1, 18), display({ script: 'hi', numerals }))
      for (const step of [1, 2, 3, 4]) {
        const at = `${numerals} step ${step}`
        const note = noteOf(hi, KL_MIN_W, step)
        const g = geometry(hi, box(hi, KL_MIN_W))
        const left = leftOut(hi, g, step, measure)
        expect(note.rungs.length, at).toBeGreaterThan(0)
        for (const r of note.rungs) expect(r, at).not.toMatch(/[ऀ-ॣ॰-ॿ]/)
        if (step === 4) {
          expect(left, at).toEqual([`d ${hi.labels.adv(hi.rahuD!, false)} of Ra`])
          expect(note.rungs[0], at).toContain(` · Not drawn for want of room: ${left[0]!}`)
          expect(note.full, at).toContain(left[0]!)
          expect(note.full, at).toContain('Ra moves backwards')
        }
      }
    }
  })

  it('SCOPE C86: no rung of the note sets `+N` after a figure, and a Show how rung that ends in one keeps `N not drawn` before `+N` alone', () => {
    // 18 January 1990 at the least width leaves d out at rest and at step 4; each rung read by the kit's `+N` guard as one
    // drawn run (the text before the count is its own run's words); a step rung (`Show how · 4 of 5`) ends in a figure
    const one = (text: string) => ({ text, first: { x0: 0, y0: 0, x1: 1, y1: 1 }, last: { x0: 0, y0: 0, x1: 1, y1: 1 }, size: 11 })
    let steps = 0
    for (const numerals of ['latin', 'devanagari'] as const) {
      const m = layered(at1990(1, 18), display({ numerals }))
      for (const step of [0, 1, 2, 3, 4, 5]) {
        const at = `${numerals} step ${step}`
        const { rungs } = noteOf(m, KL_MIN_W, step)
        const left = leftOut(m, geometry(m, box(m, KL_MIN_W)), step, measure)
        for (const r of rungs) expect(plusAfterFigure([one(r)]), `${at}: “${r}”`).toEqual([])
        if (left.length === 0) continue
        const n = m.labels.num(String(left.length))
        // the compact `+N` stands alone last, whatever else gives way (C64)
        expect(rungs[rungs.length - 1], at).toBe(`+${n}`)
        if (step === 0) continue
        steps++
        const bare = `Show how · ${m.labels.num(`${step} of 5`)}`
        expect(rungs, at).toContain(`${bare} · ${n} not drawn`)
        expect(rungs, at).not.toContain(`${bare} · +${n}`)
      }
    }
    expect(steps).toBeGreaterThan(0)
    // the guard reads the old rung as an addend (its negative control)
    expect(plusAfterFigure([one('Show how · 4 of 5 · +1')])).toHaveLength(1)
  })

  it('review 2 of the S11 wave 3: over the days of 1990 at 1440 and 1280, a Rāhu label is left out only where a magnifier inset over his row takes its room', () => {
    let lost = 0
    for (let day = 0; day < 365; day++) {
      const dt = new Date(Date.UTC(1990, 0, 1) + day * 86_400_000)
      const c = at1990(dt.getUTCMonth() + 1, dt.getUTCDate())
      const m = layered(c)
      for (const w of [1061, 901])
        for (const step of [0, 4]) {
          const at = `${dt.toISOString().slice(0, 10)} at ${w}, step ${step}`
          const s = layoutKaraka(m, box(m, w), step, measure)
          const missing = ['p:rd', 'p:rr'].filter((id) => !s.text.some((t) => t.id === id))
          expect(leftOut(m, geometry(m, box(m, w)), step, measure).filter((x) => x.endsWith(' of Ra')), at).toHaveLength(missing.length)
          if (!missing.length) continue
          lost += 1
          // an inset stands over his row; without JA1's flags (no inset) both labels stand
          const c0 = raCircle(s)
          expect(s.static.some((x) => x.t === 'rect' && x.cls === 'kl-mag' && x.y <= c0.cy && c0.cy <= x.y + x.h), at).toBe(true)
          const bare = karakaModel(c, klLabels(display(), labelModeOf(display())), { ...layers(c), ja1: NO_LAYERS.ja1 })
          const sb = layoutKaraka(bare, box(bare, w), step, measure)
          expect(sb.static.some((x) => x.cls === 'kl-mag'), at).toBe(false)
          expect(consOf(sb).map((t) => t.id), at).toEqual(['p:rr', 'p:rd'])
        }
    }
    expect(lost, 'the sweep reaches an inset over his row').toBeGreaterThan(0)
  })

  it('SCOPE C21, C64 (reviews 1 and 2 of the S11 wave 3): a magnifier inset the plot has no room for is named in the note, with its pair, its zoom and their gap, written there and spoken in the list', () => {
    // 13 February 1990 04:52 (Ra and Me 0°00′15″ apart, flagged): its inset stands at every wide width (review 2: at
    // 1280 it gave way to Rāhu's labels, which now make room for it); at the least width the plot has none
    const feb13 = layered(at1990(2, 13))
    const fa = feb13.rows.find((x) => x.planet === 'Ra')!
    const fb = feb13.rows[fa.next!]!
    expect(fb.planet).toBe('Me')
    for (const w of WIDE) {
      expect(scene(feb13, w).static.filter((x) => x.cls === 'kl-mag'), `13 Feb 1990 at ${w}`).toHaveLength(1)
      expect(leftOut(feb13, geometry(feb13, box(feb13, w)), 0, measure), `13 Feb 1990 at ${w}`).toEqual([])
    }
    const g = geometry(feb13, box(feb13, KL_MIN_W))
    expect(magZoom(((fa.advancement! - fb.advancement!) * g.cols.f.P) / 30)).toBe(2000)
    expect(marginOf(feb13.labels, fa.advancement!, fb.advancement!).text).toBe('0°00′15″')
    expect(layoutKaraka(feb13, box(feb13, KL_MIN_W), 0, measure).static.filter((x) => x.cls === 'kl-mag')).toHaveLength(0)
    const words = 'the ×2000 magnifier of Ra and Me, 0°00′15″ apart'
    const spoken = 'the 2000 times magnifier of Ra and Me, 15 seconds apart'
    expect(leftOut(feb13, g, 0, measure)).toEqual([words])
    expect(leftOutSpoken(feb13, g, 0, measure)).toEqual([spoken])
    expect(spokenLines(feb13, 0, leftOutSpoken(feb13, g, 0, measure)).at(-1)).toBe(`Not drawn for want of room: ${spoken}`)
    expect(noteOf(feb13, KL_MIN_W).rungs[0]).toContain(`Not drawn for want of room: ${words}`)
    // under 1″ apart, the gap's own clause follows `apart`, spoken (the tie chart's AmK pair at 520 and the least width)
    const tf = layered(charts.tieFull)
    for (const w of [520, KL_MIN_W]) {
      const gt = geometry(tf, box(tf, w))
      expect(leftOut(tf, gt, 0, measure), `the tie at ${w}`).toEqual([expect.stringMatching(/^the ×\d+ magnifier of Ra and Mo, under 1″ apart$/)])
      expect(leftOutSpoken(tf, gt, 0, measure), `the tie at ${w}`).toEqual([expect.stringMatching(/^the \d+ times magnifier of Ra and Mo, under 1 second apart, the same to the whole second$/)])
    }
    // the golden chart's and the tie chart's insets stand at every wide width: nothing is left out of their magnifiers
    for (const [name, m] of [
      ['golden', layered(charts.golden)],
      ['the tie', tf],
    ] as const)
      for (const w of WIDE) expect(leftOut(m, geometry(m, box(m, w)), 0, measure), `${name} at ${w}`).toEqual([])
  })

  it('SCOPE C21: what the note names as left out is what the drawing leaves out, at every width, step and scheme', () => {
    const cases: [string, KlModel][] = [
      ['ref', layered(charts.ref)],
      ['golden', layered(charts.golden)],
      ['tie', layered(charts.tie)],
      ['tie at full precision', layered(charts.tieFull)],
      ['aktie', layered(charts.aktie)],
      ['sevenNoPitri', layered(charts.sevenNoPitri)],
      ['ref U 100 min', layered(charts.ref, display(), 6000)],
      ['1990-02-13', layered(at1990(2, 13))],
      ['1990-05-20', layered(at1990(5, 20))],
      ['1990-05-31', layered(at1990(5, 31))],
      ['1990-06-11', layered(at1990(6, 11))],
      ['1990-06-23', layered(at1990(6, 23))],
      ['unknown', layered(charts.unknown)],
    ]
    let named = 0
    for (const [name, m] of cases)
      for (const w of ALL_W)
        for (const step of [0, 4, 5]) {
          if (step > 0 && !m.derivable) continue
          const at = `${name} at ${w}, step ${step}`
          const s = layoutKaraka(m, box(m, w), step, measure)
          const g = geometry(m, box(m, w))
          const left = leftOut(m, g, step, measure)
          const drawn = s.static.some((x) => x.cls === 'kl-ra')
          const has = (id: string): boolean => s.text.some((t) => t.id === id)
          expect(left.filter((x) => /^d .+ of Ra$/.test(x)).length, `${at}: d`).toBe(drawn && !has('p:rd') ? 1 : 0)
          expect(left.filter((x) => x === '30° − d of Ra').length, `${at}: 30° − d`).toBe(drawn && !has('p:rr') ? 1 : 0)
          // each inset a flagged pair wants (its margin 44 px or less on the plot) is drawn or named
          const flags = m.changes.s === 'done' && m.ranges.s === 'done' && (step === 0 || step === 5) ? [...m.changes.v.flags].filter(([, f]) => f.words === 'may swap') : []
          const wanted = flags.filter(([i]) => {
            const r = m.rows[i]!
            const nx = r.next === null ? null : m.rows[r.next]!
            return !!nx && r.advancement !== null && nx.advancement !== null && magZoom(((r.advancement - nx.advancement) * g.cols.f.P) / 30) !== null
          }).length
          expect((s.counts.magnifiers ?? 0) + left.filter((x) => x.includes(' magnifier of ')).length, `${at}: insets`).toBe(wanted)
          named += left.length
        }
    expect(named, 'the sweep reaches charts that leave labels out').toBeGreaterThan(0)
  })

  it('has no overlap, clip, crossing or small text with every layer landed, at every width and label mode', () => {
    const cases: [string, ChartResult, DisplaySettings, number | undefined][] = []
    for (const k of ['ref', 'sevenMatruPutraSame', 'sevenNoPitri', 'golden', 'tie', 'aktie', 'unknown'] as const) cases.push([k, charts[k], display(), undefined])
    cases.push(['ref U 100 min', charts.ref, display(), 6000])
    cases.push(['ref hi', charts.ref, display({ script: 'hi' }), 6000])
    cases.push(['ref devanagari numerals', charts.ref, display({ numerals: 'devanagari' }), 6000])
    cases.push(['unknown hi', charts.unknown, display({ script: 'hi' }), undefined])
    cases.push(['unknown simple', charts.unknown, display({ nameStyle: 'simple' }), undefined])
    for (const [name, c, d, u] of cases) {
      const m = layered(c, d, u)
      for (const w of ALL_W) {
        const s = layoutKaraka(m, box(m, w), 0, measure)
        expect(auditScene(s).problems, `${name} at ${w}`).toEqual([])
        expect(s.text.every((t) => t.size >= 10)).toBe(true)
        // an IAST word in a layer's text is tagged
        for (const t of s.text) if (/[āīūṛṝḷṃḥṅñṭḍṇśṣ]/i.test(t.text)) expect(t.lang, `${name} ${t.id} ${t.text}`).toBeDefined()
      }
    }
  })
})

/** The rows' top (layout KL_HEAD). */
const KL_HEAD_ = 28
/** A day range as the Advanced cell writes it (model/jaiminiView `karakaDayRange`). */
const karakaDayRangeOf = (lo: number, hi: number): string => {
  const f = { rounding: 'truncate' as const, decimals: 0 as const, numerals: 'latin' as const }
  const a = angleText(lo, f, { unit: 'dm' })
  const b = angleText(hi, f, { unit: 'dm' })
  return a === b ? a : `${a}–${b}`
}
/** Every word a model and its scene put out: texts, titles, hit names and the spoken list. */
const allWordsOf = (m: KlModel, s: Scene): string => [...texts(s), ...s.text.map((t) => t.title ?? ''), ...s.hit.map((h) => h.label), ...spokenLines(m, 0)].join('\n')
