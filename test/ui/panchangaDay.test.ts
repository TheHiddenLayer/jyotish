/**
 * The day pañcāṅga view model (DESIGN §5 Today, §4.7 lanes audit): label ladders, the `+1d` clock, hour ticks, and
 * the day-scroll and choghaḍiyā layouts on the reference day (Chennai, Monday 2026-12-07, 10:48 IST; the engine's
 * day record for that date and place, Hindu geometric sunrise, Lahiri).
 */
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartResult, DayPanchanga, DisplaySettings } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { CHANNEL_HANDLERS, NEVER_ABORTED } from '../../src/engine-host/channels'
import { civilDate, dayPanchangaZone, displayZone, jdToMs } from '../../src/renderer/src/model/time'
import { testMeasure } from '../../src/renderer/src/model/layout'
import type { LabelMode } from '../../src/renderer/src/model/names'
import {
  ERA_WORDS,
  dayShiftText,
  civilDateOffDay,
  dateSunriseOf,
  dayHolds,
  dayNoteText,
  dayTenure,
  todayKey,
  windowHolds,
  KSHAYA_MONTH_WORD,
  kshayaMonthTitle,
  LIMB_WORDS,
  MASA_SYSTEM_WORDS,
  PAKSHA_WORD,
  REGION_WORDS,
  RITU_SYSTEM_TRI,
  RITU_SYSTEM_WORDS,
  SANKRANTI_WORD,
  SUNRISE_FULL,
  abbrevName,
  ayanaSystemWords,
  ayanaName,
  BHADRA_WORD,
  pakshaName,
  rituName,
  termLang,
  tithiOwnName,
  spanLength,
  spanDash,
  spanText,
  varaLineName,
  choghadiyaName,
  clockSunriseOf,
  halvesNote,
  noteRuns,
  labelRungs,
  qual,
  currentOf,
  dayClock,
  dayFlags,
  langOf,
  listWords,
  nearBoundaryWords,
  durationHm,
  hourTicks,
  dayScrollX,
  karanaParts,
  DS,
  STRIP,
  layoutDayScroll,
  layoutStrip,
  spanAt,
  tithiLaneLabels,
  KNOCK_PLATE,
  knockOut,
  NOW_EDGE_CLEAR,
  NOW_TEXT_CLEAR,
  SUNRISE_SHORT,
  nakshatraLabel,
  sunriseWords,
  connectivesOf,
  karanaRungs,
  nakshatraRungs,
  nowLineX,
  tableRungs,
  yogaRungs,
  type ScrollBlockIn,
  type ScrollLaneIn,
  type StripCellIn,
} from '../../src/renderer/src/model/panchangaDay'
import { pointAbbr } from '../../src/renderer/src/model/names'
import { TYPE_SCALE } from '../../src/renderer/src/model/tokens'
import { nakRingLabel } from '../../src/renderer/src/model/wheel'

const IST = { kind: 'iana', zone: 'Asia/Kolkata' } as const
const DAY = '2026-12-07'
const SR = 2461381.536333851
const SS = 2461382.005605689
const NSR = 2461382.5367188114
/** 10:48 IST = 05:18 UTC. */
const NOW = 2461381.5 + 5.3 / 24
const O = { clock: '24h', numerals: 'latin', pastMidnight: 'next-day-date' } as const
const hhmm = (jd: number): string => dayClock(jd, IST, DAY, O).time
const tithi = [
  { index: 28, start: 2461381.369843, end: 2461382.446572 },
  { index: 29, start: 2461382.446572, end: 2461383.536009 },
]
const nak = [
  { index: 15, start: 2461380.839206, end: 2461381.929391 },
  { index: 16, start: 2461381.929391, end: 2461383.032277 },
]
const yoga = [
  { index: 5, start: 2461380.591486, end: 2461381.595008 },
  { index: 6, start: 2461381.595008, end: 2461382.608844 },
]
/** The day's karaṇas; Bhadrā on Viṣṭi, never Kṣaya (panchanga §15.13: no almanac tags a karaṇa kṣaya). */
const karana = [
  { name: 'Viṣṭi', tag: 'Bhadrā', start: 2461381.369843, end: 2461381.90653 },
  { name: 'Śakuni', tag: null, start: 2461381.90653, end: 2461382.446572 },
  { name: 'Catuṣpada', tag: null, start: 2461382.446572, end: 2461382.989794 },
]
/** An Inter-like measure: 0.5 em per glyph at 500 (the fallback rule of model/layout, 0.6, over-measures IAST). */
const measure = (t: string, px: number): number => 0.5 * px * [...t].length

// Cohesion review: Today and Pañcāṅga showed the Vedic day's date beside the time bar's civil Now with no word.
describe('before sunrise: the Vedic day of the civil date before now', () => {
  const at = (iso: string): number => Date.parse(iso) / 86_400_000 + 2440587.5
  // U5 q1: at a fixed 00:40:00 IST Home's now chip read 00:39 beside the day scroll's 00:40 (the chip read the clock
  // through `wallParts`, which floors an IANA instant, the label through `dayClock`, the nearest millisecond).
  it('names the now chip’s minute as the day scroll’s now label does, at whole minutes', async () => {
    const PARTS = '../../src/renderer/src/components/DayParts' + '.tsx'
    const { wallClock } = (await import(PARTS)) as { wallClock: (jd: number, c: { zone: typeof IST; d: DisplaySettings }) => string }
    const c = { zone: IST, d: DEFAULT_DISPLAY_SETTINGS }
    for (const iso of ['2026-12-08T19:10:00Z', '2026-12-09T03:30:00Z', '2026-12-08T18:30:00Z', '2026-12-09T01:36:00Z', '2027-01-01T00:01:00Z']) {
      const jd = at(iso)
      const want = new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(11, 16)
      expect([iso, wallClock(jd, c)]).toEqual([iso, want])
      expect(wallClock(jd, c)).toBe(dayClock(jd, IST, '2026-12-08', O).time)
    }
  })
  it('gives now’s civil date only between midnight and the next sunrise', () => {
    // 05:13 IST on 9 December, in the Vedic day of 8 December
    expect(civilDateOffDay('2026-12-08', at('2026-12-08T23:43:00Z'), IST)).toBe('2026-12-09')
    // 23:59:59 IST on the 8th and 18:30 IST: still the record's own date
    expect(civilDateOffDay('2026-12-08', at('2026-12-08T18:29:59Z'), IST)).toBeNull()
    expect(civilDateOffDay('2026-12-08', at('2026-12-08T13:00:00Z'), IST)).toBeNull()
    // 00:00:00 IST on the 9th: the civil date has turned
    expect(civilDateOffDay('2026-12-08', at('2026-12-08T18:30:00Z'), IST)).toBe('2026-12-09')
    // a day that does not hold now
    expect(civilDateOffDay('2026-12-08', null, IST)).toBeNull()
  })
  it('says both dates, with the year only across a new year, in the chosen numerals', () => {
    // an ordinary record: a sunrise and a next sunrise (the event that ends the day on now's side is the next sunrise)
    const sun = { sunrise: SR, sunset: SS, nextSunrise: NSR }
    expect(dayShiftText({ date: '2026-12-08', sun }, '2026-12-09', 'latin')).toBe('Before sunrise on 9 December: the Vedic day of 8 December')
    expect(dayShiftText({ date: '2026-12-31', sun }, '2027-01-01', 'latin')).toBe('Before sunrise on 1 January 2027: the Vedic day of 31 December 2026')
    expect(dayShiftText({ date: '2026-12-08', sun }, '2026-12-09', 'devanagari')).toBe('Before sunrise on ९ December: the Vedic day of ८ December')
  })
})

describe('names and ladders', () => {
  // Cohesion review (the requirement updated: DESIGN §4.7 rule 7's `Kṛ 14`): the pakṣa is spelled as the limb list spells
  // it, since `Śu 12` stood over the Horā lane's `Su` (the Sun) and `शु` is Śukra's code in the Devanagari mode.
  it('tithi lane: `Kṛṣṇa 14 Caturdaśī` → `Kṛṣṇa 14`; Amāvāsyā → `Amā`; Pūrṇimā → `Pūr.`; no graha code', () => {
    expect(tithiLaneLabels(29, 'iast')).toEqual({ full: 'Kṛṣṇa 14 Caturdaśī', short: 'Kṛṣṇa 14' })
    expect(tithiLaneLabels(30, 'iast')).toEqual({ full: 'Amāvāsyā', short: 'Amā' })
    expect(tithiLaneLabels(15, 'iast')).toEqual({ full: 'Pūrṇimā', short: 'Pūr.' })
    expect(tithiLaneLabels(5, 'iast')).toEqual({ full: 'Śukla 5 Pañcamī', short: 'Śukla 5' })
    expect(tithiLaneLabels(12, 'iast')).toEqual({ full: 'Śukla 12 Dvādaśī', short: 'Śukla 12' })
    expect(tithiLaneLabels(29, 'hi', 'devanagari').short).toBe('कृष्ण १४')
    expect(tithiLaneLabels(12, 'hi', 'devanagari').short).toBe('शुक्ल १२')
    // No rung opens with a graha's code in either script (`Su`, `Śu` read as Su; `शु` Śukra, `सू` Sūrya)
    const codes = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'सू', 'चं', 'मं', 'बु', 'गु', 'बृ', 'शु', 'श', 'रा', 'के']
    for (const mode of ['iast', 'en', 'hi'] as const)
      for (let t = 1; t <= 30; t++) {
        const l = tithiLaneLabels(t, mode)
        for (const r of [l.full, l.short]) {
          const head = r.split(' ')[0]!
          expect(codes.includes(head.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || codes.includes(head), `${mode} ${t} ${r}`).toBe(false)
        }
      }
  })
  it('short rung: first three letters and `.` when longer than five, never an ellipsis', () => {
    expect(abbrevName('Anurādhā')).toBe('Anu.')
    expect(abbrevName('Catuṣpada')).toBe('Cat.')
    expect(abbrevName('Viṣṭi')).toBe('Viṣṭi')
    expect(abbrevName('Śakuni')).toBe('Śak.')
  })
  it('karaṇa: the engine name without its gloss, Bhadrā from Viṣṭi', () => {
    expect(karanaParts('Vishti', 'iast')).toEqual({ name: 'Viṣṭi', bhadra: true })
    expect(karanaParts('Shakuni', 'iast')).toEqual({ name: 'Śakuni', bhadra: false })
  })
  it('choghaḍiyā names in IAST', () => {
    expect(['Amrit', 'Shubh', 'Labh', 'Chal', 'Rog', 'Kaal', 'Udveg'].map((n) => choghadiyaName(n as 'Amrit', 'iast'))).toEqual(['Amṛta', 'Śubha', 'Lābha', 'Cala', 'Roga', 'Kāla', 'Udvega'])
  })
  // Updated requirement (cohesion: model/names writes every Sanskrit proper name in IAST in English mode too, one
  // transliteration in the app; the ASCII `Amrita` beside the Overview's IAST names spelt one language two ways).
  it('choghaḍiyā names in English are the IAST ones (model/names `sanskritMode`), never a schwa-dropped form', () => {
    const ids = ['Amrit', 'Shubh', 'Labh', 'Chal', 'Rog', 'Kaal', 'Udveg'] as const
    expect(ids.map((n) => choghadiyaName(n, 'en'))).toEqual(ids.map((n) => choghadiyaName(n, 'iast')))
    expect(choghadiyaName('Kaal', 'en')).toBe('Kāla')
  })
})

describe('clock text', () => {
  it('ends on the day’s own clock: `04:13 +1d`; extended-24h reads `28:13`', () => {
    expect(dayClock(tithi[0]!.end, IST, DAY, O)).toEqual({ time: '04:13', plus: '+1d' })
    expect(dayClock(tithi[0]!.end, IST, DAY, { ...O, pastMidnight: 'extended-24h' })).toEqual({ time: '28:13', plus: null })
    expect(dayClock(nak[0]!.end, IST, DAY, O)).toEqual({ time: '15:48', plus: null })
    expect(dayClock(yoga[0]!.end, IST, DAY, O)).toEqual({ time: '07:46', plus: null })
    expect(dayClock(yoga[1]!.end, IST, DAY, O)).toEqual({ time: '08:06', plus: '+1d' })
  })
  it('sunrise 06:22, sunset 17:38; day 11h 15m, night 12h 44m (truncated)', () => {
    expect(hhmm(SR)).toBe('06:22')
    expect(hhmm(SS)).toBe('17:38')
    expect(durationHm(SS - SR)).toBe('11h 15m')
    expect(durationHm(NSR - SS)).toBe('12h 44m')
  })
  it('hour ticks: every whole IST hour between sunrise and the next sunrise', () => {
    const t = hourTicks(SR, NSR, IST)
    expect(t).toHaveLength(24)
    expect(t[0]?.hour).toBe(7)
    expect(t[23]?.hour).toBe(6)
    for (let k = 1; k < t.length; k++) expect(t[k]!.jd).toBeGreaterThan(t[k - 1]!.jd)
    expect(hhmm(t[0]!.jd)).toBe('07:00')
  })
  it('hour ticks skip the wall hour a DST gap removes (America/New_York, 2026-03-08)', () => {
    const NY = { kind: 'iana', zone: 'America/New_York' } as const
    // 2026-03-08 00:30 EST (05:30 UTC) to 06:30 EDT (10:30 UTC): 01, 03, 04, 05, 06 (02:00 does not exist)
    const a = 2461107.5 + 5.5 / 24
    const b = 2461107.5 + 10.5 / 24
    expect(hourTicks(a, b, NY).map((x) => x.hour)).toEqual([1, 3, 4, 5, 6])
  })
})

describe('lookups', () => {
  it('spanAt / currentOf: the element holding now, else the sunrise element', () => {
    expect(spanAt(nak, NOW)).toBe(0)
    expect(currentOf(yoga, NOW)?.index).toBe(1)
    expect(currentOf(yoga, null)?.index).toBe(0)
    expect(currentOf([], NOW)).toBeNull()
  })
})

function lanes(): ScrollLaneIn[] {
  return [
    { name: 'Tithi', segs: tithi.map((t) => ({ ...t, ...tithiLaneLabels(t.index + 1, 'iast'), tag: null, title: '' })) },
    { name: 'Nakṣatra', segs: nak.map((t, k) => ({ ...t, full: ['Viśākhā', 'Anurādhā'][k]!, short: abbrevName(['Viśākhā', 'Anurādhā'][k]!), tag: null, title: '' })) },
    { name: 'Yoga', segs: yoga.map((t, k) => ({ ...t, full: ['Atigaṇḍa', 'Sukarmā'][k]!, short: abbrevName(['Atigaṇḍa', 'Sukarmā'][k]!), tag: null, title: '' })) },
    { name: 'Karaṇa', segs: karana.map((t) => ({ ...t, full: t.name, short: abbrevName(t.name), title: '' })) },
  ]
}

describe('day scroll at the Today panel width (364 px)', () => {
  const out = layoutDayScroll({
    width: 364,
    t0: SR,
    t1: NSR,
    sunset: SS,
    now: NOW,
    ticks: hourTicks(SR, NSR, IST),
    clock: hhmm,
    hourText: (h) => String(h).padStart(2, '0'),
    lanes: lanes(),
    avoid: [
      { start: 2461381.594992831, end: 2461381.6536518103, text: 'Rā', title: '' },
      { start: 2461381.71231079, end: 2461381.77096977, text: 'Ya', title: '' },
      { start: 2461381.8296287498, end: 2461381.8882877296, text: 'Gu', title: '' },
    ],
    favour: [{ start: 2461381.755327375, end: 2461381.7866121647, text: 'Abhijit', title: '' }],
    measure,
  })
  it('dayScrollX is the layout’s own axis (IK §14, S15 item 97): the ticks stand on it, t0 at the gutter, t1 on the last pixel', () => {
    const X = dayScrollX(out, SR, NSR)
    expect(out.ticks).toEqual(hourTicks(SR, NSR, IST).map((t) => ({ x: Math.round(X(t.jd)) + 0.5, major: t.hour % 3 === 0 })))
    expect([X(SR), X(NSR), X(SR - 1), X(NSR + 1)]).toEqual([out.gutter, 363, out.gutter, 363])
  })
  it('six lanes, no layout faults', () => {
    expect(out.errors).toEqual([])
    expect(out.lanes).toHaveLength(4)
    expect(out.avoid?.blocks).toHaveLength(3)
    expect(out.favour?.blocks).toHaveLength(1)
  })
  it('labels: `Kṛṣṇa 14 Caturdaśī` then `Amā`; the sunrise stub of Atigaṇḍa stays unlabelled; the Bhadrā chip fits', () => {
    expect(out.lanes[0]!.segs.map((s) => s.label)).toEqual(['Kṛṣṇa 14 Caturdaśī', 'Amā'])
    expect(out.lanes[2]!.segs[0]!.label).toBeNull()
    expect(out.lanes[2]!.segs[0]!.w).toBeLessThan(24)
    expect(out.lanes[3]!.segs.map((s) => s.tag?.text ?? null)).toEqual(['Bhadrā', null, null])
    expect(out.lanes[3]!.segs[2]!.label).toBe('Cat.')
  })
  it('the current segments are the ones holding 10:48; earlier ones are past', () => {
    expect(out.lanes.map((l) => l.segs.findIndex((s) => s.cur))).toEqual([0, 0, 1, 0])
    expect(out.lanes[2]!.segs[0]!.prev).toBe(true)
  })
  it('axis: sunrise, now and sunset labels win; hour labels near them are dropped; no two overlap', () => {
    const texts = out.axis.map((a) => a.text)
    expect(texts).toContain('06:22')
    expect(texts).toContain('10:48')
    expect(texts).toContain('17:38')
    expect(texts).not.toContain('09') // 09:00 is 21 px from now
    const w = (a: (typeof out.axis)[number]): [number, number] => {
      const tw = measure(a.text, a.kind === 'now' ? DS.NOW_PX : DS.AXIS_PX)
      return a.anchor === 'start' ? [a.x, a.x + tw] : a.anchor === 'end' ? [a.x - tw, a.x] : [a.x - tw / 2, a.x + tw / 2]
    }
    const boxes = out.axis.map(w).sort((p, q) => p[0] - q[0])
    for (let k = 1; k < boxes.length; k++) expect(boxes[k]![0]).toBeGreaterThanOrEqual(boxes[k - 1]![1])
    for (const b of boxes) expect(b[1]).toBeLessThanOrEqual(364)
  })
  it('the now line runs from the axis to the foot, broken only around text it would cross', () => {
    const n = out.now
    expect(n).not.toBeNull()
    expect(n!.label).toBe('10:48')
    expect(n!.pieces[0]![0]).toBe(13)
    expect(n!.pieces[n!.pieces.length - 1]![1]).toBe(out.height)
    for (let k = 1; k < n!.pieces.length; k++) expect(n!.pieces[k]![0]).toBeGreaterThan(n!.pieces[k - 1]![1])
    // 10:48 is inside Yamagaṇḍa: the line stops short of its knocked-out `Ya` and resumes below it
    const ay = out.avoid!.y
    expect(n!.pieces.some(([a, b]) => a < ay + 14 && b > ay + 2)).toBe(false)
    // and it crosses the tithi label `Kṛṣṇa 14 Caturdaśī`, so it breaks around it too
    const ty = out.lanes[0]!.y
    expect(n!.pieces.some(([a, b]) => a < ty + 14 && b > ty + 2)).toBe(false)
  })
})

describe('choghaḍiyā strip at 364 px', () => {
  const day = ['Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Chal', 'Labh', 'Amrit'] as const
  const starts = [2461381.536334, 2461381.594993, 2461381.653652, 2461381.712311, 2461381.77097, 2461381.829629, 2461381.888288, 2461381.946947, SS]
  const out = layoutStrip({
    width: 364,
    rows: [{ kind: 'day', cells: day.map((n, k) => ({ start: starts[k]!, end: starts[k + 1]!, text: choghadiyaName(n, 'iast'), tone: 'plain', title: '' })) }],
    now: NOW,
    twoLine: false,
    measure,
  })
  it('every name fits with 2 px each side; Roga is running', () => {
    expect(out.errors).toEqual([])
    expect(out.rows[0]!.cells.findIndex((c) => c.cur)).toBe(3)
    expect(out.rows[0]!.cells.filter((c) => c.prev)).toHaveLength(3)
  })
  // U5 cohesion f3 (SCOPE I4: names were 9.5 px). The running cell's name is drawn at 600 and is fitted at 600: Inter's
  // `Udvega` is 37.3 px at 600 10 px, so a cell needs 41.3 px; G 22 left one cell in three 41 px wide at 364.
  it('every cell is 42 px or wider on Home\'s 363 and 364 px columns (G 18), and the running name is fitted at the weight it is drawn in', () => {
    const eight = (text: string): StripCellIn[] => Array.from({ length: 8 }, (_, k) => ({ start: k, end: k + 1, text, tone: 'plain' as const, title: '' }))
    for (const width of [363, 364]) {
      const s = layoutStrip({ width, rows: [{ kind: 'day', cells: eight('Udvega') }], now: 3.5, twoLine: false, measure })
      for (const c of s.rows[0]!.cells) expect(c.w, `${width}`).toBeGreaterThanOrEqual(42)
    }
    expect(STRIP.G).toBe(18)
    expect(STRIP.PX).toBe(TYPE_SCALE['2xs'][0])
    // a measure 10 % wider at 600: `Abcdefg` is 35 px at 500 and 38.5 at 600 in a 42 px cell (38 px with 2 px either side)
    const weighed = (t: string, px: number, wt = 500): number => 0.5 * px * [...t].length * (wt >= 600 ? 1.1 : 1)
    const row = (now: number | null): ReturnType<typeof layoutStrip> => layoutStrip({ width: 363, rows: [{ kind: 'day', cells: eight('Abcdefg') }], now, twoLine: false, measure: weighed })
    expect(row(null).errors).toEqual([])
    const running = row(3.5)
    expect(running.rows[0]!.cells[3]!.tw).toBe(38.5)
    expect(running.errors).toEqual(['strip: Abcdefg does not fit (38.5 in 38)'])
  })
  it('the fallback measure flags a name that does not fit', () => {
    const narrow = layoutStrip({ width: 200, rows: [{ kind: 'day', cells: [{ start: 0, end: 1, text: 'Udvega Udvega', tone: 'kal', title: '' }, ...Array.from({ length: 7 }, () => ({ start: 0, end: 1, text: 'x', tone: 'plain' as const, title: '' }))] }], now: null, twoLine: false, measure: testMeasure })
    expect(narrow.errors.length).toBeGreaterThan(0)
  })
})

describe('day flags (U5 fix 11: every kṣaya, the vṛddhi of the udaya element)', () => {
  const e = (kshaya: boolean): { index: number; start: number; end: number; kshaya: boolean } => ({ index: 0, start: 0, end: 1, kshaya })
  it('a kṣaya tithi in second place and a kṣaya yoga in third: one flag each, at their list positions', () => {
    const f = dayFlags({ tithi: [e(false), e(true), e(false)], nakshatra: [e(false), e(false)], yoga: [e(false), e(false), e(true)], tithiVriddhi: false, nakshatraVriddhi: false, yogaVriddhi: false } as never)
    expect(f).toEqual([
      { kind: 'kshaya', limb: 'tithi', at: 1 },
      { kind: 'kshaya', limb: 'yoga', at: 2 },
    ])
  })
  it('vṛddhi marks the sunrise element (position 0); karaṇas are never flagged here', () => {
    const f = dayFlags({ tithi: [e(false)], nakshatra: [e(false)], yoga: [e(false)], tithiVriddhi: true, nakshatraVriddhi: true, yogaVriddhi: false } as never)
    expect(f).toEqual([
      { kind: 'vriddhi', limb: 'tithi', at: 0 },
      { kind: 'vriddhi', limb: 'nakshatra', at: 0 },
    ])
  })
  it('an ordinary day has no flags', () => {
    expect(dayFlags({ tithi: [e(false), e(false)], nakshatra: [e(false)], yoga: [e(false)], tithiVriddhi: false, nakshatraVriddhi: false, yogaVriddhi: false } as never)).toEqual([])
  })
  it('a yoga vṛddhi marks the sunrise yoga (position 0), as the record says (IR-PA §4, PA5)', () => {
    const f = dayFlags({ tithi: [e(false)], nakshatra: [e(false)], yoga: [e(false)], tithiVriddhi: false, nakshatraVriddhi: false, yogaVriddhi: true } as never)
    expect(f).toEqual([{ kind: 'vriddhi', limb: 'yoga', at: 0 }])
  })
})

describe('near-boundary flags in words (U5 fix 21: never the raw ids)', () => {
  it('the next sunrise: one sentence for the tithi and the karaṇa', () => {
    expect(nearBoundaryWords(['tithi:nextSunrise', 'karana:nextSunrise'], 60)).toEqual([
      'The tithi and karaṇa change within 60 s of the next sunrise: their kṣaya or vṛddhi status may differ under another sunrise definition.',
    ])
  })
  it('sunrise, one limb', () => {
    expect(nearBoundaryWords(['nakshatra:sunrise'], 30)).toEqual(['The nakṣatra changes within 30 s of sunrise: under another sunrise definition the day may begin with the other one.'])
  })
  it('both kinds and the month, in that order; duplicates once', () => {
    const w = nearBoundaryWords(['tithi:sunrise', 'karana:sunrise', 'tithi:sunrise', 'yoga:nextSunrise', 'masa'], 60)
    expect(w).toHaveLength(3)
    expect(w[0]).toMatch(/^The tithi and karaṇa change within 60 s of sunrise/)
    expect(w[1]).toMatch(/^The yoga changes within 60 s of the next sunrise: its kṣaya/)
    expect(w[2]).toMatch(/^A saṃkrānti falls within a minute of the new moon/)
  })
  it('an id it does not know is left out, not shown raw', () => {
    expect(nearBoundaryWords(['lagna:sunrise', 'tithi:noon', 'weird'], 60)).toEqual([])
    expect(nearBoundaryWords([], 60)).toEqual([])
  })
  it('listWords', () => {
    expect([[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map((x) => listWords(x))).toEqual(['', 'a', 'a and b', 'a, b and c'])
  })
})

describe('label language (U5 fix 16)', () => {
  // The requirement updated (U5 w2r #6, #9; DESIGN I8): a Sanskrit name in Devanagari is Sanskrit, tagged `sa-Deva`,
  // never `hi` (the Devanagari mode changes the script of Sanskrit names, not their language).
  it('IAST is sa-Latn, Devanagari sa-Deva, English none', () => {
    expect([langOf('iast'), langOf('hi'), langOf('en')]).toEqual(['sa-Latn', 'sa-Deva', undefined])
  })
})

describe('strip rows carry their own title (U5 fix 26: equal-hour horās are clock rows, not Day / Night)', () => {
  const cells = Array.from({ length: 12 }, (_, k) => ({ start: k, end: k + 1, text: String(k + 1), tone: 'plain' as const, title: '' }))
  const out = layoutStrip({
    width: 700,
    rows: [
      { kind: 'clock', title: 'Horās 1–12, 06:00–18:00', cells },
      { kind: 'clock', title: 'Horās 13–24, 18:00–06:00', cells },
    ],
    now: null,
    twoLine: false,
    measure,
  })
  it('kind and title pass through; no row is called Day or Night', () => {
    expect(out.rows.map((r) => [r.kind, r.title])).toEqual([
      ['clock', 'Horās 1–12, 06:00–18:00'],
      ['clock', 'Horās 13–24, 18:00–06:00'],
    ])
    expect(out.errors).toEqual([])
  })
  it('a row without a title reports null', () => {
    expect(layoutStrip({ width: 364, rows: [{ kind: 'day', cells: cells.slice(0, 8) }], now: null, twoLine: false, measure }).rows[0]!.title).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------
// Kṣaya is never a karaṇa's (panchanga §15.13, decision 5): the limb list and the Karaṇa lane drop the record's flag
// ---------------------------------------------------------------------------------------------------

/**
 * The limb list and the day-scroll input, rendered from the component modules themselves. They are .tsx, which vitest
 * transforms but the node tsconfig (no JSX) does not compile, so they load at run time by a computed path with their
 * prop types here (as test/ui/planetTable.test.ts loads PlanetTable).
 */
describe('a karaṇa never carries Kṣaya, whatever the record says (U5 fix round 2)', () => {
  interface Ctx {
    p: DayPanchanga
    now: number | null
    zone: typeof IST
    zoneName: string
    mode: LabelMode
    d: DisplaySettings
    masaShow: 'both' | 'amanta' | 'purnimanta'
  }
  type PartsModule = { DayLimbs: (p: { c: Ctx; withHora?: boolean; withVara?: boolean }) => ReturnType<typeof createElement> }
  type ScrollModule = { dayScrollInput: (p: DayPanchanga, mode: LabelMode, d: DisplaySettings, zone: typeof IST, withHora: boolean) => { lanes: ScrollLaneIn[] } }
  const PARTS = '../../src/renderer/src/components/DayParts' + '.tsx'
  const SCROLL = '../../src/renderer/src/components/DayScroll' + '.tsx'
  // The reference day with every element flagged kṣaya by the record: the karaṇas as the plain position rule (E6a's
  // dayPanchanga today) marks them, the tithi and nakṣatra as a kṣaya day would.
  const record = {
    date: DAY,
    sun: { sunrise: SR, sunset: SS, nextSunrise: NSR },
    vara: { index: 1, lord: 'Mo' },
    tithi: tithi.map((t) => ({ ...t, paksha: 'krishna', numberInPaksha: t.index - 14, kshaya: true })),
    tithiVriddhi: false,
    nakshatra: nak.map((n) => ({ ...n, lord: 'Ju', padaEnds: [n.start + 0.2, n.start + 0.5, n.start + 0.8, n.end], kshaya: false })),
    nakshatraVriddhi: false,
    yoga: yoga.map((y) => ({ ...y, kshaya: false })),
    karana: [
      { name: 'Vishti', start: karana[0]!.start, end: karana[0]!.end, kshaya: true },
      { name: 'Shakuni', start: karana[1]!.start, end: karana[1]!.end, kshaya: true },
      { name: 'Chatushpada', start: karana[2]!.start, end: karana[2]!.end, kshaya: true },
    ],
    horas: [],
    rahuKalam: null,
    yamaganda: null,
    gulikaKalam: null,
    abhijit: null,
    // every record carries its warnings (none here); the vāra line reads them on a day without a sunrise
    warnings: [],
  } as unknown as DayPanchanga
  const ctx = (mode: LabelMode): Ctx => ({ p: record, now: NOW, zone: IST, zoneName: 'IST', mode, d: DEFAULT_DISPLAY_SETTINGS, masaShow: 'amanta' })
  /** The text of the limb row whose key is `k`. */
  const row = (html: string, k: string): string => {
    const rows = html.split('role="listitem"').slice(1)
    const r = rows.find((x) => new RegExp(`class="k"><span lang="sa-Latn">${k}<`).test(x)) ?? ''
    return r.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  }
  it('the limb list: Bhadrā on Viṣṭi, no Kṣaya on the current karaṇa or the two that follow; the tithi keeps its Kṣaya', async () => {
    const m = (await import(/* @vite-ignore */ PARTS)) as PartsModule
    for (const mode of ['iast', 'en', 'hi'] as const) {
      const html = renderToStaticMarkup(createElement(m.DayLimbs, { c: ctx(mode), withHora: false }))
      const ka = row(html, 'Karaṇa')
      expect(ka, mode).toMatch(mode === 'hi' ? /भद्रा/ : /Bhadr/)
      expect(ka, mode).not.toMatch(/K(ṣ|sh)aya|क्षय/)
      expect(row(html, 'Tithi'), mode).toMatch(mode === 'hi' ? /क्षय/ : /K(ṣ|sh)aya/)
    }
  })
  // U5 w2r #6, #9 (cohesion #5, U3.md §4: one Devanagari rule): the Devanagari mode wrote Hindi connectives (`फिर`,
  // `07:04 से`, `वार स्वामी`, `सूर्योदय`, `इस स्थान पर इस तिथि को सूर्योदय नहीं`) tagged `hi`, and the Devanagari glosses
  // were tagged `sa`. Now every connective is English in every mode, and every Devanagari run is a Sanskrit term or
  // name tagged `sa-Deva`.
  it('Devanagari mode: English connectives beside sa-Deva terms; no Hindi word, no lang="hi" or bare "sa" (w2r #6, #9)', async () => {
    type More = PartsModule & {
      VaraLine: (p: { c: Ctx; place: string; sunriseTitle: string }) => ReturnType<typeof createElement>
      KshayaMonthTag: (p: { mode: LabelMode; name: number }) => ReturnType<typeof createElement>
      ChoghadiyaNow: (p: { c: Ctx }) => ReturnType<typeof createElement>
    }
    const m = (await import(/* @vite-ignore */ PARTS)) as More
    const s = (await import(/* @vite-ignore */ SCROLL)) as { dayScrollInput: (p: DayPanchanga, mode: LabelMode, d: DisplaySettings, zone: typeof IST, withHora: boolean) => { favourNote: string | null } }
    const day = {
      ...record,
      horas: [
        { lord: 'Mo', start: SR, end: NOW - 0.01 },
        { lord: 'Sa', start: NOW - 0.01, end: NOW + 0.03 },
        { lord: 'Ju', start: NOW + 0.03, end: SS },
      ],
      choghadiya: {
        day: [
          { name: 'Amrit', lord: 'Mo', start: SR, end: NOW + 0.02, quality: 'favourable' },
          { name: 'Kaal', lord: 'Sa', start: NOW + 0.02, end: SS, quality: 'unfavourable' },
        ],
        night: [],
      },
      sunriseDefinition: 'hinduGeometric',
    } as unknown as DayPanchanga
    const hiD = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' as const } }
    const c = (p: DayPanchanga): Ctx => ({ ...ctx('hi'), p, d: hiD })
    const HINDI = /स्वामी|समाप्त|सूर्योदय|हिन्दू|ज्यामितीय|दक्षिणी|उत्तरी|बुधवार को|(^|[\s>(])(तक|से|में|फिर|को|पर|नहीं|अब|आगे)(?=[\s<),.]|$)/
    const text = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    const htmls = {
      limbs: renderToStaticMarkup(createElement(m.DayLimbs, { c: c(day), withHora: true, withVara: true })),
      vara: renderToStaticMarkup(createElement(m.VaraLine, { c: c(day), place: 'Chennai', sunriseTitle: '' })),
      noSunrise: renderToStaticMarkup(createElement(m.VaraLine, { c: c({ ...day, sun: { sunrise: null, sunset: null, nextSunrise: null } } as unknown as DayPanchanga), place: 'Tromsø', sunriseTitle: '' })),
      kshaya: renderToStaticMarkup(createElement(m.KshayaMonthTag, { mode: 'hi', name: 9 })),
      chog: renderToStaticMarkup(createElement(m.ChoghadiyaNow, { c: c(day) })),
    }
    for (const [k, html] of Object.entries(htmls)) {
      expect(html, k).not.toMatch(/lang="(hi|sa)"/)
      expect(text(html), k).not.toMatch(HINDI)
      // every Devanagari run sits inside an element tagged sa-Deva
      const bare = html.replace(/<(span|b|text|tspan)[^>]*lang="sa-Deva"[^>]*>[^<]*<\/\1>/g, '')
      expect(bare.match(/[^<>]{0,40}[\u0900-\u097F]+[^<>]{0,20}/g) ?? [], k).toEqual([])
    }
    expect(text(htmls.limbs)).toMatch(/2 of 3 then गु/)
    expect(text(htmls.limbs)).toMatch(/वार lord चं/)
    expect(text(htmls.limbs)).toMatch(/पाद 4 since \d\d:\d\d/)
    expect(htmls.limbs).toMatch(/<span lang="sa-Deva">वार<\/span>/)
    expect(text(htmls.vara)).toMatch(/sunrise \d\d:\d\d Hindu geometric/)
    // U5 f1 item 1 (W4): the engine's claim, `No sunrise at this place for <date>` (the date has no sunrise of its own),
    // which stays true on a §15.0.5 date where the Sun rises during the date for the next one; "on this date" was false there.
    expect(text(htmls.noSunrise)).toMatch(/no sunrise at this place for this date/)
    // ruling C35: the kṣaya-month tag is the one term, never `kṣaya follows`; its title names the month dropped (Pauṣa,
    // name 9, holds two saṃkrāntis, so Māgha is dropped), in IAST in every label mode
    expect(htmls.kshaya).toMatch(/<span lang="sa-Deva">क्षय<\/span>/)
    expect(text(htmls.kshaya)).toBe('क्षय')
    expect(htmls.kshaya).toContain('title="Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name Māgha is dropped from the year (almanacs differ in which name they drop)."')
    expect(text(htmls.chog)).toMatch(/^now अमृत until \d\d:\d\d · \u200b?then काल$/)
    // the Wednesday note: the kāla grid's key (IAST in every label mode: cohesion review, the requirement updated from
    // U5 w2r #6's `अभिजित्`, which stood beside the grid's `Abhijit`), then English
    const wed = { ...day, vara: { index: 3, lord: 'Me' }, abhijit: null } as unknown as DayPanchanga
    expect(s.dayScrollInput(wed, 'hi', hiD, IST, false).favourNote).toBe('Abhijit not observed on Wednesday')
    expect(s.dayScrollInput(wed, 'iast', DEFAULT_DISPLAY_SETTINGS, IST, false).favourNote).toBe('Abhijit not observed on Wednesday')
  })
  // Cohesion review 3: the Avoid lane's initials read as graha codes (`Rā` as Ra, `गु` as Guru, in the Horā lane above);
  // Abhijit was `Abh` inside its block on the Pañcāṅga and `Abhijit` beside it on Home.
  it('the Avoid initials are never a graha or sign code in any mode; Abhijit is one label, its whole name beside the block', async () => {
    const m = (await import(/* @vite-ignore */ SCROLL)) as { dayScrollInput: (p: DayPanchanga, mode: LabelMode, d: DisplaySettings, zone: typeof IST, withHora: boolean) => { avoid: ScrollBlockIn[]; favour: ScrollBlockIn[] } }
    const span = (a: number): { start: number; end: number } => ({ start: SR + a, end: SR + a + 0.06 })
    const day = { ...record, rahuKalam: span(0.1), yamaganda: span(0.2), gulikaKalam: span(0.3), abhijit: span(0.25) } as unknown as DayPanchanga
    for (const mode of ['iast', 'en', 'hi'] as const) {
      const d = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: mode === 'hi' ? ('hi' as const) : ('en' as const) } }
      const codes = new Set([...(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'As'] as const).map((g) => pointAbbr(g, d)), 'Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'])
      const out = m.dayScrollInput(day, mode, d, IST, true)
      const ini = out.avoid.map((b) => b.text)
      // Cohesion review (the requirement updated): one script for the period names in a label mode. The kāla grid's keys
      // are IAST in every mode, so the lanes write the same names' initials in every mode; the Devanagari `गुलि` read as
      // a cut word, and no whole Devanagari name fits Home's ~18 px block (`KALA_INITIALS`).
      expect(ini, mode).toEqual(['Rk', 'Yg', 'Gk'])
      // U5 cohesion f3: the lane's one rung below them, where a 10 px `Gk` does not fit Home's block (`layoutDayScroll`)
      expect(out.avoid.map((b) => b.more), mode).toEqual([['R'], ['Y'], ['G']])
      for (const t of [...ini, ...out.avoid.flatMap((b) => b.more ?? [])]) expect(codes.has(t), `${mode} ${t}`).toBe(false)
      // a graha code is not the initials less a mark either (`Rā` against `Ra`)
      for (const t of ini) expect([...codes].some((c) => t.normalize('NFD').replace(/[\u0300-\u036f\u0970]/g, '') === c), `${mode} ${t}`).toBe(false)
      expect(out.favour.map((b) => [b.text, b.inner]), mode).toEqual([['Abhijit', undefined]])
      // each block's title names its period as the kāla grid does
      expect(out.avoid.map((b) => b.title.split(' · ')[0])).toEqual(['Rāhu kāla', 'Yamagaṇḍa', 'Gulika kāla'])
    }
  })
  it('the kāla grid names the periods as the lanes do, IAST and tagged sa-Latn in every label mode (cohesion review)', async () => {
    const m = (await import(/* @vite-ignore */ PARTS)) as { DayKalas: (props: { c: Ctx }) => React.JSX.Element }
    const day = { ...record, rahuKalam: { start: SR + 0.1, end: SR + 0.16 }, yamaganda: { start: SR + 0.2, end: SR + 0.26 }, gulikaKalam: { start: SR + 0.3, end: SR + 0.36 }, abhijit: { start: SR + 0.25, end: SR + 0.28 }, warnings: [] } as unknown as DayPanchanga
    for (const mode of ['iast', 'en', 'hi'] as const) {
      const html = renderToStaticMarkup(createElement(m.DayKalas, { c: { ...ctx(mode), p: day } }))
      const names = [...html.matchAll(/<span lang="([^"]+)">([^<]+)<\/span>/g)].map((x) => `${x[1]} ${x[2]}`)
      expect(names, mode).toEqual(['sa-Latn Rāhu kāla', 'sa-Latn Yamagaṇḍa', 'sa-Latn Gulika kāla', 'sa-Latn Abhijit'])
    }
  })
  it('the Karaṇa lane: Bhadrā chip on Viṣṭi only; no Kṣaya in a chip or a title', async () => {
    const m = (await import(/* @vite-ignore */ SCROLL)) as ScrollModule
    const lanes = m.dayScrollInput(record, 'iast', DEFAULT_DISPLAY_SETTINGS, IST, false).lanes
    const ka = lanes.find((l) => l.name === 'Karaṇa')!
    expect(ka.segs.map((x) => x.tag)).toEqual(['Bhadrā', null, null])
    expect(ka.segs.every((x) => !/K(ṣ|sh)aya/.test(x.title))).toBe(true)
    expect(lanes.find((l) => l.name === 'Tithi')!.segs.map((x) => x.tag)).toEqual(['Kṣaya', 'Kṣaya'])
  })
})

describe('U5 QA fix 1: qualifiers, rungs, durations, the favour lane and the axis', () => {
  const tables = [
    ...Object.values(RITU_SYSTEM_TRI),
    ...Object.values(ERA_WORDS),
    ...Object.values(REGION_WORDS),
    ...Object.values(LIMB_WORDS),
    ...Object.values(MASA_SYSTEM_WORDS),
    PAKSHA_WORD,
    SANKRANTI_WORD,
    KSHAYA_MONTH_WORD,
  ]
  // The requirement updated (cohesion review 2): English mode wrote the terms in ASCII (`nakshatra`, `kshaya`) under
  // keys the chrome writes in IAST (`Nakṣatra`), so one screen spelt one word two ways. DESIGN §2.2: Sanskrit terms are
  // IAST with diacritics. Updated again (model/names: English mode writes every Sanskrit proper name in IAST too, so
  // `Kārttikādi` is no longer `Kartikadi`): every qualifier reads in English exactly as in IAST mode; English words stay
  // plain ASCII in both.
  it('every qualifier reads in English as in IAST: a Sanskrit word IAST (`sa-Latn`), an English word plain ASCII; Devanagari has no Latin letter (#2)', () => {
    for (const q of tables) {
      const en = qual(q, 'en')
      const iast = qual(q, 'iast')
      expect(en, en.text).toEqual(iast)
      if (en.lang === undefined) expect(en.text, en.text).toMatch(/^[\x20-\x7e]+$/)
      // The requirement updated (U5 w2r #6; cohesion #5, U3.md §4): the Devanagari mode changes the script of Sanskrit
      // terms only. A term reads in Devanagari, tagged sa-Deva, with no Latin letter; an English word stays the same
      // English words, untagged, never a Hindi translation.
      const hi = qual(q, 'hi')
      if (iast.lang === 'sa-Latn') {
        expect(hi.text, hi.text).toMatch(/^[\u0900-\u097F ]+$/)
        expect(hi.lang).toBe('sa-Deva')
      } else {
        expect(hi, q.iast).toEqual({ text: iast.text, lang: undefined })
        expect(hi.text, hi.text).toMatch(/^[\x20-\x7e]+$/)
      }
      expect(qual(q, 'iast').lang === undefined || qual(q, 'iast').lang === 'sa-Latn').toBe(true)
    }
    expect(qual(ERA_WORDS.kartikadi, 'iast')).toEqual({ text: 'Kārttikādi', lang: 'sa-Latn' })
    expect(qual(ERA_WORDS.kartikadi, 'en')).toEqual({ text: 'Kārttikādi', lang: 'sa-Latn' })
    expect(qual(REGION_WORDS.south, 'hi')).toEqual({ text: 'south', lang: undefined })
    expect(qual(RITU_SYSTEM_TRI.lunar, 'hi')).toEqual({ text: RITU_SYSTEM_WORDS.lunar, lang: undefined })
    for (const q of [...Object.values(LIMB_WORDS), ...Object.values(MASA_SYSTEM_WORDS), PAKSHA_WORD, SANKRANTI_WORD]) expect(qual(q, 'en'), q.iast).toEqual({ text: q.iast, lang: 'sa-Latn' })
    expect(qual(LIMB_WORDS.nakshatra, 'en').text).toBe('nakṣatra')
    // The kṣaya-month tag (ruling C35): the one term in the mode's script (KshayaMonthTag), no English connective; the
    // title names the dropped month, the one after the kept one, wrapping Phālguna (11) to Caitra (0)
    expect(qual(KSHAYA_MONTH_WORD, 'en')).toEqual({ text: 'kṣaya', lang: 'sa-Latn' })
    expect(qual(KSHAYA_MONTH_WORD, 'hi')).toEqual({ text: 'क्षय', lang: 'sa-Deva' })
    expect(kshayaMonthTitle(11)).toBe('Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name Caitra is dropped from the year (almanacs differ in which name they drop).')
    expect(kshayaMonthTitle(7)).toContain('the name Mārgaśīrṣa is dropped')
    expect(connectivesOf('en').pada).toBe('pāda')
    expect(connectivesOf('iast').pada).toBe('pāda')
  })
  it('durations pad the minutes once hours are shown (#7)', () => {
    expect(durationHm(65 / 1440)).toBe('1h 05m')
    expect(durationHm(11 * 60 / 1440 + 15 / 1440)).toBe('11h 15m')
    expect(durationHm(5 / 1440)).toBe('5m')
  })
  it('lane rungs: Latin to three letters then two; Devanagari by akṣaras (#5)', () => {
    expect(labelRungs('Catuṣpada')).toEqual(['Catuṣpada', 'Cat.', 'Ca.'])
    expect(labelRungs('Bava')).toEqual(['Bava', 'Ba.'])
    expect(labelRungs('Ba')).toEqual(['Ba'])
    const deva = labelRungs('चतुष्पद')
    expect(deva[0]).toBe('चतुष्पद')
    expect(deva.slice(1)).toEqual(['चतु.', 'च.'])
  })
  const base = {
    t0: SR,
    t1: NSR,
    sunset: SS,
    now: NOW,
    ticks: hourTicks(SR, NSR, IST),
    clock: hhmm,
    hourText: (h: number) => String(h).padStart(2, '0'),
    avoid: [],
    measure,
  }
  it('a mid-day segment under 3 px is a hairline with its title; a stub of about 20 px takes the shortest rung that fits (#5)', () => {
    // The sliver sits after a past segment (10:48 is in the first), clear of the current outline (QA2 #23) and of the
    // day's ends (U5 QA3 item 16).
    const lane: ScrollLaneIn = {
      name: 'Karaṇa',
      segs: [
        { start: SR - 0.2, end: SR + 0.4, full: 'Bava', short: 'Ba.', tag: null, title: 'Bava' },
        { start: SR + 0.4, end: SR + 0.5, full: 'Balava', short: 'Bal.', tag: null, title: 'Balava' },
        { start: SR + 0.5, end: SR + 0.502, full: 'Kaulava', short: 'Kau.', more: ['Ka.'], tag: null, title: 'Kaulava · 18:22–18:25' },
        { start: SR + 0.502, end: SR + 0.522, full: 'Taitila', short: 'Tai.', more: ['Ta.'], tag: null, title: 'Taitila' },
        { start: SR + 0.522, end: NSR, full: 'Garaja', short: 'Gar.', more: ['Ga.'], tag: null, title: 'Garaja' },
      ],
    }
    const out = layoutDayScroll({ ...base, width: 1085, lanes: [lane], favour: [] })
    const [, , a, b] = out.lanes[0]!.segs
    expect(a!.hair).toBe(true)
    expect(a!.label).toBeNull()
    expect(a!.title).toContain('Kaulava')
    expect(b!.hair).toBe(false)
    expect(b!.label).toBe('Ta.')
    expect(out.errors).toEqual([])
  })
  it('a sliver at either end of the day is drawn in no lane: the tithi and karaṇa that change together agree (U5 QA3 item 16)', () => {
    // The reference failure: the tithi and its second karaṇa both end 2 min before the next sunrise; one lane drew the
    // instant as a hairline beside the box's outline and the other (whose current outline was there) did not.
    const end = NSR - 0.0012
    const tithiLane: ScrollLaneIn = {
      name: 'Tithi',
      segs: [
        { start: SR - 0.2, end, full: 'Kṛ 14 Caturdaśī', short: 'Kṛ 14', tag: null, title: 'Kṛ 14' },
        { start: end, end: NSR + 1, full: 'Amāvāsyā', short: 'Amā', tag: null, title: 'Amāvāsyā' },
      ],
    }
    const karanaLane: ScrollLaneIn = {
      name: 'Karaṇa',
      segs: [
        { start: SR - 0.2, end: SR + 0.3, full: 'Viṣṭi', short: 'Viṣṭi', tag: null, title: 'Viṣṭi' },
        { start: SR + 0.3, end, full: 'Śakuni', short: 'Śak.', tag: null, title: 'Śakuni' },
        { start: end, end: NSR + 0.5, full: 'Catuṣpada', short: 'Cat.', tag: null, title: 'Catuṣpada' },
      ],
    }
    const startSliver: ScrollLaneIn = {
      name: 'Yoga',
      segs: [
        { start: SR - 0.5, end: SR + 0.0012, full: 'Atigaṇḍa', short: 'Ati.', tag: null, title: 'Atigaṇḍa' },
        { start: SR + 0.0012, end: NSR + 0.2, full: 'Sukarmā', short: 'Suk.', tag: null, title: 'Sukarmā' },
      ],
    }
    for (const now of [NOW, NSR - 0.002, null]) {
      const out = layoutDayScroll({ ...base, width: 1085, now, lanes: [tithiLane, karanaLane, startSliver], favour: [] })
      expect(out.lanes[0]!.segs.map((s) => s.title)).toEqual(['Kṛ 14'])
      expect(out.lanes[1]!.segs.map((s) => s.title)).toEqual(['Viṣṭi', 'Śakuni'])
      expect(out.lanes[2]!.segs.map((s) => s.title)).toEqual(['Sukarmā'])
      expect(out.lanes.flatMap((l) => l.segs).some((s) => s.hair)).toBe(false)
    }
  })
  it('an unlabelled segment of 24 px or more is a fault, except a day-edge stub narrower than its shortest rung (DESIGN §4.7 rule 7)', () => {
    // A nakṣatra lane's shortest rung is the wheel's ring label (`PĀṣā`, wider than the 24 px a three-letter stub
    // needs): a stub at the day's edge too narrow for it stays unlabelled, named in the limb list.
    const pxPerDay = (1085 - 54 - 1) / (NSR - SR)
    const ring = 'PĀṣā'
    const w = 24.5
    expect(w - 6).toBeLessThan(measure(ring, 10))
    const d = w / pxPerDay
    const seg = (start: number, end: number, title: string): ScrollLaneIn['segs'][number] => ({ start, end, full: 'Pūrvāṣāḍhā', short: ring, tag: null, title })
    const edge = layoutDayScroll({ ...base, width: 1085, now: null, lanes: [{ name: 'Nakṣatra', segs: [seg(SR - 0.5, SR + d, 'stub'), seg(SR + d, NSR + 0.2, 'rest')] }], favour: [] })
    expect(edge.lanes[0]!.segs[0]!.label).toBeNull()
    expect(edge.errors).toEqual([])
    const tail = layoutDayScroll({ ...base, width: 1085, now: null, lanes: [{ name: 'Nakṣatra', segs: [seg(SR - 0.5, NSR - d, 'rest'), seg(NSR - d, NSR + 0.5, 'stub')] }], favour: [] })
    expect(tail.errors).toEqual([])
    const mid = layoutDayScroll({ ...base, width: 1085, now: null, lanes: [{ name: 'Nakṣatra', segs: [seg(SR - 0.5, SR + 0.3, 'a'), seg(SR + 0.3, SR + 0.3 + d, 'mid'), seg(SR + 0.3 + d, NSR + 0.2, 'b')] }], favour: [] })
    expect(mid.errors).toEqual(['day scroll: unlabeled Nakṣatra segment Pūrvāṣāḍhā'])
    // and an edge stub wide enough for its shortest rung is labelled with it
    const room = layoutDayScroll({ ...base, width: 1085, now: null, lanes: [{ name: 'Nakṣatra', segs: [seg(SR - 0.5, SR + (measure(ring, 10) + 7) / pxPerDay, 'stub'), seg(SR + (measure(ring, 10) + 7) / pxPerDay, NSR + 0.2, 'rest')] }], favour: [] })
    expect(room.lanes[0]!.segs[0]!.label).toBe(ring)
  })
  it('an avoid block\'s initials: a plate round their ink box where 3 px of hatch shows either side, else per-glyph halos; a favour block has neither (U5 QA3 item 15; U5 cf2 #6, #10)', () => {
    // A fixed ink: `Ya` 7 px up, `Gu` 7.2 up, `Rā` 8 up (its macron), none below.
    const ink = (t: string): { ascent: number; descent: number } => ({ ascent: t === 'Rā' ? 8 : t === 'Gu' ? 7.2 : 7, descent: 0 })
    const kalas = [
      { start: 2461381.594992831, end: 2461381.6536518103, text: 'Rā', title: '' },
      { start: 2461381.71231079, end: 2461381.77096977, text: 'Ya', title: '' },
      { start: 2461381.8296287498, end: 2461381.8882877296, text: 'Gu', title: '' },
    ]
    const ab = { start: 2461381.755327375, end: 2461381.7866121647, text: 'Abhijit', inner: 'Abh', title: '' }
    // The Pañcāṅga view's width: blocks of about 64 px, a plate in each.
    const wide = layoutDayScroll({ ...base, width: 1085, lanes: [], avoid: kalas, favour: [ab], ink })
    const y = wide.avoid!.y
    for (const b of wide.avoid!.blocks) {
      expect(b.halo, b.text).toBe(false)
      const pl = b.plate!
      // 1 px round the advance and the lane's tallest ink (8 px up), so every plate in the lane has one height
      expect(pl).toEqual({ x: Math.round((b.tx - 1) * 10) / 10, y: Math.round((y + 11.5 - 8 - 1) * 10) / 10, w: Math.round((b.tw + 2) * 10) / 10, h: 10 })
      // the hatch shows 3 px or more either side of the plate and 1.5 px or more above and below, inside the outline
      expect(pl.x - (b.x + 0.5), b.text).toBeGreaterThanOrEqual(3)
      expect(b.x + b.w - 0.5 - (pl.x + pl.w), b.text).toBeGreaterThanOrEqual(3)
      expect(pl.y - (y + 1)).toBeGreaterThanOrEqual(1.5)
      expect(y + 15 - (pl.y + pl.h)).toBeGreaterThanOrEqual(1.5)
    }
    expect(wide.favour!.blocks[0]!.plate).toBeNull()
    expect(wide.favour!.blocks[0]!.halo).toBe(false)
    // The Today panel's width: blocks of about 19 px, too tight for a plate with hatch round it: halos.
    const narrow = layoutDayScroll({ ...base, width: 364, lanes: [], avoid: kalas, favour: [ab], ink })
    for (const b of narrow.avoid!.blocks) {
      expect(b.w, b.text).toBeLessThan(b.tw + 2 + 2 * 3 + 1)
      expect(b, b.text).toMatchObject({ plate: null, halo: true })
    }
    // the rule's numbers: 1 px of plate round the ink, 3 px of hatch either side, 1.5 px above and below
    expect(KNOCK_PLATE).toMatchObject({ pad: 1, side: 3, cap: 1.5 })
    // the rule itself: a plate that would leave 2.9 px of hatch on one side is a halo
    const box = { x: 100.5, y: 0.5, w: 30, h: 15 }
    expect(knockOut({ tx: 105, tw: 20, base: 11.5, ascent: 7, descent: 0 }, box).halo).toBe(false)
    expect(knockOut({ tx: 104.9, tw: 20, base: 11.5, ascent: 7, descent: 0 }, box).halo).toBe(true)
    // and one that leaves under 1.5 px below it (a Devanagari vowel sign under the baseline) is a halo too
    expect(knockOut({ tx: 105, tw: 20, base: 11.5, ascent: 7, descent: 2.5 }, box).halo).toBe(true)
  })
  // U5 cohesion f3 (SCOPE I4: the initials were 9.5 px). At the 10 px floor Inter's `Gk` is 13.19 px at 600, so an
  // eighth of a December day on Home's 364 px axis (16.6 px at Delhi, 17.1 at Ujjain) cannot hold it with 2 px either
  // side. The lane steps down one rung for all its blocks together; a block too narrow even for one letter is drawn
  // unlabelled (its title still names it), as a day-edge stub is (DESIGN §4.7 rule 7), never a fault.
  it('the Avoid initials at 10 px: `Rk Yg Gk` where every block holds them, else `R Y G` for the whole lane; a block too narrow for a letter stays unlabelled', () => {
    const at = (x: number): number => SR + ((x - 54) / (364 - 54 - 1)) * (NSR - SR)
    const kala = (x0: number, x1: number, text: string, one: string): ScrollBlockIn => ({ start: at(x0), end: at(x1), text, more: [one], title: text })
    const lane = (w3: number): ScrollBlockIn[] => [kala(100, 120, 'Rk', 'R'), kala(150, 170, 'Yg', 'Y'), kala(200, 200 + w3, 'Gk', 'G')]
    const run = (w3: number): ReturnType<typeof layoutDayScroll> => layoutDayScroll({ ...base, width: 364, lanes: [], avoid: lane(w3), favour: [] })
    // the measure here: 5 px a letter at 10 px, so two letters and 2 px either side need 14 px, one letter 9
    for (const [w3, want] of [
      [20, ['Rk', 'Yg', 'Gk']],
      [14, ['Rk', 'Yg', 'Gk']],
      [13.9, ['R', 'Y', 'G']],
      [9, ['R', 'Y', 'G']],
      [8.9, ['R', 'Y', '']],
    ] as const) {
      const out = run(w3)
      expect(out.avoid!.blocks.map((b) => b.text), `${w3}`).toEqual(want)
      expect(out.errors, `${w3}`).toEqual([])
      // every label drawn holds 2 px either side of its block (`R Y G` at 13.9 px: never `Rk Yg G`, one rung a lane)
      out.avoid!.blocks.forEach((b, k) => {
        if (b.text) expect(measure(b.text, DS.K_PX) + 4, `${w3} ${b.text}`).toBeLessThanOrEqual([20, 20, w3][k]! + 1e-6)
      })
    }
    const bare = run(8.9).avoid!.blocks[2]!
    expect(bare).toMatchObject({ text: '', tw: 0, plate: null, halo: false, title: 'Gk' })
    expect(DS.K_PX).toBe(TYPE_SCALE['2xs'][0])
  })
  // U5 cohesion f3 (SCOPE I4: the chip text was 8.5 px). The 11 px chip stays in the 16 px lane, its text at 10 px on a
  // baseline 10.5 px down. Inter 600 at 10 px, measured in Electron (canvas actualBoundingBox): Bhadrā's macron stands
  // 7.35 px over the baseline and Kṣaya's y 2.16 under it; क्षय and भद्रा keep within 6.32 up and 0.93 down.
  it('a lane chip at 10 px keeps its text\'s ink inside its stroke, and itself 1 px inside the segment\'s outline', () => {
    const UP = 7.35
    const DOWN = 2.16
    expect(DS.TAG_PX).toBe(TYPE_SCALE['2xs'][0])
    // the chip's 1 px stroke is centred on its rect: inner edges at TAG_Y + 0.5 and TAG_Y + TAG_H − 0.5
    expect(DS.TAG_BASE - UP).toBeGreaterThanOrEqual(DS.TAG_Y + 0.5)
    expect(DS.TAG_BASE + DOWN).toBeLessThanOrEqual(DS.TAG_Y + DS.TAG_H - 0.5)
    // the segment's outline: a 15 px rect at y + 0.5 with a 1 px stroke, so its inner edges are at 1 and LH − 1
    expect(DS.TAG_Y - 0.5 - 1).toBeGreaterThanOrEqual(1)
    expect(DS.LH - 1 - (DS.TAG_Y + DS.TAG_H + 0.5)).toBeGreaterThanOrEqual(1)
  })
  it('a choghaḍiyā avoid cell: plates for its name and start time where hatch shows round them, else halos for both (U5 cf2 #10)', () => {
    const ink = (): { ascent: number; descent: number } => ({ ascent: 7, descent: 0 })
    const cell = (k: number, tone: 'kal' | 'fav' | 'plain'): StripCellIn => ({ start: k, end: k + 1, text: 'Roga', sub: '09:28', tone, title: '' })
    const two = layoutStrip({ width: 364, rows: [{ kind: 'day', cells: [cell(0, 'kal'), cell(1, 'fav')] }], now: null, twoLine: true, measure, ink })
    const [kal, fav] = two.rows[0]!.cells
    expect(kal!.knock!.name.plate).toEqual({ x: Math.round((kal!.cx - measure('Roga', STRIP.PX) / 2 - 1) * 10) / 10, y: 3.5, w: Math.round((measure('Roga', STRIP.PX) + 2) * 10) / 10, h: 9 })
    expect(kal!.knock!.sub!.plate).not.toBeNull()
    expect(fav!.knock).toBeNull()
    // eight cells of 36 or 37 px (W 320, G 18): a 30 px name's plate (32 px) would leave 2 to 2.5 px of hatch either side
    const eight = layoutStrip({ width: 320, rows: [{ kind: 'day', cells: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ ...cell(k, 'kal'), text: 'Udvega' })) }], now: null, twoLine: true, measure, ink })
    for (const c of eight.rows[0]!.cells) expect(c.knock).toEqual({ name: { plate: null, halo: true }, sub: { plate: null, halo: true } })
  })
  it('Abhijit: `Abh` inside its outline when it fits, else the whole name to its right; a Wednesday note when none (#25)', () => {
    const ab = { start: 2461381.755327375, end: 2461381.7866121647, text: 'Abhijit', inner: 'Abh', title: '' }
    const wide = layoutDayScroll({ ...base, width: 1085, lanes: [], favour: [ab] })
    expect(wide.favour!.blocks[0]).toMatchObject({ text: 'Abh', inside: true })
    const b = wide.favour!.blocks[0]!
    expect(b.tx).toBeGreaterThanOrEqual(b.x + 3 - 1e-9)
    expect(b.tx + measure('Abh', DS.K_PX)).toBeLessThanOrEqual(b.x + b.w - 2)
    const narrow = layoutDayScroll({ ...base, width: 364, lanes: [], favour: [ab] })
    expect(narrow.favour!.blocks[0]).toMatchObject({ text: 'Abhijit', inside: false })
    const wed = layoutDayScroll({ ...base, width: 364, lanes: [], favour: [], favourNote: 'Abhijit not observed on Wednesday' })
    expect(wed.favour!.note?.text).toBe('Abhijit not observed on Wednesday')
    expect(narrow.favour!.note).toBeNull()
  })
  it('the axis keeps every hour label 12 px from the sunrise, sunset and now labels (#19)', () => {
    for (const width of [364, 404, 700, 1085]) {
      const out = layoutDayScroll({ ...base, width, lanes: [], favour: null })
      const box = (a: (typeof out.axis)[number]): [number, number] => {
        const tw = measure(a.text, a.kind === 'now' ? DS.NOW_PX : DS.AXIS_PX)
        return a.anchor === 'start' ? [a.x, a.x + tw] : a.anchor === 'end' ? [a.x - tw, a.x] : [a.x - tw / 2, a.x + tw / 2]
      }
      for (const h of out.axis.filter((a) => a.kind === 'hour'))
        for (const s of out.axis.filter((a) => a.kind !== 'hour')) {
          const [a0, a1] = box(h)
          const [b0, b1] = box(s)
          expect(Math.max(b0 - a1, a0 - b1), `${width}: ${h.text} near ${s.text}`).toBeGreaterThanOrEqual(12 - 0.11)
        }
    }
  })
  // Updated requirement (U5 q3: the now label was dropped near sunrise or sunset, more than 4 h a day on Home's 364 px
  // axis, leaving the accent line under a sun label's digits). Now's label is never dropped; a sun label it would meet
  // steps beside its own edge instead (sunrise into the gutter, ending at the axis start; sunset to the side of its edge
  // away from now), so all three times stay on the axis all day.
  it('sunrise, sunset and now always carry their times: now on its line or beside it, a sun label beside its edge when now needs the room; no hour within 12 px of the day edge (q3, cf2 #9)', () => {
    const box = (a: { x: number; text: string; anchor: string; kind: string }): [number, number] => {
      const tw = measure(a.text, a.kind === 'now' ? DS.NOW_PX : DS.AXIS_PX)
      return a.anchor === 'start' ? [a.x, a.x + tw] : a.anchor === 'end' ? [a.x - tw, a.x] : [a.x - tw / 2, a.x + tw / 2]
    }
    const moved = { rise: 0, set: 0, rest: 0 }
    for (const width of [364, 404, 700, 1085])
      for (let m = 0; m < (NSR - SR) * 1440; m += 5) {
        const now = SR + m / 1440
        const out = layoutDayScroll({ ...base, width, now, lanes: [], favour: null })
        const at = `${width} px, now ${hhmm(now)}`
        const nl = out.axis.find((a) => a.kind === 'now')
        expect(nl, at).toBeDefined()
        expect(nl!.text, at).toBe(hhmm(now))
        // on its line, or 2 px beside it
        expect(nl!.anchor === 'middle' ? nl!.x : nl!.anchor === 'end' ? nl!.x + 2 : nl!.x - 2, at).toBeCloseTo(out.now!.x, 1)
        const sun = out.axis.filter((a) => a.kind === 'sun')
        expect(sun.map((a) => a.text), at).toEqual([hhmm(SR), hhmm(SS)])
        const [rise, set] = sun as [(typeof sun)[number], (typeof sun)[number]]
        const xs = out.dayBar.xs!
        // sunrise from the axis start, or ending 2 px before it; sunset centred on its edge, or 2 px beside it away from now
        expect([`start ${DS.G}`, `end ${DS.G - 2}`], at).toContain(`${rise.anchor} ${rise.x}`)
        if (set.anchor === 'middle') expect(set.x, at).toBeCloseTo(xs, 1)
        else if (out.now!.x >= xs) expect([set.anchor, set.x], at).toEqual(['end', Math.round((xs - 2) * 10) / 10])
        else expect([set.anchor, set.x], at).toEqual(['start', Math.round((xs + 2) * 10) / 10])
        if (rise.anchor === 'end') moved.rise++
        if (set.anchor !== 'middle') moved.set++
        if (rise.anchor === 'start' && set.anchor === 'middle') moved.rest++
        for (const h of out.axis.filter((a) => a.kind === 'hour')) {
          const [a0, a1] = box(h)
          expect(Math.max(xs - a1, a0 - xs), `${at}: ${h.text}`).toBeGreaterThanOrEqual(12 - 0.11)
        }
        const boxes = out.axis.map(box).sort((p, q) => p[0] - q[0])
        for (let k = 1; k < boxes.length; k++) expect(boxes[k]![0], at).toBeGreaterThanOrEqual(boxes[k - 1]![1] + 4 - 0.11)
        expect(boxes[0]![0], at).toBeGreaterThanOrEqual(0)
        expect(boxes[boxes.length - 1]![1], at).toBeLessThanOrEqual(width)
      }
    // both steps aside are exercised by the sweep, and most of the day needs neither
    expect(moved.rise).toBeGreaterThan(0)
    expect(moved.set).toBeGreaterThan(0)
    expect(moved.rest).toBeGreaterThan(moved.rise + moved.set)
  })
})

describe('U5 cf2: spans, durations, the vāra line, the sunrise definition', () => {
  /** An IST wall time on 2026-12-07 as a JD (IST = UTC + 5:30). */
  const ist = (h: number, m: number, s = 0): number => 2461381.5 + (h * 3600 + m * 60 + s - 5.5 * 3600) / 86_400
  // Updated requirement (U5 f4; it supersedes #17's once-written shared offset): each end carries its own day offset,
  // as every time on the day's clock does, so a span wholly on the next date (`00:30 +1d – 02:17 +1d`) never reads like
  // one that crosses midnight (`22:10 – 00:40 +1d`). Written once after the span, `00:30 – 02:17 +1d` read as a span from
  // 00:30 today to 02:17 tomorrow.
  it('a span with a day offset spaces its dash; each end carries its own offset (#17, U5 f4)', () => {
    expect(spanText({ time: '19:00', plus: '−1d' }, { time: '06:32', plus: null })).toBe('19:00 −1d – 06:32')
    expect(spanText({ time: '00:30', plus: '+1d' }, { time: '02:17', plus: '+1d' })).toBe('00:30 +1d – 02:17 +1d')
    expect(spanText({ time: '22:10', plus: null }, { time: '00:40', plus: '+1d' })).toBe('22:10 – 00:40 +1d')
    expect(spanText({ time: '05:10', plus: null }, { time: '06:58', plus: null })).toBe('05:10–06:58')
    expect(spanDash({ time: '00:30', plus: '+1d' }, { time: '02:17', plus: '+1d' })).toBe(' – ')
    expect(spanDash({ time: '05:10', plus: null }, { time: '06:58', plus: null })).toBe('–')
  })
  // Updated requirement (U5 q3, the blocker; it supersedes cf2 #19, which wrote the difference of the two minutes shown):
  // a day or night length is the true span truncated to the minute, as DESIGN §5 Today shows it (sunrise 06:22, sunset
  // 17:38, `day 11h 15m`); the exact span goes in its title. The shown-minutes difference overstated Dinamāna by a
  // minute (11h 16m for 11h 15m 31s), the base a practitioner divides into muhūrtas and ghaṭīs.
  it('a day length is the true span truncated to the minute, never the difference of the minutes shown (q3)', () => {
    const a = ist(6, 22, 52)
    const b = ist(17, 38, 23)
    expect([hhmm(a), hhmm(b)]).toEqual(['06:22', '17:38'])
    expect(spanLength(a, b, 'latin', 'Sunrise to sunset')).toEqual({ text: '11h 15m', title: 'Sunrise to sunset: 11h 15m 31s (each time is shown truncated to its minute)' })
    // the seconds would round the span up; the face truncates it (06:22:05 → 17:38:59 is 11h 16m 54s)
    expect(spanLength(ist(6, 22, 5), ist(17, 38, 59), 'latin', 'x').text).toBe('11h 16m')
    // an exact whole number of minutes survives the JD difference's float residue (never one short)
    for (let k = 0; k < 200; k++) {
      const x = SR + k * 0.0037
      const mins = 400 + k * 3
      expect(spanLength(x, x + mins / 1440, 'latin', 'x').text).toBe(`${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`)
    }
    expect(spanLength(a, b, 'devanagari', 'x').text).toBe('११h १५m')
  })
  // Updated requirement (model/names: one transliteration of a Sanskrit name in the app, so the English vāra line reads
  // `शनिवार Śanivāra` as the IAST one does; the ASCII `Shanivara` table is gone, the vāra spelt from one table).
  it('the vāra line: IAST in both Latin modes, Devanagari in Hindi (#15)', () => {
    const iast = (i: number): string => ['Ravivāra', 'Somavāra', 'Maṅgalavāra', 'Budhavāra', 'Guruvāra', 'Śukravāra', 'Śanivāra'][i]!
    const deva = (i: number): string => ['रविवार', 'सोमवार', 'मङ्गलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'][i]!
    for (let i = 0; i < 7; i++) {
      expect(varaLineName(i, 'en', iast, deva)).toBe(iast(i))
      expect(varaLineName(i, 'iast', iast, deva)).toBe(iast(i))
      expect(varaLineName(i, 'hi', iast, deva)).toBe(deva(i))
    }
  })
  it('the foot and the sunrise titles name the definition in the Settings wording (#18)', () => {
    expect(SUNRISE_FULL.hinduGeometric).toMatch(/^Hindu geometric \(disc centre, no refraction\)$/)
    for (const v of Object.values(SUNRISE_FULL)) expect(v).toMatch(/^[A-Z]/)
  })
})

describe('U5 QA2: lane rungs, the now line\'s clearances, connectives', () => {
  const modes: LabelMode[] = ['iast', 'en', 'hi']
  it('nakṣatra rungs are the name, then the wheel\'s ring label, and nothing shorter: one spelling per nakṣatra across the lane, the ring and the table (U5 QA3 #14)', () => {
    // QA3 #14: a third rung (`UB.`) was a spelling the ring and the table never use; a day-edge stub too narrow for
    // the ring label stays unlabelled instead (DESIGN §4.7 rule 7, `layoutDayScroll`).
    for (const mode of modes) {
      const all = Array.from({ length: 27 }, (_, k) => nakshatraRungs(k, mode))
      for (const [k, r] of all.entries()) {
        expect(r[0], `${mode} ${k}`).toBe(nakshatraLabel(k, mode))
        expect(r[r.length - 1], `${mode} ${k}`).toBe(nakRingLabel(k, mode))
        expect(r.length).toBeLessThanOrEqual(2)
      }
      const shorts = all.map((r) => r[r.length - 1])
      expect(new Set(shorts).size, mode).toBe(shorts.length)
      for (const r of all) for (const x of r) expect(x).not.toMatch(/^Utt\.?$|\.$/)
      for (const r of all) for (const x of r.slice(1)) expect(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']).not.toContain(x)
    }
    expect(nakshatraRungs(11, 'iast')).toEqual(['Uttaraphalgunī', 'UPha'])
    expect(nakshatraRungs(20, 'iast')[1]).toBe('UĀṣā')
    expect(nakshatraRungs(25, 'iast')).toEqual(['Uttarabhādrapadā', 'UBhā'])
    expect(nakshatraRungs(25, 'en')).toEqual(nakshatraRungs(25, 'iast'))
    expect(nakshatraRungs(6, 'iast').slice(1)).toEqual(['Pun'])
    expect(nakshatraRungs(9, 'iast').slice(1)).toEqual(['Mag'])
  })
  it('yoga and karaṇa rungs: no short form shared by two names, none that reads as a graha\'s code (#14)', () => {
    for (const mode of modes) {
      const ys = Array.from({ length: 27 }, (_, k) => yogaRungs(k, mode))
      const seen = new Map<string, number>()
      ys.forEach((r, k) =>
        r.slice(1).forEach((x) => {
          expect(seen.has(x), `${mode} ${x}`).toBe(false)
          seen.set(x, k)
        }),
      )
      for (const r of ys) for (const x of r.slice(1)) expect(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']).not.toContain(x.replace(/\.$/, ''))
      const ks = (['Kimstughna', 'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti', 'Shakuni', 'Chatushpada', 'Naga'] as const).map((k) => karanaRungs(k, mode))
      const kshort = ks.flatMap((r) => r.slice(1))
      expect(new Set(kshort).size, mode).toBe(kshort.length)
    }
    // Siddhi and Siddha both shorten to `Sid.` and `Si.`: neither keeps them; Sukarmā never shows `Su.`; Vyāghāta and
    // Vyatīpāta stay apart (`Vyā.`, `Vya.`)
    expect(yogaRungs(15, 'iast')).toEqual(['Siddhi'])
    expect(yogaRungs(20, 'iast')).toEqual(['Siddha'])
    expect(yogaRungs(6, 'iast')).not.toContain('Su.')
    expect(yogaRungs(12, 'iast')[1]).toBe('Vyā.')
    expect(yogaRungs(16, 'iast')[1]).toBe('Vya.')
    expect(tableRungs(['Siddhi', 'Siddha', 'Bava'])).toEqual([['Siddhi'], ['Siddha'], ['Bava', 'Ba.']])
  })
  it('nowLineX: on the half pixel unless within 3 px of a current outline, then the nearest clear x inside the box (#10)', () => {
    expect(nowLineX(100.5, [80.5, 140.5], [[80.5, 140.5]])).toBe(100.5)
    const x = nowLineX(100.5, [99.5, 160.5], [[99.5, 160.5]])
    expect(Math.abs(x - 99.5)).toBeGreaterThanOrEqual(NOW_EDGE_CLEAR)
    expect(x).toBeGreaterThan(99.5)
    expect(x - 100.5).toBeLessThanOrEqual(3)
    // a box too narrow to hold it clear of both edges does not pin it inside: it may leave by up to 3 px
    expect(nowLineX(50.5, [51.5, 56.5], [[51.5, 56.5]])).toBe(48.5)
    // never more than 3 px from now: where nothing within 3 px is clear, it stays on now
    expect(nowLineX(50.5, [49.5, 53.5], [[49.5, 53.5]])).toBe(50.5)
  })
  const base = {
    t0: SR,
    t1: NSR,
    sunset: SS,
    ticks: hourTicks(SR, NSR, IST),
    clock: hhmm,
    hourText: (h: number) => String(h).padStart(2, '0'),
    avoid: [],
    favour: [],
    measure,
  }
  const W = 1085
  const xOf = (jd: number): number => 54 + ((jd - SR) / (NSR - SR)) * (W - 54 - 1)
  const jdOf = (x: number): number => SR + ((x - 54) / (W - 54 - 1)) * (NSR - SR)
  it('the now line keeps 3 px from every current outline, in every lane (#10, #23)', () => {
    const cut = jdOf(400)
    const lane: ScrollLaneIn = {
      name: 'Tithi',
      segs: [
        { start: SR - 0.1, end: cut, full: 'Pratipadā', short: 'Pra.', tag: null, title: '' },
        { start: cut, end: NSR + 0.1, full: 'Dvitīyā', short: 'Dvi.', tag: null, title: '' },
      ],
    }
    for (const dx of [0, 0.4, 1, 1.6, 2.2]) {
      const out = layoutDayScroll({ ...base, width: W, now: jdOf(400 + dx), lanes: [lane] })
      const cur = out.lanes[0]!.segs.find((s) => s.cur)!
      expect(out.now).not.toBeNull()
      const nx = out.now!.x
      expect(Math.min(Math.abs(nx - cur.x), Math.abs(nx - (cur.x + cur.w))), `dx ${dx}`).toBeGreaterThanOrEqual(NOW_EDGE_CLEAR - 1e-9)
      expect(nx).toBeGreaterThan(cur.x)
      expect(out.axis.find((a) => a.kind === 'now')!.x).toBeCloseTo(nx, 6)
    }
  })
  it('a hairline within 3 px of the current outline is not drawn; one further off stays (#23)', () => {
    const a = jdOf(400)
    const lane = (gapPx: number): ScrollLaneIn => ({
      name: 'Karaṇa',
      segs: [
        { start: SR - 0.1, end: a, full: 'Bava', short: 'Ba.', tag: null, title: '' },
        { start: a, end: jdOf(400 + gapPx), full: 'Balava', short: 'Bal.', tag: null, title: 'Balava' },
        { start: jdOf(400 + gapPx), end: NSR + 0.1, full: 'Kaulava', short: 'Kau.', tag: null, title: '' },
      ],
    })
    const near = layoutDayScroll({ ...base, width: W, now: jdOf(380), lanes: [lane(1)] })
    expect(near.lanes[0]!.segs.map((s) => s.title)).not.toContain('Balava')
    const far = layoutDayScroll({ ...base, width: W, now: jdOf(600), lanes: [lane(1)] })
    expect(far.lanes[0]!.segs.map((s) => s.title)).not.toContain('Balava')
    const clear = layoutDayScroll({ ...base, width: W, now: jdOf(300), lanes: [lane(1)] })
    expect(clear.lanes[0]!.segs.some((s) => s.title === 'Balava' && s.hair)).toBe(false)
    expect(clear.lanes[0]!.segs.length).toBe(2)
    const past = layoutDayScroll({ ...base, width: W, now: jdOf(700), lanes: [{ ...lane(1), segs: [...lane(1).segs.slice(0, 2), { start: jdOf(401), end: jdOf(600), full: 'Taitila', short: 'Tai.', tag: null, title: '' }, { start: jdOf(600), end: NSR + 0.1, full: 'Gara', short: 'Ga.', tag: null, title: '' }] }] })
    expect(past.lanes[0]!.segs.some((s) => s.title === 'Balava' && s.hair)).toBe(true)
  })
  it('Abhijit outside its outline moves to the left where the now line would pass within 3 px on the right (#11)', () => {
    const ab = { start: jdOf(500), end: jdOf(504), text: 'Abhijit', inner: 'Abh', title: '' }
    const tw = measure('Abhijit', DS.K_PX)
    const right = layoutDayScroll({ ...base, width: W, now: jdOf(700), lanes: [], favour: [ab] })
    expect(right.favour!.blocks[0]!.tx).toBeGreaterThan(504)
    for (const at of [507, 509, 504 + 4 + tw / 2, 504 + 4 + tw + 1]) {
      const out = layoutDayScroll({ ...base, width: W, now: jdOf(at), lanes: [], favour: [ab] })
      const b = out.favour!.blocks[0]!
      const nx = out.now!.x
      expect(nx < b.tx - NOW_TEXT_CLEAR || nx > b.tx + tw + NOW_TEXT_CLEAR, `now at ${at}: ${nx} vs ${b.tx}`).toBe(true)
    }
  })
  // U5 q1: the now line ran through the Favour lane's Wednesday note ("observed") while it broke round a lane label one
  // lane above: the note's box was never among the boxes the line breaks round (DESIGN §4.7 rule 1).
  it('the now line breaks round the Wednesday note in the Favour lane, wherever now stands over it', () => {
    const note = 'Abhijit not observed on Wednesday'
    const nw = measure(note, DS.K_PX)
    for (const width of [364, 404, W]) {
      const x = (jd: number): number => 54 + ((jd - SR) / (NSR - SR)) * (width - 54 - 1)
      const at = (px: number): number => SR + ((px - 54) / (width - 54 - 1)) * (NSR - SR)
      for (const px of [54 + 6 + 2, 54 + 6 + nw / 3, 54 + 6 + nw - 1]) {
        const out = layoutDayScroll({ ...base, width, now: at(px), lanes: [], favour: [], favourNote: note })
        const f = out.favour!
        expect(f.note?.text).toBe(note)
        const nx = out.now!.x
        expect(Math.abs(x(at(px)) - nx)).toBeLessThan(1)
        // The note's text box: its x, its measured width, the lane's line (2 px in from the lane's edges, as a label's).
        const top = f.y + 2
        const bot = f.y + 16 - 2
        for (const [a, b] of out.now!.pieces) expect(b <= top || a >= bot, `${width} px, now at ${px.toFixed(1)}: a piece ${a}–${b} crosses the note's ${top}–${bot}`).toBe(true)
        expect(nx).toBeGreaterThan(f.note!.x - 1)
        expect(nx).toBeLessThan(f.note!.x + nw + 1)
      }
      // Clear of the note, the line runs through the lane unbroken.
      const clear = layoutDayScroll({ ...base, width, now: at(54 + 6 + nw + 12), lanes: [], favour: [], favourNote: note })
      expect(clear.now!.pieces.length).toBe(1)
    }
  })
  // The requirement updated (U5 w2r #6; cohesion #5, U3.md §4: one Devanagari rule for the whole app). U5 cf1 #21 and
  // QA3 #21 had the Devanagari mode write Hindi connectives and postpositions (`रेवती में`, `07:04 से`, `सूर्योदय`),
  // tagged `hi`; the app's rule is that the label mode changes the script of Sanskrit names and terms only, so the
  // connectives are the English words in every mode, and the two Sanskrit terms among them (`pāda`, `vāra`) take the
  // mode's script and `termLang` (sa-Deva in Devanagari).
  it('connectives are English in every label mode; only the terms pāda and vāra follow the script (w2r #6)', () => {
    const en = connectivesOf('en')
    expect(connectivesOf('iast')).toEqual(en)
    expect(en).toEqual({ then: 'then', lord: 'lord', atSunrise: 'at sunrise', since: 'since', until: 'until', ended: 'ended', now: 'now', in: 'in', of: 'of', pada: 'pāda', vara: 'vāra', termLang: 'sa-Latn' })
    const hi = connectivesOf('hi')
    expect(hi).toEqual({ ...en, pada: 'पाद', vara: 'वार', termLang: 'sa-Deva' })
    for (const k of ['then', 'lord', 'atSunrise', 'since', 'until', 'ended', 'now', 'in', 'of'] as const) expect(hi[k], k).toMatch(/^[a-z ]+$/)
  })
  it('the vāra line\'s sunrise words are English in every label mode (w2r #6: no Hindi sentence beside Devanagari names)', () => {
    for (const def of ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const) {
      const w = sunriseWords(def)
      expect(w).toEqual({ word: 'sunrise', definition: SUNRISE_SHORT[def] })
      expect(w.definition, def).toMatch(/^[\x20-\x7e]+$/)
    }
  })
  it('choghaḍiyā quality: drawn when the record carries it (favour outlined, avoid hatched on plates), plain until then (#22)', async () => {
    type ChogModule = {
      chogCells: (list: readonly { name: string; start: number; end: number; quality?: string }[], mode: LabelMode, t: (jd: number) => string, withTimes: boolean, span: (q: { start: number; end: number }) => string) => { tone: string; title: string }[]
      hasChoghadiyaQuality: (p: DayPanchanga) => boolean
    }
    const m = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Choghadiya' + '.tsx')) as ChogModule
    const slots = [
      { name: 'Amrit', start: 0, end: 1, quality: 'favourable' },
      { name: 'Chal', start: 1, end: 2, quality: 'neutral' },
      { name: 'Kaal', start: 2, end: 3, quality: 'unfavourable' },
    ]
    const t = (): string => '06:00'
    const span = (): string => '06:00–07:30'
    expect(m.chogCells(slots, 'iast', t, false, span).map((c) => c.tone)).toEqual(['fav', 'plain', 'kal'])
    expect(m.chogCells(slots, 'iast', t, false, span)[2]!.title).toMatch(/avoid$/)
    // The record without the quality (dayPanchanga today, R2 pending): every cell plain, no tone word in a title.
    const bare = slots.map(({ quality: _q, ...q }) => q)
    expect(m.chogCells(bare, 'iast', t, false, span).map((c) => c.tone)).toEqual(['plain', 'plain', 'plain'])
    expect(m.hasChoghadiyaQuality({ choghadiya: { day: bare, night: [] } } as unknown as DayPanchanga)).toBe(false)
    expect(m.hasChoghadiyaQuality({ choghadiya: { day: slots, night: [] } } as unknown as DayPanchanga)).toBe(true)
  })
  it('xOf/jdOf round-trip (fixture sanity)', () => {
    expect(xOf(jdOf(400))).toBeCloseTo(400, 6)
  })
})

describe('English mode writes a Sanskrit name in IAST, as model/names does (one transliteration in the app)', () => {
  it('tithi, pakṣa, nakṣatra, ṛtu, ayana, choghaḍiyā and Bhadrā read in English as in IAST, tagged sa-Latn', () => {
    for (let t = 1; t <= 30; t++) expect(tithiOwnName(t, 'en'), String(t)).toBe(tithiOwnName(t, 'iast'))
    expect(tithiOwnName(4, 'en')).toBe('Caturthī')
    for (let t = 1; t <= 30; t++) expect(tithiLaneLabels(t, 'en'), String(t)).toEqual(tithiLaneLabels(t, 'iast'))
    expect(tithiLaneLabels(19, 'en').short).toBe('Kṛṣṇa 4')
    for (const p of ['shukla', 'krishna'] as const) expect(pakshaName(p, 'en')).toBe(pakshaName(p, 'iast'))
    for (let k = 0; k < 27; k++) expect(nakshatraLabel(k, 'en'), String(k)).toBe(nakshatraLabel(k, 'iast'))
    for (const r of ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'] as const) expect(rituName(r, 'en')).toBe(rituName(r, 'iast'))
    for (const a of ['uttarayana', 'dakshinayana'] as const) expect(ayanaName(a, 'en')).toBe(ayanaName(a, 'iast'))
    expect(BHADRA_WORD.en).toBe(BHADRA_WORD.iast)
    expect([termLang('en'), termLang('iast'), termLang('hi')]).toEqual(['sa-Latn', 'sa-Latn', 'sa-Deva'])
  })
  // The requirement updated (U5 w2r #6): the Devanagari mode wrote the whole qualifier in Hindi (`मकर संक्रान्ति से`,
  // tagged `hi`); now `from` stays English and only the saṃkrānti changes script, tagged sa-Deva.
  it('the ayana qualifier: `from` in English words, the saṃkrānti a tagged term in the mode\'s script; the solstices English', () => {
    for (const mode of ['en', 'iast'] as const) {
      expect(ayanaSystemWords('sidereal', 'uttarayana', mode)).toEqual([
        { text: 'from', lang: undefined },
        { text: 'Makara saṃkrānti', lang: 'sa-Latn' },
      ])
      expect(ayanaSystemWords('sidereal', 'dakshinayana', mode)[1]).toEqual({ text: 'Karka saṃkrānti', lang: 'sa-Latn' })
      expect(ayanaSystemWords('tropical', 'uttarayana', mode)).toEqual([{ text: 'from the December solstice', lang: undefined }])
    }
    expect(ayanaSystemWords('sidereal', 'uttarayana', 'hi')).toEqual([
      { text: 'from', lang: undefined },
      { text: 'मकर संक्रान्ति', lang: 'sa-Deva' },
    ])
    expect(ayanaSystemWords('sidereal', 'dakshinayana', 'hi')[1]).toEqual({ text: 'कर्क संक्रान्ति', lang: 'sa-Deva' })
    for (const a of ['uttarayana', 'dakshinayana'] as const) expect(ayanaSystemWords('tropical', a, 'hi')).toEqual(ayanaSystemWords('tropical', a, 'en'))
  })
})

// U5 converge-2: the calendar line's eras in the label mode (Devanagari in Devanagari mode, each tagged: `Kali` was
// untagged and every era Latin there), and a span's once-written day offset inside the end time it qualifies.
describe('DayParts: the eras and a span across midnight (U5 converge-2)', () => {
  type Ctx = { p: DayPanchanga; now: number | null; zone: typeof IST; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'both' | 'amanta' | 'purnimanta' }
  type M = { DayCalendar: (p: { c: Ctx }) => ReturnType<typeof createElement>; AtSpan: (p: { s: { start: number; end: number }; c: Ctx }) => ReturnType<typeof createElement> }
  const PARTS = '../../src/renderer/src/components/DayParts' + '.tsx'
  const day = async (): Promise<DayPanchanga> => {
    const { mockDayPanchanga } = await import('../../src/renderer/src/mock/engineLite')
    const { DEFAULT_CALC_SETTINGS } = await import('@shared/settings')
    return mockDayPanchanga(DAY, { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' } as never, 330, DEFAULT_CALC_SETTINGS)
  }
  const hiD = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' as const } }
  it('Śaka, Vikrama and Kali: IAST tagged sa-Latn in English and IAST, Devanagari tagged sa-Deva in Devanagari', async () => {
    const m = (await import(/* @vite-ignore */ PARTS)) as M
    const p = await day()
    expect(p.year).toBeTruthy()
    for (const [mode, d, want] of [
      ['en', DEFAULT_DISPLAY_SETTINGS, ['sa-Latn Śaka', 'sa-Latn Vikrama', 'sa-Latn Kali']],
      ['iast', DEFAULT_DISPLAY_SETTINGS, ['sa-Latn Śaka', 'sa-Latn Vikrama', 'sa-Latn Kali']],
      ['hi', hiD, ['sa-Deva शक', 'sa-Deva विक्रम', 'sa-Deva कलि']],
    ] as const) {
      const html = renderToStaticMarkup(createElement(m.DayCalendar, { c: { p, now: null, zone: IST, zoneName: 'IST', mode, d, masaShow: 'amanta' } }))
      const eras = [...html.matchAll(/<span lang="([^"]+)">(Śaka|Vikrama|Kali|शक|विक्रम|कलि)<\/span> <b class="num">/g)].map((x) => `${x[1]} ${x[2]}`)
      expect(eras, mode).toEqual(want)
      expect(html, mode).not.toMatch(/<span>Kali </)
    }
  })
  // Updated requirement (U5 f4): both ends on the next date each carry +1d; written once it read as the end's alone.
  it('a span whose ends both fall on the next date writes +1d on each end, inside each time’s own element and title', async () => {
    const m = (await import(/* @vite-ignore */ PARTS)) as M
    const p = await day()
    const c: Ctx = { p, now: null, zone: IST, zoneName: 'IST', mode: 'iast', d: DEFAULT_DISPLAY_SETTINGS, masaShow: 'amanta' }
    // 00:30 and 02:17 IST on the day after the record's date.
    const next = Date.UTC(2026, 11, 8, 0, 30) / 86400000 + 2440587.5 - 330 / 1440
    const html = renderToStaticMarkup(createElement(m.AtSpan, { s: { start: next, end: next + 107 / 1440 }, c }))
    const text = html.replace(/<[^>]+>/g, '')
    expect(text).toBe('00:30 +1d – 02:17 +1d')
    // each offset is its end's own suffix: inside that time's element, after its time
    expect(html).toMatch(/^<span class="num atspan"><span class="num" title="[^"]*">00:30<span class="plus"> \+1d<\/span><\/span> – <span class="num" title="[^"]*">02:17<span class="plus"> \+1d<\/span><\/span><\/span>$/)
    expect(html.match(/\+1d/g)?.length).toBe(2)
  })
})

// U5 f4: the Kāla · Muhūrta card wrote Varjyam `05:59 – 07:47 +1d` (both ends on the 10th) and Niśītha `23:35 – 00:26
// +1d` (from the 9th) alike, so the first read as a 26-hour span from 05:59 today. Each end now carries its own offset.
describe('a span on the next date and a span across midnight read differently (Chennai 2026-12-09, U5 f4)', () => {
  type Ctx = { p: DayPanchanga; now: number | null; zone: unknown; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'both' | 'amanta' | 'purnimanta' }
  type M = { AtSpan: (p: { s: { start: number; end: number }; c: Ctx }) => ReturnType<typeof createElement>; dayCtx: (p: DayPanchanga, nowRaw: number, zone: unknown, mode: LabelMode, d: DisplaySettings, masaShow: Ctx['masaShow']) => Ctx }
  const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }
  beforeAll(() => initEphemeris(resolve('resources/ephe')))
  it('Varjyam 05:59 +1d – 07:47 +1d (both on the 10th); Niśītha 23:35 – 00:26 +1d (from the 9th)', async () => {
    const m = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DayParts' + '.tsx')) as M
    const rec = CHANNEL_HANDLERS.dayPanchanga({ date: '2026-12-09', place: CHENNAI, settings: DEFAULT_CALC_SETTINGS }, { appVersion: 'test', signal: NEVER_ABORTED }) as DayPanchanga
    const c = m.dayCtx(rec, rec.sun.sunrise!, dayPanchangaZone(rec), 'iast', DEFAULT_DISPLAY_SETTINGS, 'amanta')
    const ist = (jd: number): string => new Date(jdToMs(jd) + 5.5 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ')
    const text = (s: { start: number; end: number }): string => renderToStaticMarkup(createElement(m.AtSpan, { s, c })).replace(/<[^>]+>/g, '')
    // the engine's spans (IST): Varjyam 2026-12-10 05:59:58 → 07:47:49; Niśītha 2026-12-09 23:35:50 → 2026-12-10 00:26:51
    const varjyam = rec.periods!.varjyam.find((v) => ist(v.start).startsWith('2026-12-10 05:59'))!
    expect([ist(varjyam.start), ist(varjyam.end)]).toEqual(['2026-12-10 05:59:58', '2026-12-10 07:47:49'])
    const nishita = rec.periods!.nishita!
    expect([ist(nishita.start), ist(nishita.end)]).toEqual(['2026-12-09 23:35:50', '2026-12-10 00:26:51'])
    expect(text(varjyam)).toBe('05:59 +1d – 07:47 +1d')
    expect(text(nishita)).toBe('23:35 – 00:26 +1d')
    // and the strips' titles say the same (`spanText`)
    const o = { clock: '24h', numerals: 'latin', pastMidnight: 'next-day-date' } as const
    const z = dayPanchangaZone(rec)
    expect(spanText(dayClock(varjyam.start, z, rec.date, o), dayClock(varjyam.end, z, rec.date, o))).toBe('05:59 +1d – 07:47 +1d')
    expect(spanText(dayClock(nishita.start, z, rec.date, o), dayClock(nishita.end, z, rec.date, o))).toBe('23:35 – 00:26 +1d')
  })
})

// W6: an item the engine flags unverified carries the shared badge with one text, `Unverified`, on every surface (U5's
// four sites wrote Badge's default, `UNVERIFIED`, beside the inspector's and every other view's `Unverified`).
describe('U5 unverified badges read Unverified (W6)', () => {
  const U5_FILES = ['src/renderer/src/views/Panchanga.tsx', 'src/renderer/src/views/Transits.tsx', 'src/renderer/src/components/DayParts.tsx', 'src/renderer/src/components/TodayPanel.tsx', 'src/renderer/src/components/Choghadiya.tsx', 'src/renderer/src/components/NakshatraWheel.tsx']
  it('every unverified badge in U5’s sources is the shared one with the text Unverified', async () => {
    const { readFileSync } = await import('node:fs')
    let n = 0
    for (const f of U5_FILES) {
      const src = readFileSync(resolve(f), 'utf8')
      expect(src, f).not.toMatch(/<Badge kind="unverified"\s*\/>/)
      for (const m of src.matchAll(/<Badge kind="unverified">([^<]*)<\/Badge>/g)) {
        n++
        expect(m[1], f).toBe('Unverified')
      }
    }
    // the Abhijit kāla, the horā title, the northern saṃvatsara, the asSaturn note
    expect(n).toBe(4)
  })
  it('the Abhijit kāla under the engine’s §15.3 note renders it', async () => {
    const m = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DayParts' + '.tsx')) as {
      DayKalas: (p: { c: { p: DayPanchanga; now: number | null; zone: unknown; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'amanta' } }) => ReturnType<typeof createElement>
    }
    const { mockDayPanchanga } = await import('../../src/renderer/src/mock/engineLite')
    const base = mockDayPanchanga(DAY, { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' } as never, 330, DEFAULT_CALC_SETTINGS)
    const p = { ...base, abhijit: base.abhijit ?? { start: base.sun.sunrise! + 0.2, end: base.sun.sunrise! + 0.23 }, warnings: [...base.warnings, { code: 'UNVERIFIED_RULE', severity: 'info', message: 'x', source: 'panchanga §15.3' }] } as DayPanchanga
    const html = renderToStaticMarkup(createElement(m.DayKalas, { c: { p, now: null, zone: IST, zoneName: 'IST', mode: 'iast', d: DEFAULT_DISPLAY_SETTINGS, masaShow: 'amanta' } }))
    expect(html).toContain('<span class="badge badge-unverified">Unverified</span>')
    expect(html).not.toContain('UNVERIFIED')
  })
})

// U5 converge-2: the Moon sign's "since" is the record's own `moonRashi[].start` (the engine sets it on every entry).
describe('moonSignAt reads moonRashi[].start (U5 converge-2)', () => {
  it('each entry its own start; a record without starts falls back to the previous end; none for the first', async () => {
    const { moonSignAt } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DayParts' + '.tsx')) as {
      moonSignAt: (p: DayPanchanga, at: number | null) => { i: number; index: number; since: number | null } | null
    }
    const withStarts = { moonRashi: [{ index: 3, start: 100.2, end: 101.4 }, { index: 4, start: 101.4, end: 103.6 }] } as unknown as DayPanchanga
    expect(moonSignAt(withStarts, 101)).toEqual({ i: 0, index: 3, since: 100.2 })
    expect(moonSignAt(withStarts, 102)).toEqual({ i: 1, index: 4, since: 101.4 })
    expect(moonSignAt(withStarts, null)).toEqual({ i: 0, index: 3, since: 100.2 })
    // an entry's own start wins over the previous end (they agree in the engine's record; here they do not, to tell)
    const odd = { moonRashi: [{ index: 3, start: 100.2, end: 101.4 }, { index: 4, start: 101.5, end: 103.6 }] } as unknown as DayPanchanga
    expect(moonSignAt(odd, 102)?.since).toBe(101.5)
    const old = { moonRashi: [{ index: 3, end: 101.4 }, { index: 4, end: 103.6 }] } as unknown as DayPanchanga
    expect(moonSignAt(old, 101)?.since).toBeNull()
    expect(moonSignAt(old, 102)?.since).toBe(101.4)
    expect(moonSignAt(old, 104)).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------
// U5 f1 (closing Wave 2A): the engine's polar note (W4), partly polar days, data runs in notes, the chart's own instant
// ---------------------------------------------------------------------------------------------------

describe('U5 f1: the polar note, partly polar days, data runs in notes, the chart’s own instant', () => {
  type Rec = DayPanchanga
  type Note = { severity: string; code: string; text: string }
  type CtxF = { p: Rec; now: number | null; zone: unknown; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'both' | 'amanta' | 'purnimanta' }
  type PartsF = {
    dayNotes: (p: Rec, nearSeconds: number, numerals?: 'latin' | 'devanagari') => Note[]
    DayWarnings: (p: { notes: readonly Note[] }) => ReturnType<typeof createElement>
    withChartInstant: (p: Rec, time: ChartTime) => Rec
    dayCtx: (p: Rec, nowRaw: number, zone: unknown, mode: LabelMode, d: DisplaySettings, masaShow: CtxF['masaShow']) => CtxF
    At: (p: { jd: number; c: CtxF }) => ReturnType<typeof createElement>
  }
  type Row = { kind: string; title: string; cells: unknown[] }
  type ChogF = {
    chogRows: (c: NonNullable<Rec['choghadiya']>, mode: LabelMode, t: (jd: number) => string, withTimes: boolean, span: (q: { start: number; end: number }) => string) => Row[]
    horaRows: (p: Rec, d: DisplaySettings, mode: LabelMode, t: (jd: number) => string, span: (q: { start: number; end: number }) => string) => Row[]
    horaStripShown: (p: Rec) => boolean
    horaNoteText: (p: Rec, sep?: ', ' | ' and ') => string
    chogHalvesLabel: (day: number, night: number) => string
  }
  type BirthAt = { zone: unknown; day: string; countryCode: string | undefined; time: ChartTime }
  type ChartTime = Pick<ChartResult['time'], 'jdUt' | 'utcIso'>
  type PBF = {
    birthTimeShown: (jd: number, at: BirthAt, d: DisplaySettings) => { time: string; plus: string | null; title: string }
    workingMomentJd: (c: unknown) => number | null
    birthDayOf: (c: unknown, zone: unknown) => string
  }
  const R = resolve('.')
  const load = async <T,>(rel: string): Promise<T> => (await import(/* @vite-ignore */ `${R}/src/renderer/src/components/${rel}.tsx`)) as T
  const TROMSO = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }
  const VORKUTA = { name: 'Vorkuta', lat: 67.4974, lon: 64.0611, elevation: 0, tz: 'Europe/Moscow' }
  const day = (date: string, place: typeof TROMSO, settings = DEFAULT_CALC_SETTINGS): Rec =>
    CHANNEL_HANDLERS.dayPanchanga({ date, place, settings }, { appVersion: 'test', signal: NEVER_ABORTED }) as Rec
  const t = (): string => '06:00'
  const span = (): string => '06:00–07:30'
  beforeAll(() => initEphemeris(resolve('resources/ephe')))

  // Item 1 (W4): the renderer stood fixed copy in for the engine's SUNRISE_POLAR ("The Sun neither rises nor sets …
  // the kālas, horās, choghaḍiyā and Abhijit all need a sunrise, so none is given"), false on a day that has its sunrise
  // and lacks the next (Tromsø 2025-11-22: the vāra, kālas, Abhijit and day horās are served and drawn), and hiding the
  // clock-sunrise reason of a §15.0.5 date. The note is now the engine's message, formatted only as the chart's banner
  // and Compare format the engine's notes (typographic apostrophes, the display's numerals).
  it('dayNotes gives the engine’s SUNRISE_POLAR message, word for word (Tromsø 2026-12-20, 2025-11-22; Vorkuta 2020-07-07)', async () => {
    const m = await load<PartsF>('DayParts')
    for (const [date, place] of [
      ['2026-12-20', TROMSO],
      ['2025-11-22', TROMSO],
      ['2020-07-07', VORKUTA],
    ] as const) {
      const rec = day(date, place)
      const polar = rec.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
      expect(polar.length, date).toBe(1)
      const notes = m.dayNotes(rec, 60).filter((n) => n.code === 'SUNRISE_POLAR')
      expect(notes, date).toEqual([{ severity: 'warning', code: 'SUNRISE_POLAR', text: polar[0]!.message.replace(/'/g, '’') }])
      expect(notes[0]!.text, date).not.toMatch(/neither rises nor sets|so none is given/)
    }
    expect(m.dayNotes(day('2026-12-20', TROMSO), 60)[0]!.text).toMatch(/^No sunrise at this place for 2026-12-20: the vāra, Rāhu kāla, /)
    // the partly polar day names only the night's items: the vāra, the kālas, Abhijit and the day horās are not in it
    const partial = m.dayNotes(day('2025-11-22', TROMSO), 60)[0]!.text
    expect(partial).toMatch(/^No next sunrise at this place for 2025-11-22: the night muhūrtas, /)
    expect(partial).not.toMatch(/the vāra|Rāhu kāla|Abhijit|the day horās/)
    // the §15.0.5 reason stays the engine's
    expect(m.dayNotes(day('2020-07-07', VORKUTA), 60)[0]!.text).toMatch(/^The Sun rises during 2020-07-07 at this place, but that sunrise starts the next date’s Vedic day: /)
    // under Devanagari numerals the date is in the display's figures (display §4.4), as every other number of the view
    const deva = m.dayNotes(day('2026-12-20', TROMSO), 60, 'devanagari')[0]!.text
    expect(deva).toMatch(/^No sunrise at this place for २०२६-१२-२०: /)
    expect(deva).not.toMatch(/[0-9]/)
    expect(noteRuns(deva).filter((r) => r.keep).map((r) => r.text)).toEqual(['२०२६-१२-२०'])
  })

  // The Sunrise row of a date without its own sunrise reads the engine's data, never "neither rises nor sets" (false
  // on Vorkuta 2020-07-07, where the Sun rises at 23:04 MSK for the next date's Vedic day).
  it('clockSunriseOf: the §15.0.5 sunrise the record names, else none', () => {
    const rec = day('2020-07-07', VORKUTA)
    const v = clockSunriseOf(rec)
    expect(v?.kind).toBe('startsNextDay')
    expect(v?.at).toBe(rec.warnings.find((w) => w.code === 'SUNRISE_POLAR')?.data?.['clockSunrise'])
    // on the date itself, late on Tuesday (E5-VD-12: JPL Horizons 23:04 MSK, within the definitions' minute)
    const at = dayClock(v!.at, { kind: 'iana', zone: 'Europe/Moscow' }, '2020-07-07', O)
    expect(at.plus).toBeNull()
    expect(at.time).toMatch(/^23:0[3-5]$/)
    expect(clockSunriseOf(day('2026-12-20', TROMSO))).toBeNull()
    expect(clockSunriseOf(day('2025-11-22', TROMSO))).toBeNull()
  })

  // Item 2: a day with its sunrise and no next sunrise (Tromsø 2025-11-22: 8 day choghaḍiyā, no night; 12 day horās).
  it('a partly polar day: the strips draw only what the record computes, and their notes say so from its counts', async () => {
    const c = await load<ChogF>('Choghadiya')
    const rec = day('2025-11-22', TROMSO)
    expect(rec.sun.sunrise).not.toBeNull()
    expect(rec.sun.nextSunrise).toBeNull()
    const ch = c.chogRows(rec.choghadiya!, 'iast', t, true, span)
    expect(ch.map((r) => [r.kind, r.title, r.cells.length])).toEqual([['day', 'Day', 8]])
    expect(c.chogHalvesLabel(rec.choghadiya!.day.length, rec.choghadiya!.night.length)).toBe('eight day periods')
    expect(halvesNote(rec.choghadiya!.day.length, rec.choghadiya!.night.length)).toBe('eight of the day')
    expect(c.horaStripShown(rec)).toBe(true)
    expect(c.horaRows(rec, DEFAULT_DISPLAY_SETTINGS, 'iast', t, span).map((r) => [r.kind, r.title, r.cells.length])).toEqual([['day', 'Day', 12]])
    expect(c.horaNoteText(rec)).toBe('twelve of the day')
    // an ordinary day keeps both halves
    const full = day('2025-11-22', { name: 'Chennai', lat: 13.08778, lon: 80.27833, elevation: 0, tz: 'Asia/Kolkata' })
    expect(c.chogRows(full.choghadiya!, 'iast', t, true, span).map((r) => [r.kind, r.cells.length])).toEqual([
      ['day', 8],
      ['night', 8],
    ])
    expect(halvesNote(8, 8)).toBe('eight of the day, eight of the night')
    expect(c.chogHalvesLabel(8, 8)).toBe('eight day and eight night periods')
    expect(c.horaRows(full, DEFAULT_DISPLAY_SETTINGS, 'iast', t, span).map((r) => [r.kind, r.title, r.cells.length])).toEqual([
      ['day', 'Day', 12],
      ['night', 'Night', 12],
    ])
    expect(c.horaNoteText(full)).toBe('twelve of the day, twelve of the night')
    expect(c.horaNoteText(full, ' and ')).toBe('twelve of the day and twelve of the night')
    // a polar date has neither
    const none = day('2026-12-20', TROMSO)
    expect(none.choghadiya).toBeNull()
    expect(c.horaStripShown(none)).toBe(false)
  })

  // U5 request: the day scroll runs sunrise to next sunrise; given a record without either it drew an empty measuring
  // wrapper (`<div class="dayscroll">`). Now it draws nothing (both callers guard as well); with both it is the wrapper
  // the scroll measures (its SVG comes once the wrapper has a width, which a server render never gives).
  it('DayScroll draws nothing for a record without its sunrise or its next sunrise', async () => {
    const s = await load<{ DayScroll: (p: { p: Rec; now: number | null; zone: unknown; mode: LabelMode; d: DisplaySettings }) => ReturnType<typeof createElement> | null }>('DayScroll')
    const draw = (rec: Rec): string => renderToStaticMarkup(createElement(s.DayScroll, { p: rec, now: null, zone: dayPanchangaZone(rec), mode: 'iast', d: DEFAULT_DISPLAY_SETTINGS }))
    const part = day('2025-11-22', TROMSO)
    const polar = day('2026-12-20', TROMSO)
    expect([part.sun.sunrise !== null, part.sun.nextSunrise, polar.sun.sunrise]).toEqual([true, null, null])
    expect(draw(part)).toBe('')
    expect(draw(polar)).toBe('')
    const full = day('2025-11-22', { name: 'Chennai', lat: 13.08778, lon: 80.27833, elevation: 0, tz: 'Asia/Kolkata' })
    expect(draw(full)).toBe('<div class="dayscroll"></div>')
  })

  // U5 f2 items 1–2: a day with its sunrise and no next sunrise (Tromsø 2025-11-22) kept its day length and sunset in
  // the record (§15.0.2 lists only the night length as not computed), but the Sun panel dropped its whole `Day · night`
  // row, Home its whole `Sunset · day · night` line, and the Vāra limb's end read a bare `–`. Every surface now writes
  // what the record has through one path (`HalfLength`), and says `not computed` / `no next sunrise` for the rest.
  it('a partly polar day keeps its sunset and day length; the night and the vāra’s end say why they are missing (U5 f2)', async () => {
    type El = ReturnType<typeof createElement>
    type PartsG = PartsF & {
      DayLimbs: (p: { c: CtxF; withHora?: boolean; withVara?: boolean }) => El
      DayCalendar: (p: { c: CtxF }) => El
      DayKalas: (p: { c: CtxF }) => El | null
      HalfLength: (p: { c: CtxF; half: 'day' | 'night' }) => El
    }
    const m = await load<PartsG>('DayParts')
    const D = DEFAULT_DISPLAY_SETTINGS
    const ctxOf = (rec: Rec): CtxF => m.dayCtx(rec, rec.sun.sunrise ?? rec.tithi[0]!.start, dayPanchangaZone(rec), 'iast', D, 'amanta')
    const html = (el: El): string => renderToStaticMarkup(el)
    const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim()
    /** The calendar line that starts with "Sunset", as its items (the separators are CSS). */
    const sunsetLine = (rec: Rec): string[] | null => {
      const line = html(createElement(m.DayCalendar, { c: ctxOf(rec) }))
        .split('<div>')
        .slice(1)
        .find((d) => d.startsWith('<span>Sunset'))
      return line ? [...line.matchAll(/<span>(.*?)<\/span>(?=<span>|<\/div>)/g)].map((x) => text(x[1]!)) : null
    }
    const varaEnd = (rec: Rec): string => {
      const row = html(createElement(m.DayLimbs, { c: ctxOf(rec), withHora: false, withVara: true }))
        .split('role="listitem"')
        .find((r) => r.includes('<span lang="sa-Latn">Vāra</span>'))!
      return row.slice(row.indexOf('<div class="end">'))
    }
    const half = (rec: Rec, h: 'day' | 'night'): string => html(createElement(m.HalfLength, { c: ctxOf(rec), half: h }))

    const part = day('2025-11-22', TROMSO)
    const { sunrise: sr, sunset: ss } = part.sun
    expect([sr !== null, ss !== null, part.sun.nextSunrise]).toEqual([true, true, null])
    expect(part.flags.unavailable).toContain('ratrimana')
    expect(part.flags.unavailable).not.toContain('dinamana')
    const dayLen = spanLength(sr!, ss!, 'latin', 'Sunrise to sunset')
    expect(half(part, 'day')).toBe(`<b class="num" title="${dayLen.title}">${dayLen.text}</b>`)
    expect(half(part, 'night')).toBe('<span class="t3">not computed</span>')
    expect(sunsetLine(part)).toEqual([`Sunset ${dayClock(ss!, dayPanchangaZone(part), part.date, O).time}`, `day ${dayLen.text}`, 'night not computed'])
    // the Vāra's end: the Sun panel's words on the time's line, no `ends` word, never a bare dash
    expect(varaEnd(part)).toMatch(/^<div class="end"><span class="end-none">no next sunrise<\/span><\/div>/)
    expect(text(varaEnd(part))).not.toMatch(/^[–—-]/)

    // an ordinary day keeps both lengths and the vāra's end time
    const full = day('2025-11-22', { name: 'Chennai', lat: 13.08778, lon: 80.27833, elevation: 0, tz: 'Asia/Kolkata' })
    const fl = sunsetLine(full)!
    expect(fl.map((x) => x.replace(/\d+/g, 'N'))).toEqual(['Sunset N:N', 'day Nh Nm', 'night Nh Nm'])
    expect(fl[2]).toBe(`night ${spanLength(full.sun.sunset!, full.sun.nextSunrise!, 'latin', '').text}`)
    expect(varaEnd(full)).toMatch(/^<div class="end"><b class="num"[^>]*>\d\d:\d\d(<span class="plus"> \+1d<\/span>)?<\/b><span>ends<\/span><\/div>/)

    // a sunrise and no sunset (Tromsø 2026-05-22, the first day of the midnight sun): the line names the sunset as the
    // Sun panel does (`none`); neither length is computed, so neither is written
    const up = day('2026-05-22', TROMSO)
    expect([up.sun.sunrise !== null, up.sun.sunset, up.sun.nextSunrise]).toEqual([true, null, null])
    expect(sunsetLine(up)).toEqual(['Sunset none'])
    expect(half(up, 'day')).toBe('<span class="t3">not computed</span>')

    // a date with no sunrise of its own (Tromsø 2026-12-20): no sunset line (the vāra line says the date has no sunrise),
    // and no kāla grid on Home either, not its rule over nothing (the Pañcāṅga view omits the panel); the partly polar
    // day keeps its four kālas
    const none = day('2026-12-20', TROMSO)
    expect(none.sun.sunrise).toBeNull()
    expect(sunsetLine(none)).toBeNull()
    expect(html(createElement(m.DayKalas, { c: ctxOf(none) }))).toBe('')
    expect(html(createElement(m.DayKalas, { c: ctxOf(part) })).match(/class="kal"/g)?.length).toBe(4)
  })

  // Item 3: callouts broke inside data at 1x (`1992-01-` / `08`, `D10 3 min` / `50 s after`, `D10` / `4 min 19 s before`).
  it('noteRuns keeps every data run whole and lets prose wrap; DayWarnings sets each run nowrap', async () => {
    const whole = ['12:00:00 (UTC+05:30)', '12:00:00 (UTC−04:56:02)', '1992-01-08', '±5 min', 'D9 22 s after', 'D10 4 min 19 s before', 'D10 3 min 50 s after']
    for (const run of whole) {
      const text = `The chart is computed for ${run}, then 2 signs on.`
      const runs = noteRuns(text)
      expect(runs.map((r) => r.text).join(''), run).toBe(text)
      expect(runs.filter((r) => r.keep).map((r) => r.text), run).toEqual([run])
    }
    expect(noteRuns('Lagna moves 2 signs over the day.').filter((r) => r.keep)).toEqual([])
    const banner = 'Varga Lagna changes within the assumed ±5 min birth-time uncertainty: D9 4 min 28 s after, D10 1 min 10 s after'
    expect(noteRuns(banner).filter((r) => r.keep).map((r) => r.text)).toEqual(['±5 min', 'D9 4 min 28 s after', 'D10 1 min 10 s after'])
    const m = await load<PartsF>('DayParts')
    const html = renderToStaticMarkup(createElement(m.DayWarnings, { notes: [{ severity: 'warning', code: 'X', text: 'Born 1992-01-08 at 12:00:00 (UTC+05:30); D10 3 min 50 s after.' }] }))
    expect(html).toContain('<span class="nowrap">1992-01-08</span>')
    expect(html).toContain('<span class="nowrap">12:00:00 (UTC+05:30)</span>')
    expect(html).toContain('<span class="nowrap">D10 3 min 50 s after</span>')
    expect(html.replace(/<[^>]+>/g, '')).toBe('Born 1992-01-08 at 12:00:00 (UTC+05:30); D10 3 min 50 s after.')
  })

  // U5 q3 (S3's Compare notes broke `D10` / `4 min 19 s before` at 1440): the cases above join each figure to its unit
  // with U+0020, which the engine never writes. Its spans bind them with U+00A0 (astro-core §1.4.8, shared
  // `spanText` / `uncertaintySpanText`; the renderer's `uncertaintyText` as well), so these are the engine's own strings.
  it('noteRuns keeps the engine’s no-break-space runs whole: its spans, `under 1 s`, the uncertainty, its warnings', async () => {
    const NB = ' '
    const sh = await import('../../src/shared/astro/sensitivity')
    const iv = await import('../../src/renderer/src/model/intakeView')
    const kept = (text: string): string[] => noteRuns(text).filter((r) => r.keep).map((r) => r.text)
    // the shared spans, as the engine builds them, each a run in a sentence (and the sentence given back whole)
    const spans = [sh.spanText(259_000), sh.spanText(22_400), sh.spanText(3_723_000), sh.spanText(400), `±${sh.uncertaintySpanText(300)}`, `±${sh.uncertaintySpanText(90)}`, iv.uncertaintyText(900), iv.uncertaintyText(0)]
    expect(spans).toEqual([`4${NB}min 19${NB}s`, `22${NB}s`, `1${NB}h 2${NB}min 3${NB}s`, `under 1${NB}s`, `±5${NB}min`, `±1${NB}min 30${NB}s`, `±15${NB}min`, `±0${NB}s`])
    for (const run of spans) {
      const text = `Lagna sign changes ${run}, then 2 signs on.`
      expect(noteRuns(text).map((r) => r.text).join(''), run).toBe(text)
      expect(kept(text), run).toEqual([run])
    }
    for (const side of ['after', 'before'] as const) {
      expect(kept(`Varga Lagna changes: D10 ${sh.spanText(259_000)} ${side}.`)).toEqual([`D10 4${NB}min 19${NB}s ${side}`])
      expect(kept(`Lagna sign changes: ${sh.spanText(0)} ${side} the recorded time`)).toEqual([`under 1${NB}s ${side}`])
    }
    // the engine's own warnings (src/engine/sensitivity `sensitivityWarningsOf`): every duration in them is one run
    const { sensitivityWarningsOf } = await import('../../src/engine/sensitivity')
    const fact = (fact: 'lagna', varga: 'D1' | 'D9' | 'D10', prevMs: number, nextMs: number): Parameters<typeof sensitivityWarningsOf>[0]['facts'][number] => ({
      fact,
      varga,
      value: 0,
      prevMs,
      nextMs,
      prevWallMs: null,
      nextWallMs: null,
      horizonMs: 6 * 3_600_000,
      status: 'unstable',
      changes: [],
    })
    const ws = sensitivityWarningsOf({
      uncertaintySec: 300,
      uncertaintySource: 'settings',
      birthWallMs: null,
      lagnaComputed: true,
      facts: [fact('lagna', 'D1', -3_600_000, 200), fact('lagna', 'D9', -22_400, 3_600_000), fact('lagna', 'D10', -259_000, 3_600_000)],
    })
    const byCode = Object.fromEntries(ws.map((w) => [w.code, w.message]))
    expect(byCode['BOUNDARY_SIGN']).toBe(`Lagna sign changes within the assumed ±5${NB}min birth-time uncertainty: under 1${NB}s after the recorded time`)
    expect(kept(byCode['BOUNDARY_SIGN']!)).toEqual([`±5${NB}min`, `under 1${NB}s after`])
    expect(byCode['VARGA_LAGNA_UNSTABLE']).toBe(`Varga Lagna changes within the assumed ±5${NB}min birth-time uncertainty: D9 22${NB}s before, D10 4${NB}min 19${NB}s before`)
    expect(kept(byCode['VARGA_LAGNA_UNSTABLE']!)).toEqual([`±5${NB}min`, `D9 22${NB}s before`, `D10 4${NB}min 19${NB}s before`])
    // as drawn: each run in one nowrap span, the text given back unchanged
    const m = await load<PartsF>('DayParts')
    const html = renderToStaticMarkup(createElement(m.DayWarnings, { notes: [{ severity: 'warning', code: 'VARGA_LAGNA_UNSTABLE', text: byCode['VARGA_LAGNA_UNSTABLE']! }] }))
    expect(html).toContain(`<span class="nowrap">D10 4${NB}min 19${NB}s before</span>`)
    expect(html).toContain(`<span class="nowrap">±5${NB}min</span>`)
    // Devanagari figures keep the same runs
    expect(kept(`D10 ४${NB}min १९${NB}s before`)).toEqual([`D10 ४${NB}min १९${NB}s before`])
  })

  // Item 5: on the chart's own birth day under the sunrise anchor the Pañcāṅga view read the UT1 sunrise as UTC
  // (06:11) where the inspector and the header read the chart's UTC echo (06:12): Chennai 2002-11-17, time unknown.
  it('the chart’s own instant: the Pañcāṅga Sunrise row names the inspector’s minute (Chennai 2002-11-17, time unknown, sunrise anchor)', async () => {
    const m = await load<PartsF>('DayParts')
    const pb = await load<PBF>('PanchangaBlock')
    const settings = mergeCalcSettings({ core: { time: { unknownAnchor: 'sunrise' } } } as Parameters<typeof mergeCalcSettings>[0])
    const place = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 0, tz: 'Asia/Kolkata', countryCode: 'IN' }
    const chart = computeChart({ name: 'Chennai 2002', dateTime: { year: 2002, month: 11, day: 17, hour: 12, minute: 0, second: 0 }, timeKnown: false, place, timeMode: 'zone' }, settings, { sensitivity: false })
    expect(chart.unknownTime?.anchorUsed).toBe('sunrise')
    const rec = day('2002-11-17', place, settings)
    // the record's sunrise is the chart's own instant (the working moment), to the millisecond the clocks read
    expect(jdToMs(rec.sun.sunrise!)).toBe(jdToMs(chart.time.jdUt))
    const D = DEFAULT_DISPLAY_SETTINGS
    const zone = displayZone(chart.input, chart.time, D)
    const inspector = pb.birthTimeShown(pb.workingMomentJd(chart)!, { zone, day: pb.birthDayOf(chart, zone), countryCode: 'IN', time: chart.time }, D)
    const row = (p: Rec): string => {
      const c = m.dayCtx(p, p.sun.sunrise!, dayPanchangaZone(p), 'iast', D, 'both')
      return renderToStaticMarkup(createElement(m.At, { jd: p.sun.sunrise!, c })).replace(/<[^>]+>/g, '')
    }
    // the trap holds on this day: the raw record's sunrise reads another minute
    expect(row(rec)).not.toBe(inspector.time)
    const shown = m.withChartInstant(rec, chart.time)
    expect(row(shown)).toBe(inspector.time)
    expect(inspector.time).toBe('06:12')
    // one instant, one reading across the view: the strips and the day parts that start at sunrise start with it
    expect(shown.choghadiya!.day[0]!.start).toBe(shown.sun.sunrise)
    expect(shown.horas[0]!.start).toBe(shown.sun.sunrise)
    expect(shown.muhurtas!.day[0]!.start).toBe(shown.sun.sunrise)
    // every other instant is the engine's own; a record without the chart's instant is returned as it is
    expect(shown.sun.sunset).toBe(rec.sun.sunset)
    expect(shown.sun.nextSunrise).toBe(rec.sun.nextSunrise)
    expect(shown.tithi).toEqual(rec.tithi)
    const other = day('2002-11-18', place, settings)
    expect(m.withChartInstant(other, chart.time)).toBe(other)
  })
})

// ---------------------------------------------------------------------------------------------------
// U5 f3 (closing Wave 2A, blocker): a day holds now by its window, and Today is the day whose window holds now
// ---------------------------------------------------------------------------------------------------

// `dayCtx` took now only between the record's sunrise and next sunrise, so a polar record never held it: at Tromsø on
// 2026-12-20 12:00 CET (no sunrise of its own; W = local mean midnight to midnight, 23:44:10 CET to 23:44:10 CET) Home
// named Aśvinī, Parigha and Vaṇija, which had ended at 10:25, 03:40 and 04:48, as the current limbs; on the partly polar
// 2025-11-22 at 11:30 CET (W from the 11:03 sunrise for a day) the Horā row, the choghaḍiyā's now line and its ring
// were missing although the record computes them. Now holds by the record's window (panchanga §15.0.3); the Today
// surfaces show the record the engine gives for now (§15.14, the day request with the instant; U5 f4: the lookup over the
// civil dates' records, `todayFrom`, could not reach the second-branch record, so between local mean midnight and the
// first sunrise after a polar night it showed a record whose window did not hold now).
describe('U5 f3, f4: the day holds now by its window; Today is the engine’s record for now', () => {
  type Rec = DayPanchanga
  type El = ReturnType<typeof createElement>
  type CtxF = { p: Rec; now: number | null; zone: unknown; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'both' | 'amanta' | 'purnimanta' }
  type PartsF = {
    dayCtx: (p: Rec, nowRaw: number, zone: unknown, mode: LabelMode, d: DisplaySettings, masaShow: CtxF['masaShow']) => CtxF
    DayLimbs: (p: { c: CtxF; withHora?: boolean; withVara?: boolean }) => El
    DayKalas: (p: { c: CtxF }) => El | null
    ChoghadiyaNow: (p: { c: CtxF }) => El | null
    DayShiftNote: (p: { c: CtxF }) => El | null
    VaraLine: (p: { c: CtxF; place: string; sunriseTitle: string }) => El
  }
  type Src = { key: string | null; today: Rec | null; last: Rec | null; fetch: () => Promise<Rec> }
  type PanelF = { todaySource: (scope: string | null, mine: Rec | null, now: number, ask: (instant: number) => Promise<Rec>, keep: (r: Rec) => void) => Src }
  type Row = { kind: 'day' | 'night'; title: string; cells: StripCellIn[] }
  type ChogF = { chogRows: (c: NonNullable<Rec['choghadiya']>, mode: LabelMode, t: (jd: number) => string, withTimes: boolean, span: (q: { start: number; end: number }) => string) => Row[] }
  const R = resolve('.')
  const load = async <T,>(rel: string): Promise<T> => (await import(/* @vite-ignore */ `${R}/src/renderer/src/components/${rel}.tsx`)) as T
  const TROMSO = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }
  const VORKUTA = { name: 'Vorkuta', lat: 67.4974, lon: 64.0611, elevation: 0, tz: 'Europe/Moscow' }
  const CHENNAI = { name: 'Chennai', lat: 13.08778, lon: 80.27833, elevation: 0, tz: 'Asia/Kolkata' }
  const day = (date: string, place: typeof TROMSO): Rec => CHANNEL_HANDLERS.dayPanchanga({ date, place, settings: DEFAULT_CALC_SETTINGS }, { appVersion: 'test', signal: NEVER_ABORTED }) as Rec
  const jdOf = (iso: string): number => Date.parse(iso) / 86_400_000 + 2440587.5
  const D = DEFAULT_DISPLAY_SETTINGS
  const html = (el: El | null): string => (el === null ? '' : renderToStaticMarkup(el))
  const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim()
  /** The limb rows as `{ k, main, end }` text. */
  const limbs = (h: string): { k: string; main: string; end: string }[] =>
    h
      .split('role="listitem"')
      .slice(1)
      .map((r) => ({
        k: text(/<span class="k">(.*?)<\/span><div class="v">/.exec(r)?.[1] ?? ''),
        main: text(/<div class="main">(.*?)<\/div>/.exec(r)?.[1] ?? ''),
        end: text(/<div class="end">(.*?)<\/div>/.exec(r)?.[1] ?? ''),
      }))
  /** The record the engine gives for the instant `t` (panchanga §15.14; the request Today surfaces send). */
  const instantRec = (place: typeof TROMSO, t: number): Rec =>
    CHANNEL_HANDLERS.dayPanchanga({ date: civilDate(t, { kind: 'iana', zone: place.tz, label: place.tz }), instant: t, place, settings: DEFAULT_CALC_SETTINGS }, { appVersion: 'test', signal: NEVER_ABORTED }) as Rec
  /** Today's record at `iso`, as TodayPanel asks for it. */
  const todayAt = (place: typeof TROMSO, iso: string): { rec: Rec } => ({ rec: instantRec(place, jdOf(iso)) })
  beforeAll(() => initEphemeris(resolve('resources/ephe')))

  it('the window is the engine’s on every record; the second-branch record ends at the date’s sunrise (dayTenure)', () => {
    const polar = day('2026-12-20', TROMSO)
    expect(polar.sun.sunrise).toBeNull()
    // local mean midnight to local mean midnight (§15.0.3: jd0 = the date's 0h UT − λ/360; Tromsø 18.95508° E, so
    // UTC+1:15:49.2 and 23:44:10.8 CET on the 19th), to the millisecond
    expect(Math.abs(polar.window.start - (jdOf('2026-12-20T00:00:00Z') - 18.95508 / 360)) * 86_400_000).toBeLessThan(1)
    expect(polar.window.end - polar.window.start).toBeCloseTo(1, 9)
    expect(dayTenure(polar)).toEqual(polar.window)
    const part = day('2025-11-22', TROMSO)
    expect(part.window).toEqual({ start: part.sun.sunrise, end: part.sun.sunrise! + 1 })
    expect(dayTenure(part)).toEqual(part.window)
    const full = day('2025-11-22', CHENNAI)
    expect(full.window).toEqual({ start: full.sun.sunrise, end: full.sun.nextSunrise })
    expect(dayHolds(full, full.sun.nextSunrise!)).toBe(false)
    expect(dayHolds(full, full.sun.sunrise!)).toBe(true)
    expect(windowHolds(null, full.sun.sunrise!)).toBe(false)
    expect(dateSunriseOf(full)).toBeNull()
    // panchanga §15.14's vector: Tromsø 2027-01-19 03:00 CET lies after local mean midnight (23:44:10.8 CET on the 18th)
    // and before the date's 11:44:43 CET sunrise (pyswisseph `rise_trans`, disc centre without refraction: 11:45:21),
    // in no Vedic day: the instant's record is the 19th's without a sunrise, W = [23:44:10.8 on the 18th, 23:44:10.8 on
    // the 19th) CET, and from the sunrise on the instant's record is the date's own (§15.14)
    const at3 = jdOf('2027-01-19T02:00:00Z')
    const r = instantRec(TROMSO, at3)
    expect(r.date).toBe('2027-01-19')
    expect(r.sun.sunrise).toBeNull()
    expect(Math.abs(r.window.start - (jdOf('2027-01-19T00:00:00Z') - 18.95508 / 360)) * 86_400_000).toBeLessThan(1)
    expect(r.window.end - r.window.start).toBeCloseTo(1, 9)
    const sr = dateSunriseOf(r)!
    expect(new Date(jdToMs(sr) + 3_600_000).toISOString().slice(11, 19)).toBe('11:44:43')
    expect(sr).toBe(day('2027-01-19', TROMSO).sun.sunrise)
    expect(dayTenure(r)).toEqual({ start: r.window.start, end: sr })
    expect([dayHolds(r, at3), dayHolds(r, sr - 1 / 86_400), dayHolds(r, sr)]).toEqual([true, true, false])
    // the engine's own record at that sunrise is the date's, as `dayTenure` says
    expect(instantRec(TROMSO, sr).window).toEqual(day('2027-01-19', TROMSO).window)
  })

  it('the Nakṣatra’s line breaks after its separator, and `lord Sa` holds whole (U5 Separators; detail-QA round 1: the separator and its break sat in one nowrap run, so Uttarabhādrapadā’s line ran under the end column at 1280)', async () => {
    const m = await load<PartsF>('DayParts')
    const { readFileSync } = await import('node:fs')
    // Chennai 2026-12-18 03:09 IST: Uttarabhādrapadā holds now, the longest line with its gloss
    const now = jdOf('2026-12-17T21:39:00Z')
    const rec = instantRec(CHENNAI, now)
    const h = html(createElement(m.DayLimbs, { c: m.dayCtx(rec, now, dayPanchangaZone(rec), 'iast', D, 'amanta') }))
    expect(limbs(h).find((r) => r.k === 'Nakṣatra')?.main).toBe('Uttarabhādrapadā उत्तरभाद्रपदा · lord Sa')
    // the dot follows the gloss with no space, so no line starts with it; the zero-width space after it is the break;
    // `lord` and its graha hold together
    expect(h).toMatch(/उत्तरभाद्रपदा<\/span><span class="dp-lord"><span class="sep" aria-hidden="true">·<\/span>\u200b<span class="nowrap">/)
    expect(text(/<span class="nowrap">(.*?)<\/div>/.exec(h.slice(h.indexOf('class="dp-lord"')))?.[1] ?? '')).toBe('lord Sa')
    // no rule keeps the lord's run, which holds that break, on one line
    const css = readFileSync(resolve('src/renderer/src/styles/views/panchanga.css'), 'utf8')
    const rules = [...css.matchAll(/[^{}]*\.dp-lord\s*\{([^}]*)\}/g)].map((x) => x[1])
    expect(rules.length).toBeGreaterThan(0)
    for (const r of rules) expect(r).not.toMatch(/white-space/)
  })

  it('Tromsø 2026-12-20 12:00 CET (no sunrise of its own): the limbs holding now are Bharaṇī, Śiva and Viṣṭi (Bhadrā), each ending after 12:00', async () => {
    const m = await load<PartsF>('DayParts')
    const rec = day('2026-12-20', TROMSO)
    const now = jdOf('2026-12-20T11:00:00Z')
    const zone = dayPanchangaZone(rec)
    const c = m.dayCtx(rec, now, zone, 'iast', D, 'amanta')
    expect(c.now).toBe(now)
    const rows = limbs(html(createElement(m.DayLimbs, { c })))
    const row = (k: string): { main: string; end: string } => rows.find((r) => r.k === k)!
    expect(rows.map((r) => r.k)).toEqual(['Tithi', 'Nakṣatra', 'Yoga', 'Karaṇa'])
    expect(row('Nakṣatra').main).toMatch(/^Bharaṇī भरणी · lord /)
    expect(row('Yoga').main).toBe('Śiva शिव')
    expect(row('Karaṇa').main).toMatch(/^Viṣṭi विष्टि Bhadrā$/)
    // each end is the end of the element holding now, after 12:00 (the next morning's Bharaṇī end reads +1d)
    for (const [k, list] of [
      ['Nakṣatra', rec.nakshatra],
      ['Yoga', rec.yoga],
      ['Karaṇa', rec.karana],
      ['Tithi', rec.tithi],
    ] as const) {
      const cur = list[spanAt(list, now)]!
      expect(cur.end, k).toBeGreaterThan(now)
      const e = dayClock(cur.end, zone, rec.date, O)
      expect(row(k).end, k).toBe(`${e.time}${e.plus ? ` ${e.plus}` : ''} ends`)
    }
    expect(row('Nakṣatra').end).toMatch(/^08:39 \+1d ends$/)
    expect(row('Yoga').end).toBe('00:37 +1d ends')
    expect(row('Karaṇa').end).toBe('15:45 ends')
    // the record keeps its udaya-less order: the first entries are the elements that had ended (Aśvinī, Parigha, Vaṇija)
    expect([rec.nakshatra[0]!.index, rec.yoga[0]!.index, rec.karana[0]!.name]).toEqual([0, 18, 'Vanija'])
    expect([rec.nakshatra[0]!.end, rec.yoga[0]!.end, rec.karana[0]!.end].every((e) => e < now)).toBe(true)
  })

  it('Tromsø 2025-11-22 11:30 CET (sunrise, no next sunrise): the Horā row, the choghaḍiyā now line and its ring on Cala', async () => {
    const m = await load<PartsF>('DayParts')
    const ch = await load<ChogF>('Choghadiya')
    const rec = day('2025-11-22', TROMSO)
    const now = jdOf('2025-11-22T10:30:00Z')
    const zone = dayPanchangaZone(rec)
    const c = m.dayCtx(rec, now, zone, 'iast', D, 'amanta')
    expect(c.now).toBe(now)
    // the Horā row first, with its place among the day's twelve
    const rows = limbs(html(createElement(m.DayLimbs, { c })))
    expect(rows[0]!.k).toBe('Horā')
    const hi = spanAt(rec.horas, now)
    expect(hi).toBeGreaterThanOrEqual(0)
    expect(rows[0]!.main).toMatch(new RegExp(` ${hi + 1} of 12$`))
    // `now Cala until 11:36` (Chal 11:29:56–11:36:30 CET); the next is Lābha
    expect(text(html(createElement(m.ChoghadiyaNow, { c })))).toBe('now Cala until 11:36 · then Lābha')
    // the strip's ring on the running cell, Cala (the fifth of the day's eight)
    const t = (jd: number): string => dayClock(jd, zone, rec.date, O).time
    const strip = layoutStrip({ width: 363, rows: ch.chogRows(rec.choghadiya!, 'iast', t, false, () => ''), now: c.now, twoLine: false, measure })
    const cells = strip.rows[0]!.cells
    expect(cells.length).toBe(8)
    expect(cells.findIndex((q) => q.cur)).toBe(4)
    expect(rec.choghadiya!.day[4]!.name).toBe('Chal')
    // the kālas carry their state (all passed or running by 11:30 on a 52-minute day)
    expect(text(html(createElement(m.DayKalas, { c })))).toMatch(/\b(passed|now)\b/)
  })

  it('a record whose window does not hold now marks nothing now (the day before the polar date, and the Chennai day at its next sunrise)', async () => {
    const m = await load<PartsF>('DayParts')
    const prev = day('2026-12-19', TROMSO)
    expect(m.dayCtx(prev, jdOf('2026-12-20T11:00:00Z'), dayPanchangaZone(prev), 'iast', D, 'amanta').now).toBeNull()
    const full = day('2025-11-22', CHENNAI)
    const at = full.sun.nextSunrise!
    expect(m.dayCtx(full, at, dayPanchangaZone(full), 'iast', D, 'amanta').now).toBeNull()
    expect(m.dayCtx(full, at - 1 / 86_400, dayPanchangaZone(full), 'iast', D, 'amanta').now).toBe(at - 1 / 86_400)
  })

  it('todayKey: the record in hand while it holds now; once it does not, one key on that record and the side now lies', () => {
    const rec = (start: number, end: number, sr?: number): Pick<Rec, 'date' | 'window' | 'warnings'> => ({
      date: '2027-01-19',
      window: { start, end },
      warnings: sr === undefined ? [] : [{ code: 'SUNRISE_POLAR', severity: 'warning', message: '', source: '', data: { dateSunrise: sr } }],
    })
    expect(todayKey(null, 5)).toEqual({ key: 'first', held: false })
    const r = rec(10, 11)
    expect([10, 10.5, 10.999].map((t) => todayKey(r, t))).toEqual([0, 1, 2].map(() => ({ key: 'day 2027-01-19@10', held: true })))
    expect(todayKey(r, 11)).toEqual({ key: 'after 2027-01-19@10', held: false })
    expect(todayKey(r, 11.7)).toEqual({ key: 'after 2027-01-19@10', held: false })
    expect(todayKey(r, 9)).toEqual({ key: 'before 2027-01-19@10', held: false })
    // the second-branch record stops at the date's sunrise (10.6), though its window runs on
    const b = rec(10, 11, 10.6)
    expect([todayKey(b, 10.59).held, todayKey(b, 10.6).held, todayKey(b, 10.6).key]).toEqual([true, false, 'after 2027-01-19@10'])
  })

  it('Today over real records: the engine’s record for now, its now and the note that names it', async () => {
    const m = await load<PartsF>('DayParts')
    const note = (place: typeof TROMSO, iso: string): { date: string; now: number | null; note: string | null; sunrise: number | null } => {
      const { rec } = todayAt(place, iso)
      const t = jdOf(iso)
      const c = m.dayCtx(rec, t, dayPanchangaZone(rec), 'iast', D, 'amanta')
      const shown = text(html(createElement(m.DayShiftNote, { c })))
      expect(dayNoteText(rec, c.now, dayPanchangaZone(rec), 'latin') ?? '').toBe(shown)
      // the record the engine gives for an instant always holds it (§15.14: W contains t), so it marks now
      expect(c.now, `${place.name} ${iso}`).toBe(t)
      return { date: rec.date, now: c.now, note: shown || null, sunrise: rec.sun.sunrise }
    }
    // an ordinary day before sunrise (Chennai, 05:13 IST): yesterday's Vedic day
    expect(note(CHENNAI, '2026-12-08T23:43:00Z')).toMatchObject({ date: '2026-12-08', note: 'Before sunrise on 9 December: the Vedic day of 8 December' })
    expect(note(CHENNAI, '2026-12-09T06:00:00Z')).toMatchObject({ date: '2026-12-09', note: null })
    // Tromsø 2026-12-20 12:00 CET: the date's own record holds now, no note
    expect(note(TROMSO, '2026-12-20T11:00:00Z')).toMatchObject({ date: '2026-12-20', note: null })
    // 23:50 CET on the 19th: after local mean midnight (23:44:10) the day is the 20th's
    expect(note(TROMSO, '2026-12-19T22:50:00Z')).toMatchObject({ date: '2026-12-20', note: 'After local mean midnight on 19 December: the day of 20 December' })
    // and its limbs are the ones holding 23:50 (Aśvinī, Parigha, Vaṇija), not the 19th's first entries (Revatī …)
    {
      const { rec } = todayAt(TROMSO, '2026-12-19T22:50:00Z')
      const rows = limbs(html(createElement(m.DayLimbs, { c: m.dayCtx(rec, jdOf('2026-12-19T22:50:00Z'), dayPanchangaZone(rec), 'iast', D, 'amanta') })))
      expect(rows.filter((r) => r.k !== 'Tithi').map((r) => r.main.split(' ')[0])).toEqual(['Aśvinī', 'Parigha', 'Vaṇija'])
    }
    // midnight sun under summer time (LMT behind the clock: local mean midnight is 00:44:10 CEST): at 00:30 CEST on
    // 22 July the day is still the 21st's
    expect(note(TROMSO, '2026-07-21T22:30:00Z')).toMatchObject({ date: '2026-07-21', note: 'Before local mean midnight on 22 July: the day of 21 July' })
    // between that local mean midnight and the first sunrise after the midnight sun (01:04 CEST) no Vedic day is running
    // (panchanga §15.14's second branch): the 22nd's record from local mean midnight, without a sunrise, holds now; the
    // engine's SUNRISE_POLAR says so, and the renderer adds no sentence of its own (W4)
    expect(note(TROMSO, '2026-07-21T22:45:00Z')).toMatchObject({ date: '2026-07-22', note: null, sunrise: null })
    // the polar night's end: from local mean midnight (23:44:10 CET on the 18th) to the 11:44 sunrise of the 19th
    expect(note(TROMSO, '2027-01-18T22:50:00Z')).toMatchObject({ date: '2027-01-19', note: 'After local mean midnight on 18 January: the day of 19 January', sunrise: null })
    expect(note(TROMSO, '2027-01-19T08:00:00Z')).toMatchObject({ date: '2027-01-19', note: null, sunrise: null })
    // from the sunrise on, the date's own record (sunrise 11:44)
    {
      const r = note(TROMSO, '2027-01-19T11:00:00Z')
      expect(r).toMatchObject({ date: '2027-01-19', note: null })
      expect(dayClock(r.sunrise!, dayPanchangaZone(day('2027-01-19', TROMSO)), '2027-01-19', O).time).toBe('11:44')
    }
    // Vorkuta 2020-07-07 23:30 MSK (panchanga §15.14's example): the Vedic day that began at the 23:04 sunrise is the 8th's
    expect(note(VORKUTA, '2020-07-07T20:30:00Z')).toMatchObject({ date: '2020-07-08', note: 'After sunrise on 7 July: the Vedic day of 8 July' })
  })

  // U5 f4 (the blocker): Tromsø 2027-01-19 09:00 CET. The panel showed the 19th's ordinary record (sunrise 11:44, the
  // vāra Maṅgalavāra, the coming day's kāla grid and choghaḍiyā, nothing now) under a sentence of its own. It now shows
  // the record the engine gives for the instant: the limbs holding now (Dvādaśī until 00:11 +1d, Rohiṇī until 14:24), no
  // vāra, no kāla grid, no choghaḍiyā, the date's sunrise as the start of its Vedic day, and the engine's own message.
  it('Tromsø 2027-01-19 09:00 CET: the instant’s record, its limbs now, the date’s sunrise named, the engine’s message', async () => {
    const m = await load<PartsF>('DayParts')
    const t = jdOf('2027-01-19T08:00:00Z')
    const { rec } = todayAt(TROMSO, '2027-01-19T08:00:00Z')
    const zone = dayPanchangaZone(rec)
    const c = m.dayCtx(rec, t, zone, 'iast', D, 'amanta')
    expect([rec.vara, rec.rahuKalam, rec.choghadiya, rec.horas.length]).toEqual([null, null, null, 0])
    expect(html(createElement(m.DayKalas, { c }))).toBe('')
    const rows = limbs(html(createElement(m.DayLimbs, { c })))
    const row = (k: string): { main: string; end: string } => rows.find((r) => r.k === k)!
    expect(row('Tithi').main).toMatch(/^Śukla Dvādaśī /)
    expect(row('Tithi').end).toBe('00:11 +1d ends')
    expect(row('Nakṣatra').main).toMatch(/^Rohiṇī /)
    expect(row('Nakṣatra').end).toBe('14:24 ends')
    for (const list of [rec.tithi, rec.nakshatra, rec.yoga, rec.karana]) expect(list[spanAt(list, t)]!.end).toBeGreaterThan(t)
    // the vāra line names the date's sunrise as the start of its Vedic day (never `no sunrise … for this date`)
    const vara = text(html(createElement(m.VaraLine, { c, place: 'Tromsø', sunriseTitle: 'Sunrise: x' })))
    expect(vara).toBe('Tromsø · Vedic day from sunrise 11:44 Hindu geometric')
    // the engine's message, as the notes give it (no renderer copy, W4)
    const polar = rec.warnings.find((w) => w.code === 'SUNRISE_POLAR')!
    expect(polar.message).toMatch(/^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2027-01-19: the vāra, /)
    const { dayNotes } = (await import(/* @vite-ignore */ `${R}/src/renderer/src/components/DayParts.tsx`)) as { dayNotes: (p: Rec, s: number) => { code: string; text: string }[] }
    expect(dayNotes(rec, 120).find((n) => n.code === 'SUNRISE_POLAR')?.text).toBe(polar.message.replace(/'/g, '’'))
  })

  it('Home says inline why a day has no scroll: the engine’s SUNRISE_POLAR where the scroll would stand; the chip keeps the rest', async () => {
    type Note = { severity: 'info' | 'warning' | 'error'; code: string; text: string }
    const { dayNotes, DayWarnings } = (await import(/* @vite-ignore */ `${R}/src/renderer/src/components/DayParts.tsx`)) as { dayNotes: (p: Rec, s: number) => Note[]; DayWarnings: (p: { notes: readonly Note[] }) => El | null }
    const { todayNotes } = (await import(/* @vite-ignore */ `${R}/src/renderer/src/components/TodayPanel.tsx`)) as { todayNotes: (n: readonly Note[], scroll: boolean) => { inline: Note[]; chip: Note[] } }
    const hasScroll = (r: Rec): boolean => r.sun.sunrise !== null && r.sun.nextSunrise !== null
    for (const [rec, head] of [
      [todayAt(TROMSO, '2027-01-19T08:00:00Z').rec, /^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2027-01-19: /],
      [day('2026-12-20', TROMSO), /^No sunrise at this place for 2026-12-20: /],
      [day('2025-11-22', TROMSO), /^No next sunrise at this place for 2025-11-22: /],
    ] as const) {
      expect(hasScroll(rec)).toBe(false)
      const all = dayNotes(rec, 120)
      const { inline, chip } = todayNotes(all, false)
      expect(inline.map((n) => n.code)).toEqual(['SUNRISE_POLAR'])
      expect(inline[0]!.text).toMatch(head)
      expect(chip).toEqual(all.filter((n) => n.code !== 'SUNRISE_POLAR'))
      const callout = html(createElement(DayWarnings, { notes: inline }))
      expect(callout).toMatch(/^<div class="pv-warn" role="status">/)
      // the message whole (its data runs held in nowrap spans: the tags join with no space)
      expect(callout.replace(/<[^>]+>/g, '')).toBe(inline[0]!.text)
    }
    // a day with its scroll keeps every note behind the chip (Chennai 2026-12-09)
    const ordinary = day('2026-12-09', CHENNAI)
    expect(hasScroll(ordinary)).toBe(true)
    const all = dayNotes(ordinary, 120)
    expect(todayNotes(all, true)).toEqual({ inline: [], chip: all })
  })

  // U5 q3, f4: Home's panel turns its day when now leaves the day shown, and asks for nothing it has. Driven through the
  // panel's own source (`todaySource`) as `useSwr` runs it: a request whenever the key changes, the answer kept before the
  // key moves to it. The engine decides each day (the request with the instant).
  const drive = async (place: typeof TROMSO): Promise<{ at: (iso: string) => Promise<Rec>; asked: string[] }> => {
    const { todaySource } = await load<PanelF>('TodayPanel')
    let mine: Rec | null = null
    let key: string | null = null
    let shown: Rec | null = null
    const asked: string[] = []
    const ask = async (instant: number): Promise<Rec> => {
      asked.push(new Date(jdToMs(instant)).toISOString())
      return instantRec(place, instant)
    }
    const at = async (iso: string): Promise<Rec> => {
      const t = jdOf(iso)
      // re-render until the key settles (each render runs the fetch of a new key, as useSwr does)
      for (let i = 0; i < 4; i++) {
        const src = todaySource('scope', mine, t, ask, (r) => (mine = r))
        if (src.key === key) break
        key = src.key
        shown = await src.fetch()
      }
      return shown!
    }
    return { at, asked }
  }
  it('a cold mount asks once (Chennai 03:33 IST on 10 December: the Vedic day of the 9th); the minutes after ask nothing', async () => {
    const p = await drive(CHENNAI)
    expect((await p.at('2026-12-09T22:03:00Z')).date).toBe('2026-12-09')
    expect(p.asked).toEqual(['2026-12-09T22:03:00.000Z'])
    for (const iso of ['2026-12-09T22:04:00Z', '2026-12-09T23:30:00Z', '2026-12-10T00:40:00Z']) expect((await p.at(iso)).date).toBe('2026-12-09')
    expect(p.asked.length).toBe(1)
    // the 10th's sunrise (06:23 IST) turns the day: one request, for that instant
    expect((await p.at('2026-12-10T01:00:00Z')).date).toBe('2026-12-10')
    expect(p.asked).toEqual(['2026-12-09T22:03:00.000Z', '2026-12-10T01:00:00.000Z'])
  })
  it('a mounted panel turns at Tromsø on 22 July 2026: the 21st’s day, then the 22nd’s from local mean midnight, then its sunrise', async () => {
    const m = await load<PartsF>('DayParts')
    const p = await drive(TROMSO)
    const at0030 = await p.at('2026-07-21T22:30:00Z')
    expect(at0030.date).toBe('2026-07-21')
    // the 21st has no sunrise (W = local mean midnight to local mean midnight, ending 00:44:10.8 CEST on the 22nd)
    expect(at0030.sun.sunrise).toBeNull()
    expect(Math.abs(at0030.window.end - (jdOf('2026-07-22T00:00:00Z') - 18.95508 / 360)) * 86_400_000).toBeLessThan(1)
    expect((await p.at('2026-07-21T22:44:00Z')).date).toBe('2026-07-21')
    expect(p.asked.length).toBe(1)
    // 00:45 CEST: the 22nd's record from local mean midnight, without a sunrise (§15.14's second branch), holds now
    const at0045 = await p.at('2026-07-21T22:45:00Z')
    expect([at0045.date, at0045.sun.sunrise]).toEqual(['2026-07-22', null])
    const c = m.dayCtx(at0045, jdOf('2026-07-21T22:45:00Z'), dayPanchangaZone(at0045), 'iast', D, 'amanta')
    expect(c.now).toBe(jdOf('2026-07-21T22:45:00Z'))
    expect(dayClock(dateSunriseOf(at0045)!, dayPanchangaZone(at0045), '2026-07-22', O).time).toBe('01:04')
    expect(p.asked.length).toBe(2)
    // the 22nd's sunrise (01:04 CEST): the date's own record, with its sunrise; one more request
    const at0105 = await p.at('2026-07-21T23:05:00Z')
    expect([at0105.date, dayClock(at0105.sun.sunrise!, dayPanchangaZone(at0105), '2026-07-22', O).time]).toEqual(['2026-07-22', '01:04'])
    expect(p.asked).toEqual(['2026-07-21T22:30:00.000Z', '2026-07-21T22:45:00.000Z', '2026-07-21T23:05:00.000Z'])
  })
})
