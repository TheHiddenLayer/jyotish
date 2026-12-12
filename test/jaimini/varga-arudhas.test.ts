// spec jaimini-misc §7.4 varga ārūḍhas: T-VA VA-S1..S5 [SCRIPT] on C-A and Delhi 2000 (display §13.3 Chart A), and
// the §7.4 rules (varga signs for rules 0-4, vargaDeg with the node reversal for rule 5, nodes not assumed 7 signs
// apart, ulHouse per varga lagna, every charted varga, the vargaDeg invariant). The published T-VA rows are in
// e8-external.test.ts.
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ArudhaSet, CalcSettings, ChartWarning, GeoPosition, PlanetId, VargaChart, VargaKey, VargasResult } from '@shared/types'
import { bodyPositions, initEphemeris, lagnaAndMc, sweJulday } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import { ALL_VARGA_KEYS, computeVargas, vargaPosition } from '@engine/vargas'
import { JaiminiError, arudhaPadas, arudhaSetFromPlaces, coLordFromPlaces, computeVargaArudhas, vargaArudhaSet, type ArudhaPlace } from '@engine/jaimini'
import { sg } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const DEF = mergeCalcSettings({})
const PIDS: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

interface Built {
  lons: Record<PlanetId, number>
  asc: number
  d1: ArudhaSet
  vargas: VargasResult
}

function build(jdUt: number, geo: GeoPosition, s: CalcSettings): Built {
  const b = bodyPositions(jdUt, geo, s)
  const lons = {} as Record<PlanetId, number>
  for (const p of PIDS) lons[p] = b[p].lon
  const asc = lagnaAndMc(jdUt, geo, s).lagna
  const warnings: ChartWarning[] = []
  const vargas = computeVargas({ points: { As: asc, ...lons }, settings: s, warnings })
  const d1 = arudhaPadas(Math.floor(asc / 30), lons, s)
  return { lons, asc, d1, vargas }
}

const names = (set: ArudhaSet): string[] => set.padas.map((p) => ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'][p.sign] ?? '?')

let CA: Built
let DELHI: Built
beforeAll(() => {
  // C-A: 1947-08-15 00:00 IST, New Delhi (jaimini-misc §13); Delhi 2000: 2000-01-01 17:30 IST (display §13.3 Chart A)
  CA = build(sweJulday(1947, 8, 14, 18.5), { lat: 28.6139, lon: 77.209, elevation: 0 }, DEF)
  DELHI = build(2451545.0, { lat: 28.6139, lon: 77.209, elevation: 0 }, DEF)
})

describe('T-VA SCRIPT vectors', () => {
  it('VA-S1 C-A D9: lagna Pi; Cn Le Vi Ar Vi Li Cp Cp Aq Li Li Sg (UL Sg); Sc → KE (rule 1), Aq → SA (rule 0)', () => {
    const r = vargaArudhaSet(CA.vargas.charts.D9 as VargaChart, DEF)
    expect(CA.vargas.charts.D9?.lagnaSign).toBe(sg('Pi'))
    expect(names(r)).toEqual(['Cn', 'Le', 'Vi', 'Ar', 'Vi', 'Li', 'Cp', 'Cp', 'Aq', 'Li', 'Li', 'Sg'])
    expect([r.al, r.ul, r.ulHouse]).toEqual([sg('Cn'), sg('Sg'), 12])
    expect([r.coLords.scorpio.lord, r.coLords.scorpio.rule]).toEqual(['Ke', 1])
    expect([r.coLords.aquarius.lord, r.coLords.aquarius.rule]).toEqual(['Sa', 0])
  })

  it('VA-S2 C-A D10: lagna Pi; Ge Sg Pi Le Li Ar Ta Cn Aq Vi Ta Ar (UL Ar); Sc → MA (rule 5), Aq → SA (rule 0)', () => {
    const chart = CA.vargas.charts.D10 as VargaChart
    const r = vargaArudhaSet(chart, DEF)
    expect(chart.lagnaSign).toBe(sg('Pi'))
    expect(names(r)).toEqual(['Ge', 'Sg', 'Pi', 'Le', 'Li', 'Ar', 'Ta', 'Cn', 'Aq', 'Vi', 'Ta', 'Ar'])
    expect(r.ul).toBe(sg('Ar'))
    expect([r.coLords.scorpio.lord, r.coLords.scorpio.rule]).toEqual(['Ma', 5])
    expect([r.coLords.aquarius.lord, r.coLords.aquarius.rule]).toEqual(['Sa', 0])
    // MA and KE share Le in this D10, so no pada depends on rule 5
    expect(chart.positions.Ma?.sign).toBe(sg('Le'))
    expect(chart.positions.Ke?.sign).toBe(sg('Le'))
  })

  it('VA-S3 Delhi 2000 D9: lagna Aq; Sc Ta Ge Cp Pi Sc Ta Sg Le Vi Le Pi (UL Pi); Sc → KE (rule 0), Aq → SA (rule 1)', () => {
    const chart = DELHI.vargas.charts.D9 as VargaChart
    const r = vargaArudhaSet(chart, DEF)
    expect(chart.lagnaSign).toBe(sg('Aq'))
    expect(names(r)).toEqual(['Sc', 'Ta', 'Ge', 'Cp', 'Pi', 'Sc', 'Ta', 'Sg', 'Le', 'Vi', 'Le', 'Pi'])
    expect(r.ul).toBe(sg('Pi'))
    expect([r.coLords.scorpio.lord, r.coLords.scorpio.rule]).toEqual(['Ke', 0])
    expect([r.coLords.aquarius.lord, r.coLords.aquarius.rule]).toEqual(['Sa', 1])
  })

  it('VA-S4 Delhi 2000 D10: lagna Sc; Cn Le Ta Ar Ta Aq Cp Li Li Sc Cn Le (UL Le); Sc → MA by rule 5 on vargaDeg; KE would give AL Cp', () => {
    const chart = DELHI.vargas.charts.D10 as VargaChart
    const r = vargaArudhaSet(chart, DEF)
    expect(chart.lagnaSign).toBe(sg('Sc'))
    expect(names(r)).toEqual(['Cn', 'Le', 'Ta', 'Ar', 'Ta', 'Aq', 'Cp', 'Li', 'Li', 'Sc', 'Cn', 'Le'])
    expect(r.ul).toBe(sg('Le'))
    expect([r.coLords.scorpio.lord, r.coLords.scorpio.rule]).toEqual(['Ma', 5])
    expect([r.coLords.aquarius.lord, r.coLords.aquarius.rule]).toEqual(['Sa', 1])
    // §7.4: MA 11°06′03″ in Pi against KE 21°52′27″ in Sg (advancement 30 − d = 8°07′33″)
    const ma = chart.positions.Ma
    const ke = chart.positions.Ke
    expect([ma?.sign, ke?.sign]).toEqual([sg('Pi'), sg('Sg')])
    expect(Math.abs((ma?.vargaDeg ?? NaN) - (11 + 6 / 60 + 3 / 3600)) * 3600).toBeLessThan(1)
    expect(Math.abs((ke?.vargaDeg ?? NaN) - (21 + 52 / 60 + 27 / 3600)) * 3600).toBeLessThan(1)
    // the counterfactual: the same varga with KE forced as the Scorpio lord (rule-5 comparison without the reversal)
    const places = {} as Record<PlanetId, ArudhaPlace>
    for (const p of PIDS) places[p] = { sign: chart.positions[p]?.sign ?? NaN, deg: chart.positions[p]?.vargaDeg ?? NaN }
    const noReversal = { ...places, Ke: { sign: places.Ke.sign, deg: 30 - places.Ke.deg } }
    expect(coLordFromPlaces(7, noReversal, DEF).lord).toBe('Ke')
    expect(arudhaSetFromPlaces(chart.lagnaSign, noReversal, DEF).al).toBe(sg('Cp'))
  })

  it.each([
    ['C-A', () => CA],
    ['Delhi 2000', () => DELHI],
  ] as const)('VA-S5 %s: one set per charted varga; byVarga.D1 deep-equals the top-level set', (_n, get) => {
    const c = get()
    const by = computeVargaArudhas(c.d1, c.vargas, DEF)
    expect(Object.keys(by)).toEqual(Object.keys(c.vargas.charts))
    expect(Object.keys(by)).toEqual(ALL_VARGA_KEYS.filter((k) => k !== 'D150'))
    const { padas, al, ul, ulHouse, coLords } = c.d1
    expect(by.D1).toEqual({ padas, al, ul, ulHouse, coLords })
    // the D1 varga chart gives the same set when recomputed from its positions (vargaDeg = degree in sign)
    expect(vargaArudhaSet(c.vargas.charts.D1 as VargaChart, DEF)).toEqual(by.D1)
  })
})

describe('§7.4 rules', () => {
  it('every charted varga gets a set, experimental D150 included', () => {
    const s = mergeCalcSettings({ vargas: { experimental: true } })
    const c = build(2451545.0, { lat: 28.6139, lon: 77.209, elevation: 0 }, s)
    expect(c.vargas.charts.D150).toBeDefined()
    const by = computeVargaArudhas(c.d1, c.vargas, s)
    expect(Object.keys(by)).toEqual(ALL_VARGA_KEYS as string[])
    for (const k of ALL_VARGA_KEYS) expect(by[k]?.padas).toHaveLength(12)
  })

  it('ulHouse per varga lagna under byLagnaParity: A2 for an even varga lagna, A12 for an odd one', () => {
    const s = mergeCalcSettings({ jaimini: { arudha: { upapadaHouse: 'byLagnaParity' } } })
    const by = computeVargaArudhas(arudhaPadas(Math.floor(DELHI.asc / 30), DELHI.lons, s), DELHI.vargas, s)
    let even = 0
    let odd = 0
    for (const k of Object.keys(DELHI.vargas.charts) as VargaKey[]) {
      const lagna = DELHI.vargas.charts[k]?.lagnaSign ?? NaN
      const set = by[k] as ArudhaSet
      const want = lagna % 2 === 1 ? 2 : 12 // sign index odd = even sign (Ta, Cn, ...)
      expect(set.ulHouse, k).toBe(want)
      expect(set.ul, k).toBe(set.padas[want - 1]?.sign)
      if (want === 2) even++
      else odd++
    }
    expect(even).toBeGreaterThan(0)
    expect(odd).toBeGreaterThan(0)
    // Delhi 2000 D1 lagna Ge (odd): A12; D10 lagna Sc (even): A2
    expect(by.D1?.ulHouse).toBe(12)
    expect(by.D10?.ulHouse).toBe(2)
  })

  it('nodes are read from their own varga positions; they need not be 7 signs apart', () => {
    // find a varga of C-A or Delhi 2000 where RA and KE are not opposite, and check the set used their own signs
    let seen = 0
    for (const c of [CA, DELHI]) {
      for (const k of Object.keys(c.vargas.charts) as VargaKey[]) {
        const ch = c.vargas.charts[k] as VargaChart
        const ra = ch.positions.Ra?.sign ?? NaN
        const ke = ch.positions.Ke?.sign ?? NaN
        if ((ra + 6) % 12 === ke) continue
        seen++
        const set = vargaArudhaSet(ch, DEF)
        // A pada whose lord is KE (Sc house with KE chosen) is counted from KE's own varga sign
        const places = {} as Record<PlanetId, ArudhaPlace>
        for (const p of PIDS) places[p] = { sign: ch.positions[p]?.sign ?? NaN, deg: ch.positions[p]?.vargaDeg ?? NaN }
        expect(set).toEqual(arudhaSetFromPlaces(ch.lagnaSign, places, DEF))
      }
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('rule 5 reads vargaDeg (RA/KE reversed), never the D1 degree', () => {
    // Sc house, MA and KE tied through rules 0-4 in mirrored positions: rule 5 decides on the varga degree
    const base: Record<PlanetId, ArudhaPlace> = {
      Su: { sign: 0, deg: 1 },
      Mo: { sign: 0, deg: 2 },
      Ma: { sign: 2, deg: 10 },
      Me: { sign: 0, deg: 3 },
      Ju: { sign: 0, deg: 4 },
      Ve: { sign: 0, deg: 5 },
      Sa: { sign: 0, deg: 6 },
      Ra: { sign: 4, deg: 7 },
      Ke: { sign: 11, deg: 25 },
    }
    // MA in Ge (dual) vs KE in Pi (dual), no co-tenants, neither aspected differently, neither exalted under bphs47
    const a = coLordFromPlaces(7, base, DEF)
    expect(a).toMatchObject({ lord: 'Ma', rule: 5 }) // MA 10 > KE 30 − 25 = 5
    const b = coLordFromPlaces(7, { ...base, Ke: { sign: 11, deg: 15 } }, DEF)
    expect(b).toMatchObject({ lord: 'Ke', rule: 5 }) // KE 30 − 15 = 15 > MA 10
  })

  it('a varga position without vargaDeg is an INTERNAL invariant violation, never a silent fallback', () => {
    const chart = structuredClone(DELHI.vargas.charts.D9 as VargaChart)
    const ke = chart.positions.Ke
    if (ke === undefined) throw new Error('fixture')
    delete ke.vargaDeg
    expect(() => vargaArudhaSet(chart, DEF)).toThrow(JaiminiError)
    try {
      vargaArudhaSet(chart, DEF)
    } catch (e) {
      expect((e as JaiminiError).code).toBe('INTERNAL')
    }
    const noRa = structuredClone(DELHI.vargas.charts.D9 as VargaChart)
    delete noRa.positions.Ra
    expect(() => vargaArudhaSet(noRa, DEF)).toThrow(/no position for Ra/)
  })

  it('vargaArudhaSet equals the §7.1 set on (varga sign, vargaDeg) from vargaPosition', () => {
    for (const key of ['D3', 'D16', 'D30', 'D60'] as const) {
      const chart = DELHI.vargas.charts[key] as VargaChart
      const places = {} as Record<PlanetId, ArudhaPlace>
      for (const p of PIDS) {
        const v = vargaPosition(DELHI.lons[p], key, DEF)
        places[p] = { sign: v.sign, deg: v.vargaDeg ?? NaN }
      }
      expect(vargaArudhaSet(chart, DEF)).toEqual(arudhaSetFromPlaces(chart.lagnaSign, places, DEF))
    }
  })
})
