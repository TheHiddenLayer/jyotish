/**
 * IR-DA §7.1 (docs/spec/redesign/IR-DA.md): the cross-check section "bhava-links-ext". It is present and not null in
 * every case's dump, with §7.1's keys in order at every level and values of §7.1's types; `lagna` counts from the
 * Lagna sign and `moon` from the Moon's; on the reference chart the section carries DA1-D-01's rows.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import type { InstantCase } from '@engine/index'
import { computeChart, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { bhavaLinksFrom } from '@engine/bhavaLinks'
import { bhavaLinksExtDump, type DumpBhavaLinksRecord } from '@engine/dumpExt/bhavaLinks'
import { dumpCases, type DumpCase } from '../integration/dump-runner'

const CASES: DumpCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'polar-69', jd_ut: 2449889.5624999315, lat: 69.6489, lon: 18.95508, alt: 0, tz_offset_hours: 2 },
  { id: 'nodes-none', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { calc: { jaimini: { drishti: { nodes: 'none' } } } } },
  { id: 'trial', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { trial_offset_ms: 3_600_000 } },
] satisfies (InstantCase & { dump_settings?: unknown })[]

const RECORD_KEYS = ['reference', 'co_lord_variant', 'source', 'houses']
const HOUSE_KEYS = ['x', 'sign', 'lord', 'lord_sign', 'lord_house', 'house_from_lagna', 'occupants', 'full_drishti', 'partial_drishti', 'sav', 'matter_varga', 'lords']
const MATTER_KEYS = ['varga', 'ref_sign', 'x_sign', 'lord', 'lord_sign', 'house', 'source']
const SEVEN: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
const isInt = (x: unknown, lo: number, hi: number): boolean => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi
/** A sub-list of CANON (PLANET_IDS) order, without repeats. */
const inCanonOrder = (xs: readonly string[]): boolean => xs.every((g, i) => i === 0 || PLANET_IDS.indexOf(g as PlanetId) > PLANET_IDS.indexOf(xs[i - 1] as PlanetId))

function expectShape(r: DumpBhavaLinksRecord, label: string): void {
  expect(Object.keys(r), label).toEqual(RECORD_KEYS)
  expect(r.co_lord_variant, label).toBe('parashariSingle')
  expect(r.houses.map((h) => h.x), label).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  for (const h of r.houses) {
    const l = `${label} x=${h.x}`
    expect(Object.keys(h), l).toEqual(HOUSE_KEYS)
    expect(isInt(h.sign, 0, 11) && isInt(h.lord_sign, 0, 11) && isInt(h.lord_house, 1, 12) && isInt(h.house_from_lagna, 1, 12), l).toBe(true)
    expect(isInt(h.sav, 0, 56), l).toBe(true)
    expect(SEVEN, l).toContain(h.lord)
    for (const list of [h.occupants, h.full_drishti, h.partial_drishti]) for (const g of list) expect(PLANET_IDS, l).toContain(g)
    expect(inCanonOrder(h.full_drishti) && inCanonOrder(h.partial_drishti), l).toBe(true)
    if (h.x === 7 || h.x === 10) {
      if (h.matter_varga === null) throw new Error(`${l}: no matter varga`)
      expect(Object.keys(h.matter_varga), l).toEqual(MATTER_KEYS)
      expect(h.matter_varga.varga, l).toBe(h.x === 7 ? 'D9' : 'D10')
    } else expect(h.matter_varga, l).toBeNull()
    expect(inCanonOrder(Object.keys(h.lords)), l).toBe(true)
    for (const [g, f] of Object.entries(h.lords)) {
      expect(f.length, `${l} ${g}`).toBe(7)
      expect(f.slice(0, 6).every((b) => typeof b === 'boolean'), `${l} ${g}`).toBe(true)
      expect([6, 8, 12, null], `${l} ${g}`).toContain(f[6])
      // a graha has an entry only with a link (IR-DA §2.3)
      expect(f.slice(0, 6).some(Boolean) || f[6] !== null, `${l} ${g}`).toBe(true)
    }
  }
}

describe('bhava-links-ext (IR-DA §7.1)', () => {
  const entries = dumpCases(CASES)

  it('is present and not null in every case, with the §7.1 keys and types; lagna counts from the Lagna, moon from the Moon', () => {
    expect(entries).toHaveLength(CASES.length)
    for (const e of entries) {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const x = e['bhava-links-ext']
      if (x === undefined || x === null) throw new Error(`${e.id}: bhava-links-ext is ${String(x)}`)
      expect(Object.keys(x), e.id).toEqual(['lagna', 'moon'])
      expectShape(x.lagna, `${e.id} lagna`)
      expectShape(x.moon, `${e.id} moon`)
      expect(x.lagna.reference).toBe('lagna')
      expect(x.moon.reference).toBe('moon')
      expect(x.lagna.houses[0]?.sign, e.id).toBe(Math.floor(e.bodies.As.lon / 30))
      expect(x.moon.houses[0]?.sign, e.id).toBe(Math.floor(e.bodies.Mo.lon / 30))
      expect(x.lagna.houses.map((h) => h.house_from_lagna), e.id).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    }
  })

  it('on the reference chart carries DA1-D-01 and equals bhavaLinksFrom under both references', () => {
    const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
    const input = states.reference?.input
    if (input === undefined) throw new Error('no reference state')
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const x = bhavaLinksExtDump({ id: 'reference', chart, dumpSettings: undefined, case: null })
    const h10 = x.lagna.houses[9]
    const h7 = x.lagna.houses[6]
    expect([h10?.sign, h10?.lord, h10?.lord_sign, h10?.lord_house, h10?.occupants, h10?.full_drishti, h10?.partial_drishti]).toEqual([0, 'Ma', 4, 2, ['Ju'], [], ['Su', 'Mo', 'Ma', 'Me', 'Ve']])
    expect(h10?.lords).toEqual({
      Su: [false, false, false, false, true, false, null],
      Ma: [true, false, false, false, false, false, 8],
      Me: [false, false, false, false, true, false, 6],
      Ju: [false, true, false, false, false, true, 12],
      Ve: [false, false, false, false, true, false, null],
      Sa: [false, false, false, false, false, true, null],
    })
    expect(h10?.matter_varga).toMatchObject({ varga: 'D10', ref_sign: 5, x_sign: 2, lord: 'Me', lord_sign: 6, house: 2 })
    expect([h7?.sign, h7?.lord, h7?.lord_sign, h7?.lord_house, h7?.full_drishti, h7?.partial_drishti]).toEqual([9, 'Sa', 7, 5, ['Mo', 'Sa'], ['Ju']])
    expect(h7?.matter_varga).toMatchObject({ varga: 'D9', ref_sign: 8, x_sign: 2, lord: 'Me', lord_sign: 2, house: 7 })
    for (const ref of ['lagna', 'moon'] as const) {
      const t = bhavaLinksFrom(chart, ref, chart.settings)
      const d = x[ref]
      expect(d.source).toBe(t.source)
      t.houses.forEach((h, i) => {
        const r = d.houses[i]
        expect([r?.sign, r?.lord, r?.lord_house, r?.occupants, r?.sav]).toEqual([h.sign, h.lord, h.lordHouse, h.occupants, h.sav])
        expect(Object.keys(r?.lords ?? {})).toEqual(Object.keys(h.lords))
      })
    }
  })
})
