/**
 * The Transit view's Saturn panel and the ledger it reads (U5 w2r #7; transits §4, §1.5; SCOPE rulings 1, 7, 10): the
 * lifetime window and when it counts as long, how a failed ledger shows, the asSaturn note verbatim, and the timeline's
 * geometry (bars inside their frames and the plot, labels inside their bars, year labels apart; now as the Daśā lanes'
 * pin, what has run faded and what runs outlined, the transit instant a dashed line: U5 cohesion #6).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { JD_UT_MAX } from '@shared/constants'
import type { SaturnCycle, SaturnMerged, SaturnRaw } from '@shared/types'
import { HOST_TIMEOUT_MS, LONG_LEDGER_MIN_DAYS, LONG_LEDGER_TIMEOUT_MS } from '../../src/engine-host/protocol'
import { testMeasure } from '../../src/renderer/src/model/layout'
import {
  AS_SATURN_NOTE,
  AS_SATURN_SETTING,
  LEDGER_PROGRESS_TEXT,
  LEDGER_TIMEOUT_S,
  EVENT_KIND_WORDS,
  EVENT_YEARS,
  LEDGER_YEARS,
  LONG_LEDGER_DAYS,
  ST,
  eventRows,
  contraryWords,
  dayStartJd,
  eventWindow,
  failureMessage,
  isLongLedger,
  layoutSaturnTimeline,
  ledgerFailure,
  ledgerProgressText,
  ledgerSpanText,
  ledgerTimeoutS,
  ledgerWindow,
  ordinal,
  passageHouses,
  passageStatus,
  rimDash,
  zonePassages,
  ZONES,
  type SatRowIn,
  type SatTimelineIn,
} from '../../src/renderer/src/model/saturnCycle'
import { jdToMs, msToJd, type ZoneSpec } from '../../src/renderer/src/model/time'
import { PIN } from '../../src/renderer/src/shell/timeline'

const ROOT = join(__dirname, '../..')
const DAY = 1
const YEAR = 365.25
const BIRTH = 2444350.5 // 1980-05-01 00:00 UT

describe('the ledger window and its progress (SCOPE rulings 7, 10)', () => {
  it('birth to 80 years, cut at the ephemeris end; long beyond the host\'s two years, as the host counts', () => {
    const w = ledgerWindow(BIRTH)!
    expect(w.start).toBe(BIRTH)
    expect(w.end - w.start).toBeCloseTo(LEDGER_YEARS * YEAR, 9)
    expect(isLongLedger(w)).toBe(true)
    expect(LONG_LEDGER_DAYS).toBe(LONG_LEDGER_MIN_DAYS)
    expect(LONG_LEDGER_TIMEOUT_MS).toBe(120_000)
    expect(isLongLedger({ start: 0, end: LONG_LEDGER_MIN_DAYS })).toBe(false)
    expect(isLongLedger({ start: 0, end: LONG_LEDGER_MIN_DAYS + 0.01 })).toBe(true)
    const late = ledgerWindow(JD_UT_MAX - 100)!
    expect(late.end).toBe(JD_UT_MAX)
    expect(ledgerWindow(JD_UT_MAX)).toBeNull()
    // U5 converge-2: the bar names the span it computes, in SCOPE ruling 7's words (was "Computing the transit
    // ledger…", which named no span), for the full window; a window the ephemeris cuts never claims 80 years.
    expect(LEDGER_PROGRESS_TEXT).toBe('Computing the 80-year transit ledger…')
    expect(ledgerProgressText(BIRTH, w)).toBe(LEDGER_PROGRESS_TEXT)
    expect(ledgerSpanText(BIRTH, w)).toBe('birth to 80 years')
    expect(ledgerProgressText(JD_UT_MAX - 100, late)).toBe('Computing the transit ledger to the ephemeris\u2019s end…')
    expect(ledgerSpanText(JD_UT_MAX - 100, late)).toBe('birth to the ephemeris\u2019s end')
  })
  // The short case (U5 converge-2): a window of two years or less (a birth within two years of the ephemeris's end) is
  // no long ledger, so host B's background timeout bounds it, and the well names that figure, not the long one's.
  it('a short ledger: not long, host B\'s 30 s timeout named; a long one the 120 s, both the host\'s own', () => {
    expect(LEDGER_TIMEOUT_S.long * 1000).toBe(LONG_LEDGER_TIMEOUT_MS)
    expect(LEDGER_TIMEOUT_S.short * 1000).toBe(HOST_TIMEOUT_MS.background)
    const short = ledgerWindow(JD_UT_MAX - 400)!
    expect(short.end - short.start).toBeCloseTo(400, 6)
    expect(isLongLedger(short)).toBe(false)
    expect(ledgerTimeoutS(short)).toBe(30)
    expect(ledgerTimeoutS(ledgerWindow(BIRTH)!)).toBe(120)
    expect(ledgerProgressText(JD_UT_MAX - 400, short)).toBe('Computing the transit ledger to the ephemeris\u2019s end…')
    expect(ledgerFailure('TIMEOUT: The calculation did not finish within 30 s')).toBe('timeout')
    expect(failureMessage('TIMEOUT: The calculation did not finish within 30 s')).toBe('The calculation did not finish within 30 s')
  })
  it('CANCELLED is silent, TIMEOUT an error with its words, anything else an error', () => {
    expect(ledgerFailure('CANCELLED: superseded by a newer request')).toBe('cancelled')
    expect(ledgerFailure('TIMEOUT: The calculation did not finish within 120 s')).toBe('timeout')
    expect(ledgerFailure('INTERNAL: forced')).toBe('other')
    expect(ledgerFailure('TIMEOUTS: not the code')).toBe('other')
    expect(failureMessage('TIMEOUT: The calculation did not finish within 120 s')).toBe('The calculation did not finish within 120 s')
  })
})

describe('the asSaturn note (transits §1.5, §5.2; SCOPE ruling 1)', () => {
  it('is the spec\'s and the engine\'s sentence, verbatim, keyed by the setting the engine names', () => {
    const spec = readFileSync(join(ROOT, 'docs/spec/transits.md'), 'utf8')
    const m = /For `asSaturn`: "([^"]+)"/.exec(spec)
    expect(m?.[1]).toBe(AS_SATURN_NOTE)
    const engine = readFileSync(join(ROOT, 'src/engine/transits.ts'), 'utf8')
    expect(engine).toContain(`'${AS_SATURN_NOTE}'`)
    expect(engine).toContain(`{ setting: '${AS_SATURN_SETTING}' }`)
  })
  // W6 (the requirement updated: the badge read Badge's default `UNVERIFIED` while every other surface writes
  // `Unverified`): one visual grammar, the shared badge with its title-case text.
  it('shows under asSaturn only, with the shared Unverified badge', async () => {
    const m = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Transits' + '.tsx')) as { AsSaturnNote: (p: { nodes: 'asSun' | 'asSaturn' }) => ReturnType<typeof createElement> | null }
    expect(renderToStaticMarkup(createElement(m.AsSaturnNote, { nodes: 'asSun' }))).toBe('')
    const html = renderToStaticMarkup(createElement(m.AsSaturnNote, { nodes: 'asSaturn' }))
    expect(html).toContain('<span class="badge badge-unverified">Unverified</span>')
    expect(html.replace(/<[^>]+>/g, '').replace(/^Unverified /, '')).toBe(AS_SATURN_NOTE)
  })
})

/** A Sāṛhe Sātī passage with a retrograde re-entry, as the engine reports one (transits §4.2, §4.3). */
function cycle(): SaturnCycle {
  const t = (y: number): number => BIRTH + y * YEAR
  const raw = (a: number, b: number, phase: 1 | 2 | 3 | null, house: number | null, sign: number | null = null): SaturnRaw => ({ start: t(a), end: t(b), openStart: false, openEnd: false, sign: sign as SaturnRaw['sign'], house, phase })
  const merged = (a: number, b: number, phases: SaturnMerged['phases'] = []): SaturnMerged => ({ start: t(a), end: t(b), openStart: false, openEnd: false, phases })
  const zone = { reference: 'moon' as const, referenceSign: 9 as SaturnRaw['sign'] & number }
  return {
    search: { lo: t(-10), hi: t(90), clippedLo: false, clippedHi: false },
    sadeSati: {
      ...zone,
      basis: 'sign',
      // a passage that began 2 years before birth (cut by the window on the left)
      raw: [raw(-2, 0.4, 1, 12), raw(0.4, 2.9, 2, 1), raw(2.9, 5.3, 3, 2), raw(27.1, 29.6, 1, 12), raw(29.6, 29.9, 2, 1), raw(29.9, 30.2, 1, 12), raw(30.2, 32.2, 2, 1), raw(32.2, 34.8, 3, 2)],
      merged: [
        merged(-2, 5.3, [
          { phase: 1, start: t(-2), end: t(0.4) },
          { phase: 2, start: t(0.4), end: t(2.9) },
          { phase: 3, start: t(2.9), end: t(5.3) },
        ]),
        merged(27.1, 34.8, [
          { phase: 1, start: t(27.1), end: t(29.6) },
          { phase: 2, start: t(29.6), end: t(32.2) },
          { phase: 3, start: t(32.2), end: t(34.8) },
        ]),
      ],
    },
    ashtama: { ...zone, raw: [raw(17, 19.5, null, 8)], merged: [merged(17, 19.5)] },
    kantaka: { ...zone, raw: [raw(10, 12.4, null, 4), raw(19.6, 22, null, 7), raw(79, 81.5, null, 10)], merged: [merged(10, 12.4), merged(19.6, 22), merged(79, 81.5)] },
    dhaiya: { ...zone, raw: [raw(10, 12.4, null, 4), raw(17, 19.5, null, 8)], merged: [merged(10, 12.4), merged(17, 19.5)] },
  }
}

describe('the Saturn timeline (model/saturnCycle layoutSaturnTimeline)', () => {
  const c = cycle()
  const w = ledgerWindow(BIRTH)!
  const rows = (): SatRowIn[] =>
    (['sadeSati', 'ashtama', 'kantaka', 'dhaiya'] as const).map((key) => {
      const name = { sadeSati: 'Sāṛhe Sātī', ashtama: 'Aṣṭama', kantaka: 'Kaṇṭaka', dhaiya: 'Ḍhaiyā' }[key]
      return { key, name, nameW: testMeasure(name, ST.NAME_PX), passages: zonePassages(c, key, w) }
    })
  const yearOf = (jd: number): number => new Date((jd - 2440587.5) * 86_400_000).getUTCFullYear()
  const yearStart = (y: number): number => Date.UTC(y, 0, 1) / 86_400_000 + 2440587.5
  const NOW = BIRTH + 46.5 * YEAR
  const input = (width: number, o: Partial<SatTimelineIn> = {}): SatTimelineIn => ({ width, start: w.start, end: w.end, rows: rows(), now: NOW, nowLabel: 'now 2026-11', at: null, atLabel: '', yearStart, yearOf, yearLabel: String, measure: testMeasure, ...o })
  const lay = (width: number, o: Partial<SatTimelineIn> = {}) => layoutSaturnTimeline(input(width, o))
  it('passages that meet the window, each with its own raws; houses by first entry', () => {
    expect(zonePassages(c, 'sadeSati', w).map((p) => p.raw.length)).toEqual([3, 5])
    expect(zonePassages(c, 'kantaka', w).map((p) => passageHouses(p.span, p.raw))).toEqual([[4], [7], [10]])
    expect(passageHouses(c.sadeSati.merged[1]!, c.sadeSati.raw)).toEqual([12, 1, 2])
    expect([1, 2, 3, 4, 8, 11, 12, 13, 21, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th', '21st', '22nd'])
  })
  for (const width of [1100, 900, 540]) {
    it(`${width} px: bars inside the plot and their frames, labels inside their bars, years apart, now on its pin`, () => {
      const out = lay(width)
      expect(out.errors).toEqual([])
      expect(out.x0).toBeGreaterThan(testMeasure('Sāṛhe Sātī', ST.NAME_PX))
      for (const r of out.rows) {
        for (const b of r.bars) {
          expect(b.x).toBeGreaterThanOrEqual(out.x0 - 1e-9)
          expect(b.x + b.w).toBeLessThanOrEqual(out.x1 + 1e-9)
          expect(b.w).toBeGreaterThanOrEqual(1)
          expect(r.frames.some((f) => b.x >= f.x - 1e-9 && b.x + b.w <= f.x + Math.max(f.w, b.w) + 1e-9), `${r.key} bar at ${b.x}`).toBe(true)
          if (b.label) {
            const tw = testMeasure(b.label.text, ST.LABEL_PX)
            expect(b.label.x - tw / 2).toBeGreaterThanOrEqual(b.x + ST.IN_PAD - 1e-9)
            expect(b.label.x + tw / 2).toBeLessThanOrEqual(b.x + b.w - ST.IN_PAD + 1e-9)
          }
        }
      }
      // the passage begun before birth and the one running past 80 years are open on that side
      expect(out.rows[0]!.frames[0]).toMatchObject({ cutL: true, cutR: false, x: out.x0 })
      expect(out.rows[2]!.frames.at(-1)).toMatchObject({ cutL: false, cutR: true })
      expect(out.rows[2]!.frames.at(-1)!.x + out.rows[2]!.frames.at(-1)!.w).toBeCloseTo(out.x1, 9)
      // the 0.3-year re-entry still shows, at least 1 px wide
      expect(out.rows[0]!.bars.filter((b) => b.phase === 1).length).toBe(3)
      // year labels: at least 4 (every 10 years where they fit, else 20), each inside the plot and 8 px clear of the
      // next; a tick at the edge keeps its line without a label rather than a label moved off its tick
      const shown = out.ticks.filter((t) => t.label !== null)
      expect(shown.length).toBeGreaterThanOrEqual(width >= 900 ? 6 : 3)
      shown.forEach((t, k) => {
        const tw = testMeasure(t.label!, ST.LABEL_PX)
        expect(t.lx).toBeGreaterThanOrEqual(out.x0)
        expect(t.lx + tw).toBeLessThanOrEqual(out.x1)
        expect(t.lx + tw / 2).toBeCloseTo(t.x, 9)
        const n = shown[k + 1]
        if (n) expect(t.lx + tw + ST.TICK_GAP).toBeLessThanOrEqual(n.lx)
      })
      // now: the pin on the integer pixel nearest the instant (its 2 px stem crisp), over every lane
      expect(out.now).not.toBeNull()
      expect(out.now!.x).toBe(Math.round(out.x0 + (46.5 * YEAR / (w.end - w.start)) * (out.x1 - out.x0)))
      expect(out.at).toBeNull()
      // rows one above another, never overlapping
      out.rows.forEach((r, k) => k > 0 && expect(r.y - out.rows[k - 1]!.y).toBe(ST.ROW_H + ST.GAP))
      // The foot holds the pin's tail, 3 px under the last lane (§4.7 rule 3: the tail stays in the SVG; it was the
      // last lane's bottom + 1 before the timeline had a pin).
      expect(out.H).toBe(ST.Y0 + 4 * (ST.ROW_H + ST.GAP) - ST.GAP + PIN.over)
    })
  }
  it('an instant outside the window draws no line', () => {
    expect(lay(900, { at: BIRTH - DAY, atLabel: '1980-04' }).at).toBeNull()
    expect(lay(900, { now: BIRTH - DAY }).now).toBeNull()
  })
  // U5 q1: a bar cut by the window's start kept its own left rim when it was a sliver (a Kaṇṭaka re-entry that began
  // days before the birth, 4 px wide), so it read as a passage that began at the window's edge, while wider cut bars
  // beside it were open. Every bar the window cuts is open on that side, whatever its width, as its frame.
  it('a bar the window cuts has no rim on that side, whatever its width; the others keep all four', () => {
    const sliver: SatRowIn = {
      key: 'kantaka',
      name: 'Kaṇṭaka',
      nameW: testMeasure('Kaṇṭaka', ST.NAME_PX),
      passages: [{ span: { start: BIRTH - 3 * YEAR, end: BIRTH + 0.05 * YEAR, openStart: false, openEnd: false }, raw: [{ start: BIRTH - 0.1 * YEAR, end: BIRTH + 0.05 * YEAR, phase: null, house: 7 }] }],
    }
    const out = lay(900, { rows: [...rows().slice(0, 2), sliver, rows()[3]!] })
    const s = out.rows[2]!.bars[0]!
    expect(s.w).toBeLessThan(2)
    expect(s).toMatchObject({ cutL: true, cutR: false })
    // the outline runs top, right, bottom (drawn), then the left (left out)
    expect(s.dash).toBe(`${Math.round((2 * s.w + ST.ROW_H - 1) * 1000) / 1000} ${ST.ROW_H - 1}`)
    expect(out.rows[2]!.frames[0]).toMatchObject({ cutL: true, cutR: false })
    const wide = lay(900).rows[0]!.bars[0]!
    expect(wide.w).toBeGreaterThan(2 * s.w)
    expect(wide).toMatchObject({ cutL: true, cutR: false })
    expect(wide.dash).toBe(`${Math.round((2 * wide.w + ST.ROW_H - 1) * 1000) / 1000} ${ST.ROW_H - 1}`)
    const last = lay(900).rows[2]!.bars.at(-1)!
    expect(last).toMatchObject({ cutL: false, cutR: true })
    expect(last.dash).toBe(`${Math.round(last.w * 1000) / 1000} ${ST.ROW_H - 1} ${Math.round((last.w + ST.ROW_H - 1) * 1000) / 1000} 0`)
    for (const r of lay(900).rows) for (const b of r.bars.slice(1, -1)) expect(b.cutL || b.cutR || b.dash !== null, `${r.key} bar at ${b.x}`).toBe(false)
    expect(rimDash(10, 13, true, true)).toBe('10 13')
  })
})

describe('now on the Saturn timeline, in the Daśā lanes\' grammar (U5 cohesion #6; DESIGN §4.7 rules 2, 3, 9, 11; I4)', () => {
  const c = cycle()
  const w = ledgerWindow(BIRTH)!
  const rows = (): SatRowIn[] =>
    (['sadeSati', 'ashtama', 'kantaka', 'dhaiya'] as const).map((key) => ({ key, name: key, nameW: testMeasure(key, ST.NAME_PX), passages: zonePassages(c, key, w) }))
  const yearOf = (jd: number): number => new Date((jd - 2440587.5) * 86_400_000).getUTCFullYear()
  const yearStart = (y: number): number => Date.UTC(y, 0, 1) / 86_400_000 + 2440587.5
  const lay = (o: Partial<SatTimelineIn>) => layoutSaturnTimeline({ width: 1100, start: w.start, end: w.end, rows: rows(), now: BIRTH + 30 * YEAR, nowLabel: 'now 2010-05', at: null, atLabel: '', yearStart, yearOf, yearLabel: String, measure: testMeasure, ...o })
  const lanesTop = ST.Y0
  const lanesBot = ST.Y0 + 4 * (ST.ROW_H + ST.GAP) - ST.GAP
  it('the pin: 2 px stem, 7 × 3 head, 3 px past the first lane\'s top and the last lane\'s bottom; the label over its head in the axis row', () => {
    const out = lay({})
    const n = out.now!
    expect(n.x1 - n.x0).toBe(PIN.stem)
    expect(n.d).toBe(`M${n.x - 3.5} ${lanesTop - 3}H${n.x + 3.5}L${n.x + 1} ${lanesTop}V${lanesBot + 3}H${n.x - 1}V${lanesTop}Z`)
    expect(n.label).toEqual({ x: n.x, text: 'now 2010-05', w: testMeasure('now 2010-05', ST.NOW_PX) })
    expect(out.errors).toEqual([])
  })
  it('the year labels that would meet the now label drop (their ticks kept); a tick by the head starts at the lanes\' top', () => {
    // now on the 2010 tick: its label goes, the line stays and starts at the lanes' top, clear of the head
    const t2010 = yearStart(2010)
    const out = lay({ now: t2010 })
    const tick = out.ticks.find((t) => Math.abs(t.x - (out.x0 + ((t2010 - w.start) / (w.end - w.start)) * (out.x1 - out.x0))) < 1e-6)!
    expect(tick.label).toBeNull()
    expect(tick.y1).toBe(lanesTop)
    const lab = out.now!.label
    for (const t of out.ticks.filter((q) => q.label !== null)) {
      const tw = testMeasure(t.label!, ST.LABEL_PX)
      expect(t.lx + tw <= lab.x - lab.w / 2 - ST.CLEAR || t.lx >= lab.x + lab.w / 2 + ST.CLEAR, `${t.label} clear of the now label`).toBe(true)
    }
    // the others keep theirs
    expect(out.ticks.filter((t) => t.label !== null).map((t) => t.label)).toEqual(['1990', '2000', '2020', '2030', '2040', '2050'])
    expect(out.errors).toEqual([])
  })
  it('what has run is past, the bar holding now is current (outlined inside its own pixel edges), what is to come neither', () => {
    // now inside the second Sāṛhe Sātī's peak (29.6–29.9 is a re-entry peak; 30.2–32.2 the long one)
    const out = lay({ now: BIRTH + 31 * YEAR })
    const ss = out.rows[0]!
    expect(ss.bars.map((b) => [b.phase, b.past, b.cur !== null])).toEqual([
      [1, true, false],
      [2, true, false],
      [3, true, false],
      [1, true, false],
      [2, true, false],
      [1, true, false],
      [2, false, true],
      [3, false, false],
    ])
    const cur = ss.bars[6]!
    expect(cur.cur).toEqual({ x: Math.round(cur.x) + 0.5, w: Math.round(cur.x + cur.w) - Math.round(cur.x) - 1 })
    expect(cur.label?.weight).toBe(600)
    expect(ss.bars[7]!.label?.weight).toBe(500)
    expect(ss.frames.map((f) => f.past)).toEqual([true, false])
    // the Kaṇṭaka passage running past 80 years is to come
    expect(out.rows[2]!.frames.map((f) => f.past)).toEqual([true, true, false])
    expect(out.rows.flatMap((r) => r.bars).filter((b) => b.cur).length).toBe(1)
    expect(out.errors).toEqual([])
  })
  it('a figure the stem crosses sits on a knock-out chip in its bar; none elsewhere', () => {
    // now at the middle of the Kaṇṭaka 7th (19.6–22 years): the stem runs through its "7"
    const out = lay({ now: BIRTH + 20.8 * YEAR, nowLabel: 'now 2001-02' })
    const seven = out.rows[2]!.bars.find((b) => b.house === 7 && b.x < out.now!.x && b.x + b.w > out.now!.x)!
    expect(seven.label!.chip).not.toBeNull()
    const [a, , b] = seven.label!.chip!
    expect(a).toBeLessThanOrEqual(out.now!.x0 - 1)
    expect(b).toBeGreaterThanOrEqual(out.now!.x1 + 1)
    expect(out.rows.flatMap((r) => r.bars).filter((q) => q.label?.chip).length).toBe(1)
    expect(out.errors).toEqual([])
  })
  it('the transit instant off now: a dashed line broken round the figures it crosses, its date in the axis row; at the pin, none', () => {
    const t = BIRTH + 20.8 * YEAR
    const out = lay({ at: t, atLabel: '2001-02' })
    const a = out.at!
    expect(a.x).toBe(Math.round(out.x0 + ((t - w.start) / (w.end - w.start)) * (out.x1 - out.x0)) + 0.5)
    expect(a.label?.text).toBe('2001-02')
    // a figure on that x (Kaṇṭaka's 7th): the line stops 1 px short of the figure's box and resumes 1 px past it
    const box = out.rows[2]!.bars.find((b) => b.house === 7 && b.x < a.x && b.x + b.w > a.x)!.label!.box
    expect(a.pieces).toContainEqual([lanesTop - 3, box[1] - 1])
    expect(a.pieces.at(-1)![1]).toBe(lanesBot)
    for (const [y0, y1] of a.pieces) expect(y1 <= box[1] - 1 || y0 >= box[3] + 1).toBe(true)
    expect(out.errors).toEqual([])
    // within the head's half-width + 2 px of the pin, the pin marks the same time
    expect(lay({ at: BIRTH + 30 * YEAR + 20 * DAY, atLabel: '2010-05' }).at).toBeNull()
  })
  it('an instant label that would meet the now label drops; the line stays', () => {
    const out = lay({ at: BIRTH + 31.2 * YEAR, atLabel: '2011-07' })
    expect(out.at).not.toBeNull()
    expect(out.at!.label).toBeNull()
    expect(out.errors).toEqual([])
  })
  it('a passage\'s status: past once its last exit is at or before now, running inside its span (retrograde gaps too), else to come', () => {
    const m = c.sadeSati.merged[1]!
    expect(passageStatus(m, m.start - DAY)).toBe('future')
    expect(passageStatus(m, m.start)).toBe('running')
    expect(passageStatus(m, BIRTH + 30 * YEAR)).toBe('running') // 29.9–30.2: Saturn back in the 12th, the passage runs on
    expect(passageStatus(m, m.end)).toBe('past')
  })
})

// plan-final S5 (U5 converge-2): the Transit view's ledger table: a two-year window from the transit instant's UT day,
// a short ledger by the host's count, and the rows a selection of the ledger's events, in its order (D24).
describe('the transit ledger table (plan-final S5)', () => {
  // The requirement updated (U5 f2 #9: the window began at 00:00 UT of the instant's UT date, so at 03:00 IST it began
  // on the day before the date the view shows): two Julian years from 00:00 of the transit date on the display clock.
  it('two Julian years from 00:00 of the transit date on the display clock, never a long ledger, cut at the ephemeris end', () => {
    const utc: ZoneSpec = { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }
    const w = eventWindow(dayStartJd(BIRTH + 0.73, utc))!
    expect(w.start).toBe(BIRTH)
    expect(w.end - w.start).toBe(EVENT_YEARS * YEAR)
    expect(isLongLedger(w)).toBe(false)
    expect(eventWindow(JD_UT_MAX - 10)!.end).toBe(JD_UT_MAX)
    expect(eventWindow(JD_UT_MAX + 1)).toBeNull()
  })
  it('the transit date on the display clock: 03:00 IST on 9 December 2026 is that date from 00:00 IST, 18:30 UT the day before', () => {
    const ist: ZoneSpec = { kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' }
    const at = msToJd(Date.UTC(2026, 11, 8, 21, 30)) // 2026-12-09 03:00 IST
    const start = dayStartJd(at, ist)
    expect(jdToMs(start)).toBe(Date.UTC(2026, 11, 8, 18, 30))
    // The UT day it began on before: 00:00 UT on the 8th, 05:30 IST on the 8th.
    expect(jdToMs(Math.floor(at - 0.5) + 0.5)).toBe(Date.UTC(2026, 11, 8))
    // A fixed offset and a zone whose clock skips midnight (America/Santiago, 2026-09-06 00:00 → 01:00): the first
    // instant of the date.
    expect(jdToMs(dayStartJd(at, { kind: 'fixed', offsetMinutes: 330, label: '+05:30' }))).toBe(Date.UTC(2026, 11, 8, 18, 30))
    const scl: ZoneSpec = { kind: 'iana', zone: 'America/Santiago', label: 'America/Santiago' }
    expect(jdToMs(dayStartJd(msToJd(Date.UTC(2026, 8, 6, 15)), scl))).toBe(Date.UTC(2026, 8, 6, 4))
  })
  // U5 f2 #8: the words after a crossing come from the ledger's `contrary` (against the graha's mean direction), not its
  // `motion`: every crossing of Rāhu and Ketu is backward in the zodiac, their own mean motion.
  it('a crossing against the mean direction: the Sun to Saturn moving back, Rāhu and Ketu moving forward; none otherwise', () => {
    expect(contraryWords({ body: 'Sa', contrary: true })).toBe('moving back')
    expect(contraryWords({ body: 'Me', contrary: false })).toBeNull()
    // A node's crossing backward (its mean motion) says nothing; forward (contrary) says so.
    expect(contraryWords({ body: 'Ra', contrary: false })).toBeNull()
    expect(contraryWords({ body: 'Ke', contrary: true })).toBe('moving forward')
    const ev = [
      { kind: 'sign', body: 'Ra', jdUt: 1, from: 11, to: 10, motion: 'retrograde', contrary: false },
      { kind: 'sign', body: 'Ra', jdUt: 2, from: 10, to: 11, motion: 'direct', contrary: true },
    ] as const
    expect(ev.map((e) => contraryWords(e))).toEqual([null, 'moving forward'])
  })
  it('the rows: every graha, all but the Moon, or one; every kind or one; in the ledger order; kinds in words', () => {
    const ev = [
      { kind: 'nakshatra', body: 'Mo', jdUt: 1, from: 3, to: 4, motion: 'direct', contrary: false },
      { kind: 'station', body: 'Me', jdUt: 2, station: 'retrograde', lon: 70.5 },
      { kind: 'sign', body: 'Me', jdUt: 3, from: 2, to: 1, motion: 'retrograde', contrary: true },
      { kind: 'sign', body: 'Mo', jdUt: 4, from: 4, to: 5, motion: 'direct', contrary: false },
    ] as unknown as Parameters<typeof eventRows>[0]
    expect(eventRows(ev, 'all', 'all').map((e) => e.jdUt)).toEqual([1, 2, 3, 4])
    expect(eventRows(ev, 'noMoon', 'all').map((e) => e.jdUt)).toEqual([2, 3])
    expect(eventRows(ev, 'Mo', 'all').map((e) => e.jdUt)).toEqual([1, 4])
    expect(eventRows(ev, 'all', 'sign').map((e) => e.jdUt)).toEqual([3, 4])
    expect(eventRows(ev, 'noMoon', 'station').map((e) => e.jdUt)).toEqual([2])
    expect(Object.values(EVENT_KIND_WORDS)).toEqual(['sign', 'nakṣatra', 'station'])
  })
})

describe('the zones’ names (DESIGN I8; SCOPE C79)', () => {
  it('each Latin form spells its Devanagari: साढ़े is Sāṛhe (ढ़ is ṛh, ISO 15919), never Sāḍe, which drops the flap and the aspiration', () => {
    expect(ZONES.map((z) => [z.key, z.iast, z.deva])).toEqual([
      ['sadeSati', 'Sāṛhe Sātī', 'साढ़े साती'],
      ['ashtama', 'Aṣṭama', 'अष्टम'],
      ['kantaka', 'Kaṇṭaka', 'कण्टक'],
      ['dhaiya', 'Ḍhaiyā', 'ढैया'],
    ])
  })
})
