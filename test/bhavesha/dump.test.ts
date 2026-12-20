/**
 * IR-OV §9 item 8 and §7 (docs/spec/redesign/IR-OV.md): the cross-check section "bhavesha-ext". It is present and
 * not null in every case's dump, with the §7 keys in order at every level and values of the §7 types; its `lagna`
 * record is the case chart's own `bhavesha` and its `moon` record counts from the chart's Moon sign. The lords it
 * dumps, the leaves the 500-case cross-check compares for ruling C4, are the lords derived from the case's own
 * bodies with IR-OV §1's table read from the spec. On the reference chart (OV-D-01) the section carries the external
 * vector's values.
 */
import { describe, expect, it } from 'vitest'
import type { InstantCase } from '@engine/index'
import { computeChart, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { bhaveshaExtDump, type DumpBhaveshaRecord } from '@engine/dumpExt/bhavesha'
import { dumpCases, type DumpCase } from '../integration/dump-runner'
import { FIXTURE, SPEC_LORD, SPEC_SOURCE, stateInput } from './helpers'

const CASES: DumpCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'north-66', jd_ut: 2469807.25, lat: 66, lon: 25.7, alt: 0, tz_offset_hours: 2 },
  { id: 'kp', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { calc: { core: { ayanamsa: { mode: 'KRISHNAMURTI' } } } } },
  { id: 'trial', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { trial_offset_ms: 3_600_000 } },
] satisfies (InstantCase & { dump_settings?: unknown })[]

const RECORD_KEYS = ['reference', 'houses', 'terminals', 'terminal_of', 'paths', 'exchanges', 'source']
const HOUSE_KEYS = ['h', 'sign', 'lord', 'lord_house', 'count_from_house', 'own_house', 'dusthana_from', 'occupants']
const isInt = (x: unknown, lo: number, hi: number): boolean => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi
const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

function expectShape(r: DumpBhaveshaRecord, label: string): void {
  expect(Object.keys(r), label).toEqual(RECORD_KEYS)
  expect(r.houses.map((x) => x.h), label).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  for (const x of r.houses) {
    expect(Object.keys(x), label).toEqual(HOUSE_KEYS)
    expect(isInt(x.sign, 0, 11) && isInt(x.lord_house, 1, 12) && isInt(x.count_from_house, 1, 12), label).toBe(true)
    expect(GRAHAS.slice(0, 7), label).toContain(x.lord)
    expect(typeof x.own_house, label).toBe('boolean')
    expect([6, 8, 12, null], label).toContain(x.dusthana_from)
    for (const p of x.occupants) expect(GRAHAS, label).toContain(p)
  }
  for (const t of r.terminals) {
    expect(Object.keys(t), label).toEqual(['members', 'kind', 'basin'])
    expect([...t.members, ...t.basin].every((h) => isInt(h, 1, 12)), label).toBe(true)
  }
  expect(r.terminal_of.every((i) => isInt(i, 0, r.terminals.length - 1)), label).toBe(true)
  expect(r.paths.every((p) => p.every((h) => isInt(h, 1, 12))), label).toBe(true)
  for (const e of r.exchanges) {
    expect(Object.keys(e), label).toEqual(['a', 'b', 'yoga_key'])
    expect(e.yoga_key, label).toMatch(/^parivartana:(Su|Mo|Ma|Me|Ju|Ve|Sa)-(Su|Mo|Ma|Me|Ju|Ve|Sa)$/)
  }
  expect(r.source.startsWith(r.reference === 'moon' ? 'BPHS 74.5–9' : 'BPHS 24;'), label).toBe(true)
}

describe('bhavesha-ext (IR-OV §7)', () => {
  const entries = dumpCases(CASES)

  it('is present and not null in every case, with the §7 keys and types', () => {
    expect(entries).toHaveLength(CASES.length)
    for (const e of entries) {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const x = e['bhavesha-ext']
      if (x === undefined || x === null) throw new Error(`${e.id}: bhavesha-ext is ${String(x)}`)
      expect(Object.keys(x), e.id).toEqual(['lagna', 'moon'])
      expectShape(x.lagna, `${e.id} lagna`)
      expectShape(x.moon, `${e.id} moon`)
      expect(x.lagna.reference, e.id).toBe('lagna')
      expect(x.moon.reference, e.id).toBe('moon')
    }
  })

  it("dumps the derived lords: house h is sign (R + h − 1) mod 12 of the case's own Lagna or Moon, its lord §1's LORD (§9 item 8, ruling C4)", () => {
    expect(entries).toHaveLength(CASES.length)
    for (const e of entries) {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const x = e['bhavesha-ext']
      if (x === undefined || x === null) throw new Error(`${e.id}: bhavesha-ext is ${String(x)}`)
      for (const [name, r, lon] of [['lagna', x.lagna, e.bodies.As.lon], ['moon', x.moon, e.bodies.Mo.lon]] as const) {
        const label = `${e.id} ${name}`
        const signs = Array.from({ length: 12 }, (_, i) => (Math.floor(lon / 30) + i) % 12)
        expect(r.houses.map((h) => h.sign), label).toEqual(signs)
        expect(r.houses.map((h) => h.lord), label).toEqual(signs.map((s) => SPEC_LORD[s]))
      }
    }
  })

  it('on the reference chart carries OV-D-01 and its Moon record', () => {
    const chart = computeChart(stateInput('reference'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const x = bhaveshaExtDump({ id: 'reference', chart, dumpSettings: undefined, case: null })
    const v = FIXTURE.vectors.find((y) => y.id === 'OV-D-01')
    const e = v?.expected.lagna
    if (e?.lordHouse === undefined || e.countFromHouse === undefined || e.terminals === undefined) throw new Error('OV-D-01 lacks its fields')
    expect(x.lagna.houses.map((h) => h.lord_house)).toEqual(e.lordHouse)
    expect(x.lagna.houses.map((h) => h.count_from_house)).toEqual(e.countFromHouse)
    expect(x.lagna.houses.map((h) => h.dusthana_from)).toEqual([null, null, 12, null, null, null, null, null, null, null, null, null])
    expect(x.lagna.houses[1]?.occupants).toEqual(['Ve', 'Su', 'Ma', 'Me'])
    expect(x.lagna.terminals).toEqual(e.terminals)
    expect(x.lagna.terminal_of).toEqual(e.terminalOf)
    expect(x.lagna.exchanges).toEqual([])
    // the Moon is in Cancer, the Lagna sign: the same table with the other source
    expect({ ...x.moon, reference: 'lagna', source: x.lagna.source }).toEqual(x.lagna)
    expect(x.lagna.source).toBe(SPEC_SOURCE.lagna)
    expect(x.moon.source).toBe(SPEC_SOURCE.moon)
  })

  it('names the exchange of the second chart by its yoga item under both references (OV-D-07)', () => {
    const chart = computeChart(stateInput('secondChart'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const x = bhaveshaExtDump({ id: 'secondChart', chart, dumpSettings: undefined, case: null })
    expect(x.lagna.exchanges).toEqual([{ a: 9, b: 11, yoga_key: 'parivartana:Ma-Sa' }])
    expect(x.moon.exchanges).toEqual([{ a: 5, b: 7, yoga_key: 'parivartana:Ma-Sa' }])
  })

  it('a chart without bhavesha is an error of the section', () => {
    const { bhavesha: _bhavesha, ...chart } = computeChart(stateInput('reference'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    expect(() => bhaveshaExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })).toThrow(/bhavesha was not computed/)
  })
})
