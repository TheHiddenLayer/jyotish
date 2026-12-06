import { describe, expect, it } from 'vitest'
import type { AvContributor, CalcSettings, ChartWarning, DeepPartial, SevenPlanetId } from '@shared/types'
import {
  AV_CONTRIBUTORS,
  BAV_BPHS,
  bavTable,
  computeAshtakavarga,
  ekadhipatyaShodhana,
  occupiedSigns,
  shodhyaPinda,
  trikonaShodhana,
  type AshtakavargaSigns,
} from '@engine/ashtakavarga'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { c, lineIndex, num, parseOccupants, rng, rowOf, SEVEN, SIGN_ABBR, signOf, SPEC_LINES, tableAfter } from './md'

const S = DEFAULT_CALC_SETTINGS
const withAv = (av: DeepPartial<CalcSettings['strength']['ashtakavarga']>): CalcSettings => mergeCalcSettings({ strength: { ashtakavarga: av } })

function specLine(marker: string, from = 0): string {
  return SPEC_LINES[lineIndex(marker, from)] ?? ''
}

function signsFromOccupants(line: string): AshtakavargaSigns {
  const o = parseOccupants(line)
  const out = {} as AshtakavargaSigns
  for (const k of [...SEVEN, 'Ra', 'Ke', 'As'] as const) {
    const v = o[k]
    if (v === undefined) throw new Error(`occupant ${k} missing in "${line}"`)
    out[k] = v
  }
  return out
}

/** "Su 4, Mo 4, …, La 2" (Aries = 1) → 0-based signs. */
function signsFromNumbers(line: string): AshtakavargaSigns {
  const out = {} as AshtakavargaSigns
  const m = line.match(/sign numbers \(Aries=1\): (.*)$/)
  if (m === null || m[1] === undefined) throw new Error(`no sign numbers in "${line}"`)
  for (const part of m[1].split(',')) {
    const [id, n] = part.trim().split(/\s+/)
    if (id === undefined || n === undefined) throw new Error(part)
    const key = id === 'La' ? 'As' : (id as keyof AshtakavargaSigns)
    out[key] = Number(n) - 1
  }
  return out
}

function rowNums(r: readonly string[], from = 1, n = 12): number[] {
  return Array.from({ length: n }, (_, i) => num(c(r, from + i)))
}

// ---------------------------------------------------------------------------------------------------

describe('strength §A1 bindu tables (BPHS ch. 66)', () => {
  const t = tableAfter('| target | contributor | H1 |')

  it('the engine table equals the spec 0/1 matrix cell by cell (all 56 rows + counts)', () => {
    let checked = 0
    for (const r of t.rows) {
      const T = c(r, 0) as SevenPlanetId
      const C = c(r, 1)
      const cellsV = rowNums(r, 2, 12)
      const count = num(c(r, 14))
      expect(cellsV.reduce((a, b) => a + b, 0)).toBe(count)
      if (C === 'TOTAL') {
        // per-house TOTAL row = number of contributors giving a bindu in that house
        for (let h = 1; h <= 12; h++) {
          const n = AV_CONTRIBUTORS.filter((k) => BAV_BPHS[T][k].includes(h)).length
          expect(n, `${T} TOTAL H${h}`).toBe(cellsV[h - 1])
        }
        continue
      }
      const key: AvContributor = C === 'La' ? 'As' : (C as AvContributor)
      const engine = Array.from({ length: 12 }, (_, i) => (BAV_BPHS[T][key].includes(i + 1) ? 1 : 0))
      expect(engine, `${T} ← ${C}`).toEqual(cellsV)
      checked++
    }
    expect(checked).toBe(56)
  })

  it('totals check: Su 48, Mo 49, Ma 39, Me 54, Ju 56, Ve 52, Sa 39; SAV 337 (chart-independent)', () => {
    const totals = Object.fromEntries(SEVEN.map((T) => [T, AV_CONTRIBUTORS.reduce((a, k) => a + BAV_BPHS[T][k].length, 0)]))
    expect(totals).toEqual({ Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 })
    expect(Object.values(totals).reduce((a, b) => a + b, 0)).toBe(337)
    for (const T of SEVEN) expect(num(c(rowOf({ header: t.header, rows: t.rows.filter((r) => c(r, 0) === T) }, 'TOTAL', 1), 14))).toBe(totals[T])
  })
})

describe('strength §A2 textual variants', () => {
  it('§A2.1 varahamihira swaps exactly the four BJ cells (table)', () => {
    const t = tableAfter('| Cell (target ← contributor) |')
    const bj = bavTable('varahamihira')
    const cellOf: Record<string, [SevenPlanetId, AvContributor]> = {
      'Moon ← Moon': ['Mo', 'Mo'],
      'Moon ← Mars': ['Mo', 'Ma'],
      'Moon ← Jupiter': ['Mo', 'Ju'],
      'Venus ← Mars': ['Ve', 'Ma'],
    }
    const lists = (s: string): number[] => (s.split('(')[0] ?? '').replace(/\*/g, '').split(',').map((x) => Number(x.trim()))
    for (const r of t.rows) {
      const k = cellOf[c(r, 0)]
      if (k === undefined) throw new Error(c(r, 0))
      expect([...BAV_BPHS[k[0]][k[1]]], `bphs ${c(r, 0)}`).toEqual(lists(c(r, 1)))
      expect([...bj[k[0]][k[1]]], `bj ${c(r, 0)}`).toEqual(lists(c(r, 2)))
    }
    // every other cell unchanged
    let diffs = 0
    for (const T of SEVEN) for (const C of AV_CONTRIBUTORS) if (JSON.stringify(bj[T][C]) !== JSON.stringify(BAV_BPHS[T][C])) diffs++
    expect(diffs).toBe(4)
  })

  it('§A2.2 bphsLiteralText: Me←Su 5,6→ without 5, Me←Sa with 5, Ju←Ju without 1,4; Ju 54, SAV 335', () => {
    const lit = bavTable('bphsLiteralText')
    expect([...lit.Me.Su]).toEqual([6, 9, 11, 12])
    expect([...lit.Me.Sa]).toEqual([1, 2, 4, 5, 7, 8, 9, 10, 11])
    expect([...lit.Ju.Ju]).toEqual([2, 3, 7, 8, 10, 11])
    const signs: AshtakavargaSigns = { Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, Ra: 7, Ke: 1, As: 8 }
    const w: ChartWarning[] = []
    const r = computeAshtakavarga(signs, withAv({ bavVariant: 'bphsLiteralText' }), w)
    expect(r.bav.Ju.reduce((a, b) => a + b, 0)).toBe(54)
    expect(r.bav.Me.reduce((a, b) => a + b, 0)).toBe(54)
    expect(r.sav.reduce((a, b) => a + b, 0)).toBe(335)
    expect(r.invariantsOk).toBe(true)
    expect(w.some((x) => x.code === 'UNVERIFIED_RULE')).toBe(true)
  })
})

describe('strength §A3 invariants over random charts', () => {
  it('Σ bav(T) fixed, Σ sav = 337, 0 ≤ bav ≤ 8, prastara column sums = BAV (bphs and varahamihira)', () => {
    const r = rng(20261206)
    for (let i = 0; i < 500; i++) {
      const s = {} as AshtakavargaSigns
      for (const k of [...SEVEN, 'Ra', 'As'] as const) s[k] = Math.floor(r() * 12)
      s.Ke = (s.Ra + 6) % 12
      for (const v of ['bphs', 'varahamihira'] as const) {
        const w: ChartWarning[] = []
        const res = computeAshtakavarga(s, withAv({ bavVariant: v }), w)
        expect(res.invariantsOk).toBe(true)
        expect(w).toEqual([])
        expect(res.sav.reduce((a, b) => a + b, 0)).toBe(337)
        for (const T of SEVEN) {
          expect(res.bav[T].every((x) => x >= 0 && x <= 8)).toBe(true)
          for (let sg = 0; sg < 12; sg++) expect(AV_CONTRIBUTORS.reduce((a, k) => a + (res.prastara[T][k][sg] ?? 0), 0)).toBe(res.bav[T][sg])
          // shodhana never increases a cell and never goes negative
          for (let sg = 0; sg < 12; sg++) {
            expect(res.trikona[T][sg]).toBeLessThanOrEqual(res.bav[T][sg] ?? 0)
            expect(res.ekadhipatya[T][sg]).toBeLessThanOrEqual(res.trikona[T][sg] ?? 0)
            expect(res.ekadhipatya[T][sg]).toBeGreaterThanOrEqual(0)
          }
        }
      }
    }
  })

  it('sign index out of range is rejected', () => {
    const bad: AshtakavargaSigns = { Su: 12, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 6, As: 0 }
    expect(() => computeAshtakavarga(bad, S)).toThrow(RangeError)
  })

  it('savIncludesLagna = true (reserved) is never applied silently', () => {
    const s: AshtakavargaSigns = { Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, Ra: 7, Ke: 1, As: 8 }
    const w: ChartWarning[] = []
    const r = computeAshtakavarga(s, withAv({ savIncludesLagna: true }), w)
    expect(r.sav.reduce((a, b) => a + b, 0)).toBe(337)
    expect(w.some((x) => x.severity === 'error' && x.source === 'strength §A2.3')).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------
// §A8 published and computed vectors
// ---------------------------------------------------------------------------------------------------

function checkBavTable(res: ReturnType<typeof computeAshtakavarga>, t: ReturnType<typeof tableAfter>): void {
  for (const T of SEVEN) expect(res.bav[T], `BAV ${T}`).toEqual(rowNums(rowOf(t, T)))
  expect(res.sav, 'SAV').toEqual(rowNums(rowOf(t, 'SAV')))
}

describe('strength §A8.1 PVR Chart 6 (PUBLISHED)', () => {
  const signs = signsFromOccupants(specLine('Occupants:', lineIndex('### A8.1')))
  const res = computeAshtakavarga(signs, S)

  it('occupants parsed as printed', () => {
    expect(signs).toEqual({ Ke: 0, Ve: 0, Ma: 2, Su: 2, Me: 2, Sa: 4, Ju: 4, As: 5, Ra: 6, Mo: 11 })
  })
  it('BAV and SAV equal the published table', () => {
    checkBavTable(res, tableAfter('### A8.1', 0))
    expect(res.invariantsOk).toBe(true)
  })
  it("Sun's and Mercury's prastara rows", () => {
    for (const [n, T] of [
      [1, 'Su'],
      [2, 'Me'],
    ] as const) {
      const t = tableAfter('### A8.1', n)
      for (const C of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'La']) {
        const key: AvContributor = C === 'La' ? 'As' : (C as AvContributor)
        expect(res.prastara[T][key], `${T} prastara ${C}`).toEqual(rowNums(rowOf(t, C)))
      }
    }
  })
})

describe('strength §A8.2 PVR Chart 7 (PUBLISHED, Exercise 22)', () => {
  const signs = signsFromOccupants(specLine('Occupants:', lineIndex('### A8.2')))
  const res = computeAshtakavarga(signs, S)
  const pindaT = tableAfter('### A8.2', 2)

  it('BAV and SAV', () => {
    expect(signs).toEqual({ Sa: 0, Mo: 0, Ra: 0, Ke: 6, Ju: 6, As: 7, Me: 8, Ma: 8, Su: 9, Ve: 10 })
    checkBavTable(res, tableAfter('### A8.2', 0))
  })
  it('Sodhita (after trikona + ekadhipatya) rows equal the published SoAV', () => {
    const t = tableAfter('### A8.2', 1)
    for (const T of SEVEN) expect(res.ekadhipatya[T], `SoAV ${T}`).toEqual(rowNums(rowOf(t, T)))
  })
  it('rasi, graha and shodhya pindas (21 values)', () => {
    const idx = (T: string): number => pindaT.header.indexOf(T)
    for (const T of SEVEN) {
      expect(res.pinda[T].rasi, `rasi ${T}`).toBe(num(c(rowOf(pindaT, 'Rasi pinda'), idx(T))))
      expect(res.pinda[T].graha, `graha ${T}`).toBe(num(c(rowOf(pindaT, 'Graha pinda'), idx(T))))
      expect(res.pinda[T].shodhya, `shodhya ${T}`).toBe(num(c(rowOf(pindaT, 'Shodhya pinda'), idx(T))))
    }
  })

  function matches14(r: ReturnType<typeof computeAshtakavarga>): number {
    let n = 0
    for (const T of SEVEN) {
      if (r.pinda[T].rasi === num(c(rowOf(pindaT, 'Rasi pinda'), pindaT.header.indexOf(T)))) n++
      if (r.pinda[T].graha === num(c(rowOf(pindaT, 'Graha pinda'), pindaT.header.indexOf(T)))) n++
    }
    return n
  }
  it('sensitivity table: Virgo = 6 → 8/14 (any occupancy); Lagna not counted → 11/14; equalOneOccupied noChange → 13/14 (Ju 92)', () => {
    const t = tableAfter('Sensitivity, i.e. how many')
    const exp = (k: string): number => num((c(rowOf(t, k), 1).split(' ')[0] ?? ''))
    for (const occ of ['planetsLagnaNodes', 'planetsLagna', 'planetsNodes', 'planetsOnly'] as const) {
      expect(matches14(computeAshtakavarga(signs, withAv({ rasiMultiplier: { virgo: 6 }, ekadhipatya: { occupants: occ } }))), occ).toBe(
        exp('Virgo = 6 (any occupancy rule)'),
      )
    }
    expect(matches14(computeAshtakavarga(signs, withAv({ ekadhipatya: { occupants: 'planetsNodes' } })))).toBe(exp('Lagna not counted as occupant'))
    expect(matches14(computeAshtakavarga(signs, withAv({ ekadhipatya: { occupants: 'planetsOnly' } })))).toBe(exp('Lagna not counted as occupant'))
    const nc = computeAshtakavarga(signs, withAv({ ekadhipatya: { equalOneOccupied: 'noChange' } }))
    expect(matches14(nc)).toBe(exp('`equalOneOccupied = noChange`'))
    expect(nc.pinda.Ju.rasi).toBe(92)
  })
  it('with the Lagna counted, node occupancy is non-discriminating; without it only 4 of 7 SoAV rows match', () => {
    const t = tableAfter('### A8.2', 1)
    const a = computeAshtakavarga(signs, withAv({ ekadhipatya: { occupants: 'planetsLagna' } }))
    expect(a.ekadhipatya).toEqual(res.ekadhipatya)
    const b = computeAshtakavarga(signs, withAv({ ekadhipatya: { occupants: 'planetsNodes' } }))
    expect(SEVEN.filter((T) => JSON.stringify(b.ekadhipatya[T]) === JSON.stringify(rowNums(rowOf(t, T)))).length).toBe(4)
  })
})

describe('strength §A8.3 PVR Chart 12 (PUBLISHED, SAV only)', () => {
  it('SAV', () => {
    const signs = signsFromOccupants(specLine('Occupants:', lineIndex('### A8.3')))
    const m = specLine('SAV (Ar..Pi):', lineIndex('### A8.3')).match(/\*\*([\d, ]+)\*\*/)
    if (m === null || m[1] === undefined) throw new Error('SAV line')
    const expected = m[1].split(',').map((x) => Number(x.trim()))
    const res = computeAshtakavarga(signs, S)
    expect(res.sav).toEqual(expected)
    expect(expected.reduce((a, b) => a + b, 0)).toBe(337)
  })
})

describe('strength §A8.4 PVR Examples 40, 41, 43 (Mercury of Chart 6)', () => {
  const t = tableAfter('### A8.4 PUBLISHED')
  const inputRow = (specLine('Input row (Ar..Pi) =').split('=')[1] ?? '').replace(/\.\s*$/, '').split(',').map((x) => Number(x.trim()))
  const chart6 = signsFromOccupants(specLine('Occupants:', lineIndex('### A8.1')))

  it('input row is Chart 6 Mercury BAV', () => {
    expect(computeAshtakavarga(chart6, S).bav.Me).toEqual(inputRow)
  })
  it('after trikona (Ex. 40); ekadhipatya no change (Ex. 41); pindas 77 + 75 = 152 (Ex. 43)', () => {
    const tri = trikonaShodhana(inputRow)
    expect(tri).toEqual(c(rowOf(t, 'After trikona (Example 40, p. 157)'), 1).split(',').map((x) => Number(x.trim())))
    const occ = occupiedSigns(chart6, 'planetsLagnaNodes')
    const ek = ekadhipatyaShodhana(tri, occ)
    expect(ek).toEqual(tri)
    const p = shodhyaPinda(ek, { Su: chart6.Su, Mo: chart6.Mo, Ma: chart6.Ma, Me: chart6.Me, Ju: chart6.Ju, Ve: chart6.Ve, Sa: chart6.Sa }, S.strength.ashtakavarga)
    const bold = (k: string): number => num((c(rowOf(t, k), 1).match(/\*\*(\d+)\*\*/) ?? [])[1] ?? 'x')
    expect(p.rasi).toBe(bold('Rasi pinda (Example 43, p. 160)'))
    expect(p.graha).toBe(bold('Graha pinda (Example 43)'))
    expect(p.shodhya).toBe(bold('Shodhya pinda (Example 43)'))
    expect([p.rasi, p.graha, p.shodhya]).toEqual([77, 75, 152])
  })
})

describe('strength §A8.4b PVR Example 42 (hypothetical ekadhipatya cases, pair Ta/Li)', () => {
  it('cases (a)–(e)', () => {
    const t = tableAfter('### A8.4b')
    for (const r of t.rows) {
      const parse = (s: string): { v: number; occ: boolean } => {
        const [v, rest] = s.split(',')
        return { v: Number(v), occ: !(rest ?? '').includes('empty') }
      }
      const ta = parse(c(r, 1))
      const li = parse(c(r, 2))
      const row = new Array<number>(12).fill(0)
      row[1] = ta.v
      row[6] = li.v
      const occ = new Array<boolean>(12).fill(false)
      occ[1] = ta.occ
      occ[6] = li.occ
      const out = ekadhipatyaShodhana(row, occ)
      const exp = c(r, 3).replace(/[()]/g, '').split(',').map((x) => Number(x.trim()))
      expect([out[1], out[6]], `case ${c(r, 0)}`).toEqual(exp)
      // case (c) does not discriminate emptyGreaterRule
      if (c(r, 0) === '(c)') {
        const alt = ekadhipatyaShodhana(row, occ, { emptyGreaterRule: 'subtractOccupied', equalOneOccupied: 'emptyToZero' })
        expect([alt[1], alt[6]]).toEqual(exp)
      }
    }
  })
})

describe('strength §A8.5 Varahamihira variant changes exactly the listed cells', () => {
  for (const [chart, section] of [
    ['Chart 6', '### A8.1'],
    ['Chart 7', '### A8.2'],
  ] as const) {
    it(chart, () => {
      const signs = signsFromOccupants(specLine('Occupants:', lineIndex(section)))
      const a = computeAshtakavarga(signs, S)
      const b = computeAshtakavarga(signs, withAv({ bavVariant: 'varahamihira' }))
      const line = specLine('With `bavVariant = "varahamihira"`, Chart 6 differs')
      const seg = line.split(chart === 'Chart 6' ? 'Chart 6 differs' : 'Chart 7 differs')[1] ?? ''
      const moon = (seg.match(/Moon cells \(([^)]*)\)/) ?? [])[1] ?? ''
      const venus = (seg.match(/Venus cells \(([^)]*)\)/) ?? [])[1] ?? ''
      const expMoon = moon.split(',').map((x) => signOf(x)).sort((x, y) => x - y)
      const expVenus = venus.split(',').map((x) => signOf(x)).sort((x, y) => x - y)
      const diff = (T: SevenPlanetId): number[] => Array.from({ length: 12 }, (_, i) => i).filter((i) => a.bav[T][i] !== b.bav[T][i])
      expect(diff('Mo')).toEqual(expMoon)
      expect(diff('Ve')).toEqual(expVenus)
      for (const T of ['Su', 'Ma', 'Me', 'Ju', 'Sa'] as const) expect(diff(T)).toEqual([])
      expect(b.sav.reduce((x, y) => x + y, 0)).toBe(337)
      expect(b.invariantsOk).toBe(true)
    })
  }
})

describe('strength §A8.6 shodhana unit vectors (COMPUTED)', () => {
  it('trikona (Ar, Le, Sg) table', () => {
    const t = tableAfter('Trikona, as (Ar, Le, Sg)')
    for (const r of t.rows) {
      const inp = c(r, 0).replace(/[()]/g, '').split(',').map((x) => Number(x.trim()))
      const exp = c(r, 1).replace(/[()]/g, '').split(',').map((x) => Number(x.trim()))
      const row = new Array<number>(12).fill(0)
      // the other trines are all zero, so they stay untouched
      expect(inp.length).toBe(3)
      ;[0, 4, 8].forEach((sg, k) => (row[sg] = inp[k] ?? NaN))
      const out = trikonaShodhana(row)
      expect([out[0], out[4], out[8]], c(r, 2)).toEqual(exp)
    }
  })

  it('trikona applies to every trine group independently (Santhanam example Cp 5, Ta 3, Vi 2 → 3, 1, 0)', () => {
    const row = [1, 3, 2, 2, 1, 2, 2, 2, 1, 5, 2, 2]
    const out = trikonaShodhana(row)
    expect([out[9], out[1], out[5]]).toEqual([3, 1, 0]) // earth trine
    expect([out[0], out[4], out[8]]).toEqual([0, 0, 0]) // all equal
    expect([out[2], out[6], out[10]]).toEqual([0, 0, 0])
    expect([out[3], out[7], out[11]]).toEqual([0, 0, 0])
  })

  it('twoZerosRule vector (0, 0, 5): DEFAULT (0, 0, 5); zeroThird (0, 0, 0); one zero unchanged', () => {
    const row = [0, 1, 1, 1, 0, 1, 1, 1, 5, 1, 1, 1]
    const a = trikonaShodhana(row, 'noChange')
    const b = trikonaShodhana(row, 'zeroThird')
    expect([a[0], a[4], a[8]]).toEqual([0, 0, 5])
    expect([b[0], b[4], b[8]]).toEqual([0, 0, 0])
    const one = [0, 0, 0, 0, 3, 0, 0, 0, 5, 0, 0, 0]
    const c1 = trikonaShodhana(one, 'zeroThird')
    expect([c1[0], c1[4], c1[8]]).toEqual([0, 3, 5])
  })

  it('ekadhipatya Mars pair (Ar, Sc) table, both emptyGreaterRule variants', () => {
    const t = tableAfter('Ekadhipatya, using the Mars pair')
    for (const r of t.rows) {
      const parse = (s: string): { v: number; occ: boolean } => {
        const [v, w] = s.split(/\s+/)
        return { v: Number(v), occ: w === 'occ' }
      }
      const ar = parse(c(r, 1))
      const sc = parse(c(r, 2))
      const row = new Array<number>(12).fill(0)
      row[0] = ar.v
      row[7] = sc.v
      const occ = new Array<boolean>(12).fill(false)
      occ[0] = ar.occ
      occ[7] = sc.occ
      const tup = (s: string): number[] => s.replace(/[()]/g, '').split(',').map((x) => Number(x.trim()))
      const d = ekadhipatyaShodhana(row, occ)
      expect([d[0], d[7]], `default ${c(r, 0)}`).toEqual(tup(c(r, 3)))
      const s = ekadhipatyaShodhana(row, occ, { emptyGreaterRule: 'subtractOccupied', equalOneOccupied: 'emptyToZero' })
      expect([s[0], s[7]], `subtract ${c(r, 0)}`).toEqual(tup(c(r, 4)))
    }
  })

  it('Cancer 4, Leo 2 with nothing occupied → unchanged; equalOneOccupied noChange keeps the empty value', () => {
    const row = [0, 0, 0, 4, 2, 0, 0, 0, 0, 0, 0, 0]
    expect(ekadhipatyaShodhana(row, new Array<boolean>(12).fill(false))).toEqual(row)
    const r2 = [3, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0]
    const occ = new Array<boolean>(12).fill(false)
    occ[0] = true
    expect(ekadhipatyaShodhana(r2, occ, { emptyGreaterRule: 'makeEqual', equalOneOccupied: 'noChange' })[7]).toBe(3)
  })

  it('occupancy settings', () => {
    const s: AshtakavargaSigns = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 3, Ke: 9, As: 5 }
    const on = (o: Parameters<typeof occupiedSigns>[1]): number[] =>
      occupiedSigns(s, o)
        .map((x, i) => (x ? i : -1))
        .filter((i) => i >= 0)
    expect(on('planetsLagnaNodes')).toEqual([0, 3, 5, 9])
    expect(on('planetsLagna')).toEqual([0, 5])
    expect(on('planetsNodes')).toEqual([0, 3, 9])
    expect(on('planetsOnly')).toEqual([0])
  })
})

describe('strength §A6 multiplier settings', () => {
  it('Virgo/Capricorn rasi multipliers and verseText graha multipliers', () => {
    const red = [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0] // Vi 1, Cp 1
    const signs = { Su: 5, Mo: 5, Ma: 5, Me: 9, Ju: 9, Ve: 9, Sa: 9 }
    const d = shodhyaPinda(red, signs, S.strength.ashtakavarga)
    expect(d).toEqual({ rasi: 10, graha: 5 + 5 + 8 + 5 + 10 + 7 + 5, shodhya: 55 })
    const v = shodhyaPinda(red, signs, { rasiMultiplier: { virgo: 6, capricorn: 6 }, grahaMultiplierSet: 'verseText' })
    expect(v).toEqual({ rasi: 12, graha: 6 + 6 + 8 + 6 + 10 + 7 + 6, shodhya: 61 })
  })
})

describe('strength §A8.7 real-chart vectors (COMPUTED)', () => {
  for (const id of ['AV-V1', 'AV-V2'] as const) {
    it(`${id}: BAV, SAV, Varahamihira SAV, after trikona, after ekadhipatya, pindas`, () => {
      const head = specLine(`#### ${id}`)
      const signs = signsFromNumbers(head)
      const t = tableAfter(`#### ${id}`)
      const res = computeAshtakavarga(signs, S)
      const bj = computeAshtakavarga(signs, withAv({ bavVariant: 'varahamihira' }))
      for (const T of SEVEN) {
        const r = rowOf(t, `BAV ${T}`)
        expect(res.bav[T], `BAV ${T}`).toEqual(rowNums(r))
        expect(num(c(r, 13))).toBe(res.bav[T].reduce((a, b) => a + b, 0))
        const tr = rowOf(t, `${T} after trikona`)
        expect(res.trikona[T], `${T} trikona`).toEqual(rowNums(tr))
        expect(num(c(tr, 13))).toBe(res.trikona[T].reduce((a, b) => a + b, 0))
        const ek = rowOf(t, `${T} after ekadhipatya`)
        expect(res.ekadhipatya[T], `${T} ekadhipatya`).toEqual(rowNums(ek))
        expect(res.pinda[T]).toEqual({ rasi: num(c(ek, 14)), graha: num(c(ek, 15)), shodhya: num(c(ek, 16)) })
      }
      expect(res.sav).toEqual(rowNums(rowOf(t, 'SAV')))
      expect(num(c(rowOf(t, 'SAV'), 13))).toBe(337)
      expect(bj.sav).toEqual(rowNums(rowOf(t, 'SAV (bavVariant=varahamihira)')))
    })
  }
})

it('SIGN_ABBR helper sanity', () => {
  expect(SIGN_ABBR.length).toBe(12)
})
