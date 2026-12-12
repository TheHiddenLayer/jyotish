/**
 * BT6, the trial chart (docs/spec/redesign/IC.md §10, §12): the chart at the recorded instant plus Δ milliseconds,
 * with every other input as recorded.
 *
 * 1. test/fixtures/bt6-flips.json is the engine's: each flip is a change of its case's sensitivity at U = 3600 s.
 * 2. The fixture's 60 trial cases (Δ = atMs − 1, atMs, atMs + 1) through the dump runner read `from`, `to`, `to`.
 * 3. The same cases through §10 (`computeChartForInstant` with `trialOffsetMs`) read the same facts, and the trial
 *    chart equals the shifted instant chart except `input`, `time`, `meta` and `strength` (within 1e-9: jdTt′ rounds
 *    differently on the two paths). No trial instant lies within one second after local midnight.
 * 4. Clock-mode inputs through `computeChart`: T-EQ at every listed change, identity at Δ = 0, `time` (R′), the meta
 *    echo, the input, `sensitivity` null, and the civil date across local midnight (the birthplace clock's reading,
 *    computed here with luxon, independently of the engine's clock). Under calendar-year daśās (the daśā calendar
 *    zone of §10.3), on the reference chart and the London chart: identity at Δ = 0, and at Δ = ±1 h the daśās of the
 *    chart entered at the shifted wall time.
 * 5. Validation: a non-integer Δ, |Δ| > 21 600 000, no `sensitivity: false` and an unknown birth time are
 *    INVALID_INPUT, both from the validator and from the engine.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, DashaSystem, SensitivityFactKind, VargaKey } from '@shared/types'
import { TRIAL_OFFSET_MAX_MS } from '@shared/types'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings, type InstantCase } from '@engine/index'
import { withEphemerisMemo, withUserDeltaT } from '@engine/ephemeris'
import { jdAtMs } from '@engine/sensitivity'
import * as V from '../../src/main/validate'
import { caseTrialOffset, dumpCases, EPHE_DIR, type DumpEntry } from '../integration/dump-runner'

initEphemeris(EPHE_DIR)

interface Flip {
  case: InstantCase & { delta_t: number }
  fact: SensitivityFactKind
  varga: VargaKey | null
  atMs: number
  from: number
  to: number
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/bt6-flips.json'), 'utf8')) as { $comment: string; flips: Flip[] }
const FLIPS = FIXTURE.flips
const U3600 = mergeCalcSettings({ core: { birthTimeUncertaintySec: 3600 } }, DEFAULT_CALC_SETTINGS)
const D = [-1, 0, 1] as const
const label = (f: Flip): string => `${f.case.id} ${f.fact}${f.varga === null ? '' : ` ${f.varga}`} at ${f.atMs} ms`

/** A fact of astro-core §1.4.1 read from a chart. */
function chartFact(c: ChartResult, fact: SensitivityFactKind, varga: VargaKey | null): number | null {
  switch (fact) {
    case 'lagna': {
      const p = varga === null ? undefined : c.vargas.charts[varga]?.positions.As
      if (p === undefined) throw new Error(`no ${String(varga)} Lagna in the chart`)
      return p.sign
    }
    case 'moonSign':
      return c.bodies.Mo.sign
    case 'moonNakshatra':
      return c.bodies.Mo.nakshatra.index
    case 'moonPada':
      return 4 * c.bodies.Mo.nakshatra.index + c.bodies.Mo.nakshatra.pada - 1
    case 'vara':
      return c.panchanga.vara === null ? null : c.panchanga.vara.index
  }
}

/** The same fact read from a dump entry (IC §12 "Reading a fact from a dump entry"). */
function dumpFact(e: DumpEntry, fact: SensitivityFactKind, varga: VargaKey | null): number | null {
  if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
  const moon = e.nakshatra['Mo']
  if (moon === undefined) throw new Error(`${e.id}: no Moon nakṣatra`)
  switch (fact) {
    case 'lagna':
      return e.vargas[String(varga)]?.['As'] ?? null
    case 'moonSign':
      return e.vargas['D1']?.['Mo'] ?? null
    case 'moonNakshatra':
      return moon.index
    case 'moonPada':
      return 4 * moon.index + moon.pada - 1
    case 'vara':
      return e.panchanga.vara
  }
}

/** The dump path's chart of a case (its ΔT fixed, as dump-runner does), with `opts`. */
function instantChart(c: Flip['case'], settings: CalcSettings, opts: Parameters<typeof computeChartForInstant>[3] = {}): ChartResult {
  return withUserDeltaT(c.delta_t, () => withEphemerisMemo(() => computeChartForInstant(c, settings, () => c.delta_t * 86400, opts)))
}

/** Numbers within `tol`, everything else equal (key order included). */
function expectClose(a: unknown, b: unknown, tol: number, path: string): void {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Object.is(a, b)) return
    expect(Number.isFinite(a) && Number.isFinite(b), `${path}: ${a} vs ${b}`).toBe(true)
    expect(Math.abs(a - b), path).toBeLessThanOrEqual(tol)
    return
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    expect(a.length, path).toBe(b.length)
    a.forEach((x, i) => expectClose(x, b[i], tol, `${path}[${i}]`))
    return
  }
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null && !Array.isArray(a) && !Array.isArray(b)) {
    expect(Object.keys(a), path).toEqual(Object.keys(b))
    for (const k of Object.keys(a)) expectClose((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], tol, `${path}.${k}`)
    return
  }
  expect(a, path).toStrictEqual(b)
}

describe('the BT6 fixture (IC §12)', () => {
  it('holds 20 flips, at most one per case, by the quotas, none followed by a change 1 ms later', () => {
    expect(FIXTURE.$comment).toBe('IC §12: 20 sensitivity changes of gen_cases.py 500 --seed 4242 cases at U = 3600 s')
    expect(FLIPS).toHaveLength(20)
    expect(new Set(FLIPS.map((f) => f.case.id)).size).toBe(20)
    const kinds: Record<string, number> = {}
    for (const f of FLIPS) {
      const k = f.fact === 'lagna' ? `lagna ${f.varga}` : f.fact
      kinds[k] = (kinds[k] ?? 0) + 1
      if (f.fact !== 'lagna') expect(f.varga, label(f)).toBeNull()
    }
    expect(kinds).toEqual({ 'lagna D1': 4, 'lagna D9': 4, moonSign: 3, moonNakshatra: 3, moonPada: 3, vara: 3 })
  })

  it.each(FLIPS.map((f) => [label(f), f] as const))('%s is a change of the case at U = 3600 s', (_, f) => {
    const chart = instantChart(f.case, U3600)
    const fact = chart.sensitivity?.facts.find((x) => x.fact === f.fact && x.varga === f.varga)
    if (fact === undefined || fact.changes === null) throw new Error(`${label(f)}: the fact lists no changes`)
    const i = fact.changes.findIndex((c) => c.atMs === f.atMs)
    expect(i, label(f)).toBeGreaterThanOrEqual(0)
    expect([fact.changes[i]?.from, fact.changes[i]?.to]).toEqual([f.from, f.to])
    expect(fact.changes[i + 1]?.atMs, 'the next change is not 1 ms later').not.toBe(f.atMs + 1)
  })
})

describe('the fixture through the dump runner and through §10 (IC §12 items 2 and 3)', () => {
  it.each(FLIPS.map((f) => [label(f), f] as const))('%s: from, to, to', (_, f) => {
    const expected = [f.from, f.to, f.to]
    // item 2: the dump runner's trial cases
    const entries = dumpCases(D.map((d) => ({ ...f.case, id: `${f.case.id}@${f.atMs + d}`, dump_settings: { trial_offset_ms: f.atMs + d } })))
    expect(entries.map((e) => e.id)).toEqual(D.map((d) => `${f.case.id}@${f.atMs + d}`))
    expect(entries.map((e) => dumpFact(e, f.fact, f.varga))).toEqual(expected)
    // item 3: §10 on the case's synthetic input and resolution, against the shifted instant chart
    const got: (number | null)[] = []
    for (const d of D) {
      const offset = f.atMs + d
      const trial = instantChart(f.case, DEFAULT_CALC_SETTINGS, { sensitivity: false, trialOffsetMs: offset })
      const shifted = instantChart({ ...f.case, jd_ut: jdAtMs(f.case.jd_ut, offset) }, DEFAULT_CALC_SETTINGS, { sensitivity: false })
      got.push(chartFact(trial, f.fact, f.varga))
      for (const k of Object.keys(shifted) as (keyof ChartResult)[]) {
        if (k === 'input' || k === 'time' || k === 'meta' || k === 'strength') continue
        expect(trial[k], `${label(f)} Δ ${offset}: ${k}`).toStrictEqual(shifted[k])
      }
      expect(Object.keys(trial)).toEqual(Object.keys(shifted))
      expectClose(trial.strength, shifted.strength, 1e-9, `${label(f)} Δ ${offset}: strength`)
      expect(trial.time.jdUt).toBe(shifted.time.jdUt)
      expect(trial.meta.trialOffsetMs).toBe(offset)
      // the only place the two paths' civil weekday could differ (IC §11): within 1 s after local midnight
      const wall = (shifted.time.jdUt - 2440587.5) * 86_400_000 + f.case.tz_offset_hours * 3_600_000
      expect((((wall % 86_400_000) + 86_400_000) % 86_400_000) >= 1000, `${label(f)} Δ ${offset}: 1 s after midnight`).toBe(true)
    }
    expect(got).toEqual(expected)
  })
})

describe('the dump runner option dump_settings.trial_offset_ms (IC §11)', () => {
  it('accepts an integer within ±21 600 000 (−0 read as 0) and refuses anything else', () => {
    expect(caseTrialOffset({})).toBeNull()
    expect(caseTrialOffset({ dump_settings: { calc: {} } })).toBeNull()
    expect(caseTrialOffset({ dump_settings: { trial_offset_ms: TRIAL_OFFSET_MAX_MS } })).toBe(TRIAL_OFFSET_MAX_MS)
    expect(caseTrialOffset({ dump_settings: { trial_offset_ms: -TRIAL_OFFSET_MAX_MS } })).toBe(-TRIAL_OFFSET_MAX_MS)
    expect(Object.is(caseTrialOffset({ dump_settings: { trial_offset_ms: -0 } }), 0)).toBe(true)
    for (const bad of [true, 1.5, '1', TRIAL_OFFSET_MAX_MS + 1, -TRIAL_OFFSET_MAX_MS - 1, Number.NaN, null]) {
      expect(() => caseTrialOffset({ dump_settings: { trial_offset_ms: bad } }), String(bad)).toThrow(/trial_offset_ms/)
    }
  })

  it('a bad option makes the case an error entry; Δ = 0 dumps the plain case', () => {
    const c = (FLIPS[0] as Flip).case
    const [bad, zero, plain] = dumpCases([
      { ...c, id: 'bad', dump_settings: { trial_offset_ms: 1.5 } },
      { ...c, id: 'zero', dump_settings: { trial_offset_ms: 0 } },
      { ...c, id: 'zero' },
    ]) as [DumpEntry, DumpEntry, DumpEntry]
    expect('error' in bad && bad.error).toMatch(/trial_offset_ms/)
    expect(zero).toStrictEqual(plain)
  })
})

// ---------------------------------------------------------------------------------------------------
// Clock-mode inputs through computeChart (IC §12 item 4)
// ---------------------------------------------------------------------------------------------------

const CHENNAI = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
const APIA = { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' }
const at = (year: number, month: number, day: number, hour: number, minute: number): ChartInput['dateTime'] => ({ year, month, day, hour, minute, second: 0 })
/** The reference chart, CHART1 (IC §16): Chennai, 1987-08-23 04:52, zone time. */
const REFERENCE = (JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as { reference: { input: ChartInput } }).reference.input

/**
 * `midnight`: whether the birthplace clock passes local midnight within ±6 h of the birth. `calendarYear`: whether the
 * input also runs under calendar-year daśās.
 */
const CLOCK_INPUTS: { id: string; input: ChartInput; midnight: boolean; calendarYear?: true }[] = [
  { id: 'reference, CHART1 (zone)', input: REFERENCE, midnight: true, calendarYear: true },
  // the e2e natal chart (test/e2e/steps/new-chart.mjs): 06:45, so ±6 h runs from 00:45 to 12:45
  { id: 'e2e natal (zone)', input: { name: 'e2e natal', dateTime: at(1980, 3, 15, 6, 45), place: CHENNAI, timeMode: 'zone' }, midnight: false },
  // 20 minutes before the clocks went from GMT to BST (1990-03-25 01:00 GMT)
  {
    id: 'Europe/London before a DST change',
    input: { name: 'dst', dateTime: at(1990, 3, 25, 0, 40), place: { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London' }, timeMode: 'zone' },
    midnight: true,
    calendarYear: true,
  },
  {
    id: 'LMT',
    input: { name: 'lmt', dateTime: at(1900, 1, 1, 23, 30), place: { name: 'Varanasi', lat: 25.3176, lon: 82.9739, elevation: 80, tz: 'Asia/Kolkata' }, timeMode: 'lmt' },
    midnight: true,
  },
  {
    id: 'iṣṭakāla',
    input: { name: 'ik', dateTime: at(1980, 3, 15, 12, 0), place: CHENNAI, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1980, month: 3, day: 15 }, ghati: 45, vighati: 0 } },
    midnight: true,
  },
  // E4c-C1 and E4c-C2 (test/fixtures/external/E4c.json): the clock skipped Friday 2011-12-30
  { id: 'Pacific/Apia (zone)', input: { name: 'apia', dateTime: at(2011, 12, 31, 3, 0), place: APIA, timeMode: 'zone' }, midnight: true },
  {
    id: 'Pacific/Apia (iṣṭakāla of 2011-12-29)',
    input: { name: 'apia-ik', dateTime: at(2011, 12, 29, 12, 0), place: APIA, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 2011, month: 12, day: 29 }, ghati: 50, vighati: 0 } },
    midnight: true,
  },
]

/** The birthplace clock's weekday (0 = Sunday) at `utcMs`: the zone's reading, or the recorded offset for LMT. */
function clockWeekday(rec: ChartResult, utcMs: number): number {
  const dt = rec.input.timeMode === 'lmt' ? DateTime.fromMillis(utcMs + (rec.time.offsetMinutes ?? 0) * 60_000, { zone: 'UTC' }) : DateTime.fromMillis(utcMs, { zone: rec.input.place.tz })
  return dt.weekday % 7
}

describe.each(CLOCK_INPUTS)('$id (IC §12 item 4)', ({ input, midnight }) => {
  const trial = (s: CalcSettings, offset: number): ChartResult => computeChart(input, s, { sensitivity: false, trialOffsetMs: offset })

  it.each([3600, 21600])('T-EQ at every listed change of the recorded sensitivity (U = %i s)', (u) => {
    const s = mergeCalcSettings({ core: { birthTimeUncertaintySec: u } }, DEFAULT_CALC_SETTINGS)
    const rec = computeChart(input, s)
    if (rec.sensitivity === null || rec.sensitivity === undefined) throw new Error('no sensitivity')
    const byOffset = new Map<number, ChartResult>()
    const chartAt = (offset: number): ChartResult => {
      let c = byOffset.get(offset)
      if (c === undefined) {
        c = trial(s, offset)
        byOffset.set(offset, c)
      }
      return c
    }
    let changes = 0
    for (const f of rec.sensitivity.facts) {
      for (const ch of f.changes ?? []) {
        if (Math.abs(ch.atMs) > TRIAL_OFFSET_MAX_MS || Math.abs(ch.atMs - 1) > TRIAL_OFFSET_MAX_MS) continue
        const what = `${f.fact}${f.varga === null ? '' : ` ${f.varga}`} at ${ch.atMs} ms`
        expect(chartFact(chartAt(ch.atMs - 1), f.fact, f.varga), `${what}: from`).toBe(ch.from)
        expect(chartFact(chartAt(ch.atMs), f.fact, f.varga), `${what}: to`).toBe(ch.to)
        changes++
      }
    }
    expect(changes).toBeGreaterThan(0)
  })

  it('identity at Δ = 0 (also −0): the sensitivity-free chart plus meta.trialOffsetMs = 0', () => {
    const plain = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const expected = { ...plain, meta: { ...plain.meta, trialOffsetMs: 0 } }
    expect(trial(DEFAULT_CALC_SETTINGS, 0)).toStrictEqual(expected)
    const negZero = trial(DEFAULT_CALC_SETTINGS, -0)
    expect(negZero).toStrictEqual(expected)
    expect(Object.is(negZero.meta.trialOffsetMs, 0)).toBe(true)
  })

  it('R′ moves jdUt, jdTt and utcIso only; the meta echoes Δ; input recorded; sensitivity null', () => {
    const rec = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    for (const offset of [-TRIAL_OFFSET_MAX_MS, -3_600_001, -1, 1, 1_234_567, TRIAL_OFFSET_MAX_MS]) {
      const t = trial(DEFAULT_CALC_SETTINGS, offset)
      expect(t.time.jdUt).toBe(rec.time.jdUt + offset / 86_400_000)
      expect(t.time.jdTt).toBe(rec.time.jdTt + offset / 86_400_000)
      const iso = rec.time.utcIso
      if (iso === null) throw new Error('no utcIso')
      expect(t.time.utcIso).toBe(new Date(Date.parse(iso) + offset).toISOString())
      expect({ ...t.time, jdUt: 0, jdTt: 0, utcIso: '' }).toStrictEqual({ ...rec.time, jdUt: 0, jdTt: 0, utcIso: '' })
      expect(t.meta.trialOffsetMs).toBe(offset)
      expect(t.input).toStrictEqual(rec.input)
      expect(t.sensitivity).toBeNull()
      expect(t.settings).toStrictEqual(rec.settings)
    }
    expect('trialOffsetMs' in rec.meta).toBe(false)
  })

  it('the civil date across local midnight is the birthplace clock’s', () => {
    const rec = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const iso = rec.time.utcIso
    if (iso === null) throw new Error('no utcIso')
    const u0 = Date.parse(iso)
    // every instant within ±6 h where the birthplace clock's weekday changes, probed one second on either side
    let crossed = 0
    for (let k = -TRIAL_OFFSET_MAX_MS + 60_000; k <= TRIAL_OFFSET_MAX_MS - 60_000; k += 60_000) {
      if (clockWeekday(rec, u0 + k - 60_000) === clockWeekday(rec, u0 + k)) continue
      let lo = k - 60_000
      let hi = k
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        if (clockWeekday(rec, u0 + mid) === clockWeekday(rec, u0 + hi)) hi = mid
        else lo = mid
      }
      for (const offset of [hi - 1000, hi + 1000]) {
        const v = trial(DEFAULT_CALC_SETTINGS, offset).panchanga.vara
        if (v === null) throw new Error('no vāra')
        expect(v.civilWeekday, `Δ ${offset}`).toBe(clockWeekday(rec, u0 + offset))
        expect(v.differsFromCivil, `Δ ${offset}`).toBe(v.index !== v.civilWeekday)
      }
      crossed++
    }
    if (midnight) expect(crossed).toBeGreaterThan(0)
    else expect(crossed).toBe(0)
  })
})

// The daśā calendar zone (IC §10.3) is read only under yearLength 'calendarYear': the trial keeps the recorded zone and
// moves the birth's UTC millisecond (`birthUtcMs`, dashas §1.2.2: the UTC instant whose wall reading is the entered
// wall time) by Δ.
const CALENDAR_YEAR = mergeCalcSettings({ dasha: { dasha: { yearLength: 'calendarYear' } } }, DEFAULT_CALC_SETTINGS)
const DASHA_SYSTEMS: readonly DashaSystem[] = ['vimshottari', 'yogini', 'ashtottari', 'chara']

describe.each(CLOCK_INPUTS.filter((c) => c.calendarYear === true))('$id under calendar-year daśās (IC §10.3, §12 item 4)', ({ input }) => {
  const rec = computeChart(input, CALENDAR_YEAR, { sensitivity: false })

  it('identity at Δ = 0', () => {
    expect(computeChart(input, CALENDAR_YEAR, { sensitivity: false, trialOffsetMs: 0 })).toStrictEqual({ ...rec, meta: { ...rec.meta, trialOffsetMs: 0 } })
  })

  it.each([-3_600_000, 3_600_000])('Δ = %i ms: the daśās of the chart entered at the shifted wall time', (offset) => {
    const iso = rec.time.utcIso
    if (iso === null) throw new Error('no utcIso')
    const u = Date.parse(iso) + offset
    const wall = DateTime.fromMillis(u, { zone: input.place.tz })
    expect(wall.millisecond, 'a whole second').toBe(0)
    const entered: ChartInput = { ...input, dateTime: { year: wall.year, month: wall.month, day: wall.day, hour: wall.hour, minute: wall.minute, second: wall.second } }
    const shifted = computeChart(entered, CALENDAR_YEAR, { sensitivity: false })
    expect(shifted.time.utcIso, 'the same instant').toBe(new Date(u).toISOString())
    const trial = computeChart(input, CALENDAR_YEAR, { sensitivity: false, trialOffsetMs: offset })
    expect(trial.settings.dasha.dasha.yearLength).toBe('calendarYear')
    // §10.3 exactly: each tree's calendar zone is the recorded zone with the birth's UTC millisecond (`birthUtcMs`) moved
    // by Δ, which is the entered chart's own zone. So every Chara mahādaśā end, a whole-year anniversary of the birth on
    // that clock, is the same JD bit for bit.
    for (const system of DASHA_SYSTEMS) {
      const zone = trial.dashas[system].calendarZone
      expect(zone?.birthUtcMs, system).toBe(u)
      expect(zone, system).toStrictEqual(shifted.dashas[system].calendarZone)
    }
    expect(trial.dashas.chara.periods.map((p) => p.endJdUt)).toStrictEqual(shifted.dashas.chara.periods.map((p) => p.endJdUt))
    // The rest within 2 s. The trial holds ΔT at the recorded value and sets jdUt′ = jdUt + Δ / 86 400 000 (§10.2), so
    // its instant differs from the entered chart's by a few ulps of the JD and by ΔT's drift over Δ (about 1e-9 d each).
    // A Moon-seeded daśā multiplies that by up to about 9 000 in its boundaries (the Moon crosses a nakṣatra in 0.87 to
    // 1.13 days, and a first lord rules up to 21 years): about 2e-5 d.
    expectClose(trial.dashas, shifted.dashas, 2 / 86_400, 'dashas')
  })
})

// ---------------------------------------------------------------------------------------------------
// Validation (IC §12 item 5)
// ---------------------------------------------------------------------------------------------------

describe('trialOffsetMs validation (IC §10.1)', () => {
  const input = (CLOCK_INPUTS[0] as { input: ChartInput }).input
  const unknownTime: ChartInput = { ...input, timeKnown: false }
  const bad: { what: string; input: ChartInput; opts: Record<string, unknown> }[] = [
    { what: 'a non-integer Δ', input, opts: { sensitivity: false, trialOffsetMs: 1.5 } },
    { what: 'NaN', input, opts: { sensitivity: false, trialOffsetMs: Number.NaN } },
    { what: '|Δ| > 21 600 000', input, opts: { sensitivity: false, trialOffsetMs: TRIAL_OFFSET_MAX_MS + 1 } },
    { what: 'Δ < −21 600 000', input, opts: { sensitivity: false, trialOffsetMs: -TRIAL_OFFSET_MAX_MS - 1 } },
    { what: 'no sensitivity', input, opts: { trialOffsetMs: 1 } },
    { what: 'sensitivity: true', input, opts: { sensitivity: true, trialOffsetMs: 1 } },
    { what: 'an unknown birth time', input: unknownTime, opts: { sensitivity: false, trialOffsetMs: 1 } },
  ]
  const codeOf = (f: () => unknown): string | null => {
    try {
      f()
      return null
    } catch (e) {
      return (e as { code?: string }).code ?? 'no code'
    }
  }

  it.each(bad)('$what is INVALID_INPUT from the validator, at request.opts.trialOffsetMs', ({ input: i, opts }) => {
    const req = { input: i, settings: DEFAULT_CALC_SETTINGS, opts }
    expect(codeOf(() => V.computeChartRequest(req))).toBe('INVALID_INPUT')
    expect(() => V.computeChartRequest(req)).toThrow(/request\.opts\.trialOffsetMs/)
  })

  it.each(bad)('$what is INVALID_INPUT from the engine', ({ input: i, opts }) => {
    expect(codeOf(() => computeChart(i, DEFAULT_CALC_SETTINGS, opts))).toBe('INVALID_INPUT')
  })

  it('the validator keeps a valid Δ (−0 as 0) and drops nothing else of the request', () => {
    const ok = (opts: Record<string, unknown>): unknown => V.computeChartRequest({ input, settings: DEFAULT_CALC_SETTINGS, opts }).opts
    expect(ok({ sensitivity: false, trialOffsetMs: TRIAL_OFFSET_MAX_MS })).toEqual({ sensitivity: false, trialOffsetMs: TRIAL_OFFSET_MAX_MS })
    expect(ok({ sensitivity: false, trialOffsetMs: -TRIAL_OFFSET_MAX_MS })).toEqual({ sensitivity: false, trialOffsetMs: -TRIAL_OFFSET_MAX_MS })
    const zero = ok({ sensitivity: false, trialOffsetMs: -0 }) as { trialOffsetMs: number }
    expect(Object.is(zero.trialOffsetMs, 0)).toBe(true)
    expect(ok({ sensitivity: false })).toEqual({ sensitivity: false })
  })
})
