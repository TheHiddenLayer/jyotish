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
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { computeChart, initEphemeris, mergeCalcSettings, sensitivityWindow, wallAt } from '@engine/index'
import { toNumerals } from '@shared/format'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { JyotishApi } from '@shared/api'
import type { ChartResult, SensitivityResult, SensitivityWindow, WallAt } from '@shared/types'
import type { Box, Mark, Pt, Scene, SceneText } from '../../../src/renderer/src/instruments/kit/scene'
import { auditScene, TEXT_GAP_PX } from '../../../src/renderer/src/instruments/kit/audit'
import { withheldSentence } from '../../../src/renderer/src/instruments/kit/checks'
import { timeX, timeXInv } from '../../../src/renderer/src/instruments/kit/frames'
import { boxGap } from '../../../src/renderer/src/model/wheel'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { VARGA_IAST } from '../../../src/renderer/src/model/labels'
import { nakshatraIast, signAbbr, signName, varaLabel } from '../../../src/renderer/src/model/names'
import { ashtottariApplicabilityOpen, candidateId, dashaCandidateState } from '../../../src/renderer/src/model/dashaCandidates'
import { applicabilityRuleName } from '../../../src/renderer/src/model/dasha'
import { polarEventText } from '../../../src/renderer/src/components/planetFacts'
import { barOf, sandhiData, type SandhiDataInput } from '../../../src/renderer/src/instruments/sandhi/data'
import { pendingText } from '../../../src/renderer/src/instruments/kit/pending'
import { leftOutText } from '../../../src/renderer/src/instruments/kit/leftOut'
import { partName } from '../../../src/renderer/src/model/vargaNames'
import { setOpen, setTrialOffset } from '../../../src/renderer/src/instruments/kit/bus'
import { inspectorSections, type InspectorSectionProps } from '../../../src/renderer/src/instruments/kit/inspector'
import { clearPins, MAX_PINS, pinAt, pinsOf } from '../../../src/renderer/src/instruments/sandhi/pins'
import {
  BAR_H,
  barCells,
  bodyMinH,
  BRACKET_MIN_W,
  CELL_INSET,
  CELL_PAD,
  cellSpace,
  cellWords,
  cellWordsWidth,
  type CellWords,
  CLOCKS_H,
  dayJunctions,
  dayScene,
  foldCue,
  foldOf,
  footBand,
  labelsLeftOut,
  LANE_INSET,
  msAt,
  naturalH,
  optionTop,
  pendingAreas,
  PIN_TAG_GAP,
  PIN_TAG_WEIGHT,
  placePinTags,
  probeCapBox,
  probeRing,
  PROBE_RING_TOP,
  PROBE_TOP,
  restBodies,
  restingCard,
  restScroll,
  sandhiBase,
  sandhiGeometry,
  sandhiState,
  STEM_MIN,
  stretchTitleAt,
  timeFrame,
  topCover,
  topTextCuts,
  windowShiftMarks,
  xOf,
  type SandhiGeometry,
} from '../../../src/renderer/src/instruments/sandhi/layout'
import {
  barCellName,
  bracketText,
  BEFORE_SUNRISE,
  captionRungs,
  clockAt,
  clockCheck,
  CLOCK_LABEL,
  clockReadings,
  dashaChip,
  dayClock,
  dayRows,
  dayRowSpoken,
  dayTilingCheck,
  defaultLagnas,
  defaultWindowMin,
  flipTitle,
  allFlips,
  ashtottariOpenNote,
  listingNote,
  keyLine,
  leftNoteRungs,
  trialRungs,
  WITHHELD_COMPANION,
  longSpan,
  nearestFlipVarga,
  noteKeep,
  noteSplit,
  noVaraWords,
  NO_SUNRISE,
  offsetSec,
  otherClocks,
  otherClocksSpoken,
  polarNote,
  probeParts,
  probeText,
  readingAt,
  rowSegments,
  rowSpoken,
  segmentAt,
  stretchWords,
  segmentTitle,
  SHODASHA,
  slotCheck,
  tilingCheck,
  numChecks,
  uncertaintyCheck,
  ruleTags,
  uRuleTag,
  uTag,
  valueAt,
  valueWords,
  varaBasisOf,
  varaCivilNote,
  tickOffsets,
  trialNote,
  uWithin,
  varaShort,
  WINDOW_LABEL,
  windowWords,
  WINDOW_PRESETS_MIN,
  type DayNames,
  type Layer,
  type OtherClock,
  type SandhiNames,
  type WindowMin,
} from '../../../src/renderer/src/instruments/sandhi/model'
import { offsetsRequest, sandhiPrefetch, sandhiRequests, windowNeeded } from '../../../src/renderer/src/instruments/sandhi/requests'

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
  part: (v, n) => partName(v, n, 'iast'),
}

const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: unknown }>
type ChartKey = 'ref' | 'c2' | 'polar' | 'unknown' | 'exact' | 'u400' | 'lagnaSeed' | 'seedChange' | 'noVaraAfter' | 'noVaraBefore' | 'midnightSun' | 'bombay' | 'madras' | 'kolkata43' | 'kolkata47' | 'newYork' | 'nyLmt' | 'bombay1900' | 'madras1900' | 'kolkata1900' | 'kolkata1900w'
const charts: Record<ChartKey, ChartResult> = {} as never
const TROMSO = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: null, tz: 'Europe/Oslo', countryCode: 'NO', admin1: 'Troms' }
const MUMBAI = { name: 'Mumbai', lat: 19.07283, lon: 72.88261, elevation: 8, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Maharashtra' }
const KOLKATA = { name: 'Kolkata', lat: 22.56263, lon: 88.36304, elevation: 9, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'West Bengal' }
const NEW_YORK = { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 10, tz: 'America/New_York', countryCode: 'US', admin1: 'New York' }
const at = (place: object, year: number, month: number, day: number, hour: number, minute: number) => ({
  name: 'S12',
  dateTime: { year, month, day, hour, minute, second: 0 },
  place,
  timeMode: 'zone',
  offsetChoice: null,
  timeAccuracyMin: 15,
})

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
  // Bombay, 1950: the zone reads IST, and the birth may have been read from Bombay time or the city's mean time (no
  // Madras time after 1905, SCOPE C123)
  charts.bombay = computeChart(at(MUMBAI, 1950, 3, 10, 10, 30) as never, s)
  // Madras, the same morning: the city's mean time alone
  charts.madras = computeChart(at({ ...(ref as { place: object }).place }, 1950, 3, 10, 10, 30) as never, s)
  // Calcutta, 1947 and 1943: Calcutta time and the city's mean time behind IST; in 1943 the zone reads war time (IST +
  // 1 h), and IST is one of the clocks the birth may have been read from
  charts.kolkata47 = computeChart(at(KOLKATA, 1947, 3, 10, 10, 30) as never, s)
  charts.kolkata43 = computeChart(at(KOLKATA, 1943, 3, 10, 10, 30) as never, s)
  // the same places on 10 Mar 1900, entered on a fixed offset (UTC+05:30, or +06:30), so Madras time (SCOPE C123:
  // readings in 1870-1905) is a clock the birth may have been read from besides the zone's own (in zone mode Asia/
  // Kolkata reads Madras time then, which is then the chart's own clock): Madras time ahead of +05:30 and the city's
  // mean time 3.16 s after it at Madras; Bombay time and the city's mean time 32 s apart at Bombay; Calcutta time and
  // the city's mean time 7 s apart, behind +05:30, at Calcutta; and from +06:30 IST as well
  const fixedAt = (place: object, minutes: number) => ({ ...at(place, 1900, 3, 10, 10, 30), timeMode: 'fixedOffset', fixedOffsetMinutes: minutes })
  charts.bombay1900 = computeChart(fixedAt(MUMBAI, 330) as never, s)
  charts.madras1900 = computeChart(fixedAt({ ...(ref as { place: object }).place }, 330) as never, s)
  charts.kolkata1900 = computeChart(fixedAt(KOLKATA, 330) as never, s)
  charts.kolkata1900w = computeChart(fixedAt(KOLKATA, 390) as never, s)
  // New York, 2024-11-03 01:30 EDT (the first of the two 01:30s): the clock falls back to EST at +30 min
  charts.newYork = computeChart({ ...at(NEW_YORK, 2024, 11, 3, 1, 30), offsetChoice: { offsetMinutes: -240 } } as never, s)
  // New York, 1883-11-18 12:10 EST: the city's mean time ended 10 minutes before
  charts.nyLmt = computeChart(at(NEW_YORK, 1883, 11, 18, 12, 10) as never, s)
})

const sens = (c: ChartResult): SensitivityResult => c.sensitivity!
const OFF = { s: 'off' } as const
const s0 = (k: keyof typeof charts): SensitivityResult => sens(charts[k])

/**
 * The body sizes the ladder meets in the Overview: plot widths 828 (1440) and 668 (1280); the default rows' whole stack
 * (235: the slots yield it at 1440 × 900 and 1280 × 900, IN-sandhi §2), a taller body, and a scrolling one.
 */
const BODIES: readonly [number, number][] = [
  [1068, 235],
  [908, 235],
  [908, 266],
  [908, 166],
]

/** BT1 and BT5 from the engine itself (IR-BT §2, §4), once per chart and window. */
const bt1Of = new WeakMap<ChartResult, Map<number, SensitivityWindow>>()
const bt5Of = new WeakMap<ChartResult, Map<number, WallAt>>()
function once<T>(m: WeakMap<ChartResult, Map<number, T>>, c: ChartResult, k: number, f: () => T): T {
  const byK = m.get(c) ?? new Map<number, T>()
  m.set(c, byK)
  if (!byK.has(k)) byK.set(k, f())
  return byK.get(k)!
}
const bt1 = (c: ChartResult, windowMin: WindowMin): SensitivityWindow => once(bt1Of, c, windowMin, () => sensitivityWindow({ input: c.input, settings: c.settings, windowSec: windowMin * 60 }))
const bt5 = (c: ChartResult, windowMin: WindowMin): WallAt => once(bt5Of, c, windowMin, () => wallAt({ input: c.input, settings: c.settings, ms: tickOffsets(windowMin) }))

/**
 * The layers as the card holds them (IN-sandhi §3): landed (the engine's BT1 where the window needs it, and BT5), in
 * flight, or failed. BT1 is off where the chart's lists cover the window, BT5 where the chart has no birth reading.
 */
type Layers = 'landed' | 'pending' | 'failed'
function layersOf(c: ChartResult, windowMin: WindowMin, layers: Layers): { window: Layer<SensitivityWindow>; walls: Layer<WallAt> } {
  const s = sens(c)
  const need = windowNeeded(s, windowMin)
  const held = { s: layers } as { s: 'pending' | 'failed' }
  const window: Layer<SensitivityWindow> = !need ? { s: 'off' } : layers === 'landed' ? { s: 'done', v: bt1(c, windowMin) } : held
  const walls: Layer<WallAt> = s.birthWallMs === null ? { s: 'off' } : layers === 'landed' ? { s: 'done', v: bt5(c, windowMin) } : held
  return { window, walls }
}

/**
 * The data input of a chart as the card gives it: the engine's polar words (the LAGNA row's and the vāra's), its
 * sunrise, its other clocks, its layers.
 */
function inputOf(c: ChartResult, windowMin: WindowMin, expanded = false, names: SandhiNames = NAMES, layers: Layers = 'landed'): SandhiDataInput {
  return {
    s: sens(c),
    jdUt: c.time.jdUt,
    names,
    windowMin,
    expanded,
    axisCaption: 'Times IST UTC+05:30',
    polar: polarNote(c.warnings),
    noVara: noVaraWords(polarEventText(c, 'sunrise')),
    varaBasis: varaBasisOf(c),
    clocks: otherClocks(c.time),
    ...layersOf(c, windowMin, layers),
    offsetMinutes: c.time.offsetMinutes,
    birthPart: (v) => c.vargas.charts[v]?.positions.As?.deity ?? null,
  }
}

/** The drawing data of a chart as the card builds it. */
const dataOf = (c: ChartResult, windowMin: WindowMin, expanded = false, names: SandhiNames = NAMES, layers: Layers = 'landed') => sandhiData(inputOf(c, windowMin, expanded, names, layers))

function build(c: ChartResult, windowMin: WindowMin, w: number, h: number, expanded = false, layers: Layers = 'landed') {
  const d = dataOf(c, windowMin, expanded, NAMES, layers)
  const g = sandhiGeometry(w, h, d.rows, d.bar !== null, d.clocks.length > 0)
  const base = sandhiBase(d, g, measure)
  return { d, g, base }
}

/**
 * The day ladder's names: IAST (the pāda and vāra as NAMES writes them), the reference chart's sunrise basis, the vāra's
 * words with no engine sentence, the seed lords by key, a seed picked where `picked` says so.
 */
const dayNames = (num: (s: string) => string = (x) => x, picked: DayNames['pickedAt'] = () => null): DayNames => ({
  sign: (v) => signName(v, 'iast'),
  nakshatra: (v) => nakshatraIast(v),
  pada: (v) => num(NAMES.pada(v)),
  padaShort: (v) => num(NAMES.padaShort(v)),
  vara: NAMES.vara,
  varaShort: NAMES.varaShort,
  varaBasis: 'sunrise: Hindu geometric',
  noVara: noVaraWords(null),
  seedLord: (_s, l) => l,
  num,
  pickedAt: picked,
})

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
        const { d, g } = build(charts[k], W, 1068, 235, true)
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
        expect(tilingCheck(sens(charts[k]), d.rows, W, NAMES).ok).toBe(true)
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
    // below resolution, as the engine gives it here, its name says what its drawn `<2U` says: the recorded sign lasts
    // under 2U (astro-core §1.4.3), never one of the changes (S12 review 1 of wave 3: `, one lasts under 2U`)
    expect(cell.status).toBe('belowResolution')
    expect(barCellName(cell, 'Ṣaṣṭyaṃśa', '±15 min', (x) => x)).toBe('D60 Ṣaṣṭyaṃśa Lagna: more than 16 changes within ±15 min; the recorded sign lasts under 2U')
    expect(barCellName({ varga: 'D45', status: 'belowResolution', count: 11 }, 'Akṣavedāṃśa', '±15 min', (x) => x)).toBe('D45 Akṣavedāṃśa Lagna: 11 changes within ±15 min; the recorded sign lasts under 2U')
    expect(barCellName({ varga: 'D9', status: 'unstable', count: 1 }, 'Navāṃśa', '±15 min', (x) => x)).toBe('D9 Navāṃśa Lagna: 1 change within ±15 min')
    expect(barCellName({ varga: 'D1', status: 'stable', count: 0 }, 'Rāśi', '±15 min', (x) => x)).toBe('D1 Rāśi Lagna: holds within ±15 min')
    // drawn, a capped cell that flips within ±U says `>16`; one below resolution, as capped cells are, `<2U`
    const wide = [{ x0: 0, y0: 0, x1: 200, y1: 20 }]
    expect(cellWords([{ ...cell, status: 'unstable' }], wide, measure)).toEqual([{ key: 'D60', suffix: '>16' }])
    expect(cellWords([cell], wide, measure)).toEqual([{ key: 'D60', suffix: cell.status === 'belowResolution' ? '<2U' : '>16' }])
    const row = rowSegments(capped.facts.find((f) => f.varga === 'D60')!, 900000, 1800000)
    expect(row.filter((x) => x.listed)).toHaveLength(1)
  })

  it('a cell always says its key in Latin digits; its count is in the display numerals', () => {
    const cell = { varga: 'D60', status: 'unstable' as const, count: 11 }
    const box = (w: number) => [{ x0: 0, y0: 0, x1: w, y1: 20 }]
    expect(cellWords([cell], box(80), measure)).toEqual([{ key: 'D60', suffix: '11' }])
    expect(cellWords([cell], box(20), measure)).toEqual([{ key: 'D60', suffix: null }])
    const deva = (s: string): string => s.replace(/[0-9]/g, (x) => String.fromCharCode(0x966 + Number(x)))
    expect(cellWords([cell], box(80), measure, deva)).toEqual([{ key: 'D60', suffix: '११' }])
    expect(cellWords([{ ...cell, count: null }], box(80), measure, deva)).toEqual([{ key: 'D60', suffix: '>१६' }])
    expect(cellWords([{ ...cell, status: 'belowResolution' }], box(80), measure, deva)).toEqual([{ key: 'D60', suffix: '<२U' }])
    expect(cellWords([{ ...cell, status: 'stable', count: 0 }], box(80), measure)).toEqual([{ key: 'D60', suffix: null }])
  })

  it('beyond the polar limit the bracket is the Moon rows′: its ends come from the rāśi, nakṣatra and pāda, never the vāra', () => {
    // the Tromsø chart has no sunrise that day (no vāra): give it the reference chart's vāra, its edges a second either
    // side of t₀, nearer than any Moon row's, so a bracket that read the vāra would end there
    const polar = sens(charts.polar)
    const vara = sens(charts.ref).facts.find((f) => f.fact === 'vara')!
    const s: SensitivityResult = { ...polar, facts: [...polar.facts.filter((f) => f.fact !== 'vara'), { ...vara, prevMs: -1000, nextMs: 1000, changes: [] }] }
    const d = sandhiData({
      s,
      jdUt: charts.polar.time.jdUt,
      names: NAMES,
      windowMin: 30,
      expanded: false,
      axisCaption: 'Times CET UTC+01:00',
      polar: polarNote(charts.polar.warnings),
      varaBasis: varaBasisOf(charts.polar),
      clocks: [],
      window: OFF,
      walls: OFF,
    })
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
    const { d } = build(c, 30, 1068, 235)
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
    const r1 = tilingCheck(overlap, [], 30, NAMES)
    expect(r1.ok).toBe(false)
    expect(r1.withheldText).toContain('overlapping changes')
    const gap: SensitivityResult = { ...s, facts: s.facts.map((f) => (f === d9 ? { ...f, changes: f.changes!.filter((c) => c.atMs !== f.prevMs) } : f)) }
    const r2 = tilingCheck(gap, [], 30, NAMES)
    expect(r2.ok).toBe(false)
    expect(r2.withheldText).toContain('a gap in the tiling')
    // the sentence closes on the companions that stay, each named as what it is: the slots are charts, not a table
    expect(withheldSentence(r2, WITHHELD_COMPANION.time)).toBe(`Instrument withheld: ${r2.withheldText}. The three charts above are the engine's output.`)
    expect(withheldSentence(r2, WITHHELD_COMPANION.day)).toBe(`Instrument withheld: ${r2.withheldText}. The Grahas table below is the engine's output.`)
  })

  it('under Devanagari numerals every figure the drawing writes, titles or names is in Devanagari digits; the varga keys keep theirs (IN-sandhi §5)', () => {
    const deva = (x: string): string => toNumerals(x, 'devanagari')
    const names: SandhiNames = { ...NAMES, pada: (v) => `${nakshatraIast(Math.floor(v / 4))} ${deva(String((v % 4) + 1))}`, padaShort: (v) => deva(String((v % 4) + 1)), clock: { numerals: 'devanagari' }, num: deva }
    const latin = (t: string | undefined): boolean => t !== undefined && /[0-9]/.test(t.replace(/\bD\d{1,2}\b/g, ''))
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of [15, 30, 120] as const)
        for (const expanded of [false, true]) {
          const d = dataOf(charts[k], W, expanded, names)
          const g = sandhiGeometry(1068, 235, d.rows, d.bar !== null)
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
  it('a stretch says `until` where it ends at a flip and `from` where it begins at one, each by its own clock reading: at U = 0 and at ±120 min on the reference chart, with BT1 landed and with BT1 failed', () => {
    const said = (c: ChartResult, W: WindowMin, id: string, l: Layers = 'landed'): string =>
      rowSpoken(
        dataOf(c, W, false, NAMES, l).rows.find((r) => r.id === id)!,
        sens(c),
        W,
        {},
      )
    // U = 0 (an exact time): BT1 lists the window; the birth segment ends at the D9's change at +2:33 (04:54:33)
    expect(sens(charts.exact).uncertaintySec).toBe(0)
    expect(said(charts.exact, 5, 'lagna-D9')).toBe('D9 Navāṃśa Lagna, ±5\u00a0min: Dhanus · Rākṣasa, until 04:54:33, as recorded; Makara · Deva, from 04:54:33')
    expect(said(charts.exact, 5, 'lagna-D45')).toBe(
      'D45 Akṣavedāṃśa Lagna, ±5\u00a0min: Karka · Brahmā, until 04:48:50; Siṃha · Śiva, from 04:48:50 until 04:51:42; Kanyā · Viṣṇu, from 04:51:42 until 04:54:33, as recorded; Tulā · Brahmā, from 04:54:33',
    )
    expect(said(charts.exact, 5, 'lagna-D1')).toBe('D1 Rāśi Lagna, ±5\u00a0min: Karka, through the window, as recorded')
    // ±120 min at U = 15 min: BT1 lists the D1 Lagna's changes at 03:27:32 and 05:36:57 and the vāra's at its sunrise
    expect(said(charts.ref, 120, 'lagna-D1')).toBe('D1 Rāśi Lagna, ±120\u00a0min: Mithuna, until 03:27:32; Karka, from 03:27:32 until 05:36:57, as recorded; Siṃha, from 05:36:57')
    expect(said(charts.ref, 120, 'vara')).toBe('Vāra, ±120\u00a0min (sunrise: Hindu geometric): Śanivāra, until 06:00:42, as recorded; Ravivāra, from 06:00:42')
    // each Moon row says its basis with its name, as the vāra says its sunrise (T1-06 MOON, `each with its basis tag`;
    // R22): the chart's own Moon, not the calendar basis
    expect(said(charts.ref, 120, 'moonSign')).toBe('Moon rāśi, ±120\u00a0min (basis: chart): Karka, through the window, as recorded')
    expect(['moonSign', 'moonNakshatra', 'moonPada'].map((id) => said(charts.ref, 30, id).split(')')[0])).toEqual(['Moon rāśi, ±30\u00a0min (basis: chart', 'Moon nakṣatra, ±30\u00a0min (basis: chart', 'Moon pāda, ±30\u00a0min (basis: chart'])
    // the Delhi chart (Settings U): the D10 row over ±15 min
    expect(said(charts.c2, 15, 'lagna-D10')).toBe(
      'D10 Daśāṃśa Lagna, ±15\u00a0min: Tulā · Varuṇa, until 17:23:57; Vṛścika · Vāyu, from 17:23:57 until 17:37:31, as recorded; Dhanus · Kubera, from 17:37:31',
    )
    // BT1 failed: each row reads the chart's lists, and the edges of the birth's own value (03:27:32, 05:36:57) bound
    // the stretches not listed, each named once by its own reading (IN-sandhi §3)
    expect(said(charts.exact, 5, 'lagna-D9', 'failed')).toBe('D9 Navāṃśa Lagna, ±5\u00a0min: Dhanus · Rākṣasa, until 04:54:33, as recorded; not listed after 04:54:33')
    expect(said(charts.exact, 5, 'lagna-D45', 'failed')).toBe(
      'D45 Akṣavedāṃśa Lagna, ±5\u00a0min: not listed before 04:51:42; Kanyā · Viṣṇu, from 04:51:42 until 04:54:33, as recorded; not listed after 04:54:33',
    )
    expect(said(charts.exact, 5, 'lagna-D1', 'failed')).toBe('D1 Rāśi Lagna, ±5\u00a0min: Karka, through the window, as recorded')
    expect(said(charts.ref, 120, 'lagna-D1', 'failed')).toBe('D1 Rāśi Lagna, ±120\u00a0min: not listed before 03:27:32; Karka, from 03:27:32 until 05:36:57, as recorded; not listed after 05:36:57')
    expect(said(charts.ref, 120, 'vara', 'failed')).toBe('Vāra, ±120\u00a0min (sunrise: Hindu geometric): Śanivāra, until 06:00:42, as recorded; not listed after 06:00:42')
    expect(said(charts.ref, 30, 'lagna-D9', 'failed')).toBe(
      'D9 Navāṃśa Lagna, ±30\u00a0min: not listed before −15:00; Vṛścika · Manuṣya, until 04:40:14; Dhanus · Rākṣasa, from 04:40:14 until 04:54:33, as recorded; Makara · Deva, from 04:54:33; not listed after +15:00',
    )
    expect(said(charts.c2, 15, 'lagna-D10', 'failed')).toBe(
      'D10 Daśāṃśa Lagna, ±15\u00a0min: not listed before 17:23:57; Vṛścika · Vāyu, from 17:23:57 until 17:37:31, as recorded; not listed after 17:37:31',
    )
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
    const titles = (c: ChartResult, W: WindowMin, id: string, l: Layers = 'landed'): string[] => {
      const d = dataOf(c, W, false, NAMES, l)
      const r = d.rows.find((x) => x.id === id)!
      return r.segments.map((g) => segmentTitle(r, g, W, (x) => x, d.unlistedTitle))
    }
    // BT1 landed: the first stretch holds from −W or earlier, the last until after +W
    expect(titles(charts.ref, 120, 'lagna-D1')).toEqual([
      'D1 Rāśi Lagna Mithuna from −2:00:00 or earlier until −1:24:27',
      'D1 Rāśi Lagna Karka from −1:24:27 until +0:44:57 · as recorded',
      'D1 Rāśi Lagna Siṃha from +0:44:57 until after +2:00:00',
    ])
    // a Moon row's titles name its basis, as the vāra's name its sunrise (T1-06 MOON, `each with its basis tag`; R22)
    expect(titles(charts.ref, 120, 'moonSign')).toEqual(['Moon rāśi Karka from before −2:00:00 until after +2:00:00 · as recorded · basis: chart'])
    expect(titles(charts.ref, 30, 'lagna-D9')).toEqual([
      'D9 Navāṃśa Lagna Tulā · Deva from −30:00 or earlier until −26:09',
      'D9 Navāṃśa Lagna Vṛścika · Manuṣya from −26:09 until −11:45',
      'D9 Navāṃśa Lagna Dhanus · Rākṣasa from −11:45 until +2:33 · as recorded',
      'D9 Navāṃśa Lagna Makara · Deva from +2:33 until +16:46',
      'D9 Navāṃśa Lagna Kumbha · Manuṣya from +16:46 until after +30:00',
    ])
    expect(titles(charts.ref, 120, 'vara')).toEqual([
      'Vāra Śanivāra from before −2:00:00 until +1:08:42 · as recorded · sunrise: Hindu geometric',
      'Vāra Ravivāra from +1:08:42 until after +2:00:00 · sunrise: Hindu geometric',
    ])
    // BT1 failed: the chart's lists; where listing stops a stretch's end reads `−15:00 or earlier` / `after +15:00`
    expect(titles(charts.ref, 30, 'lagna-D9', 'failed')).toEqual([
      'changes over the window could not be computed: the rows list the changes within ±15\u00a0min',
      'D9 Navāṃśa Lagna Vṛścika · Manuṣya from −15:00 or earlier until −11:45',
      'D9 Navāṃśa Lagna Dhanus · Rākṣasa from −11:45 until +2:33 · as recorded',
      'D9 Navāṃśa Lagna Makara · Deva from +2:33 until after +15:00',
      'changes over the window could not be computed: the rows list the changes within ±15\u00a0min',
    ])
    expect(titles(charts.ref, 120, 'lagna-D1', 'failed')[1]).toBe('D1 Rāśi Lagna Karka from −1:24:27 until +0:44:57 · as recorded')
    // in the drawing (the sixteen shown too): no stretch draws a `<title>`, on its fill or its words, and the plot's
    // pointer title over the stretch, at its middle and over its words, is its title (SCOPE C36, IN-sandhi §4); the
    // recorded one says `· as recorded`
    for (const W of WINDOW_PRESETS_MIN) {
      const { d, g: geo, base } = build(charts.ref, W, 1068, 235, true)
      const wMs = W * 60000
      const FILL = /^(inst-seg-a|inst-seg-b|sl-unl)$/
      for (const r of d.rows)
        r.segments.forEach((g, i) => {
          const t = segmentTitle(r, g, W, (x) => x, d.unlistedTitle)
          const fills = base.static.filter((m) => m.t === 'rect' && FILL.test(m.cls) && m.data?.row === r.id && Math.abs(m.x - xOf(geo, W, g.from)) < 1e-6)
          const words = base.text.find((x) => x.id === `${g.listed ? 'val' : 'unl'}-${r.id}-${i}`)
          const lane = geo.rows.find((b) => b.id === r.id)!
          expect(fills, `±${W} ${r.id} ${i}`).toHaveLength(1)
          expect([fills[0]!.title, words?.title], `±${W} ${r.id} ${i}`).toEqual([undefined, undefined])
          expect(stretchTitleAt(d, geo, (xOf(geo, W, g.from) + xOf(geo, W, g.to)) / 2, lane.y + lane.h / 2), `±${W} ${r.id} ${i}`).toBe(t)
          if (words) expect(stretchTitleAt(d, geo, (words.box.x0 + words.box.x1) / 2, (words.box.y0 + words.box.y1) / 2), `±${W} ${r.id} ${i} over its words`).toBe(t)
          if (!g.listed) return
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
    expect(captionRungs(s, '17:30', 'IST')).toEqual([
      'which facts may differ within the assumed ±5 min of 17:30 IST',
      'facts that may differ within the assumed ±5 min',
      'facts that may differ',
      'facts may differ',
    ])
    expect([uTag(s), uRuleTag(s)]).toEqual(['U assumed ±5 min', 'U assumed ±5 min, from Settings'])
    const d = dataOf(charts.c2, 15)
    expect(d.uText).toBe('U assumed ±5 min')
    expect(d.unlistedTitle).toBe('changes over the window could not be computed: the rows list the changes within the assumed ±5\u00a0min')
    const { base } = build(charts.c2, 15, 1068, 235)
    expect(base.text.find((t) => t.id === 'bar-u')?.text).toBe('U assumed ±5 min')
    const r = sens(charts.ref)
    expect([captionRungs(r, '04:52', 'IST')[0], uTag(r), uRuleTag(r)]).toEqual(['which facts may differ within ±15 min of 04:52 IST', 'U ±15 min', 'U recorded ±15 min'])
    // the rule line's tags in T1-06's order: U and where it comes from, the Moon rows' basis (titled with which Moon),
    // the ayanāṃśa and the vāra's sunrise (R22: T1-06's `[basis: chart]` was once left out as part of the U tag)
    const tags = ruleTags(r, 'Lahiri', 'sunrise: Hindu geometric')
    expect(tags.map((t) => [t.text, t.kind])).toEqual([
      ['U recorded ±15\u00a0min', 'variant'],
      ['basis: chart', 'convention'],
      ['Lahiri', 'variant'],
      ['sunrise: Hindu geometric', 'variant'],
    ])
    expect(tags[1]!.title).toBe('The Moon rows are on the chart’s basis: the chart’s own Moon under the chart’s ayanāṃśa, Lahiri, as the Lagna rows are, never the calendar ayanāṃśa of Settings')
    expect(ruleTags(s, 'Lahiri', 'sunrise: Hindu geometric')[0]!.text).toBe('U assumed ±5\u00a0min, from Settings')
  })

  it('a label left out for want of room is named in the note (its words, then the count, then `+N`, never dropped; SCOPE C21, C64), and no `+N` follows a figure (C86)', () => {
    const rungs = captionRungs(sens(charts.ref), '10:30', 'IST')
    const left = ['the War time −1:00:00 chip', 'the P2 +4:12 tag']
    expect(leftOutText([])).toBeNull()
    expect(leftOutText(left)).toBe('Not drawn for want of room: the War time −1:00:00 chip; the P2 +4:12 tag')
    expect(leftNoteRungs(rungs, [], (x) => x)).toEqual(rungs)
    // (the rungs write U with a no-break space: `±15\u00a0min`)
    expect(rungs.slice(0, 2)).toEqual(['which facts may differ within ±15\u00a0min of 10:30 IST', 'facts that may differ within ±15\u00a0min'])
    expect(leftNoteRungs(rungs, left.slice(0, 1), (x) => x)).toEqual([
      `${rungs[0]!} · Not drawn for want of room: the War time −1:00:00 chip`,
      `${rungs[0]!} · 1 not drawn for want of room`,
      `${rungs[0]!} · 1 not drawn`,
      `${rungs[1]!} · 1 not drawn for want of room`,
      `${rungs[1]!} · 1 not drawn`,
      'facts that may differ · 1 not drawn for want of room',
      'facts that may differ · 1 not drawn',
      'facts may differ · 1 not drawn for want of room',
      'facts may differ · 1 not drawn',
      // the kit's compact `+N` last (C64): the narrowest rung still says that something is left out
      ...rungs.map((r) => `${r} · +1`),
    ])
    expect(leftNoteRungs(rungs, left, (x) => x).at(-1)).toBe('facts may differ · +2')
    // the count in the display's numerals. A trial's words go last: its first rung keeps `not the recorded time` with
    // the words, then the count, then alone, and only then shortens (S12 review 1 read `Trial +1:00 · 1 not drawn`, the
    // trial's own words gone before the count)
    const deva = (x: string) => toNumerals(x, 'devanagari')
    const trial = trialRungs(252000, deva)
    const tr = leftNoteRungs(trial, left, deva, true)
    expect(tr).toEqual([
      `${trial[0]!} · ${deva('Not drawn for want of room: the War time −1:00:00 chip; the P2 +4:12 tag')}`,
      `${trial[0]!} · २ not drawn for want of room`,
      `${trial[0]!} · २ not drawn`,
      // the compact count after a word, `+२`; after the bare offset, which ends in a figure, `२ not drawn`, where `+२`
      // read as an addend to the offset (SCOPE C86; S12 review 1 of wave 4 read `Trial +१:०० · +१`)
      `${trial[0]!} · +२`,
      `${trial[1]!} · +२`,
      `${trial[2]!} · २ not drawn`,
    ])
    expect(trial[2]).toBe(deva('Trial +4:12'))
    expect(trial[0]).toBe(`${deva('Trial +4:12')} · not the recorded time`)
    // each rung as the trial's own words (drawn in --caution at 500) and the left-out words after them (the plain note)
    expect(tr.map((x) => noteSplit(x, trial))).toEqual([
      { own: trial[0], tail: ` · ${deva('Not drawn for want of room: the War time −1:00:00 chip; the P2 +4:12 tag')}` },
      { own: trial[0], tail: ' · २ not drawn for want of room' },
      { own: trial[0], tail: ' · २ not drawn' },
      { own: trial[0], tail: ' · +२' },
      { own: trial[1], tail: ' · +२' },
      { own: trial[2], tail: ' · २ not drawn' },
    ])
    // no rung of any ladder puts `+N` after a figure (the kit's C86 guard, `plusAfterFigure`, on the words alone)
    const addend = /[0-9०-९][\s·]*\+[0-9०-९]+$/u
    for (const ladder of [leftNoteRungs(rungs, left, (x) => x), leftNoteRungs(rungs, left.slice(0, 1), deva), tr, leftNoteRungs(trialRungs(-60000, (x) => x), left.slice(0, 1), (x) => x, true)])
      for (const r of ladder) expect(addend.test(r), r).toBe(false)
    // the header keeps room for the last rung and the count (at 1440 the Bombay chart at ±30 min fell to `facts may
    // differ` when it kept room for `facts that may differ` alone: e2e run S12-green-r1); without them, as before; in a
    // trial for the trial's last rung with the compact count (C64; after the offset's figure `२ not drawn`, C86), the rest
    // of the count gone first
    expect(noteKeep(rungs, false, 1)).toBe('facts may differ · 1 not drawn')
    expect(noteKeep(trial, true, 2, deva)).toBe(`${deva('Trial +4:12')} · २ not drawn`)
    expect(noteKeep(trial, true, 0, deva)).toBe(deva('Trial +4:12'))
    expect(noteKeep(rungs, false)).toBe('facts that may differ')
    // the kept rung is a rung of the note's list, so the note can be held at it once the header steps down (S12 review
    // 1: at 1366 the stepped-down header left the note `facts that may differ within ±15 min`, more than 1440's)
    expect(leftNoteRungs(rungs, left, (x) => x)).toContain(noteKeep(rungs, false, 2))
    expect(tr).toContain(noteKeep(trial, true, 2, deva))
    expect(rungs).toContain(noteKeep(rungs, false))
  })

  it('the Daśā chip: U as the duration formatter writes it, the seed change in its place where the nakṣatra changes within ±U, and a Lagna seed named with no `at +U`', () => {
    // a Settings U of 400 s: `at +6 min 40 s`, never a truncated `+6 min`; −3.846 d per minute × 400/60 min = −25.6 d
    const u = sens(charts.u400)
    expect([u.uncertaintySec, u.uncertaintySource]).toEqual([400, 'settings'])
    // and said as assumed where U is the Settings default (W9): `at the assumed +6 min 40 s`
    expect(dashaChip(charts.u400.dashas.vimshottari?.seedSensitivity, u, {})?.rungs[0]).toBe('Viṃśottarī −3.8 d per +1 min · −25 d at the assumed +6 min 40 s')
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
    expect(build(charts.ref, 5, 908, 235).base.text.filter((x) => x.id.startsWith('bra-')).map((x) => x.text)).toEqual(['Shown rows hold as recorded', 'D45 −0:17', '+2:33 D9', 'min:s'])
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
  // the clocks a text names, earliest first (the engine lists them in its own order)
  const names = (t: (typeof row)[number]) => inside.filter((k) => t.text.split(' · ').some((p) => p.startsWith(`${k.short} `))).sort((a, b) => a.ms - b.ms)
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
  it('a vāra change to or from null bounds a stretch of its own, drawn and said in the engine’s words (W4, W17: `no sunrise at this place`, the Pañcāṅga’s); the probe there says `no vāra`', () => {
    // to null: Guruvāra until 11:10:51 (+10:51), then no sunrise
    const s = sens(charts.noVaraAfter)
    const vara = s.facts.find((f) => f.fact === 'vara')!
    expect(vara.changes?.map((c) => [c.atMs, c.from, c.to])).toEqual([[651084, 4, null]])
    const r = rowOf(charts.noVaraAfter, 30, 'vara')
    expect(r.segments.map((g) => [g.listed, g.value, g.birth])).toEqual([
      [true, 4, true],
      [true, null, false],
    ])
    // BT1 failed: the chart's list stops at +15:00
    expect(
      dataOf(charts.noVaraAfter, 30, false, NAMES, 'failed')
        .rows.find((x) => x.id === 'vara')!
        .segments.map((g) => [g.listed, g.value, g.birth]),
    ).toEqual([
      [true, 4, true],
      [true, null, false],
      [false, null, false],
    ])
    expect(valueAt(r, 720000)).toBeNull()
    expect(segmentAt(r, 720000)?.listed).toBe(true)
    // this chart's notes name only the next sunrise missing (`missing: nextSunrise`): no sentence of the engine's for
    // this day, so the words are the clause alone and the title has no sentence
    expect(polarEventText(charts.noVaraAfter, 'sunrise')).toBeNull()
    expect(rowSpoken(r, s, 30, {})).toBe('Vāra, ±30\u00a0min (sunrise: Hindu geometric): Guruvāra, until 11:10:51, as recorded; no sunrise at this place, from 11:10:51')
    expect(probeText(s, dataOf(charts.noVaraAfter, 30).rows, 720000, {})).toBe('plus 12 minutes, 11:12:00: no vāra; 3 others as recorded')
    const { d, g, base } = build(charts.noVaraAfter, 30, 1068, 139)
    expect(auditScene(base).problems).toEqual([])
    const words = base.text.find((t) => t.id === 'val-vara-1')
    expect(words?.text).toBe('no sunrise at this place')
    expect(stretchTitleAt(d, g, (words!.box.x0 + words!.box.x1) / 2, (words!.box.y0 + words!.box.y1) / 2)).toBe('Vāra: no sunrise at this place, from +10:51 until after +30:00 · sunrise: Hindu geometric')
    expect(tilingCheck(s, d.rows, 30, NAMES).ok).toBe(true)
    expect(g.rows.map((x) => x.id)).toContain('vara')
    // from null: no sunrise until 01:18:00 (−6:59), then Ravivāra
    const b = sens(charts.noVaraBefore)
    expect(b.facts.find((f) => f.fact === 'vara')!.changes?.map((c) => [c.atMs, c.from, c.to])).toEqual([[-419940, null, 0]])
    const rb = rowOf(charts.noVaraBefore, 30, 'vara')
    expect(rowSpoken(rb, b, 30, {})).toBe('Vāra, ±30\u00a0min (sunrise: Hindu geometric): no sunrise at this place, until 01:18:00; Ravivāra, from 01:18:00, as recorded')
    expect(valueAt(rb, -600000)).toBeNull()
    expect(probeText(b, dataOf(charts.noVaraBefore, 30).rows, -720000, {})).toBe('minus 12 minutes, 01:13:00: no vāra; 3 others as recorded')
    expect(auditScene(build(charts.noVaraBefore, 30, 1068, 139).base).problems).toEqual([])
  })

  it('beyond the polar limit the LAGNA row reads the engine’s own note (W4, W17); a day with no vāra fact, the engine’s clause as the Pañcāṅga says it, its sentence the title', () => {
    const note = charts.polar.warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message
    expect(note).toBe('Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump')
    const d = dataOf(charts.polar, 30)
    expect(d.rows.find((r) => r.id === 'lagna-polar')?.message).toBe(note)
    // the engine's panchanga §7 note for this Vedic day (the Pañcāṅga's Vāra row reads the same, model planetFacts
    // `polarEventText`): the clause on the lane, the sentence in its title
    const sunrise = charts.polar.warnings.find((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('panchanga §7'))?.message
    expect(sunrise).toBe('The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are not computed: this Vedic day has no sunrise at this place.')
    const vara = d.rows.find((r) => r.id === 'vara')!
    expect([vara.message, vara.messageTitle]).toEqual(['no sunrise at this place', sunrise])
    expect(vara.message).toBe(NO_SUNRISE)
    const { base } = build(charts.polar, 30, 1068, 139)
    const msg = base.text.find((t) => t.id === 'msg-vara')
    expect([msg?.text, msg?.title]).toEqual(['no sunrise at this place', sunrise])
    // a chart with no engine sentence for it says the clause alone, untitled
    expect(noVaraWords(null)).toEqual({ label: 'no sunrise at this place', short: 'no vāra', title: null })
    expect(polarNote(charts.ref.warnings)).toBeNull()
  })

  it('other clocks: each line inside the window at x(offsetMinutes − a.offsetMinutes), its tag at it; the others edge chips at either end; the row under the bracket; only the clocks kept then and there (SCOPE C87)', () => {
    // [chart, its zone's offset, its clocks, their spoken line, [W, width, tags, edge chips, left out]]: what is left
    // out is named (SCOPE C21, IN-sandhi §5), a chip beyond the window or a tag in it, nearest t₀ first
    const charts3: [ChartKey, number, [string, number][], string, [WindowMin, number, string[], string[], string[]][]][] = [
      [
        // Bombay 1900 on UTC+05:30: Madras time, the city's mean time and Bombay time; no war time and no Calcutta
        // time (kept within 50 km of Calcutta). At ±15 the chip of the two beyond the window has no room right of the
        // Madras tag and is left out; at ±30 the right chip keeps the nearer, the LMT; at ±60 the LMT and Bombay lines
        // (3.7 px apart at 1068) are tagged one by one, the shared tag having no room on either side, and at 908 the
        // LMT tag has no room either
        'bombay1900',
        330,
        [
          ['Madras time', 530000],
          ['LMT', 2308174],
          ['Bombay time', 2340000],
        ],
        'Other clocks, the recorded clock reading on each: Madras time +8:50; Local Mean Time of birthplace +38:28; Bombay time +39:00',
        [
          [5, 1068, [], ['Madras time +8:50 · LMT +38:28 · Bombay time +39:00'], []],
          [15, 1068, ['Madras time +8:50'], [], ['the LMT +38:28 chip', 'the Bombay time +39:00 chip']],
          [30, 1068, ['Madras time +8:50'], ['LMT +38:28'], ['the Bombay time +39:00 chip']],
          [30, 908, ['Madras time +8:50'], ['LMT +38:28'], ['the Bombay time +39:00 chip']],
          [60, 1068, ['Madras time +8:50', 'LMT +38:28', 'Bombay time +39:00'], [], []],
          [60, 908, ['Madras time +8:50', 'Bombay time +39:00'], [], ['the LMT +38:28 tag']],
        ],
      ],
      [
        // Calcutta 1900 on UTC+05:30: Calcutta time and the city's mean time 7 s apart behind it, a chip at the left
        // end beyond the window, Madras time ahead
        'kolkata1900',
        330,
        [
          ['Madras time', 530000],
          ['Calcutta time', -1400000],
          ['LMT', -1407130],
        ],
        'Other clocks, the recorded clock reading on each: Madras time +8:50; Calcutta time −23:20; Local Mean Time of birthplace −23:27',
        [
          [5, 1068, [], ['Calcutta time −23:20 · LMT −23:27', 'Madras time +8:50'], []],
          [15, 908, ['Madras time +8:50'], ['Calcutta time −23:20 · LMT −23:27'], []],
          [30, 1068, ['LMT −23:27 · Calcutta time −23:20', 'Madras time +8:50'], [], []],
        ],
      ],
      [
        // Calcutta 1900 on UTC+06:30 (war time's offset): IST, an hour behind, is among the clocks; at ±60 the chip of
        // IST and Madras time has no room right of the shared tag at 1068 and is left out, and at 908 keeps IST
        'kolkata1900w',
        390,
        [
          ['LMT', 2192870],
          ['Calcutta time', 2200000],
          ['IST', 3600000],
          ['Madras time', 4130000],
        ],
        'Other clocks, the recorded clock reading on each: Local Mean Time of birthplace +36:32; Calcutta time +36:40; Indian Standard Time +1:00:00; Madras time +1:08:50',
        [
          [30, 1068, [], ['LMT +36:32 · Calcutta time +36:40 · IST +1:00:00 · Madras time +1:08:50'], []],
          [60, 1068, ['LMT +36:32 · Calcutta time +36:40'], [], ['the IST +1:00:00 chip', 'the Madras time +1:08:50 chip']],
          [60, 908, ['LMT +36:32 · Calcutta time +36:40'], ['IST +1:00:00'], ['the Madras time +1:08:50 chip']],
        ],
      ],
    ]
    for (const [key, off, want, spoken, cases] of charts3) {
      const c = charts[key]
      expect(c.time.offsetMinutes, key).toBe(off)
      const clocks = otherClocks(c.time)
      expect(clocks.map((k) => [k.short, k.ms]), key).toEqual(want)
      for (const k of clocks) expect(k.ms).toBe(Math.round((off - c.time.historicalAlternatives.find((a) => a.offsetMinutes === k.offsetMinutes)!.offsetMinutes) * 60000))
      expect(otherClocksSpoken(clocks)).toBe(spoken)
      for (const [W, w, tags, edges, left] of cases) {
        const at = `${key} ±${W} ${w}`
        const { d, g, base } = build(c, W, w, 246)
        expect(labelsLeftOut(base, d, []), at).toEqual(left)
        expect(naturalH(d.rows, true, true)).toBe(naturalH(d.rows, true) + 16)
        expect(g.clocksY).toBe(g.bracketY + 14 + 2)
        const a = auditScene(base)
        expect(a.problems, at).toEqual([])
        expect(a.timeErrMax).toBeLessThanOrEqual(1)
        const lines = base.static.filter((m) => m.cls === 'sl-alt')
        const inside = clocks.filter((k) => Math.abs(k.ms) < W * 60000)
        expect(lines, at).toHaveLength(inside.length)
        for (const k of inside) {
          const m = lines.find((l) => l.data?.clock === k.short)!
          expect(m.t).toBe('path')
          if (m.t !== 'path') continue
          // every piece of the line stands at x(ms), the F4 frame's x of the clock's instant
          for (const p of m.pieces.flat()) expect(Math.abs(p[0] - xOf(g, W, k.ms))).toBeLessThan(1e-9)
          expect(m.frame && 'v' in m.frame ? Math.abs((m.frame.v - c.time.jdUt) * 86_400_000 - k.ms) : NaN).toBeLessThan(1)
        }
        const words = base.text.filter((t) => t.cls === 'sl-alt-t')
        expect(words.map((t) => t.text).sort(), at).toEqual([...tags, ...edges].sort())
        expect(base.static.filter((m) => m.cls === 'sl-alt-arw'), at).toHaveLength(edges.length)
        // a chip at the end its clocks lie beyond: the earlier at the plot's left end, the later at its right
        for (const t of words.filter((x) => edges.includes(x.text))) {
          const early = clocks.filter((k) => t.text.split(' · ').some((p) => p.startsWith(`${k.short} `))).every((k) => k.ms < 0)
          expect(early ? t.box.x0 - g.x0 : g.x1 - t.box.x1, `${at} ${t.text}`).toBeLessThan(20)
        }
        expect(base.text.find((t) => t.id === 'alt-k')?.text).toBe('Other clocks')
        clocksRowRules(base, g, W, inside)
      }
    }
  })

  it('other clocks: lines whose tags would meet share one tag beside them (Madras time and the LMT of Madras, 3.16 s apart)', () => {
    const c = charts.madras1900
    // Madras 1900 on UTC+05:30: Madras time and the city's own mean time alone (SCOPE C87: no Calcutta, Bombay or war
    // time there and then)
    expect(otherClocks(c.time).map((k) => [k.short, k.ms])).toEqual([
      ['Madras time', 530000],
      ['LMT', 533160],
    ])
    const cases: [WindowMin, number, string[], string[]][] = [
      [5, 1068, [], ['Madras time +8:50 · LMT +8:53']],
      [15, 1068, ['Madras time +8:50 · LMT +8:53'], []],
      [15, 908, ['Madras time +8:50 · LMT +8:53'], []],
      [30, 1068, ['Madras time +8:50 · LMT +8:53'], []],
      [60, 908, ['Madras time +8:50 · LMT +8:53'], []],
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
    expect(build(charts.ref, 30, 1068, 235).g.clocksY).toBeNull()
    expect(otherClocks(charts.ref.time)).toEqual([])
  })

  it('other clocks: Madras time only for readings in 1870-1905 (SCOPE C123), at any place; in zone mode then it is the chart’s own clock, so not another', () => {
    // after 1905: the clocks kept then and there, no Madras time
    expect(otherClocks(charts.bombay.time).map((k) => [k.short, k.ms])).toEqual([
      ['LMT', 2308174],
      ['Bombay time', 2340000],
    ])
    expect(otherClocksSpoken(otherClocks(charts.bombay.time))).toBe('Other clocks, the recorded clock reading on each: Local Mean Time of birthplace +38:28; Bombay time +39:00')
    expect(otherClocks(charts.madras.time).map((k) => [k.short, k.ms])).toEqual([['LMT', 533160]])
    expect(otherClocks(charts.kolkata47.time).map((k) => [k.short, k.ms])).toEqual([
      ['Calcutta time', -1400000],
      ['LMT', -1407130],
    ])
    expect(otherClocks(charts.kolkata43.time).map((k) => [k.short, k.ms])).toEqual([
      ['LMT', 2192870],
      ['Calcutta time', 2200000],
      ['IST', 3600000],
    ])
    // in 1900: Madras time at Bombay and Calcutta as at Madras (no city radius: the railway and telegraph clock)
    for (const k of ['bombay1900', 'madras1900', 'kolkata1900', 'kolkata1900w'] as const) expect(otherClocks(charts[k].time).some((x) => x.short === 'Madras time'), k).toBe(true)
    // in zone mode then, Asia/Kolkata reads Madras time (UTC+05:21:10): the chart's own clock, never another
    const own = computeChart(at({ ...(states.reference!.input as { place: object }).place }, 1900, 3, 10, 10, 30) as never, mergeCalcSettings({}))
    expect(own.time.offsetMinutes).toBeCloseTo(321 + 10 / 60, 9)
    expect(otherClocks(own.time).map((k) => k.short)).toEqual(['LMT', 'IST'])
  })
})

describe('Sandhi Ladder: the pins’ tags (IN-sandhi §4)', () => {
  it('a pin’s tag keeps 8 px from every other text of its band (the t₀ label too), in --text-2 at 500', () => {
    expect([PIN_TAG_GAP, PIN_TAG_WEIGHT]).toEqual([8, 500])
    let placed = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of [5, 15, 30] as const) {
        const { d, g, base } = build(charts[k], W, 1068, k === 'polar' ? 139 : 235)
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
    const g = sandhiGeometry(1068, 235, rows, false)
    const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, g, measure)
    expect(auditScene(scene).problems).toEqual([])
    const outline = scene.static.filter((m) => m.cls === 'sl-picked')
    expect(outline).toHaveLength(1)
    const lane = g.rows.find((r) => r.id === 'dasha-vimshottari')!
    // 1.5 px inside the stretch's lane box (its row less LANE_INSET top and bottom)
    if (outline[0]!.t === 'rect') expect([outline[0]!.y, outline[0]!.h, outline[0]!.title]).toEqual([lane.y + LANE_INSET + 0.75, lane.h - 2 * LANE_INSET - 1.5, vim.segments[0]!.title])
    // the stretch is narrow (00:00 to 00:23:50 of the day): its words are `Sa · picked` where they fit, else `Sa`
    const words = scene.text.find((t) => t.id === 'val-dasha-vimshottari-0')
    expect(['Sa · picked', 'Sa', undefined]).toContain(words?.text)
    expect(scene.counts.picked).toBe(1)
  })
})

describe('Sandhi Ladder: the scene audits', () => {
  it('every chart, window and body size audits clean at rest and with the probe across the window', () => {
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of WINDOW_PRESETS_MIN)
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
    const { d, g, base } = build(charts.ref, 30, 1068, 235)
    // every band a tag may take, filled: the axis row's band, the key line and the bracket row
    const fill = (id: string, y0: number, y1: number) => ({ ...base.text[0]!, id, box: { x0: g.x0, y0, x1: g.w, y1 } })
    const crowded = { ...base, text: [...base.text, fill('f-axis', g.axisY, g.tickY0), fill('f-key', g.keyY!, g.keyY! + 10), fill('f-bra', g.bracketY, g.bracketY + 14)] }
    const pins = [-600000, 0, 420000]
    const { scene, tags } = sandhiState(crowded, d, g, { probeMs: null, pins, selected: null, linked: null }, measure)
    expect(tags.map((x) => x.text)).toEqual([null, null, null])
    // each tag left out is named in the words it would read in full (SCOPE C21); with room, none is
    expect(labelsLeftOut(scene, d, pins)).toEqual(['the P1 −10:00 tag', `the P2 ${offsetSec(0)} tag`, 'the P3 +7:00 tag'])
    expect(labelsLeftOut(sandhiState(base, d, g, { probeMs: null, pins, selected: null, linked: null }, measure).scene, d, pins)).toEqual([])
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

  it('the probe under keyboard focus is its own focus mark: the 4 px stem and the 11 × 3 head, knocked out of every text, its top 1 px clear of the focus ring’s cap, and the stem never shorter than at rest', () => {
    // the stem's drawn spans (every `sl-probe` piece, the 2 px one and the 4 px one over it, as one union)
    const drawn = (scene: Scene): [number, number][] => {
      const spans = scene.dynamic
        .flatMap((m) => (m.t === 'path' && m.cls.split(' ')[0] === 'sl-probe' ? m.pieces.map((q): [number, number] => [Math.min(q[0]![1], q[1]![1]), Math.max(q[0]![1], q[1]![1])]) : []))
        .sort((a, b) => a[0] - b[0])
      const out: [number, number][] = []
      for (const [a, b] of spans) {
        const last = out[out.length - 1]
        if (last && a <= last[1] + 1e-9) last[1] = Math.max(last[1], b)
        else out.push([a, b])
      }
      return out
    }
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const [w, h] of BODIES) {
        const { d, g, base } = build(charts[k], 30, w, h)
        // the window's ends, t₀, inside the stretches, and on every flip a row draws (a stretch's words start 3 px
        // after its flip, as each lane's first words start 3 px after the plot's edge at −W)
        const at = [...new Set([...[-1, -0.5, 0, 0.003, 0.37, 1].map((f) => Math.round(f * 1800000)), ...d.rows.flatMap((r) => r.flips)])]
        for (const ms of at) {
          const st = { probeMs: ms, pins: [ms], selected: null, linked: null }
          const { scene } = sandhiState(base, d, g, { ...st, focus: true }, measure)
          const rest = sandhiState(base, d, g, st, measure).scene
          const where = `${k} ${w}×${h} ${ms}`
          expect(auditScene(scene).problems, where).toEqual([])
          const stem = scene.dynamic.find((m) => m.cls === 'sl-probe sl-probe-f')
          const core = scene.dynamic.find((m) => m.cls === 'sl-probe')
          const head = scene.dynamic.find((m) => m.cls === 'inst-now sl-now-f')
          expect(head, where).toBeTruthy()
          // focus never takes length from the stem: its drawn spans are the rest stem's, the 4 px stem broken wider and
          // the 2 px stem under it showing there (S12 review 2 of wave 3: at −W the focused stem was not drawn at all,
          // each lane's first words 3 px from the plot's edge inside its 3.5 px knock-out)
          expect(drawn(scene), where).toEqual(drawn(rest))
          // and it runs through every lane no word stands across (R23: the stem breaks only for a word across it)
          const px = xOf(g, 30, ms)
          for (const b of g.rows) {
            const mid = b.y + b.h / 2
            if (scene.text.some((t) => t.box.y0 - 2.5 <= mid && mid <= t.box.y1 + 2.5 && t.box.x0 - 2.5 <= px && px <= t.box.x1 + 2.5)) continue
            expect(
              drawn(scene).some(([a, z]) => a <= mid && mid <= z),
              `${where} ${b.id}`,
            ).toBe(true)
          }
          if (head?.t === 'path') {
            const xs = head.pieces[0]!.map((p) => p[0])
            const ys = head.pieces[0]!.map((p) => p[1])
            expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]).toEqual([11, 3])
            // the target's 2 px ring runs 1 px either side of its top: the head stands 1 px under it, never one mark
            // with it (it touched the ring at 11 × 5)
            const hit = scene.hit.find((x) => x.key === 'probe')!
            expect(Math.min(...ys) - (hit.box.y0 + 1), where).toBeGreaterThanOrEqual(1)
          }
          // the 4 px stem keeps 1.5 px + half its width clear of every text box, the 2 px stem under it 1.5 + 1
          for (const [m, gap] of [
            [stem, 3.5],
            [core, 2.5],
          ] as const)
            if (m?.t === 'path')
              for (const piece of m.pieces)
                for (const tx of scene.text) expect(boxGap({ x0: piece[0]![0], y0: piece[0]![1], x1: piece[1]![0], y1: piece[1]![1] }, tx.box), `${where} ${m.cls} ${tx.id}`).toBeGreaterThanOrEqual(gap - 1e-9)
        }
      }
  })

  it('the unknown-time day ladder, four groups (Lagna, Moon with its pāda, Daśā, Day: the vāra; IN-sandhi §7), every edge at its engine instant within 1 s through its day frame', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    expect([...new Set(rows.map((r) => r.group))]).toEqual(['lagna', 'moon', 'dasha', 'day'])
    expect(rows.map((r) => r.id)).toEqual(['lagna', 'moonSign', 'moonNakshatra', 'moonPada', 'dasha-vimshottari', 'dasha-yogini', 'dasha-ashtottari', 'dasha-chara', 'vara'])
    expect(rows.find((r) => r.id === 'dasha-chara')!.message).toBe('not computed: its seed is the Lagna, undetermined')
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    // the pāda and vāra rows are the engine's `moonPadas` and `varas` (IC) whole: each stretch its value at its instants
    // (Chennai, 23 Aug 1987: the Moon in Puṣya 4 to 00:23:50, then Āśleṣā 1 to 4; Śanivāra to the sunrise at 06:00:42,
    // then Ravivāra)
    const pada = rows.find((r) => r.id === 'moonPada')!
    expect(pada.segments.map((g) => [g.label, g.short, clock.at(g.end, true)])).toEqual(
      u.moonPadas.map((a) => [NAMES.pada(a.value), String((a.value % 4) + 1), clock.at(a.end, true)]),
    )
    expect(pada.segments.map((g) => g.label)).toEqual(['Puṣya 4', 'Āśleṣā 1', 'Āśleṣā 2', 'Āśleṣā 3', 'Āśleṣā 4'])
    const vara = rows.find((r) => r.id === 'vara')!
    expect(vara.segments.map((g) => [g.label, g.title, clock.at(g.end, true)])).toEqual([
      ['Śanivāra', 'Vāra Śanivāra · sunrise: Hindu geometric', '06:00:42'],
      ['Ravivāra', 'Vāra Ravivāra · sunrise: Hindu geometric', clock.at(u.window.end, true)],
    ])
    // both tile the day and are said to the second, as every day row is
    expect(dayTilingCheck(u.window, rows).ok).toBe(true)
    expect(dayRowSpoken(pada, (jd) => clock.at(jd, true))).toBe('Moon pāda, over the day: Puṣya 4 until 00:23:50; Āśleṣā 1 until 07:07:26; Āśleṣā 2 until 13:50:27; Āśleṣā 3 until 20:32:49; Āśleṣā 4 from 20:32:49')
    expect(dayRowSpoken(vara, (jd) => clock.at(jd, true))).toBe('Vāra, over the day: Śanivāra until 06:00:42; Ravivāra from 06:00:42')
    const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
    // the card's own body in the slots' row holds the whole stack (IN-sandhi §7): 8 + 18 + 9 rows + 4 gaps + 14
    expect(naturalH(rows, false)).toBe(214)
    for (const [w, h] of [
      [691, 214],
      [1068, 269],
    ]) {
      const g = sandhiGeometry(w!, h!, rows, false)
      expect(g.scrolls).toBe(false)
      const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, g, measure)
      const a = auditScene(scene)
      expect(a.problems, `${w} × ${h}`).toEqual([])
      expect(a.timeErrMax).toBeLessThanOrEqual(1)
      const edges = rows.reduce((n, r) => n + Math.max(0, r.segments.length - 1), 0)
      const columns = scene.static.filter((m) => m.cls === 'sl-junc').length
      const leaders = scene.static.filter((m) => m.cls === 'sl-junc sl-lead').length
      expect(columns).toBe(1)
      expect(leaders).toBe(1)
      expect(a.frames.day!.marks).toBe(edges + 9 + columns + leaders)
      // the junction's clock time in the row under the lanes, its rows in its title
      const tag = scene.text.find((x) => x.id.startsWith('junc-'))
      expect(tag?.text).toBe('00:23:50')
      expect(tag?.title).toBe('Moon nakṣatra, Moon pāda, Viṃśottarī seed, Yoginī seed change at 00:23:50')
      // the Varies mark under each undetermined lane's words (W16), in the lane's title
      const msgs = scene.text.filter((x) => x.cls === 'sl-msg sl-vyt')
      expect(msgs.map((x) => x.id)).toEqual(['msg-lagna', 'msg-dasha-chara'])
      const vys = scene.static.filter((m) => m.cls === 'sl-vy')
      expect(vys).toHaveLength(2)
      for (const [i, m] of vys.entries()) if (m.t === 'line') expect([m.p0[1], m.p0[0], m.p1[0]]).toEqual([msgs[i]!.y + 3, msgs[i]!.box.x0, msgs[i]!.box.x1])
    }
    for (const r of rows) for (let i = 1; i < r.segments.length; i++) expect(r.segments[i]!.start).toBe(r.segments[i - 1]!.end)
  })

  it('the day ladder draws each stretch with the engine’s value it holds (`data-value`, as the time ladder’s), so T-EQ reads the value drawn', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
    const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, sandhiGeometry(691, 214, rows, false), measure)
    const drawn = (row: string): (string | number | null)[] =>
      scene.static
        .filter((m) => m.t === 'rect' && m.data?.row === row && /^inst-seg-[ab]$/.test(m.cls))
        .sort((a, b) => (a.t === 'rect' && b.t === 'rect' ? a.x - b.x : 0))
        .map((m) => m.data?.value ?? null)
    expect(drawn('moonSign')).toEqual(u.moonSigns.map((a) => a.value))
    expect(drawn('moonNakshatra')).toEqual(u.moonNakshatras.map((a) => a.value))
    expect(drawn('moonPada')).toEqual(u.moonPadas.map((a) => a.value))
    expect(drawn('vara')).toEqual(u.varas.map((a) => a.value))
    expect(drawn('dasha-vimshottari')).toEqual(u.dashaCandidates.filter((c) => c.system === 'vimshottari').map((c) => c.seedLord))
  })

  it('the day axis labels its ticks at one even step that keeps both ends of the day, every label 6 px clear of the next, at every width, clock and numerals', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    let n = 0
    for (const [clockKind, numerals] of [
      ['24h', 'latin'],
      ['12h', 'latin'],
      ['24h', 'devanagari'],
    ] as const) {
      const clock = dayClock(u.window, { clock: clockKind, numerals })
      const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) }))
      // the card's drawing at 1280 (about 592 wide: shot 364 of S12 review 2 of wave 4) to the widest
      for (const w of [592, 600, 624, 640, 691, 730, 800, 908, 1068]) {
        const where = `${clockKind} ${numerals} ${w}`
        const scene = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, sandhiGeometry(w, 214, rows, false), measure)
        const labelled = scene.text.filter((t) => t.id.startsWith('tick-')).sort((a, b) => a.box.x0 - b.box.x0)
        const at = labelled.map((t) => ticks.findIndex((k) => `tick-${k.jd}` === t.id))
        // the day's two ends always, and one step between every two labels
        expect(at[0], where).toBe(0)
        expect(at[at.length - 1], where).toBe(8)
        expect(new Set(at.slice(1).map((x, i) => x - at[i]!)).size, `${where}: ${at.join(', ')}`).toBe(1)
        for (let i = 1; i < labelled.length; i++) expect(labelled[i]!.box.x0 - labelled[i - 1]!.box.x1, `${where} ${labelled[i]!.text}`).toBeGreaterThanOrEqual(6)
        // every tick is drawn, labelled or not
        expect(scene.static.filter((m) => m.cls === 'inst-fu').length, where).toBe(9)
        expect(auditScene(scene).problems, where).toEqual([])
        n++
      }
      // the widest card labels all nine (the 1440 card); the 1280 card's step of 3 h dropped both 03:00 and 24:00
      const wide = dayScene({ window: u.window, rows, ticks, axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' }, sandhiGeometry(1068, 214, rows, false), measure)
      expect(wide.text.filter((t) => t.id.startsWith('tick-')).length, `${clockKind} ${numerals} 1068`).toBe(9)
    }
    expect(n).toBe(27)
  })

  it('the day junctions: changes within 1 s in two or more rows (the Moon enters Āśleṣā, so its pāda, at 00:23:50 and both seeds change)', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const js = dayJunctions(rows)
    expect(js.map((j) => [clock.at(j.jd, true), j.rows])).toEqual([['00:23:50', ['moonNakshatra', 'moonPada', 'dasha-vimshottari', 'dasha-yogini']]])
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
 * The body's room at 1280 × 800 with the slots at their floor: the e2e read the reference chart's body there as 152
 * px (`S12-A3: at 1280 × 800 (body 152 px)`, S12 BT runs b2rev1-r3 and b2rev2-r3), the tallest rest of its stack
 * (layout `restBodies`) the room holds, so the room is at least 152; with the 5 px kept for the probe's cap the rests
 * stand 5 px lower, 139 and 157 either side of it, and the e2e reads 139 (run S12-w4-f1-r2), so it is under 157.
 */
const ROOM_1280x800 = 152

/**
 * S12-A1's states and viewports (INSTRUMENTS-PORT §6.4), per chart, as the app lays the body out (e2e `sandhi`: the
 * card's size, S12-A3's body heights): at 1440 × 900 and 1280 × 900 the slots yield the stack's own height (235 with
 * four Lagna rows, 139 beyond the polar limit); at 1280 × 800 the slots are at their floor and the body scrolls at the
 * rest the host gives it out of that room (layout `restingCard`, as Overview's `sandhiSlotEdge` takes it: 139 for the
 * reference chart), so the drawing is 11 px narrower (the classic scrollbar, IN-sandhi §4: 897, P 657); at 1280 × 720
 * the body is the least (103; 61 with no bar), scrolling too.
 */
const A1_VIEWPORTS = (c: ChartResult): [string, number, number][] => {
  const d = dataOf(c, 30)
  const withBar = d.bar !== null
  const withClocks = d.clocks.length > 0
  const natural = naturalH(d.rows, withBar, withClocks)
  const least = bodyMinH(withBar, withClocks)
  const at800 = restingCard(ROOM_1280x800, { whole: natural, rests: restBodies(d.rows, withBar, withClocks) })
  return [['1440 × 900', 1068, natural], ['1280 × 900', 908, natural], ...(natural > ROOM_1280x800 ? [['1280 × 800', 897, at800] as [string, number, number]] : []), ['1280 × 720', 897, least]]
}

describe('S12-A1', () => {
  it('the reference chart at 1280 × 800 rests at the body the e2e reads there, 139 px, the tallest rest under 157', () => {
    const at800 = A1_VIEWPORTS(charts.ref).find(([v]) => v === '1280 × 800')
    expect(at800?.[2]).toBe(139)
    const d = dataOf(charts.ref, 30)
    expect(restBodies(d.rows, true, false).filter((b) => b >= 139 && b <= 157)).toEqual([139, 157])
  })

  it('S12-A1 P at the probe near the bracket raises no audit error and keeps the pin tag clear of the bracket', () => {
    let loads = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const [vp, w, h] of A1_VIEWPORTS(charts[k]))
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
  it('the base rows of a 235 px body (the four default Lagna rows) sit where T1-06 puts them, and a taller body raises the pitch', () => {
    const { d, g } = build(charts.ref, 30, 1068, 235)
    // the whole stack at the base pitch: the head 50 (the bar 8 + 18, 3.5, the key line 10, 5.5 and the cap's 5), the
    // axis row 18, 8 rows of 18, 3 gaps of 3, the bracket row 14
    expect(naturalH(d.rows, true)).toBe(235)
    expect([g.barY, g.keyY, g.axisY, g.tickY0, g.tickY1]).toEqual([8, 29.5, 50, 63.5, 68])
    expect(g.rows.map((r) => r.y)).toEqual([68, 86, 104, 122, 143, 161, 179, 200])
    expect(g.bracketY).toBe(221)
    expect(g.scrolls).toBe(false)
    // 36 px more: +2 above the key line, +6 above the axis, then 28 over 8 rows (3 each)
    const tall = build(charts.ref, 30, 908, 271).g
    expect(tall.rows[0]!.h).toBe(21)
    const short: SandhiGeometry = build(charts.ref, 30, 908, 166).g
    expect(short.scrolls).toBe(true)
    // padded under its stack so the end of the scroll (83, a snap point) shows the last row whole above the footer
    expect(short.h).toBe(83 + 166)
    // snap points: the top, the probe ring's top (6 px above the axis row, so the 1 px ring shows whole), and each later
    // row's option top, 3 px above it (IN-sandhi §6)
    expect(short.snaps).toEqual([0, 44, 83, 101, 119, 140, 158, 176, 197])
    expect(short.snaps[1]).toBe(short.axisY - PROBE_RING_TOP)
    expect(short.rows.slice(1).map(optionTop)).toEqual(short.snaps.slice(2))
    expect(barCells(short, 16)).toHaveLength(16)
  })

  it('the least body shows the bar, the key line, the axis row and a row over the footer; the footer stands under the last whole row', () => {
    // 50 (the bar 8 + 18, 3.5, the key line 10, 5.5 and the cap's 5) + the 18 px axis row + an 18 px row + the 17 px foot
    // band (the 3 px gap and the 14 px bracket row; 16 more with other clocks); 8 + 18 + 18 + 17 with no bar
    expect([bodyMinH(true), bodyMinH(false), bodyMinH(true, true)]).toEqual([103, 61, 119])
    const least = build(charts.ref, 30, 908, bodyMinH(true)).g
    expect([least.scrolls, least.footH]).toEqual([true, 17])
    expect(least.rows.map((r) => r.y + r.h)).toEqual([86, 104, 122, 140, 161, 179, 197, 218])
    // at the top the view above the footer (86 px) shows the bar, the axis row and the first row: the footer stands under it
    expect(foldOf(least, 0, 103)).toEqual({ cut: 86, below: least.rows.slice(1) })
    // at the probe ring's snap point (44, the footer from 130) the first three rows are whole (to 122); the fourth
    // (122–140) is cut, so the footer stands at 122 and its backing hides the rest
    const f = foldOf(least, 44, 103)
    expect(f.cut).toBe(122)
    expect(f.below.map((r) => r.id)).toEqual(least.rows.slice(3).map((r) => r.id))
    // from row 2's option top (83, the footer from 169), rows 2–5 are whole (to 161) and row 6 (161–179) is cut
    expect(foldOf(least, 83, 103).cut).toBe(161)
    // at the end of the scroll (a snap point, 140) the footer stands at its own place under the last row, nothing under it
    expect(least.h - 103).toBe(140)
    expect(foldOf(least, least.h - 103, 103)).toEqual({ cut: least.lanesBottom, below: [] })
    // every row's 18 px are whole above the footer at the snap point that rests with its option top at the view's top
    for (const [i, r] of least.rows.entries()) {
      if (i === 0) continue
      expect(r.y + r.h).toBeLessThanOrEqual(foldOf(least, optionTop(r), 103).cut)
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

  it('the ticks of one window only fade as the scale moves: its first frame draws the old window’s ticks, its last the new one’s and no other (±60 → ±30, ±30 → ±60, ±15 → ±120)', () => {
    const base = (W: WindowMin) => build(charts.ref, W, 1068, 212)
    // the tick columns a frame shows (opacity above 0), to 1e-6 px
    const shown = (marks: readonly (Mark & { opacity?: number })[]): number[] =>
      marks
        .filter((m) => m.t === 'line' && m.cls === 'inst-fu' && (m.opacity ?? 1) > 0)
        .map((m) => (m.t === 'line' ? Math.round(m.p0[0] * 1e6) / 1e6 : NaN))
        .sort((a, b) => a - b)
    for (const [from, to] of [
      [60, 30],
      [30, 60],
      [15, 120],
    ] as [WindowMin, WindowMin][]) {
      const wu = Math.max(from, to) as WindowMin
      const { g, base: union } = base(wu)
      const narrow = base(Math.min(from, to) as WindowMin).base
      for (const [p, end] of [
        [0, from],
        [1, to],
      ] as [number, WindowMin][]) {
        const frame = windowShiftMarks(union, g, wu, from, to, p, narrow)
        expect(shown(frame), `${from}→${to} at p ${p}`).toEqual(shown(base(end).base.static))
      }
      // half way, a tick of one window only is half drawn
      const half = windowShiftMarks(union, g, wu, from, to, 0.5, narrow).filter((m) => m.cls === 'inst-fu')
      expect(
        half.some((m) => m.opacity === 0.5),
        `${from}→${to}`,
      ).toBe(true)
    }
  })

  it('its frames draw no knock-out: the texts the strokes clear are hidden while the window moves, so no stroke stands broken round a word not drawn', () => {
    const { d, g, base } = build(charts.ref, 30, 1068, 235)
    // the probe on a lane's words: at rest its stem breaks round them
    const mid = g.x0 + g.P / 2
    const word = base.text.filter((t) => t.id.startsWith('val-') && t.box.x1 - t.box.x0 > 20).sort((a, b) => Math.abs(a.box.x0 + a.box.x1 - 2 * mid) - Math.abs(b.box.x0 + b.box.x1 - 2 * mid))[0]!
    const st = { probeMs: msAt(g, 30, (word.box.x0 + word.box.x1) / 2), pins: [-60000], selected: null, linked: null }
    const pieces = (marks: readonly Mark[], cls: string): number => marks.filter((m) => m.cls === cls).reduce((n, m) => n + (m.t === 'path' ? m.pieces.length : 1), 0)
    const rest = sandhiState(base, d, g, st, measure).scene
    expect(pieces(rest.dynamic, 'sl-probe')).toBeGreaterThan(1)
    const whole = sandhiState(sandhiBase(d, g, measure, false), d, g, st, measure, false).scene
    for (const cls of ['sl-probe', 'sl-pin', 'sl-t0']) expect(pieces([...whole.static, ...whole.dynamic], cls), cls).toBe(1)
    // the frame half way from ±15 draws the stem whole; the frame at p = 1 is the committed scene, knocked out (§6a)
    expect(pieces(windowShiftMarks(whole, g, 30, 15, 30, 0.5), 'sl-probe')).toBe(1)
  })
})

describe('Sandhi Ladder: the bracket narrower than its end marks (IN-sandhi §4)', () => {
  it('a span under BRACKET_MIN_W is one tick at its centre, its ends said by their words (two ticks and their line drew an `H`): the sixteen at ±30, ±60 and ±120 min', () => {
    let narrow = 0
    let wide8 = 0
    for (const W of [30, 60, 120] as const)
      for (const w of [1068, 908]) {
        const { d, g, base } = build(charts.ref, W, w, 600, true)
        const { scene } = sandhiState(base, d, g, { probeMs: 0, pins: [], selected: null, linked: null }, measure)
        expect(auditScene(scene).problems, `±${W} ${w}`).toEqual([])
        const span = { a: xOf(g, W, d.bracket!.lo), b: xOf(g, W, d.bracket!.hi) }
        const bra = scene.dynamic.filter((m) => m.cls === 'sl-bra').flatMap((m) => (m.t === 'path' ? m.pieces : []))
        const cy = g.bracketY + 7
        if (span.b - span.a < BRACKET_MIN_W) {
          narrow++
          if (span.b - span.a >= 8) wide8++
          expect(bra, `±${W} ${w}`).toEqual([
            [
              [(span.a + span.b) / 2, cy - 3],
              [(span.a + span.b) / 2, cy + 3],
            ],
          ])
          // the words stand outside the span, either side of the tick
          const lo = scene.text.find((t) => t.id === 'bra-lo')!
          const hi = scene.text.find((t) => t.id === 'bra-hi')!
          expect(lo.box.x1 <= span.a && hi.box.x0 >= span.b, `±${W} ${w}`).toBe(true)
        } else
          expect(
            bra.filter((pc) => pc.length === 2 && pc[0]![0] === pc[1]![0]),
            `±${W} ${w}: the two end ticks`,
          ).toHaveLength(2)
      }
    expect(narrow).toBeGreaterThanOrEqual(3)
    // review 3: at ±30 min at 1440 (1068) the span is 9.9 px, wider than the 8 px the rule once took, and its two ticks
    // and line drew `⊢⊣`; it is one tick now (BRACKET_MIN_W 16)
    expect(wide8).toBeGreaterThanOrEqual(1)
  })
})

describe('S12-A3 at every body height that scrolls (IN-sandhi §6, T1-06 T-A11Y)', () => {
  // The keyboard walk of the e2e (the bar, every row down and back, the probe), at every whole body height from the
  // least to one under the stack, with the default rows and with the sixteen, for the reference, Delhi and polar
  // charts: each focus is brought whole above the footer where it stands (foldOf's cut, under the last whole row), the
  // body resting at a snap point or the end of the scroll. The e2e walks the heights the app lays out (S12-A3).
  it('every focus target is whole above the footer, at a snap point, at every scrolling body height', () => {
    let heights = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const expanded of [false, true]) {
        const d = dataOf(charts[k], 30, expanded)
        const withBar = d.bar !== null
        const withClocks = d.clocks.length > 0
        for (let bodyH = bodyMinH(withBar, withClocks); bodyH < naturalH(d.rows, withBar, withClocks); bodyH++) {
          heights++
          const g = sandhiGeometry(1068, bodyH, d.rows, withBar, withClocks)
          expect(g.scrolls).toBe(true)
          const end = g.h - bodyH
          const probe = [g.axisY - PROBE_RING_TOP, g.rows[0]!.y + g.rows[0]!.h] as const
          const walk: [string, readonly [number, number]][] = [
            ...(withBar ? [['the bar', [0, g.barY! + BAR_H + 6]] as [string, readonly [number, number]]] : []),
            ...g.rows.map((b) => [`↓ ${b.id}`, [b.y, b.y + b.h]] as [string, readonly [number, number]]),
            ...[...g.rows].reverse().map((b) => [`↑ ${b.id}`, [b.y, b.y + b.h]] as [string, readonly [number, number]]),
            ['the probe', probe],
          ]
          let top = 0
          for (const [what, range] of walk) {
            const to = restScroll(g, { top, clientH: bodyH, scrollH: g.h }, range)
            if (to !== null) top = to
            const at = `${k}${expanded ? ' E' : ''} body ${bodyH}: ${what} at scroll ${top}`
            expect([...g.snaps.filter((y) => y < end), end].some((y) => Math.abs(y - top) < 1e-9), `${at}: a snap point`).toBe(true)
            expect(top >= 0 && top <= end, at).toBe(true)
            expect(range[0] >= top - 1e-9 && range[1] <= foldOf(g, top, bodyH).cut + 1e-9, `${at}: ${range.join('–')} whole above the footer at ${foldOf(g, top, bodyH).cut}`).toBe(true)
          }
        }
      }
    expect(heights).toBeGreaterThan(300)
  })
})

describe('S12 review fixes (IN-sandhi §4–§7)', () => {
  const deva = (x: string): string => toNumerals(x, 'devanagari')
  const DEVA: SandhiNames = { ...NAMES, clock: { numerals: 'devanagari' }, num: deva }

  it('one suffix rule per status (T1-06): every cell says its key at 600; a status’s suffix (a flipping cell’s count, `<2U` below resolution) stands in every cell of that status, each with 4 px either side, or in none; at 1440 and 1280 the reference chart’s flipping cells say their counts and those below resolution their keys alone', () => {
    // Inter's advances at 10 px, near enough: at 600 a digit 6.6 (tabular), D 7.4; at 400 a digit 6.4, a space 2.8, < 6.2, U 7.6
    const adv: Record<number, Record<string, number>> = { 600: { D: 7.4 }, 400: { ' ': 2.8, '<': 6.2, U: 7.6 } }
    const inter = (t: string, _size: number, weight: 400 | 500 | 600): number => [...t].reduce((a, ch) => a + (adv[weight]?.[ch] ?? (weight === 600 ? 6.6 : 6.4)), 0)
    expect(CELL_PAD).toBe(4)
    const u = (varga: string, count: number) => ({ varga, status: 'unstable' as const, count })
    const b = (varga: string, count: number) => ({ varga, status: 'belowResolution' as const, count })
    const need = (w: CellWords): number => cellWordsWidth(w, inter) + 2 * CELL_PAD
    const box = (w: number) => ({ x0: 0, y0: 0, x1: w, y1: 20 })
    // the key alone, then the suffix after a space at 400
    expect(cellWordsWidth({ key: 'D45', suffix: null }, inter)).toBeCloseTo(7.4 + 2 * 6.6, 9)
    expect(cellWordsWidth({ key: 'D45', suffix: '11' }, inter)).toBeCloseTo(7.4 + 2 * 6.6 + 2.8 + 2 * 6.4, 9)
    // one flipping cell too narrow for its count: no flipping cell says one; the cells below resolution keep `<2U`
    const cells = [u('D3', 1), u('D45', 11), b('D9', 2), b('D10', 2)]
    const fit = need({ key: 'D45', suffix: '11' })
    const roomy = Math.max(fit, need({ key: 'D10', suffix: '<2U' }))
    expect(cellWords(cells, cells.map(() => box(roomy)), inter).map((w) => w.suffix)).toEqual(['1', '11', '<2U', '<2U'])
    expect(cellWords(cells, [box(roomy), box(fit - 0.01), box(roomy), box(roomy)], inter).map((w) => w.suffix)).toEqual([null, null, '<2U', '<2U'])
    expect(cellWords(cells, [box(roomy), box(roomy), box(roomy), box(need({ key: 'D10', suffix: '<2U' }) - 0.01)], inter).map((w) => w.suffix)).toEqual(['1', '11', null, null])
    expect(cellWords(cells, cells.map(() => box(10)), inter).map((w) => w.key)).toEqual(['D3', 'D45', 'D9', 'D10'])
    // as drawn on the reference chart at 1440 and 1280 (the body scrolling or not): every cell names its varga at 600; the
    // flipping cells (D3, D4 and D30, one change each) their counts at 400 beside it where all three fit with their
    // 8 px (here 6 px a glyph: `D30 1` 30 + 8 within the 48.75 and 38.75 px cells at 1068 and 908, not within the
    // 37.3 px of 884.8, the body scrolling at 1280 × 720); the cells below resolution their keys alone (`D45 <2U` and
    // its 8 px are wider than a cell: T1-06 draws `<2U` at 1512 and wider); each cell's words 2 px and more clear of its
    // outline's inner edge (the 1 px outline is centred on the cell's edge, so its inner edge is 0.5 px in). S12 review
    // 2 read `D40 9 | 11 | 14` at 1280: two cells named no varga
    expect(CELL_INSET).toBe(1.5)
    for (const [w, counts] of [
      [1068, true],
      [908, true],
      [884.8, false],
    ] as const) {
      const { d, g, base } = build(charts.ref, 30, w, 235, true)
      const cells = barCells(g, 16)
      for (let i = 1; i < cells.length; i++) expect(cells[i]!.x0 - cells[i - 1]!.x1).toBeCloseTo(3, 6)
      const drawn = base.static.filter((m) => m.t === 'rect' && m.cls.startsWith('sl-cell') && m.data?.varga !== undefined)
      expect(drawn).toHaveLength(16)
      d.bar!.forEach((c, i) => {
        const key = base.text.find((x) => x.id === `cell-${c.varga}`)!
        const n = base.text.find((x) => x.id === `cell-${c.varga}-n`)
        const at = cells[i]!
        expect(drawn[i]!.t === 'rect' && [drawn[i]!.x, drawn[i]!.x + drawn[i]!.w]).toEqual([at.x0, at.x1])
        expect([key.text, key.weight], `${w}`).toEqual([c.varga, 600])
        expect(n ? [n.text, n.weight] : null, `${w} ${c.varga}`).toEqual(c.status === 'unstable' && counts ? [String(c.count), 400] : null)
        const x1 = n ? n.box.x1 : key.box.x1
        expect(Math.min(key.box.x0 - (at.x0 + 0.5), at.x1 - 0.5 - x1), `${w} ${c.varga}`).toBeGreaterThanOrEqual(2 - 1e-9)
        // the key and its suffix centred together in the cell
        expect((key.box.x0 + x1) / 2, `${w} ${c.varga}`).toBeCloseTo((at.x0 + at.x1) / 2, 6)
      })
      expect(d.bar!.filter((c) => c.status === 'unstable').map((c) => [c.varga, c.count])).toEqual([
        ['D3', 1],
        ['D4', 1],
        ['D30', 1],
      ])
    }
    // the textures (T1-06, INSTRUMENTS §1.5): a cell that holds is solid, its words knocked out; the key line keys all
    // three kinds in their own classes
    const { d: d1, base: b1 } = build(charts.ref, 30, 1068, 235, true)
    const stable = d1.bar!.findIndex((c) => c.status === 'stable')
    expect(stable).toBeGreaterThanOrEqual(0)
    expect(b1.static.filter((m) => m.t === 'rect' && m.data?.varga !== undefined)[stable]!.cls).toBe('sl-cell sl-cell-s')
    expect(b1.static.filter((m) => m.t === 'rect' && m.data?.key !== undefined).map((m) => m.cls)).toEqual(['sl-cell sl-cell-s', 'sl-cell sl-cell-u', 'sl-cell sl-cell-b'])
    // and at 1280, the body scrolling or not, the three swatches and their words still fit beside the key line's span
    for (const w of [908, 884.8]) {
      const k = build(charts.ref, 30, w, 235, true).base
      expect(k.static.filter((m) => m.t === 'rect' && m.data?.key !== undefined).length, `${w}: ${k.text.find((t) => t.id === 'keyline')?.box.x1}`).toBe(3)
    }
    expect(b1.text.find((x) => x.id === `cell-${d1.bar![stable]!.varga}`)!.cls).toBe('sl-cell-t sl-cell-ts')
    expect(d1.barKey.map((k) => [k.cls, k.words])).toEqual([
      ['sl-cell sl-cell-s', 'holds'],
      ['sl-cell sl-cell-u', 'changes within ±U'],
      ['sl-cell sl-cell-b', 'lasts under 2U'],
    ])
  })

  it('the note always keeps a rung with its subject at 1280: `facts may differ` (`where facts change` at an exact time) after `facts that may differ`, which the header keeps room for', () => {
    const rungs = captionRungs(sens(charts.ref), '04:52', 'IST')
    expect(rungs.slice(-2)).toEqual(['facts that may differ', 'facts may differ'])
    expect(noteKeep(rungs, false)).toBe('facts that may differ')
    const exact = captionRungs(sens(charts.exact), '04:52', 'IST')
    expect(exact).toEqual(['where each fact would change', 'where facts change'])
    expect(noteKeep(exact, false)).toBe('where each fact would change')
    // the trial keeps its own last rung
    expect(noteKeep(['Trial +4:12 · not the recorded time', 'Trial +4:12 · not recorded', 'Trial +4:12'], true)).toBe('Trial +4:12')
  })

  it('the recorded vāra before sunrise is drawn with the header’s words, `Śanivāra, before sunrise`, its title the civil day', () => {
    const s = sens(charts.ref)
    const d = sandhiData({
      s,
      jdUt: charts.ref.time.jdUt,
      names: NAMES,
      windowMin: 30,
      expanded: false,
      axisCaption: 'Times IST UTC+05:30',
      polar: null,
      varaBasis: varaBasisOf(charts.ref),
      varaCivil: varaCivilNote(charts.ref),
      clocks: [],
      window: OFF,
      walls: OFF,
    })
    const g = sandhiGeometry(1068, 235, d.rows, d.bar !== null)
    const base = sandhiBase(d, g, measure)
    const rec = base.text.filter((t) => t.id.startsWith('val-vara-') && t.cls.includes('sl-v-rec'))
    expect(BEFORE_SUNRISE).toBe(', before sunrise')
    expect(rec.map((t) => t.text)).toEqual([`${NAMES.vara(6)}${BEFORE_SUNRISE}`])
    expect(stretchTitleAt(d, g, (rec[0]!.box.x0 + rec[0]!.box.x1) / 2, (rec[0]!.box.y0 + rec[0]!.box.y1) / 2)).toContain('as recorded (before sunrise; civil Sunday)')
    // without the civil note (a birth after sunrise) the name alone
    const plain = sandhiBase(dataOf(charts.ref, 30), g, measure).text.filter((t) => t.id.startsWith('val-vara-') && t.cls.includes('sl-v-rec'))
    expect(plain.map((t) => t.text)).toEqual([NAMES.vara(6)])
    expect(auditScene(base).problems).toEqual([])
  })

  it('the day ladder’s junction tag hangs from its column: a dashed leader from the last member’s lane to the tag’s top, the column’s x under the tag, centred on it away from the plot’s ends', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const g = sandhiGeometry(691, 175, rows, false)
    const data = { window: u.window, rows, ticks: [], axisCaption: 'Times IST UTC+05:30', clockOf: (jd: number) => clock.at(jd, true), variesTitle: 'varies' }
    const [j] = dayJunctions(rows)
    expect(j?.rows).toEqual(['moonNakshatra', 'moonPada', 'dasha-vimshottari', 'dasha-yogini'])
    const members = g.rows.filter((r) => j!.rows.includes(r.id))
    const top = members[0]!.y
    const bottom = members[members.length - 1]!.y + members[members.length - 1]!.h
    const leaderX = (scene: ReturnType<typeof dayScene>, tag: SceneText): number => {
      const lead = scene.static.find((m) => m.cls === 'sl-junc sl-lead')
      const col = scene.static.find((m) => m.cls === 'sl-junc')
      if (lead?.t !== 'path' || col?.t !== 'path') throw new Error('no junction column or leader drawn')
      const xs = new Set([...lead.pieces.flat(), ...col.pieces.flat()].map((p) => p[0]))
      expect(xs.size).toBe(1)
      const x = [...xs][0]!
      const ys = lead.pieces.flat().map((p) => p[1])
      // the column in the gaps from the first member's lane to the last's; the leader from the foot of the last one's
      // lane box down to the tag's top less the knock-out halo (1.5 px)
      expect(Math.max(...col.pieces.flat().map((p) => p[1]))).toBeLessThanOrEqual(bottom + 1e-6)
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(bottom - LANE_INSET - 1e-6)
      expect(Math.max(...ys)).toBeCloseTo(tag.box.y0 - 1.5, 6)
      // drawn the whole way, broken only where a lane's words stand across it (their box grown by the 1.5 px halo; a
      // piece under 1.5 px beside one is left out)
      const on = (pieces: readonly (readonly (readonly [number, number])[])[], y: number): boolean =>
        pieces.some((pc) => y >= Math.min(...pc.map((p) => p[1])) - 1e-6 && y <= Math.max(...pc.map((p) => p[1])) + 1e-6)
      const cleared = (y: number): boolean => scene.text.some((t) => x >= t.box.x0 - 1.5 && x <= t.box.x1 + 1.5 && y >= t.box.y0 - 3 && y <= t.box.y1 + 3)
      // in a member's lane box its own edge stands at the column's x
      const edges = scene.static.flatMap((m) => (m.cls === 'inst-fr' && m.t === 'line' && Math.abs(m.p0[0] - x) < 1e-6 ? [[m.p0, m.p1]] : []))
      for (let y = top + LANE_INSET; y <= tag.box.y0 - 1.5; y += 0.25) expect(on(col.pieces, y) || on(lead.pieces, y) || on(edges, y) || cleared(y), `y ${y}`).toBe(true)
      expect(x).toBeGreaterThanOrEqual(tag.box.x0)
      expect(x).toBeLessThanOrEqual(tag.box.x1)
      return x
    }
    // 00:23:50 lies a few px into the plot: the tag is held inside it, its column still under it
    const scene = dayScene(data, g, measure)
    const tag = scene.text.find((t) => t.id.startsWith('junc-'))!
    expect(tag.text).toBe('00:23:50')
    expect(tag.box.x0).toBeCloseTo(g.x0, 6)
    expect(leaderX(scene, tag)).toBeLessThan(tag.x)
    // the same change moved to the middle of the day: the tag is centred on its column (each member's first edge moved
    // there, the pāda's later edges with it, so the members stay one run of lanes)
    const shift = (u.window.start + u.window.end) / 2 - j!.jd
    const moved = rows.map((r) =>
      j!.rows.includes(r.id) && r.segments.length >= 2
        ? {
            ...r,
            segments: [
              { ...r.segments[0]!, end: r.segments[0]!.end + shift },
              { ...r.segments[1]!, start: r.segments[1]!.start + shift, end: r.segments[r.segments.length - 1]!.end },
            ],
          }
        : r,
    )
    const mid = dayScene({ ...data, rows: moved }, g, measure)
    const tagMid = mid.text.find((t) => t.id.startsWith('junc-'))!
    expect(Math.abs(leaderX(mid, tagMid) - tagMid.x)).toBeLessThanOrEqual(0.5)
    expect(auditScene(scene).problems).toEqual([])
    expect(auditScene(mid).problems).toEqual([])
  })

  it('the ±U band where U ≥ W fills the plot, keeps the recorded step and draws no caps; caps only where ±U ends inside the window', () => {
    for (const W of [5, 15] as const) {
      const { g, base } = build(charts.ref, W, 1068, 235)
      const band = base.static.find((m) => m.cls === 'sl-band')
      expect(band?.t === 'rect' ? [band.x, band.x + band.w] : null, `±${W}`).toEqual([g.x0, g.x1])
      expect(base.static.filter((m) => m.cls === 'sl-band-rec').length, `±${W}`).toBeGreaterThan(0)
      expect(
        base.static.filter((m) => m.cls === 'sl-cap'),
        `±${W}`,
      ).toHaveLength(0)
    }
    const { base } = build(charts.ref, 30, 1068, 235)
    expect(base.static.filter((m) => m.cls === 'sl-cap')).toHaveLength(2)
  })

  it('a row says one form of its values: short throughout once one stretch has room for its short name only', () => {
    let rowsChecked = 0
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const W of WINDOW_PRESETS_MIN)
        for (const [w, h] of BODIES) {
          const { d, base } = build(charts[k], W, w, h, true)
          for (const r of d.rows) {
            const kinds = new Set<string>()
            for (const t of base.text.filter((x) => x.id.startsWith(`val-${r.id}-`))) {
              const v = r.segments[Number(t.id.slice(`val-${r.id}-`.length))]!.value
              const full = stretchWords(r, v)
              const short = stretchWords(r, v, true)
              if (full !== short) kinds.add(t.text === full ? 'full' : 'short')
            }
            expect(kinds.size, `${k} ±${W} ${w}×${h} ${r.id}`).toBeLessThanOrEqual(1)
            rowsChecked++
          }
        }
    expect(rowsChecked).toBeGreaterThan(100)
  })

  it('the axis key column shortens the caption before the window loses its word', () => {
    for (const w of [1068, 908]) {
      const { base } = build(charts.ref, 30, w, 235)
      const win = base.text.find((t) => t.id === 'axis-w')
      expect(win?.text, `${w}`).toMatch(/^Window ±30/)
    }
  })

  it('a pin at the probe never cuts the probe’s focus cap, its tag nor its line, in either numerals; the cap is clear of the axis row’s texts grown by the halo', () => {
    let pinned = 0
    let lines = 0
    for (const names of [NAMES, DEVA])
      for (const k of ['ref', 'c2', 'polar'] as const)
        for (const W of [5, 15, 30] as const)
          for (const [w, h] of BODIES) {
            const d = dataOf(charts[k], W, false, names)
            const g = sandhiGeometry(w, h, d.rows, d.bar !== null, d.clocks.length > 0)
            const base = sandhiBase(d, g, measure)
            for (let ms = -W * 60000; ms <= W * 60000; ms += W * 6000) {
              // a pin at the probe (`P`) and one a few px beside it, still under the cap
              const pins = [ms, ms + (ms > 0 ? -1 : 1) * W * 600]
              const { scene } = sandhiState(base, d, g, { probeMs: ms, pins, selected: null, linked: null, focus: true }, measure)
              const cap = probeCapBox(g, xOf(g, W, ms))
              // a pin's tag never cuts it (the drawing's own texts, the key line's, cut it by design: §4)
              for (const t of scene.text.filter((x) => x.cls === 'sl-pin-t')) {
                const b = { x0: t.box.x0 - 1.5, y0: t.box.y0 - 1.5, x1: t.box.x1 + 1.5, y1: t.box.y1 + 1.5 }
                const meets = b.x0 < cap.x1 && cap.x0 < b.x1 && b.y0 < cap.y1 && cap.y0 < b.y1
                expect(meets, `${k} ±${W} ${w}×${h} ${ms}: “${t.text}” cuts the cap`).toBe(false)
              }
              // nor does a pin's dashed line: no piece of it within the cap grown by the halo (S12 review 2 of wave 4: a
              // pin at the probe tagged in the key line ran its line through the cap and into the head)
              for (const m of scene.dynamic.filter((x) => x.cls === 'sl-pin'))
                if (m.t === 'path')
                  for (const p of m.pieces) {
                    const [x, ya, yb] = [p[0]![0], Math.min(p[0]![1], p[1]![1]), Math.max(p[0]![1], p[1]![1])]
                    const meets = x > cap.x0 - 1.5 && x < cap.x1 + 1.5 && ya < cap.y1 + 1.5 && yb > cap.y0 - 1.5
                    expect(meets, `${k} ±${W} ${w}×${h} probe ${ms}: a pin's line at x ${x.toFixed(2)} from ${ya.toFixed(2)} to ${yb.toFixed(2)} meets the cap ${JSON.stringify(cap)}`).toBe(false)
                    lines++
                  }
              // and the axis row's texts, grown by the halo, stay under it
              for (const t of scene.text.filter((x) => x.id.startsWith('tick-'))) expect(t.box.y0 - 1.5, `${k} ${t.text}`).toBeGreaterThanOrEqual(cap.y1)
              pinned++
            }
          }
    expect(pinned).toBeGreaterThan(300)
    expect(lines).toBeGreaterThan(2 * pinned)
  })

  it('an open end’s word stands clear of its chevron (≥ 1.5 px), and no line runs between them', () => {
    let ends = 0
    for (const W of [5, 15, 30] as const)
      for (const [w, h] of [
        [1068, 139],
        [908, 139],
      ] as const) {
        const { d, g, base } = build(charts.polar, W, w, h)
        const { scene } = sandhiState(base, d, g, { probeMs: null, pins: [], selected: null, linked: null }, measure)
        const cy = g.bracketY + 7
        const lines = scene.dynamic.filter((m) => m.cls === 'sl-bra' && m.t === 'path').flatMap((m) => (m.t === 'path' ? m.pieces : []))
        const lo = scene.text.find((t) => t.id === 'bra-lo')
        const hi = scene.text.find((t) => t.id === 'bra-hi')
        if (lo && lo.box.x0 > g.x0) {
          ends++
          expect(lo.box.x0 - (g.x0 + 3.25 + 0.5), `±${W} ${w}: left`).toBeGreaterThanOrEqual(1.5)
          for (const p of lines)
            if (p.length === 2 && p[0]![1] === cy) expect(Math.max(p[0]![0], p[1]![0]) <= lo.box.x0 && Math.min(p[0]![0], p[1]![0]) >= g.x0, `±${W} ${w}: a line under the left chevron`).toBe(false)
        }
        if (hi && hi.box.x1 < g.x1) {
          ends++
          expect(g.x1 - 3.25 - 0.5 - hi.box.x1, `±${W} ${w}: right`).toBeGreaterThanOrEqual(1.5)
          for (const p of lines)
            if (p.length === 2 && p[0]![1] === cy) expect(Math.min(p[0]![0], p[1]![0]) >= hi.box.x1 && Math.max(p[0]![0], p[1]![0]) <= g.x1, `±${W} ${w}: a line under the right chevron`).toBe(false)
        }
      }
    expect(ends).toBeGreaterThan(0)
  })

  it('the end of a scrolling body’s scroll is a snap point, where no text is cut above its baseline by the view’s top', () => {
    let scrolled = 0
    for (const k of ['ref', 'c2', 'polar', 'bombay'] as const)
      for (const expanded of [false, true])
        for (const h of [61, 103, 119, 120, 143, 166, 212]) {
          const { d, g, base } = build(charts[k], 30, 897, h, expanded)
          if (!g.scrolls || h < bodyMinH(d.bar !== null, d.clocks.length > 0)) continue
          const end = g.h - h
          expect(g.snaps, `${k} ${h}`).toContain(end)
          for (const t of base.text) expect(t.box.y0 < end - 0.01 && t.y > end + 0.5, `${k} ${h}: “${t.text}” cut at ${end}`).toBe(false)
          scrolled++
        }
    expect(scrolled).toBeGreaterThan(8)
  })

  it('SCOPE C14: a scrolling body pins its foot band as the footer (the bracket row and the other clocks’ row) at every snap point, the fold cue in its key column naming only rows', () => {
    let rested = 0
    for (const [k, h] of [
      ['bombay', 212],
      ['bombay', 119],
      ['ref', 103],
      ['ref', 166],
    ] as const) {
      const { d, g, base } = build(charts[k], 30, 1068, h, k === 'ref')
      expect(g.scrolls, `${k} ${h}`).toBe(true)
      expect(g.footH, `${k} ${h}`).toBe(g.clocksY === null ? 3 + 14 : 3 + 14 + 2 + 14)
      const { scene } = sandhiState(base, d, g, { probeMs: 120000, pins: [-60000], selected: null, linked: null }, measure)
      const nameOf = (id: string): string => d.rows.find((r) => r.id === id)!.name
      const end = g.h - h
      for (const at of [...g.snaps.filter((y) => y < end), end]) {
        const { cut, below } = foldOf(g, at, h)
        // the footer stands whole in the view, under the last whole row
        expect(cut - at + g.footH, `${k} ${h} at ${at}`).toBeLessThanOrEqual(h + 1e-6)
        expect(below.every((b) => b.y >= cut - 1e-6) && g.rows.every((b) => below.includes(b) || b.y + b.h <= cut + 1e-6), `${k} ${h} at ${at}`).toBe(true)
        const cue = foldCue(below, nameOf, (x) => x, measure)
        const foot = footBand(scene, g, cue, measure)
        expect([foot.w, foot.h]).toEqual([g.w, g.footH])
        expect(auditScene(foot).problems, `${k} ${h} at ${at}`).toEqual([])
        // the bracket is in it, its line and its ends, and the other clocks' row where the chart offers them
        const ids = foot.text.map((t) => t.id)
        expect(ids, `${k} ${h} at ${at}`).toEqual(expect.arrayContaining(['bra-lo', 'bra-hi', ...(g.clocksY === null ? [] : ['alt-k'])]))
        expect(foot.dynamic.some((m) => m.cls === 'sl-bra')).toBe(true)
        for (const t of foot.text) expect(t.box.y0 >= -1e-6 && t.box.y1 <= g.footH + 1e-6, `${k} ${t.id}`).toBe(true)
        // the cue, in the bracket lead's place, names the rows under the footer and nothing else; at the end of the
        // scroll no row is under it and the lead is back
        if (below.length) {
          expect(ids).toContain('fold-cue')
          expect(ids).not.toContain('bra-lead')
          expect(cue!.text).toMatch(/^↓ \d+ more rows?(: [A-Za-zśāŚ, ]+)?$/)
          expect(cue!.title).toBe(below.map((b) => nameOf(b.id)).join(', '))
        } else {
          expect(at).toBe(end)
          expect([ids.includes('bra-lead'), ids.includes('fold-cue')]).toEqual([true, false])
        }
        rested++
      }
    }
    expect(rested).toBeGreaterThan(20)
    // the cue names the groups where they fit the key column (to 188), else the count alone: the default rows' seven
    // (186 px at the test widths), the sixteen's nineteen (192 px)
    const same = (x: string): string => x
    const cueAt = (expanded: boolean): string => foldCue(foldOf(build(charts.ref, 30, 1068, 103, expanded).g, 0, 103).below, same, same, measure)!.text
    expect([cueAt(false), cueAt(true)]).toEqual(['↓ 7 more rows: Lagna, Moon, Day', '↓ 19 more rows'])
    expect(foldCue([], same, same, measure)).toBeNull()
  })

  it('the day ladder: its rows tile the civil day at the engine’s instants, and its stack stands in the middle of a taller body', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    expect(dayTilingCheck(u.window, rows).ok).toBe(true)
    const moon = rows.find((r) => r.id === 'moonNakshatra')!
    const broken = rows.map((r) => (r === moon ? { ...r, segments: r.segments.map((x, i) => (i === 1 ? { ...x, start: x.start + 2 / 86_400 } : x)) } : r))
    const bad = dayTilingCheck(u.window, broken)
    expect(bad.ok).toBe(false)
    expect(bad.withheldText).toContain('Moon nakṣatra')
    // the height left once the pitch, the gaps and the axis row's 6 px spare reach their caps: half above, half under
    const top = sandhiGeometry(1068, 313, rows, false, false, true)
    const rest = 313 - (top.bracketY + 14)
    expect(top.rows[0]!.h).toBe(26)
    expect(Math.abs(top.axisY - 8 - 6 - rest), `above ${top.axisY - 8 - 6}, under ${rest}`).toBeLessThanOrEqual(1)
  })

  it('the Flip stepper’s titles: the key where a flip is listed, else why not (T1-06 Polar)', () => {
    const p = sens(charts.polar)
    const dp = dataOf(charts.polar, 30)
    const flips = allFlips(dp.rows)
    const none = flips.length ? null : flipTitle(flips, 0, 1, p, 30, polarNote(charts.polar.warnings))
    if (none !== null) {
      expect(none).toContain('No flip listed after the probe within ±30')
      expect(none).toContain(polarNote(charts.polar.warnings)!)
    }
    const r = sens(charts.ref)
    const fr = allFlips(dataOf(charts.ref, 30).rows)
    expect(flipTitle(fr, 0, 1, r, 30, null)).toBe('Next flip (])')
    expect(flipTitle(fr, 0, -1, r, 30, null)).toBe('Previous flip ([)')
    // beyond the last listed flip: no flip after it within ±30 min; BT1's state where its lists are not drawn
    const last = Math.max(...fr)
    expect(flipTitle(fr, last, 1, r, 30, null)).toBe('No flip listed after the probe within ±30\u00a0min')
    expect(flipTitle(fr, last, 1, r, 30, null, deva)).toContain('±३०')
    expect(listingNote({ s: 'done', v: bt1(charts.ref, 30) }, r)).toBeNull()
    const held = allFlips(dataOf(charts.ref, 30, false, NAMES, 'pending').rows)
    expect(held).toEqual([])
    expect(flipTitle(held, 0, 1, r, 30, null, (x) => x, listingNote({ s: 'pending' }, r))).toBe('No flip listed after the probe within ±30\u00a0min; changes over the window: computing')
    const failed = allFlips(dataOf(charts.ref, 30, false, NAMES, 'failed').rows)
    expect(flipTitle(failed, Math.max(...failed), 1, r, 30, null, (x) => x, listingNote({ s: 'failed' }, r))).toBe(
      'No flip listed after the probe within ±30\u00a0min; changes over the window could not be computed: the rows list the changes within ±15\u00a0min',
    )
    expect(flipTitle(failed, Math.max(...failed), 1, r, 30, null, deva, listingNote({ s: 'failed' }, r))).toContain('±१५')
  })

  it('W9 in the capped note, and the vāra’s civil weekday on a birth before sunrise (W17)', () => {
    const u = sens(charts.u400)
    const capped: SensitivityResult = { ...u, facts: u.facts.map((f) => (f.fact === 'lagna' && f.varga === 'D60' ? { ...f, changes: null } : f)) }
    const d = sandhiData({
      s: capped,
      jdUt: charts.u400.time.jdUt,
      names: NAMES,
      windowMin: 15,
      expanded: true,
      axisCaption: 'Times IST UTC+05:30',
      polar: null,
      varaBasis: varaBasisOf(charts.u400),
      clocks: [],
      window: OFF,
      walls: OFF,
    })
    const row = d.rows.find((r) => r.id === 'lagna-D60')!
    expect(rowSpoken(row, capped, 15, {})).toContain('more than 16 changes within the assumed ±6\u00a0min 40\u00a0s')
    // the bar's cell says it in the row's words (IN-sandhi R5; review 3: the cell said `more than 16 flips`)
    const cell = barOf(capped)!.find((c) => c.varga === 'D60')!
    expect(cell.status).toBe('belowResolution')
    expect(barCellName(cell, VARGA_IAST.D60.iast, uWithin(capped), (x) => x)).toBe(
      `D60 ${VARGA_IAST.D60.iast} Lagna: more than 16 changes within the assumed ±6\u00a0min 40\u00a0s; the recorded sign lasts under 2U`,
    )
    // 04:52 in Chennai is before sunrise: the vāra is Saturday's, the civil day Sunday
    expect(varaCivilNote(charts.ref)).toBe('before sunrise; civil Sunday')
    const s = sens(charts.ref)
    const dv = sandhiData({
      s,
      jdUt: charts.ref.time.jdUt,
      names: NAMES,
      windowMin: 30,
      expanded: false,
      axisCaption: 'Times IST UTC+05:30',
      polar: null,
      varaBasis: varaBasisOf(charts.ref),
      varaCivil: varaCivilNote(charts.ref),
      clocks: [],
      window: OFF,
      walls: OFF,
    })
    expect(
      rowSpoken(
        dv.rows.find((r) => r.id === 'vara')!,
        s,
        30,
        {},
      ),
    ).toContain('as recorded (before sunrise; civil Sunday)')
  })
})

/** The engine's BT1 record of a chart at a window, as the card holds it landed (null where the window does not need it). */
const bt1Layer = (c: ChartResult, W: WindowMin): SensitivityWindow | null => {
  const l = layersOf(c, W, 'landed').window
  return l.s === 'done' ? l.v : null
}
/** The vargas whose default method names its parts (IR-BT §3.1). */
const NAMED: readonly string[] = ['D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
/** A wall reading as the card's clock words give it with seconds: `hh:mm:ss` of the reading's own fields. */
const hms = (wall: number): string => new Date(wall).toISOString().slice(11, 19)

describe('Sandhi Ladder: BT1, BT2 and BT5 (IN-sandhi §3, §8)', () => {
  it('T-EQ beyond ±U (BT1): every row’s stretches at ±5 … ±120 min are BT1’s record, and inside ±U the chart’s own list; D40, D45 and D60 at ±120 min read their chart lists, capped', () => {
    for (const k of ['ref', 'c2', 'exact', 'u400'] as const)
      for (const W of WINDOW_PRESETS_MIN) {
        const c = charts[k]
        const s = sens(c)
        const v = bt1Layer(c, W)
        const d = dataOf(c, W, true)
        expect(tilingCheck(s, d.rows, W, NAMES, layersOf(c, W, 'landed').window).ok, `${k} ±${W}`).toBe(true)
        // BT1 is asked where the window reaches beyond ±U or a chart list the ladder can show is capped (IN-sandhi §3)
        const shown = s.facts.filter((f) => f.fact !== 'lagna' || SHODASHA.includes(f.varga!))
        expect(v === null, `${k} ±${W}`).toBe(W * 60 <= s.uncertaintySec && shown.every((f) => f.changes !== null))
        if (!v) continue
        expect(v.windowSec).toBe(W * 60)
        const wMs = W * 60000
        const m = Math.min(s.uncertaintySec * 1000, wMs)
        for (const r of d.rows) {
          if (!r.fact) continue
          const own = s.facts.find((f) => f.fact === r.fact!.fact && f.varga === r.fact!.varga)!
          const w = v.facts.find((f) => f.fact === r.fact!.fact && f.varga === r.fact!.varga)!
          // the facts are the chart's: value, edges and status (IR-BT §2.2)
          expect([w.value, w.prevMs, w.nextMs, w.status], `${k} ±${W} ${r.id}`).toEqual([own.value, own.prevMs, own.nextMs, own.status])
          if (w.changes === null) {
            expect(r.capped, `${k} ±${W} ${r.id}`).toBe(`more than 64 changes within ${windowWords(W)}`)
            expect(r.fact.changes).toBe(own.changes)
            continue
          }
          expect(r.capped).toBeNull()
          // the row reads BT1's list over [−W, W): one listed stretch per change inside the window, plus one
          const inside = w.changes.filter((x) => x.atMs > -wMs && x.atMs < wMs)
          expect(
            r.segments.every((g) => g.listed),
            `${k} ±${W} ${r.id}`,
          ).toBe(true)
          expect(r.segments.map((g) => g.from).slice(1), `${k} ±${W} ${r.id}`).toEqual(inside.map((x) => x.atMs))
          inside.forEach((x, i) => {
            expect(r.segments[i]!.value).toBe(x.from)
            expect(r.segments[i + 1]!.value).toBe(x.to)
          })
          // inside ±min(U, W) BT1 and the chart list the same changes (IR-BT §2.2 (a))
          if (own.changes !== null)
            expect(
              w.changes.filter((x) => x.atMs > -m && x.atMs <= m),
              `${k} ±${W} ${r.id}`,
            ).toEqual(own.changes.filter((x) => x.atMs > -m && x.atMs <= m))
        }
      }
    // the reference chart at ±120 min: more than 64 changes in the D40, D45 and D60 Lagnas
    const d = dataOf(charts.ref, 120, true)
    const capped = d.rows.filter((r) => r.capped !== null).map((r) => r.id)
    expect(capped).toEqual(['lagna-D40', 'lagna-D45', 'lagna-D60'])
    const d60 = d.rows.find((r) => r.id === 'lagna-D60')!
    expect(rowSpoken(d60, s0('ref'), 120, {})).toMatch(/^D60 Ṣaṣṭyaṃśa Lagna, ±120\u00a0min \(more than 64 changes within ±120\u00a0min\): /)
    expect(d60.segments.filter((g) => g.listed).map((g) => [g.from, g.to])[0]![0]).toBe(-900000)
    // the lane says the cap past its listing, `not listed` before it (T1-06 Caps; S12 review 1 of wave 4, item 15: the
    // words were in the spoken head and the titles only); with less room the window goes, then the cap
    for (const [w, past] of [
      [1068, 'more than 64 changes within ±120\u00a0min'],
      [908, 'more than 64 changes within ±120\u00a0min'],
    ] as const) {
      const { d: dd, base } = build(charts.ref, 120, w, 235, true)
      for (const id of ['lagna-D40', 'lagna-D45', 'lagna-D60']) {
        const r = dd.rows.find((x) => x.id === id)!
        const last = r.segments.length - 1
        expect([r.segments[0]!.listed, r.segments[last]!.listed], `${w} ${id}`).toEqual([false, false])
        expect(base.text.find((t) => t.id === `unl-${id}-0`)?.text, `${w} ${id}`).toBe('not listed')
        expect(base.text.find((t) => t.id === `unl-${id}-${last}`)?.text, `${w} ${id}`).toBe(past)
        expect(r.cappedShort).toBe('more than 64 changes')
      }
      // no other row's stretch says a cap
      expect(base.text.filter((t) => t.id.startsWith('unl-') && t.text !== 'not listed').map((t) => t.id.replace(/-\d+$/, ''))).toEqual(['unl-lagna-D40', 'unl-lagna-D45', 'unl-lagna-D60'])
    }
    // the ladder as the body narrows: the window first, then the cap alone, then `not listed`, then nothing, each
    // inside its stretch, never back up a rung
    const reached: number[] = []
    for (let w = 1068; w >= 260; w -= 4) {
      const { d: dd, g, base } = build(charts.ref, 120, w, 235, true)
      const r = dd.rows.find((x) => x.id === 'lagna-D60')!
      const i = r.segments.length - 1
      const last = r.segments[i]!
      const t = base.text.find((x) => x.id === `unl-lagna-D60-${i}`)
      const rung = t ? [r.capped, r.cappedShort, 'not listed'].indexOf(t.text) : 3
      expect(rung, `${w}: “${t?.text}”`).toBeGreaterThanOrEqual(0)
      if (t) expect(t.box.x1, `${w}`).toBeLessThanOrEqual(xOf(g, 120, last.to))
      reached.push(rung)
    }
    expect(reached.every((r, k) => k === 0 || r >= reached[k - 1]!)).toBe(true)
    expect([...new Set(reached)]).toEqual([0, 1, 2, 3])
  })

  it('BT2 part names: the reference chart’s D9 at ±30 min says Tulā · Deva … Kumbha · Manuṣya; the birth’s own name where no change bounds it; D1 none; a break in the names’ chaining withholds the drawing', () => {
    const s = s0('ref')
    const d9 = rowOf(charts.ref, 30, 'lagna-D9')
    expect(rowSpoken(d9, s, 30, {})).toBe(
      'D9 Navāṃśa Lagna, ±30\u00a0min: Tulā · Deva, until 04:25:50; Vṛścika · Manuṣya, from 04:25:50 until 04:40:14; Dhanus · Rākṣasa, from 04:40:14 until 04:54:33, as recorded; Makara · Deva, from 04:54:33 until 05:08:46; Kumbha · Manuṣya, from 05:08:46',
    )
    expect(d9.segments.map((g) => g.part)).toEqual(['Deva', 'Manushya', 'Rakshasa', 'Deva', 'Manushya'])
    expect(charts.ref.vargas.charts.D9?.positions.As?.deity).toBe('Rakshasa')
    expect(probeText(s, dataOf(charts.ref, 30).rows, 600000, {})).toContain('D9 Lagna Makara · Deva')
    // each part as the Vargas view's tables write it, by the app's one lookup (IN-sandhi §3; model/vargaNames `partName`,
    // SCOPE C37): IAST (`deityName`), the engine's own string kept for the chaining check alone; under the Devanagari
    // labels in Devanagari in every varga, D60's as SHASHTIAMSA_SPELLED spells it
    expect(valueWords(d9, d9.segments[2]!)).toBe('Dhanus · Rākṣasa')
    expect([partName('D9', 'Rakshasa', 'hi'), partName('D10', 'Aswini Kumara', 'iast'), partName('D60', 'Yaksha', 'iast'), partName('D60', 'Yaksha', 'hi')]).toEqual([
      'राक्षस',
      'Aśvinīkumāra',
      'Yakṣa',
      'यक्ष',
    ])
    // under the Devanagari labels every part a lane draws, says or titles is Devanagari, in every named varga (S12 review
    // 2, shot 357: `वृश्चिक · Agastya`, the sign in Devanagari and the part in IAST); the reference chart's sixteen at every
    // window, each part the engine's for its stretch
    const HI: SandhiNames = { ...NAMES, sign: (v) => signName(v, 'hi'), part: (v, n) => partName(v, n, 'hi') }
    const LATIN = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/u
    let hiParts = 0
    for (const W of WINDOW_PRESETS_MIN)
      for (const r of dataOf(charts.ref, W, true, HI).rows) {
        if (!r.varga || !NAMED.includes(r.varga)) continue
        for (const g of r.segments.filter((x) => x.listed && x.part !== null)) {
          const words = valueWords(r, g)
          const part = words.slice(words.indexOf(' · ') + 3)
          expect(part, `±${W} ${r.id} ${g.from}`).toBe(partName(r.varga, g.part!, 'hi'))
          expect(LATIN.test(part), `±${W} ${r.id} ${words}`).toBe(false)
          expect(rowSpoken(r, s, W, {}), `±${W} ${r.id} spoken`).toContain(words)
          hiParts += 1
        }
      }
    expect(hiParts).toBeGreaterThan(100)
    // no drawn word, title or spoken line of the sixteen at any window writes an engine spelling the app writes in IAST
    const ASCII = /(?<![\p{L}\p{M}])(Rakshasa|Manushya|Varuna|Vayu|Isana|Brahma|Vishnu|Siva|Ganesa|Aswini Kumara|Yaksha)(?![\p{L}\p{M}])/u
    for (const W of WINDOW_PRESETS_MIN) {
      const { d, g, base } = build(charts.ref, W, 1068, 235, true)
      const { scene } = sandhiState(base, d, g, { probeMs: 0, pins: [], selected: null, linked: null }, measure)
      const words = [...scene.text.flatMap((t) => [t.text, t.title ?? '']), ...scene.static.map((m) => m.title ?? ''), ...d.rows.map((r) => rowSpoken(r, s, W, {}))]
      expect(
        words.filter((x) => ASCII.test(x)),
        `±${W}`,
      ).toEqual([])
      expect(
        words.some((x) => x.includes('Rākṣasa')),
        `±${W}`,
      ).toBe(true)
    }
    // every named row, every chart and window: a stretch's name is the toName of the change it begins at, else the
    // fromName of the change it ends at, else the chart's own at the birth; D1 and D2 name none
    for (const k of ['ref', 'c2', 'exact'] as const)
      for (const W of WINDOW_PRESETS_MIN)
        for (const r of dataOf(charts[k], W, true).rows) {
          if (!r.varga) continue
          const cs = r.fact!.changes ?? []
          for (const g of r.segments.filter((x) => x.listed)) {
            if (!NAMED.includes(r.varga)) {
              expect(g.part, `${k} ±${W} ${r.id}`).toBeNull()
              continue
            }
            const want = cs.find((x) => x.atMs === g.from)?.part?.toName ?? cs.find((x) => x.atMs === g.to)?.part?.fromName ?? charts[k].vargas.charts[r.varga]!.positions.As!.deity!
            expect(g.part, `${k} ±${W} ${r.id} ${g.from}`).toBe(want)
          }
        }
    // a stretch no change bounds takes the chart's own name (rowSegments' birthPart)
    const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === 'D9')!
    expect(rowSegments({ ...f, prevMs: -2000000, nextMs: 2000000, changes: [] }, 900000, 1800000, 'Rakshasa').map((g) => g.part)).toEqual(['Rakshasa'])
    // a change whose fromName is not the previous change's toName withholds the drawing
    const v = bt1(charts.ref, 30)
    const broken: SensitivityWindow = {
      ...v,
      facts: v.facts.map((x) =>
        x.varga === 'D9' && x.fact === 'lagna' ? { ...x, changes: x.changes!.map((c, i) => (i === 1 ? { ...c, part: { fromName: 'Deva', toName: c.part!.toName } } : c)) } : x,
      ),
    }
    const rows = dataOf(charts.ref, 30).rows
    const check = tilingCheck(s, rows, 30, NAMES, { s: 'done', v: broken })
    expect(check.ok).toBe(false)
    // the withheld text names the row, the parts and the offsets in the card's words (IN-sandhi §7, C46): the parts
    // at −1 569 354 ms and −705 425 ms, truncated to −26:09 and −11:45
    expect(check.withheldText).toContain("D9 Navāṃśa Lagna enters part Manuṣya at −26:09 but leaves Deva at −11:45 in the window's list")
    // a Moon row is named as its row is (`Moon nakṣatra`), its values by their names, never the engine's ids or raw ms
    const nak = v.facts.find((x) => x.fact === 'moonNakshatra')!
    const unchained: SensitivityWindow = {
      ...v,
      facts: v.facts.map((x) =>
        x === nak
          ? {
              ...x,
              changes: [
                { atMs: 600000, wallMs: null, from: nak.value, to: (nak.value + 1) % 27 },
                { atMs: 1200000, wallMs: null, from: (nak.value + 2) % 27, to: (nak.value + 3) % 27 },
              ],
            }
          : x,
      ),
    }
    const moon = tilingCheck(s, rows, 30, NAMES, { s: 'done', v: unchained })
    expect(moon.ok).toBe(false)
    expect(moon.withheldText).toBe(
      `Moon nakṣatra changes to ${nakshatraIast((nak.value + 1) % 27)} at +10:00 but from ${nakshatraIast((nak.value + 2) % 27)} at +20:00 in the window's list`,
    )
    expect(moon.withheldText).not.toMatch(/moonNakshatra| ms\b|-\d/)
    // in Devanagari numerals the figures turn and the varga key keeps its Latin digits, as the rows write it
    const [deva] = numChecks([check], (x) => toNumerals(x, 'devanagari'))
    expect(deva!.withheldText).toContain("D9 Navāṃśa Lagna enters part Manuṣya at −२६:०९ but leaves Deva at −११:४५ in the window's list")
  })

  it('BT5 ticks: every tick label is the engine’s wallAt reading at its offset; on the New York chart of 2024-11-03 01:30 EDT the ticks after 02:00 EDT read the repeated hour with UTC−05:00, and the probe between the two ticks either side of the change asks its own reading', () => {
    for (const k of ['ref', 'c2', 'newYork', 'nyLmt'] as const)
      for (const W of WINDOW_PRESETS_MIN) {
        const c = charts[k]
        const s = sens(c)
        const d = dataOf(c, W)
        const walls = bt5(c, W).wallMs
        const seconds = walls.some((w) => w % 60000 !== 0)
        expect(d.ticks.map((t) => t.ms)).toEqual(tickOffsets(W))
        d.ticks.forEach((t, i) => {
          // the reading's clock, and its own offset where the clock moved between the birth and the tick
          const moved = walls[i]! - s.birthWallMs! - t.ms
          const clock = seconds ? hms(walls[i]!) : hms(walls[i]!).slice(0, 5)
          if (moved === 0) expect(t.label, `${k} ±${W} ${t.ms}`).toBe(clock)
          else expect(t.label, `${k} ±${W} ${t.ms}`).toMatch(new RegExp(`^${clock} UTC−0\\d:\\d\\d(:\\d\\d)?$`))
        })
        expect(clockCheck(s, bt1Layer(c, W), [{ ms: tickOffsets(W), wallMs: walls }]).ok, `${k} ±${W}`).toBe(true)
      }
    const ny = sens(charts.newYork)
    expect(charts.newYork.time.offsetMinutes).toBe(-240)
    expect(dataOf(charts.newYork, 30).ticks.map((t) => t.label)).toEqual(['01:00', '01:10', '01:20', '01:30', '01:40', '01:50', '01:00 UTC−05:00'])
    expect(dataOf(charts.newYork, 60).ticks.map((t) => t.label)).toEqual(['00:30', '00:50', '01:10', '01:30', '01:50', '01:10 UTC−05:00', '01:30 UTC−05:00'])
    // the probe at +29:59 lies between the tick at +20 (EDT) and the one at +30 (EST): no reading either side gives it
    const d = dataOf(charts.newYork, 30)
    const at = 30 * 60000 - 1000
    expect(readingAt(ny, d.readings, at)).toBeNull()
    expect(probeText(ny, d.rows, at, d.clock, (x) => x, { readings: d.readings, pending: true })).toMatch(/^plus 29 minutes 59 seconds, the probe's clock reading: computing: /)
    // its own reading lands: 01:59:59, the clock unmoved
    const own = wallAt({ input: charts.newYork.input, settings: charts.newYork.settings, ms: [at] }).wallMs
    const readings = clockReadings(ny, bt1Layer(charts.newYork, 30), [
      { ms: tickOffsets(30), wallMs: bt5(charts.newYork, 30).wallMs },
      { ms: [at], wallMs: own },
    ])
    expect(clockAt(ny, readings, at, d.clock)).toBe('01:59:59')
    expect(probeText(ny, d.rows, at, d.clock, (x) => x, { readings })).toMatch(/^plus 29 minutes 59 seconds, 01:59:59: /)
    // past the change, between two EST ticks, the readings give it, marked
    expect(clockAt(ny, dataOf(charts.newYork, 60).readings, 50 * 60000, d.clock)).toBe('01:20:00 UTC−05:00')
    // with no BT5 the ticks read the chart's own readings where they bracket the tick, else its offset
    const off = sandhiData({ ...inputOf(charts.newYork, 30), walls: { s: 'failed' } })
    expect(off.ticks.at(-1)!.label).toBe('+30\u00a0min')
    expect(off.ticks[3]!.label).toBe('01:30')
  })

  it('the clock check: two readings of one instant agree, and the clock change never returns to a value it left; an LMT era’s end steps by its seconds', () => {
    // New York, 18 Nov 1883 12:10 EST: the city's mean time ends 10 minutes before, the clock set back 3 min 58.567 s
    const lmt = sens(charts.nyLmt)
    const ticks = { ms: tickOffsets(30), wallMs: bt5(charts.nyLmt, 30).wallMs }
    const steps = ticks.wallMs.map((w, i) => w - lmt.birthWallMs! - ticks.ms[i]!)
    expect(steps).toEqual([238567, 238567, 0, 0, 0, 0, 0])
    expect(clockCheck(lmt, bt1Layer(charts.nyLmt, 30), [ticks]).ok).toBe(true)
    expect(dataOf(charts.nyLmt, 30).ticks.map((t) => t.label)).toEqual(['11:43:58 UTC−04:56:01', '11:53:58 UTC−04:56:01', '12:00:00', '12:10:00', '12:20:00', '12:30:00', '12:40:00'])
    // a clock that changes and changes back between readings is no zone's
    const ny = sens(charts.newYork)
    const b = ny.birthWallMs!
    // (100, 110 and 120 s: the chart lists no change between them, at 83 026 ms and 146 611 ms either side)
    const back = clockCheck(ny, null, [{ ms: [100000, 110000, 120000], wallMs: [b + 100000, b + 110000 - 3600000, b + 120000] }])
    expect(back.ok).toBe(false)
    expect(back.withheldText).toContain('returns at +2:00 to a change of +0:00 it had left')
    const two = clockCheck(ny, null, [
      { ms: [600000], wallMs: [b + 600000] },
      { ms: [600000], wallMs: [b + 601000] },
    ])
    expect(two.ok).toBe(false)
    expect(two.withheldText).toContain('two readings of the birthplace clock at +10:00 differ by +0:01')
  })

  it('pending and landing (R-R): with BT1 and BT5 in flight the lanes and the tick labels are held areas with nothing drawn in them, the words say so, and every other text stands where it stands when they land', () => {
    const LANE = new Set(['inst-seg-a', 'inst-seg-b', 'sl-unl', 'inst-fr', 'sl-junc', 'sl-junc sl-lead', 'sl-linked'])
    for (const W of [30, 120] as const)
      for (const expanded of [false, true])
        for (const [w, h] of BODIES) {
          const at = `±${W}${expanded ? ' E' : ''} ${w}×${h}`
          const held = build(charts.ref, W, w, h, expanded, 'pending')
          const land = build(charts.ref, W, w, h, expanded, 'landed')
          // the same geometry: every lane at its final size
          expect(held.g, at).toEqual(land.g)
          const areas = pendingAreas(held.d, held.g)
          expect(areas.filter((a) => a.label === WINDOW_LABEL).length, at).toBe(held.d.rows.filter((r) => r.fact).length)
          expect(
            areas.filter((a) => a.label === CLOCK_LABEL),
            at,
          ).toHaveLength(1)
          expect(pendingAreas(land.d, land.g), at).toEqual([])
          // nothing drawn in a held lane, no tick label, the audits clean
          expect(
            held.base.static.filter((m) => LANE.has(m.cls)),
            at,
          ).toEqual([])
          expect(
            held.base.text.filter((t) => t.id.startsWith('val-') || t.id.startsWith('tick-')),
            at,
          ).toEqual([])
          expect(auditScene(held.base).problems, at).toEqual([])
          const { scene } = sandhiState(held.base, held.d, held.g, { probeMs: 0, pins: [], selected: null, linked: null, focus: false }, measure)
          expect(auditScene(scene).problems, at).toEqual([])
          // every text the held scene draws stands where the landed scene draws it
          for (const t of held.base.text) {
            const l = land.base.text.find((x) => x.id === t.id)
            expect(l && [l.text, l.box], `${at} ${t.id}`).toEqual([t.text, t.box])
          }
        }
    // SHIFT with BT1 in flight for either window: both ends are built held, so no frame draws a lane's stretch, flip or
    // junction that would vanish at the commit (IN-sandhi §6a)
    const wide = build(charts.ref, 120, 1068, 235, false, 'pending')
    const narrow = build(charts.ref, 30, 1068, 235, false, 'pending').base
    const union = sandhiState(wide.base, wide.d, wide.g, { probeMs: 0, pins: [], selected: null, linked: null, focus: false }, measure).scene
    for (const p of [0, 0.5, 1])
      expect(
        windowShiftMarks(union, wide.g, 120, 30, 120, p, narrow).filter((m) => LANE.has(m.cls)),
        `p ${p}`,
      ).toEqual([])
    // the words: each row's spoken line and the probe's value text say BT1 is computing; the stepper has no flip
    const s = s0('ref')
    const d = dataOf(charts.ref, 30, false, NAMES, 'pending')
    expect(
      rowSpoken(
        d.rows.find((r) => r.id === 'lagna-D9')!,
        s,
        30,
        {},
      ),
    ).toBe('D9 Navāṃśa Lagna, ±30\u00a0min: changes over the window: computing')
    expect(probeText(s, d.rows, 0, {})).toBe('at the recorded time, 04:52:00: changes over the window: computing')
    expect(allFlips(d.rows)).toEqual([])
    expect(d.ticks.every((t) => t.label === null)).toBe(true)
    expect(pendingText(CLOCK_LABEL)).toBe('clock readings: computing')
    // within ±U with nothing capped, the chart's own lists: no BT1, no lane held
    const inside = dataOf(charts.ref, 15, false, NAMES, 'pending')
    expect(inside.rows.every((r) => !r.pending)).toBe(true)
  })

  it('the requests: BT1 where the window needs it, BT5 at the ticks, keyed by tab, chart and window; the prefetch asks the tab’s window first, then every other preset; none under an unknown time', async () => {
    const asked: { call: string; prefetch: boolean }[] = []
    const api = {
      sensitivityWindow: (r: Parameters<JyotishApi['sensitivityWindow']>[0]) => {
        asked.push({ call: `bt1 ${r.windowSec}`, prefetch: r.prefetch === true })
        return Promise.resolve({ ok: true, value: sensitivityWindow(r) })
      },
      wallAt: (r: Parameters<JyotishApi['wallAt']>[0]) => {
        asked.push({ call: `bt5 ${r.ms.join(',')}`, prefetch: r.prefetch === true })
        return Promise.resolve({ ok: true, value: wallAt(r) })
      },
    } as unknown as JyotishApi
    const ref = charts.ref
    const r30 = sandhiRequests(api, 't1', ref, 30)
    expect(await r30.bt1!.run('view')).toEqual(bt1(ref, 30))
    expect(await r30.bt5!.run('prefetch')).toEqual(bt5(ref, 30))
    expect(asked).toEqual([
      { call: 'bt1 1800', prefetch: false },
      { call: `bt5 ${tickOffsets(30).join(',')}`, prefetch: true },
    ])
    // within ±U with no shown row capped, the chart's lists cover the window: BT5 alone
    const r15 = sandhiRequests(api, 't1', ref, 15)
    expect(r15.bt1).toBeNull()
    expect(r15.bt5).not.toBeNull()
    // keys: one per tab, chart and window
    expect(r30.bt1!.key).not.toBe(sandhiRequests(api, 't2', ref, 30).bt1!.key)
    expect(r30.bt1!.key).not.toBe(sandhiRequests(api, 't1', charts.exact, 30).bt1!.key)
    expect(r30.bt1!.key).not.toBe(sandhiRequests(api, 't1', ref, 60).bt1!.key)
    expect(r30.bt1!.key).toBe(sandhiRequests(api, 't1', ref, 30).bt1!.key)
    expect([r30.bt1!.label, r30.bt5!.label]).toEqual([WINDOW_LABEL, CLOCK_LABEL])
    const own = offsetsRequest(api, 't1', charts.newYork, [1799000])
    expect(await own.run('view')).toEqual({ wallMs: [charts.newYork.sensitivity!.birthWallMs! + 1799000] })
    // the prefetch: the tab's window, then the others in preset order
    const pre = sandhiPrefetch(api, 't1', ref, 60).map((r) => r.key)
    const want = ([60, 5, 15, 30, 120] as const).flatMap((w) => {
      const r = sandhiRequests(api, 't1', ref, w)
      return [r.bt1, r.bt5].filter((x) => x !== null).map((x) => x.key)
    })
    expect(pre).toEqual(want)
    // BT5 at all five presets, BT1 at the three beyond U = 15 min
    expect(pre).toHaveLength(8)
    expect(sandhiPrefetch(api, 't1', charts.unknown, 30)).toEqual([])
  })
})

describe('Sandhi Ladder: T-PERF, the drawing’s nodes (INSTRUMENTS-PORT §6.4 Performance, IN-sandhi §4, §8)', () => {
  /** The drawing's elements as the page counts them (the svg and every element in it, MeasuredMount), the probe's
   * ring mask given its most: its defs, its mask and the mask's one cap rect (none where a text meets the cap,
   * ProbeRingMask), which the static markup does not draw. */
  type El = ReturnType<typeof createElement>
  let SceneSvg: (p: { scene: Scene; label: string }) => El
  beforeAll(async () => {
    ;({ SceneSvg } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { SceneSvg: typeof SceneSvg })
  })
  const nodesOf = (scene: Scene): number => {
    const html = renderToStaticMarkup(createElement(SceneSvg, { scene, label: 'Sandhi Ladder' }))
    return (html.match(/<[a-z]/g) ?? []).length + 3
  }
  const counts = (expanded: boolean, w: number): Record<string, number> =>
    Object.fromEntries(
      WINDOW_PRESETS_MIN.map((W) => {
        const { d, g, base } = build(charts.ref, W, w, 235, expanded)
        const { scene } = sandhiState(base, d, g, { probeMs: 0, pins: [], selected: null, linked: null }, measure)
        return [`±${W}`, nodesOf(scene)]
      }),
    )

  // SCOPE C36: the budget is 800 at every window, the sixteen shown too; no stretch draws a `<title>` (the plot's pointer
  // title carries them), so no `<title>` of a lane stretch is counted
  it('T-PERF: at most 800 nodes at every window, with the default rows and with the sixteen shown; at 1440 (1068) and 1280 (908)', () => {
    for (const w of [1068, 908]) {
      const rows = counts(false, w)
      const all = counts(true, w)
      for (const [W, n] of Object.entries(rows)) expect(n, `${w} ${W}: ${JSON.stringify(rows)}`).toBeLessThanOrEqual(800)
      for (const [W, n] of Object.entries(all)) expect(n, `${w} ${W} with the sixteen: ${JSON.stringify(all)}`).toBeLessThanOrEqual(800)
    }
  })
})

describe('Sandhi Ladder: the junctions, the hover title, the rests, the rows not listed and the Aṣṭottarī note (IN-sandhi §2–§7)', () => {
  const fills = new Set(['inst-seg-a', 'inst-seg-b', 'sl-unl', 'sl-band', 'sl-band-rec'])
  const ys = (m: Mark): number[] => (m.t === 'path' ? m.pieces.flat().map((p) => p[1]) : [])

  /** The vertical strokes of a path or line mark: x and the y span of each piece. */
  const verticals = (m: Mark): { x: number; y0: number; y1: number }[] =>
    (m.t === 'path' ? m.pieces : m.t === 'line' ? [[m.p0, m.p1]] : []).flatMap((pc) =>
      pc.length === 2 && pc[0]![0] === pc[1]![0] ? [{ x: pc[0]![0], y0: Math.min(pc[0]![1], pc[1]![1]), y1: Math.max(pc[0]![1], pc[1]![1]) }] : [],
    )
  /** Whether a vertical stroke stands inside a lane's box (its row less LANE_INSET top and bottom). */
  const inLane = (v: { y0: number; y1: number }, b: { y: number; h: number }): boolean => v.y0 < b.y + b.h - LANE_INSET - 1e-6 && v.y1 > b.y + LANE_INSET + 1e-6

  it('a junction column stands in the gaps between the lanes alone, from its first member’s to its last’s, over the fills and under the edges: every vertical stroke in a lane’s box is a flip of that lane (T1-06 lane grammar; the sixteen at ±120 min)', () => {
    const { d, g, base } = build(charts.ref, 120, 1068, 600, true)
    const order = base.static.map((m) => m.cls)
    const junc = order.indexOf('sl-junc')
    expect(junc).toBeGreaterThan(-1)
    expect(Math.max(...order.flatMap((c, i) => (fills.has(c) ? [i] : [])))).toBeLessThan(junc)
    expect(order.indexOf('inst-fr')).toBeGreaterThan(junc)
    const lanes = g.rows.map((b) => ({ b, r: d.rows.find((r) => r.id === b.id)! }))
    // in a lane's box the only edges and columns are the lane's own flips, so a lane that does not flip at a shared
    // flip keeps its stretch whole there (the column once split it into a named and an unnamed stretch)
    let checked = 0
    for (const m of base.static.filter((x) => x.cls === 'inst-fr' || x.cls === 'sl-junc'))
      for (const v of verticals(m))
        for (const { b, r } of lanes)
          if (inLane(v, b)) {
            expect(m.cls, `${r.id}: a column in the lane at ${v.x}`).toBe('inst-fr')
            expect(
              r.flips.some((ms) => Math.abs(xOf(g, 120, ms) - v.x) < 1e-6),
              `${r.id}: an edge at ${v.x} it does not flip at`,
            ).toBe(true)
            checked++
          }
    expect(checked).toBeGreaterThan(100)
    // each shared flip's column shows in the gaps between its first member's lane and its last's (where no text
    // stands across it), the gaps between lanes that do not flip there included
    const col = base.static[junc]!
    let gaps = 0
    for (const ms of d.shared) {
      const members = lanes.flatMap(({ r }, i) => (r.flips.includes(ms) ? [i] : []))
      if (members.length < 2) continue
      const x = xOf(g, 120, ms)
      const at = verticals(col).filter((v) => Math.abs(v.x - x) < 1e-6)
      for (let i = members[0]!; i < members[members.length - 1]!; i++) {
        const a = lanes[i]!.b.y + lanes[i]!.b.h - LANE_INSET
        const z = lanes[i + 1]!.b.y + LANE_INSET
        if (base.text.some((t) => x >= t.box.x0 - 1.5 && x <= t.box.x1 + 1.5 && t.box.y1 + 1.5 > a && t.box.y0 - 1.5 < z)) continue
        expect(
          at.some((v) => Math.abs(v.y0 - a) < 1e-6 && Math.abs(v.y1 - z) < 1e-6),
          `${ms} between ${lanes[i]!.r.id} and ${lanes[i + 1]!.r.id}`,
        ).toBe(true)
        gaps++
      }
    }
    expect(gaps).toBeGreaterThan(0)
  })

  it('the day ladder draws its junction column in the gaps between the lanes and its leader from the last member’s lane, over the fills and under the edges', () => {
    const u = charts.unknown.unknownTime!
    const rows = dayRows(u, dayNames())
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    const scene = dayScene(
      { window: u.window, rows, ticks: [], axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' },
      sandhiGeometry(691, 175, rows, false),
      measure,
    )
    const order = scene.static.map((m) => m.cls)
    const lastFill = Math.max(...order.flatMap((c, i) => (c === 'inst-seg-a' || c === 'inst-seg-b' ? [i] : [])))
    const firstEdge = order.indexOf('inst-fr')
    for (const c of ['sl-junc', 'sl-junc sl-lead']) {
      const i = order.indexOf(c)
      expect(i, c).toBeGreaterThan(lastFill)
      expect(i, c).toBeLessThan(firstEdge)
    }
    expect(ys(scene.static[order.indexOf('sl-junc')]!).length).toBeGreaterThan(0)
    // no column piece stands in a lane's box; each leader starts at the foot of the last member's lane box
    const g = sandhiGeometry(691, 175, rows, false)
    for (const v of scene.static.filter((m) => m.cls === 'sl-junc').flatMap(verticals)) for (const b of g.rows) expect(inLane(v, b), `${v.x} ${v.y0}–${v.y1} in ${b.id}`).toBe(false)
    const tops = new Set(g.rows.map((b) => b.y + b.h - LANE_INSET))
    for (const m of scene.static.filter((x) => x.cls === 'sl-junc sl-lead')) expect(tops.has(Math.min(...ys(m))), `${Math.min(...ys(m))}`).toBe(true)
  })

  it('the plot’s hover title is the title of the stretch under the pointer, over its fill as over its words; off the lanes none', () => {
    const { d, g } = build(charts.ref, 30, 1068, 235)
    const d1 = g.rows.find((b) => b.id === 'lagna-D1')!
    const row = d.rows.find((r) => r.id === 'lagna-D1')!
    const birth = row.segments.find((x) => x.birth)!
    // far right in the D1 lane, well away from the stretch's words at its start
    const x = xOf(g, 30, 25 * 60000)
    expect(stretchTitleAt(d, g, x, d1.y + d1.h / 2)).toBe(segmentTitle(row, birth, 30, d.num, d.unlistedTitle))
    expect(stretchTitleAt(d, g, x, d1.y + d1.h / 2)).toContain('as recorded')
    const d9 = g.rows.find((b) => b.id === 'lagna-D9')!
    const r9 = d.rows.find((r) => r.id === 'lagna-D9')!
    expect(stretchTitleAt(d, g, xOf(g, 30, 10 * 60000), d9.y + 1)).toBe(segmentTitle(r9, segmentAt(r9, 10 * 60000)!, 30, d.num, d.unlistedTitle))
    expect(stretchTitleAt(d, g, x, g.bracketY + 2)).toBeNull()
    expect(stretchTitleAt(d, g, g.x0 - 10, d1.y + 2)).toBeNull()
  })

  it('a scrolling body rests where its view ends under a whole row: the sixteen at 1440 × 900 take a 323 px card (body 247, the footer from 230 under D16), no empty band under the footer', () => {
    const CHROME = 76 // the card's header, rule line and borders (311 − 235)
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const expanded of [false, true]) {
        const d = dataOf(charts[k], 30, expanded)
        const withClocks = d.clocks.length > 0
        const natural = naturalH(d.rows, d.bar !== null, withClocks)
        const rests = restBodies(d.rows, d.bar !== null, withClocks)
        expect(
          [...rests].sort((a, b) => a - b),
          `${k}`,
        ).toEqual(rests)
        const need = { whole: CHROME + natural, rests: rests.map((b) => CHROME + b) }
        for (const avail of [CHROME + bodyMinH(d.bar !== null), 300, 332, 340, 400, need.whole + 20]) {
          const card = restingCard(avail, need)
          expect(card, `${k} ${avail}`).toBeLessThanOrEqual(Math.max(avail, CHROME + bodyMinH(d.bar !== null)))
          if (card === need.whole || card === avail) continue
          // the body rests: its view, scrolled to the top, ends where its last whole row ends
          const body = card - CHROME
          const g = sandhiGeometry(1068, body, d.rows, d.bar !== null, withClocks)
          expect(g.scrolls, `${k} ${avail}`).toBe(true)
          expect(body - g.footH - foldOf(g, 0, body).cut, `${k}${expanded ? ' E' : ''} card ${card} of ${avail}`).toBeCloseTo(0, 6)
        }
      }
    const d = dataOf(charts.ref, 30, true)
    const need = { whole: CHROME + naturalH(d.rows, true), rests: restBodies(d.rows, true).map((b) => CHROME + b) }
    expect(restingCard(332, need)).toBe(323)
    const g = sandhiGeometry(1068, 323 - CHROME, d.rows, true)
    expect(foldOf(g, 0, 323 - CHROME)).toEqual({ cut: 230, below: g.rows.filter((b) => b.y >= 230) })
    expect(foldOf(g, 0, 323 - CHROME).below[0]?.id).toBe('lagna-D20')
    // where the whole stack fits, the card takes it; where no rest fits, what there is
    expect(restingCard(need.whole + 5, need)).toBe(need.whole)
    expect(restingCard(need.rests[0]! - 1, need)).toBe(need.rests[0]! - 1)
  })

  it('the probe names the rows it finds not listed: D40, D45 and D60 Lagnas at ±120 min with the sixteen; every row beyond its listing where BT1 failed', () => {
    const s = s0('ref')
    const rows = dataOf(charts.ref, 120, true).rows
    const capped = probeText(s, rows, 3600000, {})
    expect(capped).toMatch(/; 5 others as recorded; D40, D45 and D60 Lagnas not listed$/)
    // the trial chart at +1:00:00 (BT6) is the truth the named Lagnas are checked against: a Lagna is named with the
    // trial chart's sign and part wherever its sign or part is not the recorded chart's, and counted as recorded
    // wherever both are; D10 and D24 keep the recorded sign in another part, so they are named (review 3: they were
    // counted as recorded)
    const trial = computeChart({ ...(states.reference!.input as object), timeAccuracyMin: 15 } as never, mergeCalcSettings({}), { sensitivity: false, trialOffsetMs: 3600000 })
    const listed = SHODASHA.filter((v) => !['D40', 'D45', 'D60'].includes(v))
    const at = (c: ChartResult, v: (typeof SHODASHA)[number]) => c.vargas.charts[v]!.positions.As!
    const words = (v: (typeof SHODASHA)[number]): string => {
      const a = at(trial, v)
      return `${v} Lagna ${signName(a.sign, 'iast')}${a.deity ? ` · ${partName(v, a.deity, 'iast')}` : ''}`
    }
    const moved = listed.filter((v) => at(trial, v).sign !== at(charts.ref, v).sign || at(trial, v).deity !== at(charts.ref, v).deity)
    for (const v of ['D10', 'D24'] as const) {
      expect(at(trial, v).sign, v).toBe(at(charts.ref, v).sign)
      expect(moved, v).toContain(v)
    }
    const named = capped.slice(capped.indexOf(': ') + 2, capped.indexOf('; ')).split(', ')
    expect(named).toEqual(moved.map(words))
    // the five others: the Lagnas that hold, and the rows other than the sixteen Lagnas
    expect(listed.length - moved.length + rows.filter((r) => !r.varga).length).toBe(5)
    // BT1 failed: the default rows (slot 3's D45 among them) read the chart's lists, so beyond their listing at +1:00:00
    // the Lagnas are not listed; the Moon's rows and the vāra hold their birth values there
    expect(probeText(s, dataOf(charts.ref, 120, false, NAMES, 'failed').rows, 3600000, {})).toBe('plus 1 hour, 05:52:00: 4 rows as recorded; D1, D9, D10 and D45 Lagnas not listed')
  })

  it('the Aṣṭottarī row says its applicability is open where the rule reads the Lagna: its key’s title and Varies mark, its spoken line and its stretches’ titles', () => {
    const c = charts.unknown
    const u = c.unknownTime!
    const rule = c.dashas.ashtottari.applicabilityRule ?? c.settings.dasha.ashtottari.applicability
    expect(rule).toBe('rahuFromLagnaLord')
    expect(ashtottariApplicabilityOpen(c)).toBe(true)
    const name = applicabilityRuleName(rule, { point: (id) => (id === 'Ra' ? 'Rāhu' : id) })
    const note = ashtottariOpenNote(name)
    expect(note).toBe('whether Aṣṭottarī applies under the rule “Rāhu from the Lagna lord” depends on the birth time, which is unknown')
    const rows = dayRows(u, { ...dayNames(), ashtottariOpen: name })
    const ash = rows.find((r) => r.id === 'dasha-ashtottari')!
    expect(ash.note).toBe(note)
    expect(rows.filter((r) => r.id !== 'dasha-ashtottari').every((r) => r.note === null)).toBe(true)
    for (const g of ash.segments) expect(g.title.endsWith(`; ${note}`)).toBe(true)
    const clock = dayClock(u.window, { clock: '24h', numerals: 'latin' })
    expect(dayRowSpoken(ash, (jd) => clock.at(jd, true)).startsWith(`Aṣṭottarī seed (${note}), over the day: `)).toBe(true)
    const scene = dayScene(
      { window: u.window, rows, ticks: [], axisCaption: 'Times IST UTC+05:30', clockOf: (jd) => clock.at(jd, true), variesTitle: 'varies' },
      sandhiGeometry(691, 175, rows, false),
      measure,
    )
    const key = scene.text.find((t) => t.id === 'key-dasha-ashtottari')!
    expect(key.title).toBe(note)
    const vy = scene.static.filter((m) => m.cls === 'sl-vy' && m.t === 'line' && Math.abs(m.p0[1] - (key.y + 3)) < 1e-6)
    expect(vy, 'the Varies rule under the key').toHaveLength(1)
    expect(auditScene(scene).problems).toEqual([])
    // with no open rule, nothing is said
    expect(dayRows(u, dayNames()).find((r) => r.id === 'dasha-ashtottari')!.note).toBeNull()
  })
})

describe('S12 review 3 fixes (IN-sandhi §2a, §4, §6)', () => {
  it('t₀ under the probe’s stem is broken as widely as the stem, at rest and focused: no piece of t₀ shows in a break of the stem', () => {
    const { d, g, base } = build(charts.ref, 30, 1068, 235)
    const pieces = (marks: readonly Mark[], cls: string): [number, number][] =>
      marks.filter((m) => m.cls.split(' ')[0] === cls && m.t === 'path').flatMap((m) => (m.t === 'path' ? m.pieces.map((pc) => [pc[0]![1], pc[pc.length - 1]![1]] as [number, number]) : []))
    for (const focus of [false, true]) {
      const { scene } = sandhiState(base, d, g, { probeMs: 0, pins: [], selected: null, linked: null, focus }, measure)
      const stem = pieces(scene.dynamic, 'sl-probe')
      const t0 = pieces(scene.dynamic, 'sl-t0')
      expect(stem.length, `focus ${focus}: the stem is broken round the words it crosses`).toBeGreaterThan(1)
      for (const [a, b] of t0) expect(stem.some(([s0, s1]) => s0 <= a + 1e-6 && b <= s1 + 1e-6), `focus ${focus}: t₀ ${a}–${b} inside a stem piece`).toBe(true)
    }
    // away from t₀, t₀ keeps the narrower clearance of every other stroke: more of it shows than under the stem
    const len = (ps: [number, number][]): number => ps.reduce((n, [a, b]) => n + b - a, 0)
    const at = (ms: number): number => len(pieces(sandhiState(base, d, g, { probeMs: ms, pins: [], selected: null, linked: null }, measure).scene.dynamic, 'sl-t0'))
    expect(at(600000)).toBeGreaterThan(at(0))
  })

  it('topCover: at a later row’s snap point the band down to the row is covered (the foot of the lane above, cut by the view’s top), over the lanes down to the lane’s box; elsewhere none', () => {
    const g = build(charts.ref, 30, 908, bodyMinH(true)).g
    expect(g.scrolls).toBe(true)
    expect(topCover(g, 0)).toEqual({ key: 0, lanes: 0 })
    expect(topCover(g, g.snaps[1]!)).toEqual({ key: 0, lanes: 0 })
    for (const r of g.rows.slice(1)) {
      expect(topCover(g, optionTop(r)).key, r.id).toBeCloseTo(r.y - optionTop(r), 6)
      expect(topCover(g, optionTop(r)).lanes, r.id).toBeCloseTo(r.y + LANE_INSET - optionTop(r), 6)
      // at the row's own top the key column shows the row (its ring starts there); the lanes still hide the inset
      expect(topCover(g, r.y), r.id).toEqual({ key: 0, lanes: LANE_INSET })
      expect(topCover(g, r.y + LANE_INSET), r.id).toEqual({ key: 0, lanes: 0 })
    }
    // every snap point past the axis row's is a later row's option top: each has its cover
    expect(g.snaps.slice(2).every((sn) => topCover(g, sn).key > 0)).toBe(true)
  })

  it('topCover: no junction piece stands below the band at a snap point, the sixteen at ±120 min at 1440 and 1280 (S12 review 1 of wave 3 saw a comb of 1 px stubs under the band, shot 340)', () => {
    for (const w of [1068, 908]) {
      const { g, base } = build(charts.ref, 120, w, 235, true)
      expect(g.scrolls).toBe(true)
      const pieces = base.static.filter((m) => m.cls === 'sl-junc').flatMap((m) => (m.t === 'path' ? m.pieces : []))
      expect(pieces.length, `${w}`).toBeGreaterThan(0)
      let cut = 0
      for (const sn of g.snaps) {
        const band = topCover(g, sn)
        for (const pc of pieces) {
          // a piece in the gap the band covers (it begins above the band's foot and reaches into the view): all of it
          // under the band
          const y0 = Math.min(...pc.map((p) => p[1]))
          const y1 = Math.max(...pc.map((p) => p[1]))
          if (band.lanes === 0 || !(y0 < sn + band.lanes && y1 > sn)) continue
          cut++
          expect(y1, `${w} snap ${sn}: a piece at x ${pc[0]![0]} to ${y1}, the band to ${sn + band.lanes}`).toBeLessThanOrEqual(sn + band.lanes + 1e-9)
        }
      }
      // the band covers pieces at the snap points, so the case is met
      expect(cut, `${w}`).toBeGreaterThan(0)
    }
  })

  it('topTextCuts: where the view’s top passes through a text (the body between two snap points: its scroll snaps by proximity) the text is covered from the top to its descent, 0.5 px wider either side; at the axis row’s snap point and at a row’s own top, none', () => {
    const { d, g, base } = build(charts.ref, 30, 908, bodyMinH(true, true))
    expect(g.scrolls).toBe(true)
    // the texts above the axis row (the bar's, the key line's): S12 review 1 saw the key line's descenders 1.5 px into
    // the view at the axis row's snap point; the cap's room under the key line (IN-sandhi §4) now ends them 3.4 px above it
    const head = base.text.filter((t) => t.box.y0 < g.axisY)
    const keyline = head.find((t) => t.id === 'keyline')!
    expect(g.snaps[1]! - keyline.box.y1).toBeCloseTo(3.445, 6)
    expect(topTextCuts(head, g.snaps[1]!)).toEqual([])
    const s = (keyline.box.y0 + keyline.box.y1) / 2
    const cut = head.filter((t) => t.box.y0 < s && t.box.y1 > s)
    expect(cut.map((t) => t.id)).toContain('keyline')
    const cuts = topTextCuts(head, s)
    expect(cuts).toHaveLength(cut.length)
    cut.forEach((t, i) => expect(cuts[i]).toEqual({ x0: t.box.x0 - 0.5, y0: 0, x1: t.box.x1 + 0.5, y1: t.box.y1 - s }))
    // every text the top passes through is covered, all of it left in view; a text wholly in view is under no cover
    for (const t of head) {
      if (t.box.y1 <= s) continue
      const v = { x0: t.box.x0, y0: t.box.y0 - s, x1: t.box.x1, y1: t.box.y1 - s }
      if (v.y0 < 0) expect(cuts.some((c) => c.x0 <= v.x0 && c.x1 >= v.x1 && c.y1 >= v.y1 - 1e-9), t.id).toBe(true)
      else expect(cuts.some((c) => c.x0 < v.x1 && c.x1 > v.x0 && c.y1 > v.y0), t.id).toBe(false)
    }
    expect(topTextCuts(head, 0)).toEqual([])
    expect(topTextCuts(head, g.axisY)).toEqual(topTextCuts(head.filter((t) => t.box.y1 > g.axisY), g.axisY))
    expect(d.keyLine).not.toBeNull()
    // at every snap point, the card's (with and without the other clocks, at 1440 and 1280): each text the view's top
    // cuts shows nothing below the top, covered by the band (`topCover`) or by its own cut (S12 review 1)
    for (const [k, w] of [
      ['ref', 1068],
      ['ref', 908],
      ['bombay', 1068],
      ['bombay', 908],
    ] as const) {
      const b = build(charts[k], 30, w, 235)
      const top = b.base.text.filter((t) => t.box.y0 < b.g.axisY)
      for (const sn of b.g.snaps) {
        const band = topCover(b.g, sn).key
        const own = topTextCuts(top, sn)
        for (const t of b.base.text.filter((x) => x.box.y0 < sn - 1e-6 && x.box.y1 > sn + 1e-6)) {
          const foot = t.box.y1 - sn
          const hidden = band >= foot - 1e-9 || own.some((c) => c.x0 <= t.box.x0 && c.x1 >= t.box.x1 && c.y1 >= foot - 1e-9)
          expect(hidden, `${k} ${w} snap ${sn}: ${t.id} “${t.text}”`).toBe(true)
        }
      }
    }
  })

  it('at rest at t₀ the axis has no tick of its own at t₀: the t₀ hairline and the probe’s stem are its only strokes there, each broken alike (S12 review 1 saw a 2 px grey stub between the label’s knock-out and the stem)', () => {
    for (const [w, h] of [
      [1068, 235],
      [908, 235],
    ] as const) {
      const { d, g, base } = build(charts.ref, 30, w, h)
      const t0x = xOf(g, 30, 0)
      const at = (m: Mark): boolean => (m.t === 'line' ? Math.abs(m.p0[0] - t0x) < 0.5 && Math.abs(m.p1[0] - t0x) < 0.5 : m.t === 'path' && m.pieces.every((q) => q.every((p) => Math.abs(p[0] - t0x) < 0.5)))
      expect(base.static.filter((m) => m.cls === 'inst-fu' && at(m)), `${w}`).toEqual([])
      // the other ticks stand
      expect(base.static.filter((m) => m.cls === 'inst-fu').length, `${w}`).toBe(d.ticks.filter((t) => t.ms !== 0).length)
      const { scene } = sandhiState(base, d, g, { probeMs: 0, pins: [], selected: null, linked: null }, measure)
      const stem = scene.dynamic.find((m) => m.cls === 'sl-probe')
      const t0 = scene.dynamic.find((m) => m.cls === 'sl-t0')
      expect(stem?.t === 'path' && t0?.t === 'path', `${w}`).toBe(true)
      if (stem?.t !== 'path' || t0?.t !== 'path') continue
      // every piece of t₀ lies within a piece of the stem: no part of t₀ shows outside the stem where it stands on it
      const spans = (pieces: readonly (readonly Pt[])[]): [number, number][] => pieces.map((q) => [Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))])
      for (const [a, b] of spans(t0.pieces)) expect(spans(stem.pieces).some(([c, e]) => c <= a + 1e-9 && b <= e + 1e-9), `${w} t₀ ${a}–${b}`).toBe(true)
      // and no other stroke at t₀ in the tick row
      const others = [...scene.static, ...scene.dynamic].filter((m) => m !== stem && m !== t0 && at(m) && (m.t === 'line' ? Math.min(m.p0[1], m.p1[1]) < g.tickY1 : m.t === 'path' && m.pieces.some((q) => q.some((p) => p[1] < g.tickY1))))
      expect(others.map((m) => m.cls), `${w}`).toEqual([])
    }
  })

  it('the pins store: at most three, the oldest going first, one already pinned kept where it is; the words say which', () => {
    const tab = 'pins-test'
    clearPins(tab)
    expect(pinsOf(tab)).toEqual([])
    expect(pinAt(tab, 252000)).toBe('Pin P1 +4:12')
    expect(pinAt(tab, -60000)).toBe('Pin P2 −1:00')
    expect(pinAt(tab, 252000)).toBe('P1 +4:12 is pinned already')
    expect(pinAt(tab, 0)).toBe('Pin P3 +0:00')
    expect(pinsOf(tab)).toHaveLength(MAX_PINS)
    expect(pinAt(tab, 120000)).toBe('Pin P3 +2:00 (at most 3 pins: the first one goes)')
    expect(pinsOf(tab)).toEqual([-60000, 0, 120000])
    clearPins(tab)
    expect(pinsOf(tab)).toEqual([])
  })

  describe('the inspector’s Trial time section (IN-sandhi §2a)', () => {
    type El = ReturnType<typeof createElement>
    let TrialTimeSection: (p: InspectorSectionProps) => El
    let publishSandhiInspector: (tabId: string, r: unknown) => void
    let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
    let SANDHI_OPEN: string
    beforeAll(async () => {
      // the .tsx components load at run time (the kit tests' pattern: this test project has no JSX library), and the
      // opener's module with them (it reads the DOM, which this project's types leave out)
      ;({ SANDHI_OPEN } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/sandhi/open' + '.ts')) as { SANDHI_OPEN: string })
      ;({ TrialTimeSection, publishSandhiInspector } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/sandhi/inspector' + '.tsx')) as {
        TrialTimeSection: typeof TrialTimeSection
        publishSandhiInspector: typeof publishSandhiInspector
      })
      ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
    }, 60_000)
    const html = (p: InspectorSectionProps): string =>
      renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(TrialTimeSection, p) }))
    const props = (tabId: string, chart: ChartResult = charts.ref, section: InspectorSectionProps['section'] = 'overview'): InspectorSectionProps => ({ chart, tabId, section, selection: null, period: null })
    // the section's text, a `|` between its elements (Txt's spans round the IAST words are left out)
    const text = (h: string): string =>
      h
        .replace(/<\/?span[^>]*>/g, '')
        .replace(/<[^>]+>/g, '|')
        .replace(/\|+/g, '|')

    it('is listed on the Overview while the tab’s Sandhi state is open on a chart with a known time, and nowhere else', () => {
      const tab = 'ins-applies'
      const ids = (p: InspectorSectionProps): string[] => inspectorSections(p).map((x) => x.id)
      expect(ids(props(tab))).not.toContain('sandhi.trialTime')
      setOpen(tab, SANDHI_OPEN, true)
      expect(ids(props(tab))).toContain('sandhi.trialTime')
      // titled for what it holds, never the Inspector's own `Birth time` (S1's section above it, the U note and the
      // Lagnas' stability; S12 review 2 found two sections so titled, §9 R35)
      expect(inspectorSections(props(tab)).find((x) => x.id === 'sandhi.trialTime')!.title).toBe('Trial time')
      expect(ids(props(tab, charts.ref, 'vargas'))).not.toContain('sandhi.trialTime')
      expect(ids(props(tab, charts.unknown))).not.toContain('sandhi.trialTime')
      setOpen(tab, SANDHI_OPEN, false)
      expect(ids(props(tab))).not.toContain('sandhi.trialTime')
    })

    it('at t₀ says the recorded time and its U, Back to t₀ disabled, no pins; off t₀ the trial note and the card’s words at the probe, each pin with its reading', () => {
      const tab = 'ins-words'
      const s = s0('ref')
      clearPins(tab)
      setTrialOffset(tab, 0)
      const rest = html(props(tab))
      // no pin: the one empty value (W15), `—` drawn and `none` spoken, as the section's Puṣkara row writes it
      expect(text(rest)).toBe(`|Recorded · ${uTag(s)}|Pin|Back to t₀|Pins|—none|`)
      expect(rest).toMatch(/<dd><span class="t3" title="P pins the probe"><span aria-hidden="true">—<\/span><span class="[^"]*">none<\/span><\/span><\/dd>/)
      expect(rest).toContain('aria-disabled="true"')
      // off t₀: the card publishes its words at the probe (model probeParts) and at each pin; the section shows them
      const rows = dataOf(charts.ref, 30).rows
      const ms = 252000
      setTrialOffset(tab, ms)
      expect(pinAt(tab, ms)).toBe('Pin P1 +4:12')
      const p = probeParts(s, rows, ms, {})
      expect(p.reading).not.toBeNull()
      const line = `Pin P1 ${offsetSec(ms)}: ${probeText(s, rows, ms, {})}`
      publishSandhiInspector(tab, { probeMs: ms, reading: p.reading, rows: p.rows, pins: [{ ms, reading: p.reading, line }] })
      const off = html(props(tab))
      expect(off).toContain('class="sl-ins-r sl-ins-trial"')
      expect(text(off)).toBe(`|${trialNote(ms, (x) => x)}|${p.reading}: ${p.rows}|Pin|Back to t₀|P1|+4:12 · ${p.reading}|`)
      expect(off).toContain(`title="${line}"`)
      expect(off).not.toContain('aria-disabled="true"')
      // words for another offset (the card one step behind the bus) are not shown
      publishSandhiInspector(tab, { probeMs: ms + 10000, reading: p.reading, rows: p.rows, pins: [] })
      expect(text(html(props(tab)))).toBe(`|${trialNote(ms, (x) => x)}|Pin|Back to t₀|P1|+4:12|`)
      publishSandhiInspector(tab, undefined)
      clearPins(tab)
      setTrialOffset(tab, 0)
    })
  })
})

describe('S12 green review 2 fixes (IN-sandhi §4)', () => {
  const ys = (m: Mark | undefined): [number, number][] => (m?.t === 'path' ? m.pieces.map((q) => [Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))] as [number, number]) : [])

  it('a cell’s key and its suffix stand a word space apart, read between two figures, where a lone space measures nothing (as in an SVG text); the scene’s audit finds no overlap in the bar (e2e S12-green-b2fix3-r1: `“D3” and “1” are 0.00 px apart (≥ 1)`)', () => {
    // a lone space measures nothing in an SVG text (the kit reads its widths from one); between two figures it does
    const svg: typeof measure = (t, size, weight) => (t.trim() === '' ? 0 : measure(t, size, weight))
    expect(svg(' ', 10, 400)).toBe(0)
    expect(cellSpace(svg)).toBeGreaterThanOrEqual(TEXT_GAP_PX)
    for (const w of [1068, 908]) {
      const d = dataOf(charts.ref, 30, true, NAMES, 'landed')
      const g = sandhiGeometry(w, 235, d.rows, d.bar !== null, d.clocks.length > 0)
      const base = sandhiBase(d, g, svg)
      const pairs = d.bar!.flatMap((c) => {
        const n = base.text.find((x) => x.id === `cell-${c.varga}-n`)
        return n ? [[base.text.find((x) => x.id === `cell-${c.varga}`)!, n] as const] : []
      })
      expect(pairs.map(([k]) => k.text), `${w}`).toEqual(['D3', 'D4', 'D30'])
      for (const [k, n] of pairs) expect(boxGap(k.box, n.box), `${w} ${k.text}`).toBeCloseTo(cellSpace(svg), 9)
      expect(auditScene(base).problems.filter((p) => p.startsWith('overlap')), `${w}`).toEqual([])
    }
  })

  it('the probe’s stem ends at the last lane’s foot, as t₀ does, its hit target too; no piece of it shorter than 4 px; a scrolling body’s footer draws none of it (S12 review 2: a 3 px tail under the last lane, a lone speck atop the pinned footer)', () => {
    expect(STEM_MIN).toBe(4)
    for (const k of ['ref', 'c2', 'polar'] as const)
      for (const [w, h] of [...BODIES, [908, bodyMinH(false)] as [number, number]])
        for (const focus of [false, true])
          for (const f of [-1, -0.5, 0, 0.003, 0.37, 1]) {
            const { d, g, base } = build(charts[k], 30, w, h)
            const ms = Math.round(f * 1800000)
            const { scene } = sandhiState(base, d, g, { probeMs: ms, pins: [], selected: null, linked: null, focus }, measure)
            const at = `${k} ${w}×${h} ${ms} focus ${focus}`
            // (that the stem runs through every lane no word stands across, focused or not, the focus-mark test holds)
            const stem = ys(scene.dynamic.find((m) => m.cls.split(' ')[0] === 'sl-probe'))
            for (const [, b] of stem) expect(b, at).toBeLessThanOrEqual(g.lanesBottom + 1e-9)
            for (const [a, b] of stem) expect(b - a, `${at}: a piece ${a}–${b}`).toBeGreaterThanOrEqual(STEM_MIN - 1e-9)
            for (const [, b] of ys(scene.dynamic.find((m) => m.cls === 'sl-t0'))) expect(b, at).toBeLessThanOrEqual(g.lanesBottom + 1e-9)
            expect(scene.hit.find((x) => x.key === 'probe')!.box.y1, at).toBe(g.lanesBottom)
            if (g.scrolls) expect(footBand(scene, g, null, measure).dynamic.filter((m) => m.cls.split(' ')[0] === 'sl-probe'), at).toEqual([])
          }
  })

})

describe('The probe’s focus ring (SCOPE C93, IN-sandhi §4)', () => {
  const HI: SandhiNames = {
    ...NAMES,
    sign: (v) => signName(v, 'hi'),
    vara: (v) => varaLabel(v, 'hi'),
    varaShort: (v) => varaShort(v, 'hi'),
    part: (v, n) => partName(v, n, 'hi'),
    clock: { numerals: 'devanagari' },
    num: (x) => toNumerals(x, 'devanagari'),
  }
  // the bar key's swatches (a static rect keyed `data-key`), as placePinTags takes them
  const swatchesOf = (scene: Scene): Box[] => scene.static.flatMap((m): Box[] => (m.t === 'rect' && m.data?.key !== undefined ? [{ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h }] : []))
  const meets = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  const grown = (b: Box, d: number): Box => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d })

  it('the probe’s focus ring is the cap over its head, centred on the stem, at every position: no text grown by the knock-out’s halo and no swatch of the bar’s key stands in the cap’s band over the plot, for every chart, window, label set, width and body; and at every ⇧ step and flip, a pin at the probe, the ring drawn is that cap (S12 review 1 of wave 4: 146 positions hemmed in, the ring 0 px from a swatch, the cap 5 px off the head at −W)', () => {
    const hemmed: string[] = []
    const bad: string[] = []
    let positions = 0
    // the least paper between a cap and a swatch, and between a cap and a text, over every body
    let swatchGap = Infinity
    let textGap = Infinity
    for (const [names, label] of [
      [NAMES, 'iast'],
      [HI, 'hi'],
    ] as const)
      for (const k of ['ref', 'c2', 'bombay', 'polar'] as const)
        for (const expanded of [false, true])
          for (const W of [5, 15, 30, 60, 120] as const)
            for (const [w, h] of [...BODIES, [908, bodyMinH(true)] as [number, number]]) {
              const d = dataOf(charts[k], W, expanded, names)
              const g = sandhiGeometry(w, h, d.rows, d.bar !== null, d.clocks.length > 0)
              const base = sandhiBase(d, g, measure)
              const where = `${label} ${k}${expanded ? ' all16' : ''} ±${W} ${w}×${h}`
              // every cap stands in this band: the plot's width and the cap's 14 px past each end, from the target's
              // ring's top less 1 px down to the axis row's halo
              const band: Box = { x0: g.x0 - 14, y0: g.axisY - PROBE_TOP - 2, x1: g.x1 + 14, y1: g.axisY - 1.5 }
              for (const t of base.text) {
                if (meets(grown(t.box, 1.5), band)) hemmed.push(`${where}: “${t.text}”`)
                if (t.box.x1 > band.x0 && t.box.x0 < band.x1) textGap = Math.min(textGap, t.box.y1 <= band.y0 ? band.y0 - t.box.y1 : Infinity)
              }
              for (const b of swatchesOf(base)) {
                if (meets(grown(b, 1.5), band)) hemmed.push(`${where}: a swatch at ${b.x0}`)
                swatchGap = Math.min(swatchGap, boxGap(b, band))
              }
              // the ring as drawn: every ⇧ step (10 s) across ±W and every flip a row draws, a pin at the probe (`P`)
              const at = new Set<number>(d.rows.flatMap((r) => r.flips))
              for (let ms = -W * 60000; ms <= W * 60000; ms += 10000) at.add(ms)
              for (const ms of at) {
                positions++
                const { scene } = sandhiState(base, d, g, { probeMs: ms, pins: [ms], selected: null, linked: null, focus: true }, measure)
                const cap = probeRing(scene, g)
                const px = xOf(g, W, ms)
                const hit = scene.hit.find((x) => x.key === 'probe')!.box
                if (!cap) {
                  bad.push(`${where} ${ms}: no ring`)
                  continue
                }
                const want = probeCapBox(g, px)
                if ((['x0', 'y0', 'x1', 'y1'] as const).some((e) => Math.abs(cap[e] - want[e]) > 1e-9)) bad.push(`${where} ${ms}: the ring ${JSON.stringify(cap)}, not the cap at the stem (${px})`)
                if (Math.abs(hit.x0 - (px - 12)) > 1e-9 || Math.abs(hit.x1 - (px + 12)) > 1e-9) bad.push(`${where} ${ms}: the target ${hit.x0}–${hit.x1} not centred on the stem (${px})`)
                for (const t of scene.text) if (meets(grown(t.box, 1.5), cap)) bad.push(`${where} ${ms}: “${t.text}” in the cap`)
              }
            }
    expect(hemmed.slice(0, 8)).toEqual([])
    expect(bad.slice(0, 8)).toEqual([])
    expect(positions).toBeGreaterThan(150000)
    // the key line’s words end 2.445 px above the cap’s band (CAP_ROOM, IN-sandhi §4), its swatches 4.5 px
    expect(textGap).toBeCloseTo(2.445, 6)
    expect(swatchGap).toBeCloseTo(4.5, 6)
  })
})

describe('The opening tab: the Overview and the card while the chart is computed and saved (SCOPE C129, IN-sandhi §2)', () => {
  type El = ReturnType<typeof createElement>
  let Overview: (p: { chart: ChartResult | null; preview?: ChartResult | null; idPrefix?: string }) => El
  let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
  let WorkspaceProvider: (p: { children: El }) => El
  let SANDHI_OPEN: string
  let COLLAPSED_KEY: string
  beforeAll(async () => {
    // the .tsx components load at run time (this test project has no JSX library), as the inspector's tests above
    ;({ Overview } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Overview' + '.tsx')) as { Overview: typeof Overview })
    ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
    ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
    ;({ SANDHI_OPEN } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/sandhi/open' + '.ts')) as { SANDHI_OPEN: string })
    ;({ COLLAPSED_KEY } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { COLLAPSED_KEY: string })
  }, 60_000)
  // the Overview of chart tab `tab` as TabContent renders it (its panel's id prefix ends in the tab's id)
  const html = (tab: string, chart: ChartResult | null, preview: ChartResult | null): string =>
    renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
        children: createElement(WorkspaceProvider, { children: createElement(Overview, { chart, preview, idPrefix: `ct-${tab}` }) }),
      }),
    )
  const canvas = (h: string): string => /<div class="(view-overview ov-canvas[^"]*)"/.exec(h)?.[1] ?? ''
  const spoken = (h: string): string[] => [...(/<ul [^>]*class="visually-hidden inst-spoken"[^>]*>(.*?)<\/ul>/.exec(h)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ''))

  // what this markup shows: its canvas's classes, aria-busy, the slots' ids, the card and its spoken list; that the held
  // canvas shows nothing of the chart is the next test's (overview.css read against this markup), and the drawing's one
  // area, the slot heights kept and the landing as one element are the e2e's (IN-sandhi §8, Expand)
  it('with the state opened on the tab and the intake’s preview: the canvas `ov-sandhi ov-pending` and busy, the slots D1, D9 and slot 3, the card and its spoken list `the chart: computing` alone; landed, the canvas without the hold and the chart’s spoken list', () => {
    const tab = 'tab-901'
    setOpen(tab, SANDHI_OPEN, true)
    const held = html(tab, null, charts.ref)
    // the canvas is the Sandhi state's, held (overview.css `.ov-pending`) and busy
    expect(canvas(held)).toBe('view-overview ov-canvas ov-sandhi ov-pending')
    expect(held).toMatch(/<div class="view-overview ov-canvas ov-sandhi ov-pending"[^>]* aria-busy="true"/)
    // laid out as the landed chart's first frame: its three slots and the card in the table's place
    expect([...held.matchAll(/data-chart-id="([^"]+)"/g)].map((m) => m[1])).toEqual(['ov-D1', 'ov-D9', `ov-${nearestFlipVarga(sens(charts.ref))!.varga}`])
    expect(held).toContain('data-inst="sandhi"')
    expect(spoken(held)).toEqual([`Sandhi Ladder: ${pendingText('the chart')}`])
    expect(pendingText('the chart')).toBe('the chart: computing')
    // landed: the canvas's classes without the hold, its spoken list the chart's
    const landed = html(tab, charts.ref, null)
    expect(canvas(landed)).toBe('view-overview ov-canvas ov-sandhi')
    expect(landed).not.toContain('aria-busy')
    expect(spoken(landed)[0]).toMatch(/^Sandhi Ladder: /)
    expect(spoken(landed).some((l) => l.includes('computing') && l.startsWith('Sandhi Ladder: the chart'))).toBe(false)
    expect(spoken(landed).length).toBeGreaterThan(3)
    setOpen(tab, SANDHI_OPEN, false)
  })

  // The markup as a tree of elements: tag, classes, the `hidden` attribute and own text. React's markup quotes every
  // attribute and escapes `<` and `>` in its values; its `<!-- -->` text separators are dropped.
  interface Node {
    tag: string
    cls: readonly string[]
    hidden: boolean
    text: string
    kids: Node[]
    up: Node | null
  }
  const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
  const treeOf = (h: string): Node => {
    const root: Node = { tag: '', cls: [], hidden: false, text: '', kids: [], up: null }
    let at = root
    for (const m of h.replace(/<!--.*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g)) {
      if (m[5] !== undefined) at.text += m[5]
      else if (m[1]) at = at.up!
      else {
        const attrs = m[3]!
        const el: Node = { tag: m[2]!, cls: (/\sclass="([^"]*)"/.exec(attrs)?.[1] ?? '').split(/\s+/).filter(Boolean), hidden: /\shidden=""/.test(attrs), text: '', kids: [], up: at }
        at.kids.push(el)
        if (!m[4] && !VOID.has(el.tag)) at = el
      }
    }
    return root
  }
  const all = (n: Node): Node[] => [n, ...n.kids.flatMap(all)]
  const textOf = (n: Node): string => n.text + n.kids.map(textOf).join('')
  const named = (n: Node): string => `${n.tag}${n.cls.map((c) => `.${c}`).join('')}`
  const under = (n: Node, a: Node): boolean => {
    for (let p: Node | null = n; p; p = p.up) if (p === a) return true
    return false
  }
  // A selector of overview.css as its compounds (the classes each has, and those it has not, `:not(.x)`) and the
  // combinators between them, child or descendant. A part of any other form fails the test rather than go unread.
  interface Compound {
    has: string[]
    not: string[]
  }
  const selectorOf = (sel: string): { parts: Compound[]; child: boolean[] } => {
    const toks = sel.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/)
    const parts: Compound[] = []
    const child: boolean[] = []
    toks.forEach((t, i) => {
      if (t === '>') return
      if (!/^(?:\.[\w-]+|:not\(\.[\w-]+\))+$/.test(t)) throw new Error(`a selector part this test does not read: ${t}`)
      if (parts.length) child.push(toks[i - 1] === '>')
      parts.push({ has: [...t.replace(/:not\(\.[\w-]+\)/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]!), not: [...t.matchAll(/:not\(\.([\w-]+)\)/g)].map((m) => m[1]!) })
    })
    return { parts, child }
  }
  const matches = (n: Node, s: { parts: Compound[]; child: boolean[] }, i = s.parts.length - 1): boolean => {
    const c = s.parts[i]!
    if (!c.has.every((x) => n.cls.includes(x)) || c.not.some((x) => n.cls.includes(x))) return false
    if (i === 0) return true
    if (s.child[i - 1]) return n.up !== null && matches(n.up, s, i - 1)
    for (let p = n.up; p; p = p.up) if (matches(p, s, i - 1)) return true
    return false
  }

  it('nothing of the chart shown, the card open or collapsed: every element of the held canvas is hidden in its place by an overview.css `.ov-pending` rule, or lies under one, save the card’s title, its body (the area held for `the chart`) and its spoken list; collapsed, the Grahas table too', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/views/overview.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.includes('.ov-pending'))
    // hidden in their places: by visibility, never by display, so nothing moves as the chart lands
    expect(rules.length).toBeGreaterThan(0)
    for (const r of rules) expect(r[2]).not.toMatch(/(^|[;\s])display\s*:/)
    const hiders = rules.filter((r) => /visibility\s*:\s*hidden/.test(r[2]!)).flatMap((r) => r[1]!.split(',').map(selectorOf))
    const read = (h: string) => {
      const root = treeOf(h)
      const cv = all(root).find((n) => n.cls.includes('view-overview') && n.cls.includes('ov-canvas'))!
      const card = all(cv).find((n) => n.cls.includes('inst-card') && n.cls.includes('sl-card'))!
      const hiddenBy = (n: Node): boolean => n.hidden || hiders.some((s) => matches(n, s))
      const hidden = (n: Node): boolean => {
        for (let p: Node | null = n; p && p !== cv.up; p = p.up) if (hiddenBy(p)) return true
        return false
      }
      // the card's regions that are its own while the chart is pending: its title, its body and its spoken list
      const regions = all(card).filter((n) => ['inst-t', 'inst-b', 'inst-spoken'].some((c) => n.cls.includes(c)))
      const inRegion = (n: Node): boolean => regions.some((r) => under(n, r))
      // an element neither hidden nor in a region is a box that holds a region (the canvas, the card's row, host, card
      // and title row), with no words of its own
      const shown = all(cv).filter((n) => !hidden(n) && !inRegion(n) && (!regions.some((r) => under(r, n)) || n.text.trim() !== ''))
      const table = all(cv).find((n) => n.cls.includes('panel') && n.cls.includes('lower'))!
      const body = regions.find((n) => n.cls.includes('inst-b'))!
      return { cv, card, shown: shown.map(named), title: textOf(regions.find((n) => n.cls.includes('inst-t'))!), body, table, hidden, hiddenBy, tableUnder: named(table.up!) }
    }
    const tab = 'tab-903'
    setOpen(tab, SANDHI_OPEN, true)
    const KEY = 'overview/sandhi'
    try {
      // open: the slots, the legend line, the card's controls and rule line, and the table, all hidden in their places
      const open = read(html(tab, null, charts.ref))
      expect(open.cv.cls).toContain('ov-pending')
      expect(open.card.cls).not.toContain('inst-collapsed')
      expect(open.shown).toEqual([])
      expect(open.title).toBe('Sandhi Ladderसन्धि')
      expect(textOf(open.body).trim()).toBe('')
      // collapsed (the kit's store, kept across restarts): the control row's title alone, no body, and the Grahas table
      // the row stands under hidden in its place by its own rule (not by an element above it)
      vi.stubGlobal('localStorage', { getItem: (k: string) => (k === COLLAPSED_KEY ? JSON.stringify({ [KEY]: true }) : null) })
      const shut = read(html(tab, null, charts.ref))
      expect(shut.cv.cls).toContain('ov-pending')
      expect(shut.card.cls).toContain('inst-collapsed')
      expect(shut.shown).toEqual([])
      expect(shut.title).toBe('Sandhi Ladderसन्धि')
      expect(shut.body.hidden).toBe(true)
      expect(shut.body.kids).toEqual([])
      expect(all(shut.card).some((n) => n.cls.includes('inst-spoken') || n.cls.includes('inst-rule'))).toBe(false)
      expect(shut.tableUnder).toBe('div.ov-sl-row')
      expect(all(shut.table).some((n) => n.tag === 'table')).toBe(true)
      expect(shut.hiddenBy(shut.table)).toBe(true)
      // landed, collapsed: the canvas without the hold, the table shown
      const landed = read(html(tab, charts.ref, null))
      expect(landed.cv.cls).not.toContain('ov-pending')
      expect(landed.card.cls).toContain('inst-collapsed')
      expect(landed.hidden(landed.table)).toBe(false)
      expect(all(landed.table).some((n) => n.tag === 'table')).toBe(true)
    } finally {
      vi.unstubAllGlobals()
      setOpen(tab, SANDHI_OPEN, false)
    }
  })

  it('with no preview, the state not opened, or the time unknown: an empty, busy canvas until the chart lands', () => {
    const tab = 'tab-902'
    const empty = '<div class="view-overview ov-canvas" aria-busy="true"></div>'
    expect(html(tab, null, null)).toContain(empty)
    expect(html(tab, null, charts.ref)).toContain(empty)
    setOpen(tab, SANDHI_OPEN, true)
    expect(html(tab, null, null)).toContain(empty)
    expect(html(tab, null, charts.unknown)).toContain(empty)
    expect(html(tab, null, charts.ref)).not.toContain(empty)
    setOpen(tab, SANDHI_OPEN, false)
  })
})
