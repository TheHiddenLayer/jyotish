/**
 * Every external vector of test/fixtures/external/E7a.json (vargas §11.6, astro-core §7.4.10, jaimini-misc §4.2):
 * printed worked examples (Santhanam's BPHS, Raman's Graha and Bhava Balas, PVR's textbook), published sky events
 * (conjunction reports with north/south and magnitudes) and verse clauses. None of the expected values was produced by
 * this repository's code. Each vector is read from the fixture and asserted with the tolerance it states; values the
 * fixture marks `informational` are not asserted.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type {
  CalcSettings,
  ChartWarning,
  GeoPosition,
  SevenPlanetId,
  StarPlanetId,
  VargaKey,
  VimshopakaScheme,
  YuddhaExclusion,
  YuddhaPair,
} from '@shared/types'
import { SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { mergeCalcSettings } from '@engine/settings'
import { computeDignity, grahaYuddha, signDignityFlags, vargaDignity, type YuddhaBody } from '@engine/dignity'
import { amsaGroup, vargaSign, vimshopakaForPlanet } from '@engine/vargas'
import { drishtiValue } from '@engine/shadbala'
import { apparentMagnitude, bodyPositions, combustion, initEphemeris } from '@engine/ephemeris'
import { gregorianToJd, norm } from '@engine/math'
import { VD2 } from '../vargas/spec-tables'
import { cell, parseTable, signOf } from '../vargas/md'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

type Rec = Record<string, unknown>
interface Vector {
  id: string
  input: Rec
  settings?: Record<string, unknown>
  expected?: Rec
  cases?: { utc?: string; settings: Record<string, unknown>; expected: Rec }[]
  tolerance: Rec
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E7a.json'), 'utf8')) as { package: string; vectors: Vector[] }
const ALL_IDS = FIXTURE.vectors.map((v) => v.id)
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E7a.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Rec => x as Rec

/** A fixture settings object with dotted keys ("core.grahaYuddha.victorRule") → CalcSettings. */
function settingsOf(dotted: Record<string, unknown> | undefined): CalcSettings {
  const patch: Rec = {}
  for (const [path, value] of Object.entries(dotted ?? {})) {
    const keys = path.split('.')
    let o = patch
    for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Rec
    o[keys[keys.length - 1] ?? ''] = value
  }
  return mergeCalcSettings(patch)
}

const signOfLon = (lon: number): number => Math.floor(norm(lon) / 30)
const d1Of = (lons: Record<string, number>): Record<SevenPlanetId, number> =>
  Object.fromEntries(SEVEN_PLANET_IDS.map((p) => [p, signOfLon(lons[p] ?? NaN)])) as Record<SevenPlanetId, number>

// ---------------------------------------------------------------------------------------------------
// VD: varga dignity (vargas §1.5, §11.6)
// ---------------------------------------------------------------------------------------------------

describe('VD varga dignity (vargas §11.6)', () => {
  it('E7a-VD-1 Santhanam’s Venus: six records and Shadvarga Vimshopaka 16.8 (D1 tatkalika basis)', () => {
    const v = vec('E7a-VD-1')
    const st = settingsOf(v.settings)
    const lon = v.input['natalLon'] as number
    const d1 = v.input['d1Signs'] as Partial<Record<SevenPlanetId, number>>
    const exp = rec(v.expected)
    for (const key of v.input['vargas'] as VargaKey[]) {
      const e = rec(exp[key])
      const s = vargaSign(lon, key, st)
      expect([key, s]).toEqual([key, e['sign']])
      const { sign: _sign, ...fields } = e
      // only the D1 signs of Ve, Sa and Mo are given: vargaDignity reads no other
      expect([key, vargaDignity('Ve', s, d1, st, key === 'D1' ? lon : undefined)]).toMatchObject([key, fields])
    }
    // Vimshopaka reads every D1 sign; the others are the printed chart's (vargas §11.6 VD-1) and are not read here
    const full: Record<SevenPlanetId, number> = { Su: signOf('Aq'), Ma: signOf('Li'), Me: signOf('Cp'), Ju: signOf('Sg'), Ve: 9, Sa: 6, Mo: 4, ...d1 } as Record<SevenPlanetId, number>
    const r = vimshopakaForPlanet('Ve', lon, 'shadvarga', full, st)
    const tol = v.tolerance['vimshopaka'] as number
    expect(Math.abs(r.score - (exp['shadvargaVimshopaka'] as number))).toBeLessThanOrEqual(tol)
    const comps = exp['shadvargaComponents'] as Record<string, number>
    expect(r.contributions.map((c) => c.varga)).toEqual(Object.keys(comps))
    for (const c of r.contributions) expect([c.varga, Math.abs(c.points - (comps[c.varga] ?? NaN)) <= tol]).toEqual([c.varga, true])
  })

  it('E7a-VD-2 Raman Example 6: 49 relations of the Standard Horoscope to the Saptavarga lords', () => {
    const v = vec('E7a-VD-2')
    const st = settingsOf(v.settings)
    const lons = v.input['natalLon'] as Record<SevenPlanetId, number>
    const d1 = d1Of(lons)
    const exp = v.expected as Record<SevenPlanetId, Record<VargaKey, { inOwnSign: boolean; compound: string | null }>>
    let cells = 0
    for (const p of SEVEN_PLANET_IDS) {
      for (const key of v.input['vargas'] as VargaKey[]) {
        const s = vargaSign(lons[p], key, st)
        const r = vargaDignity(p, s, d1, st, key === 'D1' ? lons[p] : undefined)
        expect([p, key, r.inOwnSign, r.compound]).toEqual([p, key, exp[p][key].inOwnSign, exp[p][key].compound])
        cells++
      }
    }
    expect(cells).toBe(49)
    // the fixture's 49 cells are the spec's §11.6 table as printed (Swa ⇔ inOwnSign; A. = Adhi)
    const WORD: Record<string, string | null> = { Swa: null, Sama: 'neutral', Mitra: 'friend', 'A. Mitra': 'greatFriend', Satru: 'enemy', 'A. Satru': 'greatEnemy' }
    const { header, body } = parseTable(VD2)
    for (const row of body) {
      const p = cell(row, 0) as SevenPlanetId
      header.slice(1).forEach((key, i) => {
        const word = cell(row, i + 1)
        expect(word in WORD).toBe(true)
        expect([p, key, exp[p][key as VargaKey].inOwnSign, exp[p][key as VargaKey].compound]).toEqual([p, key, word === 'Swa', WORD[word]])
      })
    }
  })

  it('E7a-VD-3 PVR Example 27: Jupiter’s booleans, display, partition and good-varga counts 3/3/4/7', () => {
    const v = vec('E7a-VD-3')
    const st = settingsOf(v.settings)
    const lon = v.input['natalLon'] as number
    const signs = v.input['vargaSigns'] as Record<VargaKey, number>
    const exp = rec(v.expected)
    const keys = Object.keys(signs) as VargaKey[]
    expect(keys).toHaveLength(16)
    const holds = (f: 'inExaltSign' | 'inDebilSign' | 'inMtSign' | 'inOwnSign'): VargaKey[] =>
      keys.filter((k) => signDignityFlags('Ju', signs[k], st)[f])
    for (const k of keys) expect([k, vargaSign(lon, k, st)]).toEqual([k, signs[k]])
    expect(holds('inExaltSign')).toEqual(exp['inExaltSign'])
    expect(holds('inDebilSign')).toEqual(exp['inDebilSign'])
    expect(holds('inMtSign')).toEqual(exp['inMtSign'])
    expect(holds('inOwnSign')).toEqual(exp['inOwnSign'])
    // The other grahas' D1 signs are not printed. display and partition do not depend on them in these vargas (a
    // sign-level dignity precedes the relation, §1.5.2): two unrelated fillers give the same result.
    for (const filler of [0, 7]) {
      const d1 = { Su: filler, Mo: filler, Ma: filler, Me: filler, Ju: signOfLon(lon), Ve: filler, Sa: filler }
      for (const [k, display] of Object.entries(rec(exp['display']))) {
        const r = vargaDignity('Ju', signs[k as VargaKey], d1, st, k === 'D1' ? lon : undefined)
        expect([filler, k, r.display]).toEqual([filler, k, display])
        expect([filler, k, r.partition]).toEqual([filler, k, rec(exp['partition'])[k] ?? null])
      }
    }
    const counts = rec(exp['goodVargaCounts'])
    const lists = rec(exp['goodVargas'])
    for (const scheme of ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as VimshopakaScheme[]) {
      const g = amsaGroup('Ju', lon, scheme, st)
      expect([scheme, g.goodCount, g.goodVargas]).toEqual([scheme, counts[scheme], lists[scheme]])
    }
  })

  it('E7a-VD-4 Raman Example 7: only Venus has two own vargas (D3, D12) in the Saptavarga', () => {
    const v = vec('E7a-VD-4')
    const st = settingsOf(v.settings)
    const lons = v.input['natalLon'] as Record<SevenPlanetId, number>
    const d1 = d1Of(lons)
    const exp = rec(v.expected)
    const own: Record<string, VargaKey[]> = {}
    for (const p of SEVEN_PLANET_IDS) {
      own[p] = (v.input['vargas'] as VargaKey[]).filter((k) => vargaDignity(p, vargaSign(lons[p], k, st), d1, st, k === 'D1' ? lons[p] : undefined).inOwnSign)
    }
    for (const [p, n] of Object.entries(rec(exp['ownVargaCount']))) expect([p, own[p]?.length]).toEqual([p, n])
    expect(own['Ve']).toEqual(rec(exp['ownVargas'])['Ve'])
    for (const p of SEVEN_PLANET_IDS) if (p !== 'Ve') expect([p, (own[p]?.length ?? 99) < (exp['othersLessThan'] as number)]).toEqual([p, true])
  })
})

// ---------------------------------------------------------------------------------------------------
// YD: graha yuddha (astro-core §7.4.10)
// ---------------------------------------------------------------------------------------------------

/**
 * Planets a pure vector does not print, placed more than 20° from every other planet (checked per vector), so they
 * form no pair under any orb the cases use (at most 10°).
 */
const FILLER: Record<StarPlanetId, YuddhaBody> = { Ma: { lon: 20, lat: 0 }, Me: { lon: 50, lat: 0 }, Ju: { lon: 140, lat: 0 }, Ve: { lon: 260, lat: 0 }, Sa: { lon: 320, lat: 0 } }
const NOT_COMBUST: Record<StarPlanetId, boolean> = { Ma: false, Me: false, Ju: false, Ve: false, Sa: false }
/** The yuddha warnings of a chart (astro-core §7.4.6), as codes in emission order. */
const yuddhaCodes = (w: readonly ChartWarning[]): string[] => w.filter((x) => x.source === 'astro-core §7.4').map((x) => x.code)

interface YuddhaOut {
  yuddha: YuddhaPair[]
  excluded: YuddhaExclusion[]
  warnings: ChartWarning[]
}

function purePlanets(v: Vector): { bodies: Record<StarPlanetId, YuddhaBody>; combust: Record<StarPlanetId, boolean>; mags: Partial<Record<StarPlanetId, number>> | null } {
  const given = v.input['bodies'] as Partial<Record<StarPlanetId, { lon: number; lat?: number; mag?: number | null; combust?: boolean }>>
  const bodies = { ...FILLER }
  const combust = { ...NOT_COMBUST }
  const mags: Partial<Record<StarPlanetId, number>> = {}
  for (const p of STAR_PLANET_IDS) {
    const g = given[p]
    if (g === undefined) continue
    bodies[p] = { lon: g.lon, lat: g.lat ?? 0 }
    combust[p] = g.combust ?? false
    if (typeof g.mag === 'number') mags[p] = g.mag
  }
  // fillers must not form a pair with a printed planet
  for (const p of STAR_PLANET_IDS) {
    if (given[p] !== undefined) continue
    for (const q of STAR_PLANET_IDS) if (q !== p) expect(Math.abs(((bodies[p].lon - bodies[q].lon + 540) % 360) - 180)).toBeGreaterThan(20)
  }
  return { bodies, combust, mags: Object.keys(mags).length > 0 ? mags : null }
}

function pureRun(v: Vector, settings: CalcSettings): YuddhaOut {
  const { bodies, combust, mags } = purePlanets(v)
  const warnings: ChartWarning[] = []
  const r = grahaYuddha({ bodies, combust, magnitudes: mags }, settings.core.grahaYuddha, warnings)
  return { yuddha: r.yuddha, excluded: r.excluded, warnings }
}

const GEO_OF = (v: Vector): GeoPosition => {
  const pl = rec(v.input['place'])
  return { lat: pl['lat'] as number, lon: pl['lon'] as number, elevation: pl['elevation'] as number }
}
/** "2020-12-21T18:20:00Z" → JD UT. */
function jdOfUtc(utc: string): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)Z$/.exec(utc)
  if (m === null) throw new Error(`not a UTC instant: ${utc}`)
  return gregorianToJd(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]) + Number(m[5]) / 60 + Number(m[6]) / 3600)
}
function chartRun(v: Vector, utc: string, settings: CalcSettings): YuddhaOut {
  const geo = GEO_OF(v)
  const jd = jdOfUtc(utc)
  const bodies = bodyPositions(jd, geo, settings)
  const warnings: ChartWarning[] = []
  const comb = combustion(jd, geo, bodies, settings, warnings)
  const magnitudes = Object.fromEntries(STAR_PLANET_IDS.map((p) => [p, apparentMagnitude(jd, p)])) as Record<StarPlanetId, number>
  const d = computeDignity({ bodies, combustion: comb, magnitudes, settings, warnings })
  return { yuddha: d.yuddha, excluded: d.yuddhaExcluded, warnings }
}

/** Assert one case's `expected` object against a run (every key the fixture gives, nothing else). */
function assertYuddha(id: string, out: YuddhaOut, exp: Rec, tol: Rec, maxSep: number): void {
  const sepTol = typeof tol['separationDeg'] === 'number' ? (tol['separationDeg'] as number) : null
  const matchList = (label: string, got: readonly Rec[], want: readonly Rec[]): void => {
    expect([id, label, got.length]).toEqual([id, label, want.length])
    want.forEach((w, i) => {
      const g = got[i] ?? {}
      const { separationDeg, ...rest } = w
      expect([id, label, i, g]).toMatchObject([id, label, i, rest])
      if (typeof separationDeg === 'number') {
        if (sepTol === null) throw new Error(`${id}: separationDeg given without a numeric tolerance`)
        expect(Math.abs((g['separationDeg'] as number) - separationDeg)).toBeLessThanOrEqual(sepTol)
      }
    })
  }
  for (const p of out.yuddha) expect([id, p.separationDeg < maxSep]).toEqual([id, true]) // "must be < 1" (strict window)
  for (const [k, want] of Object.entries(exp)) {
    switch (k) {
      case 'yuddha':
        matchList('yuddha', out.yuddha as unknown as Rec[], want as Rec[])
        break
      case 'yuddhaExcluded':
        matchList('yuddhaExcluded', out.excluded as unknown as Rec[], want as Rec[])
        break
      case 'pair':
      case 'pairMeSa': {
        const w = rec(want)
        const [a, b] = k === 'pairMeSa' ? ['Me', 'Sa'] : [w['a'], w['b']]
        const got = out.yuddha.find((y) => y.a === a && y.b === b)
        expect([id, k, got]).toMatchObject([id, k, w])
        break
      }
      case 'pairQualifies': {
        const w = rec(want)
        const found = [...out.yuddha, ...out.excluded].some((y) => y.a === w['a'] && y.b === w['b'])
        expect([id, k, found]).toEqual([id, k, true])
        break
      }
      case 'pairsQualifying':
        expect([id, k, [...out.yuddha, ...out.excluded].map((y) => [y.a, y.b])]).toEqual([id, k, want])
        break
      case 'warnings':
        expect([id, k, yuddhaCodes(out.warnings)]).toEqual([id, k, want])
        break
      default:
        throw new Error(`${id}: unknown expected key ${k}`)
    }
  }
}

describe('YD graha yuddha (astro-core §7.4.10)', () => {
  const YD = ['E7a-YD-1', 'E7a-YD-2', 'E7a-YD-3', 'E7a-YD-4', 'E7a-YD-5', 'E7a-YD-6', 'E7a-YD-7', 'E7a-YD-8', 'E7a-YD-9']
  it.each(YD)('%s', (id) => {
    const v = vec(id)
    const cases = v.cases ?? []
    expect(cases.length).toBeGreaterThan(0)
    const kind = v.input['kind']
    for (const c of cases) {
      const settings = settingsOf(c.settings)
      let out: YuddhaOut
      if (kind === 'pure') out = pureRun(v, settings)
      else if (kind === 'chart') {
        const utc = c.utc ?? (v.input['utc'] as string)
        if (typeof utc !== 'string') throw new Error(`${id}: case without utc`)
        out = chartRun(v, utc, settings)
      } else throw new Error(`${id}: unknown kind ${String(kind)}`)
      assertYuddha(`${id} ${JSON.stringify(c.settings)}${c.utc ?? ''}`, out, c.expected, v.tolerance, settings.core.grahaYuddha.maxSeparationDeg)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// SD: sputa drishti, strength §B0.4 `bphsVerse` (jaimini-misc §4.2 pointer)
// ---------------------------------------------------------------------------------------------------

describe('SD sputa drishti, bphsVerse (strength §B0.4; jaimini-misc §4.2)', () => {
  const SD = Array.from({ length: 18 }, (_x, i) => `E7a-SD-${i + 1}`)
  it.each(SD)('%s', (id) => {
    const v = vec(id)
    const inp = v.input
    expect(inp['model']).toBe('bphsVerse')
    const a = inp['a'] as number
    if (typeof inp['lonAspected'] === 'number') {
      // a = norm360(λ_aspected − λ_aspecting) (BPHS-S1 26.11–12 "Deduct the longitude of Mars from that of the planet aspected")
      expect(norm((inp['lonAspected'] as number) - (inp['lonAspecting'] as number))).toBeCloseTo(a, 12)
    }
    const tol = rec(v.tolerance)['virupas'] as number
    const want = rec(v.expected)['virupas'] as number
    // the speculum values hold for any graha without a special rule (Su, Mo, Me, Ve)
    const aspecting = (inp['aspectingNote'] === undefined ? [inp['aspecting']] : ['Su', 'Mo', 'Me', 'Ve']) as SevenPlanetId[]
    for (const p of aspecting) expect([p, Math.abs(drishtiValue(a, p, 'bphsVerse') - want) <= tol]).toEqual([p, true])
  })
})

it('every vector of E7a.json is asserted above', () => {
  expect(FIXTURE.package).toBe('E7a')
  expect([...tested].sort()).toEqual([...ALL_IDS].sort())
  expect(ALL_IDS).toHaveLength(31)
})
