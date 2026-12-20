/**
 * IR-DA §7.2 (docs/spec/redesign/IR-DA.md): the cross-check section "dasha-window-ext". It is present and not null in
 * every case's dump, with §7.2's keys in order at every level and values of §7.2's types; envelopes list boundaries in
 * pre-order inside their window with minus ≤ 0 ≤ plus and their pieces (§3.4); the polar case refuses Chara; on the
 * reference chart the section carries DA2-D-01's pair and equals the pure functions.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, DashaSystem } from '@shared/types'
import type { InstantCase } from '@engine/index'
import { computeChart, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { dashaEnvelopeFrom, dashaWindowFrom } from '@engine/dasha/window'
import { dashaWindowExtDump, type DumpDashaEnvelope, type DumpDashaWindowPeriod } from '@engine/dumpExt/dashaWindow'
import { dumpCases, type DumpCase } from '../integration/dump-runner'

const CASES: DumpCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'polar-69', jd_ut: 2449889.5624999315, lat: 69.6489, lon: 18.95508, alt: 0, tz_offset_hours: 2 },
  { id: 'time-method', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { calc: { dasha: { dasha: { balanceMethod: 'time' } } } } },
  { id: 'calendar-year', jd_ut: 2451603.2694480084, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { calc: { dasha: { dasha: { yearLength: 'calendarYear' } } } } },
] satisfies (InstantCase & { dump_settings?: unknown })[]

const SYSTEMS: readonly DashaSystem[] = ['vimshottari', 'yogini', 'ashtottari', 'chara']
const ENV_KEYS = ['start_jd', 'end_jd', 'depth', 'edges_ms', 'boundaries', 'max_dev_days']
const BOUNDARY_KEYS = ['path', 'level', 'jd', 'shift_minus_days', 'shift_plus_days', 'pieces']
const WIN_KEYS = ['path', 'start_jd', 'end_jd', 'before_birth', 'zero_length']
const YEAR = 365.25

function expectEnvelope(env: DumpDashaEnvelope, depth: number, uMs: number, label: string): void {
  if (env === null) return
  if ('refused' in env) {
    expect(['INVALID_INPUT', 'DATE_OUT_OF_RANGE'], label).toContain(env.refused)
    return
  }
  expect(Object.keys(env), label).toEqual(ENV_KEYS)
  expect(env.depth, label).toBe(depth)
  expect(env.edges_ms.every((e) => Number.isInteger(e) && e > -uMs && e <= uMs), label).toBe(true)
  expect(env.edges_ms, label).toEqual([...env.edges_ms].sort((a, b) => a - b))
  let max = 0
  env.boundaries.forEach((b, i) => {
    const l = `${label} [${b.path.join('/')}]`
    expect(Object.keys(b), l).toEqual(BOUNDARY_KEYS)
    expect(b.path.every((k) => Number.isInteger(k) && k >= 0), l).toBe(true)
    expect(b.level, l).toBe(b.path.length)
    expect(b.level <= depth, l).toBe(true)
    expect(b.jd >= env.start_jd && b.jd < env.end_jd, l).toBe(true)
    expect(b.shift_minus_days <= 0 && b.shift_plus_days >= 0, l).toBe(true)
    // §3.4: ascending, disjoint pieces from shift_minus_days to shift_plus_days
    expect(b.pieces.length, l).toBeGreaterThan(0)
    b.pieces.forEach(([lo, hi], j) => {
      expect(lo <= hi, l).toBe(true)
      if (j > 0) expect(lo > (b.pieces[j - 1] as [number, number])[1], l).toBe(true)
    })
    expect(b.pieces[0]?.[0], l).toBe(b.shift_minus_days)
    expect(b.pieces[b.pieces.length - 1]?.[1], l).toBe(b.shift_plus_days)
    const prev = env.boundaries[i - 1]
    if (prev !== undefined) expect(prev.jd < b.jd || (prev.jd === b.jd && prev.level < b.level), l).toBe(true)
    max = Math.max(max, -b.shift_minus_days, b.shift_plus_days)
  })
  expect(env.max_dev_days, label).toBe(max)
}

function expectWindow(win: DumpDashaWindowPeriod[], jd: number, label: string): void {
  expect(win.length, label).toBeGreaterThan(0)
  for (const p of win) {
    const l = `${label} ${p.path.join('/')}`
    expect(Object.keys(p), l).toEqual(WIN_KEYS)
    expect(p.path.length >= 1 && p.path.length <= 3, l).toBe(true)
    expect(p.start_jd <= p.end_jd, l).toBe(true)
    expect(typeof p.before_birth === 'boolean' && typeof p.zero_length === 'boolean', l).toBe(true)
    // §4: a period meets [jd, jd + 1095.75) when it overlaps it or is a zero-length period inside it
    expect(p.zero_length ? p.start_jd >= jd && p.start_jd < jd + 1095.75 : p.start_jd < jd + 1095.75 && p.end_jd > jd, l).toBe(true)
  }
}

describe('dasha-window-ext (IR-DA §7.2)', () => {
  const entries = dumpCases(CASES)

  it('is present and not null in every case, with the §7.2 keys and types; the polar case refuses Chara', () => {
    expect(entries).toHaveLength(CASES.length)
    for (const e of entries) {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const x = e['dasha-window-ext']
      if (x === undefined || x === null) throw new Error(`${e.id}: dasha-window-ext is ${String(x)}`)
      const jd = CASES.find((c) => c.id === e.id)?.jd_ut as number
      expect(Object.keys(x), e.id).toEqual(['envelope_300', 'envelope_21600', 'window'])
      for (const k of ['envelope_300', 'envelope_21600', 'window'] as const) expect(Object.keys(x[k]), `${e.id} ${k}`).toEqual(SYSTEMS)
      for (const s of SYSTEMS) {
        expectEnvelope(x.envelope_300[s], 2, 300_000, `${e.id} envelope_300 ${s}`)
        expectEnvelope(x.envelope_21600[s], 1, 21_600_000, `${e.id} envelope_21600 ${s}`)
        const w = x.envelope_21600[s]
        if (w !== null && !('refused' in w)) expect([w.start_jd, w.end_jd], e.id).toEqual([jd - 21 * YEAR, jd + 99 * YEAR])
        expectWindow(x.window[s], jd, `${e.id} window ${s}`)
      }
      const polar = e.id === 'polar-69'
      expect(x.envelope_300.chara, e.id).toEqual(polar ? { refused: 'INVALID_INPUT' } : expect.objectContaining({ depth: 2 }))
      expect(x.envelope_21600.chara, e.id).toEqual(polar ? { refused: 'INVALID_INPUT' } : expect.objectContaining({ depth: 1 }))
    }
  })

  it('on the reference chart carries DA2-D-01 and equals the pure functions', () => {
    const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
    const input = states.reference?.input
    if (input === undefined) throw new Error('no reference state')
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const x = dashaWindowExtDump({ id: 'reference', chart, dumpSettings: undefined, case: null })
    const v = x.envelope_300.vimshottari
    if (v === null || 'refused' in v) throw new Error('reference: no Viṃśottarī envelope')
    // the MD that holds the birth is T0's first MD (Mercury): DA2-D-01 at depth 2, 1 MD and 9 ADs, one pair
    const md = chart.dashas.vimshottari.periods[0]
    expect([v.start_jd, v.end_jd]).toEqual([md?.startJdUt, md?.endJdUt])
    expect(v.edges_ms).toEqual([])
    expect(v.boundaries).toHaveLength(10)
    for (const b of v.boundaries) {
      expect(Math.abs(b.shift_minus_days + 19.232428368939086)).toBeLessThanOrEqual(1e-9)
      expect(Math.abs(b.shift_plus_days - 19.232033244080785)).toBeLessThanOrEqual(1e-9)
    }
    const jd = chart.time.jdUt
    for (const s of SYSTEMS) {
      const w = x.envelope_21600[s]
      if (w === null || 'refused' in w) throw new Error(`reference ${s}: no envelope_21600`)
      const r = dashaEnvelopeFrom(chart, { system: s, uncertaintySec: 21600, depth: 1, startJdUt: jd - 21 * YEAR, endJdUt: jd + 99 * YEAR })
      expect(w.edges_ms).toEqual(r.edgesMs)
      expect(w.boundaries.map((b) => [b.path, b.jd, b.shift_minus_days, b.shift_plus_days])).toEqual(r.envelope.boundaries.map((b) => [b.path, b.jdUt, b.shiftMinusDays, b.shiftPlusDays]))
      expect(w.boundaries.map((b) => b.pieces)).toEqual(r.envelope.boundaries.map((b) => b.pieces))
      const flat: [string, number, number][] = []
      const walk = (ps: ReturnType<typeof dashaWindowFrom>): void => {
        for (const p of ps) {
          flat.push([p.path.join('/'), p.startJdUt, p.endJdUt])
          walk(p.children ?? [])
        }
      }
      walk(dashaWindowFrom(chart, s, jd, jd + 1095.75, 3))
      expect(x.window[s].map((p) => [p.path.join('/'), p.start_jd, p.end_jd])).toEqual(flat)
    }
  })
})
