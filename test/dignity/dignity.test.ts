import { describe, expect, it } from 'vitest'
import type {
  CalcSettings,
  ChartWarning,
  CompoundRelation,
  DeepPartial,
  DignityKey,
  GrahaYuddhaSettings,
  PlanetId,
  SevenPlanetId,
  StarPlanetId,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { EXALTATION, MOOLATRIKONA, OWN_SIGNS } from '@shared/constants'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import {
  NATURAL_RELATIONSHIPS,
  aspectsSign,
  baladiAvastha,
  compoundRelation,
  computeAvasthas,
  computeDignity,
  computeRelationships,
  deriveNaturalRelationships,
  dignityOf,
  fullAspectOffsets,
  grahaAspects,
  grahaYuddha,
  jagradadiAvastha,
  nodeDignitySigns,
  rasiAspectTable,
  rasiAspects,
  signCoLord,
  signLord,
  temporalRelation,
  YUDDHA_CHAINS,
  type YuddhaBody,
} from '@engine/dignity'
import { drishtiValue } from '@engine/shadbala'
import {
  BALADI_TABLE,
  DRISHTI_OFFSETS,
  EXALT,
  MT,
  NATURAL,
  NODES,
  PANCHADHA,
  RASI,
  SIGN_LORDS,
  T_AV_BALADI,
  T_DG,
  T_GD,
  T_GY,
  T_RL,
  T_SD,
} from './spec-tables'
import { YUDDHA } from './astro-core-tables'
import { cell, dms, num, parseTable, signOf } from '../vargas/md'

const S = DEFAULT_CALC_SETTINGS
const withJ = (patch: DeepPartial<CalcSettings['jaimini']>): CalcSettings => mergeCalcSettings({ jaimini: patch })

/** Spec planet code "SU" → engine "Su". */
const pid = (code: string): PlanetId => {
  const c = code.replace(/\*/g, '').trim()
  return `${c.charAt(0)}${c.charAt(1).toLowerCase()}` as PlanetId
}
/** Spec enum "GREAT_FRIEND" → engine "greatFriend". */
const key = (e: string): string =>
  e.replace(/\*/g, '').trim().toLowerCase().replace(/_([a-z])/g, (_m, ch: string) => ch.toUpperCase())
const ABBR_REL: Record<string, CompoundRelation> = { GF: 'greatFriend', F: 'friend', N: 'neutral', E: 'enemy', GE: 'greatEnemy' }

describe('jaimini-misc §1 sign lords and co-lords', () => {
  const { body } = parseTable(SIGN_LORDS)
  it.each(body.map((r) => [cell(r, 1), r] as const))('%s', (_n, row) => {
    const s = Number(cell(row, 0))
    expect(signOf(cell(row, 2))).toBe(s)
    expect(signLord(s)).toBe(pid(cell(row, 3)))
    const co = cell(row, 4)
    expect(signCoLord(s)).toBe(co === '–' ? null : pid(co))
    expect(cell(row, 5)).toBe(['movable', 'fixed', 'dual'][s % 3])
    expect(cell(row, 6)).toBe(s % 2 === 0 ? 'odd' : 'even')
  })
})

describe('jaimini-misc §2.1–2.3 dignity data', () => {
  it('§2.1 exaltation / debilitation table (every cell)', () => {
    const { body } = parseTable(EXALT)
    expect(body).toHaveLength(7)
    for (const row of body) {
      const p = pid(cell(row, 0)) as SevenPlanetId
      const e = EXALTATION[p]
      expect(e.sign).toBe(signOf(cell(row, 1).split(' ')[0] ?? ''))
      expect(e.deg).toBe(Number(cell(row, 2)))
      expect(e.abs).toBe(Number(cell(row, 3)))
      expect(e.debilSign).toBe(signOf(cell(row, 4).split(' ')[0] ?? ''))
      expect(e.debilAbs).toBe(Number(cell(row, 5)))
    }
  })
  it('§2.2 own signs and moolatrikona ranges (every cell)', () => {
    const { body } = parseTable(MT)
    expect(body).toHaveLength(7)
    for (const row of body) {
      const p = pid(cell(row, 0)) as SevenPlanetId
      expect([...OWN_SIGNS[p]].sort((a, b) => a - b)).toEqual(cell(row, 1).split(',').map(signOf).sort((a, b) => a - b))
      expect(MOOLATRIKONA[p].sign).toBe(signOf(cell(row, 2)))
      const m = /^\[(\d+), (\d+)\)$/.exec(cell(row, 3))
      expect(m).not.toBeNull()
      expect([MOOLATRIKONA[p].from, MOOLATRIKONA[p].to]).toEqual([Number(m?.[1]), Number(m?.[2])])
    }
  })
  it('§2.3 node schemes (every cell)', () => {
    const { body } = parseTable(NODES)
    expect(body).toHaveLength(4)
    for (const row of body) {
      const scheme = (/`(\w+)`/.exec(cell(row, 0))?.[1] ?? '') as CalcSettings['jaimini']['dignity']['nodeScheme']
      const ra = nodeDignitySigns('Ra', scheme)
      const ke = nodeDignitySigns('Ke', scheme)
      if (scheme === 'none') {
        expect([ra, ke]).toEqual([null, null])
        continue
      }
      const sg = (c: number): number => signOf(cell(row, c))
      expect(ra).toEqual({ exalt: sg(2), debil: sg(3), mt: sg(4), own: [sg(5)] })
      expect(ke).toEqual({ exalt: sg(6), debil: sg(7), mt: sg(8), own: [sg(9)] })
    }
  })
})

describe('jaimini-misc T-DG dignity labels', () => {
  // placement context: SU Le, MO Ta, MA Ar, ME Vi, JU Sg, VE Li, SA Aq (tested planet moved to λ)
  const ctx: Partial<Record<PlanetId, number>> = { Su: 4, Mo: 1, Ma: 0, Me: 5, Ju: 8, Ve: 6, Sa: 10 }
  const { body } = parseTable(T_DG)
  it('has rows 01..20', () => expect(body).toHaveLength(20))
  it.each(body.map((r) => [cell(r, 0), r] as const))('T-DG-%s', (_n, row) => {
    const p = pid(cell(row, 1))
    const lamCell = cell(row, 2)
    const lon = Number(lamCell.split(/[ ,]/)[0])
    const setting = /`(\w+)=(\w+)`/.exec(lamCell)
    let st = S
    if (setting !== null) st = withJ({ dignity: { [setting[1] ?? '']: setting[2] } })
    const signs = { ...ctx, [p]: Math.floor(lon / 30) }
    expect(dignityOf(p, lon, signs, st)).toBe(key(cell(row, 3)))
  })
  it('T-DG-21..27 Rama chart (SU Ar, MO Cn, MA Cp, ME Ta, JU Cn, VE Pi, SA Li)', () => {
    const signs: Record<SevenPlanetId, number> = { Su: 0, Mo: 3, Ma: 9, Me: 1, Ju: 3, Ve: 11, Sa: 6 }
    const expected: Record<SevenPlanetId, DignityKey> = {
      Su: 'exalted', Mo: 'own', Ma: 'exalted', Me: 'greatFriend', Ju: 'exalted', Ve: 'exalted', Sa: 'exalted',
    }
    for (const p of SEVEN_PLANET_IDS) expect([p, dignityOf(p, 30 * signs[p] + 15, signs, S)]).toEqual([p, expected[p]])
  })
  it('nodes outside their dignity signs and under scheme none → none; debilitated nodes', () => {
    expect(dignityOf('Ra', 100, {}, S)).toBe('none')
    expect(dignityOf('Ra', 215, {}, S)).toBe('debilitated') // bphs47: Rahu debil Sc
    expect(dignityOf('Ke', 220, {}, withJ({ dignity: { nodeScheme: 'none' } }))).toBe('none')
    expect(dignityOf('Ra', 160, {}, withJ({ dignity: { nodeScheme: 'bphs47AltOwn' } }))).toBe('own')
  })
  it('wholeSign exaltation: Mercury anywhere in Vi is exalted', () => {
    expect(dignityOf('Me', 170, {}, withJ({ dignity: { exaltationScope: 'wholeSign' } }))).toBe('exalted')
  })
  it('a planet in another lord’s sign needs that lord’s position for panchadha', () => {
    expect(() => dignityOf('Su', 40, {}, S)).toThrow(/Ve/)
    expect(dignityOf('Su', 40, {}, withJ({ dignity: { relationshipMode: 'naisargika' } }))).toBe('enemy')
  })
})

describe('jaimini-misc §3 relationships', () => {
  it('§3.1 natural table (every cell) = shipped data = derived from BPHS 3.55', () => {
    const { header, body } = parseTable(NATURAL)
    const MAP: Record<string, string> = { F: 'friend', N: 'neutral', E: 'enemy' }
    const derived = deriveNaturalRelationships()
    expect(body).toHaveLength(7)
    for (const row of body) {
      const p = pid(cell(row, 0)) as SevenPlanetId
      for (let c = 1; c < header.length; c++) {
        const q = pid(cell(header, c)) as SevenPlanetId
        const v = cell(row, c)
        if (v === '–') {
          expect(p).toBe(q)
          expect(NATURAL_RELATIONSHIPS[p][q]).toBeNull()
          continue
        }
        expect([p, q, NATURAL_RELATIONSHIPS[p][q]]).toEqual([p, q, MAP[v]])
        expect([p, q, derived[p][q]]).toEqual([p, q, MAP[v]])
      }
    }
  })
  it('§3.2 tatkalika spot checks', () => {
    const rows: [string, string, 'friend' | 'enemy'][] = [
      ['Ar', 'Ar', 'enemy'], ['Ar', 'Ta', 'friend'], ['Ar', 'Cn', 'friend'], ['Ar', 'Le', 'enemy'], ['Ar', 'Li', 'enemy'],
      ['Ar', 'Sg', 'enemy'], ['Ar', 'Cp', 'friend'], ['Ar', 'Pi', 'friend'], ['Pi', 'Ar', 'friend'], ['Pi', 'Vi', 'enemy'],
    ]
    for (const [a, b, r] of rows) expect([a, b, temporalRelation(signOf(a), signOf(b))]).toEqual([a, b, r])
    // symmetric for all 144 pairs
    for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) expect(temporalRelation(a, b)).toBe(temporalRelation(b, a))
  })
  it('§3.3 panchadha table (every cell)', () => {
    const { header, body } = parseTable(PANCHADHA)
    for (const row of body) {
      for (let c = 1; c < header.length; c++) {
        const nat = key(cell(row, 0)) as 'friend' | 'neutral' | 'enemy'
        const tmp = key(cell(header, c)) as 'friend' | 'enemy'
        expect(compoundRelation(nat, tmp)).toBe(key(cell(row, c).split(' ')[0] ?? ''))
      }
    }
  })
  it('T-RL Rama chart compound matrix (every cell; JU→VE = GE per PVR erratum)', () => {
    const signs: Record<SevenPlanetId, number> = { Su: 0, Mo: 3, Ma: 9, Me: 1, Ju: 3, Ve: 11, Sa: 6 }
    const rel = computeRelationships(signs)
    const { header, body } = parseTable(T_RL)
    let n = 0
    for (const row of body) {
      const p = pid(cell(row, 0)) as SevenPlanetId
      for (let c = 1; c < header.length; c++) {
        const q = pid(cell(header, c)) as SevenPlanetId
        const v = cell(row, c).replace(/\*/g, '')
        if (v === '–') continue
        expect([p, q, rel.compound[p][q]]).toEqual([p, q, ABBR_REL[v]])
        n++
      }
    }
    expect(n).toBe(42)
  })
})

describe('jaimini-misc §4.1 / T-GD graha drishti', () => {
  it('offset table §4.1', () => {
    const { body } = parseTable(DRISHTI_OFFSETS)
    for (const row of body.slice(0, 4)) {
      const offs = cell(row, 2).split(',').map((x) => Number(x.trim()))
      for (const code of cell(row, 0).split(',')) expect([...fullAspectOffsets(pid(code), S)]).toEqual(offs)
    }
    expect(fullAspectOffsets('Ra', S)).toEqual([6])
    expect(fullAspectOffsets('Ke', withJ({ drishti: { nodes: 'none' } }))).toEqual([])
    expect(fullAspectOffsets('Ra', withJ({ drishti: { nodes: 'jupiterLike' } }))).toEqual([4, 6, 8])
  })
  const { body } = parseTable(T_GD)
  it.each(body.map((r) => [`${cell(r, 0)} → ${cell(r, 1)}`, r] as const))('%s', (_n, row) => {
    const from = cell(row, 0)
    const expected = cell(row, 2) === 'true'
    if (from === 'any') {
      for (const p of PLANET_IDS) for (let s = 0; s < 12; s++) expect(aspectsSign(p, s, s, S)).toBe(false)
      return
    }
    const [code, signAbbr] = from.split(/[ ,]+/)
    const st = from.includes('jupiterLike') ? withJ({ drishti: { nodes: 'jupiterLike' } }) : S
    const target = signOf(cell(row, 1).split(' ')[0] ?? '')
    expect(aspectsSign(pid(code ?? ''), signOf(signAbbr ?? ''), target, st)).toBe(expected)
  })
  it('BPHS 26.2–5 quarter grades and display §9.2 vectors', () => {
    const signs = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 4, Ra: 0, Ke: 6 } as Record<PlanetId, number>
    const asp = grahaAspects(signs, S)
    const sat = asp.filter((a) => a.from === 'Sa')
    expect(sat.filter((a) => a.grade === 1).map((a) => a.houseFromPlanet)).toEqual([3, 7, 10])
    expect(sat.filter((a) => a.grade === 1).map((a) => a.toSign)).toEqual([6, 10, 1]) // Li, Aq, Ta (Saturn in Leo)
    expect(sat.map((a) => [a.houseFromPlanet, a.grade])).toEqual([[3, 1], [4, 0.75], [5, 0.5], [7, 1], [8, 0.75], [9, 0.5], [10, 1]])
    const sun = asp.filter((a) => a.from === 'Su')
    expect(sun.map((a) => [a.houseFromPlanet, a.grade])).toEqual([[3, 0.25], [4, 0.75], [5, 0.5], [7, 1], [8, 0.75], [9, 0.5], [10, 0.25]])
    expect(asp.filter((a) => a.from === 'Ma' && a.grade === 1).map((a) => a.houseFromPlanet)).toEqual([4, 7, 8])
    expect(asp.filter((a) => a.from === 'Ju' && a.grade === 1).map((a) => a.houseFromPlanet)).toEqual([5, 7, 9])
    expect(asp.filter((a) => a.from === 'Ra').map((a) => [a.houseFromPlanet, a.grade])).toEqual([[7, 1]])
    // second display vector: Saturn in Aries → Gemini, Libra, Capricorn
    const s2 = grahaAspects({ ...signs, Sa: 0 }, S).filter((a) => a.from === 'Sa' && a.grade === 1).map((a) => a.toSign)
    expect(s2).toEqual([2, 6, 9])
  })
})

describe('jaimini-misc §4.2 / T-SD sputa drishti: strength §B0.4 drishtiValue(…, bphsVerse) (every cell)', () => {
  const { header, body } = parseTable(T_SD)
  it('has 22 rows × 4 columns', () => {
    expect(body).toHaveLength(22)
    expect(header).toHaveLength(5)
  })
  // jaimini-misc §4.2 "Superseded test values": bands are [lo, hi) (BPHS-S1 26.12 "n Rasis &c"), so Jupiter at δ = 150
  // and δ = 270 takes the general rule. The §13 table (E8) still prints the old (lo, hi] values 30 and 30 there.
  const SUPERSEDED: Readonly<Record<string, number>> = { '150|Ju': 0, '270|Ju': 15 }
  const cols: [number, SevenPlanetId[]][] = [[1, ['Su', 'Mo', 'Me', 'Ve']], [2, ['Ma']], [3, ['Ju']], [4, ['Sa']]]
  it.each(body.map((r) => [cell(r, 0), r] as const))('δ = %s', (d, row) => {
    for (const [c, ps] of cols) {
      for (const p of ps) {
        const expected = SUPERSEDED[`${d}|${p}`] ?? Number(cell(row, c))
        expect([p, drishtiValue(Number(d), p, 'bphsVerse')]).toEqual([p, expected])
      }
    }
  })
  it('the overrides replace exactly the two §13 cells jaimini-misc §4.2 supersedes (both printed 30)', () => {
    const rowAt = (d: string): string[] => {
      const r = body.find((x) => cell(x, 0) === d)
      if (r === undefined) throw new Error(`T-SD has no row δ = ${d}`)
      return r
    }
    expect([cell(rowAt('150'), 3), cell(rowAt('270'), 3)]).toEqual(['30', '30'])
    expect(Object.keys(SUPERSEDED)).toEqual(['150|Ju', '270|Ju'])
  })
  it('δ wraps (360 + δ ≡ δ, negative δ)', () => {
    expect(drishtiValue(360 + 60, 'Sa', 'bphsVerse')).toBe(60)
    expect(drishtiValue(-180, 'Su', 'bphsVerse')).toBe(60)
  })
  it('the deleted copy in dignity.ts is gone (one implementation, D19)', async () => {
    const mod: Record<string, unknown> = await import('@engine/dignity')
    expect(mod['sputaDrishtiVirupas']).toBeUndefined()
  })
})

describe('jaimini-misc §5 / T-RD rasi drishti', () => {
  it('full table (every cell)', () => {
    const { body } = parseTable(RASI)
    expect(body).toHaveLength(12)
    const table = rasiAspectTable()
    body.forEach((row, s) => {
      expect(signOf(cell(row, 0))).toBe(s)
      expect(table[s]).toEqual(cell(row, 1).split(',').map(signOf).sort((a, b) => a - b))
    })
  })
  it('additional checks and symmetry', () => {
    const has = (a: string, b: string): boolean => rasiAspects(signOf(a)).includes(signOf(b))
    expect(has('Ar', 'Ta')).toBe(false)
    expect(has('Ta', 'Ar')).toBe(false)
    expect(has('Ta', 'Ge')).toBe(false)
    expect(has('Le', 'Cn')).toBe(false)
    expect(has('Le', 'Ar')).toBe(true)
    expect(has('Ge', 'Ge')).toBe(false)
    expect(has('Pi', 'Ge')).toBe(true)
    for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) expect(rasiAspects(a).includes(b)).toBe(rasiAspects(b).includes(a))
    // C-A: rasi aspects of lagna sign Ta are Cn, Li, Cp
    expect(rasiAspects(1)).toEqual([3, 6, 9])
  })
})

describe('jaimini-misc §11 avasthas', () => {
  it('§11.1 baladi table (every cell)', () => {
    const { body } = parseTable(BALADI_TABLE)
    for (const row of body) {
      const lo = Number(/^\[(\d+),/.exec(cell(row, 0))?.[1])
      for (const d of [lo, lo + 3]) {
        expect(baladiAvastha(d)).toBe(cell(row, 1).toUpperCase()) // Ar, odd
        expect(baladiAvastha(30 + d)).toBe(cell(row, 2).toUpperCase()) // Ta, even
      }
    }
  })
  const { body } = parseTable(T_AV_BALADI)
  it.each(body.map((r) => [cell(r, 0), r] as const))('T-AV baladi λ = %s', (lam, row) => {
    const inParen = /\(([\d.]+)\)/.exec(lam)
    const lon = inParen !== null ? Number(inParen[1]) : Number(lam)
    expect(baladiAvastha(lon)).toBe((cell(row, 1).split(' ')[0] ?? '').toUpperCase())
  })
  it('T-AV jagradadi vectors', () => {
    // C-A (astro-core §7.1 1947-08-14 18:30 UT longitudes)
    const ca = { Su: 117.989017, Mo: 93.983569, Ma: 67.456238, Me: 103.674277, Ju: 205.877686, Ve: 112.561196, Sa: 110.473051, Ra: 35.069725, Ke: 215.069725 }
    const av = computeAvasthas(ca, S)
    expect(av.jagradadi.Mo).toBe('JAGRAT')
    expect(av.jagradadi.Su).toBe('SWAPNA')
    expect([av.jagradadi.Me, av.jagradadi.Ve, av.jagradadi.Sa]).toEqual(['SUSHUPTI', 'SUSHUPTI', 'SUSHUPTI'])
    expect(av.baladi).toMatchObject({ Su: 'BALA', Mo: 'MRITA', Ma: 'KUMARA', Me: 'YUVA', Ju: 'MRITA', Ve: 'KUMARA', Sa: 'KUMARA' })
    // C-C: Saturn in Aries (debilitated) → SUSHUPTI
    expect(jagradadiAvastha('Sa', dms(16, 32, 33), { Ma: 10 }, S)).toBe('SUSHUPTI')
    // T-DG-03 Mercury Vi 15° (MT, exaltation sign) → JAGRAT; Moon Ta 20° (MT) → JAGRAT
    expect(jagradadiAvastha('Me', 165, {}, S)).toBe('JAGRAT')
    expect(jagradadiAvastha('Mo', 50, {}, S)).toBe('JAGRAT')
    // nodes outside their dignity signs → UNDEFINED
    expect(jagradadiAvastha('Ra', 100, {}, S)).toBe('UNDEFINED')
    expect(jagradadiAvastha('Ke', 220, {}, S)).toBe('JAGRAT')
  })
})

const NOT_COMBUST: Readonly<Record<StarPlanetId, boolean>> = { Ma: false, Me: false, Ju: false, Ve: false, Sa: false }
const gy = (over: Partial<GrahaYuddhaSettings> = {}): GrahaYuddhaSettings => ({ ...S.core.grahaYuddha, ...over })
/** Five star-planets far apart (no pair within 30°), latitude 0. */
const farApart = (): Record<StarPlanetId, YuddhaBody> => ({
  Ma: { lon: 10, lat: 0 }, Me: { lon: 50, lat: 0 }, Ju: { lon: 90, lat: 0 }, Ve: { lon: 130, lat: 0 }, Sa: { lon: 170, lat: 0 },
})
const war = (
  bodies: Record<StarPlanetId, YuddhaBody>,
  over: Partial<GrahaYuddhaSettings> = {},
  magnitudes: Partial<Record<StarPlanetId, number>> | null = null,
  combust: Readonly<Record<StarPlanetId, boolean>> = NOT_COMBUST,
  warnings?: ChartWarning[],
): ReturnType<typeof grahaYuddha> => grahaYuddha({ bodies, combust, magnitudes }, gy(over), warnings)
const NAME: Readonly<Record<StarPlanetId, string>> = { Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn' }

describe('jaimini-misc §12 / T-GY graha yuddha under astro-core §7.4 (pure, spec latitudes and magnitudes)', () => {
  const { body } = parseTable(T_GY)
  it('has GY-01..05', () => expect(body).toHaveLength(5))
  it.each(body.map((r) => [cell(r, 0), r] as const))('%s', (_id, row) => {
    const [x, y] = cell(row, 2).split(',').map((v) => pid(v) as StarPlanetId)
    if (x === undefined || y === undefined) throw new Error('pair')
    const sep = Number(cell(row, 3))
    const bodies = farApart()
    bodies[x] = { lon: 200, lat: num(cell(row, 4)) }
    bodies[y] = { lon: 200 + sep, lat: num(cell(row, 5)) }
    const mags = { [x]: num(cell(row, 6)), [y]: num(cell(row, 7)) }
    const [a, b] = STAR_PLANET_IDS.indexOf(x) < STAR_PLANET_IDS.indexOf(y) ? [x, y] : [y, x]
    const other = (w: StarPlanetId): StarPlanetId => (w === a ? b : a)
    const nl = war(bodies, { victorRule: 'northernLatitude' }, mags)
    expect(nl.excluded).toEqual([])
    expect(nl.yuddha).toHaveLength(1)
    const p = nl.yuddha[0]
    expect([p?.a, p?.b]).toEqual([a, b])
    expect(p?.separationDeg).toBeCloseTo(sep, 9)
    const wN = pid(cell(row, 8)) as StarPlanetId
    expect([p?.winner, p?.loser, p?.rule]).toEqual([wN, other(wN), 'northernLatitude'])
    const wB = pid(cell(row, 9)) as StarPlanetId
    const br = war(bodies, { victorRule: 'brightness' }, mags).yuddha[0]
    expect([br?.winner, br?.loser, br?.rule]).toEqual([wB, other(wB), 'brightness'])
    const ve = war(bodies, { victorRule: 'northernLatitude', venusAlwaysWins: true }, mags).yuddha[0]
    if (a === 'Ve' || b === 'Ve') expect([ve?.winner, ve?.rule]).toEqual(['Ve', 'venusAlwaysWins'])
    else expect([ve?.winner, ve?.rule]).toEqual([wN, 'northernLatitude'])
  })
})

describe('astro-core §7.4 graha yuddha (pure)', () => {
  it('§7.4.1 defaults and §7.4.4 chains', () => {
    expect(S.core.grahaYuddha).toEqual({ maxSeparationDeg: 1, victorRule: 'northernLatitude', venusAlwaysWins: false, excludeCombust: false })
    expect(YUDDHA_CHAINS).toEqual({
      northernLatitude: ['northernLatitude', 'brightness'],
      brightness: ['brightness', 'northernLatitude'],
      lesserLongitude: ['lesserLongitude', 'northernLatitude', 'brightness'],
      higherLongitude: ['higherLongitude', 'northernLatitude', 'brightness'],
    })
  })
  it('§7.4.9 table: separations, war flags and both victor rules', () => {
    const { body: rows } = parseTable(YUDDHA)
    expect(rows).toHaveLength(7)
    let wars = 0
    for (const row of rows) {
      const pair = cell(row, 1)
      if (pair === '—') {
        expect(cell(row, 3)).toBe('no pair within 1°')
        continue
      }
      const m = /^(\w\w) ([\d.]+) \(([^)]+)\) \/ (\w\w) ([\d.]+) \(([^)]+)\)$/.exec(pair)
      if (m === null) throw new Error(pair)
      expect(cell(row, 3)).toBe('yes')
      const x = pid(m[1] ?? '') as StarPlanetId
      const y = pid(m[4] ?? '') as StarPlanetId
      const bodies = farApart()
      bodies[x] = { lon: Number(m[2]), lat: num(m[3] ?? '') }
      bodies[y] = { lon: Number(m[5]), lat: num(m[6] ?? '') }
      const nl = war(bodies)
      expect(nl.yuddha).toHaveLength(1)
      expect(nl.excluded).toEqual([])
      // λ printed to 4 decimals: |Δλ| recomputed from them may differ by up to 1e-4 from the printed |Δλ|
      expect(Math.abs((nl.yuddha[0]?.separationDeg ?? NaN) - Number(cell(row, 2)))).toBeLessThanOrEqual(1.0001e-4)
      expect(NAME[nl.yuddha[0]?.winner ?? 'Ma']).toBe(cell(row, 4))
      expect(nl.yuddha[0]?.rule).toBe('northernLatitude')
      const ll = war(bodies, { victorRule: 'lesserLongitude' }).yuddha[0]
      expect(NAME[ll?.winner ?? 'Ma']).toBe(cell(row, 5))
      expect(ll?.rule).toBe('lesserLongitude')
      wars++
    }
    expect(wars).toBe(6)
  })
  it('§7.4.4 L and H are zodiacal across 0° Aries (λa 0.3, λb 359.8)', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 0.3, lat: 0 }
    bodies.Me = { lon: 359.8, lat: 0 }
    const l = war(bodies, { victorRule: 'lesserLongitude' }).yuddha
    expect(l[0]?.separationDeg).toBeCloseTo(0.5, 12)
    expect([l[0]?.a, l[0]?.b, l[0]?.winner, l[0]?.loser, l[0]?.rule]).toEqual(['Ma', 'Me', 'Me', 'Ma', 'lesserLongitude'])
    const h = war(bodies, { victorRule: 'higherLongitude' }).yuddha
    expect([h[0]?.winner, h[0]?.loser, h[0]?.rule]).toEqual(['Ma', 'Me', 'higherLongitude'])
  })
  it('§7.4.3 strict < window; 0 disables; the window ignores sign boundaries', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 100, lat: 0.1 }
    bodies.Ju = { lon: 101, lat: 0 }
    expect(war(bodies)).toEqual({ yuddha: [], excluded: [] }) // exactly 1.0° is not a war
    expect(war(bodies, { maxSeparationDeg: 1.0000001 }).yuddha).toHaveLength(1)
    bodies.Ju = { lon: 100, lat: 0 }
    expect(war(bodies, { maxSeparationDeg: 0 })).toEqual({ yuddha: [], excluded: [] }) // sep 0 < 0 is false
    bodies.Ma = { lon: 29.8, lat: 0.1 } // Ar 29.8 / Ta 0.3
    bodies.Ju = { lon: 30.3, lat: 0 }
    expect(war(bodies).yuddha.map((y) => [y.a, y.b, y.winner])).toEqual([['Ma', 'Ju', 'Ma']])
  })
  it('§7.4.3 three mutually close planets: every pair independently (a planet can win one war and lose another)', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 100, lat: 0.1 }
    bodies.Ju = { lon: 100.4, lat: 0.3 }
    bodies.Sa = { lon: 100.8, lat: -0.2 }
    const r = war(bodies)
    expect(r.yuddha.map((x) => [x.a, x.b, x.winner, x.loser])).toEqual([
      ['Ma', 'Ju', 'Ju', 'Ma'],
      ['Ma', 'Sa', 'Ma', 'Sa'],
      ['Ju', 'Sa', 'Ju', 'Sa'],
    ])
    // one pair a samāgama, the other two still wars
    bodies.Sa = { lon: 100.8, lat: 0.1 }
    const t = war(bodies)
    expect(t.yuddha.map((x) => [x.a, x.b, x.winner])).toEqual([['Ma', 'Ju', 'Ju'], ['Ju', 'Sa', 'Ju']])
    expect(t.excluded.map((x) => [x.a, x.b, x.reason])).toEqual([['Ma', 'Sa', 'samagama']])
  })
  it('§7.4.5 both lists are ordered by STAR index of a, then b: (Ma, Sa) before (Me, Ju)', () => {
    const bodies = farApart()
    bodies.Me = { lon: 200, lat: 0 }
    bodies.Ju = { lon: 200.5, lat: 0.2 }
    bodies.Ma = { lon: 300, lat: 0.4 }
    bodies.Sa = { lon: 300.5, lat: 0 }
    expect(war(bodies).yuddha.map((y) => [y.a, y.b])).toEqual([['Ma', 'Sa'], ['Me', 'Ju']])
    bodies.Ju = { lon: 200.5, lat: 0 }
    bodies.Sa = { lon: 300.5, lat: 0.4 }
    expect(war(bodies).excluded.map((y) => [y.a, y.b])).toEqual([['Ma', 'Sa'], ['Me', 'Ju']])
  })
  it('§7.4.4 N: the algebraically larger latitude wins (−0.6 is north of −1.1); latitudes and magnitudes are reported', () => {
    const bodies = farApart()
    bodies.Ju = { lon: 347.9, lat: -1.1 }
    bodies.Ve = { lon: 347.7, lat: -0.6 }
    const r = war(bodies, {}, { Ju: -2.1, Ve: -3.9 }).yuddha
    expect(r).toEqual([{ a: 'Ju', b: 'Ve', separationDeg: expect.closeTo(0.2, 12) as number, latA: -1.1, latB: -0.6, magA: -2.1, magB: -3.9, winner: 'Ve', loser: 'Ju', rule: 'northernLatitude' }])
    expect(war(bodies).yuddha[0]).toMatchObject({ magA: null, magB: null })
  })
  it('§7.4.4 fallbacks: equal latitudes → brightness; brightness without magnitudes → N; never throws', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 100, lat: 0.5 }
    bodies.Ju = { lon: 100.5, lat: 0.5 }
    const w: ChartWarning[] = []
    expect(war(bodies, {}, { Ma: 1, Ju: -2 }, NOT_COMBUST, w).yuddha.map((y) => [y.winner, y.loser, y.rule])).toEqual([['Ju', 'Ma', 'brightness']])
    expect(w).toEqual([
      {
        code: 'YUDDHA_FALLBACK',
        severity: 'info',
        message: 'Mars and Jupiter: graha yuddha decided by brightness (northernLatitude could not decide)',
        source: 'astro-core §7.4',
        data: { a: 'Ma', b: 'Ju', rule: 'brightness', victorRule: 'northernLatitude' },
      },
    ])
    bodies.Ju = { lon: 100.5, lat: 0.7 }
    const w2: ChartWarning[] = []
    expect(war(bodies, { victorRule: 'brightness' }, null, NOT_COMBUST, w2).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ju', 'northernLatitude']])
    expect(war(bodies, { victorRule: 'brightness' }, { Ma: 1 }).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ju', 'northernLatitude']]) // one magnitude missing
    expect(w2.map((x) => [x.code, x.data])).toEqual([['YUDDHA_FALLBACK', { a: 'Ma', b: 'Ju', rule: 'northernLatitude', victorRule: 'brightness' }]])
  })
  it('§7.4.4 samāgama: an undecided pair is an exclusion with a warning, never a war or an exception (BS 17.11)', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 100, lat: 0.5 }
    bodies.Ju = { lon: 100.5, lat: 0.5 }
    for (const victorRule of ['northernLatitude', 'brightness'] as const) {
      for (const mags of [null, { Ma: 1, Ju: 1 }]) {
        const w: ChartWarning[] = []
        const r = war(bodies, { victorRule }, mags, NOT_COMBUST, w)
        expect(r).toEqual({ yuddha: [], excluded: [{ a: 'Ma', b: 'Ju', separationDeg: 0.5, reason: 'samagama', combustA: false, combustB: false }] })
        expect(w).toEqual([
          {
            code: 'YUDDHA_SAMAGAMA',
            severity: 'info',
            message: 'Mars and Jupiter are within the graha yuddha orb but no victor can be decided: samāgama, not a war',
            source: 'astro-core §7.4',
            data: { a: 'Ma', b: 'Ju', separationDeg: 0.5 },
          },
        ])
      }
    }
    // a longitude rule still decides (chain L, N, B); identical longitudes and latitudes leave even it undecided
    expect(war(bodies, { victorRule: 'lesserLongitude' }).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ma', 'lesserLongitude']])
    bodies.Ju = { lon: 100, lat: 0.5 }
    expect(war(bodies, { victorRule: 'higherLongitude' }, { Ma: 1, Ju: 1 }).excluded.map((x) => x.reason)).toEqual(['samagama'])
  })
  it('§7.4.4 tie threshold 1e-9 in each step’s unit', () => {
    const bodies = farApart()
    bodies.Ma = { lon: 100, lat: 0.5 }
    bodies.Ju = { lon: 100.5, lat: 0.5 + 5e-10 }
    expect(war(bodies).excluded.map((x) => x.reason)).toEqual(['samagama'])
    bodies.Ju = { lon: 100.5, lat: 0.5 + 2e-9 }
    expect(war(bodies).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ju', 'northernLatitude']])
    bodies.Ju = { lon: 100.5, lat: 0.5 }
    expect(war(bodies, { victorRule: 'brightness' }, { Ma: 1, Ju: 1 + 5e-10 }).excluded).toHaveLength(1)
    expect(war(bodies, { victorRule: 'brightness' }, { Ma: 1, Ju: 1 + 2e-9 }).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ma', 'brightness']])
    bodies.Ju = { lon: 100 + 5e-10, lat: 0.5 }
    expect(war(bodies, { victorRule: 'lesserLongitude' }).excluded.map((x) => x.reason)).toEqual(['samagama'])
    bodies.Ju = { lon: 100 + 2e-9, lat: 0.5 }
    expect(war(bodies, { victorRule: 'lesserLongitude' }).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Ma', 'lesserLongitude']])
  })
  it('§7.4.4 venusAlwaysWins precedes the chain and carries no fallback warning', () => {
    const bodies = farApart()
    bodies.Ve = { lon: 200, lat: -2 }
    bodies.Sa = { lon: 200.2, lat: 2 }
    const w: ChartWarning[] = []
    for (const victorRule of ['northernLatitude', 'lesserLongitude', 'higherLongitude', 'brightness'] as const) {
      expect(war(bodies, { victorRule, venusAlwaysWins: true }, { Ve: 5, Sa: -5 }, NOT_COMBUST, w).yuddha.map((y) => [y.a, y.b, y.winner, y.loser, y.rule])).toEqual([
        ['Ve', 'Sa', 'Ve', 'Sa', 'venusAlwaysWins'],
      ])
    }
    expect(w.map((x) => x.code)).toEqual(['UNVERIFIED_RULE']) // higherLongitude only
    expect(war(bodies).yuddha[0]?.winner).toBe('Sa')
  })
  it('§7.4.3 excludeCombust: either member combust → exclusion before the victor; off → the flags change nothing', () => {
    const bodies = farApart()
    bodies.Ve = { lon: 200, lat: -2 }
    bodies.Sa = { lon: 200.2, lat: 2 }
    const veCombust = { ...NOT_COMBUST, Ve: true }
    const saCombust = { ...NOT_COMBUST, Sa: true }
    const w: ChartWarning[] = []
    expect(war(bodies, { excludeCombust: true, venusAlwaysWins: true }, null, veCombust, w)).toEqual({
      yuddha: [],
      excluded: [{ a: 'Ve', b: 'Sa', separationDeg: expect.closeTo(0.2, 12) as number, reason: 'combust', combustA: true, combustB: false }],
    })
    expect(w).toEqual([
      { code: 'UNVERIFIED_RULE', severity: 'info', message: 'Combust planets excluded from graha yuddha: no primary source located', source: 'astro-core §7.4' },
    ]) // no per-pair warning for a combust exclusion
    expect(war(bodies, { excludeCombust: true }, null, saCombust).excluded.map((x) => [x.reason, x.combustA, x.combustB])).toEqual([['combust', false, true]])
    expect(war(bodies, { excludeCombust: true }, null, { ...NOT_COMBUST, Ma: true }).yuddha.map((y) => y.winner)).toEqual(['Sa']) // another planet combust
    expect(war(bodies, { excludeCombust: false }, null, veCombust).yuddha.map((y) => [y.winner, y.rule])).toEqual([['Sa', 'northernLatitude']])
    // a samāgama still records the combustion flags
    bodies.Sa = { lon: 200.2, lat: -2 }
    expect(war(bodies, {}, null, veCombust).excluded.map((x) => [x.reason, x.combustA, x.combustB])).toEqual([['samagama', true, false]])
  })
  it('§7.4.6 UNVERIFIED_RULE once per call while higherLongitude or excludeCombust is set, also with no pair; nothing by default', () => {
    const w: ChartWarning[] = []
    war(farApart(), { victorRule: 'higherLongitude', excludeCombust: true }, null, NOT_COMBUST, w)
    expect(w.map((x) => [x.code, x.severity, x.message, x.source])).toEqual([
      ['UNVERIFIED_RULE', 'info', 'Graha yuddha victor by higher longitude: no primary source located', 'astro-core §7.4'],
      ['UNVERIFIED_RULE', 'info', 'Combust planets excluded from graha yuddha: no primary source located', 'astro-core §7.4'],
    ])
    const d: ChartWarning[] = []
    for (const victorRule of ['northernLatitude', 'lesserLongitude', 'brightness'] as const) war(farApart(), { victorRule, venusAlwaysWins: true }, null, NOT_COMBUST, d)
    expect(d).toEqual([])
  })
  it('computeDignity: the Sun, the Moon and the nodes never fight; combust flags come from the chart’s combustion', () => {
    const lon: Record<PlanetId, number> = { Su: 100.1, Mo: 100.2, Ma: 100, Me: 100.3, Ju: 250, Ve: 280, Sa: 310, Ra: 100.4, Ke: 280.4 }
    const lat: Partial<Record<PlanetId, number>> = { Ma: 0.5, Me: -0.5 }
    const bodies = Object.fromEntries(PLANET_IDS.map((p) => [p, { lon: lon[p], lat: lat[p] ?? 0 }])) as Record<PlanetId, { lon: number; lat: number }>
    const combustion = Object.fromEntries(
      PLANET_IDS.map((p) => [p, { combust: p === 'Me', distanceDeg: 0, orbDeg: null, measure: 'longitude' as const, fellBackToLongitude: false }]),
    ) as Parameters<typeof computeDignity>[0]['combustion']
    const run = (patch: DeepPartial<CalcSettings>): ReturnType<typeof computeDignity> =>
      computeDignity({ bodies, combustion, settings: mergeCalcSettings(patch), warnings: [] })
    const d = run({})
    expect(d.yuddha.map((y) => [y.a, y.b, y.winner, y.loser, y.rule])).toEqual([['Ma', 'Me', 'Ma', 'Me', 'northernLatitude']])
    expect(d.yuddhaExcluded).toEqual([])
    const x = run({ core: { grahaYuddha: { excludeCombust: true } } })
    expect(x.yuddha).toEqual([])
    expect(x.yuddhaExcluded).toEqual([{ a: 'Ma', b: 'Me', separationDeg: expect.closeTo(0.3, 12) as number, reason: 'combust', combustA: false, combustB: true }])
  })
})
