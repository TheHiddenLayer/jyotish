/**
 * Time-zone seam (src/shared/tz, plan C2 / PF E0 item 7) and the time-input seams (plan C2): behaviour-neutral.
 * - `zoneOffsetMinutes` equals luxon's IANAZone offset (the source the engine and format.ts used before the seam);
 * - the wall-time readers, `wallPartsAt` on an IANA zone and the renderer's `wallParts` (model/time.ts) that the views
 *   share, equal luxon read at the nearest millisecond (display §9.6.0) to the bit, and give tzdata's wall time
 *   (`zdump -v`) on both sides of DST and war-time transitions. (Until 2026-12-09 this pinned the floor-rule reader
 *   `jdUtToWallParts` to the pre-seam luxon one; display §9.6.0 replaced that rule, and the reader was removed.)
 * - the stubs answer as declared (abbreviation null, provenance runtime-icu);
 * - the time-input seams that C2 left as NOT_IMPLEMENTED stubs now carry their packages (E4b pinned resolution,
 *   astro-core §4.7 ZR-4; E4c iṣṭakāla, §4.1.1; E15 unknown birth time, unknown-time UT-3/UT-4). Each is checked here
 *   against values derived outside the engine: the Python oracle (`oracle/py/timeinput.py`, the IK-4 instant and the
 *   IK-8 echo and message) and tzdata (`zdump -v Asia/Kolkata`: IST, gmtoff=19800, since 1945-10-14). `resolveTime`
 *   itself still reads clock times only.
 */
import { resolve } from 'node:path'
import { DateTime, IANAZone } from 'luxon'
import { describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { wallPartsAt, type WallParts } from '@shared/format'
import { isValidZone, tzdbVersion, zoneAbbreviation, zoneOffsetMinutes, zoneRulesFor } from '@shared/tz'
import { computeChart, initEphemeris, resolveChartTime, resolveTime, tzdataVersion } from '@engine/index'
import { ianaZone } from '@engine/time'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { wallParts } from '../../src/renderer/src/model/time'

initEphemeris(resolve('resources/ephe'))

/** The reference: luxon's DateTime (the zone source before the seam) at the instant's nearest millisecond (§9.6.0). */
function luxonWallParts(jdUt: number, zone: string): WallParts {
  const ms = Math.floor((jdUt - 2440587.5) * 86_400_000 + 0.5)
  const dt = DateTime.fromMillis(ms, { zone })
  if (!dt.isValid) throw new RangeError(`invalid zone ${zone}`)
  return { year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: dt.second + dt.millisecond / 1000 }
}

const ZONES = [
  'Asia/Kolkata', // 1941-1945 war time, LMT before 1854
  'Asia/Kathmandu', // +05:45
  'America/New_York', // DST gaps and overlaps
  'Europe/London',
  'Australia/Lord_Howe', // 30-minute DST
  'Pacific/Chatham', // +12:45 / +13:45
  'America/St_Johns', // -03:30
  'Asia/Tehran',
  'Pacific/Apia', // skipped 2011-12-30
  'UTC',
]

/** Deterministic instants from 1800 to 2400 (LCG), plus transition-adjacent ones. */
function instants(): number[] {
  const out: number[] = []
  let x = 12345
  for (let i = 0; i < 400; i++) {
    x = (x * 1103515245 + 12345) % 2 ** 31
    out.push(2378496.5 + (x / 2 ** 31) * (2597641.5 - 2378496.5))
  }
  // New York 2021-03-14 06:59:59.5 / 07:00:00.5 UTC and 2021-11-07 05:59:59.5 / 06:00:00.5 UTC; Kolkata 1942-09-01
  out.push(2459287.7916609, 2459287.7916725, 2459525.7499942, 2459525.7500058, 2430603.5)
  return out
}

describe('tz seam (src/shared/tz)', () => {
  it('zoneOffsetMinutes equals luxon IANAZone.offset', () => {
    for (const z of ZONES) {
      const lux = IANAZone.create(z)
      for (const jd of instants()) {
        const ms = Math.floor((jd - 2440587.5) * 86_400_000)
        expect(zoneOffsetMinutes(z, ms)).toBe(lux.offset(ms))
      }
    }
  })
  it('wallPartsAt and the renderer’s wallParts equal luxon at the nearest millisecond exactly (display §9.6.0)', () => {
    for (const z of ZONES) {
      for (const jd of instants()) {
        const want = luxonWallParts(jd, z)
        expect(wallPartsAt(jd, { kind: 'iana', zone: z })).toEqual(want)
        expect(wallParts(jd, { kind: 'iana', zone: z, label: z })).toEqual(want)
      }
    }
  })
  it('the wall time tzdata gives on both sides of a transition (zdump -v), to the millisecond', () => {
    const at = (jd: number, zone: string): number[] => {
      const p = wallPartsAt(jd, { kind: 'iana', zone })
      return [p.year, p.month, p.day, p.hour, p.minute, Math.round(p.second * 1000)]
    }
    // zdump -v America/New_York: "Sun Mar 14 06:59:59 2021 UT = Sun Mar 14 01:59:59 2021 EST", "Sun Mar 14 07:00:00 2021
    // UT = Sun Mar 14 03:00:00 2021 EDT", "Sun Nov  7 05:59:59 2021 UT = Sun Nov  7 01:59:59 2021 EDT", "Sun Nov  7
    // 06:00:00 2021 UT = Sun Nov  7 01:00:00 2021 EST". The JDs are 06:59:59.502, 07:00:00.504, 05:59:59.499 and
    // 06:00:00.501 UTC at the nearest millisecond.
    expect(at(2459287.7916609, 'America/New_York')).toEqual([2021, 3, 14, 1, 59, 59_502])
    expect(at(2459287.7916725, 'America/New_York')).toEqual([2021, 3, 14, 3, 0, 504])
    expect(at(2459525.7499942, 'America/New_York')).toEqual([2021, 11, 7, 1, 59, 59_499])
    expect(at(2459525.7500058, 'America/New_York')).toEqual([2021, 11, 7, 1, 0, 501])
    // zdump -v Asia/Kolkata: "Mon Aug 31 18:30:00 1942 UT = Tue Sep  1 01:00:00 1942 +0630": 1942-09-01T00:00Z is 06:30.
    expect(at(2430603.5, 'Asia/Kolkata')).toEqual([1942, 9, 1, 6, 30, 0])
    // E14-WALL-01: an instant entered at a whole second reads as itself (the floor rule read 10:30:46); London keeps GMT
    // in December.
    for (const z of ['UTC', 'Europe/London']) {
      expect(wallPartsAt(2461381.9380439813, { kind: 'iana', zone: z })).toEqual({ year: 2026, month: 12, day: 7, hour: 10, minute: 30, second: 47 })
    }
  })
  it('unknown zones: RangeError from the seam and from both wall-time readers (same message as before)', () => {
    expect(isValidZone('Asia/Kolkata')).toBe(true)
    expect(isValidZone('Mars/Olympus_Mons')).toBe(false)
    expect(() => zoneOffsetMinutes('Mars/Olympus_Mons', 0)).toThrow(new RangeError('invalid zone Mars/Olympus_Mons'))
    expect(() => wallPartsAt(2451545, { kind: 'iana', zone: 'Mars/Olympus_Mons' })).toThrow(new RangeError('invalid zone Mars/Olympus_Mons'))
    expect(() => wallParts(2451545, { kind: 'iana', zone: 'Mars/Olympus_Mons', label: 'Mars' })).toThrow(new RangeError('invalid zone Mars/Olympus_Mons'))
    expect(() => luxonWallParts(2451545, 'Mars/Olympus_Mons')).toThrow(new RangeError('invalid zone Mars/Olympus_Mons'))
  })
  it('engine zones go through the seam (time/zone.ts)', () => {
    const z = ianaZone('Asia/Kolkata')
    expect(z.name).toBe('Asia/Kolkata')
    expect(z.offset(Date.UTC(1990, 4, 14))).toBe(330)
    expect(() => ianaZone('Mars/Olympus_Mons')).toThrow(/Unknown IANA time zone "Mars\/Olympus_Mons"/)
  })
  it('stubs: no abbreviation, runtime ICU provenance, tzdb version = process.versions.tz', () => {
    expect(zoneAbbreviation('Asia/Kolkata', 0)).toBeNull()
    expect(tzdbVersion()).toBe(process.versions.tz ?? 'unknown')
    expect(tzdataVersion()).toBe(tzdbVersion())
    expect(zoneRulesFor('Europe/London')).toEqual({ source: 'runtime-icu', version: tzdbVersion() })
  })
})

describe('time-input seams: the landed packages (E4b pin, E4c iṣṭakāla, E15 unknown time)', () => {
  const input: ChartInput = {
    name: 'x',
    dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
    place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  const code = (f: () => unknown): unknown => {
    try {
      f()
    } catch (e) {
      return (e as { code?: unknown }).code
    }
    return 'no error'
  }
  // tzdata (zdump -v Asia/Kolkata): "Sun Oct 14 17:30:00 1945 UT = Sun Oct 14 23:00:00 1945 IST isdst=0 gmtoff=19800",
  // the last change before 1990: Ujjain's clock reads UTC+5:30 throughout 1990.
  const IST = 330
  it('a clock time resolves exactly as resolveTime resolves it', () => {
    for (const i of [input, { ...input, timeKnown: true }, { ...input, timeMode: 'lmt' as const }]) {
      expect(resolveChartTime(i, DEFAULT_CALC_SETTINGS)).toEqual(resolveTime(i, DEFAULT_CALC_SETTINGS))
    }
  })
  it('ishtakala time input (plan E4c, astro-core §4.1.1): sunrise + 10 ghaṭī, as the oracle counts it', () => {
    const ik: ChartInput = { ...input, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 10, vighati: 0 } }
    const r = resolveChartTime(ik, DEFAULT_CALC_SETTINGS)
    // oracle/py/timeinput.py resolve(inp, 330): S = 2448025.514022989 (IK-3, SE's slow search: astro-core §6.2, Port-C C51), t = S + 600/3600 d (IK-4, mean24min)
    expect(r.status).toBe('ok')
    expect(r.jdUt).toBeCloseTo(2448025.680689655, 8)
    expect(r.ishtakala?.sunriseJdUt).toBeCloseTo(2448025.514022989, 8)
    expect(r.offsetMinutes).toBe(IST)
    expect(r.ishtakala?.wall).toEqual({ year: 1990, month: 5, day: 14, hour: 9, minute: 50, second: 11 })
    expect(r.warnings.map((w) => [w.code, w.severity, w.message])).toEqual([
      [
        'TIME_ISHTAKALA_RESOLVED',
        'info',
        'Birth time from iṣṭakāla 10 ghaṭī 0 vighaṭī after the sunrise of 1990-05-14 at 05:50:11 (UTC+05:30); mean ghaṭī of 24 min; sunrise: Hindu (disc centre, no refraction).',
      ],
    ])
    // the chart is computed at that instant, with the echo as its civil birth time (unknown-time UT-10.1)
    const chart = computeChart(ik, DEFAULT_CALC_SETTINGS)
    expect(chart.time.jdUt).toBe(r.jdUt)
    expect(chart.input.dateTime).toEqual(r.ishtakala?.wall)
    // resolveTime reads clock times only: an ishtakala input reaching it directly is a caller error, never a zone time
    expect(code(() => resolveTime(ik, DEFAULT_CALC_SETTINGS))).toBe('INVALID_INPUT')
  })
  it("a pinned resolution (plan E4b, astro-core §4.7 ZR-4): the pinned offset is applied; today's zone data only fills `unpinned`", () => {
    const pinned: ChartInput = { ...input, pinnedResolution: { offsetMinutes: IST, offsetSource: 'iana', tzdataVersion: '2025b' } }
    const r = resolveTime(pinned, DEFAULT_CALC_SETTINGS)
    const plain = resolveTime(input, DEFAULT_CALC_SETTINGS)
    // 10:30 at UTC+5:30 is 05:00Z; tzdataVersion is the pin's, zoneRules the runtime's (ZR-1, ZR-4)
    expect([r.status, r.offsetMinutes, r.offsetSource, r.utcIso, r.tzdataVersion]).toEqual(['ok', IST, 'iana', '1990-05-14T05:00:00.000Z', '2025b'])
    expect(r.zoneRules).toEqual({ source: 'runtime-icu', version: tzdbVersion() })
    expect(r.jdUt).toBe(plain.jdUt)
    expect(r.unpinned).toEqual({ offsetMinutes: IST, offsetSource: 'iana', jdUt: plain.jdUt, drift: false })
    expect(resolveChartTime(pinned, DEFAULT_CALC_SETTINGS)).toEqual(r)
    expect(computeChart(pinned, DEFAULT_CALC_SETTINGS).time.jdUt).toBe(r.jdUt)
    // a pin today's rules no longer give is still applied (05:30Z at UTC+5:00), and the drift is reported, not repaired
    const drifted = resolveTime({ ...input, pinnedResolution: { offsetMinutes: 300, offsetSource: 'iana', tzdataVersion: '2025b' } }, DEFAULT_CALC_SETTINGS)
    expect([drifted.offsetMinutes, drifted.utcIso]).toEqual([300, '1990-05-14T05:30:00.000Z'])
    expect(drifted.unpinned).toEqual({ offsetMinutes: IST, offsetSource: 'iana', jdUt: plain.jdUt, drift: true })
  })
  it('unknown birth time (plan E15, unknown-time UT-4): computed at the local noon of the date, 06:30Z', () => {
    const unknown: ChartInput = { ...input, timeKnown: false }
    const r = resolveChartTime(unknown, DEFAULT_CALC_SETTINGS)
    const noon = resolveTime({ ...input, dateTime: { ...input.dateTime, hour: 12, minute: 0 } }, DEFAULT_CALC_SETTINGS)
    expect([r.status, r.offsetMinutes, r.utcIso]).toEqual(['ok', IST, '1990-05-14T06:30:00.000Z'])
    expect(r.jdUt).toBe(noon.jdUt)
    expect(r.warnings.map((w) => w.code)).toContain('TIME_UNKNOWN')
    const chart = computeChart(unknown, DEFAULT_CALC_SETTINGS)
    expect(chart.time.jdUt).toBe(noon.jdUt)
    expect(chart.unknownTime?.anchorUsed).toBe('localNoon')
    // timeKnown true or absent: computed as before (the result echoes its input, which differs by the flag alone)
    const { input: knownInput, ...known } = computeChart({ ...input, timeKnown: true }, DEFAULT_CALC_SETTINGS)
    const { input: plainInput, ...plainChart } = computeChart(input, DEFAULT_CALC_SETTINGS)
    expect(known).toEqual(plainChart)
    expect(knownInput).toEqual({ ...plainInput, timeKnown: true })
  })
})
