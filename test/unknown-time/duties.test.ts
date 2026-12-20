/**
 * The duties of chart.ts for every chart and the unknown-time rules without external vectors
 * (docs/spec/unknown-time.md UT-1, UT-3, UT-10, UT-11, UT-12; UT-13 T6, T7, T9, T10).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, ChartWarning } from '@shared/types'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, resolveChartTime, sweDeltaTSeconds } from '@engine/index'
import { dedupeWarnings } from '@engine/chart'
import { DUMP_VARGAS } from '@engine/dump'
import { CORE_DUMP_VARGAS, unknownExtDump } from '@engine/dumpExt/unknownTime'
import { SENSITIVITY_WARNING_SOURCE } from '@engine/sensitivity'
import { TimeError, utcMsOfJdUt } from '@engine/time/civil'
import { formatUtcOffset, unknownDay, unknownTimeAlternatives } from '@engine/unknownTime'
import { S } from './helpers'

const DELHI = { name: 'New Delhi', lat: 28.63576, lon: 77.22445, elevation: 0, tz: 'Asia/Kolkata' }
const TROMSO = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }

function input(place: ChartInput['place'], date: [number, number, number], time: [number, number, number] = [12, 0, 0]): ChartInput {
  return {
    name: place.name ?? 'x',
    dateTime: { year: date[0], month: date[1], day: date[2], hour: time[0], minute: time[1], second: time[2] },
    place,
    timeMode: 'zone',
  }
}
const unknown = (i: ChartInput): ChartInput => ({ ...i, timeKnown: false })

function thrown(f: () => unknown): TimeError {
  try {
    f()
  } catch (e) {
    if (e instanceof TimeError) return e
    throw e
  }
  throw new Error('expected a TimeError')
}

function canon(w: ChartWarning): string {
  const sorted = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sorted)
    if (v !== null && typeof v === 'object') {
      const o: Record<string, unknown> = {}
      for (const k of Object.keys(v).sort()) o[k] = sorted((v as Record<string, unknown>)[k])
      return o
    }
    return v
  }
  const c: Record<string, unknown> = { code: w.code, severity: w.severity, message: w.message, source: w.source }
  if (w.data !== undefined) c['data'] = w.data
  return JSON.stringify(sorted(c))
}

// ---------------------------------------------------------------------------------------------------
// UT-1 input and T9 errors
// ---------------------------------------------------------------------------------------------------

describe('UT-1 input; T9 errors', () => {
  const s = S()
  it('timeKnown that is not a boolean is refused by computeChart and resolveTime (UT-1)', () => {
    for (const v of ['no', 0, null, 'false', {}]) {
      const i = { ...input(DELHI, [2026, 12, 25]), timeKnown: v } as unknown as ChartInput
      for (const f of [() => computeChart(i, s), () => resolveChartTime(i, s)]) {
        const e = thrown(f)
        expect(e.code).toBe('INVALID_INPUT')
        expect(e.message).toBe(`input.timeKnown must be true, false or absent (got ${JSON.stringify(v)})`)
      }
    }
  })

  it('timeKnown false with timeMode ishtakala: the astro-core IK-7 step 6 refusal (one source of the rule)', () => {
    const i: ChartInput = {
      ...input(DELHI, [2026, 12, 25]),
      timeMode: 'ishtakala',
      timeKnown: false,
      ishtakala: { vedicDayDate: { year: 2026, month: 12, day: 25 }, ghati: 10, vighati: 0 },
    }
    for (const f of [() => computeChart(i, s), () => resolveChartTime(i, s)]) {
      const e = thrown(f)
      expect(e.code).toBe('INVALID_INPUT')
      expect(e.message).toBe('an iṣṭakāla is a known birth time (timeKnown: false cannot be used with timeMode "ishtakala")')
    }
  })

  it('the stored clock fields are validated, then ignored (UT-1)', () => {
    const a = computeChart(unknown(input(DELHI, [2026, 12, 25], [12, 0, 0])), s)
    const b = computeChart(unknown(input(DELHI, [2026, 12, 25], [3, 17, 59])), s)
    expect(b.time).toEqual(a.time)
    expect(b.unknownTime).toEqual(a.unknownTime)
    expect(b.indeterminate).toEqual(a.indeterminate)
    const e = thrown(() => computeChart(unknown(input(DELHI, [2026, 12, 25], [24, 0, 0])), s))
    expect(e.code).toBe('INVALID_INPUT')
    expect(thrown(() => computeChart(unknown(input(DELHI, [2026, 2, 29])), s)).code).toBe('INVALID_INPUT')
  })

  it('offsetChoice, pinnedResolution and timeAccuracyMin are ignored (UT-1)', () => {
    const base = unknown(input({ name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 0, tz: 'America/New_York' }, [2025, 11, 2], [1, 30, 0]))
    const a = computeChart(base, s)
    const pinned = computeChart(resolveTimePinnedVariant(base), s)
    expect(pinned.time).toEqual(a.time)
    expect(pinned.unknownTime).toEqual(a.unknownTime)
  })
})

/** The input with an offset choice, a pinned resolution and an accuracy, none of which an unknown time reads. */
function resolveTimePinnedVariant(i: ChartInput): ChartInput {
  return {
    ...i,
    offsetChoice: { offsetMinutes: -240 },
    pinnedResolution: { offsetMinutes: -240, offsetSource: 'iana', tzdataVersion: '2020a' },
    timeAccuracyMin: 60,
  }
}

// ---------------------------------------------------------------------------------------------------
// UT-3 / UT-2 edge cases of the clock found by the property test
// ---------------------------------------------------------------------------------------------------

describe('UT-2 / UT-3 clock edge cases', () => {
  it('a repeated date (Pacific/Apia 1892-07-04, the date line moved east of Samoa): a 48 h window, first noon', () => {
    // TZDB Pacific/Apia: LMT +12:33:04 until 1892-07-05 00:00, then LMT −11:26:56: 4 July 1892 occurred twice. Under
    // lmtPolicy zoneLmt the zone's own LMT offsets apply (birthplaceLongitude would use 4λ at the given longitude).
    const s = S({ core: { time: { lmtPolicy: 'zoneLmt' } } })
    const apia = { name: 'Apia', lat: -13.83333, lon: -171.76667, elevation: 0, tz: 'Pacific/Apia' }
    const c = computeChart(unknown(input(apia, [1892, 7, 4])), s)
    const u = c.unknownTime
    expect(u?.noonResolution).toBe('firstOfTwo')
    expect(Math.round(((u?.window.end as number) - (u?.window.start as number)) * 86400)).toBe(48 * 3600)
    const w = c.warnings.find((x) => x.code === 'TIME_UNKNOWN')
    expect(w?.message).toContain('12:00:00 occurred twice that day (UTC+12:33:04 and UTC−11:26:56); the first is used.')
    expect(w?.message).toContain('The civil day 1892-07-04 lasted 48 h 0 min at this place (clock change).')
    // the alternatives tile the longer window too
    expect(u?.moonNakshatras[0]?.start).toBe(u?.window.start)
    expect(u?.moonNakshatras[(u?.moonNakshatras.length as number) - 1]?.end).toBe(u?.window.end)
  })

  it('a gap whose new offset is not a whole second (America/Santiago 1916-07-01, birthplace mean time): the first whole-second reading', () => {
    // TZDB America/Santiago: −5:00 until 1916-07-01 00:00, then Santiago Mean Time; under lmtPolicy birthplaceLongitude
    // the mean time is 4λ = −281.1225 min, so the reading after the jump is 00:18:52.651 (truncated: 00:18:52).
    const s = S()
    const place = { name: 'Santiago', lat: -33.10906, lon: -70.28062, elevation: 0, tz: 'America/Santiago' }
    const d = unknownDay(unknown(input(place, [1916, 7, 1])), s)
    expect(d.startKind).toBe('afterGap')
    // the transition is 05:00:00Z; 00:18:53 at −4:41:07.349 is 0.349 s later
    const t = Date.UTC(1916, 6, 1, 5, 0, 0)
    const u0Ms = (d.U0 - 2440587.5) * 86400000
    expect(u0Ms - t).toBeGreaterThan(0)
    expect(u0Ms - t).toBeLessThan(1000)
    expect(d.noon.kind).toBe('single')
  })

  // UT-4.1 (fix rounds 1 and 5). TZDB Asia/Manila: LMT −15:56:08 until 1844-12-31 00:00, then +8:03:52; the
  // proclamation of 1844-08-16 made 1844-12-30 be followed by 1845-01-01. The transition is 1844-12-31T15:56:08Z
  // (zdump: "Tue Dec 31 15:56:08 1844 UT = Wed Jan  1 00:00:00 1845 LMT isdst=0 gmtoff=29032"). Under the default
  // birthplaceLongitude both offsets become 4λ (− 1440 min before the jump) and the transition instant stays (astro-core
  // §4.4 LM-4), so a sliver of 1844-12-31 remains around the jump: at the start of the date for a birthplace east of the
  // zone's mean-time meridian (120°58′ E), with no noon, refused because the date did not reach noon; at its end for one
  // west of it, where the noon resolves after the jump and the date gives a chart, as the clock read it (E4c-P25: Vigan,
  // 139 s). Under zoneLmt no instant reads the date (UT-3). <A> and <B> below: floor(J + o·60 000 + 0.5) ms at J − 1 ms
  // and J, seconds truncated, computed with Python fractions from the zdump transition and 4λ (not by this engine).
  const SKIPPED = 'The date 1844-12-31 did not occur at this place: the clocks skipped it'
  const noNoon = (a: string, b: string): string =>
    `The date 1844-12-31 did not reach noon at this place: the clocks went from ${a} straight to ${b}, so it has no working moment for an unknown birth time`
  const MANILA = { name: 'Manila', lat: 14.6042, lon: 120.9822, elevation: 0, tz: 'Asia/Manila' }
  const PHILIPPINES: [string, ChartInput['place'], string, string][] = [
    // 4λ = 483.9288 min: the clock reads 1844-12-31 00:00:00 … 00:00:03.728, then 1845-01-01 00:00:03.728
    ['Manila (3.7 s of the date)', MANILA, 'birthplaceLongitude', noNoon('1844-12-31 00:00:03', '1845-01-01 00:00:03')],
    // 4λ = 502.4512 min: the clock reads 1844-12-31 00:00 … 00:18:35.072 (18 min 35 s), then 1845-01-01 00:18:35.072
    [
      'Davao (18 min 35 s of the date)',
      { name: 'Davao', lat: 7.0731, lon: 125.6128, elevation: 0, tz: 'Asia/Manila' },
      'birthplaceLongitude',
      noNoon('1844-12-31 00:18:35', '1845-01-01 00:18:35'),
    ],
    ['Manila under zoneLmt (no instant reads the date)', MANILA, 'zoneLmt', SKIPPED],
  ]
  for (const [label, place, policy, message] of PHILIPPINES) {
    it(`a date-line change without noon: Manila 1844-12-31, ${label}, is refused (UT-3, UT-4.1, T9)`, () => {
      const s = S({ core: { time: { lmtPolicy: policy as CalcSettings['core']['time']['lmtPolicy'] } } })
      const i = unknown(input(place, [1844, 12, 31]))
      for (const f of [() => computeChart(i, s), () => resolveChartTime(i, s)]) {
        const e = thrown(f)
        expect([e.code, e.message]).toEqual(['INVALID_INPUT', message])
      }
    })
  }

  it('a sliver with a noon is kept: 1844-12-31 at 118° E under birthplaceLongitude is the 11 min 52 s after the jump', () => {
    // 4λ = 472 min: the clock reads 1844-12-30 23:48:08 at the transition, then 1844-12-31 23:48:08 (whole seconds, so
    // the first reading after the jump is at the transition), and leaves the date at 1845-01-01 00:00 = 16:08:00Z
    const d = unknownDay(unknown(input({ name: 'West', lat: 10, lon: 118, elevation: 0, tz: 'Asia/Manila' }, [1844, 12, 31])), S())
    const T = Date.UTC(1844, 11, 31, 15, 56, 8)
    expect([d.startKind, d.noon.kind, d.windowSeconds]).toEqual(['afterGap', 'afterGap', 712])
    expect(Math.abs(utcMsOfJdUt(d.U0, 'utcToJd') - T)).toBeLessThan(1)
    expect(Math.abs(utcMsOfJdUt(d.noon.jd, 'utcToJd') - T)).toBeLessThan(1)
    expect(Math.abs(utcMsOfJdUt(d.U1, 'utcToJd') - Date.UTC(1844, 11, 31, 16, 8, 0))).toBeLessThan(1)
  })

  it('the sliver is not refused on clocks without the jump: Manila 1844-12-31 in lmt and fixedOffset modes', () => {
    for (const i of [{ ...input(MANILA, [1844, 12, 31]), timeMode: 'lmt' as const }, { ...input(MANILA, [1844, 12, 31]), timeMode: 'fixedOffset' as const, fixedOffsetMinutes: 480 }]) {
      const d = unknownDay(unknown(i), S())
      expect(d.windowSeconds).toBe(86400)
      expect(d.noon.kind).toBe('single')
    }
  })

  it('Manila 1844-12-30 for a birthplace at 118° E under birthplaceLongitude ends at the jump (23 h 48 min 08 s)', () => {
    // 4λ − 1440 = −968 min before the jump: 1844-12-30 00:00 is 16:08Z, and the clock leaves the date at 15:56:08Z next day
    const d = unknownDay(unknown(input({ name: 'West', lat: 10, lon: 118, elevation: 0, tz: 'Asia/Manila' }, [1844, 12, 30])), S())
    expect(d.windowSeconds).toBe(85688)
    expect(Math.abs(utcMsOfJdUt(d.U0, 'utcToJd') - Date.UTC(1844, 11, 30, 16, 8, 0))).toBeLessThan(1)
    expect(Math.abs(utcMsOfJdUt(d.U1, 'utcToJd') - Date.UTC(1844, 11, 31, 15, 56, 8))).toBeLessThan(1)
  })

  it('Manila 1845-01-01 under birthplaceLongitude starts at the date-line jump (the transition instant of astro-core §4.4; Request E4b)', () => {
    // After the jump the clock reads 1845-01-01 00:00:03.728 (4λ = +8:03:55.728 at 15:56:08Z); the first whole-second
    // reading is 00:00:04 (UT-2 one-second step), so the day is 24 h − 4 s on the clock. Under zoneLmt it is 24 h (E15-V24).
    const d = unknownDay(unknown(input(MANILA, [1845, 1, 1])), S())
    expect(d.startKind).toBe('afterGap')
    expect(d.windowSeconds).toBe(86396)
    // 00:00:04 at +8:03:55.728 is 15:56:08.272Z, 0.272 s after the transition
    expect(Math.abs(utcMsOfJdUt(d.U0, 'utcToJd') - (Date.UTC(1844, 11, 31, 15, 56, 8) + 272))).toBeLessThan(1)
    const w = computeChart(unknown(input(MANILA, [1845, 1, 1])), S()).warnings.find((x) => x.code === 'TIME_UNKNOWN')
    expect(w?.message).toContain('The civil day 1845-01-01 lasted 23 h 59 min 56 s at this place (clock change).')
  })
})

// ---------------------------------------------------------------------------------------------------
// T6 known-time charts; UT-10.4
// ---------------------------------------------------------------------------------------------------

describe('T6 known-time charts (UT-10.4)', () => {
  const s = S()
  const known = input(DELHI, [2000, 1, 1], [17, 30, 0])
  const c = computeChart(known, s)

  it('have neither indeterminate nor unknownTime, and keep the sensitivity pass', () => {
    expect('indeterminate' in c).toBe(false)
    expect('unknownTime' in c).toBe(false)
    expect(c.sensitivity).not.toBeNull()
    expect(c.warnings.some((w) => w.code === 'TIME_UNKNOWN')).toBe(false)
  })

  it('timeKnown: true is the same chart as an absent timeKnown', () => {
    const t = computeChart({ ...known, timeKnown: true }, s)
    const strip = (x: ChartResult): unknown => JSON.parse(JSON.stringify({ ...x, input: undefined }))
    expect(strip(t)).toEqual(strip(c))
  })

  it('its warnings have no exact duplicate (UT-10.3)', () => {
    expect(new Set(c.warnings.map(canon)).size).toBe(c.warnings.length)
  })
})

// ---------------------------------------------------------------------------------------------------
// T7 de-duplication (UT-10.3)
// ---------------------------------------------------------------------------------------------------

describe('T7 warning de-duplication (UT-10.3)', () => {
  it('drops exact duplicates only, keeps the first, keeps the order', () => {
    const a: ChartWarning = { code: 'SUNRISE_POLAR', severity: 'warning', message: 'no sunrise (vara)', source: 'x', data: { a: 1, b: 'two', c: null } }
    const aReordered: ChartWarning = { source: 'x', data: { c: null, b: 'two', a: 1 }, message: 'no sunrise (vara)', severity: 'warning', code: 'SUNRISE_POLAR' }
    const sameCodeOtherMessage: ChartWarning = { ...a, message: 'no sunrise (hora)' }
    const sameCodeOtherData: ChartWarning = { ...a, data: { a: 2, b: 'two', c: null } }
    const otherSeverity: ChartWarning = { ...a, severity: 'info' }
    const emptyData: ChartWarning = { code: 'TOPOCENTRIC', severity: 'info', message: 'm', source: 's', data: {} }
    const noData: ChartWarning = { code: 'TOPOCENTRIC', severity: 'info', message: 'm', source: 's' }
    const list = [a, sameCodeOtherMessage, aReordered, emptyData, noData, { ...noData }, otherSeverity, sameCodeOtherData, a]
    const out = dedupeWarnings(list)
    expect(out).toEqual([a, sameCodeOtherMessage, emptyData, noData, otherSeverity, sameCodeOtherData])
    expect(out[0]).toBe(a) // the first occurrence itself
    expect(dedupeWarnings([])).toEqual([])
  })

  it('a polar chart keeps one of each distinct SUNRISE_POLAR note and no exact duplicate', () => {
    const c = computeChart(input(TROMSO, [2026, 12, 7]), S())
    const polar = c.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(polar.length).toBeGreaterThan(1)
    expect(new Set(polar.map((w) => w.message)).size).toBe(polar.length)
    expect(new Set(c.warnings.map(canon)).size).toBe(c.warnings.length)
  })
})

// ---------------------------------------------------------------------------------------------------
// T10 gating (UT-10.1, UT-10.2)
// ---------------------------------------------------------------------------------------------------

describe('T10 gating for an unknown time', () => {
  const cases: [string, ChartInput, CalcSettings][] = [
    ['noon', unknown(input(DELHI, [2026, 12, 25])), S()],
    ['sunrise', unknown(input(DELHI, [2026, 12, 7])), S({ core: { time: { unknownAnchor: 'sunrise' } } })],
    ['polar fallback', unknown(input(TROMSO, [2026, 12, 7])), S({ core: { time: { unknownAnchor: 'sunrise' } } })],
  ]
  for (const [name, i, s] of cases) {
    it(`${name}: no sensitivity pass, even when requested; the record is the resolveTime IPC record`, () => {
      for (const opts of [{}, { sensitivity: true }]) {
        const c = computeChart(i, s, opts)
        expect(c.sensitivity).toBeNull()
        expect(c.warnings.some((w) => w.source === SENSITIVITY_WARNING_SOURCE)).toBe(false)
        expect(c.time).toEqual(resolveChartTime(i, s))
        expect(c.time.warnings[0]?.code).toBe('TIME_UNKNOWN')
        expect(c.warnings.filter((w) => w.code === 'TIME_UNKNOWN')).toHaveLength(1)
      }
    })
  }

  it('the working record: one candidate solution, TIME_UNKNOWN first, no ambiguity warnings (UT-4.2)', () => {
    const c = computeChart(unknown(input({ name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 0, tz: 'America/New_York' }, [2025, 11, 2])), S())
    expect(c.time.status).toBe('ok')
    expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe('UTC−05:00')
    expect(c.time.warnings.map((w) => w.code)).not.toContain('TIME_AMBIGUOUS')
    expect('unpinned' in c.time).toBe(false)
  })

  it('unknownTimeAlternatives needs an unknown clock time', () => {
    expect(thrown(() => unknownTimeAlternatives(input(DELHI, [2026, 12, 25]), S())).code).toBe('INVALID_INPUT')
  })
})

// ---------------------------------------------------------------------------------------------------
// UT-11 result shape
// ---------------------------------------------------------------------------------------------------

describe('UT-11 result', () => {
  const s = S()
  const c = computeChart(unknown(input(DELHI, [2026, 12, 25])), s)
  it('indeterminate is sorted (code unit order) without duplicates; arcs for the nine grahas', () => {
    const k = c.indeterminate as string[]
    expect([...k].sort()).toEqual(k)
    expect(new Set(k).size).toBe(k.length)
    expect(Object.keys(c.unknownTime?.arcs ?? {})).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
    for (const a of Object.values(c.unknownTime?.arcs ?? {})) {
      expect(a.lo).toBeGreaterThanOrEqual(0)
      expect(a.lo).toBeLessThan(360)
      expect(a.hi).toBeGreaterThanOrEqual(a.lo)
      expect(a.hi).toBeLessThan(a.lo + 360)
    }
  })
  it('the chart at the working moment is the chart of that instant (the Moon of bodies is the Moon at W)', () => {
    const u = c.unknownTime
    const seg = u?.moonSigns.find((x) => x.start <= (u?.workingJdUt as number) && (u?.workingJdUt as number) < x.end)
    expect(seg?.value).toBe(c.bodies.Mo.sign)
    const nk = u?.moonNakshatras.find((x) => x.start <= (u?.workingJdUt as number) && (u?.workingJdUt as number) < x.end)
    expect(nk?.value).toBe(c.bodies.Mo.nakshatra.index)
  })
})

// ---------------------------------------------------------------------------------------------------
// UT-12 dump section
// ---------------------------------------------------------------------------------------------------

describe('UT-12 unknown-ext', () => {
  it('CORE_DUMP_VARGAS is the core dump’s DUMP_VARGAS', () => {
    expect([...CORE_DUMP_VARGAS].sort()).toEqual([...DUMP_VARGAS].sort())
  })

  it('shape, window arithmetic and families for a case', () => {
    const kase = { id: 'u1', jd_ut: 2461400.25, lat: 28.63576, lon: 77.22445, alt: 0, tz_offset_hours: 5.5 }
    const chart = computeChartForInstant(kase, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds)
    const d = unknownExtDump({ id: kase.id, chart, dumpSettings: undefined, case: kase })
    expect(d).not.toBeNull()
    if (d === null) return
    expect(Object.keys(d)).toEqual([
      'date',
      'window_start_jd',
      'window_end_jd',
      'anchor',
      'anchor_used',
      'fallback',
      'working_jd',
      'moon_signs',
      'moon_nakshatras',
      'dasha_candidates',
      'unavailable',
      'indeterminate_conditional',
      'lat_range',
      'varga_deg_arcs', // UT-12, since the Wave 2A residue (UT-8 vargaDegArcs)
      'moon_padas', // UT-12, since 2026-12-13 (UT-5 moonPadas)
      'varas', // UT-12, since 2026-12-13 (UT-5.1)
      'ayanamsa_range', // UT-12, since 2026-12-17 (UT-8.1, C149)
    ])
    // x = 2461400.25 + 0.5 + 5.5/24 → JDN 2461400 (2026-12-25); U0 = JDN − 0.5 − 5.5/24
    expect(d.date).toBe('2026-12-25')
    expect(d.window_start_jd).toBe(2461400 - 0.5 - 5.5 / 24)
    expect(d.window_end_jd).toBe(d.window_start_jd + 1)
    expect(d.working_jd).toBe(d.window_start_jd + 0.5)
    expect(d.moon_nakshatras.map((x) => x.value)).toEqual([5, 6, 7]) // E15-V01's day
    expect(d.dasha_candidates.filter((x) => x.system === 'vimshottari').map((x) => x.seed_lord)).toEqual(['Ra', 'Ju', 'Sa'])
    expect(d.unavailable).toEqual([{ system: 'chara', reason: 'lagnaSeed' }])
    expect([...d.indeterminate_conditional].sort()).toEqual(d.indeterminate_conditional)
    for (const k of d.indeterminate_conditional) {
      // UT-12 families (the combustion, yuddha and puṣkara families since the Wave 2A close, 2026-12-09; in the same
      // round the varga sign alone `vargas.<K>.<P>.sign`, `natures.Me` and the per-graha Jāgradādi and Dīptādi keys;
      // since the Wave 2A residue, ruling W14, the label `vargas.<K>.<P>.dignity`, `vargas.<K>.<P>.sameAsD1` and the
      // Sun-based `upagrahas.<name>[.sign]`; in the same residue the strength keys `strength.shadbala.<C>[.<P>]`,
      // `strength.shadbala.saptavargaja.<V>[.<P>]` and `strength.ishtaKashta[.<P>]`; since 2026-12-10 the context's
      // `strength.ahargana` and `strength.moonPakshaBenefic`, the six time-based `upagrahas.<u>` with their points'
      // `vargas.<K>.<X>.sign` / `.sameAsD1`, and the per-fact keys of the state walk UT-7.1(d); since 2026-12-13 the
      // sign's lord `vargas.<K>.<P>.signLord`; since 2026-12-15 the D1 exaltation key `dignity.<P>.exalted`, SCOPE C98)
      expect(k).toMatch(
        /^(bodies\.\w\w\.(sign|nakshatra|pada|motion)|vargas\.D\d+\.\w\w(\.sign|\.signLord|\.dignity|\.sameAsD1)?|tara\.\w\w|avasthas\.(baladi|jagradadi|deeptadi)\.\w\w|natures\.(Mo|Me)|panchanga\.\w+|dignity\.combustion\.\w\w(\.orb)?|dignity\.yuddha\.\w\w|dignity\.\w\w\.exalted|points\.pushkara\.\w\w|upagrahas\.(dhuma|vyatipata|parivesha|indrachapa|upaketu)(\.sign)?|upagrahas\.(gulika|mandi|kaala|mrityu|ardhaprahara|yamaghantaka)|strength\.((shadbala\.\w+(\.D\d+)?|ishtaKashta)(\.(Su|Mo|Ma|Me|Ju|Ve|Sa))?|ahargana|moonPakshaBenefic)|karakas\.(\w+|MK\/PK|\w\w\.advancement)|arudhas\.D\d+\.(A\d+(\.lord)?|UL|colord\.(scorpio|aquarius))|vargas\.D\d+\.occupants\.\d+|argala\.(\d+|AL)(\.\d+\/\d+)?|ashtakavarga\.[\w.]+|dignity\.aspects\.\w\w\.(full|partial))$/,
      )
    }
    expect(d.indeterminate_conditional).toContain('bodies.Mo.nakshatra')
    expect(d.indeterminate_conditional).not.toContain('lagna')
    // the strength keys of the case's own chart (the record exists at jd_ut): Uccha moves with every graha, Naisargika never
    expect(d.indeterminate_conditional).toContain('strength.shadbala.uchcha.Mo')
    expect(d.indeterminate_conditional).toContain('strength.ishtaKashta.Su')
    expect(d.indeterminate_conditional.filter((k) => k.startsWith('strength.shadbala.naisargika'))).toEqual([])
    expect(d.indeterminate_conditional).not.toContain('strength')
    // UT-8.1 (C149): the displayed ayanāṃśa's range over the case window, the case instant's value inside it
    expect(Object.keys(d.ayanamsa_range)).toEqual(['lo', 'hi'])
    expect(d.ayanamsa_range.lo).toBeLessThanOrEqual(chart.ayanamsa.displayDeg)
    expect(chart.ayanamsa.displayDeg).toBeLessThanOrEqual(d.ayanamsa_range.hi)
    // UT-8 latitude range per graha (Wave 2A residue): PLANET_IDS order, lo ≤ hi, the nodes 0
    expect(Object.keys(d.lat_range)).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
    for (const r of Object.values(d.lat_range)) expect(r.lat_lo).toBeLessThanOrEqual(r.lat_hi)
    expect([d.lat_range.Ra, d.lat_range.Ke]).toEqual([
      { lat_lo: 0, lat_hi: 0 },
      { lat_lo: 0, lat_hi: 0 },
    ])
    // the case instant lies in the window, so each graha's latitude there lies in its range
    for (const P of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
      expect(chart.bodies[P].lat, P).toBeGreaterThanOrEqual(d.lat_range[P].lat_lo)
      expect(chart.bodies[P].lat, P).toBeLessThanOrEqual(d.lat_range[P].lat_hi)
    }
  })

  it('no case object: null', () => {
    const kase = { id: 'u2', jd_ut: 2461400.25, lat: 28.6, lon: 77.2, alt: 0, tz_offset_hours: 5.5 }
    const chart = computeChartForInstant(kase, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds)
    expect(unknownExtDump({ id: 'u2', chart, dumpSettings: undefined, case: null })).toBeNull()
  })
})
