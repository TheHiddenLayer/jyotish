/**
 * External vectors of plan package E4b (test/fixtures/external/E4b.json): astro-core §4.4 LM-1 … LM-10 (legal mean time,
 * city mean-time lines, second LMT lines, the date line, the end of the LMT era, -00 lines, legacy ids, gap-candidate
 * labels, territories) and §4.7 ZR-1 …
 * ZR-6 (zone-rule provenance, TIME_HISTORICAL_ZONE, TIME_ETC_GMT_SIGN, pinnedResolution, warning order,
 * TIME_LEGACY_ZONE_ID).
 * Expected values come from zdump -v of tzdata 2026f, the cited legal acts, GeoNames coordinates and exact arithmetic,
 * never from this repository's code. 'beforeE4b', 'beforeFixRound1', 'beforeFixRound2', 'beforeFixRound3', 'beforeFixRound4',
 * 'beforeFixRound5', 'beforeFixRound6', 'beforeRuling3' and 'e4aExpected' are records, not assertions. The E4b-R3 vectors
 * and the LM-10 vectors marked 'beforeRuling3' (owner ruling 3, 2026-12-08: a territory's legal time applied) come from
 * the external generator $SCRATCH/tg6/e4b/gen_r3.py (zdump, GeoNames, the cited acts), astro-core §4.4 Review log; from
 * orchestrator ruling R8 every territory vector, the E4b-R8 vectors and the Europe/Dublin vectors E4b-LM6-03, -04 and
 * E4b-LM7-02 are rebuilt from frozen inputs by oracle/tools/e4b_territory.py (oracle/tests/test_timeinput_e4b_territory.py
 * compares them with the fixture); 'beforeRuling8' is a record, not an assertion. The E4b-R13 vectors (kind
 * 'birthplaceClock', SCOPE ruling 13: astro-core §4.4 LM-10 "Which charts") give which zone charts carry
 * `TimeResolution.birthplaceClock` and the list, at the boundary of the look-back bound after a zone's LMT era, worked by
 * hand from zdump -v, GeoNames and L = 21 × 400 days; they are checked on `resolveChartTime` and on `computeChart` (the
 * resolveTime channel and the chart carry the same list), and by the oracle's presence twin
 * (oracle/tests/test_timeinput_clock.py).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { BirthplaceClockSegment, CalcSettings, ChartInput, ChartWarning, OffsetSource, TimeResolution } from '@shared/types'
import { computeChart, resolveChartTime } from '@engine/chart'
import { initEphemeris } from '@engine/ephemeris'
import { dateLineShift } from '@engine/math'
import { mergeCalcSettings } from '@engine/settings'
import { resolveTime, TimeError } from '@engine/time'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
type Obj = { [k: string]: Json }

interface Vector {
  id: string
  rule: string
  kind: 'resolveTime' | 'resolveTimeError' | 'zoneRules' | 'birthplaceClock'
  input: Obj
  expected: Obj
  tolerance: { offsetMinutes?: number; utcMs?: number; jdUt?: number }
  choices?: { offsetChoice: number; expected: Obj }[]
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E4b.json'), 'utf8')) as { vectors: Vector[] }
const RUNTIME_TZ = '<runtime process.versions.tz>'
const runtimeTz = process.versions.tz ?? 'unknown'

function chartInput(i: Obj): ChartInput {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)$/.exec(i['dateTime'] as string)
  if (m === null) throw new Error(`bad dateTime ${String(i['dateTime'])}`)
  const [year, month, day, hour, minute, second] = m.slice(1).map(Number) as [number, number, number, number, number, number]
  const p = i['place'] as Obj
  const out: ChartInput = {
    name: p['name'] as string,
    dateTime: { year, month, day, hour, minute, second },
    place: { name: p['name'] as string, lat: p['lat'] as number, lon: p['lon'] as number, elevation: 0, tz: p['tz'] as string },
    timeMode: i['timeMode'] as ChartInput['timeMode'],
  }
  if (typeof i['fixedOffsetMinutes'] === 'number') out.fixedOffsetMinutes = i['fixedOffsetMinutes']
  if (i['timeKnown'] === false) out.timeKnown = false
  if (i['pinnedResolution'] != null) {
    const pin = i['pinnedResolution'] as Obj
    out.pinnedResolution = { offsetMinutes: pin['offsetMinutes'] as number, offsetSource: pin['offsetSource'] as OffsetSource, tzdataVersion: pin['tzdataVersion'] as string }
  }
  return out
}

/** `settings` patches are dotted keys over the defaults. */
function settingsOf(i: Obj): CalcSettings {
  const patch: Obj = {}
  for (const [key, value] of Object.entries((i['settings'] as Obj | undefined) ?? {})) {
    const parts = key.split('.')
    let node = patch
    for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as Obj
    node[parts[parts.length - 1] as string] = value
  }
  return mergeCalcSettings(patch as Parameters<typeof mergeCalcSettings>[0])
}

const numTol = (key: string, tol: Vector['tolerance']): number => (key.endsWith('Seconds') ? 60 * (tol.offsetMinutes ?? 1e-9) : key === 'jdUt' ? (tol.jdUt ?? 1e-8) : (tol.offsetMinutes ?? 1e-9))

/** Deep comparison: numbers within tolerance, the runtime placeholder replaced, exact key sets for objects. */
function expectMatch(actual: unknown, expected: Json, tol: Vector['tolerance'], path: string, key = ''): void {
  if (expected === RUNTIME_TZ) {
    expect(actual, path).toBe(runtimeTz)
  } else if (typeof expected === 'number') {
    expect(typeof actual, path).toBe('number')
    expect(Math.abs((actual as number) - expected), `${path}: ${String(actual)} vs ${expected}`).toBeLessThanOrEqual(numTol(key, tol))
  } else if (expected === null || typeof expected !== 'object') {
    expect(actual, path).toEqual(expected)
  } else if (Array.isArray(expected)) {
    expect(Array.isArray(actual), path).toBe(true)
    expect((actual as unknown[]).length, path).toBe(expected.length)
    expected.forEach((e, n) => expectMatch((actual as unknown[])[n], e, tol, `${path}[${n}]`, key))
  } else {
    expect(actual !== null && typeof actual === 'object', path).toBe(true)
    const a = actual as Record<string, unknown>
    expect(Object.keys(a).sort(), path).toEqual(Object.keys(expected).sort())
    for (const [k, v] of Object.entries(expected)) expectMatch(a[k], v, tol, `${path}.${k}`, k)
  }
}

function expectUtc(actual: string | null, expected: string, tol: Vector['tolerance'], path: string): void {
  expect(actual, path).not.toBeNull()
  expect(Math.abs(Date.parse(actual as string) - Date.parse(expected)), `${path}: ${String(actual)} vs ${expected}`).toBeLessThanOrEqual(tol.utcMs ?? 1)
}

const warningOf = (r: TimeResolution, code: string): ChartWarning => {
  const w = r.warnings.find((x) => x.code === code)
  if (w === undefined) throw new Error(`no ${code} in ${r.warnings.map((x) => x.code).join(', ')}`)
  return w
}

function checkResolution(r: TimeResolution, e: Obj, v: Vector, path: string): void {
  const tol = v.tolerance
  for (const [key, want] of Object.entries(e)) {
    const at = `${path}.${key}`
    switch (key) {
      case 'utcIso':
        expectUtc(r.utcIso, want as string, tol, at)
        break
      case 'offsetMinutes':
      case 'jdUt':
        if (want === null) expect(r[key], at).toBeNull()
        else expectMatch(r[key], want, tol, at, key)
        break
      case 'warningCodes':
        expect(r.warnings.map((w) => w.code), at).toEqual(want)
        break
      case 'meanTime':
      case 'zoneRules':
        if (want === null) expect(r[key], at).toBeUndefined()
        else expectMatch(r[key], want, tol, at)
        break
      case 'unpinned':
        if (want === null) expect(r.unpinned, at).toBeUndefined()
        else {
          const { drift: _drift, ...rest } = r.unpinned ?? { drift: false }
          expectMatch(rest, want, tol, at)
        }
        break
      case 'drift':
        expect(r.unpinned?.drift, at).toBe(want)
        break
      case 'data':
        for (const [code, fields] of Object.entries(want as Obj)) expectMatch(warningOf(r, code).data, fields, tol, `${at}.${code}`)
        break
      case 'severity':
        for (const [code, sev] of Object.entries(want as Obj)) expect(warningOf(r, code).severity, `${at}.${code}`).toBe(sev)
        break
      case 'message':
        // a message that names the runtime's tz version carries the placeholder
        for (const [code, text] of Object.entries(want as Obj)) expect(warningOf(r, code).message, `${at}.${code}`).toBe((text as string).replaceAll(RUNTIME_TZ, runtimeTz))
        break
      case 'candidates': {
        const cands = want as Obj[]
        expect(r.candidates.length, at).toBe(cands.length)
        cands.forEach((c, n) => {
          expectMatch(r.candidates[n]?.offsetMinutes, c['offsetMinutes'] as number, tol, `${at}[${n}].offsetMinutes`, 'offsetMinutes')
          expectUtc(r.candidates[n]?.utcIso ?? null, c['utcIso'] as string, tol, `${at}[${n}].utcIso`)
        })
        break
      }
      case 'gap': {
        if (want === null) {
          expect(r.gap, at).toBeNull()
          break
        }
        const g = want as Obj
        expect(r.gap, at).not.toBeNull()
        const gap = r.gap as NonNullable<TimeResolution['gap']>
        expectMatch(gap.offsetBefore, g['offsetBefore'] as number, tol, `${at}.offsetBefore`, 'offsetBefore')
        expectMatch(gap.offsetAfter, g['offsetAfter'] as number, tol, `${at}.offsetAfter`, 'offsetAfter')
        expect(gap.transitionUtcIso, at).toBe(g['transitionUtcIso'])
        expect(gap.wallBefore, at).toBe(g['wallBefore'])
        expect(gap.wallAfter, at).toBe(g['wallAfter'])
        // wallBeforeExact: the old clock's reading at the transition, to the millisecond
        const exact = Date.parse(`${g['wallBeforeExact'] as string}Z`)
        expect(Math.abs(Date.parse(gap.transitionUtcIso) + gap.offsetBefore * 60_000 - exact), `${at}.wallBeforeExact`).toBeLessThanOrEqual(tol.utcMs ?? 1)
        break
      }
      case 'k':
        expect(dateLineShift(r.offsetMinutes as number, v.input['place'] ? ((v.input['place'] as Obj)['lon'] as number) : 0), at).toBe(want)
        break
      case 'tzdataVersion':
        expect(r.tzdataVersion, at).toBe(want === RUNTIME_TZ ? runtimeTz : want)
        break
      case 'status':
      case 'offsetSource':
      case 'lmtEra':
      case 'zone':
        expect(r[key], at).toEqual(want)
        break
      default:
        throw new Error(`${path}: unhandled expected key ${key}`)
    }
  }
}

/**
 * A 'birthplaceClock' vector (SCOPE ruling 13; astro-core §4.4 LM-10 "Which charts"): the resolution's fields as
 * `checkResolution` reads them, and `birthplaceClock`, the list (`segments`, each `fromUtc` a UTC ISO string or null) or
 * null for an absent field, on `resolveChartTime` and, the same, on `computeChart`.
 */
function checkBirthplaceClock(input: ChartInput, settings: CalcSettings, v: Vector): void {
  const { birthplaceClock: want, ...rest } = v.expected
  const r = resolveChartTime(input, settings)
  checkResolution(r, rest, v, v.id)
  if (want === null || want === undefined) {
    expect('birthplaceClock' in r, `${v.id}.birthplaceClock`).toBe(false)
  } else {
    const segs = (want as Obj)['segments'] as Obj[]
    const got = r.birthplaceClock ?? []
    expect(got.length, `${v.id}.birthplaceClock.length`).toBe(segs.length)
    segs.forEach((s, n) => {
      const at = `${v.id}.birthplaceClock[${n}]`
      const g = got[n] as BirthplaceClockSegment
      expect(g.fromUtcMs, `${at}.fromUtc`).toBe(s['fromUtc'] === null ? null : Date.parse(s['fromUtc'] as string))
      expect(g.kind, `${at}.kind`).toBe(s['kind'])
      if (g.kind === 'zone') expect(g.zone, `${at}.zone`).toBe(s['zone'])
      else expectMatch(g.offsetMinutes, s['offsetMinutes'] as number, v.tolerance, `${at}.offsetMinutes`, 'offsetMinutes')
    })
  }
  expect(computeChart(input, settings).time.birthplaceClock, `${v.id}: the chart carries the channel's list`).toEqual(r.birthplaceClock)
}

describe('E4b external vectors (astro-core §4.4, §4.6, §4.7; test/fixtures/external/E4b.json)', () => {
  it('the fixture holds the 166 vectors of the spec report (51 of round 0, 22 of fix round 1, 6 of fix round 2, 20 of fix round 3, 14 of fix round 4, 4 of fix round 5, 2 of fix round 6, 25 of ruling 3, 2 of the ruling-3 fix, 3 of ruling R8, 11 of the R8 fixes, 6 of ruling 13)', () => {
    expect(FIXTURE.vectors.length).toBe(166)
    expect(new Set(FIXTURE.vectors.map((v) => v.id)).size).toBe(166)
    expect(FIXTURE.vectors.slice(113, 119).map((v) => v.id)).toEqual(['E4b-LM10-28', 'E4b-LM10-29', 'E4b-ZR2-38', 'E4b-ZR2-39', 'E4b-LM10-30', 'E4b-LM10-31'])
    expect(FIXTURE.vectors.slice(119, 146).map((v) => v.id)).toEqual(Array.from({ length: 27 }, (_, n) => `E4b-R3-${String(n + 1).padStart(2, '0')}`).sort())
    // R8 (2026-12-08) and its fixes: the start's first wall time (-04, -05), Europe/Dublin at every Irish birthplace
    // (-06 … -11, -13, -14), LM-10 <D> (-12)
    expect(FIXTURE.vectors.slice(146, 160).map((v) => v.id)).toEqual(Array.from({ length: 14 }, (_, n) => `E4b-R8-${String(n + 1).padStart(2, '0')}`))
    // SCOPE ruling 13 (2026-12-08): the presence of the birthplace clock at the look-back bound's edge
    expect(FIXTURE.vectors.slice(160).map((v) => [v.id, v.kind])).toEqual(Array.from({ length: 6 }, (_, n) => [`E4b-R13-${String(n + 1).padStart(2, '0')}`, 'birthplaceClock']))
  })

  for (const v of FIXTURE.vectors) {
    it(`${v.id}: ${v.rule}`, () => {
      const input = chartInput(v.input)
      const settings = settingsOf(v.input)
      if (v.kind === 'resolveTimeError') {
        let code: string | null = null
        try {
          resolveTime(input, settings)
        } catch (err) {
          expect(err).toBeInstanceOf(TimeError)
          code = (err as TimeError).code
        }
        expect(code).toBe(v.expected['error'])
        return
      }
      if (v.kind === 'birthplaceClock') {
        checkBirthplaceClock(input, settings, v)
        return
      }
      const r = resolveTime(input, settings)
      if (v.kind === 'zoneRules') {
        const want = v.expected['zoneRules'] as Obj
        expect(r.zoneRules?.source).toBe(want['source'])
        expect(r.zoneRules?.version).toBe(runtimeTz)
        if (v.expected['tzdataVersionEqualsZoneRulesVersion'] === true) expect(r.tzdataVersion).toBe(r.zoneRules?.version)
        // The recorded runtimes (RUNTIME source): when this process is one of them, its tz version is the recorded one.
        const label = `Node ${process.versions.node} (ICU ${process.versions.icu})`
        const recorded = (v.expected['versionByRuntime'] as Obj)[label]
        if (recorded !== undefined) expect(runtimeTz).toBe(recorded)
        return
      }
      checkResolution(r, v.expected, v, v.id)
      for (const [n, c] of (v.choices ?? []).entries()) {
        const chosen = resolveTime({ ...input, offsetChoice: { offsetMinutes: c.offsetChoice } }, settings)
        checkResolution(chosen, c.expected, v, `${v.id}.choices[${n}]`)
      }
    })
  }
})
