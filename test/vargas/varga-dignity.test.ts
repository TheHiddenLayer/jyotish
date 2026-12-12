/**
 * Varga dignity (vargas §1.5): the record of `vargaDignity`, its display precedence, the D1 invariant against
 * jaimini-misc §2.4, the identity of its relations with `DignityResult.relationships`, and its attachment to
 * `VargaPosition.dignity` by `computeVargas` / `computeChart`. Expected values are read from the spec tables (copied
 * verbatim in ./spec-tables) or derived by hand from the rules quoted next to them.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartWarning, PlanetId, SevenPlanetId, VargaKey, VargaPointId } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { computeRelationships, dignityOf, grahaSignFlags, nodeDignitySigns, signDignityFlags, vargaDignity } from '@engine/dignity'
import { ALL_VARGA_KEYS, computeVargas, isGoodVargaSign, vargaSign } from '@engine/vargas'
import { computeChart, initEphemeris } from '@engine/index'
import { VARGA_DIGNITY_SIGNS } from './spec-tables'
import { cell, dms, parseTable, rng, signOf } from './md'

initEphemeris(resolve('resources/ephe'))

const S = DEFAULT_CALC_SETTINGS
const SCOPES = ['bphsSplit', 'wholeSign'] as const
const NODE_SCHEMES = ['bphs47', 'bphs47AltOwn', 'pvr', 'none'] as const
const MODES = ['panchadha', 'naisargika'] as const
const withD = (d: Partial<CalcSettings['jaimini']['dignity']>): CalcSettings => mergeCalcSettings({ jaimini: { dignity: d } })
const ALL_SETTINGS: { name: string; settings: CalcSettings }[] = SCOPES.flatMap((exaltationScope) =>
  NODE_SCHEMES.flatMap((nodeScheme) =>
    MODES.map((relationshipMode) => ({
      name: `${exaltationScope}/${nodeScheme}/${relationshipMode}`,
      settings: withD({ exaltationScope, nodeScheme, relationshipMode }),
    })),
  ),
)

/** Sidereal longitudes of a random chart (Ke opposite Ra) and the D1 signs of the seven grahas. */
function randomChart(r: () => number): { lons: Record<PlanetId, number>; asc: number; d1: Record<SevenPlanetId, number> } {
  const lons = {} as Record<PlanetId, number>
  for (const p of SEVEN_PLANET_IDS) lons[p] = r() * 360
  lons.Ra = r() * 360
  lons.Ke = (lons.Ra + 180) % 360
  const d1 = {} as Record<SevenPlanetId, number>
  for (const p of SEVEN_PLANET_IDS) d1[p] = Math.floor(lons[p] / 30)
  return { lons, asc: r() * 360, d1 }
}

const vargasOf = (lons: Record<PlanetId, number>, asc: number, settings: CalcSettings): ReturnType<typeof computeVargas> => {
  const points: Partial<Record<VargaPointId, number>> = { As: asc, ...lons }
  return computeVargas({ points, settings, warnings: [] as ChartWarning[] })
}
const recOf = (v: ReturnType<typeof computeVargas>, key: VargaKey, p: PlanetId): NonNullable<ReturnType<typeof vargaDignity>> => {
  const d = v.charts[key]?.positions[p]?.dignity
  if (d === undefined || d === null) throw new Error(`no dignity for ${p} in ${key}`)
  return d
}

describe('vargas §1.5.1 sign tables (every cell) and sign-level booleans', () => {
  const { header, body } = parseTable(VARGA_DIGNITY_SIGNS)
  it('header and seven rows', () => {
    expect(header).toEqual(['p', 'EXALT_SIGN', 'DEBIL_SIGN', 'MT_SIGN', 'OWN'])
    expect(body.map((r) => cell(r, 0))).toEqual([...SEVEN_PLANET_IDS])
  })
  it.each(body.map((r) => [cell(r, 0), r] as const))('%s in all 12 signs', (code, row) => {
    const p = code as SevenPlanetId
    const exalt = signOf(cell(row, 1))
    const debil = signOf(cell(row, 2))
    const mt = signOf(cell(row, 3))
    const own = cell(row, 4).split(',').map(signOf)
    expect(debil).toBe((exalt + 6) % 12) // DEBIL_SIGN = EXALT_SIGN + 6
    for (let s = 0; s < 12; s++) {
      const expected = { inExaltSign: s === exalt, inDebilSign: s === debil, inMtSign: s === mt, inOwnSign: own.includes(s) }
      expect([p, s, grahaSignFlags(p, s)]).toEqual([p, s, expected])
      for (const { settings } of ALL_SETTINGS) {
        expect(signDignityFlags(p, s, settings)).toEqual(expected) // the seven grahas ignore nodeScheme
        const rec = vargaDignity(p, s, { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }, settings)
        expect({ inExaltSign: rec.inExaltSign, inDebilSign: rec.inDebilSign, inMtSign: rec.inMtSign, inOwnSign: rec.inOwnSign }).toEqual(expected)
      }
    }
  })
  it('nodes: the four booleans follow jaimini-misc §2.3 for the chart’s nodeScheme; all false under none', () => {
    for (const scheme of NODE_SCHEMES) {
      const settings = withD({ nodeScheme: scheme })
      for (const n of ['Ra', 'Ke'] as const) {
        const nd = nodeDignitySigns(n, scheme)
        for (let s = 0; s < 12; s++) {
          const rec = vargaDignity(n, s, {}, settings)
          const expected =
            nd === null
              ? { inExaltSign: false, inDebilSign: false, inMtSign: false, inOwnSign: false }
              : { inExaltSign: s === nd.exalt, inDebilSign: s === nd.debil, inMtSign: s === nd.mt, inOwnSign: nd.own.includes(s) }
          expect([scheme, n, s, rec.inExaltSign, rec.inDebilSign, rec.inMtSign, rec.inOwnSign]).toEqual([
            scheme, n, s, expected.inExaltSign, expected.inDebilSign, expected.inMtSign, expected.inOwnSign,
          ])
          expect([rec.naisargika, rec.tatkalika, rec.compound, rec.partition]).toEqual([null, null, null, null])
          const any = expected.inExaltSign || expected.inDebilSign || expected.inMtSign || expected.inOwnSign
          if (!any) expect(rec.display).toBe('none')
        }
      }
    }
  })
  it('properties: inOwnSign ⇔ lord == p (seven); a node is never a lord; debilitation never joins another boolean', () => {
    for (let s = 0; s < 12; s++) {
      for (const p of SEVEN_PLANET_IDS) {
        const rec = vargaDignity(p, s, { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }, S)
        expect([p, s, rec.inOwnSign]).toEqual([p, s, rec.lord === p])
        if (rec.inDebilSign) expect([p, s, rec.inExaltSign || rec.inMtSign || rec.inOwnSign]).toEqual([p, s, false])
      }
      for (const scheme of NODE_SCHEMES) {
        for (const n of ['Ra', 'Ke'] as const) {
          const rec = vargaDignity(n, s, {}, withD({ nodeScheme: scheme }))
          expect((SEVEN_PLANET_IDS as readonly string[]).includes(rec.lord)).toBe(true)
          if (rec.inDebilSign) expect([scheme, n, s, rec.inExaltSign || rec.inMtSign || rec.inOwnSign]).toEqual([scheme, n, s, false])
        }
      }
    }
    // §1.5.1 examples of several booleans at once
    const f = (p: SevenPlanetId, s: string): boolean[] => {
      const x = grahaSignFlags(p, signOf(s))
      return [x.inExaltSign, x.inMtSign, x.inOwnSign]
    }
    expect(f('Me', 'Vi')).toEqual([true, true, true])
    expect(f('Mo', 'Ta')).toEqual([true, true, false])
    for (const [p, s] of [['Su', 'Le'], ['Ma', 'Ar'], ['Ju', 'Sg'], ['Ve', 'Li'], ['Sa', 'Aq']] as const) expect(f(p, s)).toEqual([false, true, true])
    const ke = signDignityFlags('Ke', signOf('Sc'), withD({ nodeScheme: 'bphs47' }))
    expect([ke.inExaltSign, ke.inOwnSign]).toEqual([true, true])
  })
  it('§8 good varga (ownExaltMt) is exactly the record’s own, exaltation or MT sign', () => {
    for (const p of SEVEN_PLANET_IDS) {
      for (let s = 0; s < 12; s++) {
        const rec = vargaDignity(p, s, { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }, S)
        expect([p, s, isGoodVargaSign(p, s, 'ownExaltMt')]).toEqual([p, s, rec.inOwnSign || rec.inExaltSign || rec.inMtSign])
      }
    }
  })
})

describe('vargas §1.5.1–§1.5.3 relations', () => {
  it('lord, naisargika, tatkalika from the D1 signs, compound (hand-derived)', () => {
    // Venus in Cp (lord Saturn). D1: Venus Cp, Saturn Li (10th from Cp) → temporal friend; BPHS 3.55 Ve→Sa friend.
    const d1 = { Ve: 9, Sa: 6, Mo: 4 }
    expect(vargaDignity('Ve', 9, d1, S)).toEqual({
      inExaltSign: false, inDebilSign: false, inMtSign: false, inOwnSign: false,
      lord: 'Sa', naisargika: 'friend', tatkalika: 'friend', compound: 'greatFriend', partition: null, display: 'greatFriend',
    })
    // the same Venus with its D9 in Cn (lord Moon): Ve→Mo enemy; the Moon in Le is the 8th from Venus's D1 Cp → enemy.
    expect(vargaDignity('Ve', 3, d1, S)).toMatchObject({ lord: 'Mo', naisargika: 'enemy', tatkalika: 'enemy', compound: 'greatEnemy', display: 'greatEnemy' })
    // Scorpio is Mars's, Aquarius Saturn's (single Parashari lord, §1.1), never a node
    expect(vargaDignity('Su', signOf('Sc'), { Su: 0, Ma: 0 }, S).lord).toBe('Ma')
    expect(vargaDignity('Su', signOf('Aq'), { Su: 0, Sa: 0 }, S).lord).toBe('Sa')
  })
  it('relationshipMode naisargika changes only the label; compound is computed in every mode', () => {
    const d1 = { Ve: 9, Sa: 6, Mo: 4 }
    const nat = withD({ relationshipMode: 'naisargika' })
    expect(vargaDignity('Ve', 3, d1, nat)).toMatchObject({ naisargika: 'enemy', tatkalika: 'enemy', compound: 'greatEnemy', display: 'enemy' })
    expect(vargaDignity('Ve', 9, d1, nat)).toMatchObject({ compound: 'greatFriend', display: 'friend' })
  })
  it('lord == p: own sign, all relations null', () => {
    expect(vargaDignity('Ju', signOf('Pi'), {}, S)).toMatchObject({ lord: 'Ju', inOwnSign: true, naisargika: null, tatkalika: null, compound: null, display: 'own' })
  })
  it('§1.5.4 identity with DignityResult.relationships (from D1) in every varga, random charts', () => {
    const r = rng(7001)
    for (let k = 0; k < 40; k++) {
      const { lons, asc, d1 } = randomChart(r)
      const rel = computeRelationships(d1)
      const v = vargasOf(lons, asc, S)
      for (const key of ALL_VARGA_KEYS) {
        if (v.charts[key] === undefined) continue
        for (const p of SEVEN_PLANET_IDS) {
          const rec = recOf(v, key, p)
          if (rec.lord === p) {
            expect([rec.naisargika, rec.tatkalika, rec.compound]).toEqual([null, null, null])
            continue
          }
          expect([key, p, rec.naisargika, rec.tatkalika, rec.compound]).toEqual([
            key, p, rel.natural[p][rec.lord], rel.temporal[p][rec.lord], rel.compound[p][rec.lord],
          ])
        }
      }
    }
  })
  it('vargaDignity rejects inputs it cannot read (no silent default)', () => {
    expect(() => vargaDignity('Su', 12, {}, S)).toThrow(RangeError)
    expect(() => vargaDignity('Su', 1.5, {}, S)).toThrow(RangeError)
    expect(() => vargaDignity('Su', -1, {}, S)).toThrow(RangeError)
    expect(() => vargaDignity('Ve', 9, { Ve: 9 }, S)).toThrow(/D1 signs of Ve and Sa/)
    expect(() => vargaDignity('Ve', 9, { Sa: 6 }, S)).toThrow(/D1 signs of Ve and Sa/)
    expect(() => vargaDignity('Ve', 9, { Ve: 9, Sa: 6 }, S, 250)).toThrow(/not in sign 9/)
    expect(() => vargaDignity('Ve', 8, { Ve: 9, Sa: 6, Ju: 8 }, S, 250)).toThrow(/D1 sign of Ve is 9/)
  })
})

describe('vargas §1.5.2 display precedence', () => {
  const D1_ALL0 = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }
  it('outside D1 the reading is sign level (NS CAN-028 fixtures)', () => {
    expect(vargaDignity('Mo', signOf('Ta'), D1_ALL0, S).display).toBe('exalted') // Moon in Ta in D9
    expect(vargaDignity('Me', signOf('Vi'), D1_ALL0, S).display).toBe('exalted') // exalted before MT and own
    expect(vargaDignity('Ju', signOf('Sg'), D1_ALL0, S).display).toBe('moolatrikona') // MT before own
    expect(vargaDignity('Su', signOf('Le'), D1_ALL0, S).display).toBe('moolatrikona') // §12 item 11
    expect(vargaDignity('Sa', signOf('Ar'), D1_ALL0, S).display).toBe('debilitated')
    for (const p of SEVEN_PLANET_IDS) {
      for (let s = 0; s < 12; s++) expect(vargaDignity(p, s, D1_ALL0, S).partition).toBeNull()
    }
  })
  it('D1 partition from the BPHS 3.51–54 degree ranges (natalLon given)', () => {
    const d1 = (p: SevenPlanetId, lon: number): Record<SevenPlanetId, number> => ({ ...D1_ALL0, [p]: Math.floor(lon / 30) })
    const rec = (p: SevenPlanetId, lon: number, st = S): ReturnType<typeof vargaDignity> => vargaDignity(p, Math.floor(lon / 30), d1(p, lon), st, lon)
    expect([rec('Mo', 30 + 15).partition, rec('Mo', 30 + 15).display]).toEqual(['moolatrikona', 'moolatrikona']) // Moon Ta 15°
    expect([rec('Me', 150 + 25).partition, rec('Me', 150 + 25).display]).toEqual(['own', 'own']) // Mercury Vi 25°
    expect(rec('Mo', 30 + 1).partition).toBe('exalted')
    expect(rec('Me', 150 + 17).partition).toBe('moolatrikona')
    expect(rec('Ju', 240 + 29.8).partition).toBe('own') // Sg [10°, 30°)
    expect(rec('Ju', 240 + 5).partition).toBe('moolatrikona')
    expect(rec('Su', 190).partition).toBeNull() // debilitated: not a partition
    expect(rec('Su', 190).display).toBe('debilitated')
    const whole = withD({ exaltationScope: 'wholeSign' })
    expect(rec('Mo', 30 + 15, whole).partition).toBe('exalted')
    // nodes: no partition, even in D1
    expect(vargaDignity('Ra', 1, {}, S, 45).partition).toBeNull()
  })
})

describe('plan-fixes E7 varga-dignity tests', () => {
  /** A chart whose graha `p` is at `lon`, the others spread out. */
  const chartWith = (p: SevenPlanetId, lon: number): ReturnType<typeof computeVargas> => {
    const lons: Record<PlanetId, number> = { Su: 100, Mo: 130, Ma: 160, Me: 190, Ju: 220, Ve: 250, Sa: 280, Ra: 310, Ke: 130 }
    lons[p] = lon
    return vargasOf(lons, 15, S)
  }
  it('Moon with D9 in Taurus → exalted', () => {
    const lon = dms(5) // Ar 5°: Aries navamsas start at Ar, part 1 = Ta
    expect(vargaSign(lon, 'D9', S)).toBe(signOf('Ta'))
    const v = chartWith('Mo', lon)
    expect(recOf(v, 'D9', 'Mo')).toMatchObject({ inExaltSign: true, inMtSign: true, display: 'exalted' })
    // D1: Moon in Ar, lord Mars in Vi (the 6th): natural neutral (BPHS 3.55), temporal enemy → enemy
    expect(recOf(v, 'D1', 'Mo').display).toBe('enemy')
  })
  it('Mercury at Taurus 27° → D9 Virgo → exalted', () => {
    const lon = 30 + 27
    expect(vargaSign(lon, 'D9', S)).toBe(signOf('Vi'))
    expect(recOf(chartWith('Me', lon), 'D9', 'Me')).toMatchObject({ inExaltSign: true, inMtSign: true, inOwnSign: true, display: 'exalted' })
  })
  it('Saturn debilitated in D1 (Ar 15°) with D9 in Leo: no debilitated marker in D9', () => {
    const lon = 15
    expect(vargaSign(lon, 'D9', S)).toBe(signOf('Le'))
    const v = chartWith('Sa', lon)
    expect(recOf(v, 'D1', 'Sa')).toMatchObject({ inDebilSign: true, partition: null, display: 'debilitated' })
    // D9 Le, lord Sun: Sa→Su natural enemy (BPHS 3.55); Sun D1 Cn is the 4th from Saturn's Ar → temporal friend → neutral
    expect(recOf(v, 'D9', 'Sa')).toEqual({
      inExaltSign: false, inDebilSign: false, inMtSign: false, inOwnSign: false,
      lord: 'Su', naisargika: 'enemy', tatkalika: 'friend', compound: 'neutral', partition: null, display: 'neutral',
    })
  })
  it('Venus with D9 in Virgo → debilitated (Delhi 2000, computeChart)', () => {
    const DELHI: ChartInput = {
      name: 'Delhi 2000',
      dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
      place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const c = computeChart(DELHI, S)
    const ve = c.vargas.charts.D9?.positions.Ve
    expect(ve?.sign).toBe(signOf('Vi'))
    expect(ve?.dignity).toMatchObject({ inDebilSign: true, partition: null, display: 'debilitated' })
    // every charted varga: nine grahas carry a record, every other point null; D1 display == DignityResult.dignity
    for (const key of ALL_VARGA_KEYS) {
      const ch = c.vargas.charts[key]
      if (ch === undefined) continue
      for (const [id, pos] of Object.entries(ch.positions)) {
        if ((PLANET_IDS as readonly string[]).includes(id)) expect([key, id, pos.dignity === null || pos.dignity === undefined]).toEqual([key, id, false])
        else expect([key, id, pos.dignity]).toEqual([key, id, null])
      }
    }
    for (const p of PLANET_IDS) expect([p, c.vargas.charts.D1?.positions[p]?.dignity?.display]).toEqual([p, c.dignity.dignity[p]])
  })
})

describe('vargas §1.5.2 D1 invariant: display == jaimini-misc §2.4 dignityOf (random charts × every setting)', () => {
  it.each(ALL_SETTINGS)('$name', ({ settings }) => {
    const r = rng(4242)
    for (let k = 0; k < 60; k++) {
      const { lons, asc } = randomChart(r)
      const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, Math.floor(lons[p] / 30)])) as Record<PlanetId, number>
      const v = vargasOf(lons, asc, settings)
      for (const p of PLANET_IDS) expect([k, p, recOf(v, 'D1', p).display]).toEqual([k, p, dignityOf(p, lons[p], signs, settings)])
    }
  })
  it('degree-range edges: MT and exaltation boundaries of the Moon, Mercury and every MT range', () => {
    for (const { settings } of ALL_SETTINGS) {
      for (const lon of [33 - 1e-9, 33, 150 + 15 - 1e-9, 165, 170 - 1e-9, 170, 120, 130 - 1e-9, 130, 0, 20, 240, 250, 180, 195, 300, 320]) {
        const lons: Record<PlanetId, number> = { Su: lon, Mo: lon, Ma: lon, Me: lon, Ju: lon, Ve: lon, Sa: lon, Ra: lon, Ke: (lon + 180) % 360 }
        const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, Math.floor(lons[p] / 30)])) as Record<PlanetId, number>
        const v = vargasOf(lons, 0, settings)
        for (const p of PLANET_IDS) expect([lon, p, recOf(v, 'D1', p).display]).toEqual([lon, p, dignityOf(p, lons[p], signs, settings)])
      }
    }
  })
})

describe('computeVargas attaches the record', () => {
  it('nine grahas in every charted varga, null for the Lagna and other points; varga sign = position sign', () => {
    const r = rng(99)
    const { lons, asc, d1 } = randomChart(r)
    const points: Partial<Record<VargaPointId, number>> = { As: asc, HL: 123.4, Md: 211.1, ...lons }
    const v = computeVargas({ points, settings: S, warnings: [] })
    for (const key of ALL_VARGA_KEYS) {
      const ch = v.charts[key]
      if (ch === undefined) continue
      expect(ch.positions.As?.dignity).toBeNull()
      expect(ch.positions.HL?.dignity).toBeNull()
      expect(ch.positions.Md?.dignity).toBeNull()
      for (const p of PLANET_IDS) {
        const pos = ch.positions[p]
        expect(pos?.dignity).toEqual(vargaDignity(p, pos?.sign ?? -1, d1, S, key === 'D1' ? lons[p] : undefined))
      }
    }
  })
})
