/**
 * docs/spec/yogas.md §11 (source disagreements and decisions) against the label list at the top of the spec: every row
 * carries the label its sources call for, a DISPUTED row records the decision, its reason and the other reading, and
 * the label is applied the same way wherever the spec, the fixture and the Settings catalogue point to the row.
 *
 * The expected label of each row (`EXPECTED`) was set by reading the sources the row cites (fix round 4, §17), not by
 * reading the spec's Label column: the comment on each entry names the texts that disagree, or why none do.
 */
import { describe, expect, it } from 'vitest'
import { ITEMS as YOGA_SETTINGS } from '../../src/renderer/src/model/settingsMeta/yogas'
import { FIXTURE, placedOf, vector, yogasOf } from './helpers'
import { catalogTable, lineIndex, paragraph, SPEC_LINES, tableAfter, ticks } from './spec'

type Label = 'DISPUTED' | '[IMPL]' | 'UNVERIFIED' | 'SCOPE' | `[VERIFIED ${string}]`

const EXPECTED: Record<string, Label[]> = {
  Q1: ['DISPUTED'], // BPHS 41.28, 39.37, PVR 11.7.1 (any house) vs BPHS 34.11-12 with Santhanam's notes (angle or trine; opposition)
  Q2: ['UNVERIFIED'], // no verse states the pair table (BPHS 41.16 and PVR 11.9 give the principle only)
  Q3: ['DISPUTED'], // PD 6.57 and Raman 105-107 (any dusthana) vs PVR 11.6 (the 6th lord in the 6th, etc.)
  Q4: ['[IMPL]'], // BPHS 36.3 says "drishti" with no grade; no source read settles it
  Q5: ['DISPUTED'], // PVR 3.4.3 (compound relation) vs Raman Charts 2, 3 (Moon in Sg "friendly", in Cp "enemy's house")
  Q6: ['DISPUTED'], // BPHS 37.11 Sanskrit and PVR 11.3.4 (the Sun counts in the kendra clause) vs Santhanam's English
  Q7: ['DISPUTED'], // PD 6.4 and Raman Chart 22 (also from the Moon) vs BPHS 75.1 (from the Lagna)
  Q8: ['[VERIFIED BJ 13.4]'], // BJ 13.4's counts decide; BPHS 37.7-10 fits either; PyJHora is software, not a source
  Q9: ['DISPUTED'], // Santhanam's note to 36.5-6 (the bhava chart) vs astro-core 5.2's whole-sign reading of BPHS
  Q10: ['DISPUTED'], // BPHS 37.5 and NS (the benefics) vs Raman yoga 7 (one suffices), PD 6.42 (Lagna), Santhanam on 36.37
  Q11: ['DISPUTED', '[IMPL]'], // PD 7.26 text, JP 7.13 vs PD's note, Suryanarain Rao; the self-reference cases: silent
  Q12: ['DISPUTED'], // Raman yoga 6: the definition (conjunction) vs his own remark (mutual aspect)
  Q13: ['DISPUTED'], // Raman yoga 24's definition and PVR 11.2.4 vs Raman's remark (Mercury within 10 deg: no yoga)
  Q14: ['SCOPE'], // grades only (Raman's judgements, BPHS 41.29-34, PVR 11.7.2): no source makes presence depend on them
  Q15: ['DISPUTED'], // BPHS 36.5 and Santhanam's note (only benefics) vs PD 6.19, Raman yoga 13 (a benefic)
  Q16: ['UNVERIFIED'], // AAPS only, a modern list; no classical verse found
  Q17: ['[IMPL]'], // BPHS "grahah" says nothing of the nodes
  Q18: ['DISPUTED'], // PD 6.57 (two clauses) vs Raman 105-107 (the lords only)
  Q19: ['DISPUTED'], // PD 7.27 (D and E in mutual kendras) vs JP 7.13 and Raman 250, 252 (lists without it)
  Q20: ['DISPUTED'], // BPHS 36.3-4 vs Raman yoga 1 and PD 6.14 (from the Moon only) vs PVR 11.6
  Q21: ['DISPUTED'], // BPHS 37.11 vs BJ 13.3 and Raman yoga 5 (the 2nd and 12th only)
  Q22: ['DISPUTED'], // BPHS 34.15, 34.20, 34.25, 34.29 (pairs denied) vs BPHS 41.28, 39.37 and PVR 11.7.1 (no exception)
  Q23: ['DISPUTED'], // PVR 11.7.1 (conjunction, mutual aspect, exchange) vs Santhanam on 41.28 (also mutual angular or trinal placement) and 34.11-12 form (iii)
}

const LABEL = /\*\*DISPUTED\*\*|\[IMPL\]|UNVERIFIED|SCOPE|\[VERIFIED [^\]]+\]/g

interface Row {
  q: string
  question: string
  sources: string
  labelCell: string
  labels: Label[]
  decision: string
}

const ROWS: Row[] = tableAfter('## 11. Source disagreements and decisions').map((r) => {
  const [q, question, sources, labelCell, decision] = r
  if (q === undefined || question === undefined || sources === undefined || labelCell === undefined || decision === undefined || r.length !== 5) {
    throw new Error(`§11 row is not | Q | Question | Sources | Label | Decision |: ${r.join(' | ')}`)
  }
  const labels = [...labelCell.matchAll(LABEL)].map((m) => (m[0] === '**DISPUTED**' ? 'DISPUTED' : m[0]) as Label)
  return { q, question, sources, labelCell, labels, decision }
})
const rowOf = (q: string): Row => {
  const r = ROWS.find((x) => x.q === q)
  if (r === undefined) throw new Error(`§11 has no row ${q}`)
  return r
}
const isDisputed = (q: string): boolean => rowOf(q).labels.includes('DISPUTED')

/** §0–§10 of the spec (the rules), where pointers to §11 rows live; the label list above §0 is not included. */
const BODY = SPEC_LINES.slice(lineIndex('## 0. Sources'), lineIndex('## 11. Source disagreements and decisions')).join('\n')

describe('yogas §11: the label of every decision row', () => {
  it('the rows are Q1…Q23 in order, and each carries the label its sources call for', () => {
    expect(ROWS.map((r) => r.q)).toEqual(Array.from({ length: 23 }, (_, i) => `Q${i + 1}`))
    expect(Object.fromEntries(ROWS.map((r) => [r.q, r.labels]))).toEqual(EXPECTED)
  })

  it('a Label cell holds labels only (a second label names the part it covers in parentheses)', () => {
    for (const r of ROWS) {
      const rest = r.labelCell.replace(LABEL, '').replace(/\([^)]*\)/g, '').replace(/[;\s]/g, '')
      expect(rest, `${r.q}: "${r.labelCell}"`).toBe('')
      if (r.labels.length > 1) expect(r.labelCell, `${r.q}: each label names its part`).toMatch(/^\S.*\(.+\);.+\(.+\)$/)
    }
  })

  it('a DISPUTED row records the decision, its reason and the other reading, in that order; no other row does', () => {
    for (const r of ROWS) {
      const at = ['**Decision:**', '**Reason:**', '**Other reading:**'].map((m) => r.decision.indexOf(m))
      if (r.labels.includes('DISPUTED')) {
        expect(at.every((i) => i >= 0), `${r.q}: three parts`).toBe(true)
        expect([...at].sort((a, b) => a - b), `${r.q}: in order`).toEqual(at)
      } else {
        expect(at, `${r.q}: not DISPUTED, so no three-part decision`).toEqual([-1, -1, -1])
      }
    }
  })
})

describe('yogas §0–§10: pointers to §11 rows say DISPUTED exactly when the row is', () => {
  const POINTER = /§11 (Q\d+(?:, Q\d+)*)(,\s+DISPUTED)?/g
  const pointers = [...BODY.matchAll(POINTER)].map((m) => ({ text: m[0], qs: (m[1] ?? '').split(', '), flagged: m[2] !== undefined }))

  it('every pointer names a row and is flagged exactly when its rows are DISPUTED (never a mixed list)', () => {
    expect(pointers.length).toBeGreaterThan(0)
    for (const p of pointers) {
      const disputed = p.qs.map(isDisputed)
      expect(new Set(disputed).size, `${p.text}: one kind of row per pointer`).toBe(1)
      expect(p.flagged, `${p.text}`).toBe(disputed[0])
    }
  })

  it('every DISPUTED row is pointed to from the rule it decides', () => {
    const pointed = new Set(pointers.flatMap((p) => p.qs))
    for (const r of ROWS.filter((x) => x.labels.includes('DISPUTED'))) expect(pointed.has(r.q), r.q).toBe(true)
  })

  it('DISPUTED appears in §0–§10 only inside such pointers', () => {
    const flagged = pointers.filter((p) => p.flagged).length
    expect((BODY.match(/DISPUTED/g) ?? []).length).toBe(flagged)
  })
})

describe('yogas §6 and the Settings catalogue: the disputed settings are the DISPUTED rows Q20 and Q21', () => {
  const p6 = paragraph('The Settings view (settingsMeta unit `yogas`)')
  const marked = ticks(p6.match(/marks (.*?) as disputed/)?.[1] ?? '')

  it('§6 marks yogas.gajakesari and yogas.kemadruma, and points only to DISPUTED rows', () => {
    expect(marked).toEqual(['yogas.gajakesari', 'yogas.kemadruma'])
    const qs = [...p6.matchAll(/Q(\d+)/g)].map((m) => `Q${m[1]}`)
    expect(qs).toEqual(['Q20', 'Q21', 'Q6'])
    for (const q of qs) expect(isDisputed(q), q).toBe(true)
  })

  it('the catalogue flags exactly these settings as disputed, one source entry per setting value', () => {
    const flagged = YOGA_SETTINGS.filter((i) => i.disputed !== undefined)
    expect(flagged.map((i) => i.technical.key)).toEqual(marked)
    for (const i of flagged) expect(i.disputed?.sources.length, i.technical.key).toBe(i.options?.length)
  })

  it('Q20 and Q21 cite the source of each setting value as §3.2 gives it', () => {
    const cat = catalogTable()
    const refsOf = (id: string): string[] => cat.find((c) => c.ids.includes(id))?.sourceRef ?? []
    const dash = (s: string): string => s.replace(/–/g, '-')
    expect(refsOf('gajakesari')).toEqual(['36.3-4', 'yoga 1'])
    expect(refsOf('kemadruma')).toEqual(['37.11-13', '13.3'])
    for (const ref of refsOf('gajakesari')) expect(dash(rowOf('Q20').sources), ref).toContain(ref)
    for (const ref of refsOf('kemadruma')) expect(dash(rowOf('Q21').sources), ref).toContain(ref)
  })
})

describe('E10b.json against the §11 labels', () => {
  it("every IMPL basis has the form 'text+IMPL:Qn' (policy[4]); no free-text IMPL tag", () => {
    const impl = FIXTURE.vectors.filter((v) => v.basis.includes('IMPL'))
    expect(impl.length).toBeGreaterThan(0)
    for (const v of impl) expect(v.basis, v.id).toMatch(/^text\+IMPL:Q\d+$/)
  })

  it("'text+IMPL:Qn' names only rows labelled [IMPL]", () => {
    const tagged = FIXTURE.vectors.flatMap((v) => {
      const m = v.basis.match(/IMPL:(Q\d+)$/)
      return m === null || m[1] === undefined ? [] : [{ id: v.id, q: m[1] }]
    })
    expect(tagged.map((t) => t.id).sort()).toEqual(['E10b-T-NB-moon', 'E10b-T-NB-self'])
    for (const t of tagged) expect(rowOf(t.q).labels, `${t.id} ${t.q}`).toContain('[IMPL]')
  })

  it('a disagrees-by-design vector that cites a §11 row cites a DISPUTED row', () => {
    const cited = FIXTURE.vectors
      .filter((v) => v.agreement === 'disagrees-by-design')
      .flatMap((v) => [...v.source.matchAll(/§11 (Q\d+)/g)].map((m) => ({ id: v.id, q: m[1] ?? '' })))
    expect(cited.map((c) => `${c.id} ${c.q}`).sort()).toEqual([
      'E10b-T-NB-727 Q19',
      'E10b-T-RJ-3420 Q22',
      'E10b-T-RJ-AS1 Q1',
      'E10b-T-RJ-MA4 Q23',
      'E10b-T-RJ-PL1 Q1',
      'E10b-T-VP-PD2 Q18',
    ])
    for (const c of cited) expect(isDisputed(c.q), `${c.id} ${c.q}`).toBe(true)
  })

  it('BPHS 34.20 (§11 Q22): an Aries Lagna with Jupiter and Saturn joined is a counted raja:Ju-Sa, recorded as disagrees-by-design', () => {
    // BPHS 34.19-22 (Santhanam): for an Aries ascendant the mere conjunction of Saturn and Jupiter gives no auspicious
    // effects, though they own a trine (the 9th) and an angle (the 10th). core@1 counts the pair (BPHS 41.28, 39.37).
    const v = vector('E10b-T-RJ-3420')
    expect(v.agreement).toBe('disagrees-by-design')
    const p = placedOf(v)
    expect(Math.floor(p.lagna / 30)).toBe(0) // Aries
    expect(Math.floor(p.lon.Ju / 30)).toBe(Math.floor(p.lon.Sa / 30)) // joined
    const item = yogasOf(p, {}).yogas.find((y) => y.key === 'raja:Ju-Sa')
    expect(item?.present).toBe(true)
    expect(item?.cancellations).toEqual([])
    expect(item?.conditions.find((c) => c.id === 'lordshipA')?.value).toEqual([9, 12])
    expect(item?.conditions.find((c) => c.id === 'lordshipB')?.value).toEqual([10, 11])
    const q22 = paragraph('| Q22 |')
    for (const s of ['**DISPUTED**', 'E10b-T-RJ-3420', '34.15', '34.20', '34.25', '34.29']) expect(q22).toContain(s)
  })

  it('BPHS 41.28 relationship 4 (§11 Q23): an angular and a trinal lord in mutual angular placement, unassociated, give no raja item', () => {
    // Santhanam's notes to BPHS 41.28 (pp. 410-411) add "4. Mutual angular placement" and "5. Mutual trinal placement"
    // to exchange, mutual aspect and conjunction, "in a lesser degree"; PVR 11.7.1 counts only the three associations.
    // Worked here from the vector's longitudes alone, with the whole-sign houses and 7th-sign aspect of yogas §1.1, §2.
    const v = vector('E10b-T-RJ-MA4')
    expect(v.agreement).toBe('disagrees-by-design')
    const p = placedOf(v)
    const sign = (lon: number): number => Math.floor(lon / 30)
    const la = sign(p.lagna)
    const house = (s: number): number => ((s - la + 12) % 12) + 1
    const lordOfHouse = (h: number): string => ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'][(la + h - 1) % 12] ?? ''
    expect(la).toBe(0) // Aries
    expect(lordOfHouse(5)).toBe('Su') // a trinal lord
    expect(lordOfHouse(4)).toBe('Mo') // an angular lord
    const su = sign(p.lon.Su)
    const mo = sign(p.lon.Mo)
    expect(((mo - su + 12) % 12) + 1).toBe(4) // the Moon is the 4th from the Sun ...
    expect(((su - mo + 12) % 12) + 1).toBe(10) // ... and the Sun the 10th from the Moon: mutual angular placement
    expect(su).not.toBe(mo) // not conjunct
    expect((mo - su + 12) % 12).not.toBe(6) // the Sun and the Moon have only the 7th-sign aspect: no mutual aspect
    expect([su === 3, mo === 4]).toEqual([false, false]) // no exchange (Cancer is the Moon's sign, Leo the Sun's)
    expect([1, 4, 7, 10]).not.toContain(house(su)) // form (iii) of 34.11-12: the trinal lord is not in an angle
    expect([1, 5, 9]).not.toContain(house(mo)) // nor the angular lord in a trine
    const item = yogasOf(p, {}).yogas.find((y) => y.key === 'raja:Su-Mo')
    expect(item?.present).toBe(false)
    expect(item?.cancellations).toEqual([])
    expect(item?.conditions.filter((c) => c.pass).map((c) => c.id)).toEqual(['lordshipA', 'lordshipB'])
    const q23 = paragraph('| Q23 |')
    for (const s of ['**DISPUTED**', 'E10b-T-RJ-MA4', '41.28', '34.11–12', 'Mutual angular placement', 'in a lesser degree', 'PVR §11.7.1']) {
      expect(q23).toContain(s)
    }
  })
})
