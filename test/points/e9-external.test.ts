// Every external vector of test/fixtures/external/E9.json (spec docs/spec/points.md §11.1) against the engine.
// Expected values come from the fixture (JHora output, Uttara Kalāmṛta, BPHS tr. Santhanam / Sharma, PVR, web worked
// examples), never from this code. 'derivedFromRule' and 'contrast' blocks are hand applications of a quoted rule,
// labelled as such in the fixture; 'completion' blocks only park grahas that no asserted entry reads.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ArgalaEntry, CalcSettings, ChartResult, DeepPartial, PlanetId, SignIndex } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { argalaAtSign, argalaMalefics, computeArgala, type ArgalaSettings } from '@engine/argala'
import { computeChartForInstant } from '@engine/chart'
import { initEphemeris, sweDeltaTSeconds } from '@engine/ephemeris'
import { signedDiff } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import {
  avayogiPoint,
  beejaSphuta,
  bhriguBindu,
  induFromSigns,
  induLagna,
  isPushkaraNavamsa,
  kharaOf,
  kshetraSphuta,
  yogiPoint,
} from '@engine/specialPoints'

interface Deg {
  printed: string
  deg: number
}
interface Vector {
  id: string
  kind: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: { lonDeg?: number }
  derivedFromRule?: Record<string, unknown>
  contrast?: Record<string, unknown>
}
interface Birth {
  ut: string
  utcOffset: string
  place: { lat: number; lon: number }
}

const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E9.json'), 'utf8')) as { package: string; vectors: Vector[] }
const vectorsOf = (kind: string): Vector[] => FIX.vectors.filter((v) => v.kind === kind)

beforeAll(() => initEphemeris(resolve('resources/ephe')))

// ---------------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------------

/** A fixture settings patch with dotted keys ({"core.nodes.type": "true"}) as a nested CalcSettings patch. */
function patchOf(dotted: Record<string, unknown> | undefined): DeepPartial<CalcSettings> {
  const out: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(dotted ?? {})) {
    const parts = path.split('.')
    let node = out
    for (const k of parts.slice(0, -1)) node = (node[k] ??= {}) as Record<string, unknown>
    node[parts[parts.length - 1] as string] = value
  }
  return out as DeepPartial<CalcSettings>
}

const argalaSettings = (dotted: Record<string, unknown> | undefined): ArgalaSettings => mergeCalcSettings(patchOf(dotted)).points.argala

/** The chart of a fixture birth (UT instant and place; geocentric, so the offset only labels the civil date). */
function chartOf(birth: Birth, dotted: Record<string, unknown> | undefined): ChartResult {
  const [h, m] = birth.utcOffset.replace('+', '').split(':').map(Number) as [number, number]
  const jdUt = Date.parse(birth.ut) / 86_400_000 + 2440587.5
  const settings = mergeCalcSettings(patchOf(dotted))
  return computeChartForInstant({ id: 'E9', jd_ut: jdUt, lat: birth.place.lat, lon: birth.place.lon, alt: 0, tz_offset_hours: h + m / 60 }, settings, sweDeltaTSeconds)
}

function expectLon(actual: number | null, expected: Deg, tol: number | undefined, label: string): void {
  if (tol === undefined) throw new Error(`${label}: vector has no lonDeg tolerance`)
  if (actual === null) throw new Error(`${label}: longitude is null`)
  expect(Math.abs(signedDiff(actual, expected.deg)), `${label} ${actual} vs ${expected.printed}`).toBeLessThanOrEqual(tol)
}

/**
 * Natures for the sign-only argalā charts: the §7.3 rule (`argalaMalefics`) on longitudes placed inside each sign. The
 * fixture's asserted entries read none of the Moon's or Mercury's natures (see each vector's note), so the in-sign
 * degree does not matter; a given `moonWaxing` is checked against it.
 */
function signChart(signs: Record<string, number>): { signs: Record<PlanetId, SignIndex>; malefic: Record<PlanetId, boolean>; lons: Record<PlanetId, number> } {
  const out = {} as Record<PlanetId, SignIndex>
  const lons = {} as Record<PlanetId, number>
  for (const [i, p] of PLANET_IDS.entries()) {
    const s = signs[p]
    if (s === undefined) throw new Error(`no sign for ${p}`)
    out[p] = s
    lons[p] = 30 * s + 1 + 3 * i // distinct in-sign degrees (1°..25°)
  }
  return { signs: out, malefic: argalaMalefics(lons, DEFAULT_CALC_SETTINGS.strength.common), lons }
}

interface ExpectedEntry {
  houses: [number, number]
  signs?: [number, number]
  givers?: PlanetId[]
  obstructors?: PlanetId[]
  outcome?: string
}

function expectEntries(actual: readonly ArgalaEntry[], expected: readonly ExpectedEntry[], label: string): void {
  for (const e of expected) {
    const a = actual.find((x) => x.houses[0] === e.houses[0] && x.houses[1] === e.houses[1])
    if (a === undefined) throw new Error(`${label}: no entry ${JSON.stringify(e.houses)}`)
    const where = `${label} ${JSON.stringify(e.houses)}`
    if (e.signs !== undefined) expect(a.signs, `${where} signs`).toEqual(e.signs)
    if (e.givers !== undefined) expect(a.givers, `${where} givers`).toEqual(e.givers)
    if (e.obstructors !== undefined) expect(a.obstructors, `${where} obstructors`).toEqual(e.obstructors)
    if (e.outcome !== undefined) expect(a.outcome, `${where} outcome`).toBe(e.outcome)
    expect(a.counts, `${where} counts`).toEqual({ givers: a.givers.length, obstructors: a.obstructors.length })
  }
}

// ---------------------------------------------------------------------------------------------------

describe('E9 external vectors: fixture integrity', () => {
  it('has 46 vectors with unique ids, each of a kind tested below', () => {
    expect(FIX.package).toBe('E9')
    expect(FIX.vectors).toHaveLength(46)
    expect(new Set(FIX.vectors.map((v) => v.id)).size).toBe(46)
    const kinds = new Set([
      'induFromLongitudes',
      'induChart',
      'induFromSigns',
      'bhriguBinduFromLongitudes',
      'bhriguBinduChart',
      'yogiFromLongitudes',
      'yogiWorked',
      'sphutaFromLongitudes',
      'kharaFromLongitude',
      'pushkaraFromLongitude',
      'argalaFromSigns',
      'argalaSigns',
      'argalaTable',
    ])
    for (const v of FIX.vectors) expect(kinds.has(v.kind), `${v.id} kind ${v.kind}`).toBe(true)
  })
  // points §12, §10 D-18: the [3,11] obstruction of vipareeta argalā has no external vector. The two vectors that
  // assert it must say so (INTERNAL source NS-2.11), and no other vector may lean on that key.
  it('only E9-AR-06 and E9-AR-08 rest on the INTERNAL North Star key, and the fixture says so', () => {
    const fix = FIX as unknown as { $comment: string; sources: Record<string, string>; vectors: (Vector & { source: { key: string } })[] }
    expect(fix.vectors.filter((v) => v.source.key === 'NS-2.11').map((v) => v.id)).toEqual(['E9-AR-06', 'E9-AR-08'])
    expect(fix.sources['NS-2.11']).toMatch(/^INTERNAL, not external/)
    expect(fix.$comment).toContain('No external vector exists for the [3,11] obstruction')
  })
})

describe('points §1 Indu Lagna (E9-IL-*)', () => {
  for (const v of vectorsOf('induFromLongitudes')) {
    it(`${v.id} from the published Lagna and Moon`, () => {
      const i = v.input as { As: Deg; Mo: Deg }
      const e = v.expected as { sign: number; lon: Deg }
      const il = induLagna(i.As.deg, i.Mo.deg)
      expect(il.sign).toBe(e.sign)
      expectLon(il.lon, e.lon, v.tolerance.lonDeg, v.id)
      expect(il.ruleId).toBe('points.indu.kala')
      expect(il.degreeRule).toBe('points.indu.moonDegree')
    })
  }
  for (const v of vectorsOf('induChart')) {
    it(`${v.id} through computeChart`, () => {
      const i = v.input as { birth: Birth; settings: Record<string, unknown> }
      const e = v.expected as { sign: number; lon: Deg }
      const il = chartOf(i.birth, i.settings).points?.indu
      if (il === undefined) throw new Error('points not computed')
      expect(il.sign).toBe(e.sign)
      expectLon(il.lon, e.lon, v.tolerance.lonDeg, v.id)
    })
  }
  for (const v of vectorsOf('induFromSigns')) {
    const i = v.input as { lagnaSign?: number; moonSign: number; lagnaSignCandidates?: number[] }
    const e = v.expected as { ninthFromLagnaLord: string; ninthFromMoonLord: string; k: number; r: number; sign: number }
    for (const lagnaSign of i.lagnaSignCandidates ?? [i.lagnaSign as number]) {
      it(`${v.id} Lagna sign ${lagnaSign}, Moon sign ${i.moonSign}`, () => {
        const { sign, derivation } = induFromSigns(lagnaSign, i.moonSign)
        expect(derivation.ninthFromLagna.lord).toBe(e.ninthFromLagnaLord)
        expect(derivation.ninthFromMoon.lord).toBe(e.ninthFromMoonLord)
        expect(derivation.k).toBe(e.k)
        expect(derivation.r).toBe(e.r)
        expect(sign).toBe(e.sign)
      })
    }
  }
})

describe('points §2 Bhṛgu Bindu (E9-BB-*)', () => {
  for (const v of vectorsOf('bhriguBinduFromLongitudes')) {
    it(`${v.id} from the published Rahu and Moon`, () => {
      const i = v.input as { Ra: Deg; Mo: Deg }
      const e = v.expected as { sign: number; lon: Deg }
      const bb = bhriguBindu(i.Ra.deg, i.Mo.deg, 'mean')
      expect(bb.sign).toBe(e.sign)
      expectLon(bb.lon, e.lon, v.tolerance.lonDeg, v.id)
    })
  }
  for (const v of vectorsOf('bhriguBinduChart')) {
    it(`${v.id} through computeChart`, () => {
      const i = v.input as { birth: Birth; settings: Record<string, string> }
      const e = v.expected as { sign: number; lon: Deg }
      const bb = chartOf(i.birth, i.settings).points?.bhriguBindu
      if (bb === undefined) throw new Error('points not computed')
      expect(bb.sign).toBe(e.sign)
      expectLon(bb.lon, e.lon, v.tolerance.lonDeg, v.id)
      expect(bb.nodeType).toBe(i.settings['core.nodes.type'])
    })
  }
  it('E9-BB-05 is the forward arc beyond 180° (the "nearer midpoint" reading would be opposite)', () => {
    const v = FIX.vectors.find((x) => x.id === 'E9-BB-05') as Vector
    const bb = chartOf((v.input as { birth: Birth }).birth, (v.input as { settings: Record<string, unknown> }).settings).points?.bhriguBindu
    if (bb === undefined) throw new Error('points not computed')
    expect(bb.arc).toBeGreaterThan(180)
  })
})

describe('points §3 Yogī, Duplicate Yogī, Avayogī (E9-YG-*)', () => {
  for (const v of vectorsOf('yogiFromLongitudes')) {
    it(`${v.id} Yogī and Avayogī points`, () => {
      const i = v.input as { Su: Deg; Mo: Deg; settings: Record<string, string> }
      const e = v.expected as { yogi: { sign: number; lon: Deg }; avayogi: { sign: number; lon: Deg } }
      const rule = mergeCalcSettings(patchOf(i.settings)).points.avayogi
      const y = yogiPoint(i.Su.deg, i.Mo.deg)
      const a = avayogiPoint(y, rule)
      expect(y.sign).toBe(e.yogi.sign)
      expectLon(y.lon, e.yogi.lon, v.tolerance.lonDeg, `${v.id} yogi`)
      expect(a.sign).toBe(e.avayogi.sign)
      expectLon(a.lon, e.avayogi.lon, v.tolerance.lonDeg, `${v.id} avayogi`)
    })
  }
  it('E9-YG-03 AstroTalk: Yogī Moon, Duplicate Venus; Avayogī Mercury under both rules', () => {
    const v = FIX.vectors.find((x) => x.id === 'E9-YG-03') as Vector
    const i = v.input as { Su: Deg; Mo: Deg }
    const e = v.expected as {
      yogi: { sign: number; lon: Deg; nakshatra: number; planet: string; duplicate: string }
      avayogi: { sixthNakshatra: { nakshatra: number; planet: string; lon: null; sign: null }; plus186d40: { planet: string } }
    }
    const y = yogiPoint(i.Su.deg, i.Mo.deg)
    expect(y.sign).toBe(e.yogi.sign)
    expectLon(y.lon, e.yogi.lon, v.tolerance.lonDeg, v.id)
    expect(y.nakshatra).toBe(e.yogi.nakshatra)
    expect(y.yogiPlanet).toBe(e.yogi.planet)
    expect(y.duplicateYogi).toBe(e.yogi.duplicate)
    const six = avayogiPoint(y, 'sixthNakshatra')
    expect(six).toMatchObject({ nakshatra: e.avayogi.sixthNakshatra.nakshatra, avayogiPlanet: e.avayogi.sixthNakshatra.planet, lon: null, sign: null })
    expect(six.ruleId).toBe('points.avayogi.sixthNakshatra')
    const plus = avayogiPoint(y, 'plus186d40')
    expect(plus.avayogiPlanet).toBe(e.avayogi.plus186d40.planet)
    expect(plus.ruleId).toBe('points.avayogi.plus186d40')
  })
  it('E9-YG-04 tuningmymelody: 222°20′ (Saturn), Avayogī point 49° (Moon)', () => {
    const v = FIX.vectors.find((x) => x.id === 'E9-YG-04') as Vector
    const i = v.input as { Su: Deg; Mo: Deg; settings: Record<string, string> }
    const e = v.expected as {
      yogi: { sign: number; lon: Deg; nakshatra: number; planet: string }
      avayogi: { sign: number; lon: Deg; nakshatra: number; planet: string }
    }
    const y = yogiPoint(i.Su.deg, i.Mo.deg)
    const a = avayogiPoint(y, mergeCalcSettings(patchOf(i.settings)).points.avayogi)
    expect([y.sign, y.nakshatra, y.yogiPlanet]).toEqual([e.yogi.sign, e.yogi.nakshatra, e.yogi.planet])
    expectLon(y.lon, e.yogi.lon, v.tolerance.lonDeg, `${v.id} yogi`)
    expect([a.sign, a.nakshatra, a.avayogiPlanet]).toEqual([e.avayogi.sign, e.avayogi.nakshatra, e.avayogi.planet])
    expectLon(a.lon, e.avayogi.lon, v.tolerance.lonDeg, `${v.id} avayogi`)
  })
})

describe('points §4 Bīja and Kṣetra sphuṭa (E9-SP-*)', () => {
  for (const v of vectorsOf('sphutaFromLongitudes')) {
    it(v.id, () => {
      const i = v.input as Record<'Su' | 'Mo' | 'Ma' | 'Ju' | 'Ve', Deg>
      const e = v.expected as { beeja: { sign: number; lon: Deg }; kshetra: { sign: number; lon: Deg } }
      const b = beejaSphuta(i.Su.deg, i.Ve.deg, i.Ju.deg)
      const k = kshetraSphuta(i.Mo.deg, i.Ma.deg, i.Ju.deg)
      expect(b.sign).toBe(e.beeja.sign)
      expectLon(b.lon, e.beeja.lon, v.tolerance.lonDeg, `${v.id} beeja`)
      expect(k.sign).toBe(e.kshetra.sign)
      expectLon(k.lon, e.kshetra.lon, v.tolerance.lonDeg, `${v.id} kshetra`)
    })
  }
})

describe('points §5 64th navāṃśa and 22nd drekkāṇa (E9-KH-*)', () => {
  for (const v of vectorsOf('kharaFromLongitude')) {
    it(`${v.id} (${(v.input as { point: string }).point})`, () => {
      const k = kharaOf((v.input as { lon: Deg }).lon.deg)
      const e = v.expected as { navamsa64?: object; drekkana22?: object }
      if (e.navamsa64 !== undefined) expect(k.navamsa64).toEqual(e.navamsa64)
      if (e.drekkana22 !== undefined) expect(k.drekkana22).toEqual(e.drekkana22)
    })
  }
})

describe('points §6 Puṣkara navāṃśa (E9-PU-*)', () => {
  for (const v of vectorsOf('pushkaraFromLongitude')) {
    const lon = (v.input as { lon: Deg }).lon
    it(`${v.id} ${lon.printed}`, () => {
      expect(isPushkaraNavamsa(lon.deg)).toBe((v.expected as { pushkara: boolean }).pushkara)
    })
  }
})

describe('points §7 argalā (E9-AR-*)', () => {
  const STATES: Record<string, unknown>[] = [
    {},
    { 'points.argala.ketuReversal': true },
    { 'points.argala.ketuReversal': true, 'points.argala.rahuReversal': true },
  ]

  for (const v of vectorsOf('argalaFromSigns')) {
    const i = v.input as {
      signs?: Record<string, number>
      signsPublished?: Record<string, number>
      completion?: Record<string, number>
      reference?: number
      referenceSign?: number
      moonWaxing?: boolean
      settings?: Record<string, unknown>
    }
    const e = v.expected as { reversed: boolean; reversedBy?: 'Ke' | 'Ra' | null; entries: ExpectedEntry[] }
    const signs = i.signs ?? { ...i.signsPublished, ...i.completion }
    const chart = signChart(signs)
    // AR-01 says every reversal setting gives the same result (no node at the reference); the others name theirs
    const states = v.id === 'E9-AR-01' ? STATES : [i.settings ?? {}]
    for (const dotted of states) {
      it(`${v.id} ${JSON.stringify(dotted)}`, () => {
        if (i.moonWaxing !== undefined) expect(chart.malefic.Mo, 'Moon nature (waxing = benefic)').toBe(!i.moonWaxing)
        const settings = argalaSettings(dotted)
        let at
        if (i.reference !== undefined) {
          const lagnaSign = signs.As
          if (lagnaSign === undefined) throw new Error('no Lagna sign')
          const res = computeArgala({ lagnaSign, alSign: lagnaSign, signs: chart.signs, malefic: chart.malefic, settings })
          at = res.byReference.find((r) => r.reference === i.reference)
          if (at === undefined) throw new Error(`no reference ${i.reference}`)
          if (i.referenceSign !== undefined) expect(at.sign).toBe(i.referenceSign)
        } else {
          at = argalaAtSign(i.referenceSign as number, chart.signs, chart.malefic, settings)
        }
        expect(at.reversed).toBe(e.reversed)
        if (e.reversedBy !== undefined) expect(at.reversedBy).toBe(e.reversedBy)
        expectEntries(at.entries, e.entries, v.id)
        const outcomes = (v.derivedFromRule as { outcomes?: Record<string, string> } | undefined)?.outcomes
        for (const [key, outcome] of Object.entries(outcomes ?? {})) {
          const houses = JSON.parse(key) as [number, number]
          expectEntries(at.entries, [{ houses, outcome }], `${v.id} derivedFromRule`)
        }
      })
    }
  }

  // points §10 D-13 uses one criterion for every source. Reading (a), the engine's "instead of", is stated outright only
  // by PVR §10.6. Every other source read that names vipareeta argalā names the 3rd as the 11th's obstruction place and
  // the 3rd's malefics as givers, with no vipareeta exception, so its literal reading is (b). The clauses below were
  // transcribed from the sources themselves (BPHS-S pp. 311-312; BPHS-G ch. 31 vv. 2-9; PSS, the web reproduction of
  // the December 1977 article; JUS-SB "Argala – The Linchpin", glosses of 1.1.6-1.1.7; docs/NORTH-STAR.md §2.11), not
  // from the fixture or the engine.
  const D13_LITERAL: Record<string, [obstruction: string, malefics: string]> = {
    NorthStar: ['Obstruction (virodha) comes from the 12th, 10th, 3rd, 9th and 11th respectively.', 'Malefics in the 3rd give vipareeta argala.'],
    'BPHS-S': ['obstructors of the Argala will be those in the 10th, 12th and 3rd', 'If there are 3 or more malefics in the 3rd, they will cause Vipareeta Argala'],
    'BPHS-G': ['obstructors of the Argala will be those in the 10th, 12th and 3rd', 'If there are 3, or more malefics in the 3rd they will cause Vipreet Argala'],
    PSS: ['counteracted by planets in the 10th, the 12th and the 3rd respectively', 'Malefics in the 3rd also cause malefic Argala'],
    'JUS-SB': ['The planets in 10th, 12th and 3rd respectively provide obstruction (virodha)', 'only more than two malefic planets in 3rd house constitute Argala'],
  }
  const NATURAL_MALEFICS = new Set(['Su', 'Ma', 'Sa', 'Ra', 'Ke'])
  // Santhanam's notes to BPHS 31.2-9, transcribed from BPHS-S (p. 312, the definition that opens the notes; p. 314, his
  // only other mention of vipareeta argalā), not from the spec or the fixture. Read together they say an obstruction
  // is eliminated under vipareeta without naming a house, so points §7.1 counts the gloss for neither D-13 nor D-18.
  const SANTHANAM_P312 = "'Argala' in Sanskrit is figuratively used to denote an impediment or obstruction"
  const SANTHANAM_P314 = 'just as there is Vipareetargala (or Argala itself eliminated), there is also Vipareeta Vedha'
  const SANTHANAM_P314_REST = 'Vipareeta Vedha will prove auspicious eliminating the Vedha or obstruction'

  it('the canon clauses of the D-13 counter-reading are verbatim in docs/NORTH-STAR.md §2.11', () => {
    const northStar = readFileSync(resolve('docs/NORTH-STAR.md'), 'utf8')
    for (const clause of D13_LITERAL.NorthStar as string[]) expect(northStar).toContain(clause)
  })

  for (const id of ['E9-AR-06', 'E9-AR-08']) {
    it(`${id} D-13 counter-reading: every no-exception source is quoted, and its count is reading (b) applied by hand`, () => {
      const v = FIX.vectors.find((x) => x.id === id) as Vector & { disputedByD13: Record<string, string> }
      const block = v.disputedByD13
      expect(Object.keys(block)).toEqual(['NorthStar', 'BPHS-S', 'BPHS-G', 'PSS', 'JUS-SB', 'Scribd notes (UNVERIFIED)', 'note'])
      for (const [key, clauses] of Object.entries(D13_LITERAL)) {
        for (const clause of clauses) expect(block[key], `${id} ${key}`).toContain(clause)
        expect(block[key], `${id} ${key} is a literal reading`).toContain('literal reading')
        expect(block[key], `${id} ${key} states no exception`).not.toMatch(/instead of/)
      }
      expect(block.note).toContain('stated outright only by PVR §10.6')
      expect(block.note).not.toContain('PVR §10.6 alone')
      // Reading (b) by hand on the vector's signs: [11,3] givers = every graha in the 11th, obstructors = every graha
      // in the 3rd; more grahas win, equal numbers tie (spec §7.5).
      const i = v.input as { signs: Record<string, number>; reference: number }
      const ref = ((i.signs.As as number) + i.reference - 1) % 12
      const inHouse = (n: number): string[] => PLANET_IDS.filter((p) => i.signs[p] === (ref + n - 1) % 12)
      const givers = inHouse(11)
      const obstructors = inHouse(3)
      const outcome = givers.length > obstructors.length ? 'argala' : givers.length < obstructors.length ? 'obstructed' : 'tie'
      const stated = /: (\d+) vs (\d+), (argala|obstructed|tie)\./.exec(block.note ?? '')
      if (stated === null) throw new Error(`${id}: the D-13 note states no count`)
      expect([Number(stated[1]), Number(stated[2]), stated[3]]).toEqual([givers.length, obstructors.length, outcome])
      // The asserted [11,3] entry (reading (a)) differs from (b) exactly by the 3rd's malefics: here every graha in the
      // 3rd is a natural malefic, so (a) has no obstructor and the same givers.
      expect(obstructors.every((p) => NATURAL_MALEFICS.has(p)), `${id} 3rd holds only natural malefics`).toBe(true)
      const asserted = (v.expected as { entries: ExpectedEntry[] }).entries.find((e) => e.houses[0] === 11 && e.houses[1] === 3)
      expect(asserted?.givers).toEqual(givers)
      expect(asserted?.obstructors).toEqual([])
      expect(asserted?.outcome).toBe('argala')
    })
  }

  it('spec §10 D-13 classifies the sources by the same criterion: (a) PVR outright, (b) the literal readings, (c) PYJ only, Santhanam\'s gloss ambiguous', () => {
    const row = readFileSync(resolve('docs/spec/points.md'), 'utf8')
      .split('\n')
      .find((l) => l.startsWith('| D-13 |'))
    if (row === undefined) throw new Error('no D-13 row')
    const [, , readings, , why] = row.split(' | ') as [string, string, string, string, string]
    const [a, rest] = readings.split('; (b) ') as [string, string]
    const [b, rest2] = rest.split('; (c) ') as [string, string]
    const [c, ambiguous] = rest2.split('; ambiguous, counted for neither: ') as [string, string | undefined]
    expect(a).toContain('stated outright only by PVR §10.6')
    expect(a).not.toContain('alone')
    for (const source of ['North Star §2.11', 'the BPHS verse in both translations', 'PSS', 'JUS-SB', 'Scribd']) {
      expect(b, `(b) names ${source}`).toContain(source)
      expect(`${a} ${c}`, `${source} is not under (a) or (c)`).not.toContain(source.replace('the BPHS verse in both translations', 'BPHS'))
    }
    // BPHS-S counts for (b) through its verse only; Santhanam's notes are the ambiguous entry
    expect(b).toContain('the BPHS verse in both translations (the verse only;')
    expect(c).toBe('silent: PYJ (no vipareeta)')
    if (ambiguous === undefined) throw new Error('D-13 records no ambiguous source')
    expect(ambiguous).toContain('p. 314')
    expect(ambiguous).toContain(SANTHANAM_P314)
    expect(ambiguous).toContain(SANTHANAM_P312)
    expect(ambiguous, 'it may support (a) or D-18 (b)').toMatch(/\(\(a\)\).*D-18 \(b\)/)
    expect(why).toContain('stated outright only by PVR §10.6')
    expect(why).not.toContain('PVR §10.6 alone')
  })

  it('Santhanam\'s p. 314 gloss is recorded as ambiguous in §7.1, §7.3, D-18, §12 and the AR-06/AR-08 fixture blocks', () => {
    const spec = readFileSync(resolve('docs/spec/points.md'), 'utf8')
    const flat = spec.replace(/\n\s*/g, ' ')
    const section = (from: string, to: string): string => flat.slice(flat.indexOf(from), flat.indexOf(to))
    const s71 = section('### 7.1 Sources', '### 7.2 References')
    const bphs = s71.slice(0, s71.indexOf('- **PVR §10.5–10.7'))
    expect(bphs).toContain('Vipareetargala (or Argala itself eliminated)')
    expect(bphs).toContain(SANTHANAM_P312)
    expect(bphs).toContain('The gloss is **ambiguous** and is counted for neither.')
    expect(bphs).toContain('this classifies the verse only, not Santhanam\'s notes')
    const pvr = s71.slice(s71.indexOf('- **PVR §10.5–10.7'), s71.indexOf('- **JUS 1.1.5–1.1.10'))
    expect(pvr).toContain('the only source read that states outright whether they still obstruct the 11th')
    const s73 = section('### 7.3 Givers, obstructors, vipareeta', '### 7.4 Node reversal')
    expect(s73).toContain('The choice is stated outright only by PVR §10.6.')
    expect(s73).not.toContain('PVR §10.6 alone')
    const d18 = spec.split('\n').find((l) => l.startsWith('| D-18 |')) ?? ''
    expect(d18).toContain('his p. 314 gloss, "Vipareetargala (or Argala itself eliminated)"')
    expect(d18).toContain('stated outright only by PVR §10.6; Santhanam\'s p. 314 gloss is ambiguous')
    const s12 = section('## 12. UNVERIFIED register', '## 13. Not implemented')
    const d13Entry = s12.slice(s12.indexOf('- Whether the 3rd\'s malefics stop obstructing'))
    expect(d13Entry.slice(0, d13Entry.indexOf(' - ', 1))).toContain('Santhanam\'s p. 314 gloss')
    for (const id of ['E9-AR-06', 'E9-AR-08']) {
      const v = FIX.vectors.find((x) => x.id === id) as Vector & { ambiguous: Record<string, string> }
      expect(v.ambiguous['BPHS-S note p. 312 (definition)'], id).toBe(`${SANTHANAM_P312}.`)
      expect(v.ambiguous['BPHS-S note p. 314'], id).toBe(`${SANTHANAM_P314}. ${SANTHANAM_P314_REST}.`)
      expect(v.ambiguous['why p. 314'], id).toMatch(/D-13 reading \(a\).*D-18 reading \(b\)/)
    }
  })

  it('points §0.4 and §7.3 describe strength §B0.3 as it now stands (the abs distance, change F4), read from strength.md', () => {
    const strength = readFileSync(resolve('docs/spec/strength.md'), 'utf8')
    const b03 = strength.slice(strength.indexOf('### B0.3'), strength.indexOf('**DISPUTED: the Moon'))
    expect(b03).toContain('with the distance of functional §1.3 step 4')
    expect(b03).not.toContain('signedDiff')
    expect(strength).toMatch(/\| F4 \| B0\.3 \| The `nearest` tie distance is functional §1\.3 step 4's d\(g\) = abs\(λg − λMe\)/)
    const spec = readFileSync(resolve('docs/spec/points.md'), 'utf8').replace(/\n\s*/g, ' ')
    const normative = spec.slice(0, spec.indexOf('## 15. Reconciliation log'))
    expect(normative).not.toMatch(/supersed/)
    expect(normative).toContain('strength §B0.3 has also used since its change F4')
    expect(normative).toContain('which strength §B0.3 has also used since E7b fix round 1 (strength change F4;')
  })

  it('E9-AR-02 contrast: without Rahu reversal the argalā on Rahu (Gemini) is counted forwards', () => {
    const v = FIX.vectors.find((x) => x.id === 'E9-AR-02') as Vector
    const i = v.input as { signs: Record<string, number>; reference: number }
    const c = (v.contrast as Record<string, { reversed: boolean; entries: ExpectedEntry[] }>)['ketuReversal false, or ketuReversal true with rahuReversal false']
    if (c === undefined) throw new Error('contrast block missing')
    const chart = signChart(i.signs)
    for (const dotted of [{}, { 'points.argala.ketuReversal': true }, { 'points.argala.rahuReversal': true }]) {
      const res = computeArgala({ lagnaSign: i.signs.As as number, alSign: 0, signs: chart.signs, malefic: chart.malefic, settings: argalaSettings(dotted) })
      const at = res.byReference.find((r) => r.reference === i.reference)
      if (at === undefined) throw new Error('no reference')
      expect(at.reversed, JSON.stringify(dotted)).toBe(c.reversed)
      expect(at.reversedBy).toBeNull()
      expectEntries(at.entries, c.entries, `E9-AR-02 contrast ${JSON.stringify(dotted)}`)
    }
  })

  for (const v of vectorsOf('argalaSigns')) {
    const i = v.input as { referenceSign: number; occupantsOfReference: PlanetId[]; settings: Record<string, unknown>[] }
    const e = v.expected as { reversed: boolean; reversedBy?: string; argalaSigns: Record<string, number>; obstructionSigns?: Record<string, number> }
    const obstruction = e.obstructionSigns ?? (v.derivedFromRule as { obstructionSigns?: Record<string, number> } | undefined)?.obstructionSigns
    for (const dotted of i.settings) {
      it(`${v.id} ${JSON.stringify(dotted)}`, () => {
        // only the reference's occupants matter for the counted signs; every other graha is parked opposite
        const opposite = (i.referenceSign + 6) % 12
        const signs = {} as Record<PlanetId, SignIndex>
        for (const p of PLANET_IDS) signs[p] = i.occupantsOfReference.includes(p) ? i.referenceSign : opposite
        const malefic = { Su: true, Mo: false, Ma: true, Me: false, Ju: false, Ve: false, Sa: true, Ra: true, Ke: true }
        const at = argalaAtSign(i.referenceSign, signs, malefic, argalaSettings(dotted))
        expect(at.reversed).toBe(e.reversed)
        if (e.reversedBy !== undefined) expect(at.reversedBy).toBe(e.reversedBy)
        for (const [n, sign] of Object.entries(e.argalaSigns)) {
          const entry = at.entries.find((x) => x.houses[0] === Number(n) && x.rule !== 'points.argala.vipareeta')
          expect(entry?.signs[0], `argalā house ${n}`).toBe(sign)
        }
        for (const [m, sign] of Object.entries(obstruction ?? {})) {
          const entry = at.entries.find((x) => x.houses[1] === Number(m) && x.rule !== 'points.argala.vipareeta')
          expect(entry?.signs[1], `obstruction house ${m}`).toBe(sign)
        }
      })
    }
  }

  // A published whole-chart table (E9-AR-09, PVR Exercise 16): per house, the givers of each argalā house and the
  // obstructors of each obstruction house, in the source's own columns. Contrasts replace named houses; every other
  // house must still read as published.
  interface TableRow {
    sign: number
    reversed: boolean
    reversedBy?: 'Ke' | 'Ra'
    argala: Record<string, PlanetId[]>
    virodhargala: Record<string, PlanetId[]>
  }
  function expectTable(res: ReturnType<typeof computeArgala>, rows: Record<string, TableRow>, label: string): void {
    for (const [house, row] of Object.entries(rows)) {
      const at = res.byReference.find((r) => r.reference === Number(house))
      if (at === undefined) throw new Error(`${label}: no house ${house}`)
      const where = `${label} house ${house}`
      expect(at.sign, `${where} sign`).toBe(row.sign)
      expect(at.reversed, `${where} reversed`).toBe(row.reversed)
      expect(at.reversedBy, `${where} reversedBy`).toBe(row.reversedBy ?? null)
      const pairs = at.entries.filter((x) => x.rule !== 'points.argala.vipareeta')
      for (const [n, givers] of Object.entries(row.argala)) {
        const entry = pairs.find((x) => x.houses[0] === Number(n))
        expect(entry?.givers, `${where} argalā from the ${n}`).toEqual(givers)
      }
      for (const [m, obstructors] of Object.entries(row.virodhargala)) {
        const entry = pairs.find((x) => x.houses[1] === Number(m))
        expect(entry?.obstructors, `${where} virodhārgalā from the ${m}`).toEqual(obstructors)
      }
    }
  }
  for (const v of vectorsOf('argalaTable')) {
    const i = v.input as { signs: Record<string, number>; settings: Record<string, unknown> }
    const rows = (v.expected as { houses: Record<string, TableRow> }).houses
    const chart = signChart(i.signs)
    const lagnaSign = i.signs.As
    if (lagnaSign === undefined) throw new Error(`${v.id}: no Lagna sign`)
    const run = (dotted: Record<string, unknown>): ReturnType<typeof computeArgala> =>
      computeArgala({ lagnaSign, alSign: lagnaSign, signs: chart.signs, malefic: chart.malefic, settings: argalaSettings(dotted) })

    it(`${v.id} all 12 houses as published ${JSON.stringify(i.settings)}`, () => {
      expect(Object.keys(rows)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'])
      const res = run(i.settings)
      expectTable(res, rows, v.id)
      // derivedFromRule: no sign holds 3 or more grahas, so no house has vipareeta givers
      const vip = (v.derivedFromRule as { vipareetaGivers: PlanetId[] }).vipareetaGivers
      for (const r of res.byReference) {
        const e = r.entries.find((x) => x.rule === 'points.argala.vipareeta')
        expect(e?.givers, `${v.id} reference ${r.reference} vipareeta`).toEqual(vip)
      }
    })
    for (const [name, c] of Object.entries((v.contrast ?? {}) as Record<string, { settings: Record<string, unknown>; houses: Record<string, TableRow> }>)) {
      it(`${v.id} contrast (${name}): only the named houses change`, () => {
        const res = run(c.settings)
        expectTable(res, { ...rows, ...c.houses }, `${v.id} contrast ${name}`)
        for (const h of Object.keys(c.houses)) expect(c.houses[h], `${name} house ${h} differs from the published row`).not.toEqual(rows[h])
      })
    }
  }
})
