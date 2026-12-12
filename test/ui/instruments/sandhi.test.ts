/**
 * The Sandhi Ladder (T1-06; docs/spec/redesign/IN-sandhi.md; INSTRUMENTS-PORT §6.4 unit tests and S12-A1). Every
 * chart here is the engine's own (computeChart on test/fixtures/instrument-states.json): the reference Chennai chart
 * at ±15 min, the Delhi chart (Settings U, ±5 min) and the Tromsø chart beyond the polar limit, plus the unknown-time
 * chart's day ladder; and, computed here from the same engine, the reference chart at an exact time (U = 0), with a
 * Settings U of 400 s, with a Lagna-seeded Viṃśottarī and at 00:30 (the Moon enters Āśleṣā within ±15 min), Tromsø on
 * two days its vāra has no sunrise, and a Bombay and a Madras birth of 1950 (other clocks). Expected words are the engine's values
 * formatted; no figure here is invented.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { toNumerals } from '@shared/format'
import type { ChartResult, SensitivityResult } from '@shared/types'
import type { Mark } from '../../../src/renderer/src/instruments/kit/scene'
import { auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { timeX, timeXInv } from '../../../src/renderer/src/instruments/kit/frames'
import { boxGap } from '../../../src/renderer/src/model/wheel'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { VARGA_IAST } from '../../../src/renderer/src/model/labels'
import { nakshatraIast, signAbbr, signName, varaLabel } from '../../../src/renderer/src/model/names'
import { candidateId, dashaCandidateState } from '../../../src/renderer/src/model/dashaCandidates'
import { barOf, sandhiData } from '../../../src/renderer/src/instruments/sandhi/data'
import {
  barCells,
  bodyMinH,
  cellText,
  CLOCKS_H,
  dayJunctions,
  dayScene,
  foldOf,
  FOOTER_H,
  naturalH,
  optionTop,
  PIN_TAG_GAP,
  PIN_TAG_WEIGHT,
  placePinTags,
  sandhiBase,
  sandhiGeometry,
  sandhiState,
  timeFrame,
  windowShiftMarks,
  xOf,
  type SandhiGeometry,
} from '../../../src/renderer/src/instruments/sandhi/layout'
import {
  bracketText,
  captionRungs,
  clockCheck,
  dashaChip,
  dayClock,
  dayRows,
  dayRowSpoken,
  defaultLagnas,
  defaultWindowMin,
  keyLine,
  longSpan,
  nearestFlipVarga,
  NO_VARA,
  offsetSec,
  otherClocks,
  otherClocksSpoken,
  polarNote,
  probeText,
  rowSegments,
  rowSpoken,
  segmentAt,
  segmentTitle,
  slotCheck,
  tilingCheck,
  uncertaintyCheck,
  uRuleTag,
  uTag,
  valueAt,
  varaBasisOf,
  varaShort,
  windowWords,
  WINDOW_PRESETS_MIN,
  type DayNames,
  type OtherClock,
  type SandhiNames,
  type WindowMin,
} from '../../../src/renderer/src/instruments/sandhi/model'

const NAMES: SandhiNames = {
  sign: (v) => signName(v, 'iast'),
  signShort: (v) => signAbbr(v, 'en'),
  nakshatra: (v) => nakshatraIast(v),
  pada: (v) => `${nakshatraIast(Math.floor(v / 4))} ${(v % 4) + 1}`,
  padaShort: (v) => String((v % 4) + 1),
  vara: (v) => varaLabel(v, 'iast'),
  varaShort: (v) => varaShort(v, 'iast'),
  varga: (v) => VARGA_IAST[v].iast,
  clock: {},
  num: (s) => s,
}

const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: unknown }>
type ChartKey = 'ref' | 'c2' | 'polar' | 'unknown' | 'exact' | 'u400' | 'lagnaSeed' | 'seedChange' | 'noVaraAfter' | 'noVaraBefore' | 'midnightSun' | 'bombay' | 'madras'
const charts: Record<ChartKey, ChartResult> = {} as never
const TROMSO = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: null, tz: 'Europe/Oslo', countryCode: 'NO', admin1: 'Troms' }
const MUMBAI = { name: 'Mumbai', lat: 19.07283, lon: 72.88261, elevation: 8, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Maharashtra' }
const at = (place: object, year: number, month: number, day: number, hour: number, minute: number) => ({ name: 'S12', dateTime: { year, month, day, hour, minute, second: 0 }, place, timeMode: 'zone', offsetChoice: null, timeAccuracyMin: 15 })

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const s = mergeCalcSettings({})
  const ref = states.reference!.input as object
  charts.ref = computeChart({ ...ref, timeAccuracyMin: 15 } as never, s)
  charts.c2 = computeChart(states.secondChart!.input as never, s)
  charts.polar = computeChart(states.polar!.input as never, s)
  charts.unknown = computeChart(states.unknownTime!.input as never, s)
  // U = 0: an exact time
  charts.exact = computeChart({ ...ref, timeAccuracyMin: 0 } as never, s)
  // U from Settings, 400 s (the chart records none)
  charts.u400 = computeChart(ref as never, mergeCalcSettings({ core: { birthTimeUncertaintySec: 400 } } as never))
  // the Viṃśottarī seeded from the Lagna
  charts.lagnaSeed = computeChart({ ...ref, timeAccuracyMin: 15 } as never, mergeCalcSettings({ dasha: { vimshottari: { seed: 'lagna' } } } as never))
  // 00:30 the same day: the Moon enters Āśleṣā at 00:23:50, within ±15 min
  charts.seedChange = computeChart({ ...ref, dateTime: { year: 1987, month: 8, day: 23, hour: 0, minute: 30, second: 0 }, timeAccuracyMin: 15 } as never, s)
  // Tromsø: the last sunrise before the polar night is followed by none (a vāra change to null at 11:10:51), and the
  // midnight sun's end gives the first sunrise again (a change from null at 01:18:00)
  charts.noVaraAfter = computeChart(at(TROMSO, 1995, 11, 24, 11, 0) as never, s)
  charts.noVaraBefore = computeChart(at(TROMSO, 1995, 7, 23, 1, 25) as never, s)
  // Tromsø at midsummer: no Lagna rows, a Moon bracket more than an hour wide
  charts.midnightSun = computeChart(at(TROMSO, 1995, 6, 21, 5, 20) as never, s)
  // Bombay, 1950: the zone reads IST, and the birth may have been read from Bombay time, LMT and the rest
  charts.bombay = computeChart(at(MUMBAI, 1950, 3, 10, 10, 30) as never, s)
  // Madras, the same morning: Madras time and the city's mean time are 3.16 s apart
  charts.madras = computeChart(at({ ...(ref as { place: object }).place }, 1950, 3, 10, 10, 30) as never, s)
})

const sens = (c: ChartResult): SensitivityResult => c.sensitivity!
const s0 = (k: keyof typeof charts): SensitivityResult => sens(charts[k])

/**
 * The body sizes the ladder meets in the Overview: plot widths 828 (1440) and 668 (1280); the default rows' whole stack
 * (230: the slots yield it at 1440 × 900 and 1280 × 900, IN-sandhi §2), a taller body, and a scrolling one.
 */
const BODIES: readonly [number, number][] = [
  [1068, 230],
  [908, 230],
  [908, 266],
  [908, 166],
]

/** The drawing data of a chart as the card builds it: the engine's polar words, its sunrise, its other clocks. */
function dataOf(c: ChartResult, windowMin: WindowMin, expanded = false, names: SandhiNames = NAMES) {
  return sandhiData({ s: sens(c), jdUt: c.time.jdUt, names, windowMin, expanded, axisCaption: 'Times IST UTC+05:30', polar: polarNote(c.warnings), varaBasis: varaBasisOf(c), clocks: otherClocks(c.time) })
}

function build(c: ChartResult, windowMin: WindowMin, w: number, h: number, expanded = false) {
  const d = dataOf(c, windowMin, expanded)
  const g = sandhiGeometry(w, h, d.rows, d.bar !== null, d.clocks.length > 0)
  const base = sandhiBase(d, g, measure)
  return { d, g, base }
}

/** The day ladder's names: IAST, the seed lords by key, a seed picked where `picked` says so. */
const dayNames = (num: (s: string) => string = (x) => x, picked: DayNames['pickedAt'] = () => null): DayNames => ({ sign: (v) => signName(v, 'iast'), nakshatra: (v) => nakshatraIast(v), seedLord: (_s, l) => l, num, pickedAt: picked })

describe('Sandhi Ladder: the F4 frame', () => {
  it('x(ms) = x₀ + P·(ms + W)/(2W) at P = 826 and 666 for every window, and every x reads back within 1 s', () => {
    for (const P of [826, 666])
      for (const W of WINDOW_PRESETS_MIN) {
        const g = { x0: 200, P }
        const tf = timeFrame(g, 2447030.473605839, W)
        for (const ms of [-W * 60000, -153392, 0, 24906, W * 60000 - 1]) {
          const x = xOf(g, W, ms)
          expect(x).toBeCloseTo(200 + (P * (ms + W * 60000)) / (2 * W * 60000), 9)
          expect(Math.abs(timeX(tf, 2447030.473605839 + ms / 86400000) - x)).toBeLessThan(1e-3)
          expect(Math.abs(timeXInv(tf, x) - (2447030.473605839 + ms / 86400000)) * 86400).toBeLessThan(1)
        }
      }
  })

  it('the default window is the smallest preset over U', () => {
    expect(defaultWindowMin(0)).toBe(5)
    expect(defaultWindowMin(300)).toBe(15)
    expect(defaultWindowMin(900)).toBe(30)
    expect(defaultWindowMin(3600)).toBe(120)
    expect(defaultWindowMin(7200)).toBe(120)
  })
})

describe('Sandhi Ladder: rows and segments from the engine', () => {
  it('each row has changes + 1 listed stretches inside ±W, a value spans [change_i, change_i+1), and the stretches tile [−W, W)', () => {
    for (const k of ['ref', 'c2'] as const)
      for (const W of WINDOW_PRESETS_MIN) {
        const { d, g } = build(charts[k], W, 1068, 230, true)
        for (const r of d.rows) {
          if (!r.fact) continue
          // every flip is a boundary between two stretches; any other boundary is the edge of what is listed, [−U, U + 1)
          const bounds = r.segments.slice(1).map((s) => s.from)
          const uMs = s0(k).uncertaintySec * 1000
          for (const f of r.flips) expect(bounds, `${k} ±${W} ${r.id}`).toContain(f)
          for (const b of bounds) if (!r.flips.includes(b)) expect([-uMs, uMs + 1], `${k} ±${W} ${r.id} at ${b}`).toContain(b)
          // the value at +U is known: the stretch holding +U is listed whenever U lies inside the window (a capped row
          // is known over its birth segment only)
          if (uMs < W * 60000 && r.fact.changes !== null) expect(r.segments.find((s) => s.from <= uMs && uMs < s.to)?.listed, `${k} ±${W} ${r.id} at +U`).toBe(true)
          // a row listed across the whole window has changes + 1 stretches
          if (r.segments.every((s) => s.listed)) expect(r.segments.length).toBe(r.flips.length + 1)
          const inside = (r.fact.changes ?? []).filter((c) => c.atMs > -W * 60000 && c.atMs < W * 60000)
          for (const c of inside) {
            const before = r.segments.find((s) => s.to === c.atMs)
            const after = r.segments.find((s) => s.from === c.atMs)
            expect(before?.value).toBe(c.from)
            expect(after?.value).toBe(c.to)
          }
          const widths = r.segments.reduce((a, s) => a + (xOf(g, W, s.to) - xOf(g, W, s.from)), 0)
          expect(Math.abs(widths - g.P)).toBeLessThanOrEqual(0.5)
        }
        expect(tilingCheck(sens(charts[k]), d.rows, W).ok).toBe(true)
      }
  })

  it('the bar statuses are the engine statuses, in chart varga order', () => {
    const s = sens(charts.ref)
    const bar = barOf(s)!
    expect(bar.map((c) => c.varga)).toEqual(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'])
    for (const c of bar) expect(c.status).toBe(s.facts.find((f) => f.fact === 'lagna' && f.varga === c.varga)!.status)
    expect(barOf(sens(charts.polar))).toBeNull()
  })

  it('a capped cell (changes = null) counts >16', () => {
    const s = sens(charts.ref)
    const capped: SensitivityResult = { ...s, facts: s.facts.map((f) => (f.fact === 'lagna' && f.varga === 'D60' ? { ...f, changes: null } : f)) }
    const cell = barOf(capped)!.find((c) => c.varga === 'D60')!
    expect(cell.count).toBeNull()
    expect(cellText(cell, 37.75, measure)).toContain('>16')
    expect(cellText(cell, 80, measure)).toBe('D60 >16 <2U')
    const row = rowSegments(capped.facts.find((f) => f.varga === 'D60')!, 900000, 1800000)
    expect(row.filter((x) => x.listed)).toHaveLength(1)
  })

  it('a cell too narrow for its key and count says the count alone, in the display numerals; the key keeps its Latin digits', () => {
    const cell = { varga: 'D60', status: 'unstable' as const, count: 11 }
    expect(cellText(cell, 60, measure)).toBe('D60 11')
    expect(cellText(cell, 20, measure)).toBe('11')
    const deva = (s: string): string => s.replace(/[0-9]/g, (x) => String.fromCharCode(0x966 + Number(x)))
    expect(cellText(cell, 20, measure, deva)).toBe('११')
    expect(cellText(cell, 60, measure, deva)).toBe('D60 ११')
    expect(cellText({ ...cell, count: null }, 20, measure, deva)).toBe('>१६')
  })

  it('beyond the polar limit the bracket is the Moon rows′: its ends come from the rāśi, nakṣatra and pāda, never the vāra', () => {
    // the Tromsø chart has no sunrise that day (no vāra): give it the reference chart's vāra, its edges a second either
    // side of t₀, nearer than any Moon row's, so a bracket that read the vāra would end there
    const polar = sens(charts.polar)
    const vara = sens(charts.ref).facts.find((f) => f.fact === 'vara')!
    const s: SensitivityResult = { ...polar, facts: [...polar.facts.filter((f) => f.fact !== 'vara'), { ...vara, prevMs: -1000, nextMs: 1000, changes: [] }] }
    const d = sandhiData({ s, jdUt: charts.polar.time.jdUt, names: NAMES, windowMin: 30, expanded: false, axisCaption: 'Times CET UTC+01:00', polar: polarNote(charts.polar.warnings), varaBasis: varaBasisOf(charts.polar), clocks: [] })
    const moon = d.rows.filter((r) => r.group === 'moon' && r.fact)
    expect(moon.map((r) => r.id)).toEqual(['moonSign', 'moonNakshatra', 'moonPada'])
    expect(d.rows.find((r) => r.id === 'vara')?.fact?.prevMs).toBe(-1000)
    expect(d.bracket!.scope).toBe('Moon rows')
    expect(moon.map((r) => r.key)).toContain(d.bracket!.loKey)
    expect(moon.map((r) => r.key)).toContain(d.bracket!.hiKey)
    expect(d.bracket!.lo).toBe(Math.max(...moon.map((r) => r.fact!.prevMs ?? -Infinity)))
    expect(d.bracket!.hi).toBe(Math.min(...moon.map((r) => r.fact!.nextMs ?? Infinity)))
  })

  it('the ±U band is P·U/(2W) wide on each side of t₀ (±0.25 px)', () => {
    for (const [w, h] of BODIES) {
      const { g, base } = build(charts.ref, 30, w, h)
      const band = base.static.find((m) => m.cls === 'sl-band')!
      expect(band.t).toBe('rect')
      if (band.t !== 'rect') continue
      const half = (g.P * 900) / (2 * 1800)
      const t0 = xOf(g, 30, 0)
      expect(Math.abs(t0 - band.x - half)).toBeLessThanOrEqual(0.25)
      expect(Math.abs(band.x + band.w - t0 - half)).toBeLessThanOrEqual(0.25)
    }
  })

  it("the words: the key line, the bracket, the Daśā chip, slot 3 and the checks, from the reference chart's engine values", () => {
    const c = charts.ref
    const s = sens(c)
    expect(s.uncertaintySec).toBe(900)
    expect(defaultWindowMin(s.uncertaintySec)).toBe(30)
    expect(keyLine(s)).toBe('All 16 Lagnas hold as recorded from −0:17 to +0:24 (min:s)')
    // the display's numerals for every figure (a varga key keeps its Latin digits)
    const deva = (x: string): string => x.replace(/[0-9]/g, (n) => String.fromCharCode(0x966 + Number(n)))
    expect(keyLine(s, deva)).toBe('All १६ Lagnas hold as recorded from −०:१७ to +०:२४ (min:s)')
    const { d } = build(c, 30, 1068, 230)
    // the default Lagna rows are D1, D9, D10 and slot 3's varga (D45), in chart varga order (IN-sandhi §3)
    expect(defaultLagnas(s)).toEqual(['D1', 'D9', 'D10', 'D45'])
    expect(d.rows.filter((r) => r.group === 'lagna').map((r) => r.varga)).toEqual(['D1', 'D9', 'D10', 'D45'])
    expect(bracketText(d.bracket!)).toBe('Shown rows hold as recorded from D45 −0:17 to +2:33 D9 · min:s · a range, not a likelihood')
    expect(bracketText(d.bracket!, deva)).toBe('Shown rows hold as recorded from D45 −०:१७ to +२:३३ D9 · min:s · a range, not a likelihood')
    // the chip names its system and says what moves (W10, dashas §1.8)
    // U is written by the one duration formatter (W11): `15 min` with its no-break space
    expect(dashaChip(c.dashas.vimshottari?.seedSensitivity, s, {})).toEqual({
      rungs: ['Viṃśottarī −3.8 d per +1 min · −57 d at +15\u00a0min', 'Viṃśottarī −3.8 d per +1 min'],
      title: "Viṃśottarī: the first mahādaśā's end moves 3.8 d earlier per minute later birth time; 57 d earlier at +15\u00a0min",
    })
    const slot = nearestFlipVarga(s)
    expect(slot).toEqual({ varga: 'D45', atMs: -17950 })
    expect(slotCheck(s, slot).ok).toBe(true)
    expect(clockCheck(s).ok).toBe(true)
    expect(uncertaintyCheck(s, c).ok).toBe(true)
    expect(uncertaintyCheck(sens(charts.c2), charts.c2).ok).toBe(true)
    expect(nearestFlipVarga(sens(charts.polar))).toBeNull()
    expect(probeText(s, d.rows, 0, {})).toMatch(/^at the recorded time, 04:52:00: 8 rows as recorded$/)
  })

  it('T-FAIL: overlapping changes and a gap in the tiling withhold the drawing', () => {
    const s = sens(charts.ref)
    const d9 = s.facts.find((f) => f.varga === 'D9')!
    const overlap: SensitivityResult = { ...s, facts: s.facts.map((f) => (f === d9 ? { ...f, changes: [...f.changes!].reverse() } : f)) }
    const r1 = tilingCheck(overlap, [], 30)
    expect(r1.ok).toBe(false)
    expect(r1.withheldText).toContain('overlapping changes')
    const gap: SensitivityResult = { ...s, facts: s.facts.map((f) => (f === d9 ? { ...f, changes: f.changes!.filter((c) => c.atMs !== f.prevMs) } : f)) }
    const r2 = tilingCheck(gap, [], 30)
    expect(r2.ok).toBe(false)
    expect(r2.withheldText).toContain('a gap in the tiling')
  })

  it('under Devanagari numerals every figure the drawing writes, titles or names is in Devanagari digits; the varga keys keep theirs (IN-sandhi §5)', () => {
    const deva = (x: string): string => toNumerals(x, 'devanagari')
    const names: SandhiNames = { ...NAMES, pada: (v) => `${nakshatraIast(Math.floor(v / 4))} ${deva(String((v % 4) + 1))}`, padaShort: (v) => deva(String((v % 4) + 1)), clock: { numerals: 'devanagari' }, num: deva }
    const latin = (t: string | undefined): boolean => t !== undefined && /[0-9]/.test(t.replace(/\bD\d{1,2}\b/g, ''))
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of [15, 30, 120] as const)
        for (const expanded of [false, true]) {
          const d = dataOf(charts[k], W, expanded, names)
          const g = sandhiGeometry(1068, 230, d.rows, d.bar !== null)
          const ms = Math.round(0.37 * W * 60000)
          const { scene } = sandhiState(sandhiBase(d, g, measure), d, g, { probeMs: ms, pins: [ms, -ms], selected: null, linked: null }, measure)
          const words = [...scene.text.flatMap((t) => [t.text, t.title]), ...[...scene.static, ...scene.dynamic].map((m) => m.title), ...scene.hit.map((h) => h.label)]
          expect(words.filter(latin), `${k} ±${W}${expanded ? ' E' : ''}`).toEqual([])
        }
    // the day ladder: its seeds' years, its clock and its junction tags
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames(deva))
    const clock = dayClock(u.window, { clock: '24h', numerals: 'devanagari' })
    const ticks = Array.from({ length: 9 }, (_, i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
    const scene = dayScene({ window: u.window, rows, ticks, axisCaption: deva('Times IST UTC+05:30'), clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, sandhiGeometry(908, 175, rows, false), measure)
    const words = [...scene.text.flatMap((t) => [t.text, t.title]), ...scene.static.map((m) => m.title), ...scene.hit.map((h) => h.label)]
    expect(words.filter(latin)).toEqual([])
    expect(rows.find((r) => r.id === 'dasha-vimshottari')!.segments.every((g) => /[०-९]+ years$/.test(g.title))).toBe(true)
  })
})

/** A row of a chart's data by id. */
const rowOf = (c: ChartResult, W: WindowMin, id: string) => dataOf(c, W).rows.find((r) => r.id === id)!

describe('Sandhi Ladder: the spoken lines and the stretch titles (IN-sandhi §3, §5)', () => {
  it('a stretch says `until` where it ends at a flip and `from` where it begins at one, each by its own clock reading: at U = 0 and at ±120 min on the reference chart', () => {
    // U = 0 (an exact time): only the birth segment is listed; it ends at the D9's change at +2:33 (04:54:33)
    const ex = sens(charts.exact)
    expect(ex.uncertaintySec).toBe(0)
    expect(rowSpoken(rowOf(charts.exact, 5, 'lagna-D9'), ex, 5, {})).toBe('D9 Navāṃśa Lagna, ±5 min: Dhanus, until 04:54:33, as recorded; not listed after 04:54:33')
    expect(rowSpoken(rowOf(charts.exact, 5, 'lagna-D45'), ex, 5, {})).toBe('D45 Akṣavedāṃśa Lagna, ±5 min: not listed before 04:51:42; Kanyā, from 04:51:42 until 04:54:33, as recorded; not listed after 04:54:33')
    expect(rowSpoken(rowOf(charts.exact, 5, 'lagna-D1'), ex, 5, {})).toBe('D1 Rāśi Lagna, ±5 min: Karka, through the window, as recorded')
    // ±120 min at U = 15 min: the D1 Lagna's own edges (03:27:32, 05:36:57) bound the stretches not listed, each named
    // once by its own reading; the vāra ends at its sunrise and says which sunrise it is
    const s = sens(charts.ref)
    expect(rowSpoken(rowOf(charts.ref, 120, 'lagna-D1'), s, 120, {})).toBe('D1 Rāśi Lagna, ±120 min: not listed before 03:27:32; Karka, from 03:27:32 until 05:36:57, as recorded; not listed after 05:36:57')
    expect(rowSpoken(rowOf(charts.ref, 120, 'vara'), s, 120, {})).toBe('Vāra, ±120 min (sunrise: Hindu geometric): Śanivāra, until 06:00:42, as recorded; not listed after 06:00:42')
    expect(rowSpoken(rowOf(charts.ref, 30, 'lagna-D9'), s, 30, {})).toBe(
      'D9 Navāṃśa Lagna, ±30 min: not listed before −15:00; Vṛścika, until 04:40:14; Dhanus, from 04:40:14 until 04:54:33, as recorded; Makara, from 04:54:33; not listed after +15:00',
    )
    // the Delhi chart (Settings U): the D10 stretch bounded by its own edges
    expect(rowSpoken(rowOf(charts.c2, 15, 'lagna-D10'), sens(charts.c2), 15, {})).toBe('D10 Daśāṃśa Lagna, ±15 min: not listed before 17:23:57; Vṛścika, from 17:23:57 until 17:37:31, as recorded; not listed after 17:37:31')
  })

  it('`through the window` only where neither end of a stretch lies inside ±W, and `as recorded` once, on the recorded value, in every row, chart and window', () => {
    for (const k of ['ref', 'c2', 'exact', 'u400'] as const)
      for (const W of WINDOW_PRESETS_MIN) {
        const s = sens(charts[k])
        for (const r of dataOf(charts[k], W).rows) {
          if (!r.fact) continue
          const parts = rowSpoken(r, s, W, {}).split(': ').slice(1).join(': ').split('; ')
          const listed = r.segments.filter((g) => g.listed)
          expect(parts, `${k} ±${W} ${r.id}`).toHaveLength(r.segments.length)
          listed.forEach((g) => {
            const part = parts[r.segments.indexOf(g)]!
            const inside = r.flips.includes(g.from) || r.flips.includes(g.to)
            expect(part.includes('through the window'), `${k} ±${W} ${r.id}: “${part}”`).toBe(!inside)
            expect(part.endsWith(', as recorded'), `${k} ±${W} ${r.id}: “${part}”`).toBe(g.birth)
          })
          expect(parts.filter((p) => p.endsWith(', as recorded')), `${k} ±${W} ${r.id}`).toHaveLength(1)
        }
      }
  })

  it('a stretch title never gives the window edge as its value’s start or end: `before −W` / `after +W`, both ends h:mm:ss in a long span, and `· as recorded`', () => {
    const title = (c: ChartResult, W: WindowMin, id: string, i: number): string => {
      const d = dataOf(c, W)
      const r = d.rows.find((x) => x.id === id)!
      return segmentTitle(r, r.segments[i]!, W, (x) => x, d.unlistedTitle)
    }
    expect(title(charts.ref, 120, 'lagna-D1', 1)).toBe('D1 Rāśi Lagna Karka from −1:24:27 until +0:44:57 · as recorded')
    expect(title(charts.ref, 120, 'moonSign', 0)).toBe('Moon rāśi Karka from before −2:00:00 until after +2:00:00 · as recorded')
    expect(title(charts.ref, 30, 'lagna-D9', 1)).toBe('D9 Navāṃśa Lagna Vṛścika from −15:00 or earlier until −11:45')
    expect(title(charts.ref, 30, 'lagna-D9', 2)).toBe('D9 Navāṃśa Lagna Dhanus from −11:45 until +2:33 · as recorded')
    expect(title(charts.ref, 30, 'lagna-D9', 3)).toBe('D9 Navāṃśa Lagna Makara from +2:33 until after +15:00')
    expect(title(charts.ref, 120, 'vara', 0)).toBe('Vāra Śanivāra from before −2:00:00 until +1:08:42 · as recorded · sunrise: Hindu geometric')
    // in the drawing: every listed stretch's fill and its words carry the same title, the recorded one `· as recorded`
    for (const W of WINDOW_PRESETS_MIN) {
      const { d, base } = build(charts.ref, W, 1068, 230)
      const wMs = W * 60000
      for (const r of d.rows)
        r.segments.forEach((g, i) => {
          if (!g.listed) return
          const t = segmentTitle(r, g, W, (x) => x, d.unlistedTitle)
          const fill = base.static.find((m) => m.t === 'rect' && m.data?.row === r.id && m.title === t)
          expect(fill, `±${W} ${r.id} ${i}`).toBeTruthy()
          const words = base.text.find((x) => x.id === `val-${r.id}-${i}`)
          if (words) expect(words.title).toBe(t)
          expect(t.includes('· as recorded')).toBe(g.birth)
          // the window's edge is never a plain end: a cut end says `before` / `after`
          expect(t.includes(`from ${offsetSec(-wMs, longSpan(-wMs, g.to))} until`), `±${W} ${r.id} ${i}: ${t}`).toBe(false)
          expect(t.endsWith(`until ${offsetSec(wMs, longSpan(g.from, wMs))}`) || t.includes(`until ${offsetSec(wMs, longSpan(g.from, wMs))} ·`), `±${W} ${r.id} ${i}: ${t}`).toBe(false)
        })
    }
  })
})

describe('Sandhi Ladder: U, the chip and the units (W9, W10, W11)', () => {
  it('a U from Settings is said as assumed wherever U is written, on the Delhi chart; the chart’s own U stays plain', () => {
    const s = sens(charts.c2)
    expect([s.uncertaintySec, s.uncertaintySource]).toEqual([300, 'settings'])
    expect(captionRungs(s, '17:30', 'IST')).toEqual(['which facts may differ within the assumed ±5 min of 17:30 IST', 'facts that may differ within the assumed ±5 min', 'facts that may differ'])
    expect([uTag(s), uRuleTag(s)]).toEqual(['U assumed ±5 min', 'U assumed ±5 min, from Settings'])
    const d = dataOf(charts.c2, 15)
    expect(d.uText).toBe('U assumed ±5 min')
    expect(d.unlistedTitle).toBe('Changes beyond the assumed ±5 min are not listed yet')
    const { base } = build(charts.c2, 15, 1068, 230)
    expect(base.text.find((t) => t.id === 'bar-u')?.text).toBe('U assumed ±5 min')
    const r = sens(charts.ref)
    expect([captionRungs(r, '04:52', 'IST')[0], uTag(r), uRuleTag(r)]).toEqual(['which facts may differ within ±15 min of 04:52 IST', 'U ±15 min', 'U recorded ±15 min'])
  })

  it('the Daśā chip: U as the duration formatter writes it, the seed change in its place where the nakṣatra changes within ±U, and a Lagna seed named with no `at +U`', () => {
    // a Settings U of 400 s: `at +6 min 40 s`, never a truncated `+6 min`; −3.846 d per minute × 400/60 min = −25.6 d
    const u = sens(charts.u400)
    expect([u.uncertaintySec, u.uncertaintySource]).toEqual([400, 'settings'])
    expect(dashaChip(charts.u400.dashas.vimshottari?.seedSensitivity, u, {})?.rungs[0]).toBe('Viṃśottarī −3.8 d per +1 min · −25 d at +6 min 40 s')
    // 00:30: the engine lists the Moon's entry into Āśleṣā at −6:09 (00:23:50), within ±15 min, so the first lord changes there
    const sc = sens(charts.seedChange)
    const nak = sc.facts.find((f) => f.fact === 'moonNakshatra')!
    expect(nak.changes?.map((c) => [c.atMs, c.from, c.to])).toEqual([[-369207, 7, 8]])
    expect(dashaChip(charts.seedChange.dashas.vimshottari?.seedSensitivity, sc, {})).toEqual({
      rungs: ['Viṃśottarī −3.8 d per +1 min · the seed changes at 00:23:50', 'Viṃśottarī −3.8 d per +1 min'],
      title: "Viṃśottarī: the first mahādaśā's end moves 3.8 d earlier per minute later birth time; the seed changes at 00:23:50, where the Moon's nakṣatra changes: the first mahādaśā's lord changes there and its dates jump by years",
    })
    // seeded from the Lagna: the app's words, no `at +U`
    const seed = charts.lagnaSeed.dashas.vimshottari?.seedSensitivity
    expect(seed?.seed).toBe('lagna')
    expect(dashaChip(seed, sens(charts.lagnaSeed), {})).toEqual({
      rungs: ['Viṃśottarī seeded from the Lagna · −108.6 d per +1 min', 'Viṃśottarī seeded from the Lagna'],
      title: "Viṃśottarī seeded from the Lagna: the first mahādaśā's end moves 108.6 d earlier per minute later birth time",
    })
  })

  it('the unit key is h:mm:ss wherever an end is an hour or more from t₀: the polar bracket in words and drawn', () => {
    expect([offsetSec(2697448, true), offsetSec(-17950, true), offsetSec(-14883802, true), offsetSec(-500, true)]).toEqual(['+0:44:57', '−0:00:17', '−4:08:03', '−0:00:00'])
    expect([longSpan(-17950, 153392), longSpan(-14883802, 8256730), longSpan(-Infinity, 3_600_000)]).toEqual([false, true, true])
    const d = dataOf(charts.polar, 30)
    expect(bracketText(d.bracket!)).toBe('Moon rows hold as recorded from Nakṣatra −4:08:03 to +2:17:36 Pāda · h:mm:ss · a range, not a likelihood')
    // Tromsø 1995-06-21 05:20 at ±120 min (the midnight sun: no Lagna rows): the Moon's nakṣatra changed 5:58:03
    // before and its pāda changes 27:36 after, so the drawn ends and tail are keyed h:mm:ss, the short end padded
    for (const w of [1068, 908]) {
      const { base } = build(charts.midnightSun, 120, w, 139)
      expect(base.text.filter((t) => t.id.startsWith('bra-')).map((t) => t.text)).toEqual(['Moon rows hold as recorded', 'Nakṣatra −5:58:03', '+0:27:36 Pāda', 'h:mm:ss · a range, not a likelihood'])
    }
    // the reference chart's span stays min:s
    expect(bracketText(dataOf(charts.ref, 30).bracket!)).toBe('Shown rows hold as recorded from D45 −0:17 to +2:33 D9 · min:s · a range, not a likelihood')
  })

  it('the drawn bracket row always names its unit: the tail, else the key alone at the right, else the key on the line between the ends', () => {
    // beyond the polar limit both ends stand inside a span wider than the plot's half, and the right margin has no room:
    // the key stands midway between the ends' words, and the bracket's line breaks clear of it
    for (const [w, W] of [
      [1068, 30],
      [908, 5],
    ] as [number, WindowMin][]) {
      const { d, g, base } = build(charts.polar, W, w, 139)
      const t = base.text.filter((x) => x.id.startsWith('bra-'))
      expect(t.map((x) => x.text)).toEqual(['Moon rows hold as recorded', 'Nakṣatra −4:08:03', '+2:17:36 Pāda', 'h:mm:ss'])
      const [, lo, hi, key] = t
      expect((key!.box.x0 + key!.box.x1) / 2).toBeCloseTo((lo!.box.x1 + hi!.box.x0) / 2, 6)
      const { scene } = sandhiState(base, d, g, { probeMs: null, pins: [], selected: null, linked: null }, measure)
      expect(auditScene(scene).problems).toEqual([])
      const line = scene.dynamic.find((m) => m.cls === 'sl-bra' && m.t === 'path' && m.pieces.some((p) => p.length === 2 && p[0]![1] === p[1]![1]))
      if (line?.t !== 'path') throw new Error('the bracket’s line is a path')
      for (const p of line.pieces) expect(Math.max(p[0]![0], p[1]![0]) <= key!.box.x0 || Math.min(p[0]![0], p[1]![0]) >= key!.box.x1).toBe(true)
    }
    // the reference chart at ±5 and 908: the tail has no room, the key alone does
    expect(build(charts.ref, 5, 908, 230).base.text.filter((x) => x.id.startsWith('bra-')).map((x) => x.text)).toEqual(['Shown rows hold as recorded', 'D45 −0:17', '+2:33 D9', 'min:s'])
    // every time-known chart, window and plot width: one drawn text of the row carries the unit key
    for (const k of (Object.keys(charts) as ChartKey[]).filter((x) => charts[x].sensitivity !== null))
      for (const W of WINDOW_PRESETS_MIN)
        for (const w of [1068, 908]) {
          const d = dataOf(charts[k], W)
          if (!d.bracket) continue
          const { base } = build(charts[k], W, w, 260)
          const key = d.bracket.long ? 'h:mm:ss' : 'min:s'
          expect(base.text.some((x) => x.id.startsWith('bra-') && (x.text === key || x.text.startsWith(`${key} · `))), `${k} ±${W} ${w}`).toBe(true)
        }
  })
})

/**
 * The clocks row's rules (IN-sandhi §4): each inside line runs whole into the row (its last piece ends at the row's
 * baseline descent); each tag stands 3 px right of the last line it names, or ends 3 px left of the first; every tag
 * and chip keeps 3 px from every line it does not name and 8 px from every other text of the row.
 */
function clocksRowRules(base: ReturnType<typeof sandhiBase>, g: SandhiGeometry, W: WindowMin, inside: readonly OtherClock[]): void {
  const row = base.text.filter((t) => t.box.y0 >= g.clocksY! - 1)
  const names = (t: (typeof row)[number]) => inside.filter((k) => t.text.split(' · ').some((p) => p.startsWith(`${k.short} `)))
  for (const k of inside) {
    const m = base.static.find((l) => l.cls === 'sl-alt' && l.data?.clock === k.short)!
    if (m.t !== 'path') throw new Error('an other clock’s line is a path')
    const ends = m.pieces.flat().map((p) => p[1])
    expect(Math.max(...ends), k.short).toBeGreaterThan(g.clocksY! + CLOCKS_H / 2)
    for (const t of row) if (!names(t).includes(k)) expect(Math.max(t.box.x0 - xOf(g, W, k.ms), xOf(g, W, k.ms) - t.box.x1), `${t.text} / ${k.short}`).toBeGreaterThanOrEqual(3 - 1e-6)
  }
  for (const t of row.filter((x) => x.cls === 'sl-alt-t' && !x.id.startsWith('alt-edge'))) {
    const n = names(t)
    const right = t.box.x0 - xOf(g, W, n[n.length - 1]!.ms)
    const left = xOf(g, W, n[0]!.ms) - t.box.x1
    expect(Math.min(Math.abs(right - 3), Math.abs(left - 3)), t.text).toBeLessThan(1e-6)
  }
  for (const t of row) for (const u2 of row) if (t !== u2) expect(Math.max(t.box.x0 - u2.box.x1, u2.box.x0 - t.box.x1), `${t.text} / ${u2.text}`).toBeGreaterThanOrEqual(8 - 1e-6)
}

describe('Sandhi Ladder: the vāra with no sunrise, the polar words, the other clocks (IN-sandhi §3, §4, §7)', () => {
  it('a vāra change to or from null bounds a stretch of its own, drawn and said with the polar row’s words; the probe there says `no vāra`', () => {
    // to null: Guruvāra until 11:10:51 (+10:51), then no sunrise
    const s = sens(charts.noVaraAfter)
    const vara = s.facts.find((f) => f.fact === 'vara')!
    expect(vara.changes?.map((c) => [c.atMs, c.from, c.to])).toEqual([[651084, 4, null]])
    const r = rowOf(charts.noVaraAfter, 30, 'vara')
    expect(r.segments.map((g) => [g.listed, g.value, g.birth])).toEqual([
      [true, 4, true],
      [true, null, false],
      [false, null, false],
    ])
    expect(valueAt(r, 720000)).toBeNull()
    expect(segmentAt(r, 720000)?.listed).toBe(true)
    expect(rowSpoken(r, s, 30, {})).toBe('Vāra, ±30 min (sunrise: Hindu geometric): Guruvāra, until 11:10:51, as recorded; no sunrise this day at this place: no vāra, from 11:10:51; not listed after +15:00')
    expect(probeText(s, dataOf(charts.noVaraAfter, 30).rows, 720000, {})).toBe('plus 12 minutes, 11:12:00: no vāra; 3 others as recorded')
    const { d, g, base } = build(charts.noVaraAfter, 30, 1068, 139)
    expect(auditScene(base).problems).toEqual([])
    const words = base.text.find((t) => t.id === 'val-vara-1')
    expect(words?.text).toBe('no vāra')
    expect(words?.title).toBe('Vāra: no sunrise this day at this place: no vāra, from +10:51 until after +15:00 · sunrise: Hindu geometric')
    expect(tilingCheck(s, d.rows, 30).ok).toBe(true)
    expect(g.rows.map((x) => x.id)).toContain('vara')
    // from null: no sunrise until 01:18:00 (−6:59), then Ravivāra
    const b = sens(charts.noVaraBefore)
    expect(b.facts.find((f) => f.fact === 'vara')!.changes?.map((c) => [c.atMs, c.from, c.to])).toEqual([[-419940, null, 0]])
    const rb = rowOf(charts.noVaraBefore, 30, 'vara')
    expect(rowSpoken(rb, b, 30, {})).toBe('Vāra, ±30 min (sunrise: Hindu geometric): not listed before −15:00; no sunrise this day at this place: no vāra, until 01:18:00; Ravivāra, from 01:18:00, as recorded')
    expect(valueAt(rb, -600000)).toBeNull()
    expect(probeText(b, dataOf(charts.noVaraBefore, 30).rows, -720000, {})).toBe('minus 12 minutes, 01:13:00: no vāra; 3 others as recorded')
    expect(auditScene(build(charts.noVaraBefore, 30, 1068, 139).base).problems).toEqual([])
  })

  it('beyond the polar limit the LAGNA row reads the engine’s own note (W4, W17); a day with no vāra fact, the polar row’s words', () => {
    const note = charts.polar.warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message
    expect(note).toBe('Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump')
    const d = dataOf(charts.polar, 30)
    expect(d.rows.find((r) => r.id === 'lagna-polar')?.message).toBe(note)
    expect(d.rows.find((r) => r.id === 'vara')?.message).toBe(NO_VARA)
    expect(polarNote(charts.ref.warnings)).toBeNull()
  })

  it('other clocks: each line inside the window at x(offsetMinutes − a.offsetMinutes), its tag at it; the others edge chips; the row under the bracket', () => {
    const c = charts.bombay
    expect(c.time.offsetMinutes).toBe(330)
    const clocks = otherClocks(c.time)
    expect(clocks.map((k) => [k.short, k.ms])).toEqual([
      ['Madras time', 530000],
      ['Calcutta time', -1400000],
      ['LMT', 2308174],
      ['Bombay time', 2340000],
      ['War time', -3600000],
    ])
    for (const k of clocks) expect(k.ms).toBe(Math.round((330 - c.time.historicalAlternatives.find((a) => a.offsetMinutes === k.offsetMinutes)!.offsetMinutes) * 60000))
    expect(otherClocksSpoken(clocks)).toBe('Other clocks, the recorded clock reading on each: Madras time +8:50; Calcutta time −23:20; Local Mean Time of birthplace +38:28; Bombay time +39:00; War time (IST + 1 h) −1:00:00')
    // at ±30 the War time chip would cover the Calcutta line (x 292 at 1068) and is left out; the right chip keeps the
    // nearest clock that clears the Madras tag. At ±60 the LMT and Bombay lines (3.7 px apart at 1068) are tagged one
    // by one, the shared tag having no room on either side; at 908 the LMT tag has no room either.
    const cases: [WindowMin, number, string[], string[]][] = [
      [30, 1068, ['Calcutta time −23:20', 'Madras time +8:50'], ['LMT +38:28']],
      [30, 908, ['Calcutta time −23:20', 'Madras time +8:50'], ['LMT +38:28']],
      [60, 1068, ['Calcutta time −23:20', 'Madras time +8:50', 'LMT +38:28', 'Bombay time +39:00'], ['War time −1:00:00']],
      [60, 908, ['Calcutta time −23:20', 'Madras time +8:50', 'Bombay time +39:00'], ['War time −1:00:00']],
    ]
    for (const [W, w, tags, edges] of cases) {
      const { d, g, base } = build(c, W, w, 246)
      expect(naturalH(d.rows, true, true)).toBe(naturalH(d.rows, true) + 16)
      expect(g.clocksY).toBe(g.bracketY + 14 + 2)
      const a = auditScene(base)
      expect(a.problems, `±${W} ${w}`).toEqual([])
      expect(a.timeErrMax).toBeLessThanOrEqual(1)
      const lines = base.static.filter((m) => m.cls === 'sl-alt')
      const inside = clocks.filter((k) => Math.abs(k.ms) < W * 60000)
      expect(lines).toHaveLength(inside.length)
      for (const k of inside) {
        const m = lines.find((l) => l.data?.clock === k.short)!
        expect(m.t).toBe('path')
        if (m.t !== 'path') continue
        // every piece of the line stands at x(ms), the F4 frame's x of the clock's instant
        for (const p of m.pieces.flat()) expect(Math.abs(p[0] - xOf(g, W, k.ms))).toBeLessThan(1e-9)
        expect(m.frame && 'v' in m.frame ? Math.abs((m.frame.v - c.time.jdUt) * 86_400_000 - k.ms) : NaN).toBeLessThan(1)
      }
      const words = base.text.filter((t) => t.cls === 'sl-alt-t')
      expect(words.map((t) => t.text).sort(), `±${W} ${w}`).toEqual([...tags, ...edges].sort())
      expect(base.static.filter((m) => m.cls === 'sl-alt-arw')).toHaveLength(edges.length)
      expect(base.text.find((t) => t.id === 'alt-k')?.text).toBe('Other clocks')
      clocksRowRules(base, g, W, inside)
    }
  })

  it('other clocks: lines whose tags would meet share one tag beside them (Madras time and the LMT of Madras, 3.16 s apart)', () => {
    const c = charts.madras
    expect(otherClocks(c.time).map((k) => [k.short, k.ms])).toEqual([
      ['Madras time', 530000],
      ['LMT', 533160],
      ['Calcutta time', -1400000],
      ['Bombay time', 2340000],
      ['War time', -3600000],
    ])
    const cases: [WindowMin, number, string[], string[]][] = [
      [15, 1068, ['Madras time +8:50 · LMT +8:53'], ['Calcutta time −23:20 · War time −1:00:00']],
      [15, 908, ['Madras time +8:50 · LMT +8:53', 'Bombay time +39:00'], ['Calcutta time −23:20 · War time −1:00:00']],
      [30, 1068, ['Calcutta time −23:20', 'Madras time +8:50 · LMT +8:53'], []],
      [60, 1068, ['Calcutta time −23:20', 'Madras time +8:50 · LMT +8:53', 'Bombay time +39:00'], ['War time −1:00:00']],
    ]
    for (const [W, w, tags, edges] of cases) {
      const { g, base } = build(c, W, w, 246)
      expect(auditScene(base).problems).toEqual([])
      expect(base.text.filter((t) => t.cls === 'sl-alt-t').map((t) => t.text).sort(), `±${W} ${w}`).toEqual([...tags, ...edges].sort())
      clocksRowRules(base, g, W, otherClocks(c.time).filter((k) => Math.abs(k.ms) < W * 60000))
    }
    // at ±15 and 1068 the shared tag stands 3 px right of the later line; at 908 it has no room there and ends 3 px left of the earlier
    const shared = (w: number) => build(c, 15, w, 246)
    const s1 = shared(1068)
    expect(s1.base.text.find((t) => t.text.startsWith('Madras'))!.box.x0 - xOf(s1.g, 15, 533160)).toBeCloseTo(3, 6)
    const s2 = shared(908)
    expect(xOf(s2.g, 15, 530000) - s2.base.text.find((t) => t.text.startsWith('Madras'))!.box.x1).toBeCloseTo(3, 6)
    // a chart with no other clocks has no clocks row
    expect(build(charts.ref, 30, 1068, 230).g.clocksY).toBeNull()
    expect(otherClocks(charts.ref.time)).toEqual([])
  })
})

describe('Sandhi Ladder: the pins’ tags (IN-sandhi §4)', () => {
  it('a pin’s tag keeps 8 px from every other text of its band (the t₀ label too), in --text-2 at 500', () => {
    expect([PIN_TAG_GAP, PIN_TAG_WEIGHT]).toEqual([8, 500])
    let placed = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of [5, 15, 30] as const) {
        const { d, g, base } = build(charts[k], W, 1068, k === 'polar' ? 139 : 230)
        for (let pin = -W * 60000; pin <= W * 60000; pin += 5000) {
          const tags = placePinTags(base, d, g, [pin], measure)
          for (const t of tags) {
            if (!t.box) continue
            placed++
            for (const o of base.text) {
              if (o.box.y1 + 1 <= t.box.y0 || t.box.y1 + 1 <= o.box.y0) continue
              expect(Math.max(o.box.x0 - t.box.x1, t.box.x0 - o.box.x1), `${k} ±${W} pin ${pin}: “${t.text}” beside “${o.text}”`).toBeGreaterThanOrEqual(8 - 1e-9)
            }
          }
          const { scene } = sandhiState(base, d, g, { probeMs: null, pins: [pin], selected: null, linked: null }, measure)
          for (const x of scene.text.filter((x) => x.cls === 'sl-pin-t')) expect(x.weight).toBe(500)
        }
      }
    expect(placed).toBeGreaterThan(100)
  })
})

describe('Sandhi Ladder: the day ladder’s picked seed and spoken list (IN-sandhi §7, W10)', () => {
  it('the seed picked in the Daśā view is outlined and named on its stretch, its title and spoken line say the birth its periods are drawn for; changes are said to the second', () => {
    const u = charts.unknown.unknownTime!
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const st = dashaCandidateState(charts.unknown, 'vimshottari')
    expect(st.kind).toBe('choose')
    if (st.kind !== 'choose') return
    const [sa, me] = st.rows
    expect([sa!.c.seedLord, me!.c.seedLord, clock.instant(sa!.at), clock.instant(me!.at)]).toEqual(['Sa', 'Me', '00:11', '12:00'])
    const rows = dayRows(u, dayNames((x) => x, (c) => (candidateId(c) === sa!.id ? clock.instant(sa!.at) : null)))
    const vim = rows.find((r) => r.id === 'dasha-vimshottari')!
    expect(vim.segments.map((g) => [g.label, g.short, g.picked])).toEqual([
      ['Sa · picked', 'Sa', 'picked: the Daśā view draws its periods for a birth at 00:11'],
      ['Me', 'Me', null],
    ])
    expect(vim.segments[0]!.title).toBe('Viṃśottarī seed Sa, 19 years · picked: the Daśā view draws its periods for a birth at 00:11')
    expect(dayRowSpoken(vim, (jd) => clock.at(jd, true))).toBe('Viṃśottarī seed, over the day: Sa (picked: the Daśā view draws its periods for a birth at 00:11) until 00:23:50; Me from 00:23:50')
    expect(dayRowSpoken(rows.find((r) => r.id === 'moonNakshatra')!, (jd) => clock.at(jd, true))).toBe('Moon nakṣatra, over the day: Puṣya until 00:23:50; Āśleṣā from 00:23:50')
    const ticks = Array.from({ length: 9 }, (_, i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
    const g = sandhiGeometry(1068, 230, rows, false)
    const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, g, measure)
    expect(auditScene(scene).problems).toEqual([])
    const outline = scene.static.filter((m) => m.cls === 'sl-picked')
    expect(outline).toHaveLength(1)
    const lane = g.rows.find((r) => r.id === 'dasha-vimshottari')!
    if (outline[0]!.t === 'rect') expect([outline[0]!.y, outline[0]!.h, outline[0]!.title]).toEqual([lane.y + 0.75, lane.h - 1.5, vim.segments[0]!.title])
    // the stretch is narrow (00:00 to 00:23:50 of the day): its words are `Sa · picked` where they fit, else `Sa`
    const words = scene.text.find((t) => t.id === 'val-dasha-vimshottari-0')
    expect(['Sa · picked', 'Sa', undefined]).toContain(words?.text)
    expect(scene.counts.picked).toBe(1)
  })
})

describe('Sandhi Ladder: the scene audits', () => {
  it('every chart, window and body size audits clean at rest and with the probe across the window', () => {
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of [5, 15, 30, 60] as const)
        for (const [w, h] of BODIES)
          for (const expanded of [false, true]) {
            const { d, g, base } = build(charts[k], W, w, h, expanded)
            const a = auditScene(base)
            expect(a.problems, `${k} ±${W} ${w}×${h}${expanded ? ' E' : ''}`).toEqual([])
            expect(a.timeErrMax).toBeLessThanOrEqual(1)
            for (const f of [-1, -0.5, -0.01, 0, 0.003, 0.37, 1]) {
              const ms = Math.round(f * W * 60000)
              const { scene } = sandhiState(base, d, g, { probeMs: ms, pins: [], selected: 'moonNakshatra', linked: null }, measure)
              const b = auditScene(scene)
              expect(b.problems, `${k} ±${W} ${w}×${h} probe ${ms}`).toEqual([])
            }
          }
  })

  it('a pin whose tag finds no room is drawn all the same, its line whole; only the tag is left out', () => {
    const { d, g, base } = build(charts.ref, 30, 1068, 230)
    // every band a tag may take, filled: the axis row's band, the key line and the bracket row
    const fill = (id: string, y0: number, y1: number) => ({ ...base.text[0]!, id, box: { x0: g.x0, y0, x1: g.w, y1 } })
    const crowded = { ...base, text: [...base.text, fill('f-axis', g.axisY, g.tickY0), fill('f-key', g.keyY!, g.keyY! + 10), fill('f-bra', g.bracketY, g.bracketY + 14)] }
    const pins = [-600000, 0, 420000]
    const { scene, tags } = sandhiState(crowded, d, g, { probeMs: null, pins, selected: null, linked: null }, measure)
    expect(tags.map((x) => x.text)).toEqual([null, null, null])
    const lines = scene.dynamic.filter((m) => m.cls === 'sl-pin')
    expect(lines).toHaveLength(3)
    expect(scene.counts.pins).toBe(3)
    for (const [i, m] of lines.entries()) {
      expect(m.t).toBe('path')
      if (m.t !== 'path') continue
      const ys = m.pieces.flat().map((p) => p[1])
      expect(Math.max(...ys), `pin ${i}`).toBe(g.lanesBottom)
      expect(Math.min(...ys), `pin ${i}`).toBeLessThanOrEqual(g.tickY0 + 2)
    }
  })

  it('the probe under keyboard focus is its own focus mark: the 4 px stem and the 11 × 5 head, knocked out of every text', () => {
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const [w, h] of BODIES)
        for (const f of [-1, -0.5, 0, 0.003, 0.37, 1]) {
          const { d, g, base } = build(charts[k], 30, w, h)
          const ms = Math.round(f * 1800000)
          const { scene } = sandhiState(base, d, g, { probeMs: ms, pins: [ms], selected: null, linked: null, focus: true }, measure)
          expect(auditScene(scene).problems, `${k} ${w}×${h} ${ms}`).toEqual([])
          const stem = scene.dynamic.find((m) => m.cls === 'sl-probe sl-probe-f')
          const head = scene.dynamic.find((m) => m.cls === 'inst-now sl-now-f')
          expect(stem && head, `${k} ${w}×${h} ${ms}`).toBeTruthy()
          if (head?.t === 'path') {
            const xs = head.pieces[0]!.map((p) => p[0])
            const ys = head.pieces[0]!.map((p) => p[1])
            expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]).toEqual([11, 5])
          }
          // the stem keeps 1.5 px + half its 4 px clear of every text box
          if (stem?.t === 'path')
            for (const piece of stem.pieces)
              for (const tx of scene.text) expect(boxGap({ x0: piece[0]![0], y0: piece[0]![1], x1: piece[1]![0], y1: piece[1]![1] }, tx.box), `${k} ${tx.id}`).toBeGreaterThanOrEqual(3.5 - 1e-9)
        }
  })

  it('the unknown-time day ladder, provisionally three groups (Lagna, Moon, Daśā: the pāda row and the DAY group wait on IC, IN-sandhi §11), every edge at its engine instant within 1 s through its day frame', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    expect([...new Set(rows.map((r) => r.group))]).toEqual(['lagna', 'moon', 'dasha'])
    expect(rows.find((r) => r.id === 'dasha-chara')!.message).toBe('not computed: its seed is the Lagna, undetermined')
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
    // the card's own body in the slots' row holds the whole stack (IN-sandhi §7): 8 + 18 + 7 rows + 3 gaps + 14
    expect(naturalH(rows, false)).toBe(175)
    for (const [w, h] of [
      [691, 175],
      [1068, 230],
    ]) {
      const g = sandhiGeometry(w!, h!, rows, false)
      expect(g.scrolls).toBe(false)
      const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, g, measure)
      const a = auditScene(scene)
      expect(a.problems, `${w} × ${h}`).toEqual([])
      expect(a.timeErrMax).toBeLessThanOrEqual(1)
      const edges = rows.reduce((n, r) => n + Math.max(0, r.segments.length - 1), 0)
      const columns = scene.static.filter((m) => m.cls === 'sl-junc').length
      expect(columns).toBe(1)
      expect(a.frames.day!.marks).toBe(edges + 9 + columns)
      // the junction's clock time in the row under the lanes, its rows in its title
      const tag = scene.text.find((x) => x.id.startsWith('junc-'))
      expect(tag?.text).toBe('00:23:50')
      expect(tag?.title).toBe('Moon nakṣatra, Viṃśottarī seed, Yoginī seed change at 00:23:50')
      // the Varies mark under each undetermined lane's words (W16), in the lane's title
      const msgs = scene.text.filter((x) => x.cls === 'sl-msg sl-vyt')
      expect(msgs.map((x) => x.id)).toEqual(['msg-lagna', 'msg-dasha-chara'])
      const vys = scene.static.filter((m) => m.cls === 'sl-vy')
      expect(vys).toHaveLength(2)
      for (const [i, m] of vys.entries()) if (m.t === 'line') expect([m.p0[1], m.p0[0], m.p1[0]]).toEqual([msgs[i]!.y + 3, msgs[i]!.box.x0, msgs[i]!.box.x1])
    }
    for (const r of rows) for (let i = 1; i < r.segments.length; i++) expect(r.segments[i]!.start).toBe(r.segments[i - 1]!.end)
  })

  it('the day junctions: changes within 1 s in two or more rows (the Moon enters Āśleṣā at 00:23:50 and both seeds change)', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const js = dayJunctions(rows)
    expect(js.map((j) => [clock.at(j.jd, true), j.rows])).toEqual([['00:23:50', ['moonNakshatra', 'dasha-vimshottari', 'dasha-yogini']]])
    for (const j of js) for (const id of j.rows) expect(rows.find((r) => r.id === id)!.segments.some((s, i) => i > 0 && Math.abs(s.start - j.jd) * 86400 <= 1)).toBe(true)
    // one change alone makes no junction
    expect(dayJunctions(rows.filter((r) => r.id === 'moonNakshatra'))).toEqual([])
  })

  it("the day's clock: the window is 24 h to the whole second (its JD span is 86 399 998.6 ms), so the axis reads the clock", () => {
    const u = charts.unknown.unknownTime!
    expect((u.window.end - u.window.start) * 86_400_000).not.toBe(86_400_000)
    const h24 = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    expect([0, 1, 4, 8].map((i) => h24.tick(i))).toEqual(['00:00', '03:00', '12:00', '24:00'])
    const h12 = dayClock(u.window, { clock: '12h', numerals: 'latin' })
    expect([0, 1, 4, 5, 8].map((i) => h12.tick(i))).toEqual(['12:00 AM', '03:00 AM', '12:00 PM', '03:00 PM', '12:00 AM'])
    expect(h24.at(u.window.start + 1430.5 / 86400, true)).toBe('00:23:50')
    expect(h24.at(u.window.start + 1430.5 / 86400, false)).toBe('00:23')
    expect(dayClock(u.window, { clock: '24h', numerals: 'devanagari' }).tick(1)).toBe('०३:००')
    // a day the clocks change (25 h) reads hours elapsed
    const long = dayClock({ start: 2460000.5, end: 2460000.5 + 25 / 24 }, { clock: '24h', numerals: 'latin' })
    expect([long.tick(1), long.at(2460000.5 + (3 * 3600 + 25 * 60 + 7) / 86400, true), long.at(2460000.5 + 3 / 24, false)]).toEqual(['+3 h', '+3 h 25 min 7 s', '+3 h'])
  })

  it('the vāra short names are whole words: Maṅgala, मङ्गल, Tue (never a cut conjunct)', () => {
    expect([varaShort(2, 'iast'), varaShort(2, 'hi'), varaShort(2, 'en')]).toEqual(['Maṅgala', 'मङ्गल', 'Tue'])
    expect([0, 1, 3, 4, 5, 6].map((v) => varaShort(v, 'hi'))).toEqual(['रवि', 'सोम', 'बुध', 'गुरु', 'शुक्र', 'शनि'])
  })

  it('the window words are the one U formatter: ±5 min … ±120 min, ±0 s at U = 0', () => {
    expect(WINDOW_PRESETS_MIN.map((w) => windowWords(w))).toEqual(['±5\u00a0min', '±15\u00a0min', '±30\u00a0min', '±60\u00a0min', '±120\u00a0min'])
    expect(windowWords(120, 'devanagari')).toBe('±१२०\u00a0min')
  })
})

/**
 * S12-A1's states and viewports (INSTRUMENTS-PORT §6.4): the body's width and height as the app lays it out (e2e
 * `sandhi`: the card's size, S12-A3's body heights): 230 at 1440 × 900 and 1280 × 900 (the slots yield it), 143 at
 * 1280 × 800 (the slots at their floor), and 139 beyond the polar limit at the 900 heights (the slots at their cap).
 */
const A1_VIEWPORTS: readonly [string, number, number][] = [
  ['1440 × 900', 1068, 230],
  ['1280 × 900', 908, 230],
  ['1280 × 800', 908, 143],
  ['1440 × 900 beyond the polar limit', 1068, 139],
]

describe('S12-A1', () => {
  it('S12-A1 P at the probe near the bracket raises no audit error and keeps the pin tag clear of the bracket', () => {
    let loads = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const [vp, w, h] of A1_VIEWPORTS)
        for (const W of [5, 15, 30] as const) {
          const { d, g, base } = build(charts[k], W, w, h)
          const wMs = W * 60000
          for (let pin = -wMs; pin <= wMs; pin += 10000)
            for (const dp of [-10000, 0, 10000]) {
              const probe = Math.max(-wMs, Math.min(wMs, pin + dp))
              const { scene, tags } = sandhiState(base, d, g, { probeMs: probe, pins: [pin], selected: null, linked: null }, measure)
              const a = auditScene(scene)
              expect(a.problems, `${k} ${vp} ±${W} pin ${pin} probe ${probe}`).toEqual([])
              const bra = scene.dynamic.filter((m) => m.cls === 'sl-bra')
              for (const t of tags) {
                if (!t.box) continue
                for (const m of bra) if (m.t === 'path') for (const piece of m.pieces) for (let i = 1; i < piece.length; i++) expect(segmentMeetsBox(piece[i - 1]!, piece[i]!, t.box), `${k} ${vp} ±${W} pin ${pin}`).toBe(false)
              }
              loads++
            }
        }
    expect(loads).toBeGreaterThan(306)
  })

  it('S12-A1 the prototype repro (polar ±15, pin and probe at +13:00) tags the pin clear of the bracket', () => {
    const { d, g, base } = build(charts.polar, 15, 1068, 192)
    const { scene, tags } = sandhiState(base, d, g, { probeMs: 780000, pins: [780000], selected: null, linked: null }, measure)
    expect(auditScene(scene).problems).toEqual([])
    expect(tags[0]!.text).not.toBeNull()
  })
})

/** Whether a segment comes within 1 px of a box (a stroke that meets a tag). */
function segmentMeetsBox(p0: readonly [number, number], p1: readonly [number, number], b: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const lo = { x0: Math.min(p0[0], p1[0]), y0: Math.min(p0[1], p1[1]), x1: Math.max(p0[0], p1[0]), y1: Math.max(p0[1], p1[1]) }
  return boxGap(lo, b) < 1
}

describe('Sandhi Ladder: geometry', () => {
  it('the base rows of a 230 px body (the four default Lagna rows) sit where T1-06 puts them, and a taller body raises the pitch', () => {
    const { d, g } = build(charts.ref, 30, 1068, 230)
    // the whole stack at the base pitch: the head 45, the axis row 18, 8 rows of 18, 3 gaps of 3, the bracket row 14
    expect(naturalH(d.rows, true)).toBe(230)
    expect([g.barY, g.keyY, g.axisY, g.tickY0, g.tickY1]).toEqual([8, 29.5, 45, 58.5, 63])
    expect(g.rows.map((r) => r.y)).toEqual([63, 81, 99, 117, 138, 156, 174, 195])
    expect(g.bracketY).toBe(216)
    expect(g.scrolls).toBe(false)
    // 36 px more: +2 above the key line, +6 above the axis, then 28 over 8 rows (3 each)
    const tall = build(charts.ref, 30, 908, 266).g
    expect(tall.rows[0]!.h).toBe(21)
    const short: SandhiGeometry = build(charts.ref, 30, 908, 166).g
    expect(short.scrolls).toBe(true)
    expect(short.h).toBe(230)
    // snap points: the top, the probe head's top (5 px above the axis row), and each later row's option top, 3 px above
    // it (IN-sandhi §6)
    expect(short.snaps).toEqual([0, 40, 78, 96, 114, 135, 153, 171, 192])
    expect(short.rows.slice(1).map(optionTop)).toEqual(short.snaps.slice(2))
    expect(barCells(short, 16)).toHaveLength(16)
  })

  it('the least body shows the bar, the key line, the axis row and a row over the strip; the footer stands under the last whole row', () => {
    // 45 (bar 8 + 18, 3.5, key line 10, 5.5) + the 18 px axis row + an 18 px row + the 14 px strip; 8 + 18 + 18 + 14 with no bar
    expect([bodyMinH(true), bodyMinH(false)]).toEqual([95, 58])
    const least = build(charts.ref, 30, 908, bodyMinH(true)).g
    const view = bodyMinH(true) - FOOTER_H
    expect(least.scrolls).toBe(true)
    expect(least.rows.map((r) => r.y + r.h)).toEqual([81, 99, 117, 135, 156, 174, 192, 213])
    // at the top the view (81 px) shows the bar, the axis row and the first row: the footer stands under it
    expect(foldOf(least, 0, view)).toEqual({ cut: 81, below: least.rows.slice(1) })
    // at the probe head's snap point (40, view to 121) the first three rows are whole (to 117); the fourth (117–135) is
    // cut, so the footer stands at 117 and its backing hides the rest
    const f = foldOf(least, 40, view)
    expect(f.cut).toBe(117)
    expect(f.below.map((r) => r.id)).toEqual(least.rows.slice(3).map((r) => r.id))
    // from row 2's option top (78, view to 159), rows 2–5 are whole (to 156) and row 6 (156–174) is cut
    expect(foldOf(least, 78, view).cut).toBe(156)
    // at the end of the scroll nothing is cut and nothing lies under the footer
    expect(foldOf(least, least.h - view, view)).toEqual({ cut: least.h, below: [] })
    // every row's 18 px are whole above the footer at the snap point that rests with its option top at the view's top
    for (const [i, r] of least.rows.entries()) {
      if (i === 0) continue
      expect(r.y + r.h).toBeLessThanOrEqual(foldOf(least, optionTop(r), view).cut)
    }
  })
})

describe('Sandhi Ladder: SHIFT on a window change', () => {
  it('its first frame draws the lanes, flips and probe where the old window does, its last where the new one does', () => {
    const st = { probeMs: 153392, pins: [-60000], selected: null, linked: null }
    const at = (W: WindowMin) => {
      const { d, g, base } = build(charts.ref, W, 1068, 212)
      return { g, scene: sandhiState(base, d, g, st, measure).scene }
    }
    const key = (m: Mark): string => `${m.cls}|${JSON.stringify(m.data ?? {})}`
    // the timed marks a scene draws, by class and data, with the x of each (rects: both edges; paths: every vertex)
    const xs = (marks: readonly Mark[]): Map<string, number[]> => {
      const out = new Map<string, number[]>()
      for (const m of marks) {
        const v = m.t === 'rect' ? [m.x, m.x + m.w] : m.t === 'line' ? [m.p0[0], m.p1[0]] : m.t === 'path' ? m.pieces.flat().map((p) => p[0]) : null
        if (v && /inst-seg|sl-unl|inst-fr|sl-probe|inst-now|sl-pin/.test(m.cls)) out.set(key(m), [...(out.get(key(m)) ?? []), ...v])
      }
      return out
    }
    for (const [from, to] of [
      [15, 30],
      [30, 15],
      [5, 120],
    ] as [WindowMin, WindowMin][]) {
      const wu = Math.max(from, to) as WindowMin
      const { g, scene: union } = at(wu)
      for (const [p, end] of [
        [0, from],
        [1, to],
      ] as [number, WindowMin][]) {
        const want = xs([...at(end).scene.static, ...at(end).scene.dynamic])
        const got = xs(windowShiftMarks(union, g, wu, from, to, p))
        for (const [k, v] of want) {
          // the frame's edges are the end scene's, plus the ones the union clips at the plot's ends
          const g2 = got.get(k) ?? []
          for (const x of v) expect(g2.some((y) => Math.abs(y - x) < 1e-6) || Math.abs(x - g.x0) < 1e-6 || Math.abs(x - g.x1) < 1e-6, `${from}→${to} p ${p} ${k} at ${x}`).toBe(true)
        }
      }
      // the probe's head keeps its size
      const head = windowShiftMarks(union, g, wu, from, to, 0.5).find((m) => m.cls === 'inst-now')
      expect(head?.t === 'path' ? Math.max(...head.pieces[0]!.map((p) => p[0])) - Math.min(...head.pieces[0]!.map((p) => p[0])) : null).toBeCloseTo(7, 9)
    }
  })
})

