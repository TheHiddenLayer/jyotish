import { describe, expect, it } from 'vitest'
import type { CalcSettings, CompoundRelation, DeepPartial, DignityKey, PlanetId, SevenPlanetId, StarPlanetId } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { EXALTATION, MOOLATRIKONA, OWN_SIGNS } from '@shared/constants'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import {
  NATURAL_RELATIONSHIPS,
  aspectsSign,
  baladiAvastha,
  compoundRelation,
  computeAvasthas,
  computeRelationships,
  deriveNaturalRelationships,
  dignityOf,
  effectiveYuddhaOptions,
  fullAspectOffsets,
  grahaAspects,
  grahaYuddha,
  jagradadiAvastha,
  nodeDignitySigns,
  rasiAspectTable,
  rasiAspects,
  signCoLord,
  signLord,
  sputaDrishtiVirupas,
  temporalRelation,
  type YuddhaOptions,
} from '@engine/dignity'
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

describe('jaimini-misc §4.2 / T-SD sputa drishti (every cell)', () => {
  const { header, body } = parseTable(T_SD)
  it('has 22 rows × 4 columns', () => {
    expect(body).toHaveLength(22)
    expect(header).toHaveLength(5)
  })
  const cols: [number, SevenPlanetId[]][] = [[1, ['Su', 'Mo', 'Me', 'Ve']], [2, ['Ma']], [3, ['Ju']], [4, ['Sa']]]
  it.each(body.map((r) => [cell(r, 0), r] as const))('δ = %s', (d, row) => {
    for (const [c, ps] of cols) {
      for (const p of ps) expect([p, sputaDrishtiVirupas(p, Number(d))]).toEqual([p, Number(cell(row, c))])
    }
  })
  it('δ wraps (360 + δ ≡ δ, negative δ)', () => {
    expect(sputaDrishtiVirupas('Sa', 360 + 60)).toBe(60)
    expect(sputaDrishtiVirupas('Su', -180)).toBe(60)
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

describe('jaimini-misc §12 / T-GY graha yuddha (pure, spec latitudes and magnitudes)', () => {
  const opt = (rule: YuddhaOptions['rule'], venus = false): YuddhaOptions => ({ maxSeparationDeg: 1, rule, venusAlwaysWins: venus, source: 'jaimini.yuddha' })
  const base = (): Record<StarPlanetId, { lon: number; lat: number }> => ({
    Ma: { lon: 10, lat: 0 }, Me: { lon: 50, lat: 0 }, Ju: { lon: 90, lat: 0 }, Ve: { lon: 130, lat: 0 }, Sa: { lon: 170, lat: 0 },
  })
  const { body } = parseTable(T_GY)
  it('has GY-01..05', () => expect(body).toHaveLength(5))
  it.each(body.map((r) => [cell(r, 0), r] as const))('%s', (_id, row) => {
    const [a, b] = cell(row, 2).split(',').map((x) => pid(x) as StarPlanetId)
    if (a === undefined || b === undefined) throw new Error('pair')
    const sep = Number(cell(row, 3))
    const bodies = base()
    bodies[a] = { lon: 200, lat: num(cell(row, 4)) }
    bodies[b] = { lon: 200 + sep, lat: num(cell(row, 5)) }
    const mags = { [a]: num(cell(row, 6)), [b]: num(cell(row, 7)) }
    const north = grahaYuddha(bodies, opt('northernLatitude'), mags)
    expect(north).toHaveLength(1)
    expect(north[0]?.separationDeg).toBeCloseTo(sep, 9)
    expect(north[0]?.winner).toBe(pid(cell(row, 8)))
    expect(grahaYuddha(bodies, opt('brightness'), mags)[0]?.winner).toBe(pid(cell(row, 9)))
    expect(grahaYuddha(bodies, opt('northernLatitude', true), mags)[0]?.winner).toBe(a === 'Ve' || b === 'Ve' ? 'Ve' : pid(cell(row, 8)))
  })
  it('astro-core §7.4 table: separations, war flags and both victor rules', () => {
    const { body: rows } = parseTable(YUDDHA)
    expect(rows).toHaveLength(7)
    for (const row of rows) {
      const pair = cell(row, 1)
      if (pair === '—') continue
      const m = /^(\w\w) ([\d.]+) \(([^)]+)\) \/ (\w\w) ([\d.]+) \(([^)]+)\)$/.exec(pair)
      if (m === null) throw new Error(pair)
      const a = pid(m[1] ?? '') as StarPlanetId
      const b = pid(m[4] ?? '') as StarPlanetId
      const bodies = base()
      bodies[a] = { lon: Number(m[2]), lat: num(m[3] ?? '') }
      bodies[b] = { lon: Number(m[5]), lat: num(m[6] ?? '') }
      const nl = grahaYuddha(bodies, opt('northernLatitude'))
      expect(nl).toHaveLength(1)
      // λ printed to 4 decimals: |Δλ| recomputed from them may differ by up to 1e-4 from the printed |Δλ|
      expect(Math.abs((nl[0]?.separationDeg ?? NaN) - Number(cell(row, 2)))).toBeLessThanOrEqual(1.0001e-4)
      const name = (p: StarPlanetId | undefined): string => ({ Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn' })[p ?? 'Ma']
      expect(name(nl[0]?.winner)).toBe(cell(row, 4))
      expect(name(grahaYuddha(bodies, opt('lesserLongitude'))[0]?.winner)).toBe(cell(row, 5))
    }
  })
  it('lesserLongitude across 0° Aries is zodiacal (astro-core §7.4 review)', () => {
    const bodies = base()
    bodies.Ma = { lon: 0.3, lat: 0 }
    bodies.Me = { lon: 359.8, lat: 0 }
    const r = grahaYuddha(bodies, opt('lesserLongitude'))
    expect(r[0]?.separationDeg).toBeCloseTo(0.5, 12)
    expect(r[0]?.winner).toBe('Me')
  })
  it('strict < threshold; every pair of three mutually close planets; Sun/Moon/nodes excluded by type', () => {
    const bodies = base()
    bodies.Ma = { lon: 100, lat: 0.1 }
    bodies.Ju = { lon: 101, lat: 0 }
    expect(grahaYuddha(bodies, opt('northernLatitude'))).toHaveLength(0) // exactly 1.0° → no war
    bodies.Ju = { lon: 100.4, lat: 0.3 }
    bodies.Sa = { lon: 100.8, lat: -0.2 }
    const r = grahaYuddha(bodies, opt('northernLatitude'))
    expect(r.map((x) => [x.a, x.b, x.winner])).toEqual([['Ma', 'Ju', 'Ju'], ['Ma', 'Sa', 'Ma'], ['Ju', 'Sa', 'Ju']])
  })
  it('brightness needs magnitudes; equal latitudes fall back to brightness', () => {
    const bodies = base()
    bodies.Ma = { lon: 100, lat: 0.5 }
    bodies.Ju = { lon: 100.5, lat: 0.5 }
    expect(() => grahaYuddha(bodies, opt('brightness'))).toThrow(/magnitudes/)
    const r = grahaYuddha(bodies, opt('northernLatitude'), { Ma: 1, Ju: -2 })
    expect([r[0]?.winner, r[0]?.rule]).toEqual(['Ju', 'brightness'])
  })
  it('effective settings: jaimini.yuddha when customised, else core.grahaYuddha; conflict warned', () => {
    expect(effectiveYuddhaOptions(S)).toMatchObject({ maxSeparationDeg: 1, rule: 'northernLatitude', venusAlwaysWins: false, source: 'core.grahaYuddha' })
    const core = mergeCalcSettings({ core: { grahaYuddha: { victorRule: 'lesserLongitude' } } })
    expect(effectiveYuddhaOptions(core)).toMatchObject({ rule: 'lesserLongitude', source: 'core.grahaYuddha' })
    const j = mergeCalcSettings({ jaimini: { yuddha: { winnerRule: 'latitudeVenusAlwaysWins' } } })
    expect(effectiveYuddhaOptions(j)).toMatchObject({ rule: 'northernLatitude', venusAlwaysWins: true, source: 'jaimini.yuddha' })
    const both = mergeCalcSettings({ jaimini: { yuddha: { winnerRule: 'brightness' } }, core: { grahaYuddha: { venusAlwaysWins: true } } })
    const w: never[] = []
    expect(effectiveYuddhaOptions(both, w)).toMatchObject({ rule: 'brightness', source: 'jaimini.yuddha' })
    expect(w).toHaveLength(1)
  })
})
