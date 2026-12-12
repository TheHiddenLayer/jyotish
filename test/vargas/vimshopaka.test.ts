import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, DeepPartial, SevenPlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import {
  AMSA_GROUP_NAMES,
  VIMSHOPAKA_SCHEMES,
  VISHWA_POINTS,
  type VishwaRelation,
  amsaGroup,
  computeVargas,
  vargaSign,
  vimshopakaForPlanet,
  vimshopakaGrade,
  vimshopakaScore,
  vimshopakaWeights,
} from '@engine/vargas'
import { AMSA_NAMES, COSBY, GRADES8, W, WEIGHTS } from './spec-tables'
import { cell, dms, parseTable, signOf } from './md'

const S = DEFAULT_CALC_SETTINGS
const withV = (patch: DeepPartial<CalcSettings['vargas']>): CalcSettings => mergeCalcSettings({ vargas: patch })
const CH6 = withV({ vimshopaka: { saptavargaWeights: 'chapter6Order' } })

describe('vargas §7.1 weights table (every cell) and totals', () => {
  const { header, body } = parseTable(WEIGHTS)
  const cols: [number, VimshopakaScheme, 'santhanamTable' | 'chapter6Order'][] = [
    [1, 'shadvarga', 'santhanamTable'],
    [2, 'saptavarga', 'santhanamTable'],
    [3, 'saptavarga', 'chapter6Order'],
    [4, 'dasavarga', 'santhanamTable'],
    [5, 'shodasavarga', 'santhanamTable'],
  ]
  it('header names the five columns', () => {
    expect(header).toHaveLength(6)
    expect(body).toHaveLength(17)
  })
  it.each(cols)('column %s (%s, %s)', (c, scheme, order) => {
    const w = vimshopakaWeights(scheme, order)
    let total = 0
    for (const row of body) {
      const key = cell(row, 0).replace(/\*/g, '')
      const v = cell(row, c).replace(/\*/g, '')
      if (key === 'Total') {
        expect(Number(v)).toBe(20)
        continue
      }
      expect([key, w[key as VargaKey] ?? '–']).toEqual([key, v === '–' ? '–' : Number(v)])
      if (v !== '–') total += Number(v)
    }
    expect(total).toBe(20)
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBe(20)
  })
})

describe('vargas §11.3 Vimshopaka vectors W1–W9', () => {
  const REL: Record<string, VishwaRelation> = {
    own: 'own', adhimitra: 'greatFriend', mitra: 'friend', sama: 'neutral', shatru: 'enemy', adhishatru: 'greatEnemy',
  }
  const schemeOf = (txt: string): { schemes: VimshopakaScheme[]; orders: ('santhanamTable' | 'chapter6Order')[] } => {
    if (txt === 'each scheme') return { schemes: [...VIMSHOPAKA_SCHEMES], orders: ['santhanamTable', 'chapter6Order'] }
    const s = txt.split(' ')[0]?.toLowerCase() as VimshopakaScheme
    return { schemes: [s], orders: [txt.includes('chapter6Order') ? 'chapter6Order' : 'santhanamTable'] }
  }
  const { body } = parseTable(W)
  it('has W1..W9', () => expect(body.map((r) => cell(r, 0))).toEqual(['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9']))
  it.each(body.map((r) => [cell(r, 0), r] as const))('%s', (_id, row) => {
    const expected = Number(cell(row, 3).split(' ')[0])
    const { schemes, orders } = schemeOf(cell(row, 1))
    for (const scheme of schemes) {
      for (const order of orders) {
        const vishwa: Partial<Record<VargaKey, number>> = {}
        let others: VishwaRelation | null = null
        for (const part of cell(row, 2).split(',').map((x) => x.trim())) {
          const words = part.split(' ')
          const rel = REL[words[words.length - 1] ?? '']
          if (rel === undefined) throw new Error(part)
          if (part.startsWith('all')) others = rel
          else vishwa[words[0] as VargaKey] = VISHWA_POINTS[rel]
        }
        for (const k of Object.keys(vimshopakaWeights(scheme, order)) as VargaKey[]) {
          if (vishwa[k] === undefined) {
            if (others === null) throw new Error(`no relation for ${k}`)
            vishwa[k] = VISHWA_POINTS[others]
          }
        }
        expect(vimshopakaScore(scheme, vishwa, order)).toBeCloseTo(expected, 9)
      }
    }
  })
  it('W1 full pipeline: Venus Cp 4°32′30″ (P35) in the printed chart (Saturn Li, Moon Le) → 16.8', () => {
    // vargas §11.6 VD-1: D1 signs of the printed chart (BPHS-S pp. 53, 98). Venus→Saturn: natural F, Li is the 10th
    // from Cp → temporal F → adhimitra; Venus→Moon: natural E, Le is the 8th from Cp → temporal E → adhishatru.
    const venus = 270 + dms(4, 32, 30)
    const signs: Record<SevenPlanetId, number> = { Su: 10, Mo: 4, Ma: 6, Me: 9, Ju: 8, Ve: 9, Sa: 6 }
    const r = vimshopakaForPlanet('Ve', venus, 'shadvarga', signs, S)
    expect(r.score).toBeCloseTo(16.8, 9)
    expect(r.contributions.map((c) => [c.varga, c.vishwa])).toEqual([
      ['D1', 18], ['D2', 5], ['D3', 18], ['D9', 18], ['D12', 18], ['D30', 20],
    ])
    expect(r.contributions.map((c) => c.points.toFixed(2))).toEqual(['5.40', '0.50', '3.60', '4.50', '1.80', '1.00'])
    expect(r.grade).toBe('whollyFavourable')
    // vargas §1.5.3: the varga-sign temporal basis would give sama in D2, D3 and D12 and 14.9; the D1 basis is used
    expect(r.contributions.filter((c) => c.vishwa === VISHWA_POINTS.neutral)).toEqual([])
  })
  it('vishwa table §7.2', () => {
    expect(VISHWA_POINTS).toEqual({ own: 20, greatFriend: 18, friend: 15, neutral: 10, enemy: 7, greatEnemy: 5 })
  })
})

describe('vargas §7.3 grading', () => {
  it('bphs4: <5, [5,10), [10,15], >15', () => {
    expect(vimshopakaGrade(4.99, 'bphs4')).toBe('notAuspicious')
    expect(vimshopakaGrade(5, 'bphs4')).toBe('someGood')
    expect(vimshopakaGrade(9.999, 'bphs4')).toBe('someGood')
    expect(vimshopakaGrade(10, 'bphs4')).toBe('mediocre')
    expect(vimshopakaGrade(15, 'bphs4')).toBe('mediocre')
    expect(vimshopakaGrade(15 + 1e-12, 'bphs4')).toBe('mediocre') // 1e-9 tolerance
    expect(vimshopakaGrade(15.01, 'bphs4')).toBe('whollyFavourable')
  })
  it('santhanam8: every band of the table, half-open, 20 → Atipoorna', () => {
    const { body } = parseTable(GRADES8)
    expect(body).toHaveLength(8)
    for (const row of body) {
      const [lo, hi] = cell(row, 1).split('–').map((x) => Number(x.trim()))
      if (lo === undefined || hi === undefined) throw new Error('band')
      expect(vimshopakaGrade(lo, 'santhanam8')).toBe(cell(row, 0))
      expect(vimshopakaGrade((lo + hi) / 2, 'santhanam8')).toBe(cell(row, 0))
    }
    expect(vimshopakaGrade(20, 'santhanam8')).toBe('Atipoorna')
  })
})

describe('vargas §7.2 dignity modes and options', () => {
  // D1 signs: Su Ar, Mo Ta, Ma Ar, Me Vi, Ju Sg, Ve Li, Sa Aq (the Sun is moved where a test needs it)
  const signs: Record<SevenPlanetId, number> = { Su: 0, Mo: 1, Ma: 0, Me: 5, Ju: 8, Ve: 6, Sa: 10 }
  const sunIn = (s: number): Record<SevenPlanetId, number> => ({ ...signs, Su: s })
  it('exaltMtOwnFull: exaltation/MT/own sign = 20, debilitation = 0 (sign level)', () => {
    const st = withV({ vimshopaka: { dignityMode: 'exaltMtOwnFull' } })
    // Sun at Ar 10° (exalted): D1 Ar → 20 under exaltMtOwnFull. Under the default the relation to Mars (lord of Ar)
    // counts: natural friend (BPHS 3.55), Mars in the same sign → temporal enemy → neutral → 10.
    const r = vimshopakaForPlanet('Su', 10, 'shadvarga', sunIn(0), st)
    expect(r.contributions[0]?.vishwa).toBe(20)
    const def = vimshopakaForPlanet('Su', 10, 'shadvarga', sunIn(0), S)
    expect(def.contributions[0]?.vishwa).toBe(VISHWA_POINTS.neutral)
    // Sun at Li 10° (debilitated): D1 → 0
    expect(vimshopakaForPlanet('Su', 190, 'shadvarga', sunIn(6), st).contributions[0]?.vishwa).toBe(0)
  })
  it('score is always in [5, 20] under the default mode', () => {
    for (let lon = 0.37; lon < 360; lon += 7.3) {
      for (const scheme of VIMSHOPAKA_SCHEMES) {
        const r = vimshopakaForPlanet('Ju', lon, scheme, { ...signs, Ju: Math.floor(lon / 30) }, S)
        expect(r.score).toBeGreaterThanOrEqual(5 - 1e-9)
        expect(r.score).toBeLessThanOrEqual(20 + 1e-9)
        expect(r.contributions.reduce((a, c) => a + c.points, 0)).toBeCloseTo(r.score, 12)
      }
    }
  })
  it('horaSpecial (UNVERIFIED): Sun in the Sun hora scores full in D2', () => {
    const st = withV({ vimshopaka: { horaSpecial: true } })
    const r = vimshopakaForPlanet('Su', 5, 'shadvarga', sunIn(0), st) // Ar 5°: Sun's hora
    expect(r.contributions.find((c) => c.varga === 'D2')?.vishwa).toBe(20)
    // Ar 20°: the Moon's hora (D2 Cn): ordinary rule. Sun→Moon natural friend; Moon (Ta) 2nd from the Sun (Ar) →
    // temporal friend → greatFriend → 18.
    const m = vimshopakaForPlanet('Su', 20, 'shadvarga', sunIn(0), st)
    expect(m.contributions.find((c) => c.varga === 'D2')?.vishwa).toBe(VISHWA_POINTS.greatFriend)
  })
  it('the D1 sign of the planet must be the sign of its longitude', () => {
    expect(() => vimshopakaForPlanet('Su', 10, 'shadvarga', sunIn(4), S)).toThrow(RangeError)
  })
})

describe('vargas §8 amsa groups', () => {
  it('names table (every cell)', () => {
    const { body } = parseTable(AMSA_NAMES)
    expect(body).toHaveLength(15)
    const cols: [number, VimshopakaScheme][] = [[1, 'shadvarga'], [2, 'saptavarga'], [3, 'dasavarga'], [4, 'shodasavarga']]
    for (const row of body) {
      const n = Number(cell(row, 0))
      for (const [c, scheme] of cols) {
        const v = cell(row, c)
        const expected = v === '–' ? null : (v.split(' / ')[0] ?? null)
        expect([n, scheme, AMSA_GROUP_NAMES[scheme][n] ?? null]).toEqual([n, scheme, expected])
      }
    }
    for (const scheme of VIMSHOPAKA_SCHEMES) {
      expect(AMSA_GROUP_NAMES[scheme][0]).toBeNull()
      expect(AMSA_GROUP_NAMES[scheme][1]).toBeNull()
    }
  })
})

describe('vargas §11.2 PVR-VA Example 27 (Bill Cosby, Jupiter 269.823707°)', () => {
  const JU = 269.823707
  it('rule-result row (D3 = Le: source erratum "Li")', () => {
    const { header, body } = parseTable(COSBY)
    const rule = body.find((r) => cell(r, 0).startsWith('rule result'))
    const printed = body.find((r) => cell(r, 0).startsWith('PVR-VA printed'))
    if (rule === undefined || printed === undefined) throw new Error('rows')
    let diffs = 0
    for (let c = 1; c < header.length; c++) {
      const key = cell(header, c) as VargaKey
      expect([key, vargaSign(JU, key, S)]).toEqual([key, signOf(cell(rule, c))])
      if (cell(rule, c) !== cell(printed, c)) diffs++
    }
    expect(diffs).toBe(1) // only the D3 erratum
  })
  it('amsa counts 3/3/4/7 → Vyanjana, Vyanjana, Gopura, Kalpavriksha (both saptavarga orders)', () => {
    const expected: Record<VimshopakaScheme, [number, string]> = {
      shadvarga: [3, 'Vyanjana'], saptavarga: [3, 'Vyanjana'], dasavarga: [4, 'Gopura'], shodasavarga: [7, 'Kalpavriksha'],
    }
    for (const st of [S, CH6]) {
      for (const scheme of VIMSHOPAKA_SCHEMES) {
        const g = amsaGroup('Ju', JU, scheme, st)
        expect([scheme, g.goodCount, g.name]).toEqual([scheme, ...expected[scheme]])
      }
    }
  })
  it('bphsWithArudha requires the Arudha Lagna and only adds signs', () => {
    const st = withV({ amsa: { goodVarga: 'bphsWithArudha' } })
    expect(() => amsaGroup('Ju', JU, 'shadvarga', st)).toThrow(/Arudha/)
    const g = amsaGroup('Ju', JU, 'shodasavarga', st, 0)
    expect(g.goodCount).toBeGreaterThanOrEqual(7)
  })
})

describe('computeVargas composition', () => {
  // Chart C-A longitudes (astro-core §7.1 1947-08-14 18:30 UT) + ascendant Ta 07°43′56″ (jaimini-misc C-A)
  const points = {
    As: 30 + dms(7, 43, 56),
    Su: 117.989017, Mo: 93.983569, Ma: 67.456238, Me: 103.674277, Ju: 205.877686, Ve: 112.561196, Sa: 110.473051,
    Ra: 35.069725, Ke: 215.069725,
  }
  it('default settings: 23 charts (no D150), vargottama, shashtiamsa, vimshopaka for 7 grahas', () => {
    const warnings: ChartWarning[] = []
    const r = computeVargas({ points, settings: S, warnings })
    expect(Object.keys(r.charts)).toHaveLength(23)
    expect(r.charts.D150).toBeUndefined()
    expect(r.charts.D9?.lagnaSign).toBe(vargaSign(points.As, 'D9', S))
    expect(r.charts.D9?.positions.Mo?.sign).toBe(vargaSign(points.Mo, 'D9', S))
    expect(Object.keys(r.vargottama)).toEqual(['D9'])
    for (const id of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      expect(r.vargottama.D9?.[id]).toBe(vargaSign(points[id], 'D9', S) === Math.floor(points[id] / 30))
      expect(r.shashtiamsa[id]?.number).toBeGreaterThanOrEqual(1)
    }
    // Moon Cn 3°59′ (Pushya pada 1): D9 = Le (jaimini-misc T-NK-09), not vargottama
    expect(r.charts.D9?.positions.Mo?.sign).toBe(4)
    for (const scheme of VIMSHOPAKA_SCHEMES) {
      expect(Object.keys(r.vimshopaka[scheme])).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'])
      expect(Object.keys(r.amsaGroups[scheme])).toHaveLength(7)
    }
    expect(warnings.filter((w) => w.code === 'EXPERIMENTAL')).toHaveLength(0)
    // vargas §4, §12 items 4–5: the secondary-source-only extras are flagged once, at info level
    const unverified = warnings.filter((w) => w.code === 'UNVERIFIED_RULE')
    expect(unverified).toHaveLength(1)
    expect(unverified[0]).toMatchObject({ severity: 'info', source: 'vargas §4, §12' })
    expect(unverified[0]?.message).toMatch(/^D5, D6, D8, D11, D81, D108, D144: /)
    const flagged = Object.values(r.charts).filter((c) => c.unverified).map((c) => c.key)
    expect(flagged).toEqual(['D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144'])
    expect(Object.values(r.charts).every((c) => !c.experimental)).toBe(true)
  })
  it('experimental: D150 included with an EXPERIMENTAL warning; somanatha D3 flagged', () => {
    const warnings: ChartWarning[] = []
    const st = withV({ experimental: true, d3: { method: 'somanatha' } })
    const r = computeVargas({ points, settings: st, warnings })
    expect(r.charts.D150?.experimental).toBe(true)
    expect(r.charts.D150?.unverified).toBe(false) // flagged EXPERIMENTAL, not double-flagged
    expect(r.charts.D3?.experimental).toBe(true)
    expect(r.charts.D3?.method).toBe('somanatha')
    expect(warnings.filter((w) => w.code === 'EXPERIMENTAL')).toHaveLength(2)
  })
  it('non-default UNVERIFIED settings raise UNVERIFIED_RULE warnings; nodes included on request', () => {
    const warnings: ChartWarning[] = []
    const st = withV({ parivrittiOverride: ['D7'], vimshopaka: { includeNodes: true }, vargottama: { charts: ['D9', 'D12'] } })
    const r = computeVargas({ points, settings: st, warnings })
    expect(warnings.filter((w) => w.code === 'UNVERIFIED_RULE').length).toBe(4) // 3 settings + secondary-source extras
    expect(r.charts.D7?.method).toBe('parivritti')
    expect(Object.keys(r.vimshopaka.shadvarga)).toContain('Ra')
    // Rahu Ta (bphs47 own Aq): D1 Ta → not own → sama 10
    expect(r.vimshopaka.shadvarga.Ra?.contributions[0]?.vishwa).toBe(10)
    expect(Object.keys(r.vargottama)).toEqual(['D9', 'D12'])
  })
  it('BOUNDARY_VARGA warning for a point within 1e-6° of a boundary', () => {
    const warnings: ChartWarning[] = []
    computeVargas({ points: { ...points, Ju: 210 + 5 }, settings: S, warnings }) // Sc 5° = D30/D6/D12… boundary
    expect(warnings.some((w) => w.code === 'BOUNDARY_VARGA' && w.message.includes('Ju:D30'))).toBe(true)
  })
  it('requires the lagna and the seven grahas', () => {
    expect(() => computeVargas({ points: { Su: 1 }, settings: S, warnings: [] })).toThrow(/As/)
    expect(() => computeVargas({ points: { As: 1, Su: 1 }, settings: S, warnings: [] })).toThrow(/Mo/)
  })
})
