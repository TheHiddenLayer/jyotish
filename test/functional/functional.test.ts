/**
 * Functional natures (docs/spec/functional.md §2). The expected values are the spec's own hand-made tables, read from
 * the spec text (spec.ts): the §2.8 grid is the 12-Lagna snapshot under both bases (plan-final E10a), §2.4.2 the
 * normative BPHS 34 table, §2.4.3 the named planets, §2.5–§2.6 the conflict and flag lists, §2.7 the trace examples.
 */
import { describe, expect, it } from 'vitest'
import type { FunctionalPlanet, FunctionalVerdict, SevenPlanetId } from '@shared/types'
import {
  badhakaHouse,
  BPHS34_TABLE,
  deriveFunctional,
  functionalFor,
  functionalPlanet,
  housesRuled,
  KILLERS_NAMED,
  QUALIFIED_NAMED,
  RAJAYOGA_NAMED,
  type FunctionalBasis,
  type FunctionalRuleId,
  type TableCell,
} from '@engine/functional'
import { codeBlockAfter, lagnaPlanetPairs, paragraphFrom, planet, resultList, SEVEN, SIGN_ABBR, signOf, tableAfter } from './spec'

const BASES: readonly FunctionalBasis[] = ['bphs34-table', 'derived']
const LAGNAS = Array.from({ length: 12 }, (_, i) => i)

function rec(L: number, p: SevenPlanetId, basis: FunctionalBasis = 'bphs34-table'): FunctionalPlanet {
  const r = functionalFor(L, basis).byPlanet[p]
  if (r === undefined) throw new Error(`no record for ${SIGN_ABBR[L]} ${p}`)
  return r
}

const VERDICT_WORDS: readonly FunctionalVerdict[] = ['auspicious', 'slightlyAuspicious', 'neutral', 'malefic']
function verdict(word: string): FunctionalVerdict {
  const v = VERDICT_WORDS.find((x) => x === word.trim())
  if (v === undefined) throw new Error(`not a verdict: "${word}"`)
  return v
}

// ---------------------------------------------------------------------------------------------------
// §2.8 grid: the 12-Lagna snapshot
// ---------------------------------------------------------------------------------------------------

interface GridRow {
  L: number
  p: SevenPlanetId
  houses: number[]
  derivedRuleId: string
  derivedVerdict: FunctionalVerdict
  /** The §2.7 line 4 the row implies. */
  tableLine: string
  defaultVerdict: FunctionalVerdict
  defaultRef: string
  conflict: boolean
  optional: string[]
}

/** §2.2 class token of house h ruled by p, read from the spec's table. */
const CLASS_ROWS = tableAfter('| House | Class token |')
function classOf(h: number, p: SevenPlanetId): string {
  for (const [houses, token] of CLASS_ROWS) {
    if (!(houses ?? '').split(', ').map(Number).includes(h)) continue
    const k = (token ?? '').match(/^`(\S+)` if p ∈ \{([^}]*)\}, else `(\S+)`$/)
    if (k !== null && k[2] !== undefined) return k[2].split(', ').includes(p) ? (k[1] ?? '') : (k[3] ?? '')
    return (token ?? '').replace(/`/g, '')
  }
  throw new Error(`§2.2 has no class for house ${h}`)
}

const GRID: GridRow[] = tableAfter('| Lagna | Graha | Houses | Derived').map((c) => {
  const [lg, gr, houses, der, table, dv, dref, conflict, opt] = c
  if (opt === undefined || lg === undefined || gr === undefined || houses === undefined || der === undefined) throw new Error(`short §2.8 row: ${c.join(' | ')}`)
  const dm = der.match(/^(\S+): (\S+)$/)
  if (dm === null || dm[1] === undefined || dm[2] === undefined) throw new Error(`derived cell "${der}"`)
  const L = signOf(lg)
  let tableLine: string
  const sm = (table ?? '').match(/^silent \(34\.(\d+-\d+)\)$/)
  const gm = (table ?? '').match(/^34\.(\d+) (graded|association|yoga-named|excluded): (\S+)$/)
  if (sm !== null) tableLine = `table 34.${sm[1]} silent`
  else if (gm !== null) tableLine = `table 34.${gm[1]} ${gm[2]} ${gm[3]}`
  else throw new Error(`table cell "${table}"`)
  return {
    L,
    p: planet(gr),
    houses: houses.split(',').map(Number),
    derivedRuleId: dm[1],
    derivedVerdict: verdict(dm[2]),
    tableLine,
    defaultVerdict: verdict(dv ?? ''),
    defaultRef: (dref ?? '').replace(/`/g, ''),
    conflict: conflict === 'yes',
    optional: opt === '' ? [] : opt.split('; '),
  }
})

describe('functional §2.8: the 12-Lagna grid under both bases', () => {
  it('the grid has one row per (Lagna, graha): 12 × 7 = 84, in Lagna then Su..Sa order', () => {
    expect(GRID).toHaveLength(84)
    GRID.forEach((r, i) => {
      expect(r.L).toBe(Math.floor(i / 7))
      expect(r.p).toBe(SEVEN[i % 7])
    })
  })

  for (const row of GRID) {
    const tag = `${SIGN_ABBR[row.L]} ${row.p}`
    it(`${tag}: houses, derivation, table, verdict, ref, conflict and trace`, () => {
      const d = rec(row.L, row.p, 'bphs34-table')
      const trace = [
        `houses ${row.houses.join(',')}`,
        ...row.houses.map((h) => `H${h} ${classOf(h, row.p)}`),
        `derived ${row.derivedRuleId} ${row.derivedVerdict}`,
        row.tableLine,
        ...row.optional,
      ]
      expect(d).toEqual({
        verdict: row.defaultVerdict,
        ref: row.defaultRef,
        housesRuled: row.houses,
        flags: expect.any(Object),
        trace,
        conflict: row.conflict,
      })
      // basis `derived`: the Derived column and `derived:<ruleId>`; everything else is the same (§2.5)
      const v = rec(row.L, row.p, 'derived')
      expect(v.verdict).toBe(row.derivedVerdict)
      expect(v.ref).toBe(`derived:${row.derivedRuleId}`)
      expect({ ...v, verdict: d.verdict, ref: d.ref }).toEqual(d)
      // the flags are the optional trace lines (§2.6, §2.7)
      const has = (prefix: string): boolean => row.optional.some((l) => l.startsWith(prefix))
      expect(d.flags).toEqual({
        yogakaraka: has('yogakaraka '),
        rajayogaKaraka: has('rajayoga '),
        maraka: has('maraka '),
        badhaka: has('badhaka '),
        kendradhipati: has('kendradhipati '),
      })
    })
  }

  it('§2.2 class table: every house 1..12 has one row; kendras split by the static set {Mo, Me, Ju, Ve}', () => {
    for (let h = 1; h <= 12; h++) expect(classOf(h, 'Su')).toMatch(/^(kona|kendra-malefic|trishadaya|sahacarya|randhra)$/)
    expect(SEVEN.filter((p) => classOf(4, p) === 'kendra-benefic')).toEqual(['Mo', 'Me', 'Ju', 'Ve'])
  })

  it('functionalFor: lagnaSign, basis, and exactly the seven keys Su..Sa (no Rahu or Ketu, BPHS 34.16)', () => {
    for (const L of LAGNAS) {
      for (const basis of BASES) {
        const r = functionalFor(L, basis)
        expect(r.lagnaSign).toBe(L)
        expect(r.basis).toBe(basis)
        expect(Object.keys(r.byPlanet)).toEqual(SEVEN)
      }
    }
  })

  it('rejects a Lagna sign outside 0..11', () => {
    for (const L of [-1, 12, 1.5, Number.NaN]) {
      expect(() => functionalFor(L, 'bphs34-table')).toThrow(RangeError)
      expect(() => functionalPlanet(L, 'Su', 'bphs34-table')).toThrow(RangeError)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.4 the normative table and the named planets
// ---------------------------------------------------------------------------------------------------

describe('functional §2.4: the BPHS 34.19–44 table', () => {
  const SYMBOL: Record<string, FunctionalVerdict> = { '+': 'auspicious', '+s': 'slightlyAuspicious', '0': 'neutral', '−': 'malefic' }
  const rows = tableAfter('| Lagna (verses) | Su | Mo |')

  it('§2.4.2 every cell as printed (verdict, verse, kind)', () => {
    expect(rows).toHaveLength(12)
    rows.forEach((c, L) => {
      expect(c[0]?.startsWith(`${SIGN_ABBR[L]} (`)).toBe(true)
      SEVEN.forEach((p, i) => {
        const text = c[i + 1] ?? ''
        let want: TableCell
        if (text === '·') want = { kind: 'silent', verdict: null, verse: null }
        else {
          const m = text.match(/^(\+s|\+|0|−) (\d+)(?: (association|yoga-named|excluded))?$/)
          const sym = m?.[1]
          if (m === null || sym === undefined || SYMBOL[sym] === undefined) throw new Error(`§2.4.2 cell "${text}"`)
          const kind = m[3] === 'association' || m[3] === 'yoga-named' || m[3] === 'excluded' ? m[3] : 'graded'
          want = { kind, verdict: SYMBOL[sym], verse: Number(m[2]) }
        }
        expect(BPHS34_TABLE[L]?.[p], `${SIGN_ABBR[L]} ${p}`).toEqual(want)
      })
    })
  })

  it('79 cells are graded, association, yoga-named or excluded; 5 are silent, exactly those listed', () => {
    const silent = LAGNAS.flatMap((L) => SEVEN.filter((p) => BPHS34_TABLE[L]?.[p].kind === 'silent').map((p) => `${SIGN_ABBR[L]} ${p}`))
    const m = paragraphFrom('Cells without a kind word').match(/79 cells are graded, association, yoga-named or excluded; 5 are silent\s+\(([^)]*)\)/)
    expect(m?.[1]).toBeDefined()
    expect(silent).toEqual((m?.[1] ?? '').split(', '))
    expect(84 - silent.length).toBe(79)
  })

  it('§2.4.1 / Q14 "eka eva": every planet no other word of 34.25 / 34.37 grades is excluded and neutral, as listed', () => {
    const excluded = LAGNAS.flatMap((L) => SEVEN.filter((p) => BPHS34_TABLE[L]?.[p].kind === 'excluded').map((p): [number, SevenPlanetId] => [L, p]))
    const m = paragraphFrom('An `excluded` planet is outside').match(/Result: Ge Me, Ge Sa \(34\.25: not\s+auspicious\); Sg Mo, Sg Sa \(34\.37: not malefic\)\./)
    expect(m).not.toBeNull()
    expect(excluded).toEqual(lagnaPlanetPairs('Ge Me, Ge Sa, Sg Mo, Sg Sa'))
    for (const [L, p] of excluded) {
      // only Gemini (34.25 "Venus alone is auspicious") and Sagittarius (34.37 "Venus alone is malefic")
      const verse = L === 2 ? 25 : 37
      expect(BPHS34_TABLE[L]?.[p]).toEqual({ kind: 'excluded', verdict: 'neutral', verse })
      const r = rec(L, p)
      expect(r).toMatchObject({ verdict: 'neutral', ref: `BPHS 34.${verse}` })
      expect(r.trace).toContain(`table 34.${verse} excluded neutral`)
    }
    // the closed list: Venus is the only auspicious planet of Gemini and the only malefic of Sagittarius
    expect(SEVEN.filter((p) => rec(2, p).verdict === 'auspicious')).toEqual(['Ve'])
    expect(SEVEN.filter((p) => rec(8, p).verdict === 'malefic')).toEqual(['Ve'])
    // under `derived` the derivation decides again (Ge Me, Ge Sa auspicious; Sg Mo neutral; Sg Sa malefic)
    expect(excluded.map(([L, p]) => rec(L, p, 'derived').verdict)).toEqual(['auspicious', 'auspicious', 'neutral', 'malefic'])
    // Sg Sa is still the named killer (34.37) and the 2nd lord
    expect(rec(8, 'Sa').flags.maraka).toBe(true)
    expect(rec(8, 'Sa').trace).toContain('maraka named 34.37 stated')
  })

  it('a verse grades only cells of its own Lagna passage (§2.7 verse ranges)', () => {
    const all = paragraphFrom('range: Ar 19-22')
    for (const L of LAGNAS) {
      const m = all.match(new RegExp(`${SIGN_ABBR[L]} (\\d+)-(\\d+)`))
      if (m === null) throw new Error(`no verse range for ${SIGN_ABBR[L]}`)
      for (const p of SEVEN) {
        const v = BPHS34_TABLE[L]?.[p].verse
        if (v !== null && v !== undefined) {
          expect(v).toBeGreaterThanOrEqual(Number(m[1]))
          expect(v).toBeLessThanOrEqual(Number(m[2]))
        }
      }
      expect(rec(L, 'Su').trace).toContainEqual(expect.stringMatching(/^table 34\./))
    }
  })

  it('§2.4.3 rājayoga-kārakas named in the verses', () => {
    const want: Partial<Record<SevenPlanetId, number>>[] = LAGNAS.map(() => ({}))
    for (const [lagnas, named] of tableAfter('Rājayoga-/yoga-kāraka named')) {
      if (named === undefined || lagnas === undefined) throw new Error('short row')
      if (named.startsWith('none')) continue
      const m = named.match(/^([A-Za-z, ]+) \(34\.(\d+)/)
      if (m === null || m[1] === undefined) throw new Error(`§2.4.3 cell "${named}"`)
      for (const l of lagnas.split(', ')) for (const p of m[1].split(', ')) (want[signOf(l)] ?? {})[planet(p)] = Number(m[2])
    }
    expect(RAJAYOGA_NAMED).toEqual(want)
  })

  it('§2.4.3 killers named, with the qualifier', () => {
    const want: Partial<Record<SevenPlanetId, { verse: number; qualifier: string }>>[] = LAGNAS.map(() => ({}))
    const QUAL = ['stated', 'conditional', 'notIndependent']
    for (const [lg, ...cols] of tableAfter('Killers named, with the verse')) {
      if (lg === undefined) throw new Error('short row')
      cols.forEach((cell, q) => {
        if (cell === '—') return
        for (const group of cell.split('; ')) {
          const m = group.match(/^([A-Za-z, ]+) 34\.(\d+)/)
          if (m === null || m[1] === undefined) throw new Error(`§2.4.3 killer cell "${cell}"`)
          for (const p of m[1].split(', ')) (want[signOf(lg)] ?? {})[planet(p)] = { verse: Number(m[2]), qualifier: QUAL[q] ?? '?' }
        }
      })
    }
    expect(KILLERS_NAMED).toEqual(want)
  })

  it('VER-F1 corrections (plan-fixes E10 item 2): Libra rājayoga-kārakas Mo and Me, Saturn the derived yogakāraka, Venus neutral', () => {
    const li = functionalFor(6, 'bphs34-table').byPlanet
    expect(SEVEN.filter((p) => li[p]?.flags.rajayogaKaraka)).toEqual(['Mo', 'Me'])
    expect(SEVEN.filter((p) => li[p]?.flags.yogakaraka)).toEqual(['Sa'])
    expect(li.Ve?.verdict).toBe('neutral')
    expect(li.Ve?.ref).toBe('BPHS 34.34')
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.3 derivation, §2.5 conflicts, §2.6 flags
// ---------------------------------------------------------------------------------------------------

describe('functional §2.3: the derivation rules', () => {
  const ALL_RULES: readonly FunctionalRuleId[] = [
    '34.7-luminary-randhra',
    '34.13-kendra-kona',
    '34.6-randhra-kona',
    '34.6-randhra-trimadaya',
    '34.2-kona',
    '34.4-trishadaya',
    '34.10-kendradhipatya',
    '34.2-kendra-krura',
    '34.5-sahacarya',
  ]

  it('the §2.3 rule table lists R1–R9 with these ids and verdicts, in this order', () => {
    const rows = tableAfter('| # | ruleId | Condition | Verdict | Source |')
    expect(rows.map((r) => r[0])).toEqual(['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9'])
    expect(rows.map((r) => (r[1] ?? '').replace(/`/g, ''))).toEqual(ALL_RULES)
  })

  it('every (Lagna, planet) is decided (completeness), and every rule is reached', () => {
    const reached = new Set<string>()
    for (const L of LAGNAS) for (const p of SEVEN) reached.add(deriveFunctional(p, housesRuled(L, p)).ruleId)
    expect([...reached].sort()).toEqual([...ALL_RULES].sort())
  })

  it('only the luminaries reach R1 or R9; a non-luminary 8th lord is decided by R3 or R4', () => {
    for (const L of LAGNAS) {
      for (const p of SEVEN) {
        const H = housesRuled(L, p)
        const r = deriveFunctional(p, H).ruleId
        if (r === '34.7-luminary-randhra' || r === '34.5-sahacarya') expect(['Su', 'Mo']).toContain(p)
        if (H.includes(8) && p !== 'Su' && p !== 'Mo') expect(['34.6-randhra-kona', '34.6-randhra-trimadaya']).toContain(r)
      }
    }
  })

  it('housesRuled: one house for Su and Mo, two for the others; each Lagna assigns every house 1..12 once', () => {
    for (const L of LAGNAS) {
      const all = SEVEN.flatMap((p) => housesRuled(L, p))
      expect([...all].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
      for (const p of SEVEN) expect(housesRuled(L, p)).toHaveLength(p === 'Su' || p === 'Mo' ? 1 : 2)
    }
  })

  it('"no rule matched" is an internal error, not a verdict', () => {
    expect(() => deriveFunctional('Ma', [])).toThrow(/no derivation rule matched/)
  })

  it('invariants (§4): yogakaraka ⇒ R2; silent ⇒ no conflict; derived verdicts are never slightlyAuspicious', () => {
    for (const L of LAGNAS) {
      for (const p of SEVEN) {
        const r = rec(L, p)
        const d = deriveFunctional(p, r.housesRuled)
        if (r.flags.yogakaraka) expect(d.ruleId).toBe('34.13-kendra-kona')
        if (BPHS34_TABLE[L]?.[p].kind === 'silent') expect(r.conflict).toBe(false)
        expect(d.verdict).not.toBe('slightlyAuspicious')
      }
    }
  })
})

describe('functional §2.5–§2.6: conflicts and flags as listed', () => {
  const where = (f: (r: FunctionalPlanet) => boolean): [number, SevenPlanetId][] =>
    LAGNAS.flatMap((L) => SEVEN.filter((p) => f(rec(L, p))).map((p): [number, SevenPlanetId] => [L, p]))

  it('§2.5: the 16 conflicts', () => {
    const m = paragraphFrom('There are **16 conflicts**').match(/16 conflicts\*\*: ([^.]*)\./)
    expect(m?.[1]).toBeDefined()
    const listed = lagnaPlanetPairs(m?.[1] ?? '')
    expect(listed).toHaveLength(16)
    expect(where((r) => r.conflict)).toEqual(listed)
  })

  it('§2.6 yogakaraka, badhaka and kendradhipati results', () => {
    expect(where((r) => r.flags.yogakaraka)).toEqual(lagnaPlanetPairs(resultList('| `yogakaraka` |')))
    expect(where((r) => r.flags.badhaka)).toEqual(lagnaPlanetPairs(resultList('| `badhaka` |')))
    expect(where((r) => r.flags.kendradhipati)).toEqual(lagnaPlanetPairs(resultList('| `kendradhipati` |')))
  })

  it('§2.6 badhaka house by modality (movable 11, fixed 9, dual 7)', () => {
    expect(LAGNAS.map(badhakaHouse)).toEqual([11, 9, 7, 11, 9, 7, 11, 9, 7, 11, 9, 7])
  })

  it('§2.6 maraka per Lagna', () => {
    const m = paragraphFrom('`maraka` per Lagna:').match(/per Lagna: (.*)\.$/)
    expect(m?.[1]).toBeDefined()
    const want = (m?.[1] ?? '').split('; ').flatMap((g) => {
      const [l, ...ps] = g.trim().split(' ')
      return ps.map((p): [number, SevenPlanetId] => [signOf(l ?? ''), planet(p)])
    })
    expect(where((r) => r.flags.maraka)).toEqual(want)
  })

  /** §2.7: the Result list on the line that starts the rule of `disputed Q<n>`. */
  const disputeResult = (q: string): [number, SevenPlanetId][] => {
    const m = paragraphFrom(`- \`disputed ${q}\` applies iff`).match(/Result: ([^.]*)\./)
    if (m === null || m[1] === undefined) throw new Error(`no Result list for disputed ${q}`)
    return lagnaPlanetPairs(m[1])
  }
  const DISPUTES = ['Q4', 'Q6', 'Q14', 'Q15'] as const

  it('§2.7 dispute lines: each on exactly its Result list, under both bases, last and in Q order', () => {
    expect(disputeResult('Q4')).toEqual(lagnaPlanetPairs('Li Mo, Sc Su, Sg Me, Pi Ju'))
    expect(disputeResult('Q6')).toEqual(lagnaPlanetPairs('Ar Mo, Li Mo, Cp Mo'))
    expect(disputeResult('Q14')).toEqual(lagnaPlanetPairs('Ge Sa, Sg Sa'))
    expect(disputeResult('Q15')).toEqual(lagnaPlanetPairs('Ta Ma, Vi Sa, Cp Sa, Aq Su'))
    for (const basis of BASES) {
      for (const q of DISPUTES) expect(where((r) => r.trace.includes(`disputed ${q}`)).length, q).toBe(disputeResult(q).length)
      for (const L of LAGNAS) {
        for (const p of SEVEN) {
          const t = rec(L, p, basis).trace
          const lines = t.filter((l) => l.startsWith('disputed '))
          const want = DISPUTES.filter((q) => disputeResult(q).some(([l, x]) => l === L && x === p)).map((q) => `disputed ${q}`)
          expect(lines, `${SIGN_ABBR[L]} ${p} ${basis}`).toEqual(want)
          expect(t.slice(t.length - lines.length), `${SIGN_ABBR[L]} ${p} last`).toEqual(lines)
          expect(lines.length).toBeLessThanOrEqual(2)
          const kind = BPHS34_TABLE[L]?.[p].kind
          // the verse decides a graded or association cell's verdict: at most Q6 there (derivation, class, flag: Cp Mo)
          if (kind === 'graded' || kind === 'association') expect(lines.filter((l) => l !== 'disputed Q6')).toEqual([])
          // every silent default is marked (Q6 for Ar Mo, Q15 otherwise)
          if (kind === 'silent') expect(lines.length).toBe(1)
          if (kind === 'yoga-named') expect(lines).toContain('disputed Q4')
          if (lines.includes('disputed Q6')) expect(t.some((l) => /^H(4|7|10) kendra-benefic$/.test(l))).toBe(true)
        }
      }
    }
    // the record whose default verdict rests on the static Moon: Ar Mo, a silent cell
    expect(rec(0, 'Mo')).toMatchObject({ verdict: 'malefic', ref: 'derived:34.10-kendradhipatya', conflict: false })
    // Li Mo: the verse's yoga-giver naming (Q4) gives the default; the derivation (Q6) gives malefic
    expect(rec(6, 'Mo')).toMatchObject({ verdict: 'auspicious', ref: 'BPHS 34.33', conflict: true })
    expect(rec(6, 'Mo', 'derived')).toMatchObject({ verdict: 'malefic', ref: 'derived:34.10-kendradhipatya' })
    expect(rec(6, 'Mo').flags).toMatchObject({ rajayogaKaraka: true, kendradhipati: true })
  })

  it('§2.9: a dispute text for every (line, record) the engine emits, and none for any other', () => {
    const rows = tableAfter('| Line | Record | Text |')
    const texts = new Map<string, string>()
    for (const [line, record, text] of rows) {
      if (line === undefined || record === undefined || text === undefined) throw new Error('short §2.9 dispute row')
      expect(text.startsWith('"') && text.endsWith('"'), `${line} ${record} quoted`).toBe(true)
      texts.set(`${line.replace(/`/g, '')} ${record}`, text)
    }
    const want = new Set<string>()
    for (const basis of BASES) {
      for (const L of LAGNAS) {
        for (const p of SEVEN) {
          const r = rec(L, p, basis)
          for (const l of r.trace.filter((x) => x.startsWith('disputed '))) {
            // Q6 on a silent cell (Ar Mo) is keyed by the record, under both bases; Q6 on a verse-graded Moon (Li Mo,
            // Cp Mo) by the ref the shown verdict rests on (§2.9); the other lines by the record
            const byRef = l === 'disputed Q6' && BPHS34_TABLE[L]?.[p].kind !== 'silent'
            const key = byRef ? `${l} ${r.ref.startsWith('derived:') ? 'ref `derived:34.10-kendradhipatya`' : 'ref `BPHS 34.<v>`'}` : `${l} ${SIGN_ABBR[L]} ${p}`
            const hit = [...texts.keys()].find((k) => k === key || (byRef && k.startsWith(`${key} (`)))
            expect(hit, `${SIGN_ABBR[L]} ${p} ${basis} ${l}`).toBeDefined()
            if (hit !== undefined) want.add(hit)
            if (l === 'disputed Q6' && r.ref.startsWith('derived:')) expect(r.ref).toBe('derived:34.10-kendradhipatya')
          }
        }
      }
    }
    expect([...want].sort()).toEqual([...texts.keys()].sort())
    // Q6 texts: "this program follows it" only where the verdict rests on 34.10 (never on Li Mo's or Cp Mo's verse
    // verdict); Ar Mo's names the Aries readings, which differ from her "malefic" whatever her phase (round-2 issue 5)
    const q6 = [...texts.entries()].filter(([k]) => k.startsWith('disputed Q6'))
    expect(q6.map(([k]) => k)).toEqual([
      'disputed Q6 Ar Mo',
      'disputed Q6 ref `derived:34.10-kendradhipatya` (Li Mo, Cp Mo under `derived`)',
      'disputed Q6 ref `BPHS 34.<v>` (Li Mo, Cp Mo under `bphs34-table`)',
    ])
    for (const [k, t] of q6) {
      if (k === 'disputed Q6 Ar Mo') {
        expect(t).toMatch(/^"BPHS 34\.19–22 does not grade the Moon for Aries Lagna, so this verdict is the derivation, which follows BPHS 34\.10/)
        expect(t).toContain('she gives mixed results according to association')
        expect(t).toContain("B. V. Raman's table (as transcribed in PyJHora) lists her neutral")
      } else if (k.includes('derived:')) expect(t).toMatch(/^"This verdict follows BPHS 34\.10/)
      else expect(t).toMatch(/^"The verdict shown comes from BPHS 34\.<v>\. Only the derivation and the Kendrādhipatya doṣa flag rest on BPHS 34\.10/)
    }
    // the Ar Mo record is the same under both bases (silent: the derivation decides either way), so one text fits both
    expect(rec(0, 'Mo', 'derived')).toEqual(rec(0, 'Mo'))
  })

  it('flags, trace and conflict do not depend on the basis', () => {
    for (const L of LAGNAS) {
      for (const p of SEVEN) {
        const a = rec(L, p, 'bphs34-table')
        const b = rec(L, p, 'derived')
        expect({ f: b.flags, t: b.trace, c: b.conflict, h: b.housesRuled }).toEqual({ f: a.flags, t: a.trace, c: a.conflict, h: a.housesRuled })
      }
    }
  })
})

describe('functional §2.4.3 / §2.7 / Q16: the verse qualifies a graded planet (qualified line)', () => {
  const rows = tableAfter('Graded planets whose grade the verse itself qualifies')
  const listed = rows.map(([lg, pl, verse, token]) => {
    if (lg === undefined || pl === undefined || verse === undefined || token === undefined) throw new Error('short §2.4.3 qualification row')
    const v = verse.match(/^34\.(\d+)$/)
    if (v === null) throw new Error(`§2.4.3 qualification verse "${verse}"`)
    return { L: signOf(lg), p: planet(pl), verse: Number(v[1]), condition: token.replace(/`/g, '') }
  })

  it('§2.4.3 table as printed: Ar Ju, 34.21, dependence; QUALIFIED_NAMED equals it', () => {
    expect(listed).toEqual([{ L: 0, p: 'Ju', verse: 21, condition: 'dependence' }])
    const want: Partial<Record<SevenPlanetId, { verse: number; condition: string }>>[] = LAGNAS.map(() => ({}))
    for (const q of listed) (want[q.L] ?? {})[q.p] = { verse: q.verse, condition: q.condition }
    expect(QUALIFIED_NAMED).toEqual(want)
  })

  it('the line is on exactly the listed records, under both bases, as the first optional line, on a graded cell', () => {
    for (const basis of BASES) {
      for (const L of LAGNAS) {
        for (const p of SEVEN) {
          const r = rec(L, p, basis)
          const lines = r.trace.filter((t) => t.startsWith('qualified '))
          const q = listed.find((x) => x.L === L && x.p === p)
          expect(lines, `${SIGN_ABBR[L]} ${p} ${basis}`).toEqual(q === undefined ? [] : [`qualified 34.${q.verse} ${q.condition}`])
          if (q === undefined) continue
          // first optional line: right after the table line (§2.7 item 5)
          const i = r.trace.findIndex((t) => t.startsWith('table '))
          expect(r.trace[i + 1]).toBe(lines[0])
          // the verse's condition never contests the verdict: a graded cell, no dispute line, verdict as graded
          expect(BPHS34_TABLE[L]?.[p].kind).toBe('graded')
          expect(r.trace.filter((t) => t.startsWith('disputed '))).toEqual([])
        }
      }
    }
    // Aries Jupiter stays auspicious by 34.20 (the qualification is placement-dependent, §5 Q16)
    expect(rec(0, 'Ju')).toMatchObject({ verdict: 'auspicious', ref: 'BPHS 34.20', conflict: false })
    expect(rec(0, 'Ju', 'derived')).toMatchObject({ verdict: 'auspicious', ref: 'derived:34.2-kona' })
  })

  it('§2.9: exactly one text per emitted qualified (line, record), true under both bases', () => {
    const texts = tableAfter('| Qualification line | Record | Text |')
    const keys = texts.map(([line, record, text]) => {
      if (line === undefined || record === undefined || text === undefined) throw new Error('short §2.9 qualification row')
      expect(text.startsWith('"') && text.endsWith('"')).toBe(true)
      return `${line.replace(/`/g, '')} ${record}`
    })
    const emitted = new Set<string>()
    for (const basis of BASES)
      for (const L of LAGNAS) for (const p of SEVEN) for (const l of rec(L, p, basis).trace.filter((t) => t.startsWith('qualified '))) emitted.add(`${l} ${SIGN_ABBR[L]} ${p}`)
    expect([...emitted].sort()).toEqual([...keys].sort())
    expect(texts[0]?.[2]).toMatch(/^"BPHS 34\.21 adds that Jupiter gives evil results when he depends on a malefic/)
    expect(texts[0]?.[2]).toContain('the verdict shown does not apply it')
  })
})

describe('functional §5 Q7: what the literal reading of 34.28 / 34.30 would change, as the records show', () => {
  const q7 = tableAfter('| # | Question | Sources | Choice and reason |').find((r) => r[0] === 'Q7')
  const choice = q7?.[3] ?? ''

  it('Q7 lists the consequences and the 34.32 parallel', () => {
    for (const s of ['**Cn Sa** (7, 8)', '**Cn Su** (2)', '**Le Mo** (12 only)', '**Le Sa** (6, 7)', '78 non-silent and 6 silent cells, and the conflicts 15', '34.32', 'Santhanam splits it'])
      expect(choice, s).toContain(s)
  })

  it('the consequences hold for the records as computed', () => {
    const maraka = (r: FunctionalPlanet): string[] => r.trace.filter((t) => t.startsWith('maraka '))
    // Le Mo rules only the 12th: her māraka flag rests on the named-killer line of 34.30 alone
    const leMo = rec(4, 'Mo')
    expect(leMo.housesRuled).toEqual([12])
    expect(leMo.flags.maraka).toBe(true)
    expect(maraka(leMo)).toEqual(['maraka named 34.30 conditional'])
    // Cn Sa: association neutral now; silent under the literal reading → the derivation's R4 malefic
    const cnSa = rec(3, 'Sa')
    expect(cnSa).toMatchObject({ verdict: 'neutral', ref: 'BPHS 34.28', conflict: true })
    expect(deriveFunctional('Sa', cnSa.housesRuled)).toEqual({ ruleId: '34.6-randhra-trimadaya', verdict: 'malefic' })
    expect(maraka(cnSa)).toEqual(['maraka lord 7', 'maraka named 34.28 conditional'])
    // Cn Su and Ge Mo rule the 2nd, Le Sa the 7th: māraka under either reading
    expect(maraka(rec(3, 'Su'))).toEqual(['maraka lord 2', 'maraka named 34.28 conditional'])
    expect(maraka(rec(2, 'Mo'))).toEqual(['maraka lord 2', 'maraka named 34.26 conditional'])
    expect(maraka(rec(4, 'Sa'))).toEqual(['maraka lord 7', 'maraka named 34.30 conditional'])
    // the counts Q7 gives for the literal reading: Cn Sa silent → 6 silent cells, 15 conflicts
    let silent = 0
    let conflicts = 0
    for (const L of LAGNAS)
      for (const p of SEVEN) {
        const literalSilent = BPHS34_TABLE[L]?.[p].kind === 'silent' || (L === 3 && p === 'Sa')
        if (literalSilent) silent++
        else if (rec(L, p).conflict) conflicts++
      }
    expect([84 - silent, silent, conflicts]).toEqual([78, 6, 15])
    // 34.32 read split (Santhanam): Venus the killer, the Sun an association cell and no killer (12th lord only)
    expect(KILLERS_NAMED[5]).toEqual({ Ve: { verse: 32, qualifier: 'stated' } })
    expect(BPHS34_TABLE[5]?.Su).toEqual({ kind: 'association', verdict: 'neutral', verse: 32 })
    expect(rec(5, 'Su').flags.maraka).toBe(false)
  })
})

describe('functional §2.7: trace examples as printed', () => {
  const examples = codeBlockAfter('Verdict tokens are the `FunctionalVerdict` strings')
  it('has the four examples', () => expect(examples).toHaveLength(4))
  for (const line of examples) {
    const m = line.match(/^(\w\w) (\w\w): (.*)$/)
    it(line.slice(0, 6), () => {
      if (m === null || m[1] === undefined || m[2] === undefined || m[3] === undefined) throw new Error(`example "${line}"`)
      expect(functionalPlanet(signOf(m[1]), planet(m[2]), 'bphs34-table').trace).toEqual(m[3].split(' | '))
    })
  }
})
